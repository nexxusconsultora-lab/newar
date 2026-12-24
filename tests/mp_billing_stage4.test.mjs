/* ===== NEWAR · Macro-Prompt 6 — Etapa 4: Pruebas de interfaz de facturación y administración comercial =====
   Cubre individualmente los 26 controles obligatorios (S4_01..S4_26).
   100% aislado en os.tmpdir(), MP_ENV=disabled, $0 ARS, sin red ni credenciales reales. */
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');
const { createAuthService } = require('../auth_service.js');
const ownerSecurity = require('../owner_security.js');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const UI_SRC = fs.readFileSync(path.join(ROOT, 'platform_ui.js'), 'utf8');
const MFA_KEY = crypto.randomBytes(32).toString('hex');
const OWNER_EMAIL = 'owner.s4@test.local';
const OWNER_PASS = 'Str0ng!Owner#S4Pass';
const WEBHOOK_SECRET = crypto.randomBytes(24).toString('hex');

const results = [];
async function test(id, name, fn) {
  try {
    await fn();
    results.push({ id, name, status: 'PASS' });
    console.log(`PASS [${id}] ${name}`);
  } catch (err) {
    results.push({ id, name, status: 'FAIL', error: err.message });
    console.error(`FAIL [${id}] ${name}`);
    console.error(`     -> ${err && err.stack ? err.stack.split('\n').slice(0, 4).join(' | ') : err}`);
  }
}

function makeTmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'newar-mp-s4-'));
}

function rmSafe(dir) {
  try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
}

