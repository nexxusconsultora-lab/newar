/* ===== NEWAR · Macro-Prompt 6 — Etapa 3: Batería integral de aceptación, seguridad y regresión =====
   Cada control independiente tiene su propio caso individual PASS/FAIL.
   100% aislado en os.tmpdir(), MP_ENV=disabled, $0 ARS, sin red ni credenciales reales. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const mpBilling = require('../mp_billing_service.js');
const { createMpBillingService, verifyLedgerIntegrity, getLedgerAnchor, addContractualCycleUtc } = mpBilling;
const { createPlatformService } = require('../platform_server.js');
const { createAuthService } = require('../auth_service.js');
const ownerSecurity = require('../owner_security.js');

const WEBHOOK_SECRET = crypto.randomBytes(24).toString('hex');
const MFA_KEY = crypto.randomBytes(32).toString('hex');
const OWNER_EMAIL = 'owner.s3@test.local';
const OWNER_PASS = 'Str0ng!Owner#S3Pass';

const results = [];
async function test(id, group, name, fn) {
  try {
    await fn();
    results.push({ id, group, name, status: 'PASS' });
    console.log(`PASS [${id}] (${group}) ${name}`);
  } catch (err) {
    results.push({ id, group, name, status: 'FAIL', error: err.message });
    console.error(`FAIL [${id}] (${group}) ${name}`);
    console.error(`     -> ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`);
  }
}

function makeTmpDir(prefix = 'newar-mp-s3-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmSafe(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}

function signWebhook({ secret, dataId, requestId, ts }) {
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = crypto.createHmac('sha256', secret).update(manifest, 'utf8').digest('hex');
  return `ts=${ts},v1=${v1}`;
}

async function createIsolatedPlatform(options = {}) {
  const storeDir = makeTmpDir();
  const rootDir = path.resolve('.');
  const platform = createPlatformService({
    rootDir,
    storeDir,
    mpEnv: options.mpEnv || 'disabled',
    ownerMfaKey: MFA_KEY,
    mpWebhookSecret: options.mpWebhookSecret !== undefined ? options.mpWebhookSecret : WEBHOOK_SECRET,
    mpServerClient: options.mpServerClient || null,
    ledgerHmacKey: options.ledgerHmacKey,
    requireLedgerHmac: options.requireLedgerHmac
  });
  platform.mpBillingService.initializeLedger({ actor: 's3_init' });

  const tempAuth = createAuthService({
    loadState: platform.loadState,
    saveState: () => {},
    updateState: platform.updateState,
    withStateLock: platform.withStateLock,
    appendAudit: () => {}
  });
  const totpSecret = ownerSecurity.generateTotpSecret();
  platform.updateState((st) => {
    const pwd = tempAuth.hashPassword(OWNER_PASS);
    st.owner_credential = {
      email: OWNER_EMAIL,
      nombre: 'Owner S3',
      salt: pwd.salt,
      hash: pwd.hash,
      kdf: pwd.kdf,
      pepperMode: pwd.pepperMode,
      claimed_at: new Date().toISOString()
    };
    st.owner_mfa = {
      enabled: options.ownerMfaEnabled !== false,
      secret_enc: options.ownerMfaEnabled === false ? null : ownerSecurity.encryptMfaSecret(totpSecret, storeDir, MFA_KEY),
      pending_secret_enc: null,
      pending_created_at: null,
      last_totp_step: null,
      recovery_codes: [],
      enrolled_at: options.ownerMfaEnabled === false ? null : new Date().toISOString(),
      rotated_at: null
    };
  });

  const app = express();
  platform.attachToExpress(app, express);
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    return res.status(err && err.status ? err.status : 400).json({ ok: false, error: 'Solicitud malformada.' });
  });
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;

  async function req(method, urlPath, { token, body, rawBody, headers } = {}) {
    const hdrs = Object.assign({}, headers || {});
    if (token) hdrs.Authorization = `Bearer ${token}`;
    if (rawBody !== undefined) {
      if (!hdrs['Content-Type']) hdrs['Content-Type'] = 'application/json';
    } else if (body !== undefined) {
      hdrs['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${baseUrl}${urlPath}`, {
      method,
      headers: hdrs,
      body: rawBody !== undefined ? rawBody : (body !== undefined ? JSON.stringify(body) : undefined)
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    return { status: res.status, text, json };
  }

  function totp(offset = 0) {
    const step = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS) + offset;
    return ownerSecurity.computeTotp(totpSecret, step);
  }

  async function loginOwner({ withMfa = true, offset = 0 } = {}) {
    const body = { kind: 'owner', email: OWNER_EMAIL, password: OWNER_PASS };
    if (withMfa && options.ownerMfaEnabled !== false) body.totp_code = totp(offset);
    const r = await req('POST', '/api/auth/login', { body });
    assert.equal(r.status, 200, `owner login failed: ${r.text}`);
    return r.json.token;
  }

  function expireReauth(token) {
    const digest = crypto.createHash('sha256').update(token).digest('hex');
    platform.updateState((st) => {
      const s = st.auth_sessions.find((x) => x.digest === digest);
      if (s) s.reauth_at = Date.now() - ownerSecurity.OWNER_REAUTH_MAX_MS - 5000;
    });
  }

  async function createOrg(ownerToken, nombre, plan = 'professional') {
    const r = await req('POST', '/api/owner/orgs', {
      token: ownerToken,
      body: { nombre, plan, subscription_status: 'active', motivo: 'Alta fixture S3' }
    });
    assert.equal(r.status, 201, `createOrg failed: ${r.text}`);
    return r.json.org;
  }

  async function createUser(ownerToken, orgId, email, role, password = 'Password!123') {
    const r = await req('POST', '/api/owner/users', {
      token: ownerToken,
      body: { email, nombre: email.split('@')[0], role, org_id: orgId, password }
    });
    assert.equal(r.status, 201, `createUser failed: ${r.text}`);
    const login = await req('POST', '/api/auth/login', { body: { kind: 'client', email, password } });
    assert.equal(login.status, 200, `user login failed: ${login.text}`);
    return { user: r.json.user, token: login.json.token };
  }

  function seedActiveSub(orgId, { plan = 'professional', cycle = 'monthly', amount = 15000, paymentId = 'pay_seed_1', extRef = 'ref_seed_1', approvedAt } = {}) {
    const tList = platform.mpBillingService.readVerifiedLedger().ledger.billing_tariffs;
    const t = tList.find((x) => x.plan_id === plan && x.billing_cycle === cycle);
    if (!t || !t.enabled) {
      platform.mpBillingService.setTariff({ plan_id: plan, billing_cycle: cycle, amount_ars: amount, enabled: true, actor: 'owner', motivo: 'Tarifa seed S3' });
    }
    const sub = platform.mpBillingService.registerPendingSubscription({ org_id: orgId, plan_id: plan, billing_cycle: cycle, external_reference: extRef });
    const pay = platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: paymentId,
      subscription_id: sub.id,
      external_reference: extRef,
      currency_id: 'ARS',
      transaction_amount: amount,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: approvedAt || new Date().toISOString(),
      date_last_updated: new Date().toISOString()
    });
    return { sub, pay };
  }

  return {
    storeDir,
    platform,
    baseUrl,
    req,
    totp,
    loginOwner,
    expireReauth,
    createOrg,
    createUser,
    seedActiveSub,
    async close() {
      await new Promise((resolve) => server.close(() => resolve()));
      rmSafe(storeDir);
    }
  };
}

/* ========================================================================
   BLOQUE A — MOTOR FINANCIERO (16 casos individuales)
   ======================================================================== */
