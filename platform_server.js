/* ===== NEWAR · Macro 10 — Motor de Servidor Seguro, Auth, RBAC, Aislamiento de Clientes y Respaldos =====
   Implementación 100% Node.js nativo ($0, sin dependencias pagas).
   Se monta en server.js sobre Express y también puede probarse de forma aislada con rutas temporales. */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const platformCore = require('./platform_core.js');
const { createAuthService } = require('./auth_service.js');
const { createAuthzService } = require('./authz_service.js');
const ownerSecurity = require('./owner_security.js');
const { createMpBillingService, verifyMercadoPagoWebhookSignature } = require('./mp_billing_service.js');

function sha256Hex(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}

function stableStringify(obj) {
  if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
  if (Array.isArray(obj)) return '[' + obj.map(stableStringify).join(',') + ']';
  const keys = Object.keys(obj).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + stableStringify(obj[k])).join(',') + '}';
}

function hashCredential(rawInput) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(rawInput), salt, 64).toString('hex');
  return { salt, hash: derived };
}

function verifyCredential(rawInput, salt, expectedHex) {
  if (!rawInput || !salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(String(rawInput), String(salt), 64);
    const expected = Buffer.from(String(expectedHex), 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch (_) {
    return false;
  }
}

function safeEqualText(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = crypto.createHash('sha256').update(a).digest();
  const db = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, db);
}

function cleanStr(v, maxLen) {
  return String(v == null ? '' : v).trim().slice(0, maxLen || 200);
}

function slugId(raw, fallback) {
  const s = String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return s || fallback || ('id-' + crypto.randomBytes(4).toString('hex'));
}

function createPlatformService(options) {
  const opts = options || {};
  const rootDir = path.resolve(opts.rootDir || __dirname);
  const storeDir = path.resolve(opts.storeDir || process.env.NEWAR_PLATFORM_DIR || path.join(rootDir, '.newar-store'));
  const backupsDir = path.join(storeDir, 'backups');
  const statePath = path.join(storeDir, 'platform_state.json');
  const startedAt = new Date().toISOString();

  if (!fs.existsSync(storeDir)) fs.mkdirSync(storeDir, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true, mode: 0o700 });

  const sessionMap = new Map();
  const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
  let stateLockChain = Promise.resolve();

  function ensureInsideDir(targetPath, baseDir) {
    const resolved = path.resolve(targetPath);
    const baseResolved = path.resolve(baseDir);
    return resolved.startsWith(baseResolved + path.sep);
  }

  function defaultState() {
    const modFlags = {};
    platformCore.MODULE_CATALOG.forEach((m) => {
      modFlags[m.id] = { enabled: true, nucleo_protegido: !!m.nucleo_protegido };
    });

    return {
      schema: 'newar_platform_state_v1',
      version: '10.0.0',
      updated_at: new Date().toISOString(),
      owner_credential: null, // { email, nombre, salt, hash, kdf, pepperMode, claimed_at }
      owner_bootstrap: ownerSecurity.defaultOwnerBootstrap(),
      owner_mfa: ownerSecurity.defaultOwnerMfa(),
      commercial_params: ownerSecurity.defaultCommercialParams(),
      security_alerts: [],
      payment_events: [],
      global_config: {
        platform_name: 'NEWAR',
        owner_brand: 'Nexus Consultora',
        public_notice: 'Observatorio público de fuentes verificadas de Salta y Argentina. Las investigaciones privadas operan en espacios organizacionales aislados.',
        maintenance_mode: false,
        epistemic_rules_locked: true,
        ontology_locked: true,
        publication: {
          stage: 'desarrollo_local',
          official_repo: 'nexxusconsultora-lab/newar',
          official_branch: 'main',
          last_release_tag: 'v10.0.0-rc1',
          last_reviewed_at: new Date().toISOString(),
          note: 'La publicación hacia GitHub / GitHub Pages requiere sincronización explícita del propietario.'
        }
      },
      modules: modFlags,
      sources_overlay: {},
      agents: {
        institucional: { enabled: true, nombre: 'Agente Institucional', rigor: 'Cita directa y no inferencia' },
        economico: { enabled: true, nombre: 'Agente Económico', rigor: 'Series oficiales INDEC/DGE/BCRA con brechas' },
        territorial: { enabled: true, nombre: 'Agente Territorial', rigor: '60 municipios y 23 departamentos Georef' },
        legislativo: { enabled: true, nombre: 'Agente Legislativo', rigor: 'Órdenes del día, actas y expedientes' },
        osint_atlas: { enabled: true, nombre: 'Agente Atlas OSINT', rigor: 'Descubrimiento sin auto-fusión de homónimos' }
      },
      plans: JSON.parse(JSON.stringify(platformCore.COMMERCIAL_PLANS)),
      ads: JSON.parse(JSON.stringify(platformCore.DEFAULT_AD_CONFIG)),
      orgs: [],
      users: [],
      individual_users: [],
      auth_identities: [],
      auth_tokens: [],
      auth_sessions: [],
      rate_limits: {},
      personal_workspaces: {},
      org_workspaces: {},
      versions: [
        {
          version: '10.0.0',
          at: new Date().toISOString(),
          by: 'sistema',
          summary: 'Inicialización de arquitectura Macro 10: entornos OWNER, PUBLIC y CLIENTES, RBAC de servidor y respaldos verificados.'
        }
      ],
      modifications: [],
      integrity_baseline: null,
      plan_history: [],
      audit_log: []
    };
  }

  function loadState() {
    if (!fs.existsSync(statePath)) {
      const init = defaultState();
      saveState(init);
      return init;
    }
    try {
      const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      const base = defaultState();
      return Object.assign({}, base, parsed, {
        owner_bootstrap: Object.assign({}, ownerSecurity.defaultOwnerBootstrap(), parsed.owner_bootstrap || {}),
        owner_mfa: Object.assign({}, ownerSecurity.defaultOwnerMfa(), parsed.owner_mfa || {}, {
          recovery_codes: (parsed.owner_mfa && Array.isArray(parsed.owner_mfa.recovery_codes)) ? parsed.owner_mfa.recovery_codes : []
        }),
        commercial_params: ownerSecurity.sanitizeCommercialParams(parsed.commercial_params, base.commercial_params),
        security_alerts: Array.isArray(parsed.security_alerts) ? parsed.security_alerts : [],
        payment_events: Array.isArray(parsed.payment_events) ? parsed.payment_events : [],
        global_config: Object.assign({}, base.global_config, parsed.global_config || {}),
        ads: platformCore.sanitizeAdConfig(parsed.ads || base.ads),
        plans: Array.isArray(parsed.plans) && parsed.plans.length >= 4 ? parsed.plans : base.plans,
        orgs: Array.isArray(parsed.orgs) ? parsed.orgs : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        individual_users: Array.isArray(parsed.individual_users) ? parsed.individual_users : [],
        auth_identities: Array.isArray(parsed.auth_identities) ? parsed.auth_identities : [],
        auth_tokens: Array.isArray(parsed.auth_tokens) ? parsed.auth_tokens : [],
        auth_sessions: Array.isArray(parsed.auth_sessions) ? parsed.auth_sessions : [],
        rate_limits: (parsed.rate_limits && typeof parsed.rate_limits === 'object' && !Array.isArray(parsed.rate_limits)) ? parsed.rate_limits : {},
        personal_workspaces: parsed.personal_workspaces && typeof parsed.personal_workspaces === 'object' ? parsed.personal_workspaces : {},
        org_workspaces: parsed.org_workspaces && typeof parsed.org_workspaces === 'object' ? parsed.org_workspaces : {},
        versions: Array.isArray(parsed.versions) ? parsed.versions : base.versions,
        modifications: Array.isArray(parsed.modifications) ? parsed.modifications : [],
        plan_history: Array.isArray(parsed.plan_history) ? parsed.plan_history : [],
        audit_log: Array.isArray(parsed.audit_log) ? parsed.audit_log : []
      });
    } catch (_) {
      // Preservar copia íntegra del archivo corrupto antes de inicializar estado seguro (no sobrescribir evidencia)
      try {
        const stamp = new Date().toISOString().replace(/[:.]/g, '-') + '_' + crypto.randomBytes(4).toString('hex');
        const corruptBackup = path.join(backupsDir, `platform_state.corrupt.${stamp}.json`);
        if (ensureInsideDir(corruptBackup, backupsDir) && fs.existsSync(statePath)) {
          fs.copyFileSync(statePath, corruptBackup);
          try { fs.chmodSync(corruptBackup, 0o600); } catch (_) {}
          console.warn('[NEWAR] platform_state.json ilegible; copia resguardada en backups/. Se inicia estado seguro.');
        }
      } catch (bakErr) {
        console.warn('[NEWAR] No se pudo resguardar copia del estado corrupto.');
      }
      const recovered = defaultState();
      saveState(recovered);
      return recovered;
    }
  }

  function saveState(nextState) {
    nextState.updated_at = new Date().toISOString();
    const tmpPath = path.join(
      storeDir,
      '.tmp_state_' + process.pid + '_' + Date.now() + '_' + crypto.randomBytes(6).toString('hex') + '.json'
    );
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, statePath);
    return nextState;
  }

  // Serialización intra-proceso: evita interleaving entre operaciones asíncronas.
  // NOTA: Un mutex en memoria NO provee transacciones ACID entre múltiples procesos o contenedores sobre JSON.
  function withStateLock(fn) {
    const run = stateLockChain.then(() => fn());
    stateLockChain = run.catch(() => {});
    return run;
  }

  // Operación síncrona lectura-modificación-escritura atómica dentro del hilo único de Node.js.
  function updateState(mutator) {
    const st = loadState();
    let shouldSave = true;
    const ctx = {
      skipSave() { shouldSave = false; }
    };
    const result = mutator(st, ctx);
    if (shouldSave) saveState(st);
    return result;
  }

  function appendAudit(st, entry) {
    const rec = Object.assign({
      id: 'aud_' + crypto.randomBytes(6).toString('hex'),
      at: new Date().toISOString(),
      action: 'unknown',
      actor_id: 'anon',
      actor_role: 'public',
      org_id: null,
      status: 'ok',
      detail: ''
    }, entry || {});
    st.audit_log.unshift(rec);
    if (st.audit_log.length > 500) st.audit_log = st.audit_log.slice(0, 500);
    return rec;
  }

  function appendMod(st, actor, target, summary) {
    st.modifications.unshift({
      id: 'mod_' + crypto.randomBytes(5).toString('hex'),
      at: new Date().toISOString(),
      actor: actor || 'owner',
      target: cleanStr(target, 80),
      summary: cleanStr(summary, 240)
    });
    if (st.modifications.length > 300) st.modifications = st.modifications.slice(0, 300);
  }

  function sanitizeUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      email: u.email,
      nombre: u.nombre,
      role: u.role,
      org_id: u.org_id,
      active: u.active !== false,
      created_at: u.created_at,
      last_login_at: u.last_login_at || null
    };
  }

  const bootstrapTokenOverride = (typeof opts.ownerBootstrapToken === 'string' && opts.ownerBootstrapToken.trim())
    ? opts.ownerBootstrapToken.trim()
    : undefined;
  const mfaKeyOverride = (typeof opts.ownerMfaKey === 'string' && opts.ownerMfaKey.trim())
    ? opts.ownerMfaKey.trim()
    : undefined;
  const ownerMfaEnforced = opts.requireOwnerMfa !== false;

  function getOwnerAuthMeta(st) {
    const claimed = !!(st.owner_credential && st.owner_credential.hash);
    const bootstrapConsumed = ownerSecurity.isBootstrapConsumed(st);
    const mfaEnabled = !!(st.owner_mfa && st.owner_mfa.enabled);
    return {
      configured: claimed,
      mode: claimed ? (mfaEnabled ? 'claimed_scrypt_mfa' : 'claimed_scrypt_mfa_pending') : 'unclaimed',
      claim_required: !claimed && !bootstrapConsumed,
      bootstrap_mode: 'cli_only',
      bootstrap_consumed: bootstrapConsumed,
      mfa_enabled: mfaEnabled,
      mfa_required: ownerMfaEnforced
    };
  }

  function sanitizeIndividualUser(u) {
    if (!u) return null;
    return {
      id: u.id,
      user_kind: 'individual',
      email: u.email,
      nombre: u.nombre,
      role: 'member',
      org_id: null,
      plan: u.plan || 'ciudadano',
      subscription_status: u.subscription_status || 'active',
      email_verified: u.email_verified === true,
      active: u.active !== false,
      created_at: u.created_at || null,
      last_login_at: u.last_login_at || null
    };
  }

  function listSanitizedOwnerSessions(st, currentDigest) {
    const now = Date.now();
    return (Array.isArray(st.auth_sessions) ? st.auth_sessions : [])
      .filter((s) => s && s.user_kind === 'owner' && !s.revoked_at && s.expires_at > now)
      .map((s) => ({
        session_ref: s.digest.slice(0, 12),
        is_current: s.digest === currentDigest,
        auth_method: s.auth_method || 'email_password',
        mfa_verified: s.mfa_verified === true,
        reauth_at: s.reauth_at || null,
        created_at: s.created_at,
        expires_at: s.expires_at
      }));
  }

  function isOwnerPasswordValid(st, rawPwd) {
    if (!st.owner_credential || !st.owner_credential.hash) return false;
    if (st.owner_credential.kdf === 'scrypt_v2') {
      return authService.verifyPassword(
        rawPwd,
        st.owner_credential.salt,
        st.owner_credential.hash,
        st.owner_credential.kdf,
        st.owner_credential.pepperMode
      );
    }
    return verifyCredential(rawPwd, st.owner_credential.salt, st.owner_credential.hash);
  }

  const authService = createAuthService({
    loadState,
    saveState,
    updateState,
    withStateLock,
    appendAudit,
    fetchImpl: opts.fetchImpl,
    onTokenGenerated: opts.onTokenGenerated,
    googleJwksOverride: opts.googleJwksOverride,
    config: opts.authConfig
  });

  const mpWebhookSecret = (typeof opts.mpWebhookSecret === 'string')
    ? opts.mpWebhookSecret.trim()
    : String(process.env.MP_WEBHOOK_SECRET || '').trim();
  const mpServerClient = (opts.mpServerClient && typeof opts.mpServerClient === 'object') ? opts.mpServerClient : null;
  let projectingFromLedger = false;

  const mpBillingService = createMpBillingService({
    rootDir,
    storeDir,
    mpEnv: opts.mpEnv,
    hmacKey: opts.ledgerHmacKey,
    requireHmac: opts.requireLedgerHmac,
    getAnchor() {
      try {
        if (!fs.existsSync(statePath)) return null;
        const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'));
        return (parsed && parsed.ledger_anchor) || null;
      } catch (_) {
        return null;
      }
    },
    onAfterLedgerCommit({ ledger }) {
      if (projectingFromLedger) return;
      projectingFromLedger = true;
      try {
        updateState((st) => {
          mpBillingService.projectToPlatformState(st, ledger);
        });
      } finally {
        projectingFromLedger = false;
      }
    }
  });

  function syncLedgerIntoStateObj(st, preferredAnchor) {
    try {
      const anchor = preferredAnchor !== undefined ? preferredAnchor : (st.ledger_anchor || null);
      const loaded = mpBillingService.readVerifiedLedger({ anchor });
      if (!loaded.exists) {
        return { ok: true, exists: false, updated: 0 };
      }
      const proj = mpBillingService.projectToPlatformState(st, loaded.ledger);
      return { ok: true, exists: true, updated: proj.updated, orphaned: proj.orphaned, ledger_seq: loaded.ledger.seq };
    } catch (err) {
      return {
        ok: false,
        code: (err && err.code) || 'LEDGER_INTEGRITY_ERROR',
        error: 'El libro financiero no pudo verificarse; no se inventan ni reactivan estados comerciales.'
      };
    }
  }

  function reconcilePlatformStateFromLedger() {
    if (projectingFromLedger) return { ok: true, skipped: true };
    projectingFromLedger = true;
    try {
      return updateState((st, ctx) => {
        const res = syncLedgerIntoStateObj(st);
        if (!res.ok || !res.exists) ctx.skipSave();
        return res;
      });
    } finally {
      projectingFromLedger = false;
    }
  }

  const authzService = createAuthzService({
    loadState,
    updateState,
    appendAudit,
    moduleCatalog: platformCore.MODULE_CATALOG,
    billingService: mpBillingService,
    onReconcileBilling: () => reconcilePlatformStateFromLedger()
  });

  function checkRateLimit(key) {
    const info = authService.checkLimit('login_platform', key, 10, 5 * 60 * 1000);
    return {
      blocked: info.blocked,
      retry_after_sec: info.retryAfterSec,
      _info: info
    };
  }

  function recordAuthFail(key, preInfo) {
    const info = preInfo || authService.checkLimit('login_platform', key, 10, 5 * 60 * 1000);
    authService.hitLimit(info);
  }

  function clearAuthFail(key) {
    authService.clearLimit('login_platform', key);
  }

  function issueSession(actor, stRef, optsSession) {
    const targetState = stRef || loadState();
    const issued = authService.issuePersistedSession(targetState, actor, optsSession);
    if (!stRef) saveState(targetState);
    sessionMap.set(issued.session.digest, issued.session);
    return issued;
  }

  function authenticateRequest(req) {
    // Fuente única de verdad: sesiones persistidas en st.auth_sessions.
    // Se elimina el fallback a sessionMap para que revocaciones, usuarios deshabilitados,
    // organizaciones suspendidas y degradaciones de rol apliquen de inmediato también a Bearer.
    return authService.authenticatePersisted(req);
  }

  function revokeSession(req, res) {
    const extracted = authService.extractTokenFromReq(req);
    if (extracted) {
      const digest = sha256Hex(extracted.token);
      sessionMap.delete(digest);
      updateState((st, ctx) => {
        const changed = authService.revokeSessionByDigest(st, digest);
        if (!changed) ctx.skipSave();
      });
    }
    if (res) authService.clearSessionCookie(req, res);
    return !!extracted;
  }

  /* ---------- Integridad de archivos principales y datos ---------- */
  const INTEGRITY_TARGETS = [
    'index.html',
    'server.js',
    'app_core.js',
    'app_briefing.js',
    'mundo.js',
    'elecciones.js',
    'temporal_core.js',
    'clasificacion_core.js',
    'clasificacion_ui.js',
    'electoral_salta_core.js',
    'consulta_core.js',
    'ontologia_core.js',
    'atlas_core.js',
    'estadisticas_core.js',
    'workspace_core.js',
    'platform_core.js',
    'platform_server.js',
    'platform_ui.js',
    'etapa10_ui.js',
    'data/aggregates.json',
    'data/elecciones.json',
    'data/fuentes_index.json',
    'data/trazabilidad_documental.json',
    'data/politicians.json'
  ];

  function computeIntegrityReport(st) {
    const current = {};
    const jsonChecks = [];
    for (const rel of INTEGRITY_TARGETS) {
      const abs = path.join(rootDir, rel);
      if (fs.existsSync(abs)) {
        const buf = fs.readFileSync(abs);
        current[rel] = { exists: true, size: buf.length, sha256: sha256Hex(buf) };
        if (rel.endsWith('.json')) {
          try {
            JSON.parse(buf.toString('utf8'));
            jsonChecks.push({ file: rel, valid_json: true });
          } catch (e) {
            jsonChecks.push({ file: rel, valid_json: false, error: e.message });
          }
        }
      } else {
        current[rel] = { exists: false, size: 0, sha256: null };
      }
    }

    const baseline = st.integrity_baseline && st.integrity_baseline.files ? st.integrity_baseline.files : null;
    const changed = [];
    const missing = [];
    const unchanged = [];
    Object.keys(current).forEach((rel) => {
      if (!current[rel].exists) {
        missing.push(rel);
      } else if (baseline && baseline[rel] && baseline[rel].sha256 !== current[rel].sha256) {
        changed.push({ file: rel, baseline_sha256: baseline[rel].sha256, current_sha256: current[rel].sha256 });
      } else {
        unchanged.push(rel);
      }
    });

    const invalidJson = jsonChecks.filter((c) => !c.valid_json);
    const adSafe = !!(st.ads && st.ads.policy && st.ads.policy.no_altera_busquedas && !st.ads.external_providers_enabled);

    return {
      checked_at: new Date().toISOString(),
      has_baseline: !!baseline,
      baseline_at: st.integrity_baseline ? st.integrity_baseline.captured_at : null,
      files_checked: INTEGRITY_TARGETS.length,
      unchanged_count: unchanged.length,
      changed_files: changed,
      missing_files: missing,
      json_consistency_ok: invalidJson.length === 0,
      invalid_json_files: invalidJson,
      epistemic_rules_locked: !!(st.global_config && st.global_config.epistemic_rules_locked),
      ad_isolation_verified: adSafe,
      overall_ok: invalidJson.length === 0 && adSafe && missing.length === 0,
      files: current
    };
  }

  /* ---------- Validación y restauración de respaldos ---------- */
  const INDIVIDUAL_CREDENTIAL_FIELDS = ['passwordSalt', 'passwordHash', 'passwordKdf', 'passwordPepperMode'];

  function sanitizeIndividualUserForBackup(u) {
    if (!u || typeof u !== 'object') return null;
    const copy = {};
    for (const [k, v] of Object.entries(u)) {
      if (INDIVIDUAL_CREDENTIAL_FIELDS.includes(k)) continue;
      copy[k] = v;
    }
    return copy;
  }

  function buildBackupBundle(st) {
    const rawIndividuals = Array.isArray(st.individual_users) ? st.individual_users : [];
    const safeIndividuals = rawIndividuals.map(sanitizeIndividualUserForBackup).filter(Boolean);
    const indIds = new Set(safeIndividuals.map((u) => u.id).filter(Boolean));
    const safePersonalWorkspaces = {};
    if (st.personal_workspaces && typeof st.personal_workspaces === 'object' && !Array.isArray(st.personal_workspaces)) {
      for (const [uid, ws] of Object.entries(st.personal_workspaces)) {
        if (indIds.has(uid) && ws && typeof ws === 'object' && !Array.isArray(ws)) {
          safePersonalWorkspaces[uid] = ws;
        }
      }
    }
    const payload = {
      schema: 'newar_owner_platform_state_v1',
      version: st.version,
      global_config: st.global_config,
      modules: st.modules,
      sources_overlay: st.sources_overlay,
      agents: st.agents,
      plans: st.plans,
      ads: st.ads,
      orgs: st.orgs,
      users: st.users,
      individual_users: safeIndividuals,
      org_workspaces: st.org_workspaces,
      personal_workspaces: safePersonalWorkspaces,
      versions: st.versions,
      modifications: st.modifications,
      integrity_baseline: st.integrity_baseline,
      ledger_anchor: st.ledger_anchor || null
    };
    const payloadJson = stableStringify(payload);
    return {
      schema: 'newar_owner_platform_backup_v1',
      exported_at: new Date().toISOString(),
      integrity: {
        algorithm: 'sha256',
        payload_sha256: sha256Hex(payloadJson)
      },
      counts: {
        orgs: payload.orgs.length,
        users: payload.users.length,
        individual_users: payload.individual_users.length,
        versions: payload.versions.length
      },
      payload
    };
  }

  function validateBackupBundle(bundle) {
    if (!bundle || typeof bundle !== 'object') return { ok: false, error: 'El respaldo debe ser un objeto JSON válido.' };
    if (bundle.schema !== 'newar_owner_platform_backup_v1') {
      return { ok: false, error: 'Esquema de respaldo no reconocido.' };
    }
    if (!bundle.payload || typeof bundle.payload !== 'object') {
      return { ok: false, error: 'El respaldo no contiene payload.' };
    }
    if (!bundle.integrity || bundle.integrity.algorithm !== 'sha256' || !bundle.integrity.payload_sha256) {
      return { ok: false, error: 'Falta verificación SHA-256 en el respaldo.' };
    }
    const recomputed = sha256Hex(stableStringify(bundle.payload));
    if (recomputed !== bundle.integrity.payload_sha256) {
      return { ok: false, error: 'Checksum SHA-256 inválido: el archivo fue alterado o está dañado.' };
    }
    const p = bundle.payload;
    if (!Array.isArray(p.orgs) || !Array.isArray(p.users) || !Array.isArray(p.plans)) {
      return { ok: false, error: 'Consistencia de datos inválida (orgs/users/plans faltantes).' };
    }
    const validSubStatuses = new Set(authzService.SUBSCRIPTION_STATUSES);
    for (const o of p.orgs) {
      if (!o || !o.id) {
        return { ok: false, error: 'Organización inválida en respaldo.' };
      }
      if (o.subscription_status !== undefined && o.subscription_status !== null && !validSubStatuses.has(String(o.subscription_status).trim().toLowerCase())) {
        return { ok: false, error: 'Estado de suscripción inválido en organización del respaldo: ' + o.subscription_status };
      }
    }
    for (const pl of p.plans) {
      if (!pl || !pl.id || String(pl.id).toLowerCase() === 'owner') {
        return { ok: false, error: 'Plan comercial inválido en respaldo.' };
      }
      if (pl.entitlements && typeof pl.entitlements === 'object') {
        for (const ek of Object.keys(pl.entitlements)) {
          if (ek.startsWith('owner:')) {
            return { ok: false, error: 'Respaldo rechazado: plan comercial intenta otorgar permiso OWNER (' + ek + ').' };
          }
        }
      }
    }
    const orgIds = new Set(p.orgs.map((o) => o && o.id).filter(Boolean));
    for (const u of p.users) {
      if (!u || !u.id || !u.email || !orgIds.has(u.org_id)) {
        return { ok: false, error: 'Usuario inconsistente o sin organización válida en respaldo: ' + (u && u.email || 'desconocido') };
      }
      if (!['org_admin', 'analista', 'usuario'].includes(u.role)) {
        return { ok: false, error: 'Rol inválido en usuario del respaldo: ' + u.role };
      }
    }
    const indIds = new Set();
    if (p.individual_users !== undefined) {
      if (!Array.isArray(p.individual_users)) {
        return { ok: false, error: 'Consistencia inválida: individual_users debe ser un arreglo.' };
      }
      for (const iu of p.individual_users) {
        if (!iu || !iu.id || !iu.email) {
          return { ok: false, error: 'Usuario individual inválido en respaldo.' };
        }
        if (indIds.has(iu.id)) {
          return { ok: false, error: 'Identificador duplicado en individual_users del respaldo: ' + iu.id };
        }
        if (iu.role !== 'member' || (iu.org_id !== null && iu.org_id !== undefined)) {
          return { ok: false, error: 'Respaldo rechazado: usuario individual con rol u organización inválida (' + iu.id + ').' };
        }
        for (const credField of INDIVIDUAL_CREDENTIAL_FIELDS) {
          if (Object.prototype.hasOwnProperty.call(iu, credField)) {
            return { ok: false, error: 'Respaldo rechazado: individual_users no debe incluir credenciales (' + credField + ').' };
          }
        }
        indIds.add(iu.id);
      }
    }
    if (p.personal_workspaces !== undefined) {
      if (!p.personal_workspaces || typeof p.personal_workspaces !== 'object' || Array.isArray(p.personal_workspaces)) {
        return { ok: false, error: 'Consistencia inválida: personal_workspaces debe ser un objeto.' };
      }
      if (p.individual_users !== undefined) {
        for (const uid of Object.keys(p.personal_workspaces)) {
          if (!indIds.has(uid)) {
            return { ok: false, error: 'Espacio personal huérfano en respaldo sin usuario individual correspondiente: ' + uid };
          }
        }
      }
    }
    return { ok: true };
  }

  function savePreRestoreSnapshot(st) {
    const snapId = 'pre_' + new Date().toISOString().replace(/[:.]/g, '-') + '_' + crypto.randomBytes(3).toString('hex');
    const target = path.join(backupsDir, snapId + '.json');
    if (!ensureInsideDir(target, backupsDir)) throw new Error('Ruta de respaldo inválida');
    fs.writeFileSync(target, JSON.stringify({ saved_at: new Date().toISOString(), state: st }, null, 2), { mode: 0o600 });
    return snapId;
  }

  function listPreRestoreSnapshots() {
    if (!fs.existsSync(backupsDir)) return [];
    return fs.readdirSync(backupsDir)
      .filter((n) => n.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, 20)
      .map((n) => {
        const full = path.join(backupsDir, n);
        const stat = fs.statSync(full);
        return { id: n.replace(/\.json$/, ''), filename: n, size: stat.size, created_at: stat.mtime.toISOString() };
      });
  }

  /* ---------- Lectura segura de fuentes oficiales (sin modificar data/) ---------- */
  function readGlobalSourcesSummary(st) {
    const fidxPath = path.join(rootDir, 'data', 'fuentes_index.json');
    const cicloPath = path.join(rootDir, 'data', 'fuentes_estado_ciclo.json');
    let totalCatalogadas = 0;
    let items = [];
    try {
      if (fs.existsSync(fidxPath)) {
        const fidx = JSON.parse(fs.readFileSync(fidxPath, 'utf8'));
        const fMap = fidx && fidx.fuentes ? fidx.fuentes : {};
        const keys = Object.keys(fMap);
        totalCatalogadas = keys.length;
        items = keys.slice(0, 80).map((fid) => {
          const f = fMap[fid] || {};
          const ov = (st.sources_overlay && st.sources_overlay[fid]) || {};
          return {
            id: fid,
            nombre: f.nombre || f.titulo || fid,
            ambito: f.ambito || f.jurisdiccion || 'Salta',
            tipo: f.tipo || 'oficial',
            url: f.url_canonica || f.url_oficial || '',
            enabled: ov.enabled !== false,
            owner_note: ov.owner_note || ''
          };
        });
      }
    } catch (_) {}
    let cicloSummary = null;
    try {
      if (fs.existsSync(cicloPath)) {
        const c = JSON.parse(fs.readFileSync(cicloPath, 'utf8'));
        cicloSummary = c && c.resumen ? c.resumen : { keys: Object.keys(c || {}).length };
      }
    } catch (_) {}
    return { total_catalogadas: totalCatalogadas, muestra_control: items, ciclo_estado: cicloSummary };
  }

  /* ---------- Enrutador Express ---------- */
  function attachToExpress(app, expressLib) {
    const jsonParser = expressLib.json({ limit: '2mb' });

    function getClientKey(req, extra) {
      const ip = req.ip || (req.socket && req.socket.remoteAddress) || 'local';
      return ip + '|' + String(extra || '');
    }

    function requireAuth(req, res, next) {
      const sess = authenticateRequest(req);
      if (!sess) {
        return res.status(401).json({ ok: false, error: 'Autenticación requerida o sesión expirada.' });
      }
      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        if (!authService.enforceCookieCsrf(req, res, sess)) return;
      }
      req.auth = sess;
      next();
    }

    const requireOwner = authzService.requireOwnerProtected();

    function requireOwnerMfa(req, res, next) {
      if (!ownerMfaEnforced) return next();
      const st = loadState();
      if (!st.owner_mfa || !st.owner_mfa.enabled) {
        return res.status(403).json({
          ok: false,
          code: 'MFA_ENROLLMENT_REQUIRED',
          error: 'Debés activar MFA (TOTP) y resguardar tus códigos de recuperación antes de usar funciones críticas de OWNER.'
        });
      }
      if (!req.auth || req.auth.mfaVerified !== true) {
        return res.status(403).json({
          ok: false,
          code: 'MFA_VERIFICATION_REQUIRED',
          error: 'Esta sesión privilegiada requiere verificación MFA activa.'
        });
      }
      next();
    }

    function requireOwnerReauth(req, res, next) {
      if (!ownerMfaEnforced) return next();
      const now = Date.now();
      const reauthAt = (req.auth && typeof req.auth.reauthAt === 'number') ? req.auth.reauthAt : 0;
      if (!reauthAt || (now - reauthAt) > ownerSecurity.OWNER_REAUTH_MAX_MS) {
        return res.status(403).json({
          ok: false,
          code: 'REAUTH_REQUIRED',
          error: 'Por seguridad, confirmá nuevamente tu contraseña y código MFA para ejecutar esta acción sensible.'
        });
      }
      next();
    }

    function requireOrgAccess(allowedRoles, capability) {
      return authzService.requireOrgEntitlement(capability || 'org:workspace_read', allowedRoles);
    }

    /* --- Público (solo información no sensible) --- */
    app.get('/api/platform/status', (req, res) => {
      const st = loadState();
      const ownerMeta = getOwnerAuthMeta(st);
      const sess = authenticateRequest(req);
      res.json({
        ok: true,
        mode: 'server',
        started_at: startedAt,
        version: st.version,
        environments: platformCore.ENVIRONMENTS,
        roles: Object.keys(platformCore.ROLES),
        owner_auth: ownerMeta,
        public_config: {
          platform_name: st.global_config.platform_name,
          owner_brand: st.global_config.owner_brand,
          public_notice: st.global_config.public_notice,
          maintenance_mode: !!st.global_config.maintenance_mode,
          epistemic_rules_locked: true,
          ontology_locked: true
        },
        modules: st.modules,
        plans: authzService.hydratePlans(st.plans),
        billing_public: mpBillingService.getPublicBillingCatalog(),
        ad_config: st.ads,
        auth_providers: (() => {
          const cfg = authService.getOAuthConfig();
          return {
            email_password: true,
            google: { configured: cfg.google.configured },
            facebook: { configured: cfg.facebook.configured },
            mail_mode: cfg.mailMode
          };
        })(),
        session: sess ? {
          userId: sess.userId,
          userKind: sess.userKind || (sess.role === 'owner' ? 'owner' : (sess.orgId ? 'org' : 'individual')),
          email: sess.email,
          nombre: sess.nombre,
          role: sess.role,
          orgId: sess.orgId,
          emailVerified: sess.emailVerified !== false,
          mfaVerified: sess.mfaVerified === true,
          reauthAt: sess.reauthAt || 0,
          expiresAt: sess.expiresAt
        } : null
      });
    });

    /* --- Catálogo público de planes y tarifas (solo lectura, sin datos privados ni secretos) --- */
    app.get('/api/billing/plans', (req, res) => {
      const st = loadState();
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        plans: authzService.hydratePlans(st.plans),
        billing: mpBillingService.getPublicBillingCatalog()
      });
    });

    /* --- Rutas de identidad, registro, verificación, recuperación y OAuth --- */
    authService.attachRoutes(app, jsonParser);

    /* --- Autenticación (sin ruta pública de bootstrap OWNER: solo scripts/bootstrap_owner.js) --- */

    app.post('/api/auth/login', jsonParser, (req, res) => {
      const body = req.body || {};
      const kind = body.kind === 'owner' ? 'owner' : 'client';
      const email = authService.normalizeEmail(body.email) || cleanStr(body.email, 120).toLowerCase();
      const secretVal = String(body.passcode || body.password || '');
      const rlKey = getClientKey(req, kind + ':' + (email || 'owner'));
      const rl = checkRateLimit(rlKey);
      if (rl.blocked) {
        res.setHeader('Retry-After', String(rl.retry_after_sec));
        return res.status(429).json({ ok: false, error: 'Demasiados intentos fallidos. Esperá ' + rl.retry_after_sec + ' s.' });
      }

      const outcome = updateState((st, ctx) => {
        if (kind === 'owner') {
          if (!st.owner_credential || !st.owner_credential.hash) {
            authService.runDummyPasswordCheck(secretVal);
            authService.hitLimitInState(st, rl._info);
            return { status: 401, body: { ok: false, error: 'La cuenta OWNER todavía no fue inicializada.' } };
          }
          const ownerEmail = authService.normalizeEmail(st.owner_credential.email);
          const ownerName = st.owner_credential.nombre || 'Propietario NEWAR';
          const emailMatches = !!(email && email === ownerEmail);
          const pwdValid = emailMatches && isOwnerPasswordValid(st, secretVal);
          if (!pwdValid) {
            if (!emailMatches) authService.runDummyPasswordCheck(secretVal);
            authService.hitLimitInState(st, rl._info);
            ownerSecurity.appendSecurityAlert(st, {
              severity: 'warning',
              category: 'owner_login_failed',
              actor_id: email || 'owner',
              message: 'Intento fallido de inicio de sesión en cuenta OWNER.'
            });
            appendAudit(st, { action: 'login_failed', actor_id: email || 'owner', actor_role: 'public', status: 'denied', detail: 'Credencial inválida para NEWAR OWNER' });
            return { status: 401, body: { ok: false, error: 'Credenciales de propietario inválidas.' } };
          }

          let mfaVerified = false;
          let authMethod = 'email_password';
          let usedRecoveryCode = false;
          const mfaEnabled = !!(st.owner_mfa && st.owner_mfa.enabled);
          if (mfaEnabled) {
            const totpCode = cleanStr(body.totp_code || '', 12);
            const recoveryCode = cleanStr(body.recovery_code || '', 32);
            if (!totpCode && !recoveryCode) {
              ctx.skipSave();
              return {
                status: 401,
                body: {
                  ok: false,
                  code: 'MFA_REQUIRED',
                  mfa_required: true,
                  error: 'Ingresá tu código TOTP de 6 dígitos o un código de recuperación de un solo uso.'
                }
              };
            }
            if (totpCode) {
              const plainSecret = ownerSecurity.decryptMfaSecret(st.owner_mfa.secret_enc, storeDir, mfaKeyOverride);
              const check = plainSecret ? ownerSecurity.verifyTotp(plainSecret, totpCode, st.owner_mfa.last_totp_step) : { ok: false, reason: 'decrypt_failed' };
              if (!check.ok) {
                authService.hitLimitInState(st, rl._info);
                ownerSecurity.appendSecurityAlert(st, {
                  severity: 'high',
                  category: 'owner_mfa_failed',
                  actor_id: 'owner',
                  message: check.reason === 'replay' ? 'Intento de reutilización de código TOTP en cuenta OWNER.' : 'Código TOTP inválido en inicio de sesión OWNER.'
                });
                appendAudit(st, { action: 'login_owner_mfa_failed', actor_id: 'owner', actor_role: 'public', status: 'denied', detail: 'MFA TOTP rechazado (' + check.reason + ')' });
                return { status: 401, body: { ok: false, code: 'MFA_INVALID', mfa_required: true, error: check.reason === 'replay' ? 'Ese código TOTP ya fue utilizado. Esperá el siguiente.' : 'Código TOTP inválido.' } };
              }
              st.owner_mfa.last_totp_step = check.step;
              mfaVerified = true;
              authMethod = 'email_password_totp';
            } else {
              const rcOk = ownerSecurity.verifyAndConsumeRecoveryCode(st.owner_mfa.recovery_codes, recoveryCode);
              if (!rcOk) {
                authService.hitLimitInState(st, rl._info);
                ownerSecurity.appendSecurityAlert(st, {
                  severity: 'high',
                  category: 'owner_recovery_code_failed',
                  actor_id: 'owner',
                  message: 'Intento fallido con código de recuperación en cuenta OWNER.'
                });
                appendAudit(st, { action: 'login_owner_recovery_failed', actor_id: 'owner', actor_role: 'public', status: 'denied', detail: 'Código de recuperación inválido o ya consumido' });
                return { status: 401, body: { ok: false, code: 'MFA_INVALID', mfa_required: true, error: 'Código de recuperación inválido o ya utilizado.' } };
              }
              mfaVerified = true;
              usedRecoveryCode = true;
              authMethod = 'email_password_recovery_code';
              const rem = ownerSecurity.countRemainingRecoveryCodes(st.owner_mfa);
              ownerSecurity.appendSecurityAlert(st, {
                severity: 'critical',
                category: 'owner_recovery_code_used',
                actor_id: 'owner',
                message: `Se utilizó un código de recuperación de un solo uso para ingresar como OWNER (quedan ${rem}). Rotá MFA/códigos si no fuiste vos.`
              });
            }
          }

          authService.clearLimitInState(st, 'login_platform', rlKey);
          const now = Date.now();
          ownerSecurity.appendSecurityAlert(st, {
            severity: usedRecoveryCode ? 'critical' : 'info',
            category: 'owner_login',
            actor_id: 'owner',
            message: mfaEnabled ? `Ingreso privilegiado OWNER verificado (${usedRecoveryCode ? 'código de recuperación' : 'TOTP'}).` : 'Ingreso OWNER sin MFA activado (requiere activación inmediata).'
          });
          appendAudit(st, { action: 'login_owner', actor_id: 'owner', actor_role: 'owner', detail: 'Ingreso verificado a NEWAR OWNER (' + authMethod + ')' });
          const issued = issueSession(
            { id: 'owner', userKind: 'owner', email: ownerEmail, nombre: ownerName, role: 'owner', org_id: null, emailVerified: true },
            st,
            { authMethod, sessionScope: 'owner', ttlMs: ownerSecurity.OWNER_SESSION_TTL_MS, mfaVerified, reauthAt: mfaVerified ? now : 0 }
          );
          return {
            status: 200,
            token: issued.token,
            cookieMaxAgeSec: Math.floor(ownerSecurity.OWNER_SESSION_TTL_MS / 1000),
            body: {
              ok: true,
              token: issued.token,
              csrfToken: issued.csrfToken,
              mfa_enrollment_required: ownerMfaEnforced && !mfaEnabled,
              recovery_codes_remaining: ownerSecurity.countRemainingRecoveryCodes(st.owner_mfa),
              user: {
                id: 'owner',
                userKind: 'owner',
                email: ownerEmail,
                nombre: ownerName,
                role: 'owner',
                orgId: null,
                mfaVerified,
                reauthAt: issued.session.reauthAt,
                expiresAt: issued.session.expiresAt
              }
            }
          };
        }

        // Login unificado: usuario de organización o cuenta individual registrada
        const orgUser = st.users.find((u) => authService.normalizeEmail(u.email) === email || u.email.toLowerCase() === email);
        const indUser = !orgUser ? (st.individual_users || []).find((u) => authService.normalizeEmail(u.email) === email) : null;

        if (orgUser) {
          const org = st.orgs.find((o) => o.id === orgUser.org_id);
          const pwdOk = orgUser.passwordHash && authService.verifyPassword(secretVal, orgUser.passwordSalt, orgUser.passwordHash, orgUser.passwordKdf, orgUser.passwordPepperMode);
          if (orgUser.active === false || !org || org.active === false || !pwdOk) {
            authService.hitLimitInState(st, rl._info);
            appendAudit(st, { action: 'login_client_failed', actor_id: email || 'anon', actor_role: 'public', status: 'denied', detail: 'Intento fallido en NEWAR CLIENTES para ' + (email || 'sin correo') });
            return { status: 401, body: { ok: false, error: 'Correo o contraseña incorrectos.' } };
          }
          authService.clearLimitInState(st, 'login_platform', rlKey);
          orgUser.last_login_at = new Date().toISOString();
          appendAudit(st, { action: 'login_client', actor_id: orgUser.id, actor_role: orgUser.role, org_id: orgUser.org_id, detail: 'Ingreso verificado a organización ' + org.nombre });
          const issued = issueSession({
            id: orgUser.id,
            userKind: 'org',
            email: orgUser.email,
            nombre: orgUser.nombre,
            role: orgUser.role,
            org_id: orgUser.org_id,
            emailVerified: orgUser.email_verified !== false
          }, st, { authMethod: 'email_password' });
          return {
            status: 200,
            token: issued.token,
            body: {
              ok: true,
              token: issued.token,
              csrfToken: issued.csrfToken,
              user: {
                id: orgUser.id,
                userKind: 'org',
                email: orgUser.email,
                nombre: orgUser.nombre,
                role: orgUser.role,
                orgId: orgUser.org_id,
                orgName: org.nombre,
                orgPlan: org.plan,
                emailVerified: orgUser.email_verified !== false,
                providers: authService.listUserProviders(st, 'org', orgUser.id),
                expiresAt: issued.session.expiresAt
              }
            }
          };
        }

        if (indUser) {
          const pwdOk = indUser.passwordHash && authService.verifyPassword(secretVal, indUser.passwordSalt, indUser.passwordHash, indUser.passwordKdf, indUser.passwordPepperMode);
          if (indUser.active === false || !pwdOk) {
            authService.hitLimitInState(st, rl._info);
            appendAudit(st, { action: 'login_client_failed', actor_id: email || 'anon', actor_role: 'public', status: 'denied', detail: 'Intento fallido en cuenta individual' });
            return { status: 401, body: { ok: false, error: 'Correo o contraseña incorrectos.' } };
          }
          // Solo informar verificación pendiente cuando la contraseña ya fue validada (sin enumeración)
          if (indUser.email_verified !== true) {
            ctx.skipSave();
            return {
              status: 403,
              body: {
                ok: false,
                code: 'EMAIL_NOT_VERIFIED',
                error: 'Tu correo todavía no fue verificado. Confirmalo con el enlace recibido o solicitá uno nuevo.'
              }
            };
          }
          authService.clearLimitInState(st, 'login_platform', rlKey);
          indUser.last_login_at = new Date().toISOString();
          appendAudit(st, { action: 'login_individual', actor_id: indUser.id, actor_role: 'member', detail: 'Ingreso verificado de cuenta individual' });
          const issued = issueSession({
            id: indUser.id,
            userKind: 'individual',
            email: indUser.email,
            nombre: indUser.nombre,
            role: 'member',
            org_id: null,
            emailVerified: true
          }, st, { authMethod: 'email_password' });
          return {
            status: 200,
            token: issued.token,
            body: {
              ok: true,
              token: issued.token,
              csrfToken: issued.csrfToken,
              user: {
                id: indUser.id,
                userKind: 'individual',
                email: indUser.email,
                nombre: indUser.nombre,
                role: 'member',
                orgId: null,
                orgName: null,
                orgPlan: indUser.plan || 'ciudadano',
                emailVerified: true,
                providers: authService.listUserProviders(st, 'individual', indUser.id),
                expiresAt: issued.session.expiresAt
              }
            }
          };
        }

        // Correo inexistente: simular costo scrypt y responder idéntico a contraseña incorrecta
        authService.runDummyPasswordCheck(secretVal);
        authService.hitLimitInState(st, rl._info);
        appendAudit(st, { action: 'login_client_failed', actor_id: 'unknown', actor_role: 'public', status: 'denied', detail: 'Credenciales inválidas (correo no encontrado)' });
        return { status: 401, body: { ok: false, error: 'Correo o contraseña incorrectos.' } };
      });

      if (outcome.token) {
        authService.setSessionCookie(req, res, outcome.token, outcome.cookieMaxAgeSec);
      }
      return res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/auth/logout', (req, res) => {
      const sess = authenticateRequest(req);
      if (sess && sess.viaCookie && !authService.enforceCookieCsrf(req, res, sess)) return;
      revokeSession(req, res);
      if (sess) {
        updateState((st) => {
          appendAudit(st, { action: 'logout', actor_id: sess.userId, actor_role: sess.role, org_id: sess.orgId, detail: 'Cierre de sesión' });
        });
      }
      res.json({ ok: true });
    });

    app.get('/api/auth/session', requireAuth, (req, res) => {
      const st = loadState();
      res.json({
        ok: true,
        user: authService.sanitizeSessionUser(req.auth, st)
      });
    });

    app.get('/api/auth/entitlements', requireAuth, authzService.rejectClientPlanTampering(), (req, res) => {
      const st = loadState();
      res.json({
        ok: true,
        access: authzService.buildUserEntitlementsSummary(st, req.auth)
      });
    });

    /* --- Seguridad OWNER: MFA TOTP, códigos de recuperación, reautenticación, sesiones y alertas --- */
    app.get('/api/owner/security/status', requireAuth, requireOwner, (req, res) => {
      const st = loadState();
      const now = Date.now();
      const mfaVerified = req.auth.mfaVerified === true;
      const reauthAt = (req.auth && req.auth.reauthAt) || 0;
      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        owner_auth: getOwnerAuthMeta(st),
        mfa: {
          enabled: !!(st.owner_mfa && st.owner_mfa.enabled),
          enrolled_at: (st.owner_mfa && st.owner_mfa.enrolled_at) || null,
          rotated_at: (st.owner_mfa && st.owner_mfa.rotated_at) || null,
          recovery_codes_remaining: ownerSecurity.countRemainingRecoveryCodes(st.owner_mfa),
          session_mfa_verified: mfaVerified
        },
        reauth: {
          active: mfaVerified && !!(reauthAt && (now - reauthAt) <= ownerSecurity.OWNER_REAUTH_MAX_MS),
          reauth_at: mfaVerified ? (reauthAt || null) : null,
          max_age_sec: Math.floor(ownerSecurity.OWNER_REAUTH_MAX_MS / 1000)
        },
        email: st.owner_credential ? st.owner_credential.email : null,
        sessions: mfaVerified ? listSanitizedOwnerSessions(st, req.auth.digest) : [],
        alerts: mfaVerified ? (st.security_alerts || []).slice(0, 50) : [],
        unread_alerts: mfaVerified ? (st.security_alerts || []).filter((a) => a && !a.acknowledged).length : 0
      });
    });

    app.post('/api/owner/mfa/enroll/start', requireAuth, requireOwner, jsonParser, (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const outcome = updateState((st, ctx) => {
        if (st.owner_mfa && st.owner_mfa.enabled) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: 'MFA ya está activo. Para cambiarlo usá rotación con reautenticación.' } };
        }
        const secret = ownerSecurity.generateTotpSecret();
        st.owner_mfa = Object.assign({}, ownerSecurity.defaultOwnerMfa(), {
          pending_secret_enc: ownerSecurity.encryptMfaSecret(secret, storeDir, mfaKeyOverride),
          pending_created_at: new Date().toISOString()
        });
        appendAudit(st, { action: 'owner_mfa_enroll_started', actor_id: 'owner', actor_role: 'owner', detail: 'Inicio de enrolamiento MFA TOTP.' });
        const ownerEmail = (st.owner_credential && st.owner_credential.email) || req.auth.email;
        return {
          status: 200,
          body: {
            ok: true,
            manual_secret: secret,
            otpauth_uri: ownerSecurity.buildOtpAuthUri(ownerEmail, secret),
            issuer: 'NEWAR',
            digits: ownerSecurity.TOTP_DIGITS,
            period: ownerSecurity.TOTP_STEP_SECONDS
          }
        };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/mfa/enroll/confirm', requireAuth, requireOwner, jsonParser, (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const code = cleanStr((req.body && req.body.totp_code) || '', 12);
      const outcome = updateState((st, ctx) => {
        if (st.owner_mfa && st.owner_mfa.enabled) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: 'MFA ya está activo.' } };
        }
        if (!st.owner_mfa || !st.owner_mfa.pending_secret_enc) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'Primero iniciá el enrolamiento MFA.' } };
        }
        const pendingAt = st.owner_mfa.pending_created_at ? Date.parse(st.owner_mfa.pending_created_at) : 0;
        if (!pendingAt || (Date.now() - pendingAt) > ownerSecurity.TOTP_PENDING_TTL_MS) {
          st.owner_mfa.pending_secret_enc = null;
          st.owner_mfa.pending_created_at = null;
          appendAudit(st, { action: 'owner_mfa_enroll_expired', actor_id: 'owner', actor_role: 'owner', status: 'denied', detail: 'Secreto TOTP pendiente expirado (>15 min)' });
          return { status: 400, body: { ok: false, code: 'MFA_PENDING_EXPIRED', error: 'El secreto de enrolamiento expiró. Iniciá el enrolamiento MFA nuevamente.' } };
        }
        const plainSecret = ownerSecurity.decryptMfaSecret(st.owner_mfa.pending_secret_enc, storeDir, mfaKeyOverride);
        const check = plainSecret ? ownerSecurity.verifyTotp(plainSecret, code, null) : { ok: false, reason: 'decrypt_failed' };
        if (!check.ok) {
          appendAudit(st, { action: 'owner_mfa_enroll_failed', actor_id: 'owner', actor_role: 'owner', status: 'denied', detail: 'Código TOTP inválido en enrolamiento' });
          return { status: 400, body: { ok: false, error: 'Código TOTP inválido. Verificá la hora de tu dispositivo e intentá nuevamente.' } };
        }
        const { plainCodes, hashedCodes } = ownerSecurity.generateRecoveryCodes(ownerSecurity.RECOVERY_CODES_COUNT);
        st.owner_mfa = {
          enabled: true,
          secret_enc: st.owner_mfa.pending_secret_enc,
          pending_secret_enc: null,
          pending_created_at: null,
          last_totp_step: check.step,
          recovery_codes: hashedCodes,
          enrolled_at: new Date().toISOString(),
          rotated_at: null
        };
        const now = Date.now();
        const sessRec = (st.auth_sessions || []).find((s) => s && s.digest === req.auth.digest && !s.revoked_at);
        if (sessRec) {
          sessRec.mfa_verified = true;
          sessRec.reauth_at = now;
          sessRec.auth_method = 'email_password_totp';
        }
        ownerSecurity.appendSecurityAlert(st, {
          severity: 'high',
          category: 'owner_mfa_enabled',
          actor_id: 'owner',
          message: 'MFA TOTP activado en la cuenta OWNER y códigos de recuperación generados.'
        });
        appendAudit(st, { action: 'owner_mfa_enabled', actor_id: 'owner', actor_role: 'owner', detail: 'MFA TOTP activado con ' + hashedCodes.length + ' códigos de recuperación.' });
        return {
          status: 200,
          body: {
            ok: true,
            mfa_enabled: true,
            recovery_codes: plainCodes,
            note: 'Guardá estos códigos de recuperación fuera de línea. No volverán a mostrarse.'
          }
        };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/reauth', requireAuth, requireOwner, jsonParser, (req, res) => {
      const body = req.body || {};
      const pwd = String(body.password || body.passcode || '');
      const totpCode = cleanStr(body.totp_code || '', 12);
      const recoveryCode = cleanStr(body.recovery_code || '', 32);
      const rlKey = getClientKey(req, 'owner_reauth');
      const rl = checkRateLimit(rlKey);
      if (rl.blocked) {
        res.setHeader('Retry-After', String(rl.retry_after_sec));
        return res.status(429).json({ ok: false, error: 'Demasiados intentos. Esperá ' + rl.retry_after_sec + ' s.' });
      }
      const outcome = updateState((st) => {
        if (!isOwnerPasswordValid(st, pwd)) {
          authService.hitLimitInState(st, rl._info);
          ownerSecurity.appendSecurityAlert(st, { severity: 'warning', category: 'owner_reauth_failed', actor_id: 'owner', message: 'Reautenticación fallida (contraseña inválida).' });
          return { status: 401, body: { ok: false, error: 'Contraseña actual inválida.' } };
        }
        let usedRecovery = false;
        if (st.owner_mfa && st.owner_mfa.enabled) {
          if (totpCode) {
            const plain = ownerSecurity.decryptMfaSecret(st.owner_mfa.secret_enc, storeDir, mfaKeyOverride);
            const check = plain ? ownerSecurity.verifyTotp(plain, totpCode, st.owner_mfa.last_totp_step) : { ok: false, reason: 'decrypt_failed' };
            if (!check.ok) {
              authService.hitLimitInState(st, rl._info);
              return { status: 401, body: { ok: false, error: check.reason === 'replay' ? 'Ese código TOTP ya fue usado.' : 'Código TOTP inválido.' } };
            }
            st.owner_mfa.last_totp_step = check.step;
          } else if (recoveryCode) {
            if (!ownerSecurity.verifyAndConsumeRecoveryCode(st.owner_mfa.recovery_codes, recoveryCode)) {
              authService.hitLimitInState(st, rl._info);
              return { status: 401, body: { ok: false, error: 'Código de recuperación inválido o ya utilizado.' } };
            }
            usedRecovery = true;
          } else {
            return { status: 401, body: { ok: false, code: 'MFA_REQUIRED', error: 'Ingresá tu código TOTP o un código de recuperación.' } };
          }
        }
        authService.clearLimitInState(st, 'login_platform', rlKey);
        const now = Date.now();
        const sessRec = (st.auth_sessions || []).find((s) => s && s.digest === req.auth.digest && !s.revoked_at);
        if (sessRec) {
          sessRec.reauth_at = now;
          if (st.owner_mfa && st.owner_mfa.enabled) sessRec.mfa_verified = true;
        }
        if (usedRecovery) {
          ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'owner_recovery_code_used', actor_id: 'owner', message: 'Código de recuperación consumido durante reautenticación.' });
        }
        appendAudit(st, { action: 'owner_reauth_ok', actor_id: 'owner', actor_role: 'owner', detail: 'Reautenticación paso-a-paso confirmada.' });
        return { status: 200, body: { ok: true, reauth_at: now, valid_for_sec: Math.floor(ownerSecurity.OWNER_REAUTH_MAX_MS / 1000) } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/mfa/rotate', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      res.setHeader('Cache-Control', 'no-store');
      const body = req.body || {};
      const confirmCode = cleanStr(body.new_totp_code || '', 12);
      const outcome = updateState((st) => {
        if (!confirmCode) {
          const secret = ownerSecurity.generateTotpSecret();
          st.owner_mfa.pending_secret_enc = ownerSecurity.encryptMfaSecret(secret, storeDir, mfaKeyOverride);
          st.owner_mfa.pending_created_at = new Date().toISOString();
          const ownerEmail = (st.owner_credential && st.owner_credential.email) || req.auth.email;
          return {
            status: 200,
            body: {
              ok: true,
              step: 'confirm_required',
              manual_secret: secret,
              otpauth_uri: ownerSecurity.buildOtpAuthUri(ownerEmail, secret)
            }
          };
        }
        if (!st.owner_mfa.pending_secret_enc) {
          return { status: 400, body: { ok: false, error: 'Primero generá un nuevo secreto MFA.' } };
        }
        const pendingAt = st.owner_mfa.pending_created_at ? Date.parse(st.owner_mfa.pending_created_at) : 0;
        if (!pendingAt || (Date.now() - pendingAt) > ownerSecurity.TOTP_PENDING_TTL_MS) {
          st.owner_mfa.pending_secret_enc = null;
          st.owner_mfa.pending_created_at = null;
          appendAudit(st, { action: 'owner_mfa_rotate_expired', actor_id: 'owner', actor_role: 'owner', status: 'denied', detail: 'Secreto TOTP pendiente de rotación expirado (>15 min)' });
          return { status: 400, body: { ok: false, code: 'MFA_PENDING_EXPIRED', error: 'El nuevo secreto expiró. Generá uno nuevamente.' } };
        }
        const plain = ownerSecurity.decryptMfaSecret(st.owner_mfa.pending_secret_enc, storeDir, mfaKeyOverride);
        const check = plain ? ownerSecurity.verifyTotp(plain, confirmCode, null) : { ok: false };
        if (!check.ok) return { status: 400, body: { ok: false, error: 'Código TOTP del nuevo secreto inválido.' } };
        const { plainCodes, hashedCodes } = ownerSecurity.generateRecoveryCodes(ownerSecurity.RECOVERY_CODES_COUNT);
        st.owner_mfa.secret_enc = st.owner_mfa.pending_secret_enc;
        st.owner_mfa.pending_secret_enc = null;
        st.owner_mfa.pending_created_at = null;
        st.owner_mfa.last_totp_step = check.step;
        st.owner_mfa.recovery_codes = hashedCodes;
        st.owner_mfa.rotated_at = new Date().toISOString();
        const revoked = authService.revokeAllUserSessions(st, 'owner', 'owner', req.auth.digest);
        ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'owner_mfa_rotated', actor_id: 'owner', message: `MFA TOTP y códigos de recuperación rotados. Otras sesiones revocadas: ${revoked}.` });
        appendAudit(st, { action: 'owner_mfa_rotated', actor_id: 'owner', actor_role: 'owner', detail: 'Rotación de MFA completada; otras sesiones revocadas: ' + revoked });
        return { status: 200, body: { ok: true, step: 'completed', recovery_codes: plainCodes, sessions_revoked: revoked } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.get('/api/owner/sessions', requireAuth, requireOwner, (req, res) => {
      if (req.auth.mfaVerified !== true) {
        return res.json({ ok: true, sessions: [], mfa_required: true });
      }
      const st = loadState();
      res.json({ ok: true, sessions: listSanitizedOwnerSessions(st, req.auth.digest) });
    });

    app.post('/api/owner/sessions/revoke', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const ref = cleanStr((req.body && req.body.session_ref) || '', 32);
      const revokeAllOthers = !ref || !!(req.body && req.body.all_others);
      const outcome = updateState((st) => {
        let count = 0;
        const now = Date.now();
        if (revokeAllOthers) {
          count = authService.revokeAllUserSessions(st, 'owner', 'owner', req.auth.digest);
        } else {
          for (const s of (st.auth_sessions || [])) {
            if (s && s.user_kind === 'owner' && !s.revoked_at && s.digest.startsWith(ref) && s.digest !== req.auth.digest) {
              s.revoked_at = now;
              count += 1;
            }
          }
        }
        ownerSecurity.appendSecurityAlert(st, { severity: 'high', category: 'owner_sessions_revoked', actor_id: 'owner', message: `Sesiones privilegiadas revocadas: ${count}.` });
        appendAudit(st, { action: 'owner_sessions_revoked', actor_id: 'owner', actor_role: 'owner', detail: 'Sesiones OWNER revocadas: ' + count });
        return { ok: true, revoked: count, sessions: listSanitizedOwnerSessions(st, req.auth.digest) };
      });
      res.json(outcome);
    });

    app.post('/api/owner/security/email', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const newEmail = authService.normalizeEmail(req.body && req.body.new_email);
      if (!newEmail) return res.status(400).json({ ok: false, error: 'Indicá un nuevo correo válido.' });
      const outcome = updateState((st, ctx) => {
        const oldEmail = st.owner_credential && st.owner_credential.email;
        if (newEmail === authService.normalizeEmail(oldEmail)) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'El nuevo correo es igual al actual.' } };
        }
        if (authService.findAccountByEmail(st, newEmail)) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: 'Ese correo ya pertenece a otra cuenta.' } };
        }
        st.owner_credential.email = newEmail;
        const revoked = authService.revokeAllUserSessions(st, 'owner', 'owner', req.auth.digest);
        ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'owner_email_changed', actor_id: 'owner', message: `Correo OWNER cambiado de ${oldEmail} a ${newEmail}. Otras sesiones revocadas: ${revoked}.` });
        appendAudit(st, { action: 'owner_email_changed', actor_id: 'owner', actor_role: 'owner', detail: `Correo actualizado: ${oldEmail} -> ${newEmail}` });
        return { status: 200, body: { ok: true, email: newEmail, sessions_revoked: revoked } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/security/password', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const newPwd = String((req.body && req.body.new_password) || '');
      const outcome = updateState((st, ctx) => {
        const email = st.owner_credential && st.owner_credential.email;
        const check = authService.validatePasswordStrength(newPwd, email);
        if (!check.ok) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: check.error } };
        }
        const hashed = authService.hashPassword(newPwd);
        st.owner_credential.salt = hashed.salt;
        st.owner_credential.hash = hashed.hash;
        st.owner_credential.kdf = hashed.kdf;
        st.owner_credential.pepperMode = hashed.pepperMode;
        st.owner_credential.password_updated_at = new Date().toISOString();
        const revoked = authService.revokeAllUserSessions(st, 'owner', 'owner', req.auth.digest);
        ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'owner_password_changed', actor_id: 'owner', message: `Contraseña OWNER actualizada. Otras sesiones revocadas: ${revoked}.` });
        appendAudit(st, { action: 'owner_password_changed', actor_id: 'owner', actor_role: 'owner', detail: 'Contraseña OWNER rotada; sesiones revocadas: ' + revoked });
        return { status: 200, body: { ok: true, sessions_revoked: revoked } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/security/alerts/ack', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const alertId = cleanStr((req.body && req.body.alert_id) || '', 40);
      const outcome = updateState((st) => {
        let count = 0;
        for (const a of (st.security_alerts || [])) {
          if (!a || a.acknowledged) continue;
          if (!alertId || a.id === alertId) {
            a.acknowledged = true;
            count += 1;
          }
        }
        return { ok: true, acknowledged: count };
      });
      res.json(outcome);
    });

    /* --- Rutas exclusivas NEWAR OWNER (protegidas con MFA obligatorio) --- */
    app.get('/api/owner/dashboard', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const aggPath = path.join(rootDir, 'data', 'aggregates.json');
      let dataGeneratedAt = null;
      try {
        if (fs.existsSync(aggPath)) {
          dataGeneratedAt = JSON.parse(fs.readFileSync(aggPath, 'utf8')).generated_at || null;
        }
      } catch (_) {}
      const totalDossiers = Object.values(st.org_workspaces).reduce((acc, w) => acc + ((w && Array.isArray(w.dossiers)) ? w.dossiers.length : 0), 0);
      const totalFollows = Object.values(st.org_workspaces).reduce((acc, w) => acc + ((w && Array.isArray(w.follows)) ? w.follows.length : 0), 0);
      const integrity = computeIntegrityReport(st);
      const readJsonSafe = (rel) => {
        try {
          const p = path.join(rootDir, rel);
          return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null;
        } catch (_) { return null; }
      };
      const elJson = readJsonSafe('data/elecciones.json');
      const saltaEl = (elJson && Array.isArray(elJson.elecciones)) ? elJson.elecciones.find((e) => e.id === 'salta-provincial-2027') : null;
      const encJson = readJsonSafe('data/encuestas.json');
      const encItems = Array.isArray(encJson) ? encJson : ((encJson && (encJson.registros || encJson.encuestas)) || []);
      const fescJson = readJsonSafe('data/fuentes_estado_ciclo.json');

      res.json({
        ok: true,
        version: st.version,
        owner_auth: getOwnerAuthMeta(st),
        global_config: st.global_config,
        modules: st.modules,
        agents: st.agents,
        plans: authzService.hydratePlans(st.plans),
        authz_catalog: authzService.buildCatalogInventory(st),
        plan_history: (st.plan_history || []).slice(0, 50),
        ads: st.ads,
        orgs: st.orgs.map((o) => {
          const w = st.org_workspaces[o.id] || { dossiers: [], follows: [] };
          const memberCount = st.users.filter((u) => u.org_id === o.id).length;
          return Object.assign({}, o, {
            members_count: memberCount,
            dossiers_count: (w.dossiers || []).length,
            follows_count: (w.follows || []).length
          });
        }),
        users: st.users.map(sanitizeUser),
        individual_users_count: (st.individual_users || []).length,
        commercial_params: st.commercial_params || ownerSecurity.defaultCommercialParams(),
        integrations: ownerSecurity.getIntegrationsStatus(st, authService, bootstrapTokenOverride),
        payment_events: (st.payment_events || []).slice(0, 60),
        billing_snapshot: (() => {
          try {
            return mpBillingService.getBillingSnapshotForOwner();
          } catch (err) {
            return {
              ok: false,
              fail_closed: true,
              integrity_ok: false,
              env: mpBillingService.mpEnv,
              billing_enabled: mpBillingService.mpEnv !== 'disabled',
              code: (err && err.code) || 'LEDGER_INTEGRITY_ERROR',
              error: 'El libro financiero no pudo verificarse; operaciones comerciales bloqueadas por seguridad.'
            };
          }
        })(),
        security_alerts: (st.security_alerts || []).slice(0, 50),
        owner_security: {
          mfa_enabled: !!(st.owner_mfa && st.owner_mfa.enabled),
          recovery_codes_remaining: ownerSecurity.countRemainingRecoveryCodes(st.owner_mfa),
          reauth_active: !!(req.auth.reauthAt && (Date.now() - req.auth.reauthAt) <= ownerSecurity.OWNER_REAUTH_MAX_MS),
          unread_alerts: (st.security_alerts || []).filter((a) => a && !a.acknowledged).length,
          email: st.owner_credential ? st.owner_credential.email : null,
          active_owner_sessions: listSanitizedOwnerSessions(st, req.auth.digest).length
        },
        counts: {
          orgs: st.orgs.length,
          users: st.users.length,
          individual_users: (st.individual_users || []).length,
          org_dossiers: totalDossiers,
          org_follows: totalFollows,
          active_sessions: Array.isArray(st.auth_sessions) ? st.auth_sessions.filter((s) => s && !s.revoked_at && s.expires_at > Date.now()).length : 0,
          audit_events: st.audit_log.length,
          security_alerts_unread: (st.security_alerts || []).filter((a) => a && !a.acknowledged).length,
          versions: st.versions.length
        },
        macro11: {
          salta_2027_fecha: saltaEl ? saltaEl.fecha : null,
          salta_2027_candidatos_oficiales: saltaEl && Array.isArray(saltaEl.candidatos) ? saltaEl.candidatos.length : 0,
          encuestas_salta: encItems.filter((x) => /salta/i.test(String(x.ambito || ''))).length,
          encuestas_nacionales_separadas: encItems.filter((x) => !/salta/i.test(String(x.ambito || ''))).length,
          fuentes_ciclo_total: (fescJson && Array.isArray(fescJson.fuentes)) ? fescJson.fuentes.length : 0,
          fuentes_ciclo_con_error: (fescJson && Array.isArray(fescJson.fuentes)) ? fescJson.fuentes.filter((f) => !!f.error).length : 0,
          tz_referencia: 'America/Argentina/Salta',
          ventana_operativa_principal: '6h'
        },
        infrastructure: {
          runtime: 'Node.js ' + process.version,
          started_at: startedAt,
          store_path_confined: true,
          store_size_bytes: fs.existsSync(statePath) ? fs.statSync(statePath).size : 0,
          data_snapshot_at: dataGeneratedAt,
          ephemeral_storage_warning: 'En entornos de vista previa/contenedor el disco local puede ser efímero; exportá respaldos periódicos.',
          static_pages_note: 'GitHub Pages sirve archivos estáticos sin autenticación de servidor; las rutas privadas requieren este backend Node/Express o servidor equivalente.'
        },
        integrity,
        sources: readGlobalSourcesSummary(st),
        versions: st.versions.slice(0, 30),
        modifications: st.modifications.slice(0, 50),
        audit_log: st.audit_log.slice(0, 80),
        pre_restore_snapshots: listPreRestoreSnapshots()
      });
    });

    app.get('/api/owner/users/search', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const q = cleanStr(req.query.q || '', 120).toLowerCase();
      const orgFilter = cleanStr(req.query.org_id || '', 60);
      const roleFilter = cleanStr(req.query.role || '', 30);
      const kindFilter = cleanStr(req.query.kind || '', 20);
      const orgNameMap = new Map(st.orgs.map((o) => [o.id, o.nombre]));
      const results = [];
      if (!kindFilter || kindFilter === 'org') {
        for (const u of st.users) {
          const item = Object.assign({}, sanitizeUser(u), { user_kind: 'org', org_name: orgNameMap.get(u.org_id) || u.org_id });
          if (orgFilter && item.org_id !== orgFilter) continue;
          if (roleFilter && item.role !== roleFilter) continue;
          if (q && !`${item.email} ${item.nombre} ${item.org_name} ${item.role}`.toLowerCase().includes(q)) continue;
          results.push(item);
        }
      }
      if (!kindFilter || kindFilter === 'individual') {
        for (const u of (st.individual_users || [])) {
          if (orgFilter) continue;
          const item = sanitizeIndividualUser(u);
          if (roleFilter && item.role !== roleFilter) continue;
          if (q && !`${item.email} ${item.nombre} ${item.plan}`.toLowerCase().includes(q)) continue;
          results.push(item);
        }
      }
      res.json({ ok: true, total: results.length, users: results.slice(0, 150) });
    });

    app.get('/api/owner/payments', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const orgSummary = st.orgs.map((o) => ({
        org_id: o.id,
        nombre: o.nombre,
        plan: o.plan,
        subscription_status: o.subscription_status || 'active',
        subscription_expires_at: o.subscription_expires_at || null,
        history_count: Array.isArray(o.subscription_history) ? o.subscription_history.length : 0
      }));
      res.json({
        ok: true,
        billing_enabled: false,
        budget_note: 'Presupuesto permanente $0 ARS: sin pasarela de cobros ni débitos automáticos activos.',
        commercial_params: st.commercial_params || ownerSecurity.defaultCommercialParams(),
        events: (st.payment_events || []).slice(0, 100),
        subscriptions: orgSummary
      });
    });

    app.put('/api/owner/commercial-params', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const outcome = updateState((st) => {
        st.commercial_params = ownerSecurity.sanitizeCommercialParams(req.body || {}, st.commercial_params);
        appendAudit(st, { action: 'commercial_params_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Parámetros comerciales no secretos actualizados (cobro_operativo=false).' });
        return { ok: true, commercial_params: st.commercial_params };
      });
      res.json(outcome);
    });

    app.get('/api/owner/integrations', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      res.json({
        ok: true,
        integrations: ownerSecurity.getIntegrationsStatus(st, authService, bootstrapTokenOverride)
      });
    });

    app.get('/api/owner/audit', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const actionFilter = cleanStr(req.query.action || '', 60).toLowerCase();
      const statusFilter = cleanStr(req.query.status || '', 20).toLowerCase();
      const q = cleanStr(req.query.q || '', 120).toLowerCase();
      const logs = (st.audit_log || []).filter((e) => {
        if (!e) return false;
        if (actionFilter && !String(e.action || '').toLowerCase().includes(actionFilter)) return false;
        if (statusFilter && String(e.status || '').toLowerCase() !== statusFilter) return false;
        if (q && !`${e.action} ${e.actor_id} ${e.org_id || ''} ${e.detail || ''}`.toLowerCase().includes(q)) return false;
        return true;
      }).slice(0, 200);
      res.json({
        ok: true,
        audit_log: logs,
        security_alerts: (st.security_alerts || []).slice(0, 100)
      });
    });

    app.put('/api/owner/config', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const st = loadState();
      if (body.platform_name) st.global_config.platform_name = cleanStr(body.platform_name, 60);
      if (body.owner_brand) st.global_config.owner_brand = cleanStr(body.owner_brand, 80);
      if (typeof body.public_notice === 'string') st.global_config.public_notice = cleanStr(body.public_notice, 300);
      if (typeof body.maintenance_mode === 'boolean') st.global_config.maintenance_mode = body.maintenance_mode;

      if (body.publication && typeof body.publication === 'object') {
        const pub = st.global_config.publication;
        if (body.publication.stage) pub.stage = cleanStr(body.publication.stage, 40);
        if (body.publication.last_release_tag) pub.last_release_tag = cleanStr(body.publication.last_release_tag, 40);
        if (typeof body.publication.note === 'string') pub.note = cleanStr(body.publication.note, 260);
        pub.last_reviewed_at = new Date().toISOString();
      }

      if (body.modules && typeof body.modules === 'object') {
        platformCore.MODULE_CATALOG.forEach((m) => {
          if (m.nucleo_protegido) return; // Núcleo protegido no se desactiva por error
          if (body.modules[m.id] && typeof body.modules[m.id].enabled === 'boolean') {
            st.modules[m.id] = { enabled: body.modules[m.id].enabled, nucleo_protegido: false };
          }
        });
      }

      // Epistemic rules & ontology stay permanently locked against weakening
      st.global_config.epistemic_rules_locked = true;
      st.global_config.ontology_locked = true;

      appendAudit(st, { action: 'owner_config_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Configuración global/módulos/publicación actualizada' });
      appendMod(st, req.auth.email, 'global_config', 'Actualización de configuración global, módulos o control de publicación.');
      saveState(st);
      res.json({ ok: true, global_config: st.global_config, modules: st.modules });
    });

    app.post('/api/owner/versions', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const ver = cleanStr(body.version, 32);
      const summary = cleanStr(body.summary, 280);
      if (!ver || !summary) return res.status(400).json({ ok: false, error: 'Indicá número de versión y descripción del cambio.' });
      const st = loadState();
      st.version = ver;
      st.versions.unshift({ version: ver, at: new Date().toISOString(), by: req.auth.email, summary });
      appendAudit(st, { action: 'version_recorded', actor_id: 'owner', actor_role: 'owner', detail: 'Versión registrada: ' + ver });
      appendMod(st, req.auth.email, 'version:' + ver, summary);
      saveState(st);
      res.status(201).json({ ok: true, version: st.version, versions: st.versions });
    });

    app.put('/api/owner/sources', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const fid = cleanStr(body.source_id, 60);
      if (!fid) return res.status(400).json({ ok: false, error: 'Falta source_id.' });
      const st = loadState();
      st.sources_overlay[fid] = {
        enabled: body.enabled !== false,
        owner_note: cleanStr(body.owner_note, 260),
        updated_at: new Date().toISOString()
      };
      appendAudit(st, { action: 'source_governance_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Fuente ' + fid + ' actualizada en capa de gobernanza' });
      appendMod(st, req.auth.email, 'source:' + fid, 'Gobernanza de fuente oficial actualizada (sin modificar data/).');
      saveState(st);
      res.json({ ok: true, sources: readGlobalSourcesSummary(st) });
    });

    app.put('/api/owner/agents', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const agentId = cleanStr(body.agent_id, 40);
      const st = loadState();
      if (!st.agents[agentId]) return res.status(404).json({ ok: false, error: 'Agente no encontrado.' });
      if (typeof body.enabled === 'boolean') st.agents[agentId].enabled = body.enabled;
      if (typeof body.rigor === 'string' && body.rigor.trim()) st.agents[agentId].rigor = cleanStr(body.rigor, 200);
      appendAudit(st, { action: 'agent_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Agente ' + agentId + ' actualizado' });
      appendMod(st, req.auth.email, 'agent:' + agentId, 'Parámetros operativos de agente actualizados.');
      saveState(st);
      res.json({ ok: true, agents: st.agents });
    });

    app.get('/api/owner/authz/catalog', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      res.json({
        ok: true,
        catalog: authzService.buildCatalogInventory(st),
        plan_history: (st.plan_history || []).slice(0, 50)
      });
    });

    app.post('/api/owner/plans', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const outcome = updateState((st, ctx) => {
        const check = authzService.validatePlanCreate(st, req.body || {});
        if (!check.ok) {
          if (check.status === 403) {
            appendAudit(st, { action: 'plan_create_denied', actor_id: 'owner', actor_role: 'owner', status: 'denied', detail: check.error });
          } else {
            ctx.skipSave();
          }
          return { status: check.status || 400, body: { ok: false, error: check.error } };
        }
        st.plans.push(check.plan);
        if (!Array.isArray(st.plan_history)) st.plan_history = [];
        st.plan_history.unshift({
          id: 'plh_' + crypto.randomBytes(5).toString('hex'),
          at: new Date().toISOString(),
          actor: req.auth.email,
          target_type: 'plan_created',
          plan_id: check.plan.id,
          motivo: check.motivo,
          before: null,
          after: { id: check.plan.id, nombre: check.plan.nombre, entitlements: check.plan.entitlements }
        });
        ownerSecurity.appendSecurityAlert(st, { severity: 'info', category: 'plan_created', actor_id: 'owner', message: `Nuevo plan comercial creado: ${check.plan.nombre} (${check.plan.id}).` });
        appendAudit(st, { action: 'plan_created', actor_id: 'owner', actor_role: 'owner', detail: `Plan creado: ${check.plan.id}. Motivo: ${check.motivo}` });
        return { status: 201, body: { ok: true, plan: authzService.hydratePlans([check.plan])[0], plans: authzService.hydratePlans(st.plans) } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.put('/api/owner/plans', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const outcome = updateState((st, ctx) => {
        const check = authzService.validatePlanEdit(st, req.body || {});
        if (!check.ok) {
          if (check.status === 403) {
            appendAudit(st, {
              action: 'plan_escalation_denied',
              actor_id: 'owner',
              actor_role: 'owner',
              status: 'denied',
              detail: check.error
            });
          } else {
            ctx.skipSave();
          }
          return { status: check.status || 400, body: { ok: false, error: check.error } };
        }

        const { plan, planId, motivo, changes } = check;
        const previous = {
          max_users: plan.cantidad_usuarios.max,
          max_dossiers: plan.capacidad_almacenamiento.max_dossiers,
          max_seguimientos: plan.capacidad_almacenamiento.max_seguimientos,
          storage_mb: plan.capacidad_almacenamiento.storage_mb,
          entitlements: authzService.getEffectiveEntitlements(plan)
        };

        if (changes.max_users != null) plan.cantidad_usuarios.max = changes.max_users;
        if (changes.max_dossiers != null) plan.capacidad_almacenamiento.max_dossiers = changes.max_dossiers;
        if (changes.max_seguimientos != null) plan.capacidad_almacenamiento.max_seguimientos = changes.max_seguimientos;
        if (changes.storage_mb != null) plan.capacidad_almacenamiento.storage_mb = changes.storage_mb;
        if (changes.entitlements) plan.entitlements = changes.entitlements;

        // Nunca simula cobros ni pagos activos
        plan.cobro_operativo = false;
        plan.proveedores_pago = false;
        plan.updated_at = new Date().toISOString();

        const nextSnap = {
          max_users: plan.cantidad_usuarios.max,
          max_dossiers: plan.capacidad_almacenamiento.max_dossiers,
          max_seguimientos: plan.capacidad_almacenamiento.max_seguimientos,
          storage_mb: plan.capacidad_almacenamiento.storage_mb,
          entitlements: authzService.getEffectiveEntitlements(plan)
        };

        if (!Array.isArray(st.plan_history)) st.plan_history = [];
        st.plan_history.unshift({
          id: 'plh_' + crypto.randomBytes(5).toString('hex'),
          at: new Date().toISOString(),
          actor: req.auth.email,
          target_type: 'plan_catalog',
          plan_id: planId,
          motivo,
          before: previous,
          after: nextSnap
        });
        if (st.plan_history.length > 200) st.plan_history = st.plan_history.slice(0, 200);

        appendAudit(st, {
          action: 'plan_updated',
          actor_id: 'owner',
          actor_role: 'owner',
          detail: 'Plan ' + plan.nombre + ' (' + planId + ') actualizado. Motivo: ' + motivo
        });
        appendMod(st, req.auth.email, 'plan:' + planId, 'Plan ' + plan.nombre + ' actualizado. Motivo: ' + motivo);
        return {
          status: 200,
          body: {
            ok: true,
            plan: authzService.hydratePlans([plan])[0],
            plans: authzService.hydratePlans(st.plans)
          }
        };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.put('/api/owner/ads', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const st = loadState();
      st.ads = platformCore.sanitizeAdConfig(req.body || {});
      appendAudit(st, { action: 'ad_config_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Configuración de publicidad separada actualizada (proveedores externos deshabilitados)' });
      appendMod(st, req.auth.email, 'ads', 'Configuración de espacios publicitarios en entorno público actualizada.');
      saveState(st);
      res.json({ ok: true, ads: st.ads });
    });

    app.get('/api/owner/orgs', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      res.json({ ok: true, orgs: st.orgs });
    });

    app.post('/api/owner/orgs', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const nombre = cleanStr(body.nombre, 100);
      const rawPlan = cleanStr(body.plan || 'institutional', 30).toLowerCase();
      const stPre = loadState();
      const plan = authzService.normalizePlanId(rawPlan, stPre);
      if (!nombre) return res.status(400).json({ ok: false, error: 'El nombre de la organización es obligatorio.' });
      if (!plan) {
        return res.status(400).json({ ok: false, error: 'Plan comercial inválido.' });
      }
      let subStatus = 'active';
      if (body.subscription_status !== undefined && body.subscription_status !== null && String(body.subscription_status).trim() !== '') {
        const normalized = authzService.normalizeSubscriptionStatus(body.subscription_status);
        if (!normalized) {
          return res.status(400).json({ ok: false, error: 'Estado de suscripción inválido. Valores permitidos: ' + authzService.SUBSCRIPTION_STATUSES.join(', ') + '.' });
        }
        subStatus = normalized;
      }
      const outcome = updateState((st) => {
        let orgId = slugId(body.id || nombre, 'org');
        if (st.orgs.some((o) => o.id === orgId)) orgId = orgId + '-' + crypto.randomBytes(2).toString('hex');
        const org = {
          id: orgId,
          nombre,
          sector: cleanStr(body.sector || 'Institucional', 60),
          plan,
          subscription_status: subStatus,
          subscription_history: [{
            at: new Date().toISOString(),
            actor: req.auth.email,
            from_plan: null,
            to_plan: plan,
            from_status: null,
            to_status: subStatus,
            motivo: cleanStr(body.motivo || 'Alta inicial de organización', 200)
          }],
          active: true,
          created_at: new Date().toISOString()
        };
        st.orgs.push(org);
        st.org_workspaces[orgId] = { dossiers: [], follows: [], notes: [] };
        appendAudit(st, { action: 'org_created', actor_id: 'owner', actor_role: 'owner', org_id: orgId, detail: 'Organización creada: ' + nombre + ' (plan ' + plan + ', estado ' + subStatus + ')' });
        appendMod(st, req.auth.email, 'org:' + orgId, 'Creación de organización cliente ' + nombre + '.');
        return org;
      });
      res.status(201).json({ ok: true, org: outcome });
    });

    app.patch('/api/owner/orgs/:orgId', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const outcome = updateState((st, ctx) => {
        const org = st.orgs.find((o) => o.id === req.params.orgId);
        if (!org) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
        }
        const body = req.body || {};
        const hasPlanChange = body.plan !== undefined && body.plan !== null && String(body.plan).trim() !== '';
        const hasStatusChange = body.subscription_status !== undefined && body.subscription_status !== null && String(body.subscription_status).trim() !== '';
        const hasActiveChange = typeof body.active === 'boolean';
        const motivo = cleanStr(body.motivo || body.reason || '', 260);

        const prevPlan = org.plan;
        const prevStatus = org.subscription_status || 'active';
        const prevActive = org.active !== false;

        let nextPlan = prevPlan;
        if (hasPlanChange) {
          nextPlan = authzService.normalizePlanId(body.plan, st);
          if (!nextPlan) {
            ctx.skipSave();
            return { status: 400, body: { ok: false, error: 'Plan comercial inválido (OWNER no es asignable a organizaciones).' } };
          }
        }
        let nextStatus = prevStatus;
        if (hasStatusChange) {
          const normalized = authzService.normalizeSubscriptionStatus(body.subscription_status);
          if (!normalized) {
            ctx.skipSave();
            return { status: 400, body: { ok: false, error: 'Estado de suscripción inválido. Valores permitidos: ' + authzService.SUBSCRIPTION_STATUSES.join(', ') + '.' } };
          }
          nextStatus = normalized;
        }
        const nextActive = hasActiveChange ? body.active : prevActive;

        const planChanged = nextPlan !== prevPlan;
        const statusChanged = nextStatus !== prevStatus;
        const activeChanged = nextActive !== prevActive;

        if ((planChanged || statusChanged || activeChanged) && motivo.length < 4) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'Todo cambio manual de plan, estado de suscripción o activación requiere un motivo (mínimo 4 caracteres).' } };
        }
        if (statusChanged && !authzService.canTransitionSubscriptionStatus(prevStatus, nextStatus)) {
          appendAudit(st, {
            action: 'org_status_transition_denied',
            actor_id: 'owner',
            actor_role: 'owner',
            org_id: org.id,
            status: 'denied',
            detail: `Transición inválida rechazada: ${prevStatus} -> ${nextStatus}. Motivo: ${motivo}`
          });
          return {
            status: 409,
            body: {
              ok: false,
              code: 'INVALID_STATUS_TRANSITION',
              error: `Transición de estado no permitida: ${prevStatus} -> ${nextStatus}.`,
              allowed_transitions: authzService.SUBSCRIPTION_TRANSITIONS[prevStatus] || []
            }
          };
        }

        if (body.nombre) org.nombre = cleanStr(body.nombre, 100);
        org.active = nextActive;
        org.plan = nextPlan;
        org.subscription_status = nextStatus;

        if (planChanged || statusChanged || activeChanged) {
          if (!Array.isArray(org.subscription_history)) org.subscription_history = [];
          org.subscription_history.unshift({
            at: new Date().toISOString(),
            actor: req.auth.email,
            from_plan: prevPlan,
            to_plan: nextPlan,
            from_status: prevStatus,
            to_status: nextStatus,
            from_active: prevActive,
            to_active: nextActive,
            motivo
          });
          if (org.subscription_history.length > 100) org.subscription_history = org.subscription_history.slice(0, 100);
          if (!Array.isArray(st.plan_history)) st.plan_history = [];
          st.plan_history.unshift({
            id: 'plh_' + crypto.randomBytes(5).toString('hex'),
            at: new Date().toISOString(),
            actor: req.auth.email,
            target_type: 'org_assignment',
            org_id: org.id,
            motivo,
            before: { plan: prevPlan, subscription_status: prevStatus, active: prevActive },
            after: { plan: nextPlan, subscription_status: nextStatus, active: nextActive }
          });
          if (st.plan_history.length > 200) st.plan_history = st.plan_history.slice(0, 200);
        }

        if (planChanged || statusChanged || activeChanged) {
          ownerSecurity.appendPaymentEvent(st, {
            org_id: org.id,
            org_name: org.nombre,
            type: planChanged ? 'plan_change' : 'subscription_status_change',
            status: nextStatus,
            actor: req.auth.email,
            detail: `${prevPlan}/${prevStatus} -> ${nextPlan}/${nextStatus}. Motivo: ${motivo}`
          });
          ownerSecurity.appendSecurityAlert(st, {
            severity: 'info',
            category: 'org_subscription_changed',
            actor_id: 'owner',
            message: `Organización ${org.nombre}: ${prevPlan}/${prevStatus} -> ${nextPlan}/${nextStatus}.`
          });
        }

        // Política: nunca se eliminan datos de st.org_workspaces al cambiar plan o suscripción.
        appendAudit(st, {
          action: (planChanged || statusChanged || activeChanged) ? 'org_plan_changed' : 'org_updated',
          actor_id: 'owner',
          actor_role: 'owner',
          org_id: org.id,
          detail: (planChanged || statusChanged || activeChanged)
            ? `Organización ${org.nombre}: ${prevPlan}/${prevStatus}/active=${prevActive} -> ${nextPlan}/${nextStatus}/active=${nextActive}. Motivo: ${motivo}`
            : 'Organización actualizada (' + org.nombre + ')'
        });
        return {
          status: 200,
          body: {
            ok: true,
            org,
            subscription_policy: authzService.SUBSCRIPTION_POLICIES[nextStatus] || authzService.SUBSCRIPTION_POLICIES.suspended
          }
        };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/orgs/:orgId/subscription/extend', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const days = Math.floor(Number(body.days || 0));
      const motivo = cleanStr(body.motivo || body.reason || '', 260);
      if (!Number.isFinite(days) || days < 1 || days > 365) {
        return res.status(400).json({ ok: false, error: 'Indicá una extensión válida entre 1 y 365 días.' });
      }
      if (motivo.length < 4) {
        return res.status(400).json({ ok: false, error: 'Toda extensión de suscripción requiere un motivo (mínimo 4 caracteres).' });
      }
      const outcome = updateState((st, ctx) => {
        const org = st.orgs.find((o) => o.id === req.params.orgId);
        if (!org) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
        }
        const prevExpMs = org.subscription_expires_at ? Date.parse(org.subscription_expires_at) : NaN;
        const baseMs = (Number.isFinite(prevExpMs) && prevExpMs > Date.now()) ? prevExpMs : Date.now();
        const nextExpIso = new Date(baseMs + days * 24 * 60 * 60 * 1000).toISOString();
        const prevStatus = org.subscription_status || 'active';
        org.subscription_expires_at = nextExpIso;
        if (prevStatus === 'expired' || prevStatus === 'pending') {
          org.subscription_status = 'active';
        }
        if (!Array.isArray(org.subscription_history)) org.subscription_history = [];
        org.subscription_history.unshift({
          at: new Date().toISOString(),
          actor: req.auth.email,
          from_plan: org.plan,
          to_plan: org.plan,
          from_status: prevStatus,
          to_status: org.subscription_status,
          extended_days: days,
          expires_at: nextExpIso,
          motivo
        });
        ownerSecurity.appendPaymentEvent(st, {
          org_id: org.id,
          org_name: org.nombre,
          type: 'subscription_extended',
          status: org.subscription_status,
          actor: req.auth.email,
          detail: `Extensión manual +${days} días hasta ${nextExpIso.slice(0, 10)}. Motivo: ${motivo}`
        });
        appendAudit(st, {
          action: 'org_subscription_extended',
          actor_id: 'owner',
          actor_role: 'owner',
          org_id: org.id,
          detail: `Suscripción extendida +${days} días hasta ${nextExpIso.slice(0, 10)}. Motivo: ${motivo}`
        });
        return { status: 200, body: { ok: true, org } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.post('/api/owner/users', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const body = req.body || {};
      const email = cleanStr(body.email, 120).toLowerCase();
      const nombre = cleanStr(body.nombre, 80);
      const role = cleanStr(body.role || 'analista', 30);
      const orgId = cleanStr(body.org_id, 60);
      const secretVal = String(body.password || body.passcode || '');

      if (!email || !email.includes('@') || !nombre || !orgId || secretVal.length < 8) {
        return res.status(400).json({ ok: false, error: 'Email válido, nombre, organización y contraseña (>= 8 caracteres) son obligatorios.' });
      }
      if (!['org_admin', 'analista', 'usuario'].includes(role)) {
        return res.status(400).json({ ok: false, error: 'Rol de usuario cliente inválido.' });
      }

      const outcome = updateState((st, ctx) => {
        const org = st.orgs.find((o) => o.id === orgId);
        if (!org) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'La organización destino no existe.' } };
        }
        if (authService.findAccountByEmail(st, email)) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: 'Ya existe un usuario registrado con ese email.' } };
        }
        const orgUsers = st.users.filter((u) => u.org_id === orgId).length;
        const planObj = authzService.getLivePlan(st, org.plan);
        const limitCheck = authzService.validateLivePlanLimits(planObj, { users: orgUsers + 1 });
        if (!limitCheck.ok) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: limitCheck.violations.join(' ') } };
        }

        const { salt, hash } = hashCredential(secretVal);
        const user = {
          id: 'usr_' + crypto.randomBytes(5).toString('hex'),
          email,
          nombre,
          role,
          org_id: orgId,
          active: true,
          passwordSalt: salt,
          passwordHash: hash,
          created_at: new Date().toISOString(),
          last_login_at: null
        };
        st.users.push(user);
        appendAudit(st, { action: 'user_created', actor_id: 'owner', actor_role: 'owner', org_id: orgId, detail: 'Usuario creado: ' + email + ' (' + role + ')' });
        return { status: 201, body: { ok: true, user: sanitizeUser(user) } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.patch('/api/owner/users/:userId', requireAuth, requireOwner, requireOwnerMfa, jsonParser, (req, res) => {
      const outcome = updateState((st, ctx) => {
        const user = st.users.find((u) => u.id === req.params.userId);
        if (!user) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'Usuario no encontrado.' } };
        }
        const body = req.body || {};
        const motivo = cleanStr(body.motivo || body.reason || '', 260);
        const prevRole = user.role;
        const prevActive = user.active !== false;
        let nextRole = prevRole;

        if (body.role !== undefined && body.role !== null && String(body.role).trim() !== '') {
          const r = String(body.role).trim();
          if (r === 'owner') {
            appendAudit(st, {
              action: 'user_role_escalation_denied',
              actor_id: 'owner',
              actor_role: 'owner',
              org_id: user.org_id,
              status: 'denied',
              detail: 'Intento bloqueado de asignar rol global owner a usuario organizacional: ' + user.email
            });
            return { status: 403, body: { ok: false, error: 'No se puede asignar rol OWNER a un usuario organizacional.' } };
          }
          if (!['org_admin', 'analista', 'usuario'].includes(r)) {
            ctx.skipSave();
            return { status: 400, body: { ok: false, error: 'Rol organizacional inválido.' } };
          }
          nextRole = r;
        }
        const roleChanged = nextRole !== prevRole;
        const nextActive = typeof body.active === 'boolean' ? body.active : prevActive;
        const activeChanged = nextActive !== prevActive;

        if (roleChanged && motivo.length < 4) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'Todo cambio manual de rol requiere un motivo (mínimo 4 caracteres).' } };
        }

        user.role = nextRole;
        user.active = nextActive;
        if (body.nombre) user.nombre = cleanStr(body.nombre, 80);

        let revokedCount = 0;
        if (roleChanged || (activeChanged && nextActive === false)) {
          revokedCount = authService.revokeAllUserSessions(st, 'org', user.id, null);
        }
        appendAudit(st, {
          action: roleChanged ? 'user_role_changed' : 'user_updated',
          actor_id: 'owner',
          actor_role: 'owner',
          org_id: user.org_id,
          detail: `Usuario actualizado: ${user.email} (${prevRole}/${prevActive} -> ${nextRole}/${nextActive}; sesiones revocadas=${revokedCount})${motivo ? ' Motivo: ' + motivo : ''}`
        });
        return { status: 200, body: { ok: true, user: sanitizeUser(user), sessions_revoked: revokedCount } };
      });
      res.status(outcome.status).json(outcome.body);
    });

    app.get('/api/owner/integrity', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      res.json({ ok: true, report: computeIntegrityReport(st) });
    });

    app.post('/api/owner/integrity/baseline', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const report = computeIntegrityReport(st);
      st.integrity_baseline = { captured_at: new Date().toISOString(), files: report.files };
      appendAudit(st, { action: 'integrity_baseline_captured', actor_id: 'owner', actor_role: 'owner', detail: 'Línea base SHA-256 capturada (' + report.files_checked + ' archivos)' });
      appendMod(st, req.auth.email, 'integrity_baseline', 'Captura de hashes SHA-256 de referencia.');
      saveState(st);
      res.json({ ok: true, report: computeIntegrityReport(st) });
    });

    app.post('/api/owner/backups/export', requireAuth, requireOwner, requireOwnerMfa, (req, res) => {
      const st = loadState();
      const bundle = buildBackupBundle(st);
      appendAudit(st, { action: 'backup_exported', actor_id: 'owner', actor_role: 'owner', detail: 'Respaldo integral exportado (SHA-256 ' + bundle.integrity.payload_sha256.slice(0, 12) + ')' });
      saveState(st);
      res.json({ ok: true, bundle });
    });

    app.post('/api/owner/backups/restore', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const bundle = (req.body && req.body.bundle) || req.body;
      const check = validateBackupBundle(bundle);
      if (!check.ok) {
        return res.status(400).json({ ok: false, error: check.error });
      }
      const outcome = updateState((st) => {
        const rollbackId = savePreRestoreSnapshot(st);
        const preservedLedgerAnchor = st.ledger_anchor || null;
        const p = bundle.payload;

        const preservedCred = st.owner_credential;
        const preservedMfa = st.owner_mfa;
        const preservedBootstrap = st.owner_bootstrap;
        const preservedAlerts = st.security_alerts;
        const preservedSessions = st.auth_sessions;
        const existingIndCreds = new Map();
        for (const curInd of (Array.isArray(st.individual_users) ? st.individual_users : [])) {
          if (!curInd || !curInd.id) continue;
          existingIndCreds.set(curInd.id, {
            passwordSalt: curInd.passwordSalt || null,
            passwordHash: curInd.passwordHash || null,
            passwordKdf: curInd.passwordKdf || null,
            passwordPepperMode: curInd.passwordPepperMode || null
          });
        }
        const restoredIndividuals = Array.isArray(p.individual_users)
          ? p.individual_users.map((iu) => {
            const clean = sanitizeIndividualUserForBackup(iu);
            const keptCred = existingIndCreds.get(clean.id) || {
              passwordSalt: null,
              passwordHash: null,
              passwordKdf: null,
              passwordPepperMode: null
            };
            return Object.assign({}, clean, keptCred);
          })
          : (Array.isArray(st.individual_users) ? st.individual_users : []);
        const restoredPersonalWorkspaces = (p.personal_workspaces && typeof p.personal_workspaces === 'object' && !Array.isArray(p.personal_workspaces))
          ? p.personal_workspaces
          : (st.personal_workspaces || {});

        Object.assign(st, {
          version: cleanStr(p.version || st.version, 32),
          global_config: Object.assign({}, st.global_config, p.global_config || {}, { epistemic_rules_locked: true, ontology_locked: true }),
          modules: p.modules || st.modules,
          sources_overlay: p.sources_overlay || {},
          agents: p.agents || st.agents,
          plans: authzService.hydratePlans(p.plans),
          ads: platformCore.sanitizeAdConfig(p.ads || st.ads),
          orgs: p.orgs,
          users: p.users,
          individual_users: restoredIndividuals,
          org_workspaces: p.org_workspaces || {},
          personal_workspaces: restoredPersonalWorkspaces,
          versions: Array.isArray(p.versions) ? p.versions : st.versions,
          modifications: Array.isArray(p.modifications) ? p.modifications : st.modifications,
          plan_history: Array.isArray(p.plan_history) ? p.plan_history : (st.plan_history || []),
          integrity_baseline: p.integrity_baseline || st.integrity_baseline,
          owner_credential: preservedCred,
          owner_mfa: preservedMfa,
          owner_bootstrap: preservedBootstrap,
          security_alerts: preservedAlerts,
          auth_sessions: preservedSessions,
          ledger_anchor: preservedLedgerAnchor
        });

        // Jamás sobrescribir mp_ledger.json: reconstruir proyecciones comerciales desde el libro autoritativo
        const ledgerSync = syncLedgerIntoStateObj(st, preservedLedgerAnchor);
        if (!ledgerSync.ok) {
          ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'ledger_integrity_error', actor_id: 'owner', message: 'Restore completado pero el libro financiero no pudo verificarse; modo fail-closed activo.' });
        }

        ownerSecurity.appendSecurityAlert(st, { severity: 'critical', category: 'backup_restored', actor_id: 'owner', message: 'Restauración controlada desde respaldo verificado (rollback ' + rollbackId + ').' });
        appendAudit(st, {
          action: 'backup_restored',
          actor_id: 'owner',
          actor_role: 'owner',
          detail: 'Restauración controlada completada; mp_ledger.json preservado; ledger_sync_ok=' + ledgerSync.ok + '; copia previa: ' + rollbackId
        });
        appendMod(st, req.auth.email, 'backup_restore', 'Restauración controlada desde respaldo verificado (rollback ' + rollbackId + ').');
        return {
          ok: true,
          rollback_id: rollbackId,
          ledger_preserved: true,
          ledger_sync: ledgerSync,
          pre_restore_snapshots: listPreRestoreSnapshots(),
          restored_counts: { orgs: st.orgs.length, users: st.users.length, individual_users: st.individual_users.length }
        };
      });
      res.json(outcome);
    });

    app.post('/api/owner/backups/rollback', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const snapId = cleanStr((req.body && req.body.rollback_id) || '', 80);
      if (!snapId || !/^[a-z0-9_-]+$/i.test(snapId)) {
        return res.status(400).json({ ok: false, error: 'Identificador de reversión inválido.' });
      }
      const snapPath = path.join(backupsDir, snapId + '.json');
      if (!ensureInsideDir(snapPath, backupsDir) || !fs.existsSync(snapPath)) {
        return res.status(404).json({ ok: false, error: 'Copia previa de recuperación no encontrada.' });
      }
      const parsed = JSON.parse(fs.readFileSync(snapPath, 'utf8'));
      if (!parsed || !parsed.state) {
        return res.status(400).json({ ok: false, error: 'Copia previa inválida.' });
      }
      const ledgerSync = updateState((currentSt) => {
        const preservedCred = currentSt.owner_credential;
        const preservedMfa = currentSt.owner_mfa;
        const preservedBootstrap = currentSt.owner_bootstrap;
        const preservedAlerts = currentSt.security_alerts;
        const preservedSessions = currentSt.auth_sessions;
        const preservedLedgerAnchor = currentSt.ledger_anchor || null;
        Object.assign(currentSt, parsed.state, {
          owner_credential: preservedCred,
          owner_mfa: preservedMfa,
          owner_bootstrap: preservedBootstrap,
          security_alerts: preservedAlerts,
          auth_sessions: preservedSessions,
          ledger_anchor: preservedLedgerAnchor
        });
        // Jamás sobrescribir mp_ledger.json: reconstruir proyecciones desde el libro autoritativo
        const syncRes = syncLedgerIntoStateObj(currentSt, preservedLedgerAnchor);
        if (!syncRes.ok) {
          ownerSecurity.appendSecurityAlert(currentSt, { severity: 'critical', category: 'ledger_integrity_error', actor_id: 'owner', message: 'Rollback ejecutado pero el libro financiero no pudo verificarse; modo fail-closed activo.' });
        }
        ownerSecurity.appendSecurityAlert(currentSt, { severity: 'critical', category: 'backup_rollback', actor_id: 'owner', message: 'Reversión controlada ejecutada hacia snapshot ' + snapId + '.' });
        appendAudit(currentSt, { action: 'backup_rollback', actor_id: 'owner', actor_role: 'owner', detail: 'Reversión ejecutada desde copia previa ' + snapId + '; mp_ledger.json preservado; ledger_sync_ok=' + syncRes.ok });
        appendMod(currentSt, req.auth.email, 'backup_rollback', 'Reversión controlada hacia snapshot ' + snapId + '.');
        return syncRes;
      });
      res.json({ ok: true, reverted_to: snapId, ledger_preserved: true, ledger_sync: ledgerSync });
    });

    /* --- Rutas NEWAR CLIENTES (aisladas estrictamente por orgId + RBAC + Entitlements) --- */
    app.get(
      '/api/orgs/:orgId/workspace',
      requireAuth,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista', 'usuario'], 'org:workspace_read'),
      (req, res) => {
        const st = loadState();
        const org = st.orgs.find((o) => o.id === req.params.orgId);
        if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
        const ws = st.org_workspaces[org.id] || { dossiers: [], follows: [], notes: [] };
        const members = st.users.filter((u) => u.org_id === org.id).map(sanitizeUser);
        const authPlan = (req.authz && req.authz.plan) ? req.authz.plan : authzService.getLivePlan(st, org.plan);
        const storageBytes = Buffer.byteLength(JSON.stringify(ws), 'utf8');
        const subStatus = req.authz ? req.authz.subscription_status : (org.subscription_status || 'active');
        const subPolicy = authzService.SUBSCRIPTION_POLICIES[subStatus] || authzService.SUBSCRIPTION_POLICIES.active;

        res.json({
          ok: true,
          org: Object.assign({}, org, { plan: authPlan.id, subscription_status: subStatus }),
          plan: authPlan,
          subscription_status: subStatus,
          subscription_policy: subPolicy,
          effective_entitlements: authzService.buildUserEntitlementsSummary(st, req.auth),
          usage: {
            users: members.length,
            dossiers: (ws.dossiers || []).length,
            follows: (ws.follows || []).length,
            storage_bytes: storageBytes
          },
          members,
          dossiers: ws.dossiers || [],
          follows: ws.follows || []
        });
      }
    );

    app.post(
      '/api/orgs/:orgId/dossiers',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista'], 'org:dossiers_write'),
      (req, res) => {
        const body = req.body || {};
        const titulo = cleanStr(body.titulo, 140);
        if (!titulo) return res.status(400).json({ ok: false, error: 'El título del dossier es obligatorio.' });

        const outcome = updateState((st, ctx) => {
          const org = st.orgs.find((o) => o.id === req.params.orgId);
          if (!org) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
          }
          const ws = st.org_workspaces[org.id] || (st.org_workspaces[org.id] = { dossiers: [], follows: [], notes: [] });
          const plan = (req.authz && req.authz.plan) ? req.authz.plan : authzService.getLivePlan(st, org.plan);
          const storageBytes = Buffer.byteLength(JSON.stringify(ws), 'utf8');
          const lim = authzService.validateLivePlanLimits(plan, {
            users: st.users.filter((u) => u.org_id === org.id).length,
            dossiers: ws.dossiers.length + 1,
            follows: ws.follows.length,
            storage_bytes: storageBytes
          });
          if (!lim.ok) {
            ctx.skipSave();
            return { status: 409, body: { ok: false, error: lim.violations.join(' ') } };
          }

          const dossier = {
            id: 'dos_' + crypto.randomBytes(5).toString('hex'),
            org_id: org.id,
            titulo,
            tipo_investigacion: cleanStr(body.tipo_investigacion || 'institucional', 40),
            alcance: cleanStr(body.alcance || 'Salta', 120),
            pregunta_central: cleanStr(body.pregunta_central || '', 300),
            objetivo: cleanStr(body.objetivo || '', 400),
            estado: 'en_curso',
            hechos_comprobados: Array.isArray(body.hechos_comprobados) ? body.hechos_comprobados.slice(0, 50) : [],
            declaraciones_atribuidas: Array.isArray(body.declaraciones_atribuidas) ? body.declaraciones_atribuidas.slice(0, 50) : [],
            inferencias: Array.isArray(body.inferencias) ? body.inferencias.slice(0, 50) : [],
            hipotesis: Array.isArray(body.hipotesis) ? body.hipotesis.slice(0, 50) : [],
            contradicciones: Array.isArray(body.contradicciones) ? body.contradicciones.slice(0, 50) : [],
            pendientes: Array.isArray(body.pendientes) ? body.pendientes.slice(0, 50) : [],
            created_by: req.auth.email,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          ws.dossiers.unshift(dossier);
          appendAudit(st, { action: 'org_dossier_created', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: org.id, detail: 'Dossier privado creado: ' + titulo });
          return { status: 201, body: { ok: true, dossier } };
        });
        res.status(outcome.status).json(outcome.body);
      }
    );

    app.delete(
      '/api/orgs/:orgId/dossiers/:dossierId',
      requireAuth,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista'], 'org:dossiers_write'),
      (req, res) => {
        const outcome = updateState((st, ctx) => {
          const ws = st.org_workspaces[req.params.orgId];
          if (!ws) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Espacio organizacional no encontrado.' } };
          }
          const idx = (ws.dossiers || []).findIndex((d) => d.id === req.params.dossierId);
          if (idx < 0) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Dossier no encontrado en esta organización.' } };
          }
          const removed = ws.dossiers.splice(idx, 1)[0];
          appendAudit(st, { action: 'org_dossier_deleted', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: req.params.orgId, detail: 'Dossier privado eliminado: ' + removed.titulo });
          return { status: 200, body: { ok: true } };
        });
        res.status(outcome.status).json(outcome.body);
      }
    );

    app.post(
      '/api/orgs/:orgId/follows',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista'], 'org:follows_write'),
      (req, res) => {
        const body = req.body || {};
        const nombre = cleanStr(body.nombre, 120);
        if (!nombre) return res.status(400).json({ ok: false, error: 'Indicá el nombre del actor o tema a seguir.' });

        const outcome = updateState((st, ctx) => {
          const org = st.orgs.find((o) => o.id === req.params.orgId);
          if (!org) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
          }
          const ws = st.org_workspaces[org.id] || (st.org_workspaces[org.id] = { dossiers: [], follows: [], notes: [] });
          const plan = (req.authz && req.authz.plan) ? req.authz.plan : authzService.getLivePlan(st, org.plan);
          const lim = authzService.validateLivePlanLimits(plan, { follows: ws.follows.length + 1 });
          if (!lim.ok) {
            ctx.skipSave();
            return { status: 409, body: { ok: false, error: lim.violations.join(' ') } };
          }

          const follow = {
            id: 'seg_' + crypto.randomBytes(5).toString('hex'),
            org_id: org.id,
            tipo: cleanStr(body.tipo || 'organismo', 40),
            nombre,
            objetivo: cleanStr(body.objetivo || '', 240),
            estado: 'activo',
            created_by: req.auth.email,
            created_at: new Date().toISOString()
          };
          ws.follows.unshift(follow);
          appendAudit(st, { action: 'org_follow_created', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: org.id, detail: 'Seguimiento privado agregado: ' + nombre });
          return { status: 201, body: { ok: true, follow } };
        });
        res.status(outcome.status).json(outcome.body);
      }
    );

    app.post(
      '/api/orgs/:orgId/members',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering({ allowRoleField: true }),
      requireOrgAccess(['org_admin'], 'org:members_manage'),
      (req, res) => {
        const body = req.body || {};
        const email = cleanStr(body.email, 120).toLowerCase();
        const nombre = cleanStr(body.nombre, 80);
        const role = cleanStr(body.role || 'analista', 30);
        const secretVal = String(body.password || body.passcode || '');

        if (role === 'owner' || !['org_admin', 'analista', 'usuario'].includes(role)) {
          return res.status(403).json({ ok: false, error: 'Rol no permitido para administrador organizacional.' });
        }
        if (!email || !email.includes('@') || !nombre || secretVal.length < 8) {
          return res.status(400).json({ ok: false, error: 'Email válido, nombre y contraseña (>= 8 caracteres) son obligatorios.' });
        }

        const outcome = updateState((st, ctx) => {
          const org = st.orgs.find((o) => o.id === req.params.orgId);
          if (!org) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
          }
          if (authService.findAccountByEmail(st, email)) {
            ctx.skipSave();
            return { status: 409, body: { ok: false, error: 'Ese correo ya está registrado.' } };
          }
          const orgUsers = st.users.filter((u) => u.org_id === org.id).length;
          const plan = (req.authz && req.authz.plan) ? req.authz.plan : authzService.getLivePlan(st, org.plan);
          const lim = authzService.validateLivePlanLimits(plan, { users: orgUsers + 1 });
          if (!lim.ok) {
            ctx.skipSave();
            return { status: 409, body: { ok: false, error: lim.violations.join(' ') } };
          }

          const { salt, hash } = hashCredential(secretVal);
          const user = {
            id: 'usr_' + crypto.randomBytes(5).toString('hex'),
            email,
            nombre,
            role,
            org_id: org.id,
            active: true,
            passwordSalt: salt,
            passwordHash: hash,
            created_at: new Date().toISOString(),
            last_login_at: null
          };
          st.users.push(user);
          appendAudit(st, { action: 'org_member_created', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: org.id, detail: 'Integrante agregado a ' + org.nombre + ': ' + email + ' (' + role + ')' });
          return { status: 201, body: { ok: true, user: sanitizeUser(user) } };
        });
        res.status(outcome.status).json(outcome.body);
      }
    );

    app.get(
      '/api/orgs/:orgId/export',
      requireAuth,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista', 'usuario'], 'org:export_json'),
      (req, res) => {
        const outcome = updateState((st, ctx) => {
          const org = st.orgs.find((o) => o.id === req.params.orgId);
          if (!org) {
            ctx.skipSave();
            return { status: 404, body: { ok: false, error: 'Organización no encontrada.' } };
          }
          const ws = st.org_workspaces[org.id] || { dossiers: [], follows: [], notes: [] };
          const payload = { org, dossiers: ws.dossiers || [], follows: ws.follows || [] };
          const digest = sha256Hex(stableStringify(payload));
          appendAudit(st, { action: 'org_exported', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: org.id, detail: 'Exportación aislada de espacio organizacional' });
          return {
            status: 200,
            body: {
              ok: true,
              schema: 'newar_org_workspace_export_v1',
              exported_at: new Date().toISOString(),
              integrity: { algorithm: 'sha256', payload_sha256: digest },
              payload
            }
          };
        });
        res.status(outcome.status).json(outcome.body);
      }
    );

    /* --- Facturación recurrente (/preapproval) · Rutas de organización (MP_ENV=disabled por defecto) --- */
    app.post(
      '/api/orgs/:orgId/billing/subscriptions',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin'], 'org:billing_manage'),
      (req, res) => {
        const body = req.body || {};
        const requestedPlanId = cleanStr(body.requested_plan_id || body.target_plan_id || '', 40).toLowerCase();
        const billingCycle = cleanStr(body.billing_cycle || 'monthly', 20).toLowerCase();
        const payerEmail = cleanStr(body.payer_email || req.auth.email || '', 120).toLowerCase();
        if (!['professional', 'institutional', 'enterprise'].includes(requestedPlanId)) {
          return res.status(400).json({ ok: false, code: 'INVALID_PLAN', error: 'Plan solicitado inválido. Valores admitidos: professional, institutional, enterprise.' });
        }
        try {
          const payload = mpBillingService.buildPreapprovalPayload({
            plan_id: requestedPlanId,
            billing_cycle: billingCycle,
            payer_email: payerEmail,
            reason: `NEWAR ${requestedPlanId} (${billingCycle}) — ${req.params.orgId}`
          });
          const sub = mpBillingService.registerPendingSubscription({
            org_id: req.params.orgId,
            created_by_user_id: req.auth.userId,
            plan_id: requestedPlanId,
            billing_cycle: billingCycle,
            external_reference: payload.external_reference,
            actor: req.auth.email || req.auth.userId
          });
          updateState((st) => {
            appendAudit(st, {
              action: 'org_billing_subscription_pending',
              actor_id: req.auth.userId,
              actor_role: req.auth.role,
              org_id: req.params.orgId,
              detail: `Intención de suscripción pendiente creada (${requestedPlanId}/${billingCycle}, env=${mpBillingService.mpEnv}, external_request_sent=false)`
            });
          });
          return res.status(201).json({
            ok: true,
            env: mpBillingService.mpEnv,
            external_request_sent: false,
            note: mpBillingService.mpEnv === 'disabled'
              ? 'MP_ENV=disabled: no se realizó ninguna llamada externa a Mercado Pago ni se activó el plan.'
              : 'Suscripción registrada en estado pendiente hasta verificación server-to-server.',
            subscription: {
              id: sub.id,
              plan_id: sub.plan_id,
              billing_cycle: sub.billing_cycle,
              currency: sub.currency,
              amount_ars_snapshot: sub.amount_ars_snapshot,
              status: sub.status,
              external_reference: sub.external_reference
            },
            preapproval_preview: {
              reason: payload.reason,
              external_reference: payload.external_reference,
              auto_recurring: payload.auto_recurring,
              status: payload.status
            }
          });
        } catch (err) {
          const code = err && err.code;
          const status = code === 'PRICE_NOT_CONFIGURED' ? 409
            : code === 'LEDGER_INTEGRITY_ERROR' ? 503
              : (code === 'LOCK_BUSY' ? 409 : 400);
          return res.status(status).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
        }
      }
    );

    app.get(
      '/api/orgs/:orgId/billing/status',
      requireAuth,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin', 'analista'], 'org:billing_read'),
      (req, res) => {
        const st = loadState();
        const org = st.orgs.find((o) => o.id === req.params.orgId) || null;
        const statusData = mpBillingService.getOrgBillingStatus(req.params.orgId, st);
        const authPlanId = (req.authz && req.authz.plan) ? req.authz.plan.id : (org ? org.plan : null);
        const authSubStatus = (req.authz && req.authz.subscription_status) ? req.authz.subscription_status : (org ? (org.subscription_status || 'active') : null);
        const subPolicy = authzService.SUBSCRIPTION_POLICIES[authSubStatus] || null;
        const hasCommittedMp = !!(statusData.projection && statusData.projection.has_committed_mp_state);
        // El estado fail_closed se devuelve con HTTP 200 y cuerpo seguro sin filtrar secretos
        res.status(200).json(Object.assign({
          org_id: req.params.orgId,
          org_plan: authPlanId,
          org_subscription_status: authSubStatus,
          org_subscription_expires_at: org ? (org.subscription_expires_at || null) : null,
          assignment_mode: hasCommittedMp ? 'mercadopago' : 'manual_owner',
          has_pending_mp_intent: Array.isArray(statusData.subscriptions) && statusData.subscriptions.some((s) => s.status === 'pending'),
          subscription_policy: subPolicy
        }, statusData));
      }
    );

    app.post(
      '/api/orgs/:orgId/billing/subscriptions/cancel',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin'], 'org:billing_manage'),
      (req, res) => {
        const body = req.body || {};
        const subId = body.subscription_id ? cleanStr(body.subscription_id, 80) : '';
        try {
          const cancelled = mpBillingService.cancelOrgSubscription({
            org_id: req.params.orgId,
            subscription_id: subId,
            actor: req.auth.email || req.auth.userId
          });
          updateState((st) => {
            appendAudit(st, {
              action: 'org_billing_subscription_cancelled',
              actor_id: req.auth.userId,
              actor_role: req.auth.role,
              org_id: req.params.orgId,
              detail: `Suscripción ${cancelled.id} cancelada (cancel_at_period_end=${cancelled.cancel_at_period_end})`
            });
          });
          return res.json({
            ok: true,
            env: mpBillingService.mpEnv,
            external_request_sent: false,
            subscription: {
              id: cancelled.id,
              status: cancelled.status,
              cancel_at_period_end: !!cancelled.cancel_at_period_end,
              paid_through: cancelled.paid_through,
              cancelled_at: cancelled.cancelled_at
            }
          });
        } catch (err) {
          const code = err && err.code;
          const status = code === 'CROSS_ORG_DENIED' ? 403
            : code === 'SUBSCRIPTION_NOT_FOUND' ? 404
              : code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400;
          return res.status(status).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
        }
      }
    );

    app.post(
      '/api/orgs/:orgId/billing/reconcile',
      requireAuth,
      jsonParser,
      authzService.rejectClientPlanTampering(),
      requireOrgAccess(['org_admin'], 'org:billing_manage'),
      (req, res) => {
        try {
          const deadlines = mpBillingService.evaluateDeadlines();
          const syncRes = reconcilePlatformStateFromLedger();
          const st = loadState();
          const statusData = mpBillingService.getOrgBillingStatus(req.params.orgId, st);
          updateState((stAudit) => {
            appendAudit(stAudit, {
              action: 'org_billing_reconciled',
              actor_id: req.auth.userId,
              actor_role: req.auth.role,
              org_id: req.params.orgId,
              detail: `Reconciliación local ejecutada (env=${mpBillingService.mpEnv}, external_request_sent=false)`
            });
          });
          return res.json({
            ok: syncRes.ok !== false && statusData.ok !== false,
            env: mpBillingService.mpEnv,
            external_request_sent: false,
            deadlines,
            sync: syncRes,
            billing: statusData
          });
        } catch (err) {
          const code = err && err.code;
          return res.status(code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
        }
      }
    );

    /* --- Webhook Mercado Pago (validación HMAC-SHA256 oficial + idempotencia + S2S mock en disabled) --- */
    app.post('/api/webhooks/mercadopago', expressLib.json({ limit: '256kb' }), async (req, res) => {
      const body = (req.body && typeof req.body === 'object') ? req.body : {};
      const xSignature = req.headers['x-signature'] || '';
      const xRequestId = req.headers['x-request-id'] || '';
      const queryDataIdRaw = (req.query && (req.query['data.id'] || req.query.id)) || '';
      const bodyDataIdRaw = (body.data && body.data.id) || '';
      const queryDataId = String(queryDataIdRaw || '').trim();
      const bodyDataId = String(bodyDataIdRaw || '').trim();
      if (queryDataId && bodyDataId && queryDataId !== bodyDataId) {
        updateState((st) => {
          appendAudit(st, {
            action: 'mp_webhook_rejected',
            actor_id: 'webhook',
            actor_role: 'public',
            status: 'denied',
            detail: 'Webhook rechazado (data_id_mismatch entre query y cuerpo)'
          });
        });
        return res.status(401).json({
          ok: false,
          code: 'INVALID_WEBHOOK_SIGNATURE',
          reason: 'data_id_mismatch',
          error: 'El identificador data.id no coincide entre query y cuerpo.'
        });
      }
      const dataId = queryDataId || bodyDataId;
      const topic = cleanStr(body.type || body.topic || (req.query && (req.query.type || req.query.topic)) || 'payment', 40).toLowerCase();
      const action = cleanStr(body.action || '', 80);

      const sigCheck = verifyMercadoPagoWebhookSignature({
        xSignature,
        xRequestId,
        dataId,
        secret: mpWebhookSecret,
        maxAgeSec: 300
      });
      if (!sigCheck.ok) {
        updateState((st) => {
          appendAudit(st, {
            action: 'mp_webhook_rejected',
            actor_id: 'webhook',
            actor_role: 'public',
            status: 'denied',
            detail: `Webhook rechazado (${sigCheck.reason})`
          });
        });
        return res.status(401).json({ ok: false, code: 'INVALID_WEBHOOK_SIGNATURE', reason: sigCheck.reason, error: sigCheck.error });
      }

      try {
        const rec = mpBillingService.recordWebhookEvent({
          env: mpBillingService.mpEnv,
          topic,
          mp_resource_id: dataId,
          x_request_id: String(xRequestId),
          action,
          signature_valid: true,
          server_verified: false,
          outcome: mpBillingService.mpEnv === 'disabled' ? 'recorded_disabled' : 'recorded_pending_s2s',
          detail: 'Firma HMAC-SHA256 verificada; payload nunca se usa como autoridad para activar planes.'
        });
        if (rec.duplicate) {
          return res.status(200).json({ ok: true, duplicate: true, event_id: rec.event.id });
        }

        // En MP_ENV=disabled jamás se realizan llamadas externas de red.
        // Solo si existe un mock server-side inyectado (mpServerClient) se consulta verificación S2S simulada.
        let s2sResult = null;
        if (mpServerClient && typeof mpServerClient.fetchPayment === 'function' && topic === 'payment') {
          let verifiedPayment = null;
          try {
            verifiedPayment = await mpServerClient.fetchPayment(dataId);
          } catch (_) {
            mpBillingService.updateWebhookEventOutcome(rec.event.id, {
              server_verified: false,
              outcome: 's2s_failed',
              detail: 'Fallo transitorio al consultar verificación S2S.'
            });
            updateState((st) => {
              appendAudit(st, {
                action: 'mp_webhook_s2s_failed',
                actor_id: 'webhook',
                actor_role: 'public',
                status: 'error',
                detail: 'Error al consultar verificación S2S para evento webhook.'
              });
            });
            return res.status(502).json({
              ok: false,
              code: 'S2S_VERIFICATION_FAILED',
              event_id: rec.event.id,
              error: 'No se pudo verificar el evento contra el proveedor.'
            });
          }

          if (verifiedPayment) {
            const receivedEnv = verifiedPayment.env ? String(verifiedPayment.env).trim().toLowerCase() : '';
            if (receivedEnv && receivedEnv !== mpBillingService.mpEnv) {
              s2sResult = { outcome: 'rejected_env_mismatch' };
              mpBillingService.updateWebhookEventOutcome(rec.event.id, {
                server_verified: true,
                outcome: 'rejected_env_mismatch',
                detail: 'Entorno S2S incompatible con el entorno activo.'
              });
              updateState((st) => {
                appendAudit(st, {
                  action: 'mp_webhook_rejected_env_mismatch',
                  actor_id: 'webhook',
                  actor_role: 'public',
                  status: 'denied',
                  detail: 'Respuesta S2S rechazada por entorno incompatible.'
                });
              });
            } else if (String(verifiedPayment.mp_payment_id || '').trim() !== dataId) {
              s2sResult = { outcome: 'rejected_inconsistent_id' };
              mpBillingService.updateWebhookEventOutcome(rec.event.id, {
                server_verified: true,
                outcome: 'rejected_inconsistent_id',
                detail: 'mp_payment_id S2S no coincide con data.id firmado.'
              });
              updateState((st) => {
                appendAudit(st, {
                  action: 'mp_webhook_rejected_inconsistent_id',
                  actor_id: 'webhook',
                  actor_role: 'public',
                  status: 'denied',
                  detail: 'Respuesta S2S rechazada por mp_payment_id inconsistente.'
                });
              });
            } else if (verifiedPayment.subscription_id) {
              s2sResult = mpBillingService.applyVerifiedPaymentEvent(verifiedPayment);
              mpBillingService.updateWebhookEventOutcome(rec.event.id, {
                server_verified: true,
                outcome: s2sResult.outcome,
                detail: `Verificación S2S procesada (${s2sResult.outcome}).`
              });
            }
          }
        }
        return res.status(200).json({
          ok: true,
          duplicate: false,
          env: mpBillingService.mpEnv,
          external_request_sent: false,
          event_id: rec.event.id,
          s2s_outcome: s2sResult ? s2sResult.outcome : 'none_disabled'
        });
      } catch (err) {
        const code = err && err.code;
        return res.status(code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400).json({ ok: false, code: code || 'WEBHOOK_ERROR', error: err.message });
      }
    });

    /* --- Rutas OWNER de facturación (MFA + reautenticación recientes obligatorias) --- */
    app.get('/api/owner/billing/tariffs', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, (req, res) => {
      try {
        return res.json(mpBillingService.getPublicTariffs());
      } catch (err) {
        return res.status(err.code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 500).json({ ok: false, code: err.code || 'BILLING_ERROR', error: err.message });
      }
    });

    app.put('/api/owner/billing/tariffs', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const body = req.body || {};
      try {
        const updated = mpBillingService.setTariff({
          plan_id: body.plan_id,
          billing_cycle: body.billing_cycle,
          amount_ars: body.amount_ars,
          enabled: body.enabled,
          motivo: body.motivo || body.reason,
          actor: req.auth.email || 'owner'
        });
        updateState((st) => {
          appendAudit(st, {
            action: 'owner_billing_tariff_updated',
            actor_id: 'owner',
            actor_role: 'owner',
            detail: `Tarifa ${updated.plan_id}/${updated.billing_cycle} ARS=${updated.amount_ars} enabled=${updated.enabled}. Motivo: ${updated.motivo}`
          });
        });
        return res.json({ ok: true, tariff: updated });
      } catch (err) {
        const code = err && err.code;
        return res.status(code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
      }
    });

    app.post('/api/owner/billing/reconcile/:subscriptionId', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const subId = cleanStr(req.params.subscriptionId, 80);
      try {
        const loaded = mpBillingService.readVerifiedLedger();
        if (!loaded.exists || !loaded.ledger.mp_subscriptions.some((s) => s.id === subId)) {
          return res.status(404).json({ ok: false, code: 'SUBSCRIPTION_NOT_FOUND', error: 'Suscripción no encontrada en el libro financiero.' });
        }
        const deadlines = mpBillingService.evaluateDeadlines();
        const syncRes = reconcilePlatformStateFromLedger();
        const snap = mpBillingService.getBillingSnapshotForOwner();
        const sub = snap.subscriptions.find((s) => s.id === subId) || null;
        updateState((st) => {
          appendAudit(st, {
            action: 'owner_billing_reconciled',
            actor_id: 'owner',
            actor_role: 'owner',
            org_id: sub ? sub.org_id : null,
            detail: `Reconciliación OWNER ejecutada para ${subId} (env=${mpBillingService.mpEnv}, external_request_sent=false)`
          });
        });
        return res.json({ ok: true, env: mpBillingService.mpEnv, external_request_sent: false, deadlines, sync: syncRes, subscription: sub });
      } catch (err) {
        return res.status(err.code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400).json({ ok: false, code: err.code || 'BILLING_ERROR', error: err.message });
      }
    });

    app.post('/api/owner/billing/refunds/:paymentId/resolve', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const body = req.body || {};
      try {
        const result = mpBillingService.resolveRefundReview({
          mp_payment_id: req.params.paymentId,
          resolution: body.resolution,
          motivo: body.motivo || body.reason,
          actor: req.auth.email || 'owner'
        });
        updateState((st) => {
          appendAudit(st, {
            action: 'owner_refund_resolved',
            actor_id: 'owner',
            actor_role: 'owner',
            org_id: result.subscription.org_id,
            detail: `Reembolso ${req.params.paymentId} resuelto (${body.resolution}). Motivo: ${cleanStr(body.motivo || body.reason, 200)}`
          });
        });
        return res.json({ ok: true, result });
      } catch (err) {
        const code = err && err.code;
        const status = (code === 'PAYMENT_NOT_FOUND' || code === 'REFUND_NOT_FOUND') ? 404
          : code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400;
        return res.status(status).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
      }
    });

    app.post('/api/owner/billing/chargebacks/:paymentId/resolve', requireAuth, requireOwner, requireOwnerMfa, requireOwnerReauth, jsonParser, (req, res) => {
      const body = req.body || {};
      try {
        const result = mpBillingService.resolveChargebackReview({
          mp_payment_id: req.params.paymentId,
          resolution: body.resolution,
          motivo: body.motivo || body.reason,
          actor: req.auth.email || 'owner'
        });
        updateState((st) => {
          appendAudit(st, {
            action: 'owner_chargeback_resolved',
            actor_id: 'owner',
            actor_role: 'owner',
            org_id: result.subscription.org_id,
            detail: `Contracargo ${req.params.paymentId} resuelto (${body.resolution}). Motivo: ${cleanStr(body.motivo || body.reason, 200)}`
          });
        });
        return res.json({ ok: true, result });
      } catch (err) {
        const code = err && err.code;
        const status = (code === 'PAYMENT_NOT_FOUND' || code === 'CHARGEBACK_NOT_FOUND') ? 404
          : code === 'LEDGER_INTEGRITY_ERROR' ? 503 : 400;
        return res.status(status).json({ ok: false, code: code || 'BILLING_ERROR', error: err.message });
      }
    });

    // Asegurar JSON ante errores no capturados en /api/*
    app.use('/api', (req, res) => {
      res.status(404).json({ ok: false, error: 'Ruta de API no encontrada.' });
    });
  }

  return {
    attachToExpress,
    loadState,
    updateState,
    withStateLock,
    computeIntegrityReport,
    buildBackupBundle,
    validateBackupBundle,
    mpBillingService,
    reconcilePlatformStateFromLedger
  };
}

module.exports = { createPlatformService };
