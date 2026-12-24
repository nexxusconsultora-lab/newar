/* ===== NEWAR · Servicio de Identidad, OAuth 2.0 / OIDC, Sesiones Seguras y Vinculación =====
   100% Node.js nativo ($0 ARS, cero dependencias externas pagas).
   Reutiliza el almacén seguro del servidor sin exponer secretos, tokens OAuth ni hashes al navegador. */
'use strict';

const crypto = require('crypto');

const SESSION_COOKIE_NAME = 'newar_sid';
const OAUTH_STATE_COOKIE_NAME = 'oauth_state_nonce';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;          // 8 h
const RECENT_AUTH_MAX_MS = 10 * 60 * 1000;          // 10 min para vincular/desvincular métodos
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;          // 10 min
const EMAIL_VERIFY_TTL_MS = 24 * 60 * 60 * 1000;    // 24 h
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;       // 30 min
const MAX_PENDING_STATES = 1000;
const MAX_SESSIONS = 5000;
const MAX_TOKENS = 5000;
const MAX_RATE_LIMITS = 5000;

const COMMON_WEAK_PASSWORDS = new Set([
  '1234567890', '0123456789', '123456789012', 'password123', 'password1234',
  'qwertyuiop', 'admin12345', 'welcome123', 'newar12345', 'contraseña', 'contrasena1'
]);

const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

const globalOAuthStore = globalThis;
const pendingOAuthStates = (globalOAuthStore.__newarOAuthPendingStates ||= new Map());
const jwksCache = (globalOAuthStore.__newarGoogleJwksCache ||= { keys: [], fetchedAt: 0 });

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || ''), 'utf8').digest('hex');
}

function hmacSha256Hex(key, msg) {
  return crypto.createHmac('sha256', String(key || '')).update(msg).digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = Buffer.from(sha256Hex(a), 'utf8');
  const db = Buffer.from(sha256Hex(b), 'utf8');
  return da.length === db.length && crypto.timingSafeEqual(da, db);
}

function normalizeEmail(raw) {
  const s = String(raw == null ? '' : raw).trim().toLowerCase();
  if (!s || s.length > 120) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return '';
  return s;
}

function cleanDisplayName(raw, fallback) {
  const s = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim().slice(0, 80);
  return s || fallback || 'Usuario NEWAR';
}

function validatePasswordStrength(rawPwd, emailNorm) {
  const pwd = String(rawPwd == null ? '' : rawPwd);
  if (pwd.length < 10) return { ok: false, error: 'La contraseña debe tener al menos 10 caracteres.' };
  if (pwd.length > 128) return { ok: false, error: 'La contraseña no puede superar los 128 caracteres.' };
  const low = pwd.toLowerCase();
  if (COMMON_WEAK_PASSWORDS.has(low)) return { ok: false, error: 'Elegí una contraseña menos predecible.' };
  if (emailNorm) {
    const local = emailNorm.split('@')[0];
    if (local && local.length >= 4 && low.includes(local)) {
      return { ok: false, error: 'La contraseña no debe contener tu correo electrónico.' };
    }
  }
  return { ok: true };
}

function getPepper() {
  const p = process.env.NEWAR_PASSWORD_PEPPER;
  return (typeof p === 'string' && p.length > 0) ? p : '';
}

function hashPassword(rawPassword) {
  const salt = crypto.randomBytes(32).toString('hex');
  const dk = crypto.scryptSync(String(rawPassword), Buffer.from(salt, 'hex'), 64, { N: 16384, r: 8, p: 1 });
  const pepper = getPepper();
  const hash = pepper ? hmacSha256Hex(pepper, dk) : dk.toString('hex');
  dk.fill(0);
  // Registrar modo explícito de pepper para no invalidar claves existentes si NEWAR_PASSWORD_PEPPER cambia después
  return { salt, hash, kdf: 'scrypt_v2', pepperMode: pepper ? 'env_hmac_v1' : 'none' };
}

function verifyPassword(rawPassword, salt, expectedHash, kdf, pepperMode) {
  if (!rawPassword || !salt || !expectedHash) return false;
  try {
    const isV2 = kdf === 'scrypt_v2';
    const pepper = getPepper();
    if (isV2 && pepperMode === 'env_hmac_v1' && !pepper) return false;
    const usePepper = isV2 && (pepperMode === 'env_hmac_v1' || (pepperMode === undefined && !!pepper));
    const saltArg = isV2 ? Buffer.from(String(salt), 'hex') : String(salt);
    const dk = crypto.scryptSync(String(rawPassword), saltArg, 64, isV2 ? { N: 16384, r: 8, p: 1 } : undefined);
    const candidateHex = usePepper ? hmacSha256Hex(pepper, dk) : dk.toString('hex');
    dk.fill(0);
    const a = Buffer.from(candidateHex, 'hex');
    const b = Buffer.from(String(expectedHash), 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch (_) {
    return false;
  }
}

function runDummyPasswordCheck(rawPassword) {
  // Mitiga diferencias obvias de tiempo cuando el correo no existe
  const dummySalt = '00'.repeat(32);
  const dummyHash = '11'.repeat(64);
  verifyPassword(String(rawPassword || 'invalid-dummy-pwd'), dummySalt, dummyHash, 'scrypt_v2');
}

function base64UrlEncode(buf) {
  return Buffer.from(buf).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlDecode(str) {
  const s = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = s.length % 4 ? '='.repeat(4 - (s.length % 4)) : '';
  return Buffer.from(s + pad, 'base64');
}

function parseCookies(req) {
  const hdr = String((req && req.headers && req.headers.cookie) || '');
  const out = {};
  if (!hdr) return out;
  for (const part of hdr.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const rawV = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(rawV);
    } catch (_) {
      out[k] = rawV;
    }
  }
  return out;
}

function serializeCookie(name, value, opts) {
  const parts = [`${name}=${encodeURIComponent(String(value == null ? '' : value))}`];
  parts.push(`Path=${(opts && opts.path) || '/'}`);
  if (opts && typeof opts.maxAge === 'number') parts.push(`Max-Age=${Math.max(0, Math.floor(opts.maxAge))}`);
  if (opts && opts.httpOnly !== false) parts.push('HttpOnly');
  if (opts && opts.sameSite) parts.push(`SameSite=${opts.sameSite}`);
  if (opts && opts.secure) parts.push('Secure');
  return parts.join('; ');
}

function appendSetCookie(res, cookieStr) {
  const prev = res.getHeader('Set-Cookie');
  if (!prev) res.setHeader('Set-Cookie', [cookieStr]);
  else if (Array.isArray(prev)) res.setHeader('Set-Cookie', prev.concat([cookieStr]));
  else res.setHeader('Set-Cookie', [String(prev), cookieStr]);
}

function getAppUrl(opts) {
  const raw = (opts && opts.appUrl) || process.env.APP_URL || 'http://localhost:3000';
  return String(raw).trim().replace(/\/+$/, '');
}

function getExpectedOrigin(opts) {
  return new URL(getAppUrl(opts)).origin;
}

function isHttpsContext(req, opts) {
  if (req && req.secure) return true;
  const proto = String((req && req.headers && req.headers['x-forwarded-proto']) || '').split(',')[0].trim().toLowerCase();
  if (proto === 'https') return true;
  return getAppUrl(opts).startsWith('https://');
}

function isAllowedOrigin(req, opts) {
  const origin = req && req.headers && req.headers.origin;
  if (!origin) return false;
  const expected = getExpectedOrigin(opts);
  if (origin === expected) return true;
  // Solo en entorno local HTTP sin TLS permitir coincidencia exacta con Host loopback
  if (!expected.startsWith('https://') && req.headers && req.headers.host) {
    const host = String(req.headers.host);
    if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) && origin === `http://${host}`) {
      return true;
    }
  }
  return false;
}