await test('A01', 'A', 'Integridad SHA-256 y cadena prev_hash tras mutaciones', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a01' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A01' });
    const v = svc.readVerifiedLedger();
    assert.equal(v.integrity.ok, true);
    assert.equal(v.ledger.entries[1].prev_hash, v.ledger.entries[0].entry_hash);
  } finally { rmSafe(dir); }
});

await test('A02', 'A', 'Detección state_digest ante alteración de colección sin tocar entries', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a02' });
    const raw = JSON.parse(fs.readFileSync(svc.ledgerPath, 'utf8'));
    raw.billing_tariffs[0].amount_ars = 1;
    const res = verifyLedgerIntegrity(raw);
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'state_digest_mismatch');
  } finally { rmSafe(dir); }
});

await test('A03', 'A', 'HMAC-SHA256 rechaza clave faltante, clave errónea y downgrade a sha256', () => {
  const dir = makeTmpDir();
  const dirPlain = makeTmpDir();
  try {
    const k = crypto.randomBytes(32).toString('hex');
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', hmacKey: k, requireHmac: true });
    svc.initializeLedger({ actor: 'a03' });
    const l = svc.readVerifiedLedger().ledger;
    assert.equal(verifyLedgerIntegrity(l, { hmacKey: '' }).ok, false);
    assert.equal(verifyLedgerIntegrity(l, { hmacKey: crypto.randomBytes(32).toString('hex') }).reason, 'entry_hash_mismatch');
    const plain = createMpBillingService({ storeDir: dirPlain, mpEnv: 'disabled' });
    plain.initializeLedger({ actor: 'plain' });
    assert.equal(verifyLedgerIntegrity(plain.readVerifiedLedger().ledger, { hmacKey: k, requireHmac: true }).reason, 'hmac_required');
  } finally { rmSafe(dir); rmSafe(dirPlain); }
});

await test('A04', 'A', 'Detección de truncamiento de cola contra ancla externa', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a04' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 10000, enabled: true, actor: 'owner', motivo: 'Tarifa A04' });
    const anchor = getLedgerAnchor(svc.readVerifiedLedger().ledger);
    const raw = JSON.parse(fs.readFileSync(svc.ledgerPath, 'utf8'));
    raw.entries.pop();
    raw.seq = raw.entries.length;
    assert.equal(verifyLedgerIntegrity(raw, { anchor }).reason, 'truncation_detected');
  } finally { rmSafe(dir); }
});

await test('A05', 'A', 'Detección de sustitución completa o bifurcación contra ancla externa', () => {
  const dirA = makeTmpDir();
  const dirB = makeTmpDir();
  try {
    const a = createMpBillingService({ storeDir: dirA, mpEnv: 'disabled' });
    const b = createMpBillingService({ storeDir: dirB, mpEnv: 'disabled' });
    a.initializeLedger({ actor: 'a' });
    b.initializeLedger({ actor: 'b' });
    assert.equal(verifyLedgerIntegrity(b.readVerifiedLedger().ledger, { anchor: getLedgerAnchor(a.readVerifiedLedger().ledger) }).reason, 'replacement_or_fork_detected');
  } finally { rmSafe(dirA); rmSafe(dirB); }
});

await test('A06', 'A', 'Recuperación ante interrupción antes de escribir (lock y archivo íntegros)', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a06' });
    const before = fs.readFileSync(svc.ledgerPath, 'utf8');
    assert.throws(() => svc.setTariff({ plan_id: 'enterprise', billing_cycle: 'monthly', enabled: true, amount_ars: null, motivo: 'Sin precio' }), { code: 'PRICE_NOT_CONFIGURED' });
    assert.equal(fs.readFileSync(svc.ledgerPath, 'utf8'), before);
    assert.equal(fs.existsSync(svc.lockPath), false);
  } finally { rmSafe(dir); }
});

await test('A07', 'A', 'Concurrencia multiproceso (6 procesos paralelos, cero pérdidas)', async () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', lockTimeoutMs: 10000 });
    svc.initializeLedger({ actor: 'a07' });
    const worker = `
      const { createMpBillingService } = require(${JSON.stringify(path.resolve('mp_billing_service.js'))});
      const svc = createMpBillingService({ storeDir: ${JSON.stringify(dir)}, mpEnv: 'disabled', lockTimeoutMs: 10000 });
      const id = process.argv[1];
      for (let i = 0; i < 2; i++) {
        svc.recordWebhookEvent({ topic: 'payment', mp_resource_id: 'c_' + id + '_' + i, x_request_id: 'r_' + id + '_' + i, action: 'payment.created', signature_valid: true });
      }
    `;
    await Promise.all([0, 1, 2, 3, 4, 5].map((i) => new Promise((res, rej) => {
      const ch = spawn(process.execPath, ['-e', worker, String(i)]);
      ch.on('exit', (code) => (code === 0 ? res() : rej(new Error(`exit ${code}`))));
    })));
    const l = svc.readVerifiedLedger();
    assert.equal(l.integrity.ok, true);
    assert.equal(l.ledger.mp_webhook_events.length, 12);
    assert.equal(fs.existsSync(svc.lockPath), false);
  } finally { rmSafe(dir); }
});