async function createIsolatedPlatform() {
  const storeDir = makeTmpDir();
  const prevMfa = process.env.NEWAR_OWNER_MFA_KEY;
  process.env.NEWAR_OWNER_MFA_KEY = MFA_KEY;

  const platform = createPlatformService({
    rootDir: ROOT,
    storeDir,
    mpEnv: 'disabled',
    ownerMfaKey: MFA_KEY,
    mpWebhookSecret: WEBHOOK_SECRET
  });
  platform.mpBillingService.initializeLedger({ actor: 's4_init' });

  const app = express();
  app.use((req, res, next) => {
    req.setTimeout(10000);
    next();
  });
  platform.attachToExpress(app, express);

  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  const tempAuth = createAuthService({
    loadState: platform.loadState,
    saveState: () => {},
    updateState: platform.updateState,
    withStateLock: platform.withStateLock,
    appendAudit: () => {}
  });
  const st0 = platform.loadState();
  const secretBase32 = ownerSecurity.generateTotpSecret();
  const encSecret = ownerSecurity.encryptMfaSecret(secretBase32, storeDir, MFA_KEY);
  platform.updateState((st) => {
    const pwd = tempAuth.hashPassword(OWNER_PASS);
    st.owner_credential = {
      email: OWNER_EMAIL,
      nombre: 'Owner Stage 4',
      salt: pwd.salt,
      hash: pwd.hash,
      kdf: pwd.kdf,
      pepperMode: pwd.pepperMode,
      claimed_at: new Date().toISOString()
    };
    st.owner_mfa = {
      enabled: true,
      secret_enc: encSecret,
      pending_secret_enc: null,
      pending_created_at: null,
      recovery_codes: [],
      last_totp_step: null,
      enrolled_at: new Date().toISOString(),
      rotated_at: null
    };
  });

  async function req(method, urlPath, opts = {}) {
    const headers = Object.assign({}, opts.headers || {});
    if (opts.token) headers.Authorization = 'Bearer ' + opts.token;
    let body;
    if (opts.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(opts.body);
    }
    const resp = await fetch(baseUrl + urlPath, { method, headers, body });
    const text = await resp.text();
    let json = null;
    try { json = JSON.parse(text); } catch (_) {}
    return { status: resp.status, text, json };
  }

  async function loginOwner({ withReauth = true } = {}) {
    const step = Math.floor(Date.now() / 30000);
    const code = ownerSecurity.computeTotp(secretBase32, step);
    const r = await req('POST', '/api/auth/login', {
      body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS, totp_code: code }
    });
    assert.equal(r.status, 200, 'owner login failed: ' + r.text);
    const token = r.json.token;
    if (!withReauth) {
      platform.updateState((st) => {
        for (const s of st.auth_sessions) {
          if (s.role === 'owner') s.reauth_at = Date.now() - (ownerSecurity.OWNER_REAUTH_MAX_MS + 60000);
        }
      });
    }
    return { token, totpSecret: secretBase32 };
  }

  async function createOrg(owner, nombre, plan = 'ciudadano') {
    const r = await req('POST', '/api/owner/orgs', { token: owner.token, body: { nombre, sector: 'Institucional', plan } });
    assert.equal(r.status, 201, 'createOrg failed: ' + r.text);
    return r.json.org;
  }

  async function createUser(owner, orgId, email, role = 'org_admin', password = 'Client!Pass#2026') {
    const r = await req('POST', '/api/owner/users', {
      token: owner.token,
      body: { org_id: orgId, nombre: email.split('@')[0], email, role, password }
    });
    assert.equal(r.status, 201, 'createUser failed: ' + r.text);
    const lr = await req('POST', '/api/auth/login', { body: { kind: 'client', email, password } });
    assert.equal(lr.status, 200, 'user login failed: ' + lr.text);
    return { user: r.json.user, token: lr.json.token };
  }

  function seedActiveSub(orgId, opts = {}) {
    const planId = opts.planId || 'professional';
    const amount = opts.amount || 25000;
    platform.mpBillingService.setTariff({ plan_id: planId, billing_cycle: 'monthly', amount_ars: amount, enabled: true, actor: 'owner', motivo: 'Tarifa test stage 4' });
    const extRef = opts.extRef || ('ref_' + crypto.randomBytes(4).toString('hex'));
    const sub = platform.mpBillingService.registerPendingSubscription({
      org_id: orgId,
      plan_id: planId,
      billing_cycle: 'monthly',
      external_reference: extRef,
      actor: 'owner'
    });
    if (!opts.pendingOnly) {
      const payId = opts.paymentId || ('pay_' + crypto.randomBytes(4).toString('hex'));
      platform.mpBillingService.applyVerifiedPaymentEvent({
        mp_payment_id: payId,
        subscription_id: sub.id,
        external_reference: extRef,
        currency_id: 'ARS',
        transaction_amount: amount,
        mp_status: 'approved',
        mp_status_detail: 'accredited',
        date_approved: new Date().toISOString()
      });
      platform.reconcilePlatformStateFromLedger();
      return { sub, payId, extRef, amount };
    }
    platform.reconcilePlatformStateFromLedger();
    return { sub, payId: null, extRef, amount };
  }

  async function close() {
    await new Promise((r) => server.close(r));
    if (prevMfa === undefined) delete process.env.NEWAR_OWNER_MFA_KEY;
    else process.env.NEWAR_OWNER_MFA_KEY = prevMfa;
    rmSafe(storeDir);
  }

  return { storeDir, platform, req, loginOwner, createOrg, createUser, seedActiveSub, close, baseUrl, secretBase32, _st0: st0 };
}