function renderOAuthCallbackHtml(success, code, message) {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS', code: code || 'OK' }
    : { type: 'OAUTH_AUTH_ERROR', code: code || 'AUTH_ERROR', error: message || 'No se pudo completar la autenticación.' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const titleText = success ? 'Autenticación verificada' : 'No se pudo iniciar sesión';
  const bodyText = success
    ? 'Autenticación completada. Esta ventana se cerrará automáticamente.'
    : String(message || 'No se pudo completar el acceso. Podés cerrar esta ventana e intentar nuevamente.')
        .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  return `<!doctype html>
<html lang="es">
  <head><meta charset="utf-8" /><title>${titleText}</title></head>
  <body style="font-family:Inter,system-ui,sans-serif;padding:24px;background:#101E32;color:#fff">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          try { window.opener.postMessage(msg, window.location.origin); } catch (e) {}
          window.close();
        } else {
          window.location.href = '/#/acceso';
        }
      })();
    </script>
    <p>${bodyText}</p>
  </body>
</html>`;
}

function createAuthService(deps) {
  const loadState = deps.loadState;
  const saveState = deps.saveState;
  const updateState = typeof deps.updateState === 'function'
    ? deps.updateState
    : (mutator) => {
        const st = loadState();
        let shouldSave = true;
        const result = mutator(st, { skipSave() { shouldSave = false; } });
        if (shouldSave) saveState(st);
        return result;
      };
  const appendAudit = deps.appendAudit;
  const fetchImpl = deps.fetchImpl || globalThis.fetch;
  const onTokenGenerated = typeof deps.onTokenGenerated === 'function' ? deps.onTokenGenerated : null;
  const googleJwksOverride = deps.googleJwksOverride || null;
  const configOpts = deps.config || {};

  function getOAuthConfig() {
    const googleClientId = String(configOpts.googleClientId ?? process.env.GOOGLE_CLIENT_ID ?? '').trim();
    const googleClientSecret = String(configOpts.googleClientSecret ?? process.env.GOOGLE_CLIENT_SECRET ?? '').trim();
    const facebookAppId = String(configOpts.facebookAppId ?? process.env.FACEBOOK_APP_ID ?? '').trim();
    const facebookAppSecret = String(configOpts.facebookAppSecret ?? process.env.FACEBOOK_APP_SECRET ?? '').trim();
    const facebookGraphVersion = String(configOpts.facebookGraphVersion ?? process.env.FACEBOOK_GRAPH_VERSION ?? 'v22.0').trim();
    const mailMode = String(configOpts.mailMode ?? process.env.NEWAR_MAIL_MODE ?? 'manual').trim().toLowerCase();
    return {
      google: {
        configured: !!(googleClientId && googleClientSecret),
        clientId: googleClientId,
        clientSecret: googleClientSecret
      },
      facebook: {
        configured: !!(facebookAppId && facebookAppSecret),
        appId: facebookAppId,
        appSecret: facebookAppSecret,
        graphVersion: /^v\d+\.\d+$/.test(facebookGraphVersion) ? facebookGraphVersion : 'v22.0'
      },
      mailMode: mailMode || 'manual'
    };
  }

  function ensureCollections(st) {
    if (!Array.isArray(st.individual_users)) st.individual_users = [];
    if (!Array.isArray(st.auth_identities)) st.auth_identities = [];
    if (!Array.isArray(st.auth_tokens)) st.auth_tokens = [];
    if (!Array.isArray(st.auth_sessions)) st.auth_sessions = [];
    if (!st.rate_limits || typeof st.rate_limits !== 'object' || Array.isArray(st.rate_limits)) st.rate_limits = {};
    if (!st.personal_workspaces || typeof st.personal_workspaces !== 'object') st.personal_workspaces = {};
    return st;
  }

  function getClientIp(req) {
    return String((req && req.ip) || (req && req.socket && req.socket.remoteAddress) || 'local');
  }

  function pruneRateLimitsInState(st, now) {
    const map = st.rate_limits;
    const keys = Object.keys(map);
    for (const k of keys) {
      const rec = map[k];
      if (!rec || typeof rec.firstAt !== 'number' || typeof rec.windowMs !== 'number' || (now - rec.firstAt > rec.windowMs)) {
        delete map[k];
      }
    }
    const remaining = Object.keys(map);
    if (remaining.length > MAX_RATE_LIMITS) {
      remaining.sort((a, b) => (map[a].firstAt || 0) - (map[b].firstAt || 0));
      const excess = remaining.length - MAX_RATE_LIMITS;
      for (let i = 0; i < excess; i++) delete map[remaining[i]];
    }
  }

  // Rate limiting persistido en platform_state.json (sobrevive reinicios).
  // LÍMITE DOCUMENTADO: sobre JSON no garantiza atomicidad distribuida entre múltiples procesos o contenedores.
  function checkLimit(bucketName, key, maxHits, windowMs) {
    const now = Date.now();
    const fullKey = `${bucketName}:${sha256Hex(key)}`;
    const st = ensureCollections(loadState());
    const rec = st.rate_limits[fullKey];
    if (!rec || now - rec.firstAt > windowMs) {
      return { blocked: false, fullKey, now, windowMs, maxHits };
    }
    if (rec.hits >= maxHits) {
      const retry = Math.max(1, Math.ceil((windowMs - (now - rec.firstAt)) / 1000));
      return { blocked: true, retryAfterSec: retry, fullKey, now, windowMs, maxHits };
    }
    return { blocked: false, fullKey, now, windowMs, maxHits };
  }

  function hitLimitInState(st, info) {
    ensureCollections(st);
    const now = Date.now();
    const rec = st.rate_limits[info.fullKey];
    if (!rec || now - rec.firstAt > info.windowMs) {
      st.rate_limits[info.fullKey] = { hits: 1, firstAt: now, windowMs: info.windowMs };
    } else {
      rec.hits += 1;
      rec.windowMs = info.windowMs;
    }
    pruneRateLimitsInState(st, now);
  }

  function clearLimitInState(st, bucketName, key) {
    ensureCollections(st);
    delete st.rate_limits[`${bucketName}:${sha256Hex(key)}`];
  }

  function hitLimit(info) {
    updateState((st) => {
      hitLimitInState(st, info);
    });
  }

  function clearLimit(bucketName, key) {
    updateState((st, ctx) => {
      ensureCollections(st);
      const fullKey = `${bucketName}:${sha256Hex(key)}`;
      if (!(fullKey in st.rate_limits)) {
        ctx.skipSave();
        return;
      }
      delete st.rate_limits[fullKey];
    });
  }

  function setSessionCookie(req, res, rawToken, customMaxAgeSec) {
    const https = isHttpsContext(req, configOpts);
    const maxAge = (typeof customMaxAgeSec === 'number' && customMaxAgeSec > 0)
      ? Math.floor(customMaxAgeSec)
      : Math.floor(SESSION_TTL_MS / 1000);
    appendSetCookie(res, serializeCookie(SESSION_COOKIE_NAME, rawToken, {
      path: '/',
      maxAge,
      httpOnly: true,
      secure: https,
      sameSite: https ? 'None' : 'Lax'
    }));
  }

  function clearSessionCookie(req, res) {
    const https = isHttpsContext(req, configOpts);
    appendSetCookie(res, serializeCookie(SESSION_COOKIE_NAME, '', {
      path: '/',
      maxAge: 0,
      httpOnly: true,
      secure: https,
      sameSite: https ? 'None' : 'Lax'
    }));
  }

  function setOAuthNonceCookie(req, res, provider, nonce) {
    const https = isHttpsContext(req, configOpts);
    appendSetCookie(res, serializeCookie(OAUTH_STATE_COOKIE_NAME, nonce, {
      path: `/auth/callback/${provider}`,
      maxAge: Math.floor(OAUTH_STATE_TTL_MS / 1000),
      httpOnly: true,
      secure: https,
      sameSite: https ? 'None' : 'Lax'
    }));
  }

  function clearOAuthNonceCookie(req, res, provider) {
    const https = isHttpsContext(req, configOpts);
    appendSetCookie(res, serializeCookie(OAUTH_STATE_COOKIE_NAME, '', {
      path: `/auth/callback/${provider}`,
      maxAge: 0,
      httpOnly: true,
      secure: https,
      sameSite: https ? 'None' : 'Lax'
    }));
  }

  function findAccountByEmail(st, emailNorm) {
    ensureCollections(st);
    if (!emailNorm) return null;
    if (st.owner_credential && normalizeEmail(st.owner_credential.email) === emailNorm) {
      return { kind: 'owner', user: st.owner_credential, id: 'owner' };
    }
    const orgUser = st.users.find((u) => normalizeEmail(u.email) === emailNorm);
    if (orgUser) return { kind: 'org', user: orgUser, id: orgUser.id };
    const indUser = st.individual_users.find((u) => normalizeEmail(u.email) === emailNorm);
    if (indUser) return { kind: 'individual', user: indUser, id: indUser.id };
    return null;
  }

  function findAccountById(st, kind, userId) {
    ensureCollections(st);
    if (kind === 'owner' && userId === 'owner') {
      return st.owner_credential ? { kind: 'owner', user: st.owner_credential, id: 'owner' } : null;
    }
    if (kind === 'org') {
      const u = st.users.find((x) => x.id === userId);
      return u ? { kind: 'org', user: u, id: u.id } : null;
    }
    if (kind === 'individual') {
      const u = st.individual_users.find((x) => x.id === userId);
      return u ? { kind: 'individual', user: u, id: u.id } : null;
    }
    return null;
  }

  function listUserProviders(st, userKind, userId) {
    ensureCollections(st);
    const out = [];
    const acc = findAccountById(st, userKind, userId);
    if (acc && acc.user.passwordHash) {
      out.push({
        provider: 'email_password',
        email: acc.user.email,
        verified: acc.kind === 'owner' ? true : (acc.kind === 'org' ? acc.user.email_verified !== false : acc.user.email_verified === true),
        linked_at: acc.user.password_updated_at || acc.user.created_at || null
      });
    }
    for (const ident of st.auth_identities) {
      if (ident.user_kind === userKind && ident.user_id === userId && !ident.revoked_at) {
        out.push({
          provider: ident.provider,
          email: ident.email_norm || null,
          verified: ident.email_verified === true,
          linked_at: ident.linked_at || null
        });
      }
    }
    return out;
  }

  function pruneSessions(st) {
    const now = Date.now();
    st.auth_sessions = st.auth_sessions.filter((s) => s && !s.revoked_at && s.expires_at > now);
    if (st.auth_sessions.length > MAX_SESSIONS) {
      st.auth_sessions = st.auth_sessions.slice(st.auth_sessions.length - MAX_SESSIONS);
    }
  }

  function pruneTokens(st) {
    const now = Date.now();
    st.auth_tokens = st.auth_tokens.filter((t) => t && !t.consumed_at && t.expires_at > now);
    if (st.auth_tokens.length > MAX_TOKENS) {
      st.auth_tokens = st.auth_tokens.slice(st.auth_tokens.length - MAX_TOKENS);
    }
  }

  function issuePersistedSession(st, actor, opts) {
    ensureCollections(st);
    pruneSessions(st);
    const now = Date.now();
    const o = opts || {};
    const ttlMs = (typeof o.ttlMs === 'number' && o.ttlMs > 0) ? o.ttlMs : SESSION_TTL_MS;
    const rawToken = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(32).toString('hex');
    const digest = sha256Hex(rawToken);
    const userKind = actor.userKind || (actor.role === 'owner' ? 'owner' : (actor.org_id ? 'org' : 'individual'));
    const sessionScope = o.sessionScope || (userKind === 'owner' ? 'owner' : (userKind === 'org' ? 'org' : 'individual'));
    const mfaVerified = o.mfaVerified === true;
    const reauthAt = (typeof o.reauthAt === 'number' && o.reauthAt > 0) ? o.reauthAt : (mfaVerified ? now : 0);
    const session = {
      digest,
      csrfDigest: sha256Hex(csrfToken),
      userId: actor.id,
      userKind,
      email: actor.email,
      nombre: actor.nombre,
      role: actor.role,
      orgId: actor.org_id || null,
      emailVerified: actor.emailVerified !== false,
      authMethod: o.authMethod || 'email_password',
      sessionScope,
      mfaVerified,
      reauthAt,
      createdAt: now,
      lastAuthAt: o.lastAuthAt || now,
      expiresAt: now + ttlMs
    };
    st.auth_sessions.push({
      digest,
      csrf_digest: session.csrfDigest,
      user_id: session.userId,
      user_kind: session.userKind,
      role: session.role,
      org_id: session.orgId,
      auth_method: session.authMethod,
      session_scope: session.sessionScope,
      mfa_verified: session.mfaVerified,
      reauth_at: session.reauthAt,
      created_at: session.createdAt,
      last_auth_at: session.lastAuthAt,
      expires_at: session.expiresAt,
      revoked_at: null
    });
    return { token: rawToken, csrfToken, session };
  }

  function revokeSessionByDigest(st, digest) {
    if (!digest) return false;
    ensureCollections(st);
    const now = Date.now();
    let changed = false;
    for (const s of st.auth_sessions) {
      if (s.digest === digest && !s.revoked_at) {
        s.revoked_at = now;
        changed = true;
      }
    }
    return changed;
  }

  function revokeAllUserSessions(st, userKind, userId, exceptDigest) {
    ensureCollections(st);
    const now = Date.now();
    let count = 0;
    for (const s of st.auth_sessions) {
      if (s.user_kind === userKind && s.user_id === userId && !s.revoked_at && s.digest !== exceptDigest) {
        s.revoked_at = now;
        count += 1;
      }
    }
    return count;
  }

  function extractTokenFromReq(req) {
    const authHdr = String((req && req.headers && req.headers.authorization) || '');
    if (authHdr.startsWith('Bearer ')) {
      const t = authHdr.slice(7).trim();
      if (t && t.length >= 24) return { token: t, viaCookie: false };
    }
    const cookies = parseCookies(req);
    if (cookies[SESSION_COOKIE_NAME] && cookies[SESSION_COOKIE_NAME].length >= 24) {
      return { token: cookies[SESSION_COOKIE_NAME], viaCookie: true };
    }
    return null;
  }

  function authenticatePersisted(req) {
    const extracted = extractTokenFromReq(req);
    if (!extracted) return null;
    const digest = sha256Hex(extracted.token);
    const st = ensureCollections(loadState());
    const rec = st.auth_sessions.find((s) => s.digest === digest);
    if (!rec || rec.revoked_at || rec.expires_at <= Date.now()) {
      return null;
    }
    const acc = findAccountById(st, rec.user_kind, rec.user_id);
    if (!acc) return null;
    if (acc.kind !== 'owner' && acc.user.active === false) return null;
    if (acc.kind === 'org') {
      const org = st.orgs.find((o) => o.id === acc.user.org_id);
      if (!org || org.active === false) return null;
    }
    return {
      digest: rec.digest,
      csrfDigest: rec.csrf_digest,
      userId: acc.id,
      userKind: acc.kind,
      email: acc.user.email,
      nombre: acc.user.nombre || 'Propietario NEWAR',
      role: acc.kind === 'owner' ? 'owner' : (acc.kind === 'org' ? acc.user.role : 'member'),
      orgId: acc.kind === 'org' ? acc.user.org_id : null,
      emailVerified: acc.kind === 'owner' ? true : (acc.kind === 'org' ? acc.user.email_verified !== false : acc.user.email_verified === true),
      authMethod: rec.auth_method || 'email_password',
      sessionScope: rec.session_scope || (acc.kind === 'owner' ? 'owner' : (acc.kind === 'org' ? 'org' : 'individual')),
      mfaVerified: rec.mfa_verified === true,
      reauthAt: typeof rec.reauth_at === 'number' ? rec.reauth_at : 0,
      createdAt: rec.created_at,
      lastAuthAt: rec.last_auth_at || rec.created_at,
      expiresAt: rec.expires_at,
      viaCookie: extracted.viaCookie
    };
  }

  function issueOneTimeToken(st, userKind, userId, purpose, ttlMs) {
    ensureCollections(st);
    pruneTokens(st);
    const now = Date.now();
    // Invalidar tokens anteriores sin consumir del mismo usuario y propósito
    for (const t of st.auth_tokens) {
      if (t.user_kind === userKind && t.user_id === userId && t.purpose === purpose && !t.consumed_at) {
        t.consumed_at = now;
      }
    }
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = sha256Hex(`${purpose}:${rawToken}`);
    st.auth_tokens.push({
      id: 'tok_' + crypto.randomBytes(5).toString('hex'),
      purpose,
      user_kind: userKind,
      user_id: userId,
      token_hash: tokenHash,
      created_at: now,
      expires_at: now + ttlMs,
      consumed_at: null
    });
    if (onTokenGenerated) {
      onTokenGenerated({ purpose, userKind, userId, token: rawToken, expiresAt: now + ttlMs });
    }
    return rawToken;
  }

  function consumeOneTimeToken(st, rawToken, purpose) {
    ensureCollections(st);
    const token = String(rawToken || '').trim();
    if (!token || token.length < 32) return null;
    const expectedHash = sha256Hex(`${purpose}:${token}`);
    const now = Date.now();
    const rec = st.auth_tokens.find((t) => t.purpose === purpose && !t.consumed_at && t.expires_at > now && timingSafeHexEqual(t.token_hash, expectedHash));
    if (!rec) return null;
    rec.consumed_at = now;
    return rec;
  }

  function createPendingOAuth(provider, intent, linkSession) {
    const now = Date.now();
    for (const [k, v] of pendingOAuthStates.entries()) {
      if (v.expiresAt <= now) pendingOAuthStates.delete(k);
    }
    while (pendingOAuthStates.size >= MAX_PENDING_STATES) {
      const oldest = pendingOAuthStates.keys().next().value;
      if (!oldest) break;
      pendingOAuthStates.delete(oldest);
    }
    const state = crypto.randomBytes(32).toString('hex');
    const browserNonce = crypto.randomBytes(32).toString('hex');
    const oidcNonce = crypto.randomBytes(32).toString('hex');
    const codeVerifier = base64UrlEncode(crypto.randomBytes(32));
    const codeChallenge = base64UrlEncode(crypto.createHash('sha256').update(codeVerifier).digest());

    pendingOAuthStates.set(state, {
      provider,
      intent: intent === 'link' ? 'link' : 'login',
      linkUserId: linkSession ? linkSession.userId : null,
      linkUserKind: linkSession ? linkSession.userKind : null,
      browserNonceHash: sha256Hex(browserNonce),
      oidcNonce,
      codeVerifier,
      expiresAt: now + OAUTH_STATE_TTL_MS
    });
    return { state, browserNonce, oidcNonce, codeChallenge };
  }

  function consumePendingOAuth(provider, incomingState, cookieNonce) {
    if (!incomingState || !cookieNonce) return null;
    const entry = pendingOAuthStates.get(String(incomingState));
    if (!entry) return null;
    pendingOAuthStates.delete(String(incomingState)); // Un solo uso
    if (entry.provider !== provider || entry.expiresAt <= Date.now()) return null;
    if (!timingSafeHexEqual(entry.browserNonceHash, sha256Hex(cookieNonce))) return null;
    return entry;
  }

  async function fetchGoogleJwks(forceRefresh) {
    if (googleJwksOverride) {
      return typeof googleJwksOverride === 'function' ? await googleJwksOverride() : googleJwksOverride;
    }
    const now = Date.now();
    if (!forceRefresh && jwksCache.keys.length && now - jwksCache.fetchedAt < 60 * 60 * 1000) {
      return jwksCache.keys;
    }
    const resp = await fetchImpl(GOOGLE_JWKS_URL, { method: 'GET' });
    if (!resp.ok) throw new Error('No se pudo obtener claves JWKS de Google.');
    const body = await resp.json();
    const keys = Array.isArray(body && body.keys) ? body.keys : [];
    jwksCache.keys = keys;
    jwksCache.fetchedAt = now;
    return keys;
  }

  async function verifyGoogleIdToken(idToken, expectedClientId, expectedNonce) {
    const parts = String(idToken || '').split('.');
    if (parts.length !== 3) throw new Error('Token OIDC malformado.');
    const header = JSON.parse(base64UrlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64UrlDecode(parts[1]).toString('utf8'));
    if (!header || header.alg !== 'RS256' || !header.kid) {
      throw new Error('Algoritmo o kid OIDC no soportado.');
    }

    let keys = await fetchGoogleJwks(false);
    let jwk = keys.find((k) => k && k.kid === header.kid && k.kty === 'RSA');
    if (!jwk) {
      keys = await fetchGoogleJwks(true);
      jwk = keys.find((k) => k && k.kid === header.kid && k.kty === 'RSA');
    }
    if (!jwk) throw new Error('Clave pública JWKS no encontrada para el token OIDC.');

    const pubKey = crypto.createPublicKey({ key: jwk, format: 'jwk' });
    const signedData = Buffer.from(`${parts[0]}.${parts[1]}`, 'utf8');
    const signature = base64UrlDecode(parts[2]);
    const sigOk = crypto.verify('RSA-SHA256', signedData, pubKey, signature);
    if (!sigOk) throw new Error('Firma criptográfica OIDC inválida.');

    const nowSec = Math.floor(Date.now() / 1000);
    if (!GOOGLE_ISSUERS.has(payload.iss)) throw new Error('Issuer OIDC inválido.');
    if (payload.aud !== expectedClientId) throw new Error('Audience OIDC inválido.');
    if (typeof payload.exp !== 'number' || payload.exp <= nowSec) throw new Error('Token OIDC expirado.');
    if (typeof payload.iat !== 'number' || payload.iat > nowSec + 30) throw new Error('Timestamp iat OIDC inválido.');
    if (!expectedNonce || !timingSafeHexEqual(String(payload.nonce || ''), String(expectedNonce))) {
      throw new Error('Nonce OIDC inválido.');
    }
    if (!payload.sub || typeof payload.sub !== 'string') throw new Error('Subject OIDC ausente.');
    const emailNorm = normalizeEmail(payload.email);
    if (!emailNorm || payload.email_verified !== true) {
      throw new Error('El correo de Google no está verificado.');
    }
    return {
      provider: 'google',
      subjectId: payload.sub,
      email: emailNorm,
      name: cleanDisplayName(payload.name, emailNorm.split('@')[0]),
      emailVerified: true
    };
  }

  async function exchangeGoogleCode(code, codeVerifier, redirectUri, cfg) {
    const body = new URLSearchParams({
      code,
      client_id: cfg.clientId,
      client_secret: cfg.clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
      code_verifier: codeVerifier
    });
    const resp = await fetchImpl(GOOGLE_TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString()
    });
    const data = await resp.json().catch(() => null);
    if (!resp.ok || !data || !data.id_token) {
      throw new Error('No se pudo validar el código de autorización con Google.');
    }
    return data.id_token;
  }

  async function exchangeAndVerifyFacebookCode(code, redirectUri, cfg) {
    const base = `https://graph.facebook.com/${cfg.graphVersion}`;
    const tokenParams = new URLSearchParams({
      client_id: cfg.appId,
      client_secret: cfg.appSecret,
      redirect_uri: redirectUri,
      code
    });
    const tokenResp = await fetchImpl(`${base}/oauth/access_token?${tokenParams.toString()}`, { method: 'GET' });
    const tokenData = await tokenResp.json().catch(() => null);
    if (!tokenResp.ok || !tokenData || !tokenData.access_token) {
      throw new Error('No se pudo validar el código de autorización con Meta/Facebook.');
    }
    const accessToken = String(tokenData.access_token);
    const appAccessToken = `${cfg.appId}|${cfg.appSecret}`;
    const debugParams = new URLSearchParams({
      input_token: accessToken,
      access_token: appAccessToken
    });
    const debugResp = await fetchImpl(`${base}/debug_token?${debugParams.toString()}`, { method: 'GET' });
    const debugData = await debugResp.json().catch(() => null);
    if (!debugResp.ok || !debugData || !debugData.data || debugData.data.is_valid !== true || String(debugData.data.app_id) !== String(cfg.appId)) {
      throw new Error('El token de Facebook no pertenece a esta aplicación o no es válido.');
    }

    const appSecretProof = hmacSha256Hex(cfg.appSecret, accessToken);
    const meParams = new URLSearchParams({
      fields: 'id,name,email',
      access_token: accessToken,
      appsecret_proof: appSecretProof
    });
    const meResp = await fetchImpl(`${base}/me?${meParams.toString()}`, { method: 'GET' });
    const meData = await meResp.json().catch(() => null);
    if (!meResp.ok || !meData || !meData.id) {
      throw new Error('No se pudo leer la identidad verificada de Facebook.');
    }
    const emailNorm = normalizeEmail(meData.email);
    if (!emailNorm) {
      throw new Error('Facebook no entregó un correo electrónico. Usá correo y contraseña o Google.');
    }
    return {
      provider: 'facebook',
      subjectId: String(meData.id),
      email: emailNorm,
      name: cleanDisplayName(meData.name, emailNorm.split('@')[0]),
      // Meta no provee un flag email_verified estándar en Graph API: no fusionar ni marcar como verificado automáticamente
      emailVerified: false
    };
  }

  function sanitizeSessionUser(sess, st) {
    const org = sess.orgId ? (st.orgs || []).find((o) => o.id === sess.orgId) : null;
    return {
      id: sess.userId,
      userKind: sess.userKind,
      email: sess.email,
      nombre: sess.nombre,
      role: sess.role,
      orgId: sess.orgId || null,
      orgName: org ? org.nombre : null,
      orgPlan: org ? org.plan : (sess.userKind === 'individual' ? 'ciudadano' : null),
      emailVerified: sess.emailVerified !== false,
      authMethod: sess.authMethod,
      providers: listUserProviders(st, sess.userKind, sess.userId),
      expiresAt: sess.expiresAt
    };
  }

  // CSRF estricto: toda mutación autenticada por cookie EXIGE Origin permitido Y X-CSRF-Token válido.
  function enforceCookieCsrf(req, res, sess) {
    if (!sess || !sess.viaCookie) return true;
    if (!isAllowedOrigin(req, configOpts)) {
      res.status(403).json({ ok: false, error: 'Origen inválido para esta operación (protección CSRF).' });
      return false;
    }
    const provided = String((req.headers && req.headers['x-csrf-token']) || '').trim();
    if (!provided || !sess.csrfDigest || !timingSafeHexEqual(sess.csrfDigest, sha256Hex(provided))) {
      res.status(403).json({ ok: false, error: 'Token CSRF ausente o inválido.' });
      return false;
    }
    return true;
  }

  function resolveOAuthLoginOrLink(req, res, pending, profile) {
    const ip = getClientIp(req);
    const outcome = updateState((st, ctx) => {
      ensureCollections(st);

      // 1. Vinculación explícita a cuenta ya autenticada (anti-account-takeover)
      if (pending.intent === 'link') {
        const sess = authenticatePersisted(req);
        if (!sess || sess.userId !== pending.linkUserId || sess.userKind !== pending.linkUserKind) {
          appendAudit(st, { action: 'oauth_link_denied', actor_id: pending.linkUserId || 'anon', actor_role: 'public', status: 'denied', detail: 'Sesión ausente o distinta al vincular ' + profile.provider });
          return { status: 400, ok: false, code: 'LINK_SESSION_MISMATCH', message: 'La sesión expiró o cambió durante la vinculación. Iniciá sesión e intentá de nuevo.' };
        }
        if (sess.userKind === 'owner' || sess.role === 'owner') {
          appendAudit(st, { action: 'oauth_owner_blocked', actor_id: sess.userId, actor_role: sess.role, status: 'denied', detail: 'Vinculación OAuth bloqueada para cuenta OWNER (' + profile.provider + ')' });
          return { status: 403, ok: false, code: 'OWNER_OAUTH_FORBIDDEN', message: 'La cuenta OWNER no admite inicio de sesión ni vinculación mediante proveedores OAuth externos.' };
        }
        if (Date.now() - sess.lastAuthAt > RECENT_AUTH_MAX_MS) {
          ctx.skipSave();
          return { status: 400, ok: false, code: 'REAUTH_REQUIRED', message: 'Por seguridad, volvé a iniciar sesión antes de vincular un proveedor externo.' };
        }
        const existingIdent = st.auth_identities.find(
          (i) => i.provider === profile.provider && i.provider_subject_id === profile.subjectId && !i.revoked_at
        );
        if (existingIdent && (existingIdent.user_kind !== sess.userKind || existingIdent.user_id !== sess.userId)) {
          appendAudit(st, { action: 'oauth_link_conflict', actor_id: sess.userId, actor_role: sess.role, status: 'denied', detail: 'Identidad externa ya vinculada a otra cuenta: ' + profile.provider });
          return { status: 400, ok: false, code: 'PROVIDER_ALREADY_LINKED', message: 'Esa cuenta externa ya está vinculada a otro usuario de NEWAR.' };
        }
        if (!existingIdent) {
          st.auth_identities.push({
            id: 'idn_' + crypto.randomBytes(6).toString('hex'),
            user_kind: sess.userKind,
            user_id: sess.userId,
            provider: profile.provider,
            provider_subject_id: profile.subjectId,
            email_norm: profile.email,
            email_verified: profile.emailVerified,
            linked_at: new Date().toISOString(),
            revoked_at: null,
            last_used_at: new Date().toISOString()
          });
        }
        // Rotar sesión tras vincular método de acceso
        revokeSessionByDigest(st, sess.digest);
        const acc = findAccountById(st, sess.userKind, sess.userId);
        const issued = issuePersistedSession(st, {
          id: sess.userId,
          userKind: sess.userKind,
          email: acc.user.email,
          nombre: acc.user.nombre || 'Propietario NEWAR',
          role: sess.role,
          org_id: sess.orgId,
          emailVerified: sess.emailVerified
        }, { authMethod: sess.authMethod, lastAuthAt: Date.now() });
        appendAudit(st, { action: 'oauth_provider_linked', actor_id: sess.userId, actor_role: sess.role, org_id: sess.orgId, detail: 'Proveedor vinculado: ' + profile.provider });
        return { status: 200, ok: true, code: 'LINKED', message: 'Proveedor vinculado correctamente.', sessionToken: issued.token };
      }

      // 2. Login con identidad externa ya vinculada
      const linked = st.auth_identities.find(
        (i) => i.provider === profile.provider && i.provider_subject_id === profile.subjectId && !i.revoked_at
      );
      if (linked) {
        if (linked.user_kind === 'owner') {
          appendAudit(st, { action: 'oauth_owner_blocked', actor_id: linked.user_id || 'owner', actor_role: 'public', status: 'denied', detail: 'Inicio de sesión OAuth bloqueado para cuenta OWNER (' + profile.provider + ')' });
          return { status: 403, ok: false, code: 'OWNER_OAUTH_FORBIDDEN', message: 'La cuenta OWNER no admite acceso por OAuth. Ingresá con tu correo confirmado, contraseña y MFA TOTP.' };
        }
        const acc = findAccountById(st, linked.user_kind, linked.user_id);
        if (!acc || acc.kind === 'owner') {
          appendAudit(st, { action: 'oauth_owner_blocked', actor_id: linked.user_id || 'owner', actor_role: 'public', status: 'denied', detail: 'Acceso OAuth bloqueado para cuenta OWNER (' + profile.provider + ')' });
          return { status: 403, ok: false, code: 'OWNER_OAUTH_FORBIDDEN', message: 'La cuenta OWNER no admite acceso por OAuth. Ingresá con tu correo confirmado, contraseña y MFA TOTP.' };
        }
        if (acc.user.active === false) {
          ctx.skipSave();
          return { status: 400, ok: false, code: 'ACCOUNT_DISABLED', message: 'La cuenta asociada se encuentra deshabilitada.' };
        }
        if (acc.kind === 'org') {
          const org = st.orgs.find((o) => o.id === acc.user.org_id);
          if (!org || org.active === false) {
            ctx.skipSave();
            return { status: 400, ok: false, code: 'ORG_DISABLED', message: 'La organización asociada se encuentra deshabilitada.' };
          }
        }
        linked.last_used_at = new Date().toISOString();
        acc.user.last_login_at = new Date().toISOString();
        const issued = issuePersistedSession(st, {
          id: acc.id,
          userKind: acc.kind,
          email: acc.user.email,
          nombre: acc.user.nombre || 'Propietario NEWAR',
          role: acc.kind === 'owner' ? 'owner' : (acc.kind === 'org' ? acc.user.role : 'member'),
          org_id: acc.kind === 'org' ? acc.user.org_id : null,
          emailVerified: acc.kind === 'owner' ? true : (acc.kind === 'org' ? acc.user.email_verified !== false : acc.user.email_verified === true)
        }, { authMethod: profile.provider, lastAuthAt: Date.now() });
        appendAudit(st, { action: 'oauth_login', actor_id: acc.id, actor_role: issued.session.role, org_id: issued.session.orgId, detail: 'Inicio de sesión con ' + profile.provider + ' (' + ip + ')' });
        return { status: 200, ok: true, code: 'LOGGED_IN', message: 'Sesión iniciada.', sessionToken: issued.token };
      }

      // 3. Anti-account-takeover: si el email ya existe sin vínculo explícito, NO fusionar automáticamente
      const byEmail = findAccountByEmail(st, profile.email);
      if (byEmail) {
        appendAudit(st, { action: 'oauth_auto_merge_blocked', actor_id: byEmail.id, actor_role: 'public', status: 'denied', detail: 'Bloqueo anti-takeover para ' + profile.provider });
        return {
          status: 400,
          ok: false,
          code: 'OAUTH_LINK_REQUIRED',
          message: 'Ya existe una cuenta registrada con ese correo. Ingresá primero con tu método actual y vinculá ' + (profile.provider === 'google' ? 'Google' : 'Facebook') + ' desde la sección Seguridad.'
        };
      }

      // 4. Alta nueva de usuario individual (plan gratuito ciudadano, nunca OWNER ni rol privilegiado)
      const nowIso = new Date().toISOString();
      const newUser = {
        id: 'ind_' + crypto.randomBytes(6).toString('hex'),
        account_type: 'individual',
        email: profile.email,
        nombre: profile.name,
        role: 'member',
        org_id: null,
        plan: 'ciudadano',
        active: true,
        email_verified: profile.emailVerified === true,
        email_verified_at: profile.emailVerified === true ? nowIso : null,
        passwordSalt: null,
        passwordHash: null,
        passwordKdf: null,
        passwordPepperMode: null,
        password_updated_at: null,
        created_at: nowIso,
        last_login_at: nowIso
      };
      st.individual_users.push(newUser);
      st.personal_workspaces[newUser.id] = { dossiers: [], follows: [], notes: [] };
      st.auth_identities.push({
        id: 'idn_' + crypto.randomBytes(6).toString('hex'),
        user_kind: 'individual',
        user_id: newUser.id,
        provider: profile.provider,
        provider_subject_id: profile.subjectId,
        email_norm: profile.email,
        email_verified: profile.emailVerified === true,
        linked_at: nowIso,
        revoked_at: null,
        last_used_at: nowIso
      });

      if (newUser.email_verified) {
        const issued = issuePersistedSession(st, {
          id: newUser.id,
          userKind: 'individual',
          email: newUser.email,
          nombre: newUser.nombre,
          role: 'member',
          org_id: null,
          emailVerified: true
        }, { authMethod: profile.provider, lastAuthAt: Date.now() });
        appendAudit(st, { action: 'oauth_register_individual', actor_id: newUser.id, actor_role: 'member', detail: 'Alta individual vía ' + profile.provider });
        return { status: 200, ok: true, code: 'REGISTERED', message: 'Cuenta creada e iniciada correctamente.', sessionToken: issued.token };
      }

      // Facebook sin confirmación explícita email_verified: exigir verificación de correo antes de sesión
      issueOneTimeToken(st, 'individual', newUser.id, 'email_verify', EMAIL_VERIFY_TTL_MS);
      appendAudit(st, { action: 'oauth_register_pending_verify', actor_id: newUser.id, actor_role: 'member', detail: 'Alta individual vía ' + profile.provider + ' pendiente de verificación' });
      return {
        status: 200,
        ok: true,
        code: 'VERIFY_EMAIL_REQUIRED',
        message: 'Cuenta creada. Verificá tu correo electrónico antes de ingresar.'
      };
    });

    if (outcome.sessionToken) setSessionCookie(req, res, outcome.sessionToken);
    return { status: outcome.status, ok: outcome.ok, code: outcome.code, message: outcome.message };
  }

  function attachRoutes(app, jsonParser) {
    // 1. Estado público de proveedores (solo booleanos no sensibles)
    app.get('/api/auth/providers', (_req, res) => {
      const cfg = getOAuthConfig();
      res.json({
        ok: true,
        email_password: true,
        google: { configured: cfg.google.configured },
        facebook: { configured: cfg.facebook.configured },
        mail_mode: cfg.mailMode,
        app_origin: getExpectedOrigin(configOpts)
      });
    });

    // 2. Registro público individual (nunca permite elegir OWNER ni roles privilegiados)
    app.post('/api/auth/register', jsonParser, (req, res) => {
      const ip = getClientIp(req);
      const rlIp = checkLimit('reg_ip', ip, 10, 15 * 60 * 1000);
      if (rlIp.blocked) {
        res.setHeader('Retry-After', String(rlIp.retryAfterSec));
        return res.status(429).json({ ok: false, error: `Demasiados intentos. Esperá ${rlIp.retryAfterSec} s.` });
      }
      hitLimit(rlIp);

      const body = req.body || {};
      const email = normalizeEmail(body.email);
      const nombre = cleanDisplayName(body.nombre || body.name, email ? email.split('@')[0] : '');
      const password = String(body.password || '');

      if (!email) {
        return res.status(400).json({ ok: false, error: 'Ingresá un correo electrónico válido.' });
      }
      const pwdCheck = validatePasswordStrength(password, email);
      if (!pwdCheck.ok) {
        return res.status(400).json({ ok: false, error: pwdCheck.error });
      }

      const hashed = hashPassword(password);
      updateState((st) => {
        ensureCollections(st);
        const existing = findAccountByEmail(st, email);
        // Respuesta uniforme anti-enumeración si el correo ya existe (sin sobrescribir ni revelar)
        if (existing) {
          runDummyPasswordCheck(password);
          appendAudit(st, { action: 'register_duplicate_suppressed', actor_id: existing.id, actor_role: 'public', status: 'denied', detail: 'Intento de registro con correo ya existente' });
          return;
        }
        const nowIso = new Date().toISOString();
        // Campos role/global_role/org_id/plan del body se IGNORAN por diseño
        const user = {
          id: 'ind_' + crypto.randomBytes(6).toString('hex'),
          account_type: 'individual',
          email,
          nombre,
          role: 'member',
          org_id: null,
          plan: 'ciudadano',
          active: true,
          email_verified: false,
          email_verified_at: null,
          passwordSalt: hashed.salt,
          passwordHash: hashed.hash,
          passwordKdf: hashed.kdf,
          passwordPepperMode: hashed.pepperMode,
          password_updated_at: nowIso,
          created_at: nowIso,
          last_login_at: null
        };
        st.individual_users.push(user);
        st.personal_workspaces[user.id] = { dossiers: [], follows: [], notes: [] };
        issueOneTimeToken(st, 'individual', user.id, 'email_verify', EMAIL_VERIFY_TTL_MS);
        appendAudit(st, { action: 'register_individual', actor_id: user.id, actor_role: 'member', detail: 'Registro público individual pendiente de verificación' });
      });

      return res.status(202).json({
        ok: true,
        mail_mode: getOAuthConfig().mailMode,
        message: 'Si el correo no estaba registrado, enviaremos un enlace de verificación. Revisá tu bandeja o intentá ingresar.'
      });
    });

    // 3. Verificación de correo (token de un solo uso, consumo atómico en updateState)
    app.post('/api/auth/verify-email', jsonParser, (req, res) => {
      const ip = getClientIp(req);
      const rl = checkLimit('verify_ip', ip, 15, 15 * 60 * 1000);
      if (rl.blocked) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({ ok: false, error: `Demasiados intentos. Esperá ${rl.retryAfterSec} s.` });
      }
      hitLimit(rl);

      const token = String((req.body && req.body.token) || '');
      const outcome = updateState((st, ctx) => {
        ensureCollections(st);
        const consumed = consumeOneTimeToken(st, token, 'email_verify');
        if (!consumed) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'El enlace de verificación es inválido o expiró.' } };
        }
        const acc = findAccountById(st, consumed.user_kind, consumed.user_id);
        if (!acc || acc.kind === 'owner') {
          return { status: 400, body: { ok: false, error: 'El enlace de verificación es inválido o expiró.' } };
        }
        acc.user.email_verified = true;
        acc.user.email_verified_at = new Date().toISOString();
        appendAudit(st, { action: 'email_verified', actor_id: acc.id, actor_role: acc.kind === 'org' ? acc.user.role : 'member', org_id: acc.user.org_id || null, detail: 'Correo verificado mediante token único' });
        return { status: 200, body: { ok: true, message: 'Correo verificado correctamente. Ya podés iniciar sesión.' } };
      });
      return res.status(outcome.status).json(outcome.body);
    });

    // 4. Reenvío de verificación (respuesta uniforme anti-enumeración)
    app.post('/api/auth/resend-verification', jsonParser, (req, res) => {
      const ip = getClientIp(req);
      const email = normalizeEmail(req.body && req.body.email);
      const rlIp = checkLimit('resend_ip', ip, 8, 15 * 60 * 1000);
      const rlEm = checkLimit('resend_acct', email || 'empty', 3, 15 * 60 * 1000);
      if (rlIp.blocked || rlEm.blocked) {
        const retry = Math.max(rlIp.retryAfterSec || 0, rlEm.retryAfterSec || 0, 1);
        res.setHeader('Retry-After', String(retry));
        return res.status(429).json({ ok: false, error: `Demasiados intentos. Esperá ${retry} s.` });
      }
      hitLimit(rlIp);
      hitLimit(rlEm);

      if (email) {
        updateState((st, ctx) => {
          ensureCollections(st);
          const acc = findAccountByEmail(st, email);
          if (acc && acc.kind !== 'owner' && acc.user.active !== false && acc.user.email_verified !== true) {
            issueOneTimeToken(st, acc.kind, acc.id, 'email_verify', EMAIL_VERIFY_TTL_MS);
            appendAudit(st, { action: 'verification_resent', actor_id: acc.id, actor_role: 'public', detail: 'Token de verificación regenerado' });
          } else {
            ctx.skipSave();
          }
        });
      }
      return res.status(202).json({
        ok: true,
        mail_mode: getOAuthConfig().mailMode,
        message: 'Si la cuenta existe y está pendiente de verificación, se emitió un nuevo enlace temporal.'
      });
    });

    // 5. Solicitud de recuperación de contraseña (respuesta uniforme anti-enumeración)
    app.post('/api/auth/forgot-password', jsonParser, (req, res) => {
      const ip = getClientIp(req);
      const email = normalizeEmail(req.body && req.body.email);
      const rlIp = checkLimit('forgot_ip', ip, 8, 15 * 60 * 1000);
      const rlEm = checkLimit('forgot_acct', email || 'empty', 3, 15 * 60 * 1000);
      if (rlIp.blocked || rlEm.blocked) {
        const retry = Math.max(rlIp.retryAfterSec || 0, rlEm.retryAfterSec || 0, 1);
        res.setHeader('Retry-After', String(retry));
        return res.status(429).json({ ok: false, error: `Demasiados intentos. Esperá ${retry} s.` });
      }
      hitLimit(rlIp);
      hitLimit(rlEm);

      if (email) {
        updateState((st, ctx) => {
          ensureCollections(st);
          const acc = findAccountByEmail(st, email);
          // OWNER nunca se recupera por formulario público web
          if (acc && acc.kind !== 'owner' && acc.user.active !== false) {
            issueOneTimeToken(st, acc.kind, acc.id, 'password_reset', PASSWORD_RESET_TTL_MS);
            appendAudit(st, { action: 'password_reset_requested', actor_id: acc.id, actor_role: 'public', detail: 'Token de recuperación emitido (TTL 30 min)' });
          } else {
            ctx.skipSave();
          }
        });
      }
      return res.status(202).json({
        ok: true,
        mail_mode: getOAuthConfig().mailMode,
        message: 'Si el correo corresponde a una cuenta activa, se emitió un enlace de recuperación válido por 30 minutos.'
      });
    });

    // 6. Confirmación de recuperación (token único atómico + revoca todas las sesiones)
    app.post('/api/auth/reset-password', jsonParser, (req, res) => {
      const ip = getClientIp(req);
      const rl = checkLimit('reset_ip', ip, 10, 15 * 60 * 1000);
      if (rl.blocked) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({ ok: false, error: `Demasiados intentos. Esperá ${rl.retryAfterSec} s.` });
      }
      hitLimit(rl);

      const body = req.body || {};
      const token = String(body.token || '');
      const newPassword = String(body.password || '');
      const trimmedToken = token.trim();
      if (!trimmedToken || trimmedToken.length < 32) {
        return res.status(400).json({ ok: false, error: 'El enlace de recuperación es inválido o expiró.' });
      }
      const expectedHash = sha256Hex(`password_reset:${trimmedToken}`);
      const outcome = updateState((st, ctx) => {
        ensureCollections(st);
        const now = Date.now();
        const preview = st.auth_tokens.find((t) => t.purpose === 'password_reset' && !t.consumed_at && t.expires_at > now && timingSafeHexEqual(t.token_hash, expectedHash));
        if (!preview) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'El enlace de recuperación es inválido o expiró.' } };
        }
        const previewAcc = findAccountById(st, preview.user_kind, preview.user_id);
        if (!previewAcc || previewAcc.kind === 'owner' || previewAcc.user.active === false) {
          consumeOneTimeToken(st, trimmedToken, 'password_reset');
          return { status: 400, body: { ok: false, error: 'El enlace de recuperación es inválido o expiró.' } };
        }
        const pwdCheck = validatePasswordStrength(newPassword, normalizeEmail(previewAcc.user.email));
        if (!pwdCheck.ok) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: pwdCheck.error } };
        }
        const consumed = consumeOneTimeToken(st, trimmedToken, 'password_reset');
        if (!consumed) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: 'El enlace de recuperación es inválido o expiró.' } };
        }
        const acc = findAccountById(st, consumed.user_kind, consumed.user_id);
        if (!acc || acc.kind === 'owner' || acc.user.active === false) {
          return { status: 400, body: { ok: false, error: 'El enlace de recuperación es inválido o expiró.' } };
        }

        const hashed = hashPassword(newPassword);
        acc.user.passwordSalt = hashed.salt;
        acc.user.passwordHash = hashed.hash;
        acc.user.passwordKdf = hashed.kdf;
        acc.user.passwordPepperMode = hashed.pepperMode;
        acc.user.password_updated_at = new Date().toISOString();
        acc.user.email_verified = true; // Haber recibido y consumido el enlace prueba control del correo
        acc.user.email_verified_at = acc.user.email_verified_at || new Date().toISOString();
        const revoked = revokeAllUserSessions(st, acc.kind, acc.id, null);
        appendAudit(st, { action: 'password_reset_completed', actor_id: acc.id, actor_role: acc.kind === 'org' ? acc.user.role : 'member', org_id: acc.user.org_id || null, detail: `Contraseña actualizada; ${revoked} sesiones revocadas` });
        return { status: 200, clearCookie: true, body: { ok: true, message: 'Contraseña actualizada correctamente. Iniciá sesión con tu nueva clave.' } };
      });
      if (outcome.clearCookie) clearSessionCookie(req, res);
      return res.status(outcome.status).json(outcome.body);
    });

    // 7. Google & Facebook OAuth — URL de autorización (popup directo al proveedor)
    app.get('/api/auth/oauth/:provider/url', (req, res) => {
      const provider = String(req.params.provider || '').toLowerCase();
      if (provider !== 'google' && provider !== 'facebook') {
        return res.status(404).json({ ok: false, error: 'Proveedor OAuth no soportado.' });
      }
      const ip = getClientIp(req);
      const rl = checkLimit('oauth_url_ip', ip, 25, 10 * 60 * 1000);
      if (rl.blocked) {
        res.setHeader('Retry-After', String(rl.retryAfterSec));
        return res.status(429).json({ ok: false, error: `Demasiadas solicitudes. Esperá ${rl.retryAfterSec} s.` });
      }
      hitLimit(rl);

      const cfg = getOAuthConfig();
      const intent = req.query.intent === 'link' ? 'link' : 'login';
      let linkSession = null;
      if (intent === 'link') {
        linkSession = authenticatePersisted(req);
        if (!linkSession) {
          return res.status(401).json({ ok: false, error: 'Iniciá sesión antes de vincular un proveedor externo.' });
        }
        if (linkSession.userKind === 'owner' || linkSession.role === 'owner') {
          updateState((st) => {
            appendAudit(st, { action: 'oauth_owner_blocked', actor_id: linkSession.userId, actor_role: linkSession.role, status: 'denied', detail: 'Intento de iniciar vinculación OAuth para OWNER (' + provider + ')' });
          });
          return res.status(403).json({ ok: false, code: 'OWNER_OAUTH_FORBIDDEN', error: 'La cuenta OWNER no admite vinculación ni acceso mediante Google o Facebook.' });
        }
        if (Date.now() - linkSession.lastAuthAt > RECENT_AUTH_MAX_MS) {
          return res.status(403).json({ ok: false, code: 'REAUTH_REQUIRED', error: 'Volvé a iniciar sesión para confirmar tu identidad antes de vincular un proveedor.' });
        }
      }

      const appUrl = getAppUrl(configOpts);
      const redirectUri = `${appUrl}/auth/callback/${provider}`;
      if (provider === 'google') {
        if (!cfg.google.configured) {
          return res.status(503).json({ ok: false, code: 'PROVIDER_NOT_CONFIGURED', error: 'Google OAuth no está configurado aún en las variables de entorno del servidor (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).' });
        }
        const { state, browserNonce, oidcNonce, codeChallenge } = createPendingOAuth('google', intent, linkSession);
        setOAuthNonceCookie(req, res, 'google', browserNonce);
        const params = new URLSearchParams({
          client_id: cfg.google.clientId,
          redirect_uri: redirectUri,
          response_type: 'code',
          scope: 'openid email profile',
          state,
          nonce: oidcNonce,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          prompt: 'select_account'
        });
        return res.json({ ok: true, url: `${GOOGLE_AUTH_URL}?${params.toString()}`, redirect_uri: redirectUri });
      }

      if (!cfg.facebook.configured) {
        return res.status(503).json({ ok: false, code: 'PROVIDER_NOT_CONFIGURED', error: 'Facebook Login no está configurado aún en las variables de entorno del servidor (FACEBOOK_APP_ID / FACEBOOK_APP_SECRET).' });
      }
      const { state, browserNonce } = createPendingOAuth('facebook', intent, linkSession);
      setOAuthNonceCookie(req, res, 'facebook', browserNonce);
      const params = new URLSearchParams({
        client_id: cfg.facebook.appId,
        redirect_uri: redirectUri,
        response_type: 'code',
        scope: 'public_profile,email',
        state
      });
      return res.json({ ok: true, url: `https://www.facebook.com/${cfg.facebook.graphVersion}/dialog/oauth?${params.toString()}`, redirect_uri: redirectUri });
    });

    // 8. Callbacks oficiales (con y sin barra final; nunca devuelven 502/503/504)
    const handleCallback = (provider) => async (req, res) => {
      const cookies = parseCookies(req);
      const cookieNonce = cookies[OAUTH_STATE_COOKIE_NAME];
      clearOAuthNonceCookie(req, res, provider);

      if (req.query.error) {
        return res.status(400).type('html').send(
          renderOAuthCallbackHtml(false, 'PROVIDER_DENIED', 'Autorización cancelada o rechazada por el proveedor.')
        );
      }
      const incomingState = String(req.query.state || '');
      const incomingCode = String(req.query.code || '');
      const pending = consumePendingOAuth(provider, incomingState, cookieNonce);
      if (!pending || !incomingCode) {
        return res.status(400).type('html').send(
          renderOAuthCallbackHtml(false, 'STATE_INVALID', 'La solicitud expiró o falló la validación CSRF del navegador. Volvé a intentarlo.')
        );
      }

      const cfg = getOAuthConfig();
      const redirectUri = `${getAppUrl(configOpts)}/auth/callback/${provider}`;
      try {
        let profile;
        if (provider === 'google') {
          if (!cfg.google.configured) throw new Error('Google OAuth no está configurado.');
          const idToken = await exchangeGoogleCode(incomingCode, pending.codeVerifier, redirectUri, cfg.google);
          profile = await verifyGoogleIdToken(idToken, cfg.google.clientId, pending.oidcNonce);
        } else {
          if (!cfg.facebook.configured) throw new Error('Facebook Login no está configurado.');
          profile = await exchangeAndVerifyFacebookCode(incomingCode, redirectUri, cfg.facebook);
        }
        const outcome = resolveOAuthLoginOrLink(req, res, pending, profile);
        return res.status(outcome.status).type('html').send(
          renderOAuthCallbackHtml(outcome.ok, outcome.code, outcome.message)
        );
      } catch (err) {
        updateState((st) => {
          ensureCollections(st);
          appendAudit(st, { action: 'oauth_callback_failed', actor_id: 'anon', actor_role: 'public', status: 'denied', detail: `Fallo en callback ${provider}` });
        });
        return res.status(400).type('html').send(
          renderOAuthCallbackHtml(false, 'OAUTH_EXCHANGE_FAILED', err && err.message ? err.message : 'Error al verificar la identidad externa.')
        );
      }
    };

    app.get('/auth/callback/google', handleCallback('google'));
    app.get('/auth/callback/google/', handleCallback('google'));
    app.get('/auth/callback/facebook', handleCallback('facebook'));
    app.get('/auth/callback/facebook/', handleCallback('facebook'));

    // 9. Vincular / establecer contraseña en cuenta autenticada (anti-takeover + re-auth)
    app.post('/api/auth/identity/password', jsonParser, (req, res) => {
      const sess = authenticatePersisted(req);
      if (!sess) return res.status(401).json({ ok: false, error: 'Autenticación requerida.' });
      if (!enforceCookieCsrf(req, res, sess)) return;
      if (sess.userKind === 'owner') {
        return res.status(403).json({ ok: false, error: 'La credencial OWNER se gestiona únicamente desde el entorno del propietario.' });
      }
      if (Date.now() - sess.lastAuthAt > RECENT_AUTH_MAX_MS) {
        return res.status(403).json({ ok: false, code: 'REAUTH_REQUIRED', error: 'Volvé a iniciar sesión antes de modificar tu contraseña.' });
      }

      const body = req.body || {};
      const newPassword = String(body.new_password || body.password || '');
      const currentPassword = String(body.current_password || '');
      const outcome = updateState((st, ctx) => {
        ensureCollections(st);
        const acc = findAccountById(st, sess.userKind, sess.userId);
        if (!acc) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'Cuenta no encontrada.' } };
        }
        if (acc.user.passwordHash) {
          if (!verifyPassword(currentPassword, acc.user.passwordSalt, acc.user.passwordHash, acc.user.passwordKdf, acc.user.passwordPepperMode)) {
            ctx.skipSave();
            return { status: 401, body: { ok: false, error: 'La contraseña actual no es correcta.' } };
          }
        }
        const pwdCheck = validatePasswordStrength(newPassword, normalizeEmail(acc.user.email));
        if (!pwdCheck.ok) {
          ctx.skipSave();
          return { status: 400, body: { ok: false, error: pwdCheck.error } };
        }

        const hashed = hashPassword(newPassword);
        acc.user.passwordSalt = hashed.salt;
        acc.user.passwordHash = hashed.hash;
        acc.user.passwordKdf = hashed.kdf;
        acc.user.passwordPepperMode = hashed.pepperMode;
        acc.user.password_updated_at = new Date().toISOString();

        // Rotar sesión actual y revocar el resto
        revokeAllUserSessions(st, sess.userKind, sess.userId, null);
        const issued = issuePersistedSession(st, {
          id: acc.id,
          userKind: acc.kind,
          email: acc.user.email,
          nombre: acc.user.nombre,
          role: sess.role,
          org_id: sess.orgId,
          emailVerified: sess.emailVerified
        }, { authMethod: 'email_password', lastAuthAt: Date.now() });
        appendAudit(st, { action: 'password_updated', actor_id: acc.id, actor_role: sess.role, org_id: sess.orgId, detail: 'Contraseña local establecida o rotada' });
        return {
          status: 200,
          token: issued.token,
          body: { ok: true, token: issued.token, csrfToken: issued.csrfToken, message: 'Contraseña guardada y sesión rotada.' }
        };
      });
      if (outcome.token) setSessionCookie(req, res, outcome.token);
      return res.status(outcome.status).json(outcome.body);
    });

    // 10. Desvincular proveedor externo (nunca permite quedar con 0 métodos)
    app.delete('/api/auth/identity/:provider', (req, res) => {
      const provider = String(req.params.provider || '').toLowerCase();
      if (provider !== 'google' && provider !== 'facebook') {
        return res.status(400).json({ ok: false, error: 'Proveedor inválido.' });
      }
      const sess = authenticatePersisted(req);
      if (!sess) return res.status(401).json({ ok: false, error: 'Autenticación requerida.' });
      if (!enforceCookieCsrf(req, res, sess)) return;
      if (Date.now() - sess.lastAuthAt > RECENT_AUTH_MAX_MS) {
        return res.status(403).json({ ok: false, code: 'REAUTH_REQUIRED', error: 'Volvé a iniciar sesión antes de desvincular un proveedor.' });
      }

      const outcome = updateState((st, ctx) => {
        ensureCollections(st);
        const providers = listUserProviders(st, sess.userKind, sess.userId);
        const hasTarget = providers.some((p) => p.provider === provider);
        if (!hasTarget) {
          ctx.skipSave();
          return { status: 404, body: { ok: false, error: 'Ese proveedor no está vinculado a tu cuenta.' } };
        }
        if (providers.length <= 1) {
          ctx.skipSave();
          return { status: 409, body: { ok: false, error: 'No podés desvincular tu único método de ingreso. Primero vinculá otro o definí una contraseña.' } };
        }
        for (const ident of st.auth_identities) {
          if (ident.user_kind === sess.userKind && ident.user_id === sess.userId && ident.provider === provider && !ident.revoked_at) {
            ident.revoked_at = new Date().toISOString();
          }
        }
        appendAudit(st, { action: 'oauth_provider_unlinked', actor_id: sess.userId, actor_role: sess.role, org_id: sess.orgId, detail: 'Proveedor desvinculado: ' + provider });
        return {
          status: 200,
          body: { ok: true, providers: listUserProviders(st, sess.userKind, sess.userId), message: 'Proveedor desvinculado.' }
        };
      });
      return res.status(outcome.status).json(outcome.body);
    });

    // 11. Recuperación / rotación segura del token CSRF para sesiones autenticadas (p. ej. tras recargar)
    app.get('/api/auth/csrf', (req, res) => {
      if (req.headers && req.headers.origin && !isAllowedOrigin(req, configOpts)) {
        return res.status(403).json({ ok: false, error: 'Origen inválido.' });
      }
      const sess = authenticatePersisted(req);
      if (!sess) return res.status(401).json({ ok: false, error: 'Autenticación requerida o sesión expirada.' });
      res.setHeader('Cache-Control', 'no-store');
      const csrfToken = crypto.randomBytes(32).toString('hex');
      const updated = updateState((st, ctx) => {
        ensureCollections(st);
        const rec = st.auth_sessions.find((s) => s.digest === sess.digest && !s.revoked_at && s.expires_at > Date.now());
        if (!rec) {
          ctx.skipSave();
          return false;
        }
        rec.csrf_digest = sha256Hex(csrfToken);
        return true;
      });
      if (!updated) {
        return res.status(401).json({ ok: false, error: 'Sesión expirada o revocada.' });
      }
      return res.json({ ok: true, csrfToken });
    });

    // 12. Mi perfil / métodos vinculados (cuenta autenticada individual, org u owner)
    app.get('/api/auth/me', (req, res) => {
      const sess = authenticatePersisted(req);
      if (!sess) return res.status(401).json({ ok: false, error: 'Autenticación requerida o sesión expirada.' });
      const st = ensureCollections(loadState());
      return res.json({ ok: true, user: sanitizeSessionUser(sess, st) });
    });
  }

  return {
    SESSION_COOKIE_NAME,
    OAUTH_STATE_COOKIE_NAME,
    attachRoutes,
    ensureCollections,
    normalizeEmail,
    cleanDisplayName,
    validatePasswordStrength,
    hashPassword,
    verifyPassword,
    runDummyPasswordCheck,
    findAccountByEmail,
    findAccountById,
    listUserProviders,
    issuePersistedSession,
    revokeSessionByDigest,
    revokeAllUserSessions,
    authenticatePersisted,
    setSessionCookie,
    clearSessionCookie,
    extractTokenFromReq,
    enforceCookieCsrf,
    sanitizeSessionUser,
    isAllowedOrigin,
    getOAuthConfig,
    issueOneTimeToken,
    consumeOneTimeToken,
    checkLimit,
    hitLimit,
    hitLimitInState,
    clearLimit,
    clearLimitInState,
    getClientIp,
    sha256Hex
  };
}

module.exports = { createAuthService };