await test('A08', 'A', 'Lock activo no se roba, host ajeno se bloquea y liberación valida owner_nonce', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', lockTimeoutMs: 80, staleLockMs: 20 });
    svc.initializeLedger({ actor: 'a08' });
    fs.writeFileSync(svc.lockPath, JSON.stringify({ pid: process.pid, hostname: os.hostname(), owner_nonce: 'live_nonce' }), { mode: 0o600 });
    const old = new Date(Date.now() - 300000);
    fs.utimesSync(svc.lockPath, old, old);
    assert.throws(() => svc.withLedgerLock(() => {}), { code: 'LOCK_BUSY' });
    assert.throws(() => svc.recoverStaleLock({ staleMs: 0 }), { code: 'LOCK_ACTIVE' });
    fs.writeFileSync(svc.lockPath, JSON.stringify({ pid: 999999, hostname: 'other.host', owner_nonce: 'foreign' }), { mode: 0o600 });
    fs.utimesSync(svc.lockPath, old, old);
    assert.throws(() => svc.recoverStaleLock({ staleMs: 0 }), { code: 'LOCK_FOREIGN_HOST' });
    // Simular liberación condicionada a nonce: si el lock cambió durante fn(), NO se borra el nuevo lock
    fs.unlinkSync(svc.lockPath);
    svc.withLedgerLock(() => {
      fs.writeFileSync(svc.lockPath, JSON.stringify({ pid: process.pid, hostname: os.hostname(), owner_nonce: 'different_nonce' }), { mode: 0o600 });
    });
    assert.equal(fs.existsSync(svc.lockPath), true);
    assert.equal(JSON.parse(fs.readFileSync(svc.lockPath, 'utf8')).owner_nonce, 'different_nonce');
  } finally { rmSafe(dir); }
});

await test('A09', 'A', 'Recuperación segura de lock huérfano (PID muerto)', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', staleLockMs: 10 });
    svc.initializeLedger({ actor: 'a09' });
    fs.writeFileSync(svc.lockPath, JSON.stringify({ pid: 999999, hostname: os.hostname(), owner_nonce: 'dead_1' }), { mode: 0o600 });
    const old = new Date(Date.now() - 60000);
    fs.utimesSync(svc.lockPath, old, old);
    const rec = svc.recoverStaleLock({ actor: 'ops', reason: 'orphan' });
    assert.equal(rec.recovered, true);
    assert.equal(fs.existsSync(svc.lockPath), false);
  } finally { rmSafe(dir); }
});

await test('A10', 'A', 'Idempotencia de pagos aprobados (nunca extiende dos veces paid_through)', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a10' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A10' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a10' });
    const p1 = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p_a10', subscription_id: sub.id, external_reference: 'ref_a10', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-10T00:00:00.000Z' });
    const p2 = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p_a10', subscription_id: sub.id, external_reference: 'ref_a10', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-10T00:00:00.000Z' });
    assert.equal(p2.outcome, 'duplicate');
    assert.equal(p2.subscription.paid_through, p1.subscription.paid_through);
  } finally { rmSafe(dir); }
});

await test('A11', 'A', 'Reembolso parcial mantiene acceso bajo revisión (status approved + detail partially_refunded)', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a11' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A11' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a11' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p_a11', subscription_id: sub.id, external_reference: 'ref_a11', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-01T00:00:00.000Z' });
    const r = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p_a11', subscription_id: sub.id, external_reference: 'ref_a11', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 3000, mp_status: 'approved', mp_status_detail: 'partially_refunded' });
    assert.equal(r.payment.effective_financial_state, 'partially_refunded_review');
    assert.equal(r.subscription.status, 'active');
    assert.equal(r.subscription.pending_review, true);
  } finally { rmSafe(dir); }
});

await test('A12', 'A', 'Reembolso total vigente revoca inmediatamente; histórico no revoca período nuevo', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a12' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A12' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a12' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p1', subscription_id: sub.id, external_reference: 'ref_a12', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-01T00:00:00.000Z' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p2', subscription_id: sub.id, external_reference: 'ref_a12', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-02-01T00:00:00.000Z' });
    const h = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p1', subscription_id: sub.id, external_reference: 'ref_a12', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded' });
    assert.equal(h.subscription.status, 'active');
    const c = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p2', subscription_id: sub.id, external_reference: 'ref_a12', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded' });
    assert.equal(c.subscription.status, 'suspended');
  } finally { rmSafe(dir); }
});

await test('A13', 'A', 'Mediación, contracargo y reembolso bancario (reimbursed) no reactivan solos', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a13' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A13' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a13' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p13', subscription_id: sub.id, external_reference: 'ref_a13', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-01T00:00:00.000Z' });
    assert.equal(svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p13', subscription_id: sub.id, external_reference: 'ref_a13', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'in_mediation', mp_status_detail: 'dispute' }).subscription.status, 'suspended');
    assert.equal(svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p13', subscription_id: sub.id, external_reference: 'ref_a13', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'charged_back', mp_status_detail: 'in_process' }).payment.effective_financial_state, 'chargeback_active');
    const reimb = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p13', subscription_id: sub.id, external_reference: 'ref_a13', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'charged_back', mp_status_detail: 'reimbursed' });
    assert.equal(reimb.payment.effective_financial_state, 'chargeback_reimbursed_review');
    assert.equal(reimb.subscription.status, 'suspended');
  } finally { rmSafe(dir); }
});

await test('A14', 'A', 'Transición financiera tardía (approved tras refunded) es rechazada', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a14' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A14' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a14' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p14', subscription_id: sub.id, external_reference: 'ref_a14', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-01T00:00:00.000Z', date_last_updated: '2026-01-01T00:00:01.000Z' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p14', subscription_id: sub.id, external_reference: 'ref_a14', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded', date_last_updated: '2026-01-02T00:00:00.000Z' });
    const late = svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p14', subscription_id: sub.id, external_reference: 'ref_a14', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_last_updated: '2026-01-01T12:00:00.000Z' });
    assert.equal(late.outcome, 'ignored_stale');
    assert.equal(late.subscription.status, 'suspended');
  } finally { rmSafe(dir); }
});