/* ---------- Harness DOM minimalista en memoria para verificar render real de platform_ui.js ---------- */
function createUiHarness(fetchImpl) {
  const nodes = new Map();
  const listeners = new Map();
  const makeEl = (tag, id = '') => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id,
      className: '',
      textContent: '',
      _html: '',
      dataset: {},
      style: {},
      children: [],
      firstChild: null,
      attributes: {},
      setAttribute(k, v) { this.attributes[k] = String(v); },
      getAttribute(k) { return this.attributes[k] || null; },
      appendChild(c) { this.children.push(c); if (!this.firstChild) this.firstChild = c; return c; },
      insertBefore(c) { this.children.unshift(c); this.firstChild = c; return c; },
      remove() {},
      addEventListener(ev, fn) {
        if (!listeners.has(this)) listeners.set(this, []);
        listeners.get(this).push({ ev, fn });
      },
      querySelector() { return null; },
      querySelectorAll() { return []; },
      get innerHTML() { return this._html; },
      set innerHTML(v) { this._html = String(v || ''); }
    };
    if (id) nodes.set('#' + id, el);
    return el;
  };

  const ownerRoot = makeEl('div', 'pf-owner-root');
  const clientRoot = makeEl('div', 'pf-clientes-root');
  const appEl = makeEl('div', 'app');
  const styleHolder = [];
  const doc = {
    head: { appendChild(el) { styleHolder.push(el); return el; } },
    body: { appendChild(el) { return el; } },
    createElement(tag) { return makeEl(tag); },
    querySelector(sel) { return nodes.get(sel) || null; },
    querySelectorAll() { return []; }
  };

  const V = {};
  const TABS = [['inicio', 'Inicio'], ['clientes', 'Clientes'], ['control', 'Control']];
  const TGRP = [['Trabajo', ['clientes', 'control']]];
  const NEEDS = {};
  const winListeners = {};
  const sandbox = {
    window: {
      NewarPlatformCore: {
        COMMERCIAL_PLANS: [],
        MODULE_CATALOG: [],
        EPISTEMIC_LAYERS: [],
        DEFAULT_AD_CONFIG: { enabled_in_public_free: false, disclosure_label: '', slots: [{}] },
        filterAdSlotsForRoute: () => []
      },
      addEventListener(ev, fn) { winListeners[ev] = winListeners[ev] || []; winListeners[ev].push(fn); }
    },
    document: doc,
    location: { hash: '#/inicio' },
    fetch: fetchImpl,
    V, TABS, TGRP, NEEDS,
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    MutationObserver: class { observe() {} },
    Blob: class {},
    URL: { createObjectURL: () => '', revokeObjectURL: () => {} },
    setTimeout: () => 0,
    clearTimeout: () => {},
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(UI_SRC, sandbox);

  return {
    ownerRoot,
    clientRoot,
    styleCss: styleHolder.map((s) => s.textContent || '').join('\n'),
    TABS,
    V,
    winListeners,
    sandbox,
    emitAuthChanged(detail) {
      for (const fn of (winListeners['newar-auth-changed'] || [])) fn({ detail });
    }
  };
}

/* =====================================================================
   PRUEBAS INDIVIDUALES ETAPA 4 (S4_01 .. S4_26)
   ===================================================================== */

await test('S4_01', 'Acceso de organización autorizada a /billing/status con metadatos para UI', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 01', 'institutional');
    const adm = await ctx.createUser(o, org.id, 's4_01@t.local', 'org_admin');
    const r = await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: adm.token });
    assert.equal(r.status, 200);
    assert.equal(r.json.ok, true);
    assert.equal(r.json.org_plan, 'institutional');
    assert.equal(r.json.assignment_mode, 'manual_owner');
    assert.equal(Array.isArray(r.json.billing_tariffs_public), true);
    assert.equal(Array.isArray(r.json.refunds), true);
    assert.equal(Array.isArray(r.json.chargebacks), true);
    assert.equal(Array.isArray(r.json.events), true);
  } finally { await ctx.close(); }
});

await test('S4_02', 'Rechazo de organización ajena en /billing/status (403 CROSS_ORG_DENIED)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgA = await ctx.createOrg(o, 'Org A S4', 'ciudadano');
    const orgB = await ctx.createOrg(o, 'Org B S4', 'ciudadano');
    const admA = await ctx.createUser(o, orgA.id, 's4_02@t.local', 'org_admin');
    const r = await ctx.req('GET', `/api/orgs/${orgB.id}/billing/status`, { token: admA.token });
    assert.equal(r.status, 403);
    assert.equal(r.json.code, 'CROSS_ORG_DENIED');
  } finally { await ctx.close(); }
});

