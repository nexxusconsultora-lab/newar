/* ===== NEWAR · Macro-Prompt 6 — Etapa 1: Motor de Facturación y Libro Financiero (/preapproval) =====
   100% Node.js nativo ($0 ARS, cero dependencias pagas, MP_ENV=disabled por defecto).
   Alcance Etapa 1: únicamente núcleo de datos, máquina de estados, integridad, concurrencia y proyección.
   NO expone rutas HTTP, NO renderiza UI, NO realiza llamadas de red ni operaciones reales en Mercado Pago.

   NOTA DE INTEGRIDAD (honesta):
   Un archivo JSON en disco con cadena SHA-256 es TAMPER-EVIDENT (detecta alteración), NO absolutamente inmutable.
   Para detectar truncamiento o reemplazo completo se exige comparar contra un ancla externa (`ledger_anchor`
   en `platform_state.json`, `audit_log` y respaldos) y, opcionalmente, autenticar cada entrada con
   HMAC-SHA256 usando `NEWAR_LEDGER_HMAC_KEY` desde entorno privado (nunca almacenada en el archivo).

   LÍMITES DE CONCURRENCIA:
   El lockfile atómico (`O_CREAT | O_EXCL` + `owner_nonce` + verificación de inodo) garantiza exclusión
   entre procesos en un único host sobre filesystem POSIX local (ext4/xfs/APFS). NO protege montajes NFSv3,
   object storage FUSE ni múltiples réplicas con discos independientes. */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const LEDGER_SCHEMA = 'newar_mp_ledger_v1';
const GENESIS_HASH = '0'.repeat(64);
const DEFAULT_GRACE_DAYS = 7;
const DEFAULT_LOCK_TIMEOUT_MS = 3000;
const DEFAULT_LOCK_POLL_MS = 25;
const DEFAULT_STALE_LOCK_MS = 120000;
const PAID_PLAN_IDS = ['professional', 'institutional', 'enterprise'];
const FREE_PLAN_ID = 'ciudadano';
const VALID_MP_ENVS = new Set(['disabled', 'sandbox', 'production']);

const BILLING_CYCLES = Object.freeze({
  monthly: Object.freeze({ id: 'monthly', frequency: 1, frequency_type: 'months' }),
  annual: Object.freeze({ id: 'annual', frequency: 12, frequency_type: 'months' })
});

// Estados reales de GET /v1/payments/{id} de Mercado Pago (sin mezclar status_detail)
const MP_PAYMENT_STATUSES = Object.freeze([
  'pending',
  'authorized',
  'in_process',
  'in_mediation',
  'approved',
  'rejected',
  'cancelled',
  'refunded',
  'charged_back'
]);

const EFFECTIVE_FINANCIAL_STATES = Object.freeze([
  'pending',
  'settled_approved',
  'rejected',
  'cancelled',
  'partially_refunded_review',
  'disputed_mediation',
  'fully_refunded',
  'chargeback_active',
  'chargeback_reimbursed_review'
]);

// Grafo monotónico estricto por mp_payment_id.
// Ninguna transición regresa desde un estado de revisión/disputa/reembolso/contracargo a settled_approved.
const ALLOWED_FINANCIAL_TRANSITIONS = Object.freeze({
  pending: new Set([
    'pending', 'settled_approved', 'rejected', 'cancelled',
    'partially_refunded_review', 'disputed_mediation',
    'fully_refunded', 'chargeback_active', 'chargeback_reimbursed_review'
  ]),
  rejected: new Set(['rejected']),
  cancelled: new Set(['cancelled']),
  settled_approved: new Set([
    'settled_approved', 'partially_refunded_review', 'disputed_mediation',
    'fully_refunded', 'chargeback_active', 'chargeback_reimbursed_review'
  ]),
  partially_refunded_review: new Set([
    'partially_refunded_review', 'disputed_mediation',
    'fully_refunded', 'chargeback_active', 'chargeback_reimbursed_review'
  ]),
  disputed_mediation: new Set([
    'disputed_mediation', 'partially_refunded_review',
    'fully_refunded', 'chargeback_active', 'chargeback_reimbursed_review'
  ]),
  fully_refunded: new Set(['fully_refunded', 'chargeback_active']),
  chargeback_active: new Set(['chargeback_active', 'chargeback_reimbursed_review']),
  chargeback_reimbursed_review: new Set(['chargeback_reimbursed_review', 'fully_refunded'])
});

const SENSITIVE_KEY_RE = /(card_?number|card_?token|cvv|security_?code|pan\b|access_?token|webhook_?secret|hmac_?key|password|passcode|authorization|api_?key)/i;

function makeBillingError(code, message, extra) {
  const err = new Error(message || code);
  err.code = code;
  if (extra && typeof extra === 'object') Object.assign(err, extra);
  return err;
}

function stableStringify(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return '[' + obj.map(stableStringify).join(',') + ']';
  const keys = Object.keys(obj).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(obj[k])).join(',') + '}';
}

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || ''), 'utf8').digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = Buffer.from(sha256Hex(a), 'utf8');
  const db = Buffer.from(sha256Hex(b), 'utf8');
  return da.length === db.length && crypto.timingSafeEqual(da, db);
}

function sanitizeNoSecrets(value, depth) {
  const d = depth || 0;
  if (d > 8) return null;
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.slice(0, 500);
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.slice(0, 100).map((item) => sanitizeNoSecrets(item, d + 1));
  if (typeof value === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (SENSITIVE_KEY_RE.test(k)) continue;
      out[k] = sanitizeNoSecrets(v, d + 1);
    }
    return out;
  }
  return null;
}

function resolveMpEnv(override) {
  const raw = (typeof override === 'string' && override.trim())
    ? override.trim().toLowerCase()
    : String(process.env.MP_ENV || 'disabled').trim().toLowerCase();
  return VALID_MP_ENVS.has(raw) ? raw : 'disabled';
}

function resolveHmacKey(overrideKey) {
  if (typeof overrideKey === 'string') return overrideKey.trim();
  const envVal = process.env.NEWAR_LEDGER_HMAC_KEY;
  return (typeof envVal === 'string') ? envVal.trim() : '';
}

function computeCollectionsDigest(ledger) {
  return sha256Hex(stableStringify({
    env: ledger.env,
    billing_tariffs: ledger.billing_tariffs,
    mp_subscriptions: ledger.mp_subscriptions,
    mp_payments: ledger.mp_payments,
    mp_refunds: ledger.mp_refunds,
    mp_chargebacks: ledger.mp_chargebacks,
    mp_webhook_events: ledger.mp_webhook_events
  }));
}

function computeEntryHash(entryBody, hmacKey) {
  const hashObj = {
    seq: entryBody.seq,
    at: entryBody.at,
    type: entryBody.type,
    actor: entryBody.actor,
    summary: entryBody.summary,
    payload_digest: entryBody.payload_digest,
    prev_hash: entryBody.prev_hash,
    alg: entryBody.alg
  };
  if (entryBody.state_digest !== undefined) {
    hashObj.state_digest = entryBody.state_digest;
  }
  const canonical = stableStringify(hashObj);
  if (entryBody.alg === 'hmac-sha256') {
    if (!hmacKey) {
      throw makeBillingError('LEDGER_INTEGRITY_ERROR', 'Falta NEWAR_LEDGER_HMAC_KEY para verificar entradas autenticadas con HMAC-SHA256.');
    }
    return crypto.createHmac('sha256', hmacKey).update(canonical, 'utf8').digest('hex');
  }
  return sha256Hex(canonical);
}

function defaultTariffs() {
  const list = [];
  for (const planId of PAID_PLAN_IDS) {
    for (const cycleId of Object.keys(BILLING_CYCLES)) {
      list.push({
        plan_id: planId,
        billing_cycle: cycleId,
        currency: 'ARS',
        amount_ars: null, // Sin precios comerciales arbitrarios ni hardcodeados
        enabled: false,
        updated_at: null,
        updated_by: null,
        motivo: null
      });
    }
  }
  return list;
}

function buildEmptyLedger(envName) {
  return {
    schema: LEDGER_SCHEMA,
    env: resolveMpEnv(envName),
    tamper_model: 'tamper_evident_not_immutable',
    seq: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    billing_tariffs: defaultTariffs(),
    mp_subscriptions: [],
    mp_payments: [],
    mp_refunds: [],
    mp_chargebacks: [],
    mp_webhook_events: [],
    entries: []
  };
}

function getLedgerAnchor(ledger) {
  const entries = Array.isArray(ledger && ledger.entries) ? ledger.entries : [];
  const head = entries.length ? entries[entries.length - 1] : null;
  return {
    schema: LEDGER_SCHEMA,
    seq: head ? head.seq : 0,
    entry_count: entries.length,
    head_hash: head ? head.entry_hash : GENESIS_HASH,
    alg: head ? head.alg : null,
    anchored_at: new Date().toISOString()
  };
}

function verifyLedgerIntegrity(ledger, options) {
  const opts = options || {};
  const hmacKey = resolveHmacKey(opts.hmacKey);
  const requireHmac = !!opts.requireHmac;
  const anchor = opts.anchor || null;

  if (!ledger || typeof ledger !== 'object' || Array.isArray(ledger)) {
    return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'schema_invalid', error: 'El libro financiero no es un objeto JSON válido.' };
  }
  if (ledger.schema !== LEDGER_SCHEMA) {
    return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'schema_mismatch', error: 'Esquema de libro financiero no reconocido.' };
  }
  const requiredArrays = ['billing_tariffs', 'mp_subscriptions', 'mp_payments', 'mp_refunds', 'mp_chargebacks', 'mp_webhook_events', 'entries'];
  for (const k of requiredArrays) {
    if (!Array.isArray(ledger[k])) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'missing_collection', error: `Colección requerida ausente o inválida: ${k}.` };
    }
  }
  if (!Number.isInteger(ledger.seq) || ledger.seq < 0) {
    return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'invalid_seq', error: 'Secuencia del libro inválida.' };
  }

  let prevHash = GENESIS_HASH;
  let expectedSeq = 1;
  for (const e of ledger.entries) {
    if (!e || typeof e !== 'object') {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'invalid_entry', error: 'Entrada corrupta en la cadena del libro.' };
    }
    if (e.seq !== expectedSeq) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'seq_gap_or_reorder', error: `Secuencia rota en entrada ${e.seq} (esperada ${expectedSeq}).` };
    }
    if (e.prev_hash !== prevHash) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'prev_hash_mismatch', error: `Cadena SHA-256 rota en seq=${e.seq}.` };
    }
    if (e.alg !== 'sha256' && e.alg !== 'hmac-sha256') {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'invalid_alg', error: `Algoritmo no permitido en seq=${e.seq}.` };
    }
    if (requireHmac && e.alg !== 'hmac-sha256') {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'hmac_required', error: `Entrada seq=${e.seq} no está autenticada con HMAC-SHA256.` };
    }
    let recomputed;
    try {
      recomputed = computeEntryHash(e, hmacKey);
    } catch (err) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'hmac_key_missing', error: err.message };
    }
    if (!timingSafeHexEqual(recomputed, e.entry_hash)) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'entry_hash_mismatch', error: `Hash inválido en entrada seq=${e.seq} (posible alteración).` };
    }
    prevHash = e.entry_hash;
    expectedSeq += 1;
  }

  if (ledger.seq !== ledger.entries.length) {
    return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'head_seq_mismatch', error: 'La secuencia de cabecera no coincide con la cantidad de entradas.' };
  }

  // Detección de truncamiento y sustitución completa contra ancla externa
  if (anchor && typeof anchor === 'object') {
    const aSeq = Number(anchor.seq || 0);
    const aCount = Number(anchor.entry_count || 0);
    const aHash = String(anchor.head_hash || GENESIS_HASH);
    if (ledger.seq < aSeq || ledger.entries.length < aCount) {
      return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'truncation_detected', error: 'Truncamiento detectado: el libro tiene menos entradas que el ancla externa.' };
    }
    if (aSeq === 0) {
      if (aHash !== GENESIS_HASH) {
        return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'anchor_mismatch', error: 'Ancla externa inconsistente con estado génesis.' };
      }
    } else {
      const anchoredEntry = ledger.entries[aSeq - 1];
      if (!anchoredEntry || !timingSafeHexEqual(anchoredEntry.entry_hash, aHash)) {
        return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'replacement_or_fork_detected', error: 'Sustitución completa o bifurcación detectada contra el ancla externa.' };
      }
    }
  }

  // Verificar que el snapshot actual de colecciones no haya sido alterado respecto a la última entrada sellada
  if (ledger.entries.length > 0) {
    const headEntry = ledger.entries[ledger.entries.length - 1];
    if (headEntry && headEntry.state_digest) {
      const actualDigest = computeCollectionsDigest(ledger);
      if (!timingSafeHexEqual(actualDigest, headEntry.state_digest)) {
        return { ok: false, code: 'LEDGER_INTEGRITY_ERROR', reason: 'state_digest_mismatch', error: 'Se detectó alteración en las colecciones del libro financiero.' };
      }
    }
  }

  return {
    ok: true,
    seq: ledger.seq,
    entry_count: ledger.entries.length,
    head_hash: prevHash,
    hmac_verified: ledger.entries.length > 0 && ledger.entries.every((x) => x.alg === 'hmac-sha256')
  };
}