await test('A15', 'A', 'Cancelación y cálculo exacto de paid_through + gracia 7 días + downgrade', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a15' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa A15' });
    const sub = svc.registerPendingSubscription({ org_id: 'o1', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_a15' });
    svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p15', subscription_id: sub.id, external_reference: 'ref_a15', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-31T00:00:00.000Z' });
    const can = svc.recordCancellation({ subscription_id: sub.id, now_ms: Date.parse('2026-02-10T00:00:00.000Z'), mp_preapproval: { next_payment_date: '2099-01-01T00:00:00.000Z', auto_recurring: { frequency: 1, frequency_type: 'months' } } });
    assert.equal(can.paid_through, '2026-02-28T00:00:00.000Z');
    assert.equal(addContractualCycleUtc('2024-02-29T00:00:00.000Z', 12, 'months'), '2025-02-28T00:00:00.000Z');
    assert.equal(svc.evaluateDeadlines({ now_ms: Date.parse('2026-03-01T00:00:00.000Z') }).downgraded.length, 1);
  } finally { rmSafe(dir); }
});

await test('A16', 'A', 'Tarifas ausentes devuelven PRICE_NOT_CONFIGURED y configuración ARS rechaza importe inválido', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'a16' });
    assert.throws(() => svc.buildPreapprovalPayload({ plan_id: 'enterprise', billing_cycle: 'annual', payer_email: 'a@b.com' }), { code: 'PRICE_NOT_CONFIGURED' });
    assert.throws(() => svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: -5, enabled: true, motivo: 'Inválida' }), { code: 'INVALID_AMOUNT' });
    assert.throws(() => svc.setTariff({ plan_id: 'professional', billing_cycle: 'weekly', amount_ars: 1000, enabled: true, motivo: 'Inválida' }), { code: 'INVALID_CYCLE' });
  } finally { rmSafe(dir); }
});

/* ========================================================================
   BLOQUE B — API Y AISLAMIENTO (12 casos individuales)
   ======================================================================== */
await test('B01', 'B', 'Rutas org billing rechazan usuario no autenticado con 401', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    assert.equal((await ctx.req('GET', '/api/orgs/any/billing/status')).status, 401);
    assert.equal((await ctx.req('POST', '/api/orgs/any/billing/subscriptions', { body: {} })).status, 401);
    assert.equal((await ctx.req('POST', '/api/orgs/any/billing/subscriptions/cancel', { body: {} })).status, 401);
    assert.equal((await ctx.req('POST', '/api/orgs/any/billing/reconcile', { body: {} })).status, 401);
  } finally { await ctx.close(); }
});

await test('B02', 'B', 'Rutas OWNER billing rechazan usuario no autenticado con 401', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    assert.equal((await ctx.req('GET', '/api/owner/billing/tariffs')).status, 401);
    assert.equal((await ctx.req('PUT', '/api/owner/billing/tariffs', { body: {} })).status, 401);
    assert.equal((await ctx.req('POST', '/api/owner/billing/reconcile/sub_x', { body: {} })).status, 401);
    assert.equal((await ctx.req('POST', '/api/owner/billing/refunds/pay_x/resolve', { body: {} })).status, 401);
    assert.equal((await ctx.req('POST', '/api/owner/billing/chargebacks/pay_x/resolve', { body: {} })).status, 401);
  } finally { await ctx.close(); }
});

await test('B03', 'B', 'Rol usuario sin permisos recibe 403 en las 4 rutas org billing', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org B03', 'professional');
    const u = await ctx.createUser(o, org.id, 'u.b03@t.local', 'usuario');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: u.token })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions`, { token: u.token, body: { requested_plan_id: 'professional', billing_cycle: 'monthly' } })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions/cancel`, { token: u.token, body: {} })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: u.token, body: {} })).status, 403);
  } finally { await ctx.close(); }
});

await test('B04', 'B', 'Analista puede leer /billing/status (200) y recibe 403 en mutaciones billing', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org B04', 'professional');
    const an = await ctx.createUser(o, org.id, 'an.b04@t.local', 'analista');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: an.token })).status, 200);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions`, { token: an.token, body: { requested_plan_id: 'professional', billing_cycle: 'monthly' } })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions/cancel`, { token: an.token, body: {} })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: an.token, body: {} })).status, 403);
  } finally { await ctx.close(); }
});

await test('B05', 'B', 'Acceso cruzado entre organizaciones recibe 403 CROSS_ORG_DENIED en todas las rutas', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgA = await ctx.createOrg(o, 'Org A', 'professional');
    const orgB = await ctx.createOrg(o, 'Org B', 'professional');
    const admA = await ctx.createUser(o, orgA.id, 'a@t.local', 'org_admin');
    for (const [m, p] of [
      ['GET', `/api/orgs/${orgB.id}/billing/status`],
      ['POST', `/api/orgs/${orgB.id}/billing/subscriptions`],
      ['POST', `/api/orgs/${orgB.id}/billing/subscriptions/cancel`],
      ['POST', `/api/orgs/${orgB.id}/billing/reconcile`]
    ]) {
      const r = await ctx.req(m, p, { token: admA.token, body: m === 'POST' ? {} : undefined });
      assert.equal(r.status, 403);
      assert.equal(r.json.code, 'CROSS_ORG_DENIED');
    }
  } finally { await ctx.close(); }
});

await test('B06', 'B', 'Sin fuga de datos financieros ni secretos entre organizaciones en /billing/status', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgA = await ctx.createOrg(o, 'Org A Leak', 'ciudadano');
    const orgB = await ctx.createOrg(o, 'Org B Leak', 'ciudadano');
    const admA = await ctx.createUser(o, orgA.id, 'al@t.local', 'org_admin');
    ctx.seedActiveSub(orgA.id, { paymentId: 'pay_orgA_secret', extRef: 'ref_orgA_secret' });
    ctx.seedActiveSub(orgB.id, { paymentId: 'pay_orgB_secret', extRef: 'ref_orgB_secret' });
    const r = await ctx.req('GET', `/api/orgs/${orgA.id}/billing/status`, { token: admA.token });
    assert.equal(r.status, 200);
    assert.equal(r.text.includes('pay_orgA_secret'), true);
    assert.equal(r.text.includes('pay_orgB_secret'), false);
    assert.equal(r.text.includes('ref_orgB_secret'), false);
    assert.equal(r.text.includes(WEBHOOK_SECRET), false);
    assert.equal(r.text.includes('entry_hash'), false);
  } finally { await ctx.close(); }
});