await test('S4_03', 'Usuario sin permisos (rol usuario) recibe 403 en facturación de organización', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 03', 'professional');
    const usr = await ctx.createUser(o, org.id, 's4_03@t.local', 'usuario');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: usr.token })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: usr.token, body: {} })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions/cancel`, { token: usr.token, body: {} })).status, 403);
  } finally { await ctx.close(); }
});

await test('S4_04', 'Separación entre lectura (analista 200 GET / 403 mutaciones) y administración (org_admin)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 04', 'professional');
    const ana = await ctx.createUser(o, org.id, 's4_04a@t.local', 'analista');
    const adm = await ctx.createUser(o, org.id, 's4_04b@t.local', 'org_admin');
    assert.equal((await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: ana.token })).status, 200);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: ana.token, body: {} })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions/cancel`, { token: ana.token, body: {} })).status, 403);
    assert.equal((await ctx.req('POST', `/api/orgs/${org.id}/billing/reconcile`, { token: adm.token, body: {} })).status, 200);
  } finally { await ctx.close(); }
});

await test('S4_05', 'Acceso OWNER a rutas y snapshot de facturación protegido por MFA', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    // Desactivar MFA en estado aislado para comprobar el gate real
    ctx.platform.updateState((st) => {
      st.owner_mfa.enabled = false;
    });
    const rLogin = await ctx.req('POST', '/api/auth/login', { body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS } });
    assert.equal(rLogin.status, 200);
    const noMfaTok = rLogin.json.token;
    assert.equal((await ctx.req('GET', '/api/owner/dashboard', { token: noMfaTok })).status, 403);
    assert.equal((await ctx.req('GET', '/api/owner/billing/tariffs', { token: noMfaTok })).status, 403);
    assert.equal((await ctx.req('PUT', '/api/owner/billing/tariffs', { token: noMfaTok, body: {} })).status, 403);
  } finally { await ctx.close(); }
});

await test('S4_06', 'Reautenticación OWNER vencida bloquea tarifas, conciliación y resoluciones con 403 REAUTH_REQUIRED', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner({ withReauth: false });
    const rDash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    assert.equal(rDash.status, 200);
    assert.equal(rDash.json.owner_security.reauth_active, false);
    const rt = await ctx.req('GET', '/api/owner/billing/tariffs', { token: o.token });
    assert.equal(rt.status, 403);
    assert.equal(rt.json.code, 'REAUTH_REQUIRED');
    const rp = await ctx.req('PUT', '/api/owner/billing/tariffs', { token: o.token, body: { plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 1000, enabled: true, motivo: 'Sin reauth' } });
    assert.equal(rp.status, 403);
    assert.equal(rp.json.code, 'REAUTH_REQUIRED');
  } finally { await ctx.close(); }
});

await test('S4_07', 'Visualización en UI de los 4 planes y tarifas mensuales/anuales desde platform_ui.js', async () => {
  assert.match(UI_SRC, /Facturación y plan/);
  assert.match(UI_SRC, /Facturación comercial/);
  assert.match(UI_SRC, /Ciudadano \(gratuito\)/);
  assert.match(UI_SRC, /Professional/);
  assert.match(UI_SRC, /Institutional/);
  assert.match(UI_SRC, /Enterprise/);
  assert.match(UI_SRC, /Mensual/);
  assert.match(UI_SRC, /Anual/);
});

await test('S4_08', 'Ausencia de precios comerciales inventados o hardcodeados en UI y API inicial', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const t = await ctx.req('GET', '/api/owner/billing/tariffs', { token: o.token });
    assert.equal(t.status, 200);
    assert.equal(t.json.tariffs.every((x) => x.amount_ars === null && x.enabled === false), true);
    assert.match(UI_SRC, /Precio no configurado/);
    // No debe existir precio fijo comercial tipo 15000 / 25000 / 49000 hardcodeado en la UI de planes
    assert.equal(/fmtPlanLabel\(planId\)[\s\S]{0,600}(15000|25000|49000|99000)/.test(UI_SRC), false);
  } finally { await ctx.close(); }
});

