/* ===== NEWAR · Seguridad Privilegiada OWNER: Bootstrap, MFA TOTP (RFC 6238), Códigos de Recuperación y Alertas =====
   100% Node.js nativo ($0 ARS, cero dependencias externas pagas).
   Nunca almacena secretos TOTP en texto plano, nunca hardcodea claves ni expone tokens/hashes. */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const OWNER_SESSION_TTL_MS = 2 * 60 * 60 * 1000;     // 2 h (sesión privilegiada más corta)
const OWNER_REAUTH_MAX_MS = 10 * 60 * 1000;          // 10 min para operaciones sensibles
const TOTP_PENDING_TTL_MS = 15 * 60 * 1000;          // 15 min de validez para secreto TOTP pendiente
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_WINDOW = 1;                               // ±1 ventana (30 s de deriva de reloj)
const RECOVERY_CODES_COUNT = 10;
const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const MAX_SECURITY_ALERTS = 200;
const MAX_PAYMENT_EVENTS = 200;

function sha256Hex(val) {
  return crypto.createHash('sha256').update(String(val || ''), 'utf8').digest('hex');
}

function timingSafeHexEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || !a || !b) return false;
  const da = Buffer.from(sha256Hex(a), 'utf8');
  const db = Buffer.from(sha256Hex(b), 'utf8');
  return da.length === db.length && crypto.timingSafeEqual(da, db);
}

/* ---------- Base32 (RFC 4648 sin padding) ---------- */
function base32Encode(buf) {
  const bytes = Buffer.from(buf);
  let bits = 0;
  let value = 0;
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return out;
}