await test('B07', 'B', 'IDOR en cancelación de subscription_id ajena devuelve 403 CROSS_ORG_DENIED', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgA = await ctx.createOrg(o, 'Org A IDOR', 'ciudadano');
    const orgB = await ctx.createOrg(o, 'Org B IDOR', 'ciudadano');
    const admA = await ctx.createUser(o, orgA.id, 'ai@t.local', 'org_admin');
    const { sub: subB } = ctx.seedActiveSub(orgB.id, { paymentId: 'pay_b_idor', extRef: 'ref_b_idor' });
    const r = await ctx.req('POST', `/api/orgs/${orgA.id}/billing/subscriptions/cancel`, { token: admA.token, body: { subscription_id: subB.id } });
    assert.equal(r.status, 403);
    assert.equal(r.json.code, 'CROSS_ORG_DENIED');
  } finally { rmSafe(ctx.storeDir); await ctx.close(); }
});

await test('B08', 'B', 'Manipulación de amount/price/currency/plan/status desde cliente devuelve 403 PLAN_TAMPER_FORBIDDEN', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org Tamp', 'professional');
    const adm = await ctx.createUser(o, org.id, 'at@t.local', 'org_admin');
    const payloads = [
      { requested_plan_id: 'enterprise', amount: 1 },
      { requested_plan_id: 'enterprise', price: 1 },
      { requested_plan_id: 'enterprise', amount_ars: 1 },
      { requested_plan_id: 'enterprise', currency: 'USD' },
      { requested_plan_id: 'enterprise', paid_through: '2099-01-01T00:00:00.000Z' },
      { requested_plan_id: 'enterprise', mp_status: 'approved' },
      { plan_id: 'enterprise', billing_cycle: 'monthly' }
    ];
    for (const body of payloads) {
      const r = await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions`, { token: adm.token, body });
      assert.equal(r.status, 403);
      assert.equal(r.json.code, 'PLAN_TAMPER_FORBIDDEN');
    }
  } finally { await ctx.close(); }
});

await test('B09', 'B', 'OWNER sin MFA activado recibe 403 MFA_ENROLLMENT_REQUIRED en las 5 rutas OWNER billing', async () => {
  const ctx = await createIsolatedPlatform({ ownerMfaEnabled: false });
  try {
    const o = await ctx.loginOwner({ withMfa: false });
    for (const [m, p] of [
      ['GET', '/api/owner/billing/tariffs'],
      ['PUT', '/api/owner/billing/tariffs'],
      ['POST', '/api/owner/billing/reconcile/sub_1'],
      ['POST', '/api/owner/billing/refunds/pay_1/resolve'],
      ['POST', '/api/owner/billing/chargebacks/pay_1/resolve']
    ]) {
      const r = await ctx.req(m, p, { token: o, body: m === 'GET' ? undefined : { motivo: 'test sin mfa' } });
      assert.equal(r.status, 403);
      assert.equal(r.json.code, 'MFA_ENROLLMENT_REQUIRED');
    }
  } finally { await ctx.close(); }
});

await test('B10', 'B', 'OWNER con MFA pero reautenticación vencida recibe 403 REAUTH_REQUIRED en las 5 rutas', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    ctx.expireReauth(o);
    for (const [m, p] of [
      ['GET', '/api/owner/billing/tariffs'],
      ['PUT', '/api/owner/billing/tariffs'],
      ['POST', '/api/owner/billing/reconcile/sub_1'],
      ['POST', '/api/owner/billing/refunds/pay_1/resolve'],
      ['POST', '/api/owner/billing/chargebacks/pay_1/resolve']
    ]) {
      const r = await ctx.req(m, p, { token: o, body: m === 'GET' ? undefined : { motivo: 'test sin reauth' } });
      assert.equal(r.status, 403);
      assert.equal(r.json.code, 'REAUTH_REQUIRED');
    }
  } finally { await ctx.close(); }
});

await test('B11', 'B', 'OWNER con MFA + reautenticación opera tarifas, reconciliación y resoluciones', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org Owner OK', 'ciudadano');
    const { sub } = ctx.seedActiveSub(org.id, { paymentId: 'pay_ok_b11', extRef: 'ref_ok_b11' });
    assert.equal((await ctx.req('GET', '/api/owner/billing/tariffs', { token: o })).status, 200);
    assert.equal((await ctx.req('PUT', '/api/owner/billing/tariffs', { token: o, body: { plan_id: 'enterprise', billing_cycle: 'annual', amount_ars: 240000, enabled: true, motivo: 'Alta tarifa B11' } })).status, 200);
    assert.equal((await ctx.req('POST', `/api/owner/billing/reconcile/${sub.id}`, { token: o, body: {} })).status, 200);
    assert.equal((await ctx.req('POST', '/api/owner/billing/reconcile/sub_inexistente', { token: o, body: {} })).status, 404);
  } finally { await ctx.close(); }
});

await test('B12', 'B', 'server.js bloquea archivos internos, backups, locks, encoding y traversal con 404', async () => {
  const app = require('../server.js');
  const srv = await new Promise((resolve) => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  try {
    const base = `http://127.0.0.1:${srv.address().port}`;
    for (const p of [
      '/mp_billing_service.js', '/%6dp_billing_service.js', '/platform_server.js', '/auth_service.js',
      '/authz_service.js', '/owner_security.js', '/server.js', '/package.json', '/.env', '/.env.example',
      '/.newar-store/mp_ledger.json', '/.newar-store/platform_state.json', '/.newar-store/.mp_ledger.lock',
      '/%2enewar-store/mp_ledger.json', '/%252enewar-store/mp_ledger.json', '/scripts/../mp_billing_service.js',
      '/backups/any.json', '/..%2fmp_billing_service.js', '/.newar-store%5cmp_ledger.json'
    ]) {
      assert.equal((await fetch(`${base}${p}`)).status, 404, `Expected 404 for ${p}`);
    }
  } finally { await new Promise((resolve) => srv.close(() => resolve())); }
});