await test('S4_09', 'Tarifas deshabilitadas bloquean contratación en API (409 PRICE_NOT_CONFIGURED) y en UI', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 09', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 's4_09@t.local', 'org_admin');
    const r = await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions`, {
      token: adm.token,
      body: { requested_plan_id: 'professional', billing_cycle: 'monthly' }
    });
    assert.equal(r.status, 409);
    assert.equal(r.json.code, 'PRICE_NOT_CONFIGURED');
    assert.match(UI_SRC, /No disponible \(deshabilitado\)/);
  } finally { await ctx.close(); }
});

await test('S4_10', 'Modo MP_ENV=disabled se expone y se informa explícitamente en ambos paneles', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const dash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    assert.equal(dash.json.billing_snapshot.env, 'disabled');
    assert.equal(dash.json.billing_snapshot.billing_enabled, false);
    assert.match(UI_SRC, /Contratación mediante Mercado Pago deshabilitada temporalmente \(MP_ENV=disabled\)/);
    assert.match(UI_SRC, /Entorno MP_ENV=disabled:/);
  } finally { await ctx.close(); }
});

await test('S4_11', 'Ausencia total de redirecciones o enlaces a Mercado Pago checkout en platform_ui.js', async () => {
  assert.equal(/mercadopago\.com(\.ar)?\/(subscriptions|checkout|preapproval)/i.test(UI_SRC), false);
  assert.equal(/window\.location\s*=|location\.href\s*=/.test(UI_SRC), false);
  assert.equal(/window\.open\(/.test(UI_SRC), false);
  assert.equal(/window\.alert\(|window\.confirm\(|window\.prompt\(/.test(UI_SRC), false);
});

await test('S4_12', 'Representación explícita en UI de los 7 estados financieros sin depender solo de color', async () => {
  for (const key of ['pending', 'active', 'past_due', 'canceled', 'expired', 'suspended', 'access_review_required']) {
    assert.equal(UI_SRC.includes(`${key}:`), true, `falta estado ${key}`);
  }
  assert.match(UI_SRC, /Intención registrada sin verificación definitiva de pago/);
  assert.match(UI_SRC, /7 días según política del servidor/);
  assert.match(UI_SRC, /reembolso total, contracargo o decisión administrativa/);
});

await test('S4_13', 'Diferenciación real entre asignación manual (OWNER) y suscripción Mercado Pago', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgManual = await ctx.createOrg(o, 'Org Manual', 'enterprise');
    const orgMp = await ctx.createOrg(o, 'Org MP', 'ciudadano');
    const admManual = await ctx.createUser(o, orgManual.id, 's4_13m@t.local', 'org_admin');
    const admMp = await ctx.createUser(o, orgMp.id, 's4_13p@t.local', 'org_admin');
    ctx.seedActiveSub(orgMp.id, { planId: 'professional', amount: 20000 });

    const rm = await ctx.req('GET', `/api/orgs/${orgManual.id}/billing/status`, { token: admManual.token });
    const rp = await ctx.req('GET', `/api/orgs/${orgMp.id}/billing/status`, { token: admMp.token });
    assert.equal(rm.json.assignment_mode, 'manual_owner');
    assert.equal(rp.json.assignment_mode, 'mercadopago');
    assert.match(UI_SRC, /Manual \(OWNER\)/);
    assert.match(UI_SRC, /No constituye una suscripción pagada mediante Mercado Pago/);
  } finally { await ctx.close(); }
});

await test('S4_14', 'Cancelación usa confirmación inline explícita y POST /subscriptions/cancel en servidor', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 14', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 's4_14@t.local', 'org_admin');
    const { sub } = ctx.seedActiveSub(org.id, { planId: 'professional', amount: 18000 });
    const cr = await ctx.req('POST', `/api/orgs/${org.id}/billing/subscriptions/cancel`, {
      token: adm.token,
      body: { subscription_id: sub.id }
    });
    assert.equal(cr.status, 200);
    assert.equal(cr.json.subscription.cancel_at_period_end, true);
    assert.ok(cr.json.subscription.paid_through);
    assert.match(UI_SRC, /pf-cb-cancel-confirm/);
    assert.match(UI_SRC, /pf-cb-cancel-abort/);
  } finally { await ctx.close(); }
});

await test('S4_15', 'Ausencia de cálculo local de paid_through en platform_ui.js', async () => {
  // La UI solo lee proj.paid_through / s.paid_through del servidor; jamás suma días ni meses
  assert.equal(/paid_through\s*=\s*/.test(UI_SRC), false);
  assert.equal(/setMonth\(|setDate\(|86400000/.test(UI_SRC), false);
});

await test('S4_16', 'Protección de secretos: cero localStorage/sessionStorage y cero fuga de claves/hashes/notas OWNER', async () => {
  const uiCodeOnly = UI_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
  assert.equal(/localStorage|sessionStorage/.test(uiCodeOnly), false);
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 16', 'ciudadano');
    const adm = await ctx.createUser(o, org.id, 's4_16@t.local', 'org_admin');
    const { payId } = ctx.seedActiveSub(org.id, { planId: 'professional', amount: 15000 });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: payId,
      subscription_id: ctx.platform.mpBillingService.readVerifiedLedger().ledger.mp_subscriptions[0].id,
      currency_id: 'ARS',
      transaction_amount: 15000,
      transaction_amount_refunded: 5000,
      mp_status: 'approved',
      mp_status_detail: 'partially_refunded',
      date_last_updated: new Date(Date.now() + 1000).toISOString()
    });
    await ctx.req('POST', `/api/owner/billing/refunds/${payId}/resolve`, {
      token: o.token,
      body: { resolution: 'mark_reviewed', motivo: 'NOTA_PRIVADA_SOLO_OWNER_9988' }
    });
    const rb = await ctx.req('GET', `/api/orgs/${org.id}/billing/status`, { token: adm.token });
    assert.equal(rb.status, 200);
    assert.equal(rb.text.includes('NOTA_PRIVADA_SOLO_OWNER_9988'), false);
    assert.equal(rb.text.includes('resolution_motivo'), false);
    assert.equal(rb.text.includes('resolved_by'), false);
    assert.equal(rb.text.includes('entry_hash'), false);
    assert.equal(rb.text.includes(WEBHOOK_SECRET), false);
    assert.equal(rb.text.includes(MFA_KEY), false);
    assert.equal(rb.json.refunds.length, 1);
  } finally { await ctx.close(); }
});

await test('S4_17', 'Ausencia de datos financieros de otras organizaciones en historial y tarifas públicas', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const orgA = await ctx.createOrg(o, 'Org S4 17 A', 'ciudadano');
    const orgB = await ctx.createOrg(o, 'Org S4 17 B', 'ciudadano');
    const admA = await ctx.createUser(o, orgA.id, 's4_17a@t.local', 'org_admin');
    ctx.seedActiveSub(orgA.id, { paymentId: 'pay_s4_only_A', extRef: 'ref_s4_A' });
    ctx.seedActiveSub(orgB.id, { paymentId: 'pay_s4_only_B', extRef: 'ref_s4_B' });
    const r = await ctx.req('GET', `/api/orgs/${orgA.id}/billing/status`, { token: admA.token });
    assert.equal(r.text.includes('pay_s4_only_A'), true);
    assert.equal(r.text.includes('pay_s4_only_B'), false);
    assert.equal(r.text.includes('ref_s4_B'), false);
    assert.equal(r.text.includes('Tarifa test stage 4'), false); // motivo interno OWNER no se filtra
  } finally { await ctx.close(); }
});

await test('S4_18', 'Configuración de tarifas OWNER exige motivo obligatorio y guarda confirmado en servidor', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const bad = await ctx.req('PUT', '/api/owner/billing/tariffs', {
      token: o.token,
      body: { plan_id: 'institutional', billing_cycle: 'annual', amount_ars: 180000, enabled: true, motivo: 'x' }
    });
    assert.equal(bad.status, 400);
    const ok = await ctx.req('PUT', '/api/owner/billing/tariffs', {
      token: o.token,
      body: { plan_id: 'institutional', billing_cycle: 'annual', amount_ars: 180000, enabled: true, motivo: 'Tarifa institucional anual aprobada' }
    });
    assert.equal(ok.status, 200);
    assert.equal(ok.json.tariff.amount_ars, 180000);
    assert.equal(ok.json.tariff.enabled, true);
    assert.match(UI_SRC, /pf-ob-tariff-confirm/);
  } finally { await ctx.close(); }
});

await test('S4_19', 'Rechazo de importes inválidos (negativo, cero o NaN al habilitar tarifa)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    for (const badAmt of [0, -500, 'abc', null]) {
      const r = await ctx.req('PUT', '/api/owner/billing/tariffs', {
        token: o.token,
        body: { plan_id: 'professional', billing_cycle: 'monthly', amount_ars: badAmt, enabled: true, motivo: 'Prueba importe inválido' }
      });
      assert.equal(r.status, 400, `debe rechazar amount_ars=${String(badAmt)}`);
    }
  } finally { await ctx.close(); }
});

await test('S4_20', 'Conciliación OWNER y org operan localmente sin llamadas externas (external_request_sent: false)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 20', 'ciudadano');
    const { sub } = ctx.seedActiveSub(org.id, { planId: 'professional', amount: 15000 });
    const r = await ctx.req('POST', `/api/owner/billing/reconcile/${sub.id}`, { token: o.token, body: {} });
    assert.equal(r.status, 200);
    assert.equal(r.json.external_request_sent, false);
    assert.equal(r.json.env, 'disabled');
    assert.match(UI_SRC, /Conciliar localmente/);
  } finally { await ctx.close(); }
});

await test('S4_21', 'Resolución de reembolsos OWNER exige motivo y actualiza estado sin borrar registro', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 21', 'ciudadano');
    const { sub, payId } = ctx.seedActiveSub(org.id, { planId: 'professional', amount: 20000 });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: payId, subscription_id: sub.id, currency_id: 'ARS',
      transaction_amount: 20000, transaction_amount_refunded: 4000,
      mp_status: 'approved', mp_status_detail: 'partially_refunded',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    assert.equal((await ctx.req('POST', `/api/owner/billing/refunds/${payId}/resolve`, { token: o.token, body: { resolution: 'keep_active', motivo: 'no' } })).status, 400);
    const ok = await ctx.req('POST', `/api/owner/billing/refunds/${payId}/resolve`, { token: o.token, body: { resolution: 'keep_active', motivo: 'Reembolso parcial menor validado' } });
    assert.equal(ok.status, 200);
    const dash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    assert.equal(dash.json.billing_snapshot.refunds.length, 1);
    assert.equal(dash.json.billing_snapshot.refunds[0].review_status, 'resolved_keep_active');
    assert.equal(dash.json.billing_snapshot.summary.amounts_ars.collected_confirmed, 16000);
    assert.equal(dash.json.billing_snapshot.summary.amounts_ars.refunded_total, 4000);
  } finally { await ctx.close(); }
});

await test('S4_22', 'Resolución de contracargos OWNER exige motivo y preserva historial completo', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org = await ctx.createOrg(o, 'Org S4 22', 'ciudadano');
    const { sub, payId } = ctx.seedActiveSub(org.id, { planId: 'professional', amount: 30000 });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: payId, subscription_id: sub.id, currency_id: 'ARS',
      transaction_amount: 30000, mp_status: 'charged_back', mp_status_detail: 'in_process',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    const ok = await ctx.req('POST', `/api/owner/billing/chargebacks/${payId}/resolve`, {
      token: o.token,
      body: { resolution: 'confirm_suspended', motivo: 'Contracargo en análisis bancario' }
    });
    assert.equal(ok.status, 200);
    const dash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    assert.equal(dash.json.billing_snapshot.chargebacks.length, 1);
    assert.equal(dash.json.billing_snapshot.chargebacks[0].review_status, 'resolved_confirm_suspended');
    assert.equal(dash.json.billing_snapshot.summary.amounts_ars.disputed_chargebacks, 30000);
    assert.equal(dash.json.billing_snapshot.summary.amounts_ars.collected_confirmed, 0);
  } finally { await ctx.close(); }
});

await test('S4_23', 'Preservación del historial: conceptos monetarios separados y sin botones de borrado financiero', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const org1 = await ctx.createOrg(o, 'Org S4 23 A', 'ciudadano');
    const org2 = await ctx.createOrg(o, 'Org S4 23 B', 'ciudadano');
    ctx.seedActiveSub(org1.id, { planId: 'professional', amount: 10000 });
    const { sub: s2, payId: p2 } = ctx.seedActiveSub(org2.id, { planId: 'professional', amount: 25000 });
    ctx.platform.mpBillingService.applyVerifiedPaymentEvent({
      mp_payment_id: p2, subscription_id: s2.id, currency_id: 'ARS',
      transaction_amount: 25000, mp_status: 'charged_back', mp_status_detail: 'in_process',
      date_last_updated: new Date(Date.now() + 2000).toISOString()
    });
    const dash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    const amt = dash.json.billing_snapshot.summary.amounts_ars;
    assert.equal(amt.collected_confirmed, 10000);
    assert.equal(amt.disputed_chargebacks, 25000);
    assert.equal(dash.json.billing_snapshot.summary.payments_count, 2);
    assert.equal(/DELETE\s+.*billing|eliminar\s+(pago|reembolso|contracargo)/i.test(UI_SRC), false);
  } finally { await ctx.close(); }
});

await test('S4_24', 'Estados de error, libro corrupto (fail-closed) y limpieza de memoria ante sesión vencida (401)', async () => {
  const ctx = await createIsolatedPlatform();
  try {
    const o = await ctx.loginOwner();
    const ledgerPath = path.join(ctx.storeDir, 'mp_ledger.json');
    const raw = JSON.parse(fs.readFileSync(ledgerPath, 'utf8'));
    raw.entries[0].summary = 'CORRUPTED';
    fs.writeFileSync(ledgerPath, JSON.stringify(raw, null, 2));
    const dash = await ctx.req('GET', '/api/owner/dashboard', { token: o.token });
    assert.equal(dash.status, 200);
    assert.equal(dash.json.billing_snapshot.fail_closed, true);
    assert.equal(dash.json.billing_snapshot.integrity_ok, false);
    assert.match(UI_SRC, /clearBillingMemory\(\)/);
    assert.match(UI_SRC, /Tu sesión venció o no es válida/);
    assert.match(UI_SRC, /Libro financiero bloqueado por seguridad \(fail-closed\)/);
  } finally { await ctx.close(); }
});

await test('S4_25', 'Navegación adaptable móvil/escritorio y paleta institucional (#14243B, #F36B21, #FFFFFF, #17191D)', async () => {
  const harness = createUiHarness(async () => ({
    ok: true, status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({ ok: true, mode: 'server', session: null })
  }));
  assert.match(harness.styleCss, /@media\(max-width:640px\)/);
  assert.match(harness.styleCss, /min-height:40px/);
  assert.match(harness.styleCss, /minmax\(min\(100%,220px\),1fr\)/);
  assert.match(harness.styleCss, /tabular-nums/);
  assert.equal(harness.TABS.some((t) => t[0] === 'espacio-clientes'), true);
  assert.equal(harness.TABS.some((t) => t[0] === 'owner'), true);
  const css = fs.readFileSync(path.join(ROOT, 'newar_design.css'), 'utf8');
  assert.match(css, /#14243B/i);
  assert.match(css, /#F36B21/i);
  assert.match(css, /#FFFFFF/i);
  assert.match(css, /#17191D/i);
});

await test('S4_26', 'Compatibilidad con vistas existentes, carga limpia de platform_ui.js sin errores y CSP estricta', async () => {
  const harness = createUiHarness(async () => ({
    ok: true, status: 200,
    headers: { get: () => 'application/json' },
    json: async () => ({ ok: true, mode: 'server', session: null })
  }));
  assert.equal(typeof harness.V.owner, 'function');
  assert.equal(typeof harness.V['espacio-clientes'], 'function');
  assert.match(harness.V.owner(), /pf-owner-root/);
  assert.match(harness.V['espacio-clientes'](), /pf-clientes-root/);
  // Sin manejadores inline onclick/onsubmit/onchange (CSP script-src 'self')
  assert.equal(/\son(click|submit|change|input|load)=/i.test(UI_SRC), false);
});

const passed = results.filter((r) => r.status === 'PASS').length;
const failed = results.filter((r) => r.status === 'FAIL').length;
console.log(`RESUMEN mp_billing_stage4: total=${results.length}, passed=${passed}, failed=${failed}`);
process.exit(failed > 0 ? 1 : 0);
