/* ===== NEWAR · Macro 10 — Motor de Servidor Seguro, Auth, RBAC, Aislamiento de Clientes y Respaldos =====
   Implementación 100% Node.js nativo ($0, sin dependencias pagas).
   Se monta en server.js sobre Express y también puede probarse de forma aislada con rutas temporales. */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const platformCore = require('./platform_core.js');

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

  if (!fs.existsSync(storeDir)) fs.mkdirSync(storeDir, { recursive: true });
  if (!fs.existsSync(backupsDir)) fs.mkdirSync(backupsDir, { recursive: true });

  const sessionMap = new Map();
  const rateLimits = new Map();
  const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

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
      owner_credential: null, // { email, nombre, salt, hash, claimed_at }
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
        global_config: Object.assign({}, base.global_config, parsed.global_config || {}),
        ads: platformCore.sanitizeAdConfig(parsed.ads || base.ads),
        plans: Array.isArray(parsed.plans) && parsed.plans.length === 4 ? parsed.plans : base.plans,
        orgs: Array.isArray(parsed.orgs) ? parsed.orgs : [],
        users: Array.isArray(parsed.users) ? parsed.users : [],
        org_workspaces: parsed.org_workspaces && typeof parsed.org_workspaces === 'object' ? parsed.org_workspaces : {},
        versions: Array.isArray(parsed.versions) ? parsed.versions : base.versions,
        modifications: Array.isArray(parsed.modifications) ? parsed.modifications : [],
        audit_log: Array.isArray(parsed.audit_log) ? parsed.audit_log : []
      });
    } catch (_) {
      const recovered = defaultState();
      saveState(recovered);
      return recovered;
    }
  }

  function saveState(nextState) {
    nextState.updated_at = new Date().toISOString();
    const tmpPath = path.join(storeDir, '.tmp_state_' + process.pid + '_' + Date.now() + '.json');
    fs.writeFileSync(tmpPath, JSON.stringify(nextState, null, 2), { mode: 0o600 });
    fs.renameSync(tmpPath, statePath);
    return nextState;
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

  function getEnvOwnerSecret() {
    if (typeof opts.ownerPasscode === 'string' && opts.ownerPasscode.trim()) {
      return opts.ownerPasscode.trim();
    }
    const v = process.env.NEWAR_OWNER_PASSCODE;
    return (typeof v === 'string' && v.trim()) ? v.trim() : '';
  }

  function getOwnerAuthMeta(st) {
    const envSecret = getEnvOwnerSecret();
    const claimed = !!(st.owner_credential && st.owner_credential.hash);
    return {
      configured: !!(envSecret || claimed),
      mode: envSecret ? 'env_passcode' : (claimed ? 'claimed_scrypt' : 'unclaimed'),
      claim_required: !envSecret && !claimed
    };
  }

  function checkRateLimit(key) {
    const now = Date.now();
    const rec = rateLimits.get(key);
    if (!rec || now - rec.firstAt > 5 * 60 * 1000) {
      return { blocked: false };
    }
    if (rec.fails >= 10) {
      return { blocked: true, retry_after_sec: Math.ceil((5 * 60 * 1000 - (now - rec.firstAt)) / 1000) };
    }
    return { blocked: false };
  }

  function recordAuthFail(key) {
    const now = Date.now();
    const rec = rateLimits.get(key);
    if (!rec || now - rec.firstAt > 5 * 60 * 1000) {
      rateLimits.set(key, { fails: 1, firstAt: now });
    } else {
      rec.fails += 1;
    }
  }

  function clearAuthFail(key) {
    rateLimits.delete(key);
  }

  function issueSession(actor) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenDigest = sha256Hex(rawToken);
    const session = {
      digest: tokenDigest,
      userId: actor.id,
      email: actor.email,
      nombre: actor.nombre,
      role: actor.role,
      orgId: actor.org_id || null,
      createdAt: Date.now(),
      expiresAt: Date.now() + SESSION_TTL_MS
    };
    sessionMap.set(tokenDigest, session);
    return { token: rawToken, session };
  }

  function authenticateRequest(req) {
    const authHdr = String(req.headers.authorization || '');
    if (!authHdr.startsWith('Bearer ')) return null;
    const rawToken = authHdr.slice(7).trim();
    if (!rawToken || rawToken.length < 24) return null;
    const digest = sha256Hex(rawToken);
    const sess = sessionMap.get(digest);
    if (!sess) return null;
    if (Date.now() > sess.expiresAt) {
      sessionMap.delete(digest);
      return null;
    }
    // Revalidate client user active status & org active status against current store
    if (sess.role !== 'owner') {
      const st = loadState();
      const usr = st.users.find((u) => u.id === sess.userId);
      const org = st.orgs.find((o) => o.id === sess.orgId);
      if (!usr || usr.active === false || !org || org.active === false) {
        sessionMap.delete(digest);
        return null;
      }
      sess.role = usr.role;
      sess.nombre = usr.nombre;
    }
    return sess;
  }

  function revokeSession(req) {
    const authHdr = String(req.headers.authorization || '');
    if (!authHdr.startsWith('Bearer ')) return false;
    const digest = sha256Hex(authHdr.slice(7).trim());
    return sessionMap.delete(digest);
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
  function buildBackupBundle(st) {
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
      org_workspaces: st.org_workspaces,
      versions: st.versions,
      modifications: st.modifications,
      integrity_baseline: st.integrity_baseline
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
    const orgIds = new Set(p.orgs.map((o) => o && o.id).filter(Boolean));
    for (const u of p.users) {
      if (!u || !u.id || !u.email || !orgIds.has(u.org_id)) {
        return { ok: false, error: 'Usuario inconsistente o sin organización válida en respaldo: ' + (u && u.email || 'desconocido') };
      }
      if (!['org_admin', 'analista', 'usuario'].includes(u.role)) {
        return { ok: false, error: 'Rol inválido en usuario del respaldo: ' + u.role };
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
      req.auth = sess;
      next();
    }

    function requireOwner(req, res, next) {
      if (!req.auth || req.auth.role !== 'owner') {
        const st = loadState();
        appendAudit(st, {
          action: 'authz_owner_denied',
          actor_id: req.auth ? req.auth.userId : 'anon',
          actor_role: req.auth ? req.auth.role : 'public',
          org_id: req.auth ? req.auth.orgId : null,
          status: 'denied',
          detail: 'Intento bloqueado a ruta exclusiva OWNER: ' + req.method + ' ' + req.path
        });
        saveState(st);
        return res.status(403).json({ ok: false, error: 'Acceso restringido exclusivamente a NEWAR OWNER.' });
      }
      next();
    }

    function requireOrgAccess(allowedRoles) {
      return (req, res, next) => {
        const orgId = req.params.orgId;
        if (!req.auth) return res.status(401).json({ ok: false, error: 'Autenticación requerida.' });
        if (req.auth.role !== 'owner' && req.auth.orgId !== orgId) {
          const st = loadState();
          appendAudit(st, {
            action: 'authz_cross_org_denied',
            actor_id: req.auth.userId,
            actor_role: req.auth.role,
            org_id: req.auth.orgId,
            status: 'denied',
            detail: 'Intento bloqueado de acceder a organización ajena: ' + orgId
          });
          saveState(st);
          return res.status(403).json({ ok: false, error: 'Acceso denegado: aislamiento estricto entre organizaciones.' });
        }
        if (Array.isArray(allowedRoles) && req.auth.role !== 'owner' && !allowedRoles.includes(req.auth.role)) {
          return res.status(403).json({ ok: false, error: 'Tu rol (' + req.auth.role + ') no tiene permiso para esta operación.' });
        }
        next();
      };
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
        plans: st.plans,
        ad_config: st.ads,
        session: sess ? {
          userId: sess.userId,
          email: sess.email,
          nombre: sess.nombre,
          role: sess.role,
          orgId: sess.orgId,
          expiresAt: sess.expiresAt
        } : null
      });
    });

    /* --- Autenticación --- */
    app.post('/api/auth/owner/claim', jsonParser, (req, res) => {
      const st = loadState();
      const meta = getOwnerAuthMeta(st);
      if (!meta.claim_required) {
        return res.status(409).json({ ok: false, error: 'El acceso de propietario ya fue configurado o reclamado.' });
      }
      const body = req.body || {};
      const email = cleanStr(body.email || 'owner@nexusconsultora.local', 120).toLowerCase();
      const nombre = cleanStr(body.nombre || 'Propietario NEWAR', 80);
      const secretVal = String(body.passcode || '');
      if (secretVal.length < 10) {
        return res.status(400).json({ ok: false, error: 'La clave inicial del propietario debe tener al menos 10 caracteres.' });
      }
      const { salt, hash } = hashCredential(secretVal);
      st.owner_credential = { email, nombre, salt, hash, claimed_at: new Date().toISOString() };
      appendAudit(st, { action: 'owner_claimed', actor_id: 'owner', actor_role: 'owner', detail: 'Clave inicial de propietario reclamada (' + email + ').' });
      appendMod(st, email, 'owner_auth', 'Reclamo inicial de acceso exclusivo NEWAR OWNER.');
      saveState(st);
      const issued = issueSession({ id: 'owner', email, nombre, role: 'owner', org_id: null });
      res.status(201).json({
        ok: true,
        token: issued.token,
        user: { id: 'owner', email, nombre, role: 'owner', orgId: null, expiresAt: issued.session.expiresAt }
      });
    });

    app.post('/api/auth/login', jsonParser, (req, res) => {
      const body = req.body || {};
      const kind = body.kind === 'owner' ? 'owner' : 'client';
      const email = cleanStr(body.email, 120).toLowerCase();
      const secretVal = String(body.passcode || body.password || '');
      const rlKey = getClientKey(req, kind + ':' + (email || 'owner'));
      const rl = checkRateLimit(rlKey);
      if (rl.blocked) {
        return res.status(429).json({ ok: false, error: 'Demasiados intentos fallidos. Esperá ' + rl.retry_after_sec + ' s.' });
      }

      const st = loadState();
      if (kind === 'owner') {
        const envSecret = getEnvOwnerSecret();
        let valid = false;
        let ownerEmail = (st.owner_credential && st.owner_credential.email) || 'owner@nexusconsultora.local';
        let ownerName = (st.owner_credential && st.owner_credential.nombre) || 'Propietario NEWAR';
        if (envSecret) {
          valid = safeEqualText(secretVal, envSecret);
        } else if (st.owner_credential && st.owner_credential.hash) {
          valid = verifyCredential(secretVal, st.owner_credential.salt, st.owner_credential.hash);
        }
        if (!valid) {
          recordAuthFail(rlKey);
          appendAudit(st, { action: 'login_failed', actor_id: email || 'owner', actor_role: 'public', status: 'denied', detail: 'Credencial inválida para NEWAR OWNER' });
          saveState(st);
          return res.status(401).json({ ok: false, error: 'Credenciales de propietario inválidas.' });
        }
        clearAuthFail(rlKey);
        appendAudit(st, { action: 'login_owner', actor_id: 'owner', actor_role: 'owner', detail: 'Ingreso verificado a NEWAR OWNER' });
        saveState(st);
        const issued = issueSession({ id: 'owner', email: ownerEmail, nombre: ownerName, role: 'owner', org_id: null });
        return res.json({
          ok: true,
          token: issued.token,
          user: { id: 'owner', email: ownerEmail, nombre: ownerName, role: 'owner', orgId: null, expiresAt: issued.session.expiresAt }
        });
      }

      // Login usuario de organización cliente
      const user = st.users.find((u) => u.email.toLowerCase() === email);
      const org = user ? st.orgs.find((o) => o.id === user.org_id) : null;
      if (!user || user.active === false || !org || org.active === false || !verifyCredential(secretVal, user.passwordSalt, user.passwordHash)) {
        recordAuthFail(rlKey);
        appendAudit(st, { action: 'login_client_failed', actor_id: email || 'anon', actor_role: 'public', status: 'denied', detail: 'Intento fallido en NEWAR CLIENTES para ' + (email || 'sin correo') });
        saveState(st);
        return res.status(401).json({ ok: false, error: 'Credenciales inválidas o cuenta/organización deshabilitada.' });
      }
      clearAuthFail(rlKey);
      user.last_login_at = new Date().toISOString();
      appendAudit(st, { action: 'login_client', actor_id: user.id, actor_role: user.role, org_id: user.org_id, detail: 'Ingreso verificado a organización ' + org.nombre });
      saveState(st);
      const issued = issueSession(user);
      res.json({
        ok: true,
        token: issued.token,
        user: {
          id: user.id,
          email: user.email,
          nombre: user.nombre,
          role: user.role,
          orgId: user.org_id,
          orgName: org.nombre,
          orgPlan: org.plan,
          expiresAt: issued.session.expiresAt
        }
      });
    });

    app.post('/api/auth/logout', (req, res) => {
      const sess = authenticateRequest(req);
      revokeSession(req);
      if (sess) {
        const st = loadState();
        appendAudit(st, { action: 'logout', actor_id: sess.userId, actor_role: sess.role, org_id: sess.orgId, detail: 'Cierre de sesión' });
        saveState(st);
      }
      res.json({ ok: true });
    });

    app.get('/api/auth/session', requireAuth, (req, res) => {
      const st = loadState();
      const org = req.auth.orgId ? st.orgs.find((o) => o.id === req.auth.orgId) : null;
      res.json({
        ok: true,
        user: {
          id: req.auth.userId,
          email: req.auth.email,
          nombre: req.auth.nombre,
          role: req.auth.role,
          orgId: req.auth.orgId,
          orgName: org ? org.nombre : null,
          orgPlan: org ? org.plan : null,
          expiresAt: req.auth.expiresAt
        }
      });
    });

    /* --- Rutas exclusivas NEWAR OWNER --- */
    app.get('/api/owner/dashboard', requireAuth, requireOwner, (req, res) => {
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
        plans: st.plans,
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
        counts: {
          orgs: st.orgs.length,
          users: st.users.length,
          org_dossiers: totalDossiers,
          org_follows: totalFollows,
          active_sessions: sessionMap.size,
          audit_events: st.audit_log.length,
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

    app.put('/api/owner/config', requireAuth, requireOwner, jsonParser, (req, res) => {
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

    app.post('/api/owner/versions', requireAuth, requireOwner, jsonParser, (req, res) => {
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

    app.put('/api/owner/sources', requireAuth, requireOwner, jsonParser, (req, res) => {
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

    app.put('/api/owner/agents', requireAuth, requireOwner, jsonParser, (req, res) => {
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

    app.put('/api/owner/plans', requireAuth, requireOwner, jsonParser, (req, res) => {
      const body = req.body || {};
      const planId = cleanStr(body.plan_id, 30).toLowerCase();
      const st = loadState();
      const plan = st.plans.find((p) => p.id === planId);
      if (!plan) return res.status(404).json({ ok: false, error: 'Plan comercial no encontrado.' });
      if (body.max_users != null) plan.cantidad_usuarios.max = Math.max(1, Math.min(1000, Number(body.max_users) || plan.cantidad_usuarios.max));
      if (body.max_dossiers != null) plan.capacidad_almacenamiento.max_dossiers = Math.max(1, Math.min(50000, Number(body.max_dossiers) || plan.capacidad_almacenamiento.max_dossiers));
      if (body.max_seguimientos != null) plan.capacidad_almacenamiento.max_seguimientos = Math.max(1, Math.min(20000, Number(body.max_seguimientos) || plan.capacidad_almacenamiento.max_seguimientos));
      if (body.storage_mb != null) plan.capacidad_almacenamiento.storage_mb = Math.max(1, Math.min(10000, Number(body.storage_mb) || plan.capacidad_almacenamiento.storage_mb));
      // Nunca simula cobros ni pagos activos
      plan.cobro_operativo = false;
      plan.proveedores_pago = false;
      appendAudit(st, { action: 'plan_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Límites conceptuales del plan ' + plan.nombre + ' actualizados' });
      appendMod(st, req.auth.email, 'plan:' + plan.id, 'Actualización de límites comerciales del plan ' + plan.nombre + '.');
      saveState(st);
      res.json({ ok: true, plans: st.plans });
    });

    app.put('/api/owner/ads', requireAuth, requireOwner, jsonParser, (req, res) => {
      const st = loadState();
      st.ads = platformCore.sanitizeAdConfig(req.body || {});
      appendAudit(st, { action: 'ad_config_updated', actor_id: 'owner', actor_role: 'owner', detail: 'Configuración de publicidad separada actualizada (proveedores externos deshabilitados)' });
      appendMod(st, req.auth.email, 'ads', 'Configuración de espacios publicitarios en entorno público actualizada.');
      saveState(st);
      res.json({ ok: true, ads: st.ads });
    });

    app.get('/api/owner/orgs', requireAuth, requireOwner, (req, res) => {
      const st = loadState();
      res.json({ ok: true, orgs: st.orgs });
    });

    app.post('/api/owner/orgs', requireAuth, requireOwner, jsonParser, (req, res) => {
      const body = req.body || {};
      const nombre = cleanStr(body.nombre, 100);
      const plan = cleanStr(body.plan || 'institutional', 30).toLowerCase();
      if (!nombre) return res.status(400).json({ ok: false, error: 'El nombre de la organización es obligatorio.' });
      if (!['ciudadano', 'professional', 'institutional', 'enterprise'].includes(plan)) {
        return res.status(400).json({ ok: false, error: 'Plan inválido.' });
      }
      const st = loadState();
      let orgId = slugId(body.id || nombre, 'org');
      if (st.orgs.some((o) => o.id === orgId)) orgId = orgId + '-' + crypto.randomBytes(2).toString('hex');
      const org = {
        id: orgId,
        nombre,
        sector: cleanStr(body.sector || 'Institucional', 60),
        plan,
        active: true,
        created_at: new Date().toISOString()
      };
      st.orgs.push(org);
      st.org_workspaces[orgId] = { dossiers: [], follows: [], notes: [] };
      appendAudit(st, { action: 'org_created', actor_id: 'owner', actor_role: 'owner', org_id: orgId, detail: 'Organización creada: ' + nombre + ' (plan ' + plan + ')' });
      appendMod(st, req.auth.email, 'org:' + orgId, 'Creación de organización cliente ' + nombre + '.');
      saveState(st);
      res.status(201).json({ ok: true, org });
    });

    app.patch('/api/owner/orgs/:orgId', requireAuth, requireOwner, jsonParser, (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
      const body = req.body || {};
      if (body.nombre) org.nombre = cleanStr(body.nombre, 100);
      if (body.plan && ['ciudadano', 'professional', 'institutional', 'enterprise'].includes(body.plan)) org.plan = body.plan;
      if (typeof body.active === 'boolean') org.active = body.active;
      appendAudit(st, { action: 'org_updated', actor_id: 'owner', actor_role: 'owner', org_id: org.id, detail: 'Organización actualizada (' + org.nombre + ')' });
      saveState(st);
      res.json({ ok: true, org });
    });

    app.post('/api/owner/users', requireAuth, requireOwner, jsonParser, (req, res) => {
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

      const st = loadState();
      const org = st.orgs.find((o) => o.id === orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'La organización destino no existe.' });
      if (st.users.some((u) => u.email.toLowerCase() === email)) {
        return res.status(409).json({ ok: false, error: 'Ya existe un usuario registrado con ese email.' });
      }
      const orgUsers = st.users.filter((u) => u.org_id === orgId).length;
      const planObj = st.plans.find((p) => p.id === org.plan) || platformCore.getPlanById(org.plan);
      const limitCheck = platformCore.validatePlanLimits(planObj.id, { users: orgUsers + 1 });
      if (!limitCheck.ok) {
        return res.status(409).json({ ok: false, error: limitCheck.violations.join(' ') });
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
      saveState(st);
      res.status(201).json({ ok: true, user: sanitizeUser(user) });
    });

    app.patch('/api/owner/users/:userId', requireAuth, requireOwner, jsonParser, (req, res) => {
      const st = loadState();
      const user = st.users.find((u) => u.id === req.params.userId);
      if (!user) return res.status(404).json({ ok: false, error: 'Usuario no encontrado.' });
      const body = req.body || {};
      if (body.role && ['org_admin', 'analista', 'usuario'].includes(body.role)) user.role = body.role;
      if (typeof body.active === 'boolean') user.active = body.active;
      if (body.nombre) user.nombre = cleanStr(body.nombre, 80);
      appendAudit(st, { action: 'user_updated', actor_id: 'owner', actor_role: 'owner', org_id: user.org_id, detail: 'Usuario actualizado: ' + user.email });
      saveState(st);
      res.json({ ok: true, user: sanitizeUser(user) });
    });

    app.get('/api/owner/integrity', requireAuth, requireOwner, (req, res) => {
      const st = loadState();
      res.json({ ok: true, report: computeIntegrityReport(st) });
    });

    app.post('/api/owner/integrity/baseline', requireAuth, requireOwner, (req, res) => {
      const st = loadState();
      const report = computeIntegrityReport(st);
      st.integrity_baseline = { captured_at: new Date().toISOString(), files: report.files };
      appendAudit(st, { action: 'integrity_baseline_captured', actor_id: 'owner', actor_role: 'owner', detail: 'Línea base SHA-256 capturada (' + report.files_checked + ' archivos)' });
      appendMod(st, req.auth.email, 'integrity_baseline', 'Captura de hashes SHA-256 de referencia.');
      saveState(st);
      res.json({ ok: true, report: computeIntegrityReport(st) });
    });

    app.post('/api/owner/backups/export', requireAuth, requireOwner, (req, res) => {
      const st = loadState();
      const bundle = buildBackupBundle(st);
      appendAudit(st, { action: 'backup_exported', actor_id: 'owner', actor_role: 'owner', detail: 'Respaldo integral exportado (SHA-256 ' + bundle.integrity.payload_sha256.slice(0, 12) + ')' });
      saveState(st);
      res.json({ ok: true, bundle });
    });

    app.post('/api/owner/backups/restore', requireAuth, requireOwner, jsonParser, (req, res) => {
      const bundle = (req.body && req.body.bundle) || req.body;
      const check = validateBackupBundle(bundle);
      if (!check.ok) {
        return res.status(400).json({ ok: false, error: check.error });
      }
      const st = loadState();
      const rollbackId = savePreRestoreSnapshot(st);
      const p = bundle.payload;

      const restored = Object.assign({}, st, {
        version: cleanStr(p.version || st.version, 32),
        global_config: Object.assign({}, st.global_config, p.global_config || {}, { epistemic_rules_locked: true, ontology_locked: true }),
        modules: p.modules || st.modules,
        sources_overlay: p.sources_overlay || {},
        agents: p.agents || st.agents,
        plans: p.plans,
        ads: platformCore.sanitizeAdConfig(p.ads || st.ads),
        orgs: p.orgs,
        users: p.users,
        org_workspaces: p.org_workspaces || {},
        versions: Array.isArray(p.versions) ? p.versions : st.versions,
        modifications: Array.isArray(p.modifications) ? p.modifications : st.modifications,
        integrity_baseline: p.integrity_baseline || st.integrity_baseline
      });

      appendAudit(restored, {
        action: 'backup_restored',
        actor_id: 'owner',
        actor_role: 'owner',
        detail: 'Restauración controlada completada; copia previa guardada: ' + rollbackId
      });
      appendMod(restored, req.auth.email, 'backup_restore', 'Restauración controlada desde respaldo verificado (rollback ' + rollbackId + ').');
      saveState(restored);
      res.json({
        ok: true,
        rollback_id: rollbackId,
        pre_restore_snapshots: listPreRestoreSnapshots(),
        restored_counts: { orgs: restored.orgs.length, users: restored.users.length }
      });
    });

    app.post('/api/owner/backups/rollback', requireAuth, requireOwner, jsonParser, (req, res) => {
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
      const reverted = parsed.state;
      appendAudit(reverted, { action: 'backup_rollback', actor_id: 'owner', actor_role: 'owner', detail: 'Reversión ejecutada desde copia previa ' + snapId });
      appendMod(reverted, req.auth.email, 'backup_rollback', 'Reversión controlada hacia snapshot ' + snapId + '.');
      saveState(reverted);
      res.json({ ok: true, reverted_to: snapId });
    });

    /* --- Rutas NEWAR CLIENTES (aisladas estrictamente por orgId + RBAC) --- */
    app.get('/api/orgs/:orgId/workspace', requireAuth, requireOrgAccess(['org_admin', 'analista', 'usuario']), (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
      const ws = st.org_workspaces[org.id] || { dossiers: [], follows: [], notes: [] };
      const members = st.users.filter((u) => u.org_id === org.id).map(sanitizeUser);
      const plan = st.plans.find((p) => p.id === org.plan) || platformCore.getPlanById(org.plan);
      const storageBytes = Buffer.byteLength(JSON.stringify(ws), 'utf8');

      res.json({
        ok: true,
        org,
        plan,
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
    });

    app.post('/api/orgs/:orgId/dossiers', requireAuth, requireOrgAccess(['org_admin', 'analista']), jsonParser, (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
      const ws = st.org_workspaces[org.id] || (st.org_workspaces[org.id] = { dossiers: [], follows: [], notes: [] });
      const body = req.body || {};
      const titulo = cleanStr(body.titulo, 140);
      if (!titulo) return res.status(400).json({ ok: false, error: 'El título del dossier es obligatorio.' });

      const plan = st.plans.find((p) => p.id === org.plan) || platformCore.getPlanById(org.plan);
      const storageBytes = Buffer.byteLength(JSON.stringify(ws), 'utf8');
      const lim = platformCore.validatePlanLimits(plan.id, {
        users: st.users.filter((u) => u.org_id === org.id).length,
        dossiers: ws.dossiers.length + 1,
        follows: ws.follows.length,
        storage_bytes: storageBytes
      });
      if (!lim.ok) return res.status(409).json({ ok: false, error: lim.violations.join(' ') });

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
      saveState(st);
      res.status(201).json({ ok: true, dossier });
    });

    app.delete('/api/orgs/:orgId/dossiers/:dossierId', requireAuth, requireOrgAccess(['org_admin', 'analista']), (req, res) => {
      const st = loadState();
      const ws = st.org_workspaces[req.params.orgId];
      if (!ws) return res.status(404).json({ ok: false, error: 'Espacio organizacional no encontrado.' });
      const idx = (ws.dossiers || []).findIndex((d) => d.id === req.params.dossierId);
      if (idx < 0) return res.status(404).json({ ok: false, error: 'Dossier no encontrado en esta organización.' });
      const removed = ws.dossiers.splice(idx, 1)[0];
      appendAudit(st, { action: 'org_dossier_deleted', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: req.params.orgId, detail: 'Dossier privado eliminado: ' + removed.titulo });
      saveState(st);
      res.json({ ok: true });
    });

    app.post('/api/orgs/:orgId/follows', requireAuth, requireOrgAccess(['org_admin', 'analista']), jsonParser, (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
      const ws = st.org_workspaces[org.id] || (st.org_workspaces[org.id] = { dossiers: [], follows: [], notes: [] });
      const body = req.body || {};
      const nombre = cleanStr(body.nombre, 120);
      if (!nombre) return res.status(400).json({ ok: false, error: 'Indicá el nombre del actor o tema a seguir.' });
      const plan = st.plans.find((p) => p.id === org.plan) || platformCore.getPlanById(org.plan);
      const lim = platformCore.validatePlanLimits(plan.id, { follows: ws.follows.length + 1 });
      if (!lim.ok) return res.status(409).json({ ok: false, error: lim.violations.join(' ') });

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
      saveState(st);
      res.status(201).json({ ok: true, follow });
    });

    app.post('/api/orgs/:orgId/members', requireAuth, requireOrgAccess(['org_admin']), jsonParser, (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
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
      if (st.users.some((u) => u.email.toLowerCase() === email)) {
        return res.status(409).json({ ok: false, error: 'Ese correo ya está registrado.' });
      }
      const orgUsers = st.users.filter((u) => u.org_id === org.id).length;
      const plan = st.plans.find((p) => p.id === org.plan) || platformCore.getPlanById(org.plan);
      const lim = platformCore.validatePlanLimits(plan.id, { users: orgUsers + 1 });
      if (!lim.ok) return res.status(409).json({ ok: false, error: lim.violations.join(' ') });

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
      saveState(st);
      res.status(201).json({ ok: true, user: sanitizeUser(user) });
    });

    app.get('/api/orgs/:orgId/export', requireAuth, requireOrgAccess(['org_admin', 'analista', 'usuario']), (req, res) => {
      const st = loadState();
      const org = st.orgs.find((o) => o.id === req.params.orgId);
      if (!org) return res.status(404).json({ ok: false, error: 'Organización no encontrada.' });
      const ws = st.org_workspaces[org.id] || { dossiers: [], follows: [], notes: [] };
      const payload = { org, dossiers: ws.dossiers || [], follows: ws.follows || [] };
      const digest = sha256Hex(stableStringify(payload));
      appendAudit(st, { action: 'org_exported', actor_id: req.auth.userId, actor_role: req.auth.role, org_id: org.id, detail: 'Exportación aislada de espacio organizacional' });
      saveState(st);
      res.json({
        ok: true,
        schema: 'newar_org_workspace_export_v1',
        exported_at: new Date().toISOString(),
        integrity: { algorithm: 'sha256', payload_sha256: digest },
        payload
      });
    });

    // Asegurar JSON ante errores no capturados en /api/*
    app.use('/api', (req, res) => {
      res.status(404).json({ ok: false, error: 'Ruta de API no encontrada.' });
    });
  }

  return {
    attachToExpress,
    loadState,
    computeIntegrityReport,
    buildBackupBundle,
    validateBackupBundle
  };
}

module.exports = { createPlatformService };