/* ========================================================================
   BLOQUE C — WEBHOOKS MERCADO PAGO (14 casos individuales)
   ======================================================================== */
await test('C01', 'C', 'Webhook con firma válida HMAC-SHA256 es aceptado (200)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c01', requestId: 'req-c01', ts });
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c01', { headers: { 'x-request-id': 'req-c01', 'x-signature': sig }, body: { type: 'payment', action: 'payment.created', data: { id: 'pay_c01' } } });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
  } finally { await ctx.close(); }
});

await test('C02', 'C', 'Webhook con firma inválida es rechazado (401 signature_mismatch)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000);
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c02', { headers: { 'x-request-id': 'req-c02', 'x-signature': `ts=${ts},v1=${'0'.repeat(64)}` }, body: { data: { id: 'pay_c02' } } });
    assert.equal(r.status, 401);
    assert.equal(r.json.reason, 'signature_mismatch');
  } finally { await ctx.close(); }
});

await test('C03', 'C', 'Webhook sin encabezados de firma es rechazado (401)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    assert.equal((await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c03', { body: { data: { id: 'pay_c03' } } })).status, 401);
  } finally { await ctx.close(); }
});

await test('C04', 'C', 'Webhook con timestamp vencido (>300s) es rechazado (401 signature_expired)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000) - 600;
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c04', requestId: 'req-c04', ts });
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c04', { headers: { 'x-request-id': 'req-c04', 'x-signature': sig }, body: { data: { id: 'pay_c04' } } });
    assert.equal(r.status, 401);
    assert.equal(r.json.reason, 'signature_expired');
  } finally { await ctx.close(); }
});

await test('C05', 'C', 'Manipulación de data.id (distinto en query vs body o distinto al firmado) es rechazada (401)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_real', requestId: 'req-c05', ts });
    // Query firmado != data.id alterado en query
    const r1 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_evil', { headers: { 'x-request-id': 'req-c05', 'x-signature': sig }, body: { data: { id: 'pay_evil' } } });
    assert.equal(r1.status, 401);
    // Query y body con data.id distintos entre sí
    const r2 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_real', { headers: { 'x-request-id': 'req-c05', 'x-signature': sig }, body: { data: { id: 'pay_other' } } });
    assert.equal(r2.status, 401);
  } finally { await ctx.close(); }
});

await test('C06', 'C', 'Manipulación de x-request-id invalida la firma (401)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c06', requestId: 'req-orig', ts });
    assert.equal((await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c06', { headers: { 'x-request-id': 'req-forged', 'x-signature': sig }, body: { data: { id: 'pay_c06' } } })).status, 401);
  } finally { await ctx.close(); }
});

await test('C07', 'C', 'Webhook duplicado es idempotente (duplicate: true sin reprocesar)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c07', requestId: 'req-c07', ts });
    const h = { 'x-request-id': 'req-c07', 'x-signature': sig };
    const r1 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c07', { headers: h, body: { type: 'payment', action: 'payment.created', data: { id: 'pay_c07' } } });
    const r2 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c07', { headers: h, body: { type: 'payment', action: 'payment.created', data: { id: 'pay_c07' } } });
    assert.equal(r1.json.duplicate, false);
    assert.equal(r2.json.duplicate, true);
  } finally { await ctx.close(); }
});

await test('C08', 'C', 'Webhooks fuera de orden (reembolso luego approved viejo) no reactivan suscripción', async () => {
  const store = new Map();
  const ctx = await createIsolatedPlatform({ mpServerClient: { async fetchPayment(id) { return store.get(id); } } });
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C08', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c08@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C08' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c08' });
    const ts = Math.floor(Date.now() / 1000);

    store.set('p_c08', { mp_payment_id: 'p_c08', subscription_id: sub.id, external_reference: 'ref_c08', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded', date_last_updated: '2026-01-10T00:00:00.000Z' });
    await ctx.req('POST', '/api/webhooks/mercadopago?data.id=p_c08', { headers: { 'x-request-id': 'r1', 'x-signature': signWebhook({ secret: WEBHOOK_SECRET, dataId: 'p_c08', requestId: 'r1', ts }) }, body: { type: 'payment', action: 'payment.updated', data: { id: 'p_c08' } } });

    store.set('p_c08', { mp_payment_id: 'p_c08', subscription_id: sub.id, external_reference: 'ref_c08', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: '2026-01-01T00:00:00.000Z', date_last_updated: '2026-01-01T00:00:05.000Z' });
    const r2 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=p_c08', { headers: { 'x-request-id': 'r2', 'x-signature': signWebhook({ secret: WEBHOOK_SECRET, dataId: 'p_c08', requestId: 'r2', ts }) }, body: { type: 'payment', action: 'payment.created', data: { id: 'p_c08' } } });
    assert.equal(r2.json.s2s_outcome, 'ignored_stale');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).status, 403);
  } finally { await ctx.close(); }
});

await test('C09', 'C', 'Reintento tras fallo transitorio S2S logra verificar y procesar el evento', async () => {
  let attempt = 0;
  const ctx = await createIsolatedPlatform({
    mpServerClient: {
      async fetchPayment(id) {
        attempt += 1;
        if (attempt === 1) throw new Error('S2S timeout simulated');
        return { mp_payment_id: id, subscription_id: globalSubId, external_reference: 'ref_c09', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() };
      }
    }
  });
  let globalSubId = '';
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C09', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c09@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C09' });
    globalSubId = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c09' }).id;
    const ts = Math.floor(Date.now() / 1000);
    const h = { 'x-request-id': 'req-c09', 'x-signature': signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c09', requestId: 'req-c09', ts }) };
    const r1 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c09', { headers: h, body: { type: 'payment', action: 'payment.created', data: { id: 'pay_c09' } } });
    assert.equal(r1.status, 502);
    const r2 = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c09', { headers: h, body: { type: 'payment', action: 'payment.created', data: { id: 'pay_c09' } } });
    assert.equal(r2.status, 200);
    assert.equal(r2.json.s2s_outcome, 'processed');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).json.plan.id, 'professional');
  } finally { await ctx.close(); }
});