function appendLedgerEntry(ledger, type, actor, summary, payloadObj, hmacKey) {
  const prevEntry = ledger.entries.length ? ledger.entries[ledger.entries.length - 1] : null;
  const seq = prevEntry ? prevEntry.seq + 1 : 1;
  const alg = hmacKey ? 'hmac-sha256' : 'sha256';
  const body = {
    seq,
    at: new Date().toISOString(),
    type: String(type || 'unknown').slice(0, 60),
    actor: String(actor || 'sistema').slice(0, 120),
    summary: String(summary || '').slice(0, 260),
    payload_digest: sha256Hex(stableStringify(sanitizeNoSecrets(payloadObj || {}))),
    state_digest: computeCollectionsDigest(ledger),
    prev_hash: prevEntry ? prevEntry.entry_hash : GENESIS_HASH,
    alg
  };
  body.entry_hash = computeEntryHash(body, hmacKey);
  ledger.entries.push(body);
  ledger.seq = seq;
  ledger.updated_at = body.at;
  return body;
}

/* ---------- Clasificación real de pagos de Mercado Pago (/v1/payments/{id}) ---------- */
function deriveEffectiveFinancialState(payment) {
  const rawStatus = String((payment && payment.mp_status) || '').trim().toLowerCase();
  const detail = String((payment && payment.mp_status_detail) || '').trim().toLowerCase();
  const amount = Number((payment && payment.transaction_amount) || 0);
  const refunded = Number((payment && payment.transaction_amount_refunded) || 0);

  if (!MP_PAYMENT_STATUSES.includes(rawStatus)) {
    throw makeBillingError('INVALID_MP_STATUS', `Estado de pago no reconocido: ${rawStatus || '(vacío)'}`);
  }
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(refunded) || refunded < 0) {
    throw makeBillingError('INVALID_AMOUNT', 'Importe o monto reembolsado inválido.');
  }

  if (rawStatus === 'charged_back') {
    return detail === 'reimbursed' ? 'chargeback_reimbursed_review' : 'chargeback_active';
  }
  if (rawStatus === 'refunded' || (amount > 0 && refunded >= amount)) {
    return 'fully_refunded';
  }
  if (rawStatus === 'in_mediation') {
    return 'disputed_mediation';
  }
  if (rawStatus === 'approved') {
    if (detail === 'partially_refunded' || (refunded > 0 && refunded < amount)) {
      return 'partially_refunded_review';
    }
    return 'settled_approved';
  }
  if (rawStatus === 'rejected') return 'rejected';
  if (rawStatus === 'cancelled') return 'cancelled';
  return 'pending'; // pending, in_process, authorized
}

function isTransitionAllowed(fromState, toState) {
  const set = ALLOWED_FINANCIAL_TRANSITIONS[fromState];
  return !!(set && set.has(toState));
}

/* ---------- Aritmética exacta de ciclos contractuales UTC ---------- */
function addContractualCycleUtc(startIso, frequency, frequencyType) {
  const d = new Date(startIso);
  if (!Number.isFinite(d.getTime())) return null;
  if (frequencyType !== 'months' || (frequency !== 1 && frequency !== 12)) {
    return null;
  }
  const origDay = d.getUTCDate();
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth();
  const targetYear = year + Math.floor((month + frequency) / 12);
  const targetMonth = (month + frequency) % 12;
  const maxDayInTarget = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(origDay, maxDayInTarget);
  const res = new Date(Date.UTC(
    targetYear,
    targetMonth,
    clampedDay,
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
    d.getUTCMilliseconds()
  ));
  return res.toISOString();
}

/* ---------- Escritura atómica con fsync de archivo y directorio ---------- */
function fsyncDirSafe(dirPath) {
  let dirFd = null;
  try {
    dirFd = fs.openSync(dirPath, 'r');
    fs.fsyncSync(dirFd);
  } catch (_) {
    // Algunos filesystems/entornos virtuales rechazan fsync en directorios (EINVAL/EPERM)
  } finally {
    if (dirFd !== null) {
      try { fs.closeSync(dirFd); } catch (_) {}
    }
  }
}

function atomicWriteJson(targetPath, data) {
  const dir = path.dirname(targetPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const tmpPath = path.join(dir, `.tmp_${path.basename(targetPath)}_${process.pid}_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`);
  const serialized = JSON.stringify(data, null, 2);
  let fd = null;
  try {
    fd = fs.openSync(tmpPath, 'w', 0o600);
    fs.writeFileSync(fd, serialized, 'utf8');
    fs.fsyncSync(fd);
    fs.closeSync(fd);
    fd = null;
    fs.renameSync(tmpPath, targetPath);
    fsyncDirSafe(dir);
  } catch (err) {
    if (fd !== null) { try { fs.closeSync(fd); } catch (_) {} }
    try { if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath); } catch (_) {}
    throw err;
  }
}

function sleepSync(ms) {
  const sab = new SharedArrayBuffer(4);
  Atomics.wait(new Int32Array(sab), 0, 0, ms);
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err && err.code === 'EPERM';
  }
}

