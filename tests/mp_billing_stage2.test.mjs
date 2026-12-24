/* ===== NEWAR · Suite de integración Macro-Prompt 6 — Etapa 2 =====
   Verifica las 12 pruebas mínimas de integración HTTP, autorización, webhooks HMAC,
   backups/restore/rollback y protección estática de server.js en entornos temporales aislados. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');
const ownerSecurity = require('../owner_security.js');
const { createAuthService } = require('../auth_service.js');

const WEBHOOK_SECRET = crypto.randomBytes(24).toString('hex');
const MFA_KEY = crypto.randomBytes(32).toString('hex');
const OWNER_EMAIL = 'owner.s2@test.local';
const OWNER_PASS = 'Str0ng!Owner#Pass99';

function makeTmpDir(prefix = 'newar-mp-s2-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function rmSafe(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}

function signMpWebhook({ secret, dataId, requestId, ts }) {
  const manifest = `id:${String(dataId).toLowerCase()};request-id:${requestId};ts:${ts};`;
  const v1 = crypto.createHmac('sha256', secret).update(manifest, 'utf8').digest('hex');
  return `ts=${ts},v1=${v1}`;
}

async function startTestPlatform(options = {}) {
  const storeDir = makeTmpDir();
  const rootDir = path.resolve('.');
  const fetchCalls = [];
  const origFetch = globalThis.fetch;

  const platform = createPlatformService({
    rootDir,
    storeDir,
    mpEnv: 'disabled',
    ownerMfaKey: MFA_KEY,
    mpWebhookSecret: options.mpWebhookSecret !== undefined ? options.mpWebhookSecret : WEBHOOK_SECRET,
    mpServerClient: options.mpServerClient || null
  });
  platform.mpBillingService.initializeLedger({ actor: 's2_test_init' });

  // Bootstrap OWNER + MFA directamente en el almacén temporal de pruebas (nunca toca .newar-store real)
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
      nombre: 'Owner Test S2',
      salt: pwd.salt,
      hash: pwd.hash,
      kdf: pwd.kdf,
      pepperMode: pwd.pepperMode,
      claimed_at: new Date().toISOString()
    };
    st.owner_mfa = {
      enabled: true,
      secret_enc: ownerSecurity.encryptMfaSecret(totpSecret, storeDir, MFA_KEY),
      pending_secret_enc: null,
      pending_created_at: null,
      last_totp_step: null,
      recovery_codes: [],
      enrolled_at: new Date().toISOString(),
      rotated_at: null
    };
  });

  const app = express();
  platform.attachToExpress(app, express);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function reqJson(method, urlPath, { token, body, headers } = {}) {
    const hdrs = Object.assign({}, headers || {});
    if (token) hdrs.Authorization = `Bearer ${token}`;
    if (body !== undefined) hdrs['Content-Type'] = 'application/json';
    const res = await origFetch(`${baseUrl}${urlPath}`, {
      method,
      headers: hdrs,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    return { status: res.status, text, json };
  }

  function currentTotp(offsetSteps = 0) {
    const step = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS) + offsetSteps;
    return ownerSecurity.computeTotp(totpSecret, step);
  }

  async function loginOwner({ withMfa = true, totpOffset = 0 } = {}) {
    const body = { kind: 'owner', email: OWNER_EMAIL, password: OWNER_PASS };
    if (withMfa) body.totp_code = currentTotp(totpOffset);
    const r = await reqJson('POST', '/api/auth/login', { body });
    assert.equal(r.status, 200, `owner login failed: ${r.text}`);
    return r.json.token;
  }

  async function createOrgAndUser(ownerToken, { orgName, plan, role, email, password }) {
    const orgRes = await reqJson('POST', '/api/owner/orgs', {
      token: ownerToken,
      body: { nombre: orgName, plan: plan || 'institutional', subscription_status: 'active', motivo: 'Alta prueba Etapa 2' }
    });
    assert.equal(orgRes.status, 201, `org create failed: ${orgRes.text}`);
    const org = orgRes.json.org;
    const usrRes = await reqJson('POST', '/api/owner/users', {
      token: ownerToken,
      body: { email, nombre: email.split('@')[0], role, org_id: org.id, password }
    });
    assert.equal(usrRes.status, 201, `user create failed: ${usrRes.text}`);
    const loginRes = await reqJson('POST', '/api/auth/login', {
      body: { kind: 'client', email, password }
    });
    assert.equal(loginRes.status, 200, `client login failed: ${loginRes.text}`);
    return { org, user: usrRes.json.user, token: loginRes.json.token };
  }

  function expireOwnerReauth(token) {
    const digest = crypto.createHash('sha256').update(token).digest('hex');
    platform.updateState((st) => {
      const s = st.auth_sessions.find((x) => x.digest === digest);
      if (s) s.reauth_at = Date.now() - ownerSecurity.OWNER_REAUTH_MAX_MS - 10000;
    });
  }

  return {
    storeDir,
    platform,
    server,
    baseUrl,
    reqJson,
    loginOwner,
    createOrgAndUser,
    expireOwnerReauth,
    currentTotp,
    fetchCalls,
    async close() {
      await new Promise((resolve) => server.close(() => resolve()));
      rmSafe(storeDir);
    }
  };
}

let passed = 0;
let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    passed += 1;
    console.log(`PASS ${String(passed).padStart(2, '0')} · ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`FAIL · ${name}`);
    console.error(err && err.stack ? err.stack : err);
  }
}

await check('01-02-04. Aislamiento cross-org (403), permisos de rol (403), tamper de importe/plan (403) y PRICE_NOT_CONFIGURED (409)', async () => {
  const ctx = await startTestPlatform();
  try {
    const ownerToken = await ctx.loginOwner();
    const orgA = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Alfa', plan: 'professional', role: 'org_admin', email: 'admin.a@test.local', password: 'Password!123' });
    const memberA = await ctx.reqJson('POST', '/api/owner/users', { token: ownerToken, body: { email: 'user.a@test.local', nombre: 'User A', role: 'usuario', org_id: orgA.org.id, password: 'Password!123' } });
    assert.equal(memberA.status, 201);
    const loginUserA = await ctx.reqJson('POST', '/api/auth/login', { body: { kind: 'client', email: 'user.a@test.local', password: 'Password!123' } });
    const userAToken = loginUserA.json.token;

    const orgB = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Beta', plan: 'professional', role: 'org_admin', email: 'admin.b@test.local', password: 'Password!123' });

    // Cross-org (1): Org A intentando leer/crear/cancelar facturación de Org B => 403 CROSS_ORG_DENIED
    const xRead = await ctx.reqJson('GET', `/api/orgs/${orgB.org.id}/billing/status`, { token: orgA.token });
    assert.equal(xRead.status, 403);
    assert.equal(xRead.json.code, 'CROSS_ORG_DENIED');
    const xCreate = await ctx.reqJson('POST', `/api/orgs/${orgB.org.id}/billing/subscriptions`, { token: orgA.token, body: { requested_plan_id: 'professional', billing_cycle: 'monthly' } });
    assert.equal(xCreate.status, 403);
    const xCancel = await ctx.reqJson('POST', `/api/orgs/${orgB.org.id}/billing/subscriptions/cancel`, { token: orgA.token, body: {} });
    assert.equal(xCancel.status, 403);

    // Rol insuficiente (2): usuario común de Org A no puede crear, cancelar ni reconciliar ni leer billing
    assert.equal((await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/billing/status`, { token: userAToken })).status, 403);
    assert.equal((await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/subscriptions`, { token: userAToken, body: { requested_plan_id: 'professional', billing_cycle: 'monthly' } })).status, 403);
    assert.equal((await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/subscriptions/cancel`, { token: userAToken, body: {} })).status, 403);
    assert.equal((await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/reconcile`, { token: userAToken, body: {} })).status, 403);

    // Manipulación desde navegador (4): amount/plan/currency/mp_status/subscription_status => 403 PLAN_TAMPER_FORBIDDEN
    for (const badBody of [
      { requested_plan_id: 'enterprise', billing_cycle: 'monthly', amount_ars: 1 },
      { requested_plan_id: 'enterprise', billing_cycle: 'monthly', transaction_amount: 1 },
      { requested_plan_id: 'enterprise', billing_cycle: 'monthly', currency_id: 'USD' },
      { plan: 'enterprise', billing_cycle: 'monthly' },
      { requested_plan_id: 'enterprise', billing_cycle: 'monthly', mp_status: 'approved' },
      { requested_plan_id: 'enterprise', billing_cycle: 'monthly', subscription_status: 'active' }
    ]) {
      const tamp = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/subscriptions`, { token: orgA.token, body: badBody });
      assert.equal(tamp.status, 403, `expected 403 tamper for ${JSON.stringify(badBody)}, got ${tamp.status}`);
      assert.equal(tamp.json.code, 'PLAN_TAMPER_FORBIDDEN');
    }

    // Sin tarifas configuradas => 409 PRICE_NOT_CONFIGURED
    const noPrice = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/subscriptions`, {
      token: orgA.token,
      body: { requested_plan_id: 'professional', billing_cycle: 'monthly' }
    });
    assert.equal(noPrice.status, 409);
    assert.equal(noPrice.json.code, 'PRICE_NOT_CONFIGURED');
  } finally {
    await ctx.close();
  }
});

await check('03-10. Rutas OWNER exigen MFA + reautenticación reciente; modo disabled no realiza llamadas de red ni activa plan pendiente', async () => {
  const ctx = await startTestPlatform();
  try {
    const ownerToken = await ctx.loginOwner();
    const orgA = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Disabled', plan: 'ciudadano', role: 'org_admin', email: 'adm.dis@test.local', password: 'Password!123' });

    // No-OWNER recibe 403 en rutas OWNER de facturación
    assert.equal((await ctx.reqJson('GET', '/api/owner/billing/tariffs', { token: orgA.token })).status, 403);
    assert.equal((await ctx.reqJson('PUT', '/api/owner/billing/tariffs', { token: orgA.token, body: { plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, motivo: 'Ataque cliente' } })).status, 403);

    // OWNER con reauth expirado recibe 403 REAUTH_REQUIRED incluso en GET tarifas
    ctx.expireOwnerReauth(ownerToken);
    const expiredGet = await ctx.reqJson('GET', '/api/owner/billing/tariffs', { token: ownerToken });
    assert.equal(expiredGet.status, 403);
    assert.equal(expiredGet.json.code, 'REAUTH_REQUIRED');
    const expiredPut = await ctx.reqJson('PUT', '/api/owner/billing/tariffs', { token: ownerToken, body: { plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, motivo: 'Sin reauth' } });
    assert.equal(expiredPut.status, 403);
    assert.equal(expiredPut.json.code, 'REAUTH_REQUIRED');

    // Reautenticar OWNER con paso TOTP distinto (+1)
    const reauth = await ctx.reqJson('POST', '/api/owner/reauth', {
      token: ownerToken,
      body: { password: OWNER_PASS, totp_code: ctx.currentTotp(1) }
    });
    assert.equal(reauth.status, 200);

    // Configurar tarifa válida ARS
    const setRes = await ctx.reqJson('PUT', '/api/owner/billing/tariffs', {
      token: ownerToken,
      body: { plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 18000, enabled: true, motivo: 'Tarifa prueba Etapa 2' }
    });
    assert.equal(setRes.status, 200);
    assert.equal(setRes.json.tariff.amount_ars, 18000);

    // Crear intención pendiente en MP_ENV=disabled: sin llamadas de red y sin activar el plan
    const origFetch = globalThis.fetch;
    let outboundCalls = 0;
    globalThis.fetch = async (url, init) => {
      if (!String(url).startsWith(ctx.baseUrl)) outboundCalls += 1;
      return origFetch(url, init);
    };
    try {
      const subRes = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/billing/subscriptions`, {
        token: orgA.token,
        body: { requested_plan_id: 'professional', billing_cycle: 'monthly' }
      });
      assert.equal(subRes.status, 201);
      assert.equal(subRes.json.env, 'disabled');
      assert.equal(subRes.json.external_request_sent, false);
      assert.equal(subRes.json.subscription.status, 'pending');
      assert.equal(outboundCalls, 0);

      // El plan de la org NO se elevó a professional por crear la suscripción pendiente
      const ws = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token });
      assert.equal(ws.status, 200);
      assert.equal(ws.json.plan.id, 'ciudadano');
      const deniedWrite = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/dossiers`, { token: orgA.token, body: { titulo: 'Intento sin pago' } });
      assert.equal(deniedWrite.status, 403);
    } finally {
      globalThis.fetch = origFetch;
    }

    // Cancelación IDOR bloqueada desde otra organización
    const orgB = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Ajena', plan: 'ciudadano', role: 'org_admin', email: 'adm.ajena@test.local', password: 'Password!123' });
    const subStatusA = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/billing/status`, { token: orgA.token });
    const subIdA = subStatusA.json.subscriptions[0].id;
    const idorCancel = await ctx.reqJson('POST', `/api/orgs/${orgB.org.id}/billing/subscriptions/cancel`, {
      token: orgB.token,
      body: { subscription_id: subIdA }
    });
    assert.equal(idorCancel.status, 403);
    assert.equal(idorCancel.json.code, 'CROSS_ORG_DENIED');
  } finally {
    await ctx.close();
  }
});

await check('05-06. Libro desfasado reconcilia automáticamente y libro corrupto aplica fail-closed (preservando exportación)', async () => {
  const ctx = await startTestPlatform();
  try {
    const ownerToken = await ctx.loginOwner();
    const orgA = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Sync', plan: 'ciudadano', role: 'org_admin', email: 'adm.sync@test.local', password: 'Password!123' });

    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 20000, enabled: true, actor: 'owner', motivo: 'Test sync' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: orgA.org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_sync_1' });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_sync_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 20000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: new Date().toISOString()
    });

    // Ahora simular desfase: alguien alteró platform_state.json a un estado viejo (ciudadano/seq=0), o reembolsó en el libro sin proyectar
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_sync_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 20000,
      transaction_amount_refunded: 20000,
      mp_status: 'refunded',
      mp_status_detail: 'refunded',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    // Forzar manualmente una proyección falsa/vieja en platform_state.json intentando engañar a authz
    ctx.platform.updateState((st) => {
      const o = st.orgs.find((x) => x.id === orgA.org.id);
      o.plan = 'enterprise';
      o.subscription_status = 'active';
      o.billing_ledger_seq = 1;
    });

    // authz_service NO confía en platform_state.json: lee el libro, ve suspended, niega escritura/lectura y reconcilia!
    const writeBlocked = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/dossiers`, { token: orgA.token, body: { titulo: 'No debe crearse' } });
    assert.equal(writeBlocked.status, 403);
    assert.equal(writeBlocked.json.code, 'SUBSCRIPTION_INACTIVE');
    const wsBlocked = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token });
    assert.equal(wsBlocked.status, 403);
    // Exportación de preservación SÍ permitida
    const expOk = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/export`, { token: orgA.token });
    assert.equal(expOk.status, 200);
    // Verificar que reconciliación corrigió platform_state.json
    const afterSt = ctx.platform.loadState();
    const afterOrg = afterSt.orgs.find((x) => x.id === orgA.org.id);
    assert.equal(afterOrg.subscription_status, 'suspended');
    assert.equal(afterOrg.plan, 'ciudadano');

    // (6) Corromper mp_ledger.json => fail-closed en lectura/escritura/workspace/billing manage, exportación preservada
    fs.writeFileSync(ctx.platform.mpBillingService.ledgerPath, '{ BROKEN LEDGER', 'utf8');
    const wsCorrupt = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token });
    assert.equal(wsCorrupt.status, 403);
    assert.equal(wsCorrupt.json.code, 'LEDGER_INTEGRITY_ERROR');
    const dosCorrupt = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/dossiers`, { token: orgA.token, body: { titulo: 'Bloqueado' } });
    assert.equal(dosCorrupt.status, 403);
    assert.equal(dosCorrupt.json.code, 'LEDGER_INTEGRITY_ERROR');
    const billingStatus = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/billing/status`, { token: orgA.token });
    assert.equal(billingStatus.json.fail_closed, true);
    assert.equal(billingStatus.json.integrity_ok, false);
    const expCorrupt = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/export`, { token: orgA.token });
    assert.equal(expCorrupt.status, 200);
  } finally {
    await ctx.close();
  }
});

await check('07. Restore y rollback de platform_state.json preservan mp_ledger.json y no reactivan planes reembolsados', async () => {
  const ctx = await startTestPlatform();
  try {
    const ownerToken = await ctx.loginOwner();
    const orgA = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Restore', plan: 'ciudadano', role: 'org_admin', email: 'adm.res@test.local', password: 'Password!123' });

    ctx.platform.mpBillingService.setTariff({ plan_id: 'enterprise', billing_cycle: 'monthly', amount_ars: 50000, enabled: true, actor: 'owner', motivo: 'Tarifa restore' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: orgA.org.id, plan_id: 'enterprise', billing_cycle: 'monthly', external_reference: 'ref_res_1' });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_res_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 50000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: new Date().toISOString()
    });

    // Exportar backup cuando la org estaba activa en Enterprise
    const expBackup = await ctx.reqJson('POST', '/api/owner/backups/export', { token: ownerToken });
    assert.equal(expBackup.status, 200);
    const oldBundle = expBackup.json.bundle;

    // Ahora reembolsar totalmente en el libro financiero -> org suspendida
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_res_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 50000,
      transaction_amount_refunded: 50000,
      mp_status: 'refunded',
      mp_status_detail: 'refunded',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    const ledgerBytesBeforeRestore = fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8');

    // Restaurar backup viejo (Enterprise/active): mp_ledger.json NO se toca y org sigue suspendida!
    const restoreRes = await ctx.reqJson('POST', '/api/owner/backups/restore', { token: ownerToken, body: { bundle: oldBundle } });
    assert.equal(restoreRes.status, 200);
    assert.equal(restoreRes.json.ledger_preserved, true);
    assert.equal(fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8'), ledgerBytesBeforeRestore);

    const orgAfterRestore = ctx.platform.loadState().orgs.find((o) => o.id === orgA.org.id);
    assert.equal(orgAfterRestore.subscription_status, 'suspended');
    assert.equal(orgAfterRestore.plan, 'ciudadano');
    const writeAfterRestore = await ctx.reqJson('POST', `/api/orgs/${orgA.org.id}/dossiers`, { token: orgA.token, body: { titulo: 'Intento post restore' } });
    assert.equal(writeAfterRestore.status, 403);

    // Rollback también preserva mp_ledger.json y mantiene suspendida la org
    const rollbackRes = await ctx.reqJson('POST', '/api/owner/backups/rollback', { token: ownerToken, body: { rollback_id: restoreRes.json.rollback_id } });
    assert.equal(rollbackRes.status, 200);
    assert.equal(rollbackRes.json.ledger_preserved, true);
    assert.equal(fs.readFileSync(ctx.platform.mpBillingService.ledgerPath, 'utf8'), ledgerBytesBeforeRestore);
    assert.equal(ctx.platform.loadState().orgs.find((o) => o.id === orgA.org.id).subscription_status, 'suspended');
  } finally {
    await ctx.close();
  }
});

await check('08-09. Webhook HMAC inválido/expirado/duplicado/tardío, S2S mock y back_url falsa no activan planes', async () => {
  const mockPayments = new Map();
  const ctx = await startTestPlatform({
    mpServerClient: {
      async fetchPayment(id) { return mockPayments.get(id) || null; }
    }
  });
  try {
    const ownerToken = await ctx.loginOwner();
    const orgA = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org WH', plan: 'ciudadano', role: 'org_admin', email: 'adm.wh@test.local', password: 'Password!123' });

    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa webhook' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: orgA.org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_wh_1' });

    // (9) back_url falsa en query params jamás activa un plan
    await ctx.reqJson('GET', `/api/platform/status?status=approved&collection_status=approved&preapproval_id=fake_123&org_id=${orgA.org.id}`);
    const wsBack = await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token });
    assert.equal(wsBack.json.plan.id, 'ciudadano');

    const nowSec = Math.floor(Date.now() / 1000);
    // Firma ausente => 401
    assert.equal((await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_wh_1', { body: { type: 'payment', data: { id: 'pay_wh_1' }, status: 'approved' } })).status, 401);
    // Firma inválida => 401
    const badSig = await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_wh_1', {
      headers: { 'x-request-id': 'req-bad', 'x-signature': `ts=${nowSec},v1=${'a'.repeat(64)}` },
      body: { type: 'payment', data: { id: 'pay_wh_1' }, status: 'approved' }
    });
    assert.equal(badSig.status, 401);
    assert.equal(badSig.json.reason, 'signature_mismatch');

    // Firma expirada (> 300s) => 401
    const oldTs = nowSec - 600;
    const expSig = await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_wh_1', {
      headers: { 'x-request-id': 'req-old', 'x-signature': signMpWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_wh_1', requestId: 'req-old', ts: oldTs }) },
      body: { type: 'payment', data: { id: 'pay_wh_1' } }
    });
    assert.equal(expSig.status, 401);
    assert.equal(expSig.json.reason, 'signature_expired');

    // Firma válida pero SIN respuesta S2S verificada: body dice "approved" => NO activa plan!
    const validSigNoS2S = signMpWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_fake_body', requestId: 'req-nos2s', ts: nowSec });
    const whNoS2S = await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_fake_body', {
      headers: { 'x-request-id': 'req-nos2s', 'x-signature': validSigNoS2S },
      body: { type: 'payment', action: 'payment.created', data: { id: 'pay_fake_body' }, status: 'approved', plan: 'enterprise' }
    });
    assert.equal(whNoS2S.status, 200);
    assert.equal((await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token })).json.plan.id, 'ciudadano');

    // Firma válida CON mock S2S que devuelve pago verificado => activa professional; duplicado => duplicate: true sin extender dos veces
    mockPayments.set('pay_wh_1', {
      mp_payment_id: 'pay_wh_1',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: new Date().toISOString(),
      date_last_updated: new Date().toISOString()
    });
    const sigOk = signMpWebhook({ secret: WEBHOOK_SECRET, dataId: 'pay_wh_1', requestId: 'req-ok-1', ts: nowSec });
    const wh1 = await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_wh_1', {
      headers: { 'x-request-id': 'req-ok-1', 'x-signature': sigOk },
      body: { type: 'payment', action: 'payment.created', data: { id: 'pay_wh_1' } }
    });
    assert.equal(wh1.status, 200);
    assert.equal(wh1.json.s2s_outcome, 'processed');
    assert.equal((await ctx.reqJson('GET', `/api/orgs/${orgA.org.id}/workspace`, { token: orgA.token })).json.plan.id, 'professional');

    const whDup = await ctx.reqJson('POST', '/api/webhooks/mercadopago?data.id=pay_wh_1', {
      headers: { 'x-request-id': 'req-ok-1', 'x-signature': sigOk },
      body: { type: 'payment', action: 'payment.created', data: { id: 'pay_wh_1' } }
    });
    assert.equal(whDup.status, 200);
    assert.equal(whDup.json.duplicate, true);
  } finally {
    await ctx.close();
  }
});

await check('11. server.js bloquea archivos internos, backups, locks, codificación URL y traversal (404)', async () => {
  const app = require('../server.js');
  const srv = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const port = srv.address().port;
    const base = `http://127.0.0.1:${port}`;
    const pathsToBlock = [
      '/mp_billing_service.js',
      '/%6dp_billing_service.js',
      '/platform_server.js',
      '/auth_service.js',
      '/authz_service.js',
      '/owner_security.js',
      '/server.js',
      '/package.json',
      '/.env',
      '/.env.example',
      '/.newar-store/mp_ledger.json',
      '/.newar-store/platform_state.json',
      '/.newar-store/.mp_ledger.lock',
      '/%2enewar-store/mp_ledger.json',
      '/%252enewar-store/mp_ledger.json',
      '/scripts/../mp_billing_service.js',
      '/backups/test.json',
      '/..%2fmp_billing_service.js',
      '/.newar-store%5cmp_ledger.json'
    ];
    for (const p of pathsToBlock) {
      const res = await fetch(`${base}${p}`);
      assert.equal(res.status, 404, `Expected 404 for ${p}, got ${res.status}`);
    }
  } finally {
    await new Promise((resolve) => srv.close(() => resolve()));
  }
});

await check('12. Asignación manual OWNER y resolución auditada de reembolsos/contracargos preservando historial financiero', async () => {
  const ctx = await startTestPlatform();
  try {
    const ownerToken = await ctx.loginOwner();
    // Asignación manual tradicional sin Mercado Pago sigue operando sin fricción
    const orgManual = await ctx.createOrgAndUser(ownerToken, { orgName: 'Org Manual', plan: 'institutional', role: 'org_admin', email: 'adm.man@test.local', password: 'Password!123' });
    const dosManual = await ctx.reqJson('POST', `/api/orgs/${orgManual.org.id}/dossiers`, { token: orgManual.token, body: { titulo: 'Dossier Manual OK' } });
    assert.equal(dosManual.status, 201);

    // Probar resolución manual OWNER de reembolso parcial y contracargo preservando historial
    ctx.platform.mpBillingService.setTariff({ plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 15000, enabled: true, actor: 'owner', motivo: 'Tarifa resolución' });
    const sub = ctx.platform.mpBillingService.registerPendingSubscription({ org_id: orgManual.org.id, plan_id: 'professional', billing_cycle: 'monthly', external_reference: 'ref_man_res' });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_man_res',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      date_approved: new Date().toISOString()
    });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_man_res',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 4000,
      mp_status: 'approved',
      mp_status_detail: 'partially_refunded',
      date_last_updated: new Date(Date.now() + 1000).toISOString()
    });
    const rRes = await ctx.reqJson('POST', '/api/owner/billing/refunds/pay_man_res/resolve', {
      token: ownerToken,
      body: { resolution: 'keep_active', motivo: 'Reembolso parcial bonificado con soporte comercial.' }
    });
    assert.equal(rRes.status, 200);

    // Agregar contracargo y verificar resolución conservando ambos registros en el libro
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: 'pay_man_res',
      subscription_id: sub.id,
      external_reference: sub.external_reference,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 4000,
      mp_status: 'charged_back',
      mp_status_detail: 'in_process',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    const cRes = await ctx.reqJson('POST', '/api/owner/billing/chargebacks/pay_man_res/resolve', {
      token: ownerToken,
      body: { resolution: 'confirm_suspended', motivo: 'Contracargo abierto pendiente de resolución bancaria.' }
    });
    assert.equal(cRes.status, 200);
    assert.equal(cRes.json.result.subscription.status, 'suspended');

    const ledger = ctx.platform.mpBillingService.readVerifiedLedger().ledger;
    assert.equal(ledger.mp_refunds.length, 1);
    assert.equal(ledger.mp_chargebacks.length, 1);
    assert.equal(ledger.mp_refunds[0].review_status, 'resolved_keep_active');
    assert.equal(ledger.mp_chargebacks[0].review_status, 'resolved_confirm_suspended');
  } finally {
    await ctx.close();
  }
});

console.log(`\nRESUMEN mp_billing_stage2: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