await test('C10', 'C', 'Payload malformado (JSON inválido) o incompleto responde 400/401 sin filtrar stack', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c10', { rawBody: '{invalid json' });
    assert.equal(r.status, 400);
    assert.equal(r.text.includes('SyntaxError'), false);
    assert.equal((await ctx.req('POST', '/api/webhooks/mercadopago', { body: {} })).status, 401);
  } finally { await ctx.close(); }
});

await test('C11', 'C', 'Fallo del servidor S2S nunca activa privilegios ni corrompe el libro', async () => {
  const ctx = await createIsolatedPlatform({ mpServerClient: { async fetchPayment() { throw new Error('upstream 500'); } } });
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C11', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c11@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C11' });
    ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c11' });
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c11', requestId: 'req-c11', ts });
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c11', { headers: { 'x-request-id': 'req-c11', 'x-signature': sig }, body: { type: 'payment', data: { id: 'pay_c11' }, status: 'approved' } });
    assert.equal(r.status, 502);
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).json.plan.id, 'ciudadano');
    assert.equal(ctx.platform.mpBillingService.readVerifiedLedger().integrity.ok, true);
  } finally { await ctx.close(); }
});

await test('C12', 'C', 'Respuesta S2S inconsistente (mp_payment_id distinto al data.id) es rechazada sin activar', async () => {
  const ctx = await createIsolatedPlatform({ mpServerClient: { async fetchPayment() { return { mp_payment_id: 'pay_OTHER', subscription_id: subIdC12, external_reference: 'ref_c12', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() }; } } });
  let subIdC12 = '';
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C12', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c12@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C12' });
    subIdC12 = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c12' }).id;
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_expected', requestId: 'req-c12', ts });
    const r = await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_expected', { headers: { 'x-request-id': 'req-c12', 'x-signature': sig }, body: { type: 'payment', data: { id: 'pay_expected' } } });
    assert.equal(r.json.s2s_outcome, 'rejected_inconsistent_id');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).json.plan.id, 'ciudadano');
  } finally { await ctx.close(); }
});

await test('C13', 'C', 'Discrepancias de importe, moneda, entorno o external_reference nunca activan el plan', async () => {
  let nextPay = null;
  const ctx = await createIsolatedPlatform({ mpServerClient: { async fetchPayment() { return nextPay; } } });
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C13', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c13@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C13' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c13' });
    const ts = Math.floor(Date.now() / 1000);
    const cases = [
      { id: 'p_amt', obj: { mp_payment_id: 'p_amt', subscription_id: sub.id, external_reference: 'ref_c13', currency_id: 'ARS', transaction_amount: 100, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() } },
      { id: 'p_cur', obj: { mp_payment_id: 'p_cur', subscription_id: sub.id, external_reference: 'ref_c13', currency_id: 'USD', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() } },
      { id: 'p_env', obj: { mp_payment_id: 'p_env', env: 'production', subscription_id: sub.id, external_reference: 'ref_c13', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() } },
      { id: 'p_ref', obj: { mp_payment_id: 'p_ref', subscription_id: sub.id, external_reference: 'ref_OTRA', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() } }
    ];
    for (const c of cases) {
      nextPay = c.obj;
      const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: c.id, requestId: 'req-' + c.id, ts });
      const r = await ctx.req('POST', `/api/webhooks/mercadopago?data.id=${c.id}`, { headers: { 'x-request-id': 'req-' + c.id, 'x-signature': sig }, body: { type: 'payment', data: { id: c.id } } });
      assert.ok(r.json.s2s_outcome !== 'processed', `case ${c.id} must not activate`);
    }
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).json.plan.id, 'ciudadano');
  } finally { await ctx.close(); }
});

await test('C14', 'C', 'back_url falsa y payload webhook aprobado sin S2S jamás activan planes', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org C14', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'c14@t.local', 'org_admin');
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa C14' });
    ctx.platform.mpBillingService.registerPendingSubscription({ org_id: org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_c14' });
    await ctx.req('GET', `/api/platform/status?status=approved&collection_status=approved&preapproval_id=fake`);
    const ts = Math.floor(Date.now() / 1000);
    const sig = signWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_c14', requestId: 'req-c14', ts });
    await ctx.req('POST', '/api/webhooks/mercadopago?data.id=pay_c14', { headers: { 'x-request-id': 'req-c14', 'x-signature': sig }, body: { type: 'payment', data: { id: 'pay_c14' }, status: 'approved', plan: 'enterprise', amount: 15000 } });
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).json.plan.id, 'ciudadano');
  } finally { await ctx.close(); }
});

/* ========================================================================
   BLOQUE D — CONCILIACIÓN Y RECUPERACIÓN (10 casos individuales)
   ======================================================================== */
await test('D01', 'D', 'Caída antes de escribir el libro preserva estado y cadena intactos', () => {
  const dir = makeTmpDir();
  try {
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled' });
    svc.initializeLedger({ actor: 'd01' });
    const prev = fs.readFileSync(svc.ledgerPath, 'utf8');
    assert.throws(() => svc.registerPendingSubscription({ org_id: '', plan_id: 'professional', billing_cycle: 'monthly' }));
    assert.equal(fs.readFileSync(svc.ledgerPath, 'utf8'), prev);
  } finally { rmSafe(dir); }
});

await test('D02', 'D', 'Caída después de escribir el libro / durante proyección deja verdad en mp_ledger', () => {
  const dir = makeTmpDir();
  try {
    let crash = false;
    const svc = createMpBillingService({ storeDir: dir, mpEnv: 'disabled', onAfterLedgerCommit() { if (crash) throw new Error('crash'); } });
    svc.initializeLedger({ actor: 'd02' });
    svc.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa D02' });
    const sub = svc.registerPendingSubscription({ org_id: 'o_d02', plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_d02' });
    crash = true;
    assert.throws(() => svc.applyVerifiedPaymentEvent({ mp_payment_id: 'p_d02', subscription_id: sub.id, external_reference: 'ref_d02', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'approved', mp_status_detail: 'accredited', date_approved: new Date().toISOString() }), /crash/);
    assert.equal(svc.readVerifiedLedger().ledger.mp_subscriptions[0].status, 'active');
  } finally { rmSafe(dir); }
});

await test('D03', 'D', 'Reconciliación repetida es idempotente y mantiene la misma secuencia del libro', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D03', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd03@t.local', 'org_admin');
    ctx.seedActiveSub(org.id, { paymentId: 'p_d03', extRef: 'ref_d03' });
    const seqBefore = ctx.platform.mpBillingService.readVerifiedLedger().ledger.seq;
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: adm.token, body: {} })).status, 200);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: adm.token, body: {} })).status, 200);
    assert.equal(ctx.platform.mpBillingService.readVerifiedLedger().ledger.seq, seqBefore);
  } finally { await ctx.close(); }
});