function base32Decode(str) {
  const cleaned = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/* ---------- TOTP (RFC 6238 / HMAC-SHA1) ---------- */
function generateTotpSecret() {
  return base32Encode(crypto.randomBytes(20)); // 160 bits de entropía
}

function computeTotp(base32Secret, stepCounter) {
  const key = base32Decode(base32Secret);
  if (!key.length) return '';
  const counter = BigInt(stepCounter);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(counter, 0);
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode = ((hmac[offset] & 0x7f) << 24)
    | ((hmac[offset + 1] & 0xff) << 16)
    | ((hmac[offset + 2] & 0xff) << 8)
    | (hmac[offset + 3] & 0xff);
  const mod = 10 ** TOTP_DIGITS;
  return String(binCode % mod).padStart(TOTP_DIGITS, '0');
}

function verifyTotp(base32Secret, candidateCode, lastAcceptedStep, nowMs) {
  const code = String(candidateCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(code)) return { ok: false, reason: 'invalid_format' };
  const currentStep = Math.floor((nowMs || Date.now()) / 1000 / TOTP_STEP_SECONDS);
  for (let delta = -TOTP_WINDOW; delta <= TOTP_WINDOW; delta++) {
    const step = currentStep + delta;
    if (step < 0) continue;
    const expected = computeTotp(base32Secret, step);
    if (timingSafeHexEqual(code, expected)) {
      if (typeof lastAcceptedStep === 'number' && step <= lastAcceptedStep) {
        return { ok: false, reason: 'replay' };
      }
      return { ok: true, step };
    }
  }
  return { ok: false, reason: 'mismatch' };
}

function buildOtpAuthUri(email, base32Secret) {
  const issuer = 'NEWAR';
  const label = encodeURIComponent(`${issuer}:${String(email || 'owner').trim()}`);
  const params = new URLSearchParams({
    secret: String(base32Secret || ''),
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS)
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/* ---------- Cifrado en reposo AES-256-GCM para secreto TOTP ---------- */
function resolveMfaKey(storeDir, overrideKey) {
  const rawEnv = typeof overrideKey === 'string' && overrideKey.trim()
    ? overrideKey.trim()
    : (process.env.NEWAR_OWNER_MFA_KEY || '').trim();
  if (rawEnv) {
    if (/^[0-9a-f]{64}$/i.test(rawEnv)) return Buffer.from(rawEnv, 'hex');
    return crypto.createHash('sha256').update(rawEnv, 'utf8').digest();
  }
  const keyFile = path.join(path.resolve(storeDir), '.owner_mfa_key');
  if (fs.existsSync(keyFile)) {
    const hex = fs.readFileSync(keyFile, 'utf8').trim();
    if (/^[0-9a-f]{64}$/i.test(hex)) return Buffer.from(hex, 'hex');
  }
  const fresh = crypto.randomBytes(32);
  fs.writeFileSync(keyFile, fresh.toString('hex'), { mode: 0o600 });
  try { fs.chmodSync(keyFile, 0o600); } catch (_) {}
  return fresh;
}

function encryptMfaSecret(plainSecret, storeDir, overrideKey) {
  const key = resolveMfaKey(storeDir, overrideKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const enc = Buffer.concat([cipher.update(String(plainSecret), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  key.fill(0);
  return {
    alg: 'aes-256-gcm',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    ct: enc.toString('base64')
  };
}

function decryptMfaSecret(encObj, storeDir, overrideKey) {
  if (!encObj || encObj.alg !== 'aes-256-gcm' || !encObj.iv || !encObj.tag || !encObj.ct) {
    return null;
  }
  try {
    const key = resolveMfaKey(storeDir, overrideKey);
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(encObj.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(encObj.tag, 'base64'));
    const dec = Buffer.concat([decipher.update(Buffer.from(encObj.ct, 'base64')), decipher.final()]);
    key.fill(0);
    return dec.toString('utf8');
  } catch (_) {
    return null;
  }
}

/* ---------- Códigos de recuperación de un solo uso (hash scrypt) ---------- */
function normalizeRecoveryCode(raw) {
  return String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function formatRecoveryCode(clean) {
  return clean.slice(0, 4) + '-' + clean.slice(4, 8) + '-' + clean.slice(8, 12);
}

function hashRecoveryCode(rawCode) {
  const norm = normalizeRecoveryCode(rawCode);
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(norm, Buffer.from(salt, 'hex'), 32, { N: 16384, r: 8, p: 1 }).toString('hex');
  return { salt, hash, used_at: null };
}

function generateRecoveryCodes(count) {
  const n = Math.max(4, Math.min(20, count || RECOVERY_CODES_COUNT));
  const plainCodes = [];
  const hashedCodes = [];
  for (let i = 0; i < n; i++) {
    const bytes = crypto.randomBytes(12);
    let raw = '';
    for (let j = 0; j < 12; j++) {
      raw += RECOVERY_CODE_ALPHABET[bytes[j] % RECOVERY_CODE_ALPHABET.length];
    }
    const formatted = formatRecoveryCode(raw);
    plainCodes.push(formatted);
    hashedCodes.push(hashRecoveryCode(formatted));
  }
  return { plainCodes, hashedCodes };
}

function verifyAndConsumeRecoveryCode(hashedList, candidateRaw) {
  const norm = normalizeRecoveryCode(candidateRaw);
  if (norm.length < 10 || !Array.isArray(hashedList)) return false;
  for (const item of hashedList) {
    if (!item || item.used_at || !item.salt || !item.hash) continue;
    try {
      const derived = crypto.scryptSync(norm, Buffer.from(String(item.salt), 'hex'), 32, { N: 16384, r: 8, p: 1 });
      const expected = Buffer.from(String(item.hash), 'hex');
      if (derived.length === expected.length && crypto.timingSafeEqual(derived, expected)) {
        item.used_at = new Date().toISOString();
        return true;
      }
    } catch (_) {}
  }
  return false;
}

function countRemainingRecoveryCodes(ownerMfa) {
  if (!ownerMfa || !Array.isArray(ownerMfa.recovery_codes)) return 0;
  return ownerMfa.recovery_codes.filter((c) => c && !c.used_at).length;
}

/* ---------- Bootstrap de un solo uso ---------- */
function getConfiguredBootstrapToken(overrideToken) {
  if (typeof overrideToken === 'string' && overrideToken.trim()) {
    return overrideToken.trim();
  }
  const envVal = process.env.NEWAR_OWNER_BOOTSTRAP_TOKEN;
  return (typeof envVal === 'string' && envVal.trim()) ? envVal.trim() : '';
}

function defaultOwnerBootstrap() {
  return {
    consumed_at: null,
    token_digest: null,
    method: null,
    consumed_recovery_digests: []
  };
}

function defaultOwnerMfa() {
  return {
    enabled: false,
    secret_enc: null,
    pending_secret_enc: null,
    pending_created_at: null,
    last_totp_step: null,
    recovery_codes: [],
    enrolled_at: null,
    rotated_at: null
  };
}

function isBootstrapConsumed(st) {
  return !!(st && st.owner_bootstrap && st.owner_bootstrap.consumed_at);
}

function verifyBootstrapToken(candidate, overrideToken) {
  const configured = getConfiguredBootstrapToken(overrideToken);
  if (!configured || configured.length < 24) {
    return { ok: false, code: 'BOOTSTRAP_NOT_CONFIGURED', error: 'El bootstrap inicial requiere NEWAR_OWNER_BOOTSTRAP_TOKEN (mínimo 24 caracteres) al ejecutar scripts/bootstrap_owner.js.' };
  }
  const supplied = String(candidate || '').trim();
  if (!supplied) {
    return { ok: false, code: 'BOOTSTRAP_TOKEN_REQUIRED', error: 'Se requiere el secreto temporal de bootstrap del servidor.' };
  }
  if (!timingSafeHexEqual(supplied, configured)) {
    return { ok: false, code: 'BOOTSTRAP_TOKEN_INVALID', error: 'Secreto temporal de bootstrap inválido.' };
  }
  return { ok: true, tokenDigest: sha256Hex(configured) };
}

function markBootstrapConsumed(st, tokenDigest, method) {
  const prev = (st && st.owner_bootstrap && Array.isArray(st.owner_bootstrap.consumed_recovery_digests))
    ? st.owner_bootstrap.consumed_recovery_digests
    : [];
  st.owner_bootstrap = {
    consumed_at: new Date().toISOString(),
    token_digest: tokenDigest || null,
    method: method || 'cli_bootstrap',
    consumed_recovery_digests: prev
  };
}

/* ---------- Alertas de seguridad persistentes ---------- */
function sanitizeMeta(meta) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return {};
  const blocked = /pass|secret|token|hash|salt|totp|recovery|key|cookie|auth/i;
  const out = {};
  for (const [k, v] of Object.entries(meta)) {
    if (blocked.test(k)) continue;
    if (typeof v === 'string') out[k] = v.slice(0, 160);
    else if (typeof v === 'number' || typeof v === 'boolean' || v === null) out[k] = v;
  }
  return out;
}

function appendSecurityAlert(st, entry) {
  if (!Array.isArray(st.security_alerts)) st.security_alerts = [];
  const e = entry || {};
  const allowedSeverity = new Set(['info', 'warning', 'high', 'critical']);
  const sev = allowedSeverity.has(e.severity) ? e.severity : 'info';
  const rec = {
    id: 'alr_' + crypto.randomBytes(6).toString('hex'),
    at: new Date().toISOString(),
    severity: sev,
    category: String(e.category || 'security').slice(0, 60),
    actor_id: String(e.actor_id || 'sistema').slice(0, 80),
    message: String(e.message || 'Evento de seguridad registrado.').slice(0, 280),
    acknowledged: false,
    meta: sanitizeMeta(e.meta)
  };
  st.security_alerts.unshift(rec);
  if (st.security_alerts.length > MAX_SECURITY_ALERTS) {
    st.security_alerts = st.security_alerts.slice(0, MAX_SECURITY_ALERTS);
  }
  return rec;
}

/* ---------- Eventos de pago / suscripción (honesto $0 ARS) ---------- */
function appendPaymentEvent(st, entry) {
  if (!Array.isArray(st.payment_events)) st.payment_events = [];
  const e = entry || {};
  const rec = {
    id: 'pay_' + crypto.randomBytes(5).toString('hex'),
    at: new Date().toISOString(),
    org_id: e.org_id || null,
    org_name: String(e.org_name || '').slice(0, 100),
    type: String(e.type || 'manual_adjustment').slice(0, 40),
    status: String(e.status || 'sin_cobro_0_ars').slice(0, 40),
    amount_ars: 0,
    provider: 'manual_sin_pasarela',
    actor: String(e.actor || 'owner').slice(0, 120),
    detail: String(e.detail || '').slice(0, 260)
  };
  st.payment_events.unshift(rec);
  if (st.payment_events.length > MAX_PAYMENT_EVENTS) {
    st.payment_events = st.payment_events.slice(0, MAX_PAYMENT_EVENTS);
  }
  return rec;
}

/* ---------- Parámetros comerciales no secretos ---------- */
function defaultCommercialParams() {
  return {
    currency_label: 'ARS',
    billing_mode: 'no_billing_0_ars',
    cobro_operativo: false,
    support_contact: '',
    trial_note: 'Sin cobros automáticos ni pasarela de pagos activa (presupuesto $0 ARS).',
    renewal_policy: 'Las extensiones y cambios de plan se registran manualmente por OWNER con motivo auditado.'
  };
}

function sanitizeCommercialParams(input, prev) {
  const base = Object.assign({}, defaultCommercialParams(), prev || {});
  const src = (input && typeof input === 'object' && !Array.isArray(input)) ? input : {};
  if (typeof src.currency_label === 'string' && src.currency_label.trim()) {
    base.currency_label = src.currency_label.trim().toUpperCase().slice(0, 10);
  }
  if (typeof src.support_contact === 'string') {
    base.support_contact = src.support_contact.trim().slice(0, 120);
  }
  if (typeof src.trial_note === 'string') {
    base.trial_note = src.trial_note.trim().slice(0, 260);
  }
  if (typeof src.renewal_policy === 'string') {
    base.renewal_policy = src.renewal_policy.trim().slice(0, 260);
  }
  // Invariantes: jamás habilitar cobros reales ni aceptar secretos aquí
  base.billing_mode = 'no_billing_0_ars';
  base.cobro_operativo = false;
  return base;
}

/* ---------- Estado seguro de integraciones (SOLO booleanos/enums, CERO secretos) ---------- */
function getIntegrationsStatus(st, authService, bootstrapOverride) {
  const oauth = authService ? authService.getOAuthConfig() : { google: { configured: false }, facebook: { configured: false }, mailMode: 'manual' };
  const bootstrapConfigured = !!getConfiguredBootstrapToken(bootstrapOverride);
  const bootstrapConsumed = isBootstrapConsumed(st);
  const mpEnvRaw = String(process.env.MP_ENV || 'disabled').trim().toLowerCase();
  const mpEnv = (mpEnvRaw === 'sandbox' || mpEnvRaw === 'production') ? mpEnvRaw : 'disabled';
  const mpAccessTokenPresent = !!(process.env.MP_ACCESS_TOKEN && String(process.env.MP_ACCESS_TOKEN).trim());
  const mpWebhookSecretPresent = !!(process.env.MP_WEBHOOK_SECRET && String(process.env.MP_WEBHOOK_SECRET).trim());
  const mpHasCreds = mpAccessTokenPresent && mpWebhookSecretPresent;
  let mpStatus = 'disabled';
  let mpNota = 'Integración deshabilitada (MP_ENV=disabled, $0 ARS). No se realizan llamadas externas ni cobros.';
  if (mpEnv !== 'disabled') {
    if (!mpAccessTokenPresent && !mpWebhookSecretPresent) {
      mpStatus = 'missing_credentials';
      mpNota = `Entorno MP_ENV=${mpEnv} sin credenciales (faltan MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET). Integración saliente /preapproval no implementada.`;
    } else if (!mpHasCreds) {
      mpStatus = 'missing_credentials';
      mpNota = `Entorno MP_ENV=${mpEnv} con credenciales incompletas (${mpAccessTokenPresent ? 'falta MP_WEBHOOK_SECRET' : 'falta MP_ACCESS_TOKEN'}). Integración saliente /preapproval no implementada.`;
    } else {
      mpStatus = 'credentials_present_unverified';
      mpNota = `Entorno MP_ENV=${mpEnv} con credenciales presentes, pero la integración saliente /preapproval no está implementada ni verificada. No operativo.`;
    }
  }
  const indecConfigured = !!(process.env.INDEC_API_TOKEN && String(process.env.INDEC_API_TOKEN).trim());
  const dineConfigured = !!(process.env.DINE_TOKEN && String(process.env.DINE_TOKEN).trim());
  const pepperConfigured = !!(process.env.NEWAR_PASSWORD_PEPPER && String(process.env.NEWAR_PASSWORD_PEPPER).trim());
  const mfaKeyEnvConfigured = !!(process.env.NEWAR_OWNER_MFA_KEY && String(process.env.NEWAR_OWNER_MFA_KEY).trim());
  const ownerClaimed = !!(st && st.owner_credential && st.owner_credential.hash);
  const mfaEnabled = !!(st && st.owner_mfa && st.owner_mfa.enabled);
  const recoveryRemaining = countRemainingRecoveryCodes(st && st.owner_mfa);

  return [
    { id: 'google_oauth', nombre: 'Google OAuth / OIDC', configured: !!oauth.google.configured, activo: !!oauth.google.configured, nota: oauth.google.configured ? 'Credenciales presentes en entorno de servidor.' : 'Pendiente de GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET.' },
    { id: 'facebook_login', nombre: 'Facebook Login (Meta)', configured: !!oauth.facebook.configured, activo: !!oauth.facebook.configured, nota: oauth.facebook.configured ? 'Credenciales presentes en entorno de servidor.' : 'Pendiente de FACEBOOK_APP_ID / FACEBOOK_APP_SECRET.' },
    { id: 'mercado_pago', nombre: 'Mercado Pago', configured: mpHasCreds, activo: false, estado: mpStatus, env: mpEnv, access_token_present: mpAccessTokenPresent, webhook_secret_present: mpWebhookSecretPresent, nota: mpNota },
    { id: 'mail_delivery', nombre: 'Entrega de correo', configured: oauth.mailMode !== 'manual', activo: true, modo: oauth.mailMode, nota: oauth.mailMode === 'manual' ? 'Modo manual seguro ($0 ARS, sin SMTP).' : 'Modo configurado en entorno de servidor.' },
    { id: 'indec_api', nombre: 'API INDEC', configured: indecConfigured, activo: true, nota: indecConfigured ? 'Token opcional presente en servidor.' : 'Opera con series públicas sin token (datos.gob.ar).' },
    { id: 'dine_api', nombre: 'API DINE Electoral', configured: dineConfigured, activo: true, nota: dineConfigured ? 'Token opcional presente en servidor.' : 'Opera con fuentes públicas / archivos locales.' },
    { id: 'password_pepper', nombre: 'Pepper de contraseñas', configured: pepperConfigured, activo: pepperConfigured, nota: pepperConfigured ? 'Pepper HMAC activo en entorno.' : 'Modo scrypt estándar sin pepper externo.' },
    { id: 'owner_mfa_key', nombre: 'Clave de cifrado MFA', configured: mfaKeyEnvConfigured, activo: true, nota: mfaKeyEnvConfigured ? 'Cargada desde NEWAR_OWNER_MFA_KEY.' : 'Clave local generada en almacén privado del servidor.' },
    { id: 'owner_bootstrap', nombre: 'Bootstrap OWNER (solo CLI)', configured: bootstrapConfigured && !bootstrapConsumed, activo: ownerClaimed, consumed: bootstrapConsumed, mode: 'cli_only', nota: bootstrapConsumed ? 'Utilizado e invalidado permanentemente (solo CLI scripts/bootstrap_owner.js).' : (ownerClaimed ? 'Cuenta OWNER ya configurada (sin ruta HTTP de creación).' : 'Solo disponible por consola de servidor con scripts/bootstrap_owner.js y NEWAR_OWNER_BOOTSTRAP_TOKEN.') },
    { id: 'owner_mfa', nombre: 'MFA TOTP de OWNER', configured: mfaEnabled, activo: mfaEnabled, recovery_remaining: recoveryRemaining, nota: mfaEnabled ? `Activo (${recoveryRemaining} códigos de recuperación disponibles).` : 'Pendiente de activación obligatoria.' }
  ];
}

module.exports = {
  OWNER_SESSION_TTL_MS,
  OWNER_REAUTH_MAX_MS,
  TOTP_PENDING_TTL_MS,
  TOTP_STEP_SECONDS,
  TOTP_DIGITS,
  RECOVERY_CODES_COUNT,
  sha256Hex,
  timingSafeHexEqual,
  base32Encode,
  base32Decode,
  generateTotpSecret,
  computeTotp,
  verifyTotp,
  buildOtpAuthUri,
  encryptMfaSecret,
  decryptMfaSecret,
  generateRecoveryCodes,
  verifyAndConsumeRecoveryCode,
  countRemainingRecoveryCodes,
  getConfiguredBootstrapToken,
  defaultOwnerBootstrap,
  defaultOwnerMfa,
  isBootstrapConsumed,
  verifyBootstrapToken,
  markBootstrapConsumed,
  appendSecurityAlert,
  appendPaymentEvent,
  defaultCommercialParams,
  sanitizeCommercialParams,
  getIntegrationsStatus
};