function createMpBillingService(options) {
  const opts = options || {};
  const rootDir = path.resolve(opts.rootDir || __dirname);
  const storeDir = path.resolve(opts.storeDir || process.env.NEWAR_PLATFORM_DIR || path.join(rootDir, '.newar-store'));
  const backupsDir = path.join(storeDir, 'backups');
  const ledgerPath = path.join(storeDir, 'mp_ledger.json');
  const lockPath = path.join(storeDir, '.mp_ledger.lock');
  const graceDays = Number.isInteger(opts.graceDays) && opts.graceDays > 0 ? opts.graceDays : DEFAULT_GRACE_DAYS;
  const lockTimeoutMs = Number.isInteger(opts.lockTimeoutMs) && opts.lockTimeoutMs >= 0 ? opts.lockTimeoutMs : DEFAULT_LOCK_TIMEOUT_MS;
  const staleLockMs = Number.isInteger(opts.staleLockMs) && opts.staleLockMs > 0 ? opts.staleLockMs : DEFAULT_STALE_LOCK_MS;
  const mpEnv = resolveMpEnv(opts.mpEnv);
  const hmacKeyOverride = typeof opts.hmacKey === 'string' ? opts.hmacKey : undefined;
  const requireHmac = !!opts.requireHmac;
  const getAnchorFn = typeof opts.getAnchor === 'function' ? opts.getAnchor : null;
  const onAfterCommitFn = typeof opts.onAfterLedgerCommit === 'function' ? opts.onAfterLedgerCommit : null;

  if (!fs.existsSync(storeDir)) fs.mkdirSync(storeDir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });

  function ensureInsideDir(targetPath, baseDir) {
    const r = path.resolve(targetPath);
    const b = path.resolve(baseDir);
    return r.startsWith(b + path.sep);
  }

  function currentHmacKey() {
    return resolveHmacKey(hmacKeyOverride);
  }

  function preserveCorruptEvidence() {
    try {
      if (!fs.existsSync(ledgerPath)) return null;
      const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '_' + crypto.randomBytes(4).toString('hex');
      const copyPath = path.join(backupsDir, `mp_ledger.corrupt.${stamp}.json`);
      if (ensureInsideDir(copyPath, backupsDir)) {
        fs.copyFileSync(ledgerPath, copyPath);
        try { fs.chmodSync(copyPath, 0o600); } catch (_) {}
        return path.basename(copyPath);
      }
    } catch (_) {}
    return null;
  }

  /* ---------- Lockfile seguro con owner_nonce (NUNCA roba locks activos por edad) ---------- */
  function withLedgerLock(fn, lockOpts) {
    const timeoutMs = (lockOpts && typeof lockOpts.timeoutMs === 'number') ? lockOpts.timeoutMs : lockTimeoutMs;
    const deadline = Date.now() + timeoutMs;
    const ownerNonce = crypto.randomBytes(16).toString('hex');
    let fd = null;
    let lockIno = null;
    let lockDev = null;

    while (fd === null) {
      try {
        fd = fs.openSync(lockPath, 'wx', 0o600);
        const st = fs.fstatSync(fd);
        lockIno = st.ino;
        lockDev = st.dev;
        const payload = {
          pid: process.pid,
          hostname: os.hostname(),
          owner_nonce: ownerNonce,
          acquired_at: new Date().toISOString()
        };
        fs.writeFileSync(fd, JSON.stringify(payload), 'utf8');
        fs.fsyncSync(fd);
        fs.closeSync(fd);
        fd = -1; // adquirido y cerrado
        fsyncDirSafe(storeDir);
      } catch (err) {
        if (fd !== null && fd !== -1) {
          try { fs.closeSync(fd); } catch (_) {}
          fd = null;
        }
        if (!err || err.code !== 'EEXIST') throw err;
        if (Date.now() >= deadline) {
          throw makeBillingError('LOCK_BUSY', 'El libro financiero está siendo actualizado por otra operación. Reintentá en unos segundos.');
        }
        sleepSync(DEFAULT_LOCK_POLL_MS);
      }
    }

    try {
      return fn({ ownerNonce });
    } finally {
      // Liberar ÚNICAMENTE si el archivo aún nos pertenece (owner_nonce + inodo/dev)
      try {
        const curStat = fs.statSync(lockPath);
        if ((lockIno === null || curStat.ino === lockIno) && (lockDev === null || curStat.dev === lockDev)) {
          const curRaw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
          if (curRaw && curRaw.owner_nonce === ownerNonce) {
            fs.unlinkSync(lockPath);
            fsyncDirSafe(storeDir);
          }
        }
      } catch (_) {}
    }
  }

  function inspectLock() {
    if (!fs.existsSync(lockPath)) return { exists: false };
    try {
      const stat = fs.statSync(lockPath);
      const raw = JSON.parse(fs.readFileSync(lockPath, 'utf8'));
      const ageMs = Math.max(0, Date.now() - stat.mtimeMs);
      const sameHost = !!(raw && raw.hostname === os.hostname());
      const pidAlive = sameHost && isPidAlive(Number(raw && raw.pid));
      return {
        exists: true,
        pid: raw && raw.pid,
        hostname: raw && raw.hostname,
        same_host: sameHost,
        pid_alive: pidAlive,
        acquired_at: (raw && raw.acquired_at) || null,
        age_ms: ageMs,
        eligible_for_stale_recovery: sameHost && !pidAlive && ageMs >= staleLockMs
      };
    } catch (_) {
      return { exists: true, unreadable: true, eligible_for_stale_recovery: false };
    }
  }

  // Recuperación EXPLÍCITA y protegida contra TOCTOU de lock huérfano (solo uso administrativo/arranque)
  function recoverStaleLock(params) {
    const p = params || {};
    const info = inspectLock();
    if (!info.exists) return { recovered: false, reason: 'no_lock' };
    if (info.unreadable) {
      throw makeBillingError('LOCK_UNSAFE', 'El lockfile es ilegible; verificá manualmente que no existan procesos activos.');
    }
    if (!info.same_host) {
      throw makeBillingError('LOCK_FOREIGN_HOST', 'El lockfile pertenece a otro host; recuperación automática bloqueada.');
    }
    if (info.pid_alive) {
      throw makeBillingError('LOCK_ACTIVE', `El proceso propietario (PID ${info.pid}) sigue activo; prohibido robar un lock activo.`);
    }
    const minAge = (typeof p.staleMs === 'number' && p.staleMs >= 0) ? p.staleMs : staleLockMs;
    if (info.age_ms < minAge) {
      throw makeBillingError('LOCK_NOT_STALE', 'El lockfile todavía no superó el umbral mínimo de antigüedad para recuperación.');
    }

    // Revalidación atómica por rename hacia tombstone para evitar TOCTOU entre dos recuperadores
    const tombstone = path.join(storeDir, `.mp_ledger.lock.stale_${process.pid}_${crypto.randomBytes(4).toString('hex')}`);
    const origRaw = fs.readFileSync(lockPath, 'utf8');
    const origParsed = JSON.parse(origRaw);
    try {
      fs.renameSync(lockPath, tombstone);
    } catch (err) {
      if (err && err.code === 'ENOENT') return { recovered: false, reason: 'already_released' };
      throw err;
    }

    let movedParsed = null;
    try {
      movedParsed = JSON.parse(fs.readFileSync(tombstone, 'utf8'));
    } catch (_) {}

    // Si en el microsegundo previo otro proceso creó un lock vivo distinto, restaurarlo sin pisar nada
    if (!movedParsed || movedParsed.owner_nonce !== origParsed.owner_nonce || isPidAlive(Number(movedParsed.pid))) {
      try {
        fs.linkSync(tombstone, lockPath);
        fs.unlinkSync(tombstone);
      } catch (_) {}
      throw makeBillingError('LOCK_RACE_ABORTED', 'Se detectó cambio concurrente en el lockfile; recuperación abortada de forma segura.');
    }

    fs.unlinkSync(tombstone);
    fsyncDirSafe(storeDir);
    return {
      recovered: true,
      removed_pid: movedParsed.pid,
      removed_acquired_at: movedParsed.acquired_at || null,
      actor: String(p.actor || 'admin_cli').slice(0, 80),
      reason: String(p.reason || 'stale_orphan_lock').slice(0, 160)
    };
  }

  /* ---------- Lectura verificada (fail-closed) ---------- */
  function readVerifiedLedger(readOpts) {
    const ro = readOpts || {};
    const anchor = ro.anchor !== undefined ? ro.anchor : (getAnchorFn ? getAnchorFn() : null);

    if (!fs.existsSync(ledgerPath)) {
      if (anchor && Number(anchor.seq || 0) > 0) {
        throw makeBillingError('LEDGER_INTEGRITY_ERROR', 'El libro financiero no existe pero existe un ancla previa (posible pérdida o borrado).', { reason: 'ledger_missing_with_anchor' });
      }
      return { exists: false, ledger: null, integrity: null };
    }

    let parsed;
    try {
      const rawText = fs.readFileSync(ledgerPath, 'utf8');
      parsed = JSON.parse(rawText);
    } catch (_) {
      const forensicFile = preserveCorruptEvidence();
      throw makeBillingError('LEDGER_INTEGRITY_ERROR', 'El libro financiero JSON está corrupto o ilegible. Operación bloqueada (fail-closed).', {
        reason: 'json_parse_error',
        forensic_backup: forensicFile
      });
    }

    const integrity = verifyLedgerIntegrity(parsed, {
      hmacKey: currentHmacKey(),
      requireHmac,
      anchor
    });
    if (!integrity.ok) {
      const forensicFile = preserveCorruptEvidence();
      throw makeBillingError('LEDGER_INTEGRITY_ERROR', integrity.error, {
        reason: integrity.reason,
        forensic_backup: forensicFile
      });
    }
    return { exists: true, ledger: parsed, integrity };
  }

  function initializeLedger(initOpts) {
    const io = initOpts || {};
    return withLedgerLock(() => {
      const existing = readVerifiedLedger();
      if (existing.exists) {
        return { initialized: false, alreadyExists: true, ledger: existing.ledger, anchor: getLedgerAnchor(existing.ledger) };
      }
      const ledger = buildEmptyLedger(mpEnv);
      appendLedgerEntry(
        ledger,
        'ledger_initialized',
        io.actor || 'sistema',
        `Inicialización segura de libro financiero (MP_ENV=${mpEnv}).`,
        { env: mpEnv, schema: LEDGER_SCHEMA },
        currentHmacKey()
      );
      atomicWriteJson(ledgerPath, ledger);
      const anchor = getLedgerAnchor(ledger);
      if (onAfterCommitFn) onAfterCommitFn({ ledger, anchor, affectedOrgIds: [] });
      return { initialized: true, ledger, anchor };
    });
  }

  function mutateLedger(mutator, mOpts) {
    const mo = mOpts || {};
    return withLedgerLock(() => {
      const loaded = readVerifiedLedger();
      let ledger;
      if (!loaded.exists) {
        ledger = buildEmptyLedger(mpEnv);
        appendLedgerEntry(ledger, 'ledger_initialized', 'sistema', `Inicialización automática segura (MP_ENV=${mpEnv}).`, { env: mpEnv }, currentHmacKey());
      } else {
        ledger = loaded.ledger;
      }

      let shouldSave = true;
      const pendingEntries = [];
      const affectedOrgIds = new Set();
      const ctx = {
        skipSave() { shouldSave = false; },
        addEntry(type, actor, summary, payloadObj) {
          pendingEntries.push({ type, actor, summary, payloadObj });
        },
        markOrgAffected(orgId) {
          if (orgId) affectedOrgIds.add(String(orgId));
        },
        hmacKey: currentHmacKey()
      };

      const result = mutator(ledger, ctx);
      if (!shouldSave) {
        return { saved: false, result, anchor: getLedgerAnchor(ledger) };
      }

      for (const e of pendingEntries) {
        appendLedgerEntry(ledger, e.type, e.actor, e.summary, e.payloadObj, ctx.hmacKey);
      }

      // Paso 1: commit duradero del libro financiero (autoridad única)
      atomicWriteJson(ledgerPath, ledger);
      const anchor = getLedgerAnchor(ledger);

      // Paso 2: proyección operativa posterior (si se interrumpe aquí, la lectura autoritativa detecta desfase y recupera)
      if (!mo.skipProjection && onAfterCommitFn) {
        onAfterCommitFn({ ledger, anchor, affectedOrgIds: Array.from(affectedOrgIds) });
      }
      return { saved: true, result, anchor, affectedOrgIds: Array.from(affectedOrgIds) };
    });
  }

  /* ---------- Tarifas configurables ARS (vacías por defecto, sin precios inventados) ---------- */
  function setTariff(params) {
    const p = params || {};
    const planId = String(p.plan_id || '').trim().toLowerCase();
    const cycle = String(p.billing_cycle || '').trim().toLowerCase();
    const motivo = String(p.motivo || '').trim().slice(0, 260);
    if (!PAID_PLAN_IDS.includes(planId)) {
      throw makeBillingError('INVALID_PLAN', 'Solo los planes pagos comerciales admiten tarifas ARS.');
    }
    if (!BILLING_CYCLES[cycle]) {
      throw makeBillingError('INVALID_CYCLE', 'Periodicidad inválida. Valores permitidos: monthly, annual.');
    }
    if (motivo.length < 4) {
      throw makeBillingError('REASON_REQUIRED', 'Todo cambio de tarifa requiere un motivo (mínimo 4 caracteres).');
    }
    const enabled = !!p.enabled;
    let amount = null;
    if (p.amount_ars !== null && p.amount_ars !== undefined && p.amount_ars !== '') {
      amount = Number(p.amount_ars);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw makeBillingError('INVALID_AMOUNT', 'El importe ARS debe ser un número positivo.');
      }
      amount = Math.round(amount * 100) / 100;
    }
    if (enabled && amount === null) {
      throw makeBillingError('PRICE_NOT_CONFIGURED', 'No se puede habilitar una tarifa sin definir amount_ars > 0.');
    }

    return mutateLedger((ledger, ctx) => {
      let row = ledger.billing_tariffs.find((t) => t.plan_id === planId && t.billing_cycle === cycle);
      if (!row) {
        row = { plan_id: planId, billing_cycle: cycle, currency: 'ARS', amount_ars: null, enabled: false };
        ledger.billing_tariffs.push(row);
      }
      const before = { amount_ars: row.amount_ars, enabled: row.enabled };
      row.currency = 'ARS';
      row.amount_ars = amount;
      row.enabled = enabled;
      row.updated_at = new Date().toISOString();
      row.updated_by = String(p.actor || 'owner').slice(0, 120);
      row.motivo = motivo;
      ctx.addEntry('tariff_updated', row.updated_by, `Tarifa ${planId}/${cycle} ARS actualizada.`, { plan_id: planId, billing_cycle: cycle, before, after: { amount_ars: amount, enabled }, motivo });
      return Object.assign({}, row);
    }).result;
  }

  function getConfiguredTariff(ledger, planId, billingCycle) {
    const pId = String(planId || '').trim().toLowerCase();
    const cycle = String(billingCycle || '').trim().toLowerCase();
    if (!BILLING_CYCLES[cycle]) {
      throw makeBillingError('INVALID_CYCLE', 'Periodicidad inválida. Valores permitidos: monthly, annual.');
    }
    const t = ledger.billing_tariffs.find((x) => x.plan_id === pId && x.billing_cycle === cycle);
    if (!t || !t.enabled || !Number.isFinite(t.amount_ars) || t.amount_ars <= 0) {
      throw makeBillingError('PRICE_NOT_CONFIGURED', `No existe una tarifa ARS activa configurada para ${pId} (${cycle}).`);
    }
    return t;
  }

  /* ---------- Generador puro de payload oficial /preapproval (NO realiza llamadas HTTP) ---------- */
  function buildPreapprovalPayload(params) {
    const p = params || {};
    const loaded = readVerifiedLedger();
    if (!loaded.exists) {
      throw makeBillingError('PRICE_NOT_CONFIGURED', 'El libro financiero aún no posee tarifas configuradas.');
    }
    const cycleSpec = BILLING_CYCLES[String(p.billing_cycle || '').trim().toLowerCase()];
    if (!cycleSpec) {
      throw makeBillingError('INVALID_CYCLE', 'Periodicidad inválida. Solo se permite monthly o annual.');
    }
    const tariff = getConfiguredTariff(loaded.ledger, p.plan_id, cycleSpec.id);
    const externalRef = String(p.external_reference || ('newar_' + crypto.randomBytes(10).toString('hex'))).slice(0, 120);
    const payerEmail = String(p.payer_email || '').trim().toLowerCase();
    if (!payerEmail || !payerEmail.includes('@')) {
      throw makeBillingError('INVALID_PAYER_EMAIL', 'Se requiere un correo de pagador válido.');
    }

    const autoRecurring = {
      frequency: cycleSpec.frequency, // 1 o 12
      frequency_type: cycleSpec.frequency_type, // siempre "months" (nunca "years")
      transaction_amount: tariff.amount_ars,
      currency_id: 'ARS'
    };
    // Restricción oficial verificada: no incluir billing_day en ciclos anuales (12/months)
    if (p.start_date) {
      const startMs = Date.parse(p.start_date);
      const maxStartMs = Date.now() + 2 * 365 * 24 * 60 * 60 * 1000;
      if (!Number.isFinite(startMs) || startMs > maxStartMs) {
        throw makeBillingError('INVALID_START_DATE', 'start_date inválida o superior al límite oficial de +2 años.');
      }
      autoRecurring.start_date = new Date(startMs).toISOString();
    }
    if (p.end_date) {
      const endMs = Date.parse(p.end_date);
      const maxEndMs = Date.now() + 4 * 365 * 24 * 60 * 60 * 1000;
      if (!Number.isFinite(endMs) || endMs <= Date.now()) {
        throw makeBillingError('INVALID_END_DATE', 'end_date debe ser una fecha futura ISO 8601.');
      }
      autoRecurring.end_date = new Date(Math.min(endMs, maxEndMs)).toISOString();
    }

    return {
      reason: String(p.reason || `NEWAR ${tariff.plan_id} (${cycleSpec.id})`).slice(0, 160),
      external_reference: externalRef,
      payer_email: payerEmail,
      back_url: p.back_url ? String(p.back_url).slice(0, 300) : undefined,
      auto_recurring: autoRecurring,
      status: 'pending'
    };
  }

  /* ---------- Registro de suscripción (sin activar privilegios por su mera creación) ---------- */
  function registerPendingSubscription(params) {
    const p = params || {};
    const orgId = String(p.org_id || '').trim();
    const planId = String(p.plan_id || '').trim().toLowerCase();
    const cycleId = String(p.billing_cycle || '').trim().toLowerCase();
    if (!orgId) throw makeBillingError('ORG_REQUIRED', 'Se requiere org_id.');
    const cycleSpec = BILLING_CYCLES[cycleId];
    if (!cycleSpec) throw makeBillingError('INVALID_CYCLE', 'Periodicidad inválida.');

    return mutateLedger((ledger, ctx) => {
      const tariff = getConfiguredTariff(ledger, planId, cycleId);
      const subId = 'sub_' + crypto.randomBytes(6).toString('hex');
      const extRef = String(p.external_reference || ('ref_' + subId)).slice(0, 120);
      if (ledger.mp_subscriptions.some((s) => s.external_reference === extRef)) {
        throw makeBillingError('DUPLICATE_REFERENCE', 'external_reference ya existe en el libro financiero.');
      }
      const nowIso = new Date().toISOString();
      const sub = {
        id: subId,
        env: mpEnv,
        org_id: orgId,
        created_by_user_id: String(p.created_by_user_id || 'sistema').slice(0, 80),
        external_reference: extRef,
        mp_preapproval_id: p.mp_preapproval_id ? String(p.mp_preapproval_id).slice(0, 80) : null,
        plan_id: planId,
        billing_cycle: cycleId,
        frequency: cycleSpec.frequency,
        frequency_type: cycleSpec.frequency_type,
        currency: 'ARS',
        amount_ars_snapshot: tariff.amount_ars,
        status: 'pending', // Nunca activa plan pago al crearse
        mp_status: 'pending',
        paid_through: null,
        grace_until: null,
        cancel_at_period_end: false,
        cancelled_at: null,
        revoked_by_payment_id: null,
        revoked_at: null,
        pending_review: false,
        access_review_required: false,
        review_reason: null,
        last_approved_payment_id: null,
        downgraded_at: null,
        last_synced_at: nowIso,
        created_at: nowIso,
        updated_at: nowIso
      };
      ledger.mp_subscriptions.unshift(sub);
      ctx.markOrgAffected(orgId);
      ctx.addEntry('subscription_created', p.actor || sub.created_by_user_id, `Suscripción pendiente creada (${planId}/${cycleId}).`, { sub_id: sub.id, org_id: orgId, plan_id: planId, billing_cycle: cycleId, amount_ars_snapshot: sub.amount_ars_snapshot });
      return Object.assign({}, sub);
    }).result;
  }

  /* ---------- Deduplicación de eventos webhook (sin ruta HTTP en Etapa 1) ---------- */
  function recordWebhookEvent(params) {
    const p = params || {};
    const env = resolveMpEnv(p.env || mpEnv);
    const topic = String(p.topic || '').trim().toLowerCase().slice(0, 60);
    const resourceId = String(p.mp_resource_id || '').trim().slice(0, 120);
    const xRequestId = String(p.x_request_id || '').trim().slice(0, 120);
    const action = String(p.action || '').trim().slice(0, 80);
    const dedupKey = sha256Hex(`${env}|${topic}|${resourceId}|${xRequestId}|${action}`);

    return mutateLedger((ledger, ctx) => {
      const existing = ledger.mp_webhook_events.find((w) => w.dedup_key === dedupKey);
      if (existing) {
        if (existing.outcome === 's2s_failed' && !existing.server_verified) {
          ctx.skipSave();
          return { duplicate: false, retry: true, event: Object.assign({}, existing) };
        }
        ctx.skipSave();
        return { duplicate: true, event: Object.assign({}, existing) };
      }
      const ev = {
        id: 'wh_' + crypto.randomBytes(6).toString('hex'),
        dedup_key: dedupKey,
        env,
        topic,
        mp_resource_id: resourceId,
        x_request_id: xRequestId || null,
        action: action || null,
        signature_valid: !!p.signature_valid,
        server_verified: !!p.server_verified,
        outcome: String(p.outcome || 'recorded').slice(0, 40),
        detail: String(p.detail || '').slice(0, 240),
        received_at: new Date().toISOString()
      };
      ledger.mp_webhook_events.unshift(ev);
      ctx.addEntry('webhook_event_recorded', 'webhook', `Evento ${topic} (${ev.outcome}).`, sanitizeNoSecrets(ev));
      return { duplicate: false, event: Object.assign({}, ev) };
    }).result;
  }

  function updateWebhookEventOutcome(eventId, updates) {
    const id = String(eventId || '').trim();
    if (!id) return null;
    const u = updates || {};
    return mutateLedger((ledger, ctx) => {
      const ev = ledger.mp_webhook_events.find((w) => w.id === id);
      if (!ev) {
        ctx.skipSave();
        return null;
      }
      if (typeof u.server_verified === 'boolean') ev.server_verified = u.server_verified;
      if (u.outcome) ev.outcome = String(u.outcome).slice(0, 40);
      if (u.detail) ev.detail = String(u.detail).slice(0, 240);
      ev.updated_at = new Date().toISOString();
      ctx.addEntry('webhook_event_updated', 'server_verify', `Resultado webhook actualizado (${ev.outcome}).`, sanitizeNoSecrets({ id: ev.id, outcome: ev.outcome, server_verified: ev.server_verified }));
      return Object.assign({}, ev);
    }).result;
  }

  /* ---------- Procesamiento idempotente y monotónico de pagos verificados S2S ---------- */
  function applyVerifiedPaymentEvent(params) {
    const p = params || {};
    const mpPaymentId = String(p.mp_payment_id || '').trim();
    const subId = String(p.subscription_id || '').trim();
    if (!mpPaymentId || !subId) {
      throw makeBillingError('INVALID_PAYMENT_EVENT', 'Se requieren mp_payment_id y subscription_id.');
    }

    const amount = Number(p.transaction_amount);
    const refunded = Number(p.transaction_amount_refunded || 0);
    const currency = String(p.currency_id || '').trim().toUpperCase();
    const extRef = String(p.external_reference || '').trim();
    const effective = deriveEffectiveFinancialState({
      mp_status: p.mp_status,
      mp_status_detail: p.mp_status_detail,
      transaction_amount: amount,
      transaction_amount_refunded: refunded
    });

    return mutateLedger((ledger, ctx) => {
      const sub = ledger.mp_subscriptions.find((s) => s.id === subId);
      if (!sub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'Suscripción no encontrada.');

      // Verificación estricta de entorno, referencia, moneda e importe (no aceptar discrepancias silenciosamente)
      if (p.env && String(p.env).trim().toLowerCase() !== mpEnv) {
        ctx.addEntry('payment_env_mismatch_rejected', 'server_verify', `Entorno S2S incompatible para pago ${mpPaymentId}.`, { mp_payment_id: mpPaymentId, sub_id: sub.id, received_env: String(p.env).trim().toLowerCase(), active_env: mpEnv });
        return { outcome: 'rejected_env_mismatch', reason: 'env_mismatch' };
      }
      if (extRef && extRef !== sub.external_reference) {
        ctx.addEntry('payment_mismatch_rejected', 'server_verify', `external_reference no coincide para pago ${mpPaymentId}.`, { mp_payment_id: mpPaymentId, sub_id: sub.id });
        return { outcome: 'rejected_mismatch', reason: 'external_reference_mismatch' };
      }
      if (currency !== 'ARS' || Math.round(amount * 100) !== Math.round(sub.amount_ars_snapshot * 100)) {
        sub.access_review_required = true;
        sub.review_reason = 'amount_or_currency_mismatch';
        sub.updated_at = new Date().toISOString();
        ctx.markOrgAffected(sub.org_id);
        ctx.addEntry('payment_mismatch_review', 'server_verify', `Discrepancia de moneda/importe en pago ${mpPaymentId}.`, { mp_payment_id: mpPaymentId, sub_id: sub.id, currency, amount });
        return { outcome: 'access_review_required', reason: 'amount_or_currency_mismatch' };
      }

      const nowIso = new Date().toISOString();
      const eventUpdatedAt = p.date_last_updated || nowIso;
      const eventUpdatedMs = Date.parse(eventUpdatedAt);
      const existing = ledger.mp_payments.find((x) => x.mp_payment_id === mpPaymentId);

      if (existing) {
        const prevMs = existing.date_last_updated ? Date.parse(existing.date_last_updated) : 0;
        const transitionOk = isTransitionAllowed(existing.effective_financial_state, effective);
        const samePayload = existing.effective_financial_state === effective
          && existing.mp_status === String(p.mp_status || '').trim().toLowerCase()
          && existing.mp_status_detail === String(p.mp_status_detail || '').trim().toLowerCase()
          && Math.round(existing.transaction_amount_refunded * 100) === Math.round(refunded * 100);

        if (samePayload) {
          ctx.skipSave();
          return { outcome: 'duplicate', payment: Object.assign({}, existing), subscription: Object.assign({}, sub) };
        }
        // Rechazar eventos tardíos / fuera de orden o intentos de regresión terminal
        if (!transitionOk || (Number.isFinite(eventUpdatedMs) && prevMs && eventUpdatedMs < prevMs && effective === 'settled_approved')) {
          ctx.addEntry('payment_stale_ignored', 'server_verify', `Evento tardío ignorado para pago ${mpPaymentId} (${existing.effective_financial_state} -> ${effective}).`, { mp_payment_id: mpPaymentId, from: existing.effective_financial_state, to: effective });
          return { outcome: 'ignored_stale', payment: Object.assign({}, existing), subscription: Object.assign({}, sub) };
        }
      }

      const payRec = existing || {
        id: 'paymp_' + crypto.randomBytes(6).toString('hex'),
        mp_payment_id: mpPaymentId,
        mp_authorized_payment_id: p.mp_authorized_payment_id ? String(p.mp_authorized_payment_id) : null,
        subscription_id: sub.id,
        org_id: sub.org_id,
        currency_id: 'ARS',
        transaction_amount: amount,
        transaction_amount_refunded: 0,
        mp_status: null,
        mp_status_detail: '',
        effective_financial_state: 'pending',
        date_approved: null,
        date_last_updated: null,
        period_start: null,
        period_end: null,
        created_at: nowIso,
        updated_at: nowIso
      };

      const prevState = payRec.effective_financial_state;
      const isHistoricalPayment = !!(existing && sub.last_approved_payment_id && sub.last_approved_payment_id !== mpPaymentId && payRec.period_end && sub.paid_through && Date.parse(payRec.period_end) < Date.parse(sub.paid_through));

      payRec.mp_status = String(p.mp_status).toLowerCase();
      payRec.mp_status_detail = String(p.mp_status_detail || '').toLowerCase();
      payRec.transaction_amount_refunded = refunded;
      payRec.effective_financial_state = effective;
      payRec.date_last_updated = eventUpdatedAt;
      payRec.updated_at = nowIso;
      if (p.date_approved && !payRec.date_approved) payRec.date_approved = new Date(p.date_approved).toISOString();

      if (!existing) ledger.mp_payments.unshift(payRec);

      // Aplicar efectos comerciales según estado financiero efectivo
      if (effective === 'settled_approved') {
        // Nunca reactivar una suscripción revocada por ESTE mismo pago ni extender dos veces el mismo pago
        if (sub.revoked_by_payment_id === mpPaymentId) {
          ctx.addEntry('payment_revocation_preserved', 'server_verify', `Pago ${mpPaymentId} no puede reactivar una suscripción revocada por él mismo.`, { mp_payment_id: mpPaymentId, sub_id: sub.id });
          return { outcome: 'ignored_stale', payment: Object.assign({}, payRec), subscription: Object.assign({}, sub) };
        }
        if (sub.pending_review && existing && prevState === 'disputed_mediation') {
          ctx.addEntry('payment_mediation_approved_review', 'server_verify', `Pago ${mpPaymentId} salió de mediación; requiere revisión OWNER antes de reactivar.`, { mp_payment_id: mpPaymentId, sub_id: sub.id });
          return { outcome: 'review_required', payment: Object.assign({}, payRec), subscription: Object.assign({}, sub) };
        }
        if (!payRec.date_approved) {
          sub.access_review_required = true;
          sub.review_reason = 'missing_date_approved';
          sub.updated_at = nowIso;
          ctx.markOrgAffected(sub.org_id);
          ctx.addEntry('payment_missing_date_approved', 'server_verify', `Pago ${mpPaymentId} aprobado sin date_approved; no se infiere vigencia.`, { mp_payment_id: mpPaymentId, sub_id: sub.id });
          return { outcome: 'access_review_required', payment: Object.assign({}, payRec), subscription: Object.assign({}, sub) };
        }
        if (sub.last_approved_payment_id !== mpPaymentId && !payRec.period_end) {
          const prevPaidMs = sub.paid_through ? Date.parse(sub.paid_through) : 0;
          const approvedMs = Date.parse(payRec.date_approved);
          const anchorIso = (prevPaidMs && prevPaidMs >= approvedMs && sub.status === 'active')
            ? sub.paid_through
            : payRec.date_approved;
          const nextEnd = addContractualCycleUtc(anchorIso, sub.frequency, sub.frequency_type);
          if (!nextEnd) {
            sub.access_review_required = true;
            sub.review_reason = 'invalid_contractual_cycle';
          } else {
            payRec.period_start = anchorIso;
            payRec.period_end = nextEnd;
            sub.paid_through = nextEnd;
            sub.last_approved_payment_id = mpPaymentId;
            sub.status = 'active';
            sub.mp_status = 'authorized';
            sub.grace_until = null;
            sub.downgraded_at = null;
            sub.revoked_by_payment_id = null;
            sub.revoked_at = null;
            sub.cancel_at_period_end = false;
          }
        }
      } else if (effective === 'rejected') {
        if (sub.status === 'active' || sub.status === 'past_due') {
          sub.status = 'past_due';
          if (!sub.grace_until) {
            sub.grace_until = new Date(Date.now() + graceDays * 24 * 60 * 60 * 1000).toISOString();
          }
        }
      } else if (effective === 'partially_refunded_review') {
        const refRec = {
          id: 'ref_' + crypto.randomBytes(6).toString('hex'),
          mp_refund_id: p.mp_refund_id ? String(p.mp_refund_id) : null,
          mp_payment_id: mpPaymentId,
          subscription_id: sub.id,
          org_id: sub.org_id,
          kind: 'partial',
          amount_ars: refunded,
          original_amount_ars: amount,
          period_start: payRec.period_start,
          period_end: payRec.period_end,
          review_status: 'pending_review',
          resolved_by: null,
          motivo: null,
          created_at: nowIso
        };
        ledger.mp_refunds.unshift(refRec);
        sub.pending_review = true;
        sub.review_reason = 'partial_refund_pending_review';
      } else if (effective === 'fully_refunded') {
        const refRec = {
          id: 'ref_' + crypto.randomBytes(6).toString('hex'),
          mp_refund_id: p.mp_refund_id ? String(p.mp_refund_id) : null,
          mp_payment_id: mpPaymentId,
          subscription_id: sub.id,
          org_id: sub.org_id,
          kind: 'total',
          amount_ars: refunded || amount,
          original_amount_ars: amount,
          period_start: payRec.period_start,
          period_end: payRec.period_end,
          review_status: isHistoricalPayment ? 'pending_review' : 'auto_applied',
          resolved_by: null,
          motivo: isHistoricalPayment ? 'Reembolso total sobre período histórico ya superado.' : 'Revocación inmediata por reembolso total del período vigente.',
          created_at: nowIso
        };
        ledger.mp_refunds.unshift(refRec);
        if (isHistoricalPayment) {
          sub.pending_review = true;
        } else {
          sub.status = 'suspended';
          sub.revoked_by_payment_id = mpPaymentId;
          sub.revoked_at = nowIso;
          sub.paid_through = null;
          sub.grace_until = null;
          sub.cancel_at_period_end = false;
        }
      } else if (effective === 'disputed_mediation') {
        sub.pending_review = true;
        sub.review_reason = 'payment_in_mediation';
        if (!isHistoricalPayment) {
          sub.status = 'suspended';
          sub.revoked_by_payment_id = mpPaymentId;
          sub.revoked_at = nowIso;
        }
      } else if (effective === 'chargeback_active' || effective === 'chargeback_reimbursed_review') {
        const cbRec = {
          id: 'cb_' + crypto.randomBytes(6).toString('hex'),
          mp_chargeback_id: p.mp_chargeback_id ? String(p.mp_chargeback_id) : null,
          mp_payment_id: mpPaymentId,
          subscription_id: sub.id,
          org_id: sub.org_id,
          amount_ars: amount,
          mp_status_detail: payRec.mp_status_detail,
          review_status: 'pending_review',
          resolved_by: null,
          motivo: null,
          created_at: nowIso
        };
        ledger.mp_chargebacks.unshift(cbRec);
        sub.pending_review = true;
        sub.review_reason = effective;
        if (effective === 'chargeback_active' && !isHistoricalPayment) {
          sub.status = 'suspended';
          sub.revoked_by_payment_id = mpPaymentId;
          sub.revoked_at = nowIso;
          sub.paid_through = null;
          sub.grace_until = null;
          sub.cancel_at_period_end = false;
        }
      }

      sub.last_synced_at = nowIso;
      sub.updated_at = nowIso;
      ctx.markOrgAffected(sub.org_id);
      ctx.addEntry('payment_recorded', p.actor || 'server_verify', `Pago ${mpPaymentId} procesado (${effective}).`, {
        mp_payment_id: mpPaymentId,
        sub_id: sub.id,
        mp_status: payRec.mp_status,
        mp_status_detail: payRec.mp_status_detail,
        effective_financial_state: effective,
        transaction_amount: amount,
        transaction_amount_refunded: refunded
      });
      return { outcome: 'processed', payment: Object.assign({}, payRec), subscription: Object.assign({}, sub) };
    }).result;
  }

  /* ---------- Cancelación conservadora (NUNCA infiere vigencia desde next_payment_date / debit_date) ---------- */
  function recordCancellation(params) {
    const p = params || {};
    const subId = String(p.subscription_id || '').trim();
    const nowIso = new Date(p.now_ms || Date.now()).toISOString();
    const nowMs = Date.parse(nowIso);
    const mpPreapproval = p.mp_preapproval || null;

    return mutateLedger((ledger, ctx) => {
      const sub = ledger.mp_subscriptions.find((s) => s.id === subId);
      if (!sub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'Suscripción no encontrada.');

      sub.mp_status = 'cancelled';
      sub.cancelled_at = sub.cancelled_at || nowIso;

      // Validar que auto_recurring devuelto por MP coincida con el snapshot local
      let cycleMismatch = false;
      if (mpPreapproval && mpPreapproval.auto_recurring) {
        const ar = mpPreapproval.auto_recurring;
        if (Number(ar.frequency) !== sub.frequency || String(ar.frequency_type) !== sub.frequency_type) {
          cycleMismatch = true;
        }
      }

      // Buscar el último pago efectivamente aprobado, verificado, sin reembolsos ni disputas
      const verifiedPayments = ledger.mp_payments
        .filter((pay) => pay.subscription_id === sub.id
          && pay.effective_financial_state === 'settled_approved'
          && pay.transaction_amount_refunded === 0
          && !!pay.date_approved
          && !!pay.period_end)
        .sort((a, b) => Date.parse(b.period_end) - Date.parse(a.period_end));

      const hasDisputedOrPartial = ledger.mp_payments.some((pay) =>
        pay.subscription_id === sub.id
        && ['partially_refunded_review', 'disputed_mediation', 'chargeback_active', 'chargeback_reimbursed_review'].includes(pay.effective_financial_state)
      );

      if (cycleMismatch || hasDisputedOrPartial) {
        sub.status = 'canceled';
        sub.cancel_at_period_end = false;
        sub.paid_through = null;
        sub.access_review_required = true;
        sub.review_reason = cycleMismatch ? 'preapproval_cycle_mismatch_on_cancel' : 'disputed_payment_on_cancel';
      } else if (verifiedPayments.length > 0 && Date.parse(verifiedPayments[0].period_end) > nowMs && sub.status !== 'suspended') {
        sub.paid_through = verifiedPayments[0].period_end;
        sub.cancel_at_period_end = true;
        sub.status = 'canceled';
      } else {
        sub.cancel_at_period_end = false;
        sub.paid_through = null;
        sub.status = sub.status === 'suspended' ? 'suspended' : 'canceled';
        sub.downgraded_at = sub.downgraded_at || nowIso;
      }

      sub.updated_at = nowIso;
      ctx.markOrgAffected(sub.org_id);
      ctx.addEntry('subscription_cancelled', p.actor || 'sistema', `Suscripción ${sub.id} cancelada (cancel_at_period_end=${sub.cancel_at_period_end}).`, {
        sub_id: sub.id,
        cancel_at_period_end: sub.cancel_at_period_end,
        paid_through: sub.paid_through,
        access_review_required: sub.access_review_required
      });
      return Object.assign({}, sub);
    }).result;
  }

  /* ---------- Evaluación determinista de vencimiento de gracia (7 días) y fin de período cancelado ---------- */
  function evaluateDeadlines(evalOpts) {
    const nowMs = (evalOpts && typeof evalOpts.now_ms === 'number') ? evalOpts.now_ms : Date.now();
    const nowIso = new Date(nowMs).toISOString();

    return mutateLedger((ledger, ctx) => {
      const downgraded = [];
      for (const sub of ledger.mp_subscriptions) {
        if (sub.status === 'past_due' && sub.grace_until && !sub.downgraded_at && nowMs >= Date.parse(sub.grace_until)) {
          sub.status = 'expired';
          sub.downgraded_at = nowIso;
          sub.paid_through = null;
          sub.updated_at = nowIso;
          downgraded.push({ sub_id: sub.id, org_id: sub.org_id, reason: 'grace_expired' });
          ctx.markOrgAffected(sub.org_id);
          ctx.addEntry('grace_downgrade', 'sistema', `Fin de gracia (${graceDays}d) para ${sub.org_id}: downgrade a ${FREE_PLAN_ID}.`, { sub_id: sub.id, org_id: sub.org_id, reason: 'grace_expired' });
        } else if (sub.status === 'canceled' && sub.cancel_at_period_end && sub.paid_through && !sub.downgraded_at && nowMs >= Date.parse(sub.paid_through)) {
          sub.cancel_at_period_end = false;
          sub.downgraded_at = nowIso;
          sub.updated_at = nowIso;
          downgraded.push({ sub_id: sub.id, org_id: sub.org_id, reason: 'paid_period_ended' });
          ctx.markOrgAffected(sub.org_id);
          ctx.addEntry('grace_downgrade', 'sistema', `Fin de período pagado tras cancelación para ${sub.org_id}: downgrade a ${FREE_PLAN_ID}.`, { sub_id: sub.id, org_id: sub.org_id, reason: 'paid_period_ended' });
        }
      }
      if (downgraded.length === 0) ctx.skipSave();
      return { checked_at: nowIso, downgraded };
    }).result;
  }

  /* ---------- Proyección autoritativa desde mp_ledger.json hacia platform_state.json ---------- */
  function deriveOrgBillingProjection(ledger, orgId, nowMs) {
    const t = typeof nowMs === 'number' ? nowMs : Date.now();
    const subs = ledger.mp_subscriptions.filter((s) => s.org_id === orgId);
    if (subs.length === 0) {
      return null; // La org no tiene suscripción MP (respeta asignación manual de OWNER)
    }
    const sub = subs[0]; // La suscripción más reciente
    const hasPayments = ledger.mp_payments.some((p) => p.subscription_id === sub.id);
    const hasCommittedState = !(
      sub.status === 'pending'
      && sub.mp_status === 'pending'
      && !hasPayments
      && !sub.last_approved_payment_id
      && !sub.revoked_at
      && !sub.cancelled_at
      && !sub.downgraded_at
      && !sub.access_review_required
      && !sub.pending_review
    );

    let effectivePlan = FREE_PLAN_ID;
    let effectiveStatus = sub.status;
    let allowWrite = false;
    let allowRead = true;

    if (sub.status === 'active' && sub.paid_through && t < Date.parse(sub.paid_through) && !sub.access_review_required) {
      effectivePlan = sub.plan_id;
      allowWrite = true;
    } else if (sub.status === 'canceled' && sub.cancel_at_period_end && sub.paid_through && t < Date.parse(sub.paid_through) && !sub.access_review_required) {
      effectivePlan = sub.plan_id;
      allowWrite = true;
    } else if (sub.status === 'past_due') {
      if (sub.grace_until && t < Date.parse(sub.grace_until)) {
        effectivePlan = sub.plan_id;
        effectiveStatus = 'past_due';
        allowWrite = false;
        allowRead = true;
      } else {
        effectivePlan = FREE_PLAN_ID;
        effectiveStatus = 'expired';
        allowWrite = false;
        allowRead = true;
      }
    } else if (sub.status === 'suspended') {
      effectivePlan = FREE_PLAN_ID;
      effectiveStatus = 'suspended';
      allowRead = false;
      allowWrite = false;
    } else {
      effectivePlan = FREE_PLAN_ID;
      allowWrite = false;
      allowRead = true;
    }

    return {
      source: 'mercadopago_preapproval',
      has_committed_mp_state: hasCommittedState,
      subscription_id: sub.id,
      requested_plan_id: sub.plan_id,
      billing_cycle: sub.billing_cycle,
      plan_id: effectivePlan,
      subscription_status: effectiveStatus,
      paid_through: sub.paid_through || null,
      grace_until: sub.grace_until || null,
      cancel_at_period_end: !!sub.cancel_at_period_end,
      pending_review: !!sub.pending_review,
      access_review_required: !!sub.access_review_required,
      review_reason: sub.review_reason || null,
      allow_read: allowRead,
      allow_export: true,
      allow_write: allowWrite,
      preserves_data: true,
      billing_ledger_seq: ledger.seq
    };
  }

  function projectToPlatformState(st, ledger, nowMs) {
    if (!st || !ledger) return { updated: 0, orphaned: [] };
    st.ledger_anchor = getLedgerAnchor(ledger);
    const orgIds = new Set(ledger.mp_subscriptions.map((s) => s.org_id));
    let updated = 0;
    const orphaned = [];
    for (const orgId of orgIds) {
      const org = Array.isArray(st.orgs) ? st.orgs.find((o) => o.id === orgId) : null;
      if (!org) {
        orphaned.push(orgId);
        continue;
      }
      const proj = deriveOrgBillingProjection(ledger, orgId, nowMs);
      if (!proj) continue;
      if (!proj.has_committed_mp_state) {
        // Una suscripción pendiente sin pagos ni eventos no sobrescribe asignaciones manuales previas de OWNER
        org.billing_ledger_seq = proj.billing_ledger_seq;
        org.billing_pending_subscription_id = proj.subscription_id;
        org.billing_pending_plan_id = proj.requested_plan_id;
        updated += 1;
        continue;
      }
      org.plan = proj.plan_id;
      org.subscription_status = proj.subscription_status;
      org.grace_until = proj.grace_until;
      org.paid_through = proj.paid_through;
      org.billing_source = proj.source;
      org.billing_ledger_seq = proj.billing_ledger_seq;
      org.billing_pending_review = proj.pending_review;
      org.billing_access_review_required = proj.access_review_required;
      org.billing_pending_subscription_id = null;
      org.billing_pending_plan_id = null;
      updated += 1;
    }
    return { updated, orphaned };
  }

  // Resolución autoritativa en vivo (fail-closed si el libro está corrupto o si la proyección quedó atrasada)
  function getAuthoritativeOrgBilling(orgId, platformState, nowMs) {
    const anchor = (platformState && platformState.ledger_anchor) || (getAnchorFn ? getAnchorFn() : null);
    let loaded;
    try {
      loaded = readVerifiedLedger({ anchor });
    } catch (err) {
      return {
        ok: false,
        code: err.code || 'LEDGER_INTEGRITY_ERROR',
        fail_closed: true,
        plan_id: FREE_PLAN_ID,
        subscription_status: 'suspended',
        allow_read: false,
        allow_export: true,
        allow_write: false,
        preserves_data: true,
        error: err.message
      };
    }
    if (!loaded.exists) {
      return { ok: true, source: 'none', has_mp_subscription: false };
    }
    const proj = deriveOrgBillingProjection(loaded.ledger, orgId, nowMs);
    if (!proj) {
      return { ok: true, source: 'none', has_mp_subscription: false, ledger_seq: loaded.ledger.seq };
    }
    const org = (platformState && Array.isArray(platformState.orgs))
      ? platformState.orgs.find((o) => o.id === orgId)
      : null;
    const projectionStale = !org || org.billing_ledger_seq !== loaded.ledger.seq;
    return {
      ok: true,
      has_mp_subscription: true,
      projection_stale: projectionStale,
      ledger_seq: loaded.ledger.seq,
      projection: proj
    };
  }

  /* ---------- Métodos Etapa 2: consultas aisladas, cancelación IDOR-safe y resoluciones OWNER ---------- */
  function sanitizeSubForOrg(s) {
    return {
      id: s.id,
      env: s.env,
      plan_id: s.plan_id,
      billing_cycle: s.billing_cycle,
      frequency: s.frequency,
      frequency_type: s.frequency_type,
      currency: s.currency,
      amount_ars_snapshot: s.amount_ars_snapshot,
      status: s.status,
      mp_status: s.mp_status,
      paid_through: s.paid_through,
      grace_until: s.grace_until,
      cancel_at_period_end: !!s.cancel_at_period_end,
      cancelled_at: s.cancelled_at,
      pending_review: !!s.pending_review,
      access_review_required: !!s.access_review_required,
      review_reason: s.review_reason || null,
      created_at: s.created_at,
      updated_at: s.updated_at
    };
  }

  function sanitizePaymentForOrg(pay) {
    return {
      id: pay.id,
      mp_payment_id: pay.mp_payment_id,
      subscription_id: pay.subscription_id,
      currency_id: pay.currency_id,
      transaction_amount: pay.transaction_amount,
      transaction_amount_refunded: pay.transaction_amount_refunded,
      mp_status: pay.mp_status,
      mp_status_detail: pay.mp_status_detail,
      effective_financial_state: pay.effective_financial_state,
      date_approved: pay.date_approved,
      period_start: pay.period_start,
      period_end: pay.period_end,
      updated_at: pay.updated_at
    };
  }

  function sanitizeRefundForOrg(r) {
    return {
      id: r.id,
      mp_payment_id: r.mp_payment_id,
      subscription_id: r.subscription_id,
      kind: r.kind,
      amount_ars: r.amount_ars,
      original_amount_ars: r.original_amount_ars,
      period_start: r.period_start,
      period_end: r.period_end,
      review_status: r.review_status,
      created_at: r.created_at,
      resolved_at: r.resolved_at || null
    };
  }

  function sanitizeChargebackForOrg(c) {
    return {
      id: c.id,
      mp_payment_id: c.mp_payment_id,
      subscription_id: c.subscription_id,
      amount_ars: c.amount_ars,
      mp_status_detail: c.mp_status_detail,
      review_status: c.review_status,
      created_at: c.created_at,
      resolved_at: c.resolved_at || null
    };
  }

  function sanitizeTariffPublic(t) {
    return {
      plan_id: t.plan_id,
      billing_cycle: t.billing_cycle,
      currency: t.currency,
      amount_ars: t.amount_ars,
      enabled: !!t.enabled
    };
  }

  function roundArs(n) {
    return Math.round((Number(n) || 0) * 100) / 100;
  }

  function computeOwnerBillingSummary(ledger) {
    const subs = Array.isArray(ledger && ledger.mp_subscriptions) ? ledger.mp_subscriptions : [];
    const pays = Array.isArray(ledger && ledger.mp_payments) ? ledger.mp_payments : [];
    const refs = Array.isArray(ledger && ledger.mp_refunds) ? ledger.mp_refunds : [];
    const cbs = Array.isArray(ledger && ledger.mp_chargebacks) ? ledger.mp_chargebacks : [];
    const orgIds = new Set(subs.map((s) => s.org_id).filter(Boolean));
    const countStatus = (st) => subs.filter((s) => s.status === st).length;
    const underReview = subs.filter((s) => !!s.pending_review || !!s.access_review_required).length;

    // Importes strictly separados: nunca sumar ingresos cobrados con pendientes, reembolsos ni disputas
    let collectedConfirmed = 0;
    let pendingExpected = 0;
    let refundedTotal = 0;
    let disputedChargebacks = 0;

    for (const pay of pays) {
      const amt = Number(pay.transaction_amount) || 0;
      const refAmt = Number(pay.transaction_amount_refunded) || 0;
      const st = pay.effective_financial_state;
      if (st === 'settled_approved' || st === 'partially_refunded_review') {
        collectedConfirmed += Math.max(0, amt - refAmt);
      } else if (st === 'pending' || st === 'in_process' || st === 'authorized') {
        pendingExpected += amt;
      } else if (st === 'chargeback_active' || st === 'disputed_mediation' || st === 'chargeback_reimbursed_review') {
        disputedChargebacks += amt;
      }
      if (refAmt > 0) refundedTotal += refAmt;
    }

    // Si existiera un reembolso registrado cuyo monto aún no estuviera reflejado en payments (resguardo de lectura)
    if (refundedTotal === 0 && refs.length > 0) {
      for (const r of refs) refundedTotal += Number(r.amount_ars) || 0;
    }

    return {
      orgs_with_subscription: orgIds.size,
      subscriptions_total: subs.length,
      active: countStatus('active'),
      pending: countStatus('pending'),
      past_due: countStatus('past_due'),
      canceled: countStatus('canceled'),
      expired: countStatus('expired'),
      suspended: countStatus('suspended'),
      under_review: underReview,
      payments_count: pays.length,
      refunds_count: refs.length,
      chargebacks_count: cbs.length,
      amounts_ars: {
        collected_confirmed: roundArs(collectedConfirmed),
        pending_expected: roundArs(pendingExpected),
        refunded_total: roundArs(refundedTotal),
        disputed_chargebacks: roundArs(disputedChargebacks)
      }
    };
  }

  function getPublicTariffs() {
    const loaded = readVerifiedLedger();
    if (!loaded.exists) {
      return { ok: true, env: mpEnv, billing_enabled: mpEnv !== 'disabled', tariffs: defaultTariffs() };
    }
    return {
      ok: true,
      env: mpEnv,
      billing_enabled: mpEnv !== 'disabled',
      ledger_seq: loaded.ledger.seq,
      tariffs: loaded.ledger.billing_tariffs.map((t) => ({
        plan_id: t.plan_id,
        billing_cycle: t.billing_cycle,
        currency: t.currency,
        amount_ars: t.amount_ars,
        enabled: !!t.enabled,
        updated_at: t.updated_at,
        updated_by: t.updated_by,
        motivo: t.motivo
      }))
    };
  }

  function getPublicBillingCatalog() {
    const base = {
      env: mpEnv,
      billing_enabled: mpEnv !== 'disabled',
      currency: 'ARS',
      grace_days: graceDays,
      tax_note: 'Impuestos y cargos finales según normativa vigente e información oficial de Mercado Pago al habilitar el cobro.',
      cancellation_policy: 'Podés cancelar en cualquier momento sin perder tus datos. Si existe un período pagado verificado por el servidor (paid_through), el acceso se conserva hasta esa fecha; luego la cuenta pasa al plan Ciudadano en modo preservación.',
      receipts_available: false,
      receipts_note: mpEnv === 'disabled'
        ? 'Las facturas y recibos de cobro todavía no están disponibles porque el cobro mediante Mercado Pago está deshabilitado en este entorno (MP_ENV=disabled).'
        : 'Las facturas y recibos de cobro se mostrarán únicamente cuando el proveedor oficial los emita y queden verificados en el servidor.'
    };
    let loaded;
    try {
      loaded = readVerifiedLedger();
    } catch (_) {
      return Object.assign({}, base, {
        ok: false,
        billing_enabled: false,
        integrity_ok: false,
        tariffs: defaultTariffs().map(sanitizeTariffPublic)
      });
    }
    if (!loaded.exists) {
      return Object.assign({}, base, {
        ok: true,
        integrity_ok: true,
        tariffs: defaultTariffs().map(sanitizeTariffPublic)
      });
    }
    return Object.assign({}, base, {
      ok: true,
      integrity_ok: true,
      tariffs: loaded.ledger.billing_tariffs.map(sanitizeTariffPublic)
    });
  }

  function getOrgBillingStatus(orgId, platformState, nowMs) {
    const anchor = (platformState && platformState.ledger_anchor) || (getAnchorFn ? getAnchorFn() : null);
    let loaded;
    try {
      loaded = readVerifiedLedger({ anchor });
    } catch (err) {
      return {
        ok: false,
        env: mpEnv,
        billing_enabled: mpEnv !== 'disabled',
        integrity_ok: false,
        fail_closed: true,
        code: err.code || 'LEDGER_INTEGRITY_ERROR',
        allow_read: false,
        allow_export: true,
        allow_write: false,
        preserves_data: true,
        error: 'El libro financiero no pudo verificarse; acceso pago bloqueado por seguridad.'
      };
    }
    if (!loaded.exists) {
      return {
        ok: true,
        env: mpEnv,
        billing_enabled: mpEnv !== 'disabled',
        integrity_ok: true,
        has_mp_subscription: false,
        projection: null,
        billing_tariffs_public: defaultTariffs().map(sanitizeTariffPublic),
        subscriptions: [],
        payments: [],
        refunds: [],
        chargebacks: [],
        events: []
      };
    }
    const proj = deriveOrgBillingProjection(loaded.ledger, orgId, nowMs);
    const rawSubs = loaded.ledger.mp_subscriptions.filter((s) => s.org_id === orgId);
    const orgSubIds = new Set(rawSubs.map((s) => s.id));
    const subs = rawSubs.map(sanitizeSubForOrg);
    const payments = loaded.ledger.mp_payments.filter((x) => x.org_id === orgId).slice(0, 50).map(sanitizePaymentForOrg);
    const refunds = loaded.ledger.mp_refunds.filter((r) => r.org_id === orgId).slice(0, 50).map(sanitizeRefundForOrg);
    const chargebacks = loaded.ledger.mp_chargebacks.filter((c) => c.org_id === orgId).slice(0, 50).map(sanitizeChargebackForOrg);
    const events = (loaded.ledger.entries || [])
      .filter((e) => {
        if (!e || !e.data || typeof e.data !== 'object') return false;
        if (e.data.org_id === orgId) return true;
        if (e.data.sub_id && orgSubIds.has(e.data.sub_id)) return true;
        if (e.data.subscription_id && orgSubIds.has(e.data.subscription_id)) return true;
        return false;
      })
      .slice(-40)
      .reverse()
      .map((e) => ({
        seq: e.seq,
        type: e.type,
        at: e.at,
        summary: String(e.summary || '').slice(0, 180)
      }));

    return {
      ok: true,
      env: mpEnv,
      billing_enabled: mpEnv !== 'disabled',
      integrity_ok: true,
      fail_closed: false,
      ledger_seq: loaded.ledger.seq,
      has_mp_subscription: !!proj,
      projection: proj,
      billing_tariffs_public: loaded.ledger.billing_tariffs.map(sanitizeTariffPublic),
      subscriptions: subs,
      payments,
      refunds,
      chargebacks,
      events
    };
  }

  function getBillingSnapshotForOwner() {
    const loaded = readVerifiedLedger();
    if (!loaded.exists) {
      return {
        ok: true,
        env: mpEnv,
        billing_enabled: mpEnv !== 'disabled',
        integrity_ok: true,
        ledger_seq: 0,
        summary: computeOwnerBillingSummary({}),
        tariffs: defaultTariffs(),
        subscriptions: [],
        payments: [],
        refunds: [],
        chargebacks: [],
        webhook_events_count: 0
      };
    }
    return {
      ok: true,
      env: mpEnv,
      billing_enabled: mpEnv !== 'disabled',
      integrity_ok: true,
      ledger_seq: loaded.ledger.seq,
      tamper_model: loaded.ledger.tamper_model || 'tamper_evident_sha256',
      anchor: getLedgerAnchor(loaded.ledger),
      summary: computeOwnerBillingSummary(loaded.ledger),
      tariffs: loaded.ledger.billing_tariffs.map((t) => Object.assign({}, t)),
      subscriptions: loaded.ledger.mp_subscriptions.slice(0, 100).map((s) => Object.assign({}, s)),
      payments: loaded.ledger.mp_payments.slice(0, 100).map((x) => Object.assign({}, x)),
      refunds: loaded.ledger.mp_refunds.slice(0, 100).map((r) => Object.assign({}, r)),
      chargebacks: loaded.ledger.mp_chargebacks.slice(0, 100).map((c) => Object.assign({}, c)),
      webhook_events_count: loaded.ledger.mp_webhook_events.length
    };
  }

  function cancelOrgSubscription(params) {
    const p = params || {};
    const orgId = String(p.org_id || '').trim();
    const requestedSubId = p.subscription_id ? String(p.subscription_id).trim() : '';
    if (!orgId) throw makeBillingError('ORG_REQUIRED', 'Se requiere org_id.');
    const loaded = readVerifiedLedger();
    if (!loaded.exists) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'No existen suscripciones registradas para esta organización.');
    let targetSub = null;
    if (requestedSubId) {
      targetSub = loaded.ledger.mp_subscriptions.find((s) => s.id === requestedSubId);
      if (!targetSub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'Suscripción no encontrada.');
      if (targetSub.org_id !== orgId) {
        throw makeBillingError('CROSS_ORG_DENIED', 'No tenés permiso para cancelar una suscripción de otra organización.');
      }
    } else {
      targetSub = loaded.ledger.mp_subscriptions.find((s) => s.org_id === orgId && s.status !== 'expired');
      if (!targetSub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'No existe una suscripción activa o pendiente para cancelar.');
    }
    return recordCancellation({
      subscription_id: targetSub.id,
      mp_preapproval: p.mp_preapproval || null,
      now_ms: p.now_ms,
      actor: p.actor || 'org_admin'
    });
  }

  function resolveRefundReview(params) {
    const p = params || {};
    const mpPaymentId = String(p.mp_payment_id || '').trim();
    const resolution = String(p.resolution || '').trim().toLowerCase();
    const motivo = String(p.motivo || '').trim().slice(0, 260);
    const actor = String(p.actor || 'owner').slice(0, 120);
    if (!mpPaymentId) throw makeBillingError('PAYMENT_REQUIRED', 'Se requiere paymentId.');
    if (!['confirm_revoked', 'keep_active', 'mark_reviewed'].includes(resolution)) {
      throw makeBillingError('INVALID_RESOLUTION', 'Resolución inválida. Valores permitidos: confirm_revoked, keep_active, mark_reviewed.');
    }
    if (motivo.length < 4) {
      throw makeBillingError('REASON_REQUIRED', 'Toda resolución manual de reembolso requiere un motivo (mínimo 4 caracteres).');
    }

    return mutateLedger((ledger, ctx) => {
      const payment = ledger.mp_payments.find((x) => x.mp_payment_id === mpPaymentId);
      if (!payment) throw makeBillingError('PAYMENT_NOT_FOUND', 'Pago no encontrado en el libro financiero.');
      const sub = ledger.mp_subscriptions.find((s) => s.id === payment.subscription_id);
      if (!sub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'Suscripción asociada no encontrada.');
      const refunds = ledger.mp_refunds.filter((r) => r.mp_payment_id === mpPaymentId);
      if (refunds.length === 0) throw makeBillingError('REFUND_NOT_FOUND', 'El pago no posee reembolsos registrados.');
      const nowIso = new Date().toISOString();

      if (resolution === 'keep_active' && payment.effective_financial_state === 'fully_refunded' && sub.revoked_by_payment_id === mpPaymentId) {
        throw makeBillingError('INVALID_RESOLUTION', 'No se puede mantener activo un período vigente cuyo pago fue reembolsado totalmente.');
      }

      // Nunca se borra el historial financiero; solo se agrega metadato de resolución
      for (const r of refunds) {
        r.review_status = 'resolved_' + resolution;
        r.resolved_by = actor;
        r.resolved_at = nowIso;
        r.resolution_motivo = motivo;
      }

      if (resolution === 'confirm_revoked') {
        sub.status = 'suspended';
        sub.revoked_by_payment_id = sub.revoked_by_payment_id || mpPaymentId;
        sub.revoked_at = sub.revoked_at || nowIso;
        sub.paid_through = null;
        sub.grace_until = null;
        sub.cancel_at_period_end = false;
      }
      sub.pending_review = false;
      sub.review_reason = null;
      sub.updated_at = nowIso;

      ctx.markOrgAffected(sub.org_id);
      ctx.addEntry('refund_review_resolved', actor, `Revisión de reembolso resuelta (${mpPaymentId} -> ${resolution}).`, {
        mp_payment_id: mpPaymentId,
        subscription_id: sub.id,
        org_id: sub.org_id,
        resolution,
        motivo
      });
      return { payment: sanitizePaymentForOrg(payment), subscription: Object.assign({}, sub), refunds_resolved: refunds.length };
    }).result;
  }

  function resolveChargebackReview(params) {
    const p = params || {};
    const mpPaymentId = String(p.mp_payment_id || '').trim();
    const resolution = String(p.resolution || '').trim().toLowerCase();
    const motivo = String(p.motivo || '').trim().slice(0, 260);
    const actor = String(p.actor || 'owner').slice(0, 120);
    const nowMs = typeof p.now_ms === 'number' ? p.now_ms : Date.now();
    if (!mpPaymentId) throw makeBillingError('PAYMENT_REQUIRED', 'Se requiere paymentId.');
    if (!['confirm_suspended', 'restore_after_reimbursement', 'mark_reviewed'].includes(resolution)) {
      throw makeBillingError('INVALID_RESOLUTION', 'Resolución inválida. Valores permitidos: confirm_suspended, restore_after_reimbursement, mark_reviewed.');
    }
    if (motivo.length < 4) {
      throw makeBillingError('REASON_REQUIRED', 'Toda resolución manual de contracargo requiere un motivo (mínimo 4 caracteres).');
    }

    return mutateLedger((ledger, ctx) => {
      const payment = ledger.mp_payments.find((x) => x.mp_payment_id === mpPaymentId);
      if (!payment) throw makeBillingError('PAYMENT_NOT_FOUND', 'Pago no encontrado en el libro financiero.');
      const sub = ledger.mp_subscriptions.find((s) => s.id === payment.subscription_id);
      if (!sub) throw makeBillingError('SUBSCRIPTION_NOT_FOUND', 'Suscripción asociada no encontrada.');
      const cbs = ledger.mp_chargebacks.filter((c) => c.mp_payment_id === mpPaymentId);
      if (cbs.length === 0) throw makeBillingError('CHARGEBACK_NOT_FOUND', 'El pago no posee contracargos registrados.');
      const nowIso = new Date(nowMs).toISOString();

      if (resolution === 'restore_after_reimbursement') {
        if (payment.effective_financial_state !== 'chargeback_reimbursed_review') {
          throw makeBillingError('INVALID_RESOLUTION', 'Solo se puede restaurar tras un contracargo efectivamente reembolsado (reimbursed).');
        }
        if (!payment.period_end || Date.parse(payment.period_end) <= nowMs) {
          throw makeBillingError('PERIOD_EXPIRED', 'El período pagado ya venció; no corresponde restaurar acceso.');
        }
        sub.status = 'active';
        sub.paid_through = payment.period_end;
        sub.revoked_by_payment_id = null;
        sub.revoked_at = null;
        sub.grace_until = null;
      } else if (resolution === 'confirm_suspended') {
        sub.status = 'suspended';
        sub.revoked_by_payment_id = sub.revoked_by_payment_id || mpPaymentId;
        sub.revoked_at = sub.revoked_at || nowIso;
        sub.paid_through = null;
        sub.grace_until = null;
        sub.cancel_at_period_end = false;
      }

      // Nunca se borra el registro de contracargo
      for (const c of cbs) {
        c.review_status = 'resolved_' + resolution;
        c.resolved_by = actor;
        c.resolved_at = nowIso;
        c.resolution_motivo = motivo;
      }
      sub.pending_review = false;
      sub.review_reason = null;
      sub.updated_at = nowIso;

      ctx.markOrgAffected(sub.org_id);
      ctx.addEntry('chargeback_review_resolved', actor, `Revisión de contracargo resuelta (${mpPaymentId} -> ${resolution}).`, {
        mp_payment_id: mpPaymentId,
        subscription_id: sub.id,
        org_id: sub.org_id,
        resolution,
        motivo
      });
      return { payment: sanitizePaymentForOrg(payment), subscription: Object.assign({}, sub), chargebacks_resolved: cbs.length };
    }).result;
  }

  return {
    mpEnv,
    ledgerPath,
    lockPath,
    graceDays,
    LEDGER_SCHEMA,
    GENESIS_HASH,
    BILLING_CYCLES,
    MP_PAYMENT_STATUSES,
    EFFECTIVE_FINANCIAL_STATES,
    ALLOWED_FINANCIAL_TRANSITIONS,
    initializeLedger,
    readVerifiedLedger,
    verifyLedgerIntegrity,
    getLedgerAnchor,
    withLedgerLock,
    inspectLock,
    recoverStaleLock,
    setTariff,
    getPublicTariffs,
    getPublicBillingCatalog,
    getBillingSnapshotForOwner,
    getOrgBillingStatus,
    buildPreapprovalPayload,
    registerPendingSubscription,
    recordWebhookEvent,
    updateWebhookEventOutcome,
    applyVerifiedPaymentEvent,
    recordCancellation,
    cancelOrgSubscription,
    resolveRefundReview,
    resolveChargebackReview,
    evaluateDeadlines,
    deriveOrgBillingProjection,
    projectToPlatformState,
    getAuthoritativeOrgBilling,
    addContractualCycleUtc,
    deriveEffectiveFinancialState,
    sanitizeNoSecrets
  };
}