await test('D04', 'D', 'Restore de backup antiguo reconstruye proyección y preserva mp_ledger.json', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D04', 'ciudadano');
    const bkp = (await ctx.req('POST', '/api/owner/backups/export', { token: o })).json.bundle;
    ctx.seedActiveSub(org.id, { paymentId: 'p_d04', extRef: 'ref_d04' });
    const ledgerBefore = fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8');
    const r = await ctx.req('POST', '/api/owner/backups/restore', { token: o, body: { bundle: bkp } });
    assert.equal(r.status, 200);
    assert.equal(fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8'), ledgerBefore);
    assert.equal(ctx.platform.loadState().orgs.find((x) => x.id === org.id).plan, 'professional');
  } finally { await ctx.close(); }
});

await test('D05', 'D', 'Rollback de snapshot preserva mp_ledger.json y no revierte pagos ni revocaciones', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D05', 'ciudadano');
    const { sub } = ctx.seedActiveSub(org.id, { paymentId: 'p_d05', extRef: 'ref_d05' });
    const bkp = (await ctx.req('POST', '/api/owner/backups/export', { token: o })).json.bundle;
    const res = await ctx.req('POST', '/api/owner/backups/restore', { token: o, body: { bundle: bkp } });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({ mp_payment_id: 'p_d05', subscription_id: sub.id, external_reference: 'ref_d05', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded' });
    const ledgerSnap = fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8');
    assert.equal((await ctx.req('POST', '/api/owner/backups/rollback', { token: o, body: { rollback_id: res.json.rollback_id } })).status, 200);
    assert.equal(fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8'), ledgerSnap);
    assert.equal(ctx.platform.loadState().orgs.find((x) => x.id === org.id).subscription_status, 'suspended');
  } finally { await ctx.close(); }
});

await test('D06', 'D', 'Pago reembolsado antes de restore no se reactiva al restaurar backup previo', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D06', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd06@t.local', 'org_admin');
    const { sub } = ctx.seedActiveSub(org.id, { paymentId: 'p_d06', extRef: 'ref_d06' });
    const bkp = (await ctx.req('POST', '/api/owner/backups/export', { token: o })).json.bundle;
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({ mp_payment_id: 'p_d06', subscription_id: sub.id, external_reference: 'ref_d06', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded' });
    await ctx.req('POST', '/api/owner/backups/restore', { token: o, body: { bundle: bkp } });
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/dossiers`, { token: adm.token, body: { titulo: 'Bloqueado' } })).status, 403);
  } finally { await ctx.close(); }
});

await test('D07', 'D', 'Contracargo antes de restore no se reactiva al restaurar backup previo', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D07', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd07@t.local', 'org_admin');
    const { sub } = ctx.seedActiveSub(org.id, { paymentId: 'p_d07', extRef: 'ref_d07' });
    const bkp = (await ctx.req('POST', '/api/owner/backups/export', { token: o })).json.bundle;
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({ mp_payment_id: 'p_d07', subscription_id: sub.id, external_reference: 'ref_d07', currency_id: 'ARS', transaction_amount: 15000, mp_status: 'charged_back', mp_status_detail: 'in_process' });
    await ctx.req('POST', '/api/owner/backups/restore', { token: o, body: { bundle: bkp } });
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token })).status, 403);
  } finally { await ctx.close(); }
});

await test('D08', 'D', 'Proyección atrasada en platform_state dispara lectura autoritativa y reconciliación', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D08', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd08@t.local', 'org_admin');
    const { sub } = ctx.seedActiveSub(org.id, { paymentId: 'p_d08', extRef: 'ref_d08' });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({ mp_payment_id: 'p_d08', subscription_id: sub.id, external_reference: 'ref_d08', currency_id: 'ARS', transaction_amount: 15000, transaction_amount_refunded: 15000, mp_status: 'refunded', mp_status_detail: 'refunded' });
    ctx.platform.updateState((st) => {
      const target = st.orgs.find((x) => x.id === org.id);
      target.plan = 'enterprise';
      target.subscription_status = 'active';
      target.billing_ledger_seq = 0;
    });
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/dossiers`, { token: adm.token, body: { titulo: 'Deny' } })).status, 403);
    assert.equal(ctx.platform.loadState().orgs.find((x) => x.id === org.id).subscription_status, 'suspended');
  } finally { await ctx.close(); }
});

await test('D09', 'D', 'Libro corrupto bloquea privilegios pagos y preserva exportación (fail-closed)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D09', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd09@t.local', 'org_admin');
    ctx.seedActiveSub(org.id, { paymentId: 'p_d09', extRef: 'ref_d09' });
    fs.writeFileSync(ctx.platform.mpBillingService.ledgerPath, 'NOT JSON', 'utf8');
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/dossiers`, { token: adm.token, body: { titulo: 'Fail' } })).status, 403);
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/export`, { token: adm.token })).status, 200);
  } finally { await ctx.close(); }
});

await test('D10', 'D', 'Ancla externa incompatible o libro ausente con ancla previa aplica fail-closed', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org D10', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 'd10@t.local', 'org_admin');
    ctx.seedActiveSub(org.id, { paymentId: 'p_d10', extRef: 'ref_d10' });
    fs.unlinkSync(ctx.platform.mpBillingService.ledgerPath);
    const ws = await ctx.req('GET', `/api/orgs/${org.id}/workspace`, { token: adm.token });
    assert.equal(ws.status, 403);
    assert.equal(ws.json.code, 'LEDGER_INTEGRITY_ERROR');
  } finally { await ctx.close(); }
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`\nRESUMEN mp_billing_stage3_acceptance: total=${results.length}, passed=${passed}, failed=${failed}`);
if (failed > 0) process.exit(1);