/* ---------- Verificación oficial de firma HMAC-SHA256 de webhooks Mercado Pago ----------
   Formato oficial:
     x-signature: ts=<epoch_seconds>,v1=<hex_hmac_sha256>
     x-request-id: <uuid>
     manifest: id:<data.id lowercase>;request-id:<x-request-id>;ts:<ts>; */
function verifyMercadoPagoWebhookSignature(params) {
  const p = params || {};
  const secret = (typeof p.secret === 'string' ? p.secret : '').trim();
  if (!secret) {
    return { ok: false, reason: 'webhook_secret_missing', error: 'MP_WEBHOOK_SECRET no configurado en servidor.' };
  }
  const xSignature = String(p.xSignature || '').trim();
  const xRequestId = String(p.xRequestId || '').trim();
  const rawDataId = String(p.dataId || '').trim();
  if (!xSignature || !xRequestId || !rawDataId) {
    return { ok: false, reason: 'missing_signature_headers', error: 'Faltan encabezados x-signature, x-request-id o data.id.' };
  }
  if (xRequestId.length > 160 || /[\r\n;:]/.test(xRequestId)) {
    return { ok: false, reason: 'invalid_request_id', error: 'Encabezado x-request-id inválido.' };
  }
  if (rawDataId.length > 120 || !/^[a-zA-Z0-9_-]+$/.test(rawDataId)) {
    return { ok: false, reason: 'invalid_data_id', error: 'Identificador data.id inválido.' };
  }

  let ts = null;
  let v1 = null;
  const parts = xSignature.split(',');
  for (const part of parts) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) return { ok: false, reason: 'malformed_signature', error: 'Estructura de x-signature inválida.' };
    const k = part.slice(0, eqIdx).trim().toLowerCase();
    const v = part.slice(eqIdx + 1).trim();
    if (k === 'ts') {
      if (ts !== null) return { ok: false, reason: 'duplicate_ts', error: 'Parámetro ts duplicado en x-signature.' };
      ts = v;
    } else if (k === 'v1') {
      if (v1 !== null) return { ok: false, reason: 'duplicate_v1', error: 'Parámetro v1 duplicado en x-signature.' };
      v1 = v.toLowerCase();
    }
  }
  if (!ts || !/^\d{10,13}$/.test(ts) || !v1 || !/^[a-f0-9]{64}$/.test(v1)) {
    return { ok: false, reason: 'invalid_signature_format', error: 'Formato de ts o v1 inválido en x-signature.' };
  }

  const nowMs = typeof p.nowMs === 'number' ? p.nowMs : Date.now();
  const maxAgeSec = (typeof p.maxAgeSec === 'number' && p.maxAgeSec > 0) ? p.maxAgeSec : 300;
  const maxSkewSec = 60;
  const tsMs = ts.length >= 13 ? Number(ts) : Number(ts) * 1000;
  const ageSec = (nowMs - tsMs) / 1000;
  if (!Number.isFinite(tsMs) || ageSec > maxAgeSec || ageSec < -maxSkewSec) {
    return { ok: false, reason: 'signature_expired', error: 'Firma webhook fuera de la ventana temporal permitida.' };
  }

  // Según doc oficial de Mercado Pago: data.id alfanumérico en minúsculas en el manifest
  const manifestId = rawDataId.toLowerCase();
  const manifest = `id:${manifestId};request-id:${xRequestId};ts:${ts};`;
  const computed = crypto.createHmac('sha256', secret).update(manifest, 'utf8').digest('hex');
  const bufComputed = Buffer.from(computed, 'hex');
  const bufProvided = Buffer.from(v1, 'hex');
  const match = bufComputed.length === bufProvided.length && crypto.timingSafeEqual(bufComputed, bufProvided);
  if (!match) {
    return { ok: false, reason: 'signature_mismatch', error: 'Firma HMAC-SHA256 de webhook inválida.' };
  }
  return { ok: true, ts: tsMs, data_id: manifestId, request_id: xRequestId };
}

module.exports = {
  createMpBillingService,
  resolveMpEnv,
  verifyLedgerIntegrity,
  getLedgerAnchor,
  verifyMercadoPagoWebhookSignature,
  deriveEffectiveFinancialState,
  addContractualCycleUtc,
  BILLING_CYCLES,
  MP_PAYMENT_STATUSES,
  EFFECTIVE_FINANCIAL_STATES,
  ALLOWED_FINANCIAL_TRANSITIONS,
  LEDGER_SCHEMA,
  GENESIS_HASH,
  DEFAULT_GRACE_DAYS
};
