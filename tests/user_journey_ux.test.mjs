/* ===== NEWAR · Pruebas E2E del recorrido completo de usuario, Planes, Cuenta y Respaldos =====
   100% aislado en os.tmpdir(), MP_ENV=disabled, $0 ARS, sin red ni credenciales reales. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import http from 'node:http';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');
const { createAuthService } = require('../auth_service.js');
const ownerSecurity = require('../owner_security.js');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

function makeTempDir(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function stripJsComments(code) {
  return String(code || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:\\])\/\/[^\n\r]*/g, '$1');
}

async function createTestServer(opts = {}) {
  const dir = makeTempDir('newar-ux-');
  const capturedTokens = [];
  const prevEnv = {
    MP_ENV: process.env.MP_ENV,
    MP_ACCESS_TOKEN: process.env.MP_ACCESS_TOKEN,
    MP_WEBHOOK_SECRET: process.env.MP_WEBHOOK_SECRET,
    NEWAR_PLATFORM_DIR: process.env.NEWAR_PLATFORM_DIR,
    NEWAR_LEDGER_HMAC_KEY: process.env.NEWAR_LEDGER_HMAC_KEY,
    NEWAR_OWNER_MFA_KEY: process.env.NEWAR_OWNER_MFA_KEY,
    NEWAR_MAIL_MODE: process.env.NEWAR_MAIL_MODE
  };

  let server = null;
  let closed = false;
  async function close() {
    if (closed) return;
    closed = true;
    try {
      if (server) {
        if (typeof server.closeAllConnections === 'function') server.closeAllConnections();
        await new Promise((resolve) => server.close(() => resolve()));
      }
    } finally {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch (_) {}
      for (const [k, v] of Object.entries(prevEnv)) {
        if (v === undefined) delete process.env[k];
        else process.env[k] = v;
      }
    }
  }

  try {
    process.env.MP_ENV = opts.mpEnv || 'disabled';
    if (opts.mpAccessToken !== undefined) process.env.MP_ACCESS_TOKEN = opts.mpAccessToken;
    else delete process.env.MP_ACCESS_TOKEN;
    if (opts.mpWebhookSecret !== undefined) process.env.MP_WEBHOOK_SECRET = opts.mpWebhookSecret;
    else delete process.env.MP_WEBHOOK_SECRET;
    process.env.NEWAR_PLATFORM_DIR = dir;
    process.env.NEWAR_LEDGER_HMAC_KEY = crypto.randomBytes(32).toString('hex');
    process.env.NEWAR_OWNER_MFA_KEY = crypto.randomBytes(32).toString('hex');

    const app = express();
    const platform = createPlatformService({
      rootDir: dir,
      storeDir: dir,
      mpEnv: opts.mpEnv || 'disabled',
      ledgerHmacKey: process.env.NEWAR_LEDGER_HMAC_KEY,
      onTokenGenerated: (evt) => capturedTokens.push(evt)
    });
    platform.attachToExpress(app, express);

    server = http.createServer(app);
    await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    const OWNER_EMAIL = 'owner.ux@newar.test';
    const OWNER_PASS = 'Owner!UX#2026Secure';
    const mfaSecret = ownerSecurity.generateTotpSecret();
    const encSecret = ownerSecurity.encryptMfaSecret(mfaSecret, dir, process.env.NEWAR_OWNER_MFA_KEY);
    const authHelper = createAuthService({
      loadState: platform.loadState,
      updateState: platform.updateState,
      appendAudit: () => {}
    });
    const pwd = authHelper.hashPassword(OWNER_PASS);

    platform.updateState((st) => {
      st.owner_credential = {
        email: OWNER_EMAIL,
        nombre: 'Owner UX',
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

    async function req(method, urlPath, reqOpts = {}) {
      const headers = Object.assign({}, reqOpts.headers || {});
      if (reqOpts.token) headers.Authorization = 'Bearer ' + reqOpts.token;
      if (reqOpts.cookie) headers.Cookie = reqOpts.cookie;
      if (reqOpts.csrf) headers['X-CSRF-Token'] = reqOpts.csrf;
      let body;
      if (reqOpts.body !== undefined) {
        headers['Content-Type'] = 'application/json';
        body = JSON.stringify(reqOpts.body);
      }
      const resp = await fetch(baseUrl + urlPath, { method, headers, body });
      const text = await resp.text();
      let json = null;
      try { json = JSON.parse(text); } catch (_) {}
      return { status: resp.status, text, json, headers: resp.headers };
    }

    async function loginOwner() {
      const step = Math.floor(Date.now() / 30000);
      const code = ownerSecurity.computeTotp(mfaSecret, step);
      const r = await req('POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS, totp_code: code }
      });
      assert.equal(r.status, 200, 'owner login failed: ' + r.text);
      return { token: r.json.token, totpSecret: mfaSecret };
    }

    return { dir, baseUrl, platform, capturedTokens, req, loginOwner, close };
  } catch (err) {
    await close();
    throw err;
  }
}

function createMinimalDomHarness(hashValue, fetchImpl) {
  const styles = [];
  const listeners = new Map();
  const elements = new Map();

  const makeEl = (id) => {
    const el = {
      id,
      innerHTML: '',
      textContent: '',
      dataset: {},
      className: '',
      style: {},
      value: '',
      setAttribute() {},
      addEventListener(ev, fn) {
        if (!listeners.has(`${id}:${ev}`)) listeners.set(`${id}:${ev}`, []);
        listeners.get(`${id}:${ev}`).push(fn);
      },
      querySelectorAll() { return []; },
      appendChild(child) { styles.push(child); }
    };
    elements.set(id, el);
    return el;
  };

  const doc = {
    head: { appendChild: (el) => styles.push(el) },
    createElement: (tag) => makeEl(tag + '_' + styles.length),
    querySelector: (sel) => {
      if (sel.startsWith('#')) return elements.get(sel.slice(1)) || null;
      return null;
    },
    querySelectorAll: () => []
  };

  const ctx = {
    V: {},
    TABS: [['inicio', 'Inicio'], ['clientes', 'Clientes']],
    TGRP: [['Trabajo', ['clientes']]],
    NEEDS: {},
    esc: (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    document: doc,
    window: {
      location: { origin: 'http://127.0.0.1:3000' },
      addEventListener() {},
      dispatchEvent() {},
      screenX: 0,
      screenY: 0,
      outerWidth: 1280,
      outerHeight: 720
    },
    location: { hash: hashValue || '#/planes' },
    CustomEvent: class CustomEvent { constructor(type, init) { this.type = type; this.detail = init && init.detail; } },
    URLSearchParams,
    URL,
    Intl,
    Date,
    Math,
    Number,
    String,
    Array,
    Object,
    Promise,
    JSON,
    encodeURIComponent,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout() {},
    setInterval: () => 0,
    clearInterval() {},
    fetch: fetchImpl
  };
  ctx.window.document = doc;
  return { ctx, doc, styles, elements, makeEl };
}

async function flushPromises() {
  for (let i = 0; i < 8; i += 1) {
    await new Promise((r) => setImmediate(r));
  }
}

test('UX01: GET /api/billing/plans y billing_public en /api/platform/status no filtran secretos ni precios inventados', async () => {
  const srv = await createTestServer({ mpEnv: 'disabled' });
  try {
    const stRes = await srv.req('GET', '/api/platform/status');
    assert.equal(stRes.status, 200);
    assert.ok(stRes.json.billing_public, 'billing_public debe incluirse en /api/platform/status');
    assert.equal(stRes.json.billing_public.env, 'disabled');
    assert.equal(stRes.json.billing_public.billing_enabled, false);
    assert.equal(stRes.json.billing_public.currency, 'ARS');
    assert.equal(stRes.json.billing_public.receipts_available, false);

    const bpRes = await srv.req('GET', '/api/billing/plans');
    assert.equal(bpRes.status, 200);
    assert.equal(bpRes.json.ok, true);
    assert.ok(Array.isArray(bpRes.json.plans) && bpRes.json.plans.length === 4);
    assert.equal(bpRes.json.billing.env, 'disabled');
    assert.equal(bpRes.json.billing.billing_enabled, false);
    assert.equal(bpRes.json.billing.tariffs.length, 6);
    for (const t of bpRes.json.billing.tariffs) {
      assert.equal(t.enabled, false, 'sin configurar no debe estar habilitada');
      assert.equal(t.amount_ars, null, 'no debe haber precios inventados');
      assert.equal('updated_by' in t, false, 'no debe filtrar updated_by');
      assert.equal('motivo' in t, false, 'no debe filtrar motivo');
    }
    assert.doesNotMatch(bpRes.text, /entry_hash|prev_hash|hmac|secret_enc|password|access_token/i);
  } finally {
    await srv.close();
  }
});

test('UX02: Tarifa aprobada por OWNER se refleja en /api/billing/plans sin filtrar metadatos internos', async () => {
  const srv = await createTestServer({ mpEnv: 'disabled' });
  try {
    const owner = await srv.loginOwner();
    const setRes = await srv.req('PUT', '/api/owner/billing/tariffs', {
      token: owner.token,
      body: {
        plan_id: 'professional',
        billing_cycle: 'monthly',
        amount_ars: 19500,
        enabled: true,
        motivo: 'Motivo confidencial de prueba interna'
      }
    });
    assert.equal(setRes.status, 200, setRes.text);

    const bpRes = await srv.req('GET', '/api/billing/plans');
    assert.equal(bpRes.status, 200);
    const proMonthly = bpRes.json.billing.tariffs.find((t) => t.plan_id === 'professional' && t.billing_cycle === 'monthly');
    const entMonthly = bpRes.json.billing.tariffs.find((t) => t.plan_id === 'enterprise' && t.billing_cycle === 'monthly');
    assert.equal(proMonthly.enabled, true);
    assert.equal(proMonthly.amount_ars, 19500);
    assert.equal(entMonthly.enabled, false);
    assert.equal(entMonthly.amount_ars, null);
    assert.doesNotMatch(bpRes.text, /Motivo confidencial de prueba interna/i);
    assert.doesNotMatch(bpRes.text, /owner\.ux@newar\.test/i);
  } finally {
    await srv.close();
  }
});

test('UX03: Recorrido completo individual + organización + aislamiento + MP_ENV=disabled + verificación server-side', async () => {
  const srv = await createTestServer({ mpEnv: 'disabled' });
  try {
    const owner = await srv.loginOwner();

    // 1. Registro individual gratuito -> verificación vía hook onTokenGenerated -> ingreso -> entitlements Ciudadano $0
    const reg = await srv.req('POST', '/api/auth/register', {
      body: { nombre: 'Lucía Ciudadana', email: 'lucia@ciudadana.test', password: 'Clave!Segura#2026' }
    });
    assert.equal(reg.status, 202, reg.text);
    const indLoginFail = await srv.req('POST', '/api/auth/login', {
      body: { kind: 'client', email: 'lucia@ciudadana.test', password: 'Clave!Segura#2026' }
    });
    assert.equal(indLoginFail.status, 403, 'sin verificar correo no debe ingresar');

    const verifyEvt = srv.capturedTokens.find((t) => t.purpose === 'email_verify' && t.userKind === 'individual');
    assert.ok(verifyEvt && verifyEvt.token, 'debe generarse token real de verificación vía onTokenGenerated');
    const vf = await srv.req('POST', '/api/auth/verify-email', { body: { token: verifyEvt.token } });
    assert.equal(vf.status, 200, vf.text);

    const indLogin = await srv.req('POST', '/api/auth/login', {
      body: { kind: 'client', email: 'lucia@ciudadana.test', password: 'Clave!Segura#2026' }
    });
    assert.equal(indLogin.status, 200, indLogin.text);
    const indEnt = await srv.req('GET', '/api/auth/entitlements', { token: indLogin.json.token });
    assert.equal(indEnt.status, 200);
    assert.equal(indEnt.json.access.scope, 'individual');
    assert.equal(indEnt.json.access.plan.id, 'ciudadano');

    // 2. Organizaciones + org_admin (ciudadano, max_users=1) + usuario (solo lectura en org professional)
    const orgA = (await srv.req('POST', '/api/owner/orgs', {
      token: owner.token,
      body: { nombre: 'Consultora Norte', sector: 'Consultoría', plan: 'ciudadano' }
    })).json.org;
    const orgB = (await srv.req('POST', '/api/owner/orgs', {
      token: owner.token,
      body: { nombre: 'Municipio Sur', sector: 'Público', plan: 'ciudadano' }
    })).json.org;
    const orgC = (await srv.req('POST', '/api/owner/orgs', {
      token: owner.token,
      body: { nombre: 'Observatorio Lectura', sector: 'ONG', plan: 'professional' }
    })).json.org;

    const anaCreate = await srv.req('POST', '/api/owner/users', {
      token: owner.token,
      body: { org_id: orgA.id, nombre: 'Ana Admin', email: 'ana@norte.test', role: 'org_admin', password: 'Admin!Norte#2026Sec' }
    });
    assert.equal(anaCreate.status, 201, anaCreate.text);
    const juanCreate = await srv.req('POST', '/api/owner/users', {
      token: owner.token,
      body: { org_id: orgC.id, nombre: 'Juan Lector', email: 'juan@lectura.test', role: 'usuario', password: 'Lector!Obs#2026Sec' }
    });
    assert.equal(juanCreate.status, 201, juanCreate.text);

    const anaLogin = await srv.req('POST', '/api/auth/login', { body: { kind: 'client', email: 'ana@norte.test', password: 'Admin!Norte#2026Sec' } });
    assert.equal(anaLogin.status, 200, anaLogin.text);
    const anaTok = anaLogin.json.token;
    const juanLogin = await srv.req('POST', '/api/auth/login', { body: { kind: 'client', email: 'juan@lectura.test', password: 'Lector!Obs#2026Sec' } });
    assert.equal(juanLogin.status, 200, juanLogin.text);
    const juanTok = juanLogin.json.token;

    // 3. Usuario de solo lectura y cross-org NO pueden leer ni gestionar facturación
    assert.equal((await srv.req('GET', `/api/orgs/${orgC.id}/billing/status`, { token: juanTok })).status, 403);
    assert.equal((await srv.req('GET', `/api/orgs/${orgB.id}/billing/status`, { token: anaTok })).status, 403);

    // 4. Sin precio configurado -> 409 PRICE_NOT_CONFIGURED
    const noPrice = await srv.req('POST', `/api/orgs/${orgA.id}/billing/subscriptions`, {
      token: anaTok,
      body: { requested_plan_id: 'professional', billing_cycle: 'monthly' }
    });
    assert.equal(noPrice.status, 409);

    // 5. OWNER aprueba tarifa -> cliente intenta alterar precio/estado -> servidor responde 403 PLAN_TAMPER_FORBIDDEN
    srv.platform.mpBillingService.setTariff({
      plan_id: 'professional',
      billing_cycle: 'monthly',
      amount_ars: 24000,
      enabled: true,
      actor: 'owner',
      motivo: 'Tarifa test UX'
    });
    const tamper = await srv.req('POST', `/api/orgs/${orgA.id}/billing/subscriptions`, {
      token: anaTok,
      body: { requested_plan_id: 'professional', billing_cycle: 'monthly', amount_ars: 1, subscription_status: 'active' }
    });
    assert.equal(tamper.status, 403, 'rejectClientPlanTampering debe bloquear manipulación desde cliente con 403');
    assert.equal(tamper.json.code, 'PLAN_TAMPER_FORBIDDEN');

    const intent = await srv.req('POST', `/api/orgs/${orgA.id}/billing/subscriptions`, {
      token: anaTok,
      body: { requested_plan_id: 'professional', billing_cycle: 'monthly' }
    });
    assert.equal(intent.status, 201, intent.text);
    assert.equal(intent.json.external_request_sent, false);
    assert.equal(intent.json.subscription.status, 'pending');
    assert.equal(intent.json.subscription.amount_ars_snapshot, 24000);

    // Plan sigue siendo ciudadano mientras está pending
    const entPending = await srv.req('GET', '/api/auth/entitlements', { token: anaTok });
    assert.equal(entPending.json.access.plan.id, 'ciudadano');

    // 6. Servidor confirma pago con contrato real de applyVerifiedPaymentEvent -> ahora sí activa professional
    const payTime = '2026-12-01T12:00:00.000Z';
    srv.platform.mpBillingService.applyVerifiedPaymentEvent({
      subscription_id: intent.json.subscription.id,
      external_reference: intent.json.subscription.external_reference,
      mp_payment_id: 'mp_pay_ux_1',
      mp_status: 'approved',
      mp_status_detail: 'accredited',
      transaction_amount: 24000,
      transaction_amount_refunded: 0,
      currency_id: 'ARS',
      date_approved: payTime,
      date_last_updated: payTime
    });
    const entActive = await srv.req('GET', '/api/auth/entitlements', { token: anaTok });
    assert.equal(entActive.json.access.plan.id, 'professional');
    assert.equal(entActive.json.access.subscription_status, 'active');

    // Verificar contrato real expuesto por GET /api/orgs/:orgId/billing/status (sanitizePaymentForOrg)
    const statusPaid = await srv.req('GET', `/api/orgs/${orgA.id}/billing/status`, { token: anaTok });
    assert.equal(statusPaid.status, 200);
    assert.equal(statusPaid.json.payments.length, 1);
    const p0 = statusPaid.json.payments[0];
    assert.equal('status' in p0, false, 'sanitizePaymentForOrg no expone status');
    assert.equal('created_at' in p0, false, 'sanitizePaymentForOrg no expone created_at');
    assert.equal(p0.mp_status, 'approved');
    assert.equal(p0.mp_status_detail, 'accredited');
    assert.equal(p0.effective_financial_state, 'settled_approved');
    assert.equal(p0.date_approved, payTime);

    // 7. Cancelación respeta paid_through sin borrar datos
    const cancelRes = await srv.req('POST', `/api/orgs/${orgA.id}/billing/subscriptions/cancel`, {
      token: anaTok,
      body: { subscription_id: intent.json.subscription.id }
    });
    assert.equal(cancelRes.status, 200, cancelRes.text);
    const statusAfterCancel = await srv.req('GET', `/api/orgs/${orgA.id}/billing/status`, { token: anaTok });
    assert.equal(statusAfterCancel.status, 200);
    assert.equal(statusAfterCancel.json.projection.has_committed_mp_state, true);

    // 8. Cierre de sesión revoca token
    assert.equal((await srv.req('POST', '/api/auth/logout', { token: indLogin.json.token })).status, 200);
    assert.equal((await srv.req('GET', '/api/auth/me', { token: indLogin.json.token })).status, 401);
  } finally {
    await srv.close();
  }
});

test('UX04: plans_ui.js muestra Precio a definir, bloquea MP_ENV=disabled, valida safeMpCheckoutUrl, anti-spoofing, accesibilidad, XSS y CSP estricta', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'plans_ui.js'), 'utf8');
  const codeOnly = stripJsComments(src);
  assert.doesNotMatch(codeOnly, /\bon(?:click|submit|change|input|load)\s*=/i);
  assert.doesNotMatch(codeOnly, /\blocalStorage\b|\bsessionStorage\b/);
  assert.doesNotMatch(codeOnly, /\bwindow\.(?:alert|confirm|prompt|open)\s*\(/);
  assert.doesNotMatch(codeOnly, /mercadopago\.com(?:\.ar)?\/(?:checkout|subscriptions|preapproval)/i, 'no debe contener URLs fijas de checkout');
  assert.match(src, /Precio a definir/);
  assert.match(src, /No disponible \(deshabilitado\)/);
  assert.match(src, /Contratación mediante Mercado Pago deshabilitada temporalmente \(MP_ENV=disabled\)/);
  assert.match(src, /safeMpCheckoutUrl/);
  assert.match(src, /external_request_sent === true/);
  assert.match(src, /href="#\/espacio-clientes\?tab=facturacion"/);
  assert.match(src, /aria-pressed/);
  assert.match(src, /aria-label/);
  assert.match(src, /role="group"/);
  assert.match(src, /role="region"/);
  assert.match(src, /focus-visible/);
  assert.match(src, /tabular-nums/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /text-wrap:balance/);
  assert.match(src, /@media\(max-width:720px\)/);
  assert.match(src, /min-height:44px/);

  // Verificar que safeMpCheckoutUrl solo admite HTTPS en dominios oficiales de Mercado Pago
  const safeFnMatch = src.match(/function safeMpCheckoutUrl\([\s\S]*?\n  \}/);
  assert.ok(safeFnMatch, 'safeMpCheckoutUrl debe existir');
  const safeMp = vm.runInNewContext(`(${safeFnMatch[0]})`, { URL });
  assert.equal(safeMp('https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_plan_id=123'), 'https://www.mercadopago.com.ar/subscriptions/checkout?preapproval_plan_id=123');
  assert.equal(safeMp('https://www.mercadopago.com/subscriptions/checkout?id=1'), 'https://www.mercadopago.com/subscriptions/checkout?id=1');
  assert.equal(safeMp('http://www.mercadopago.com.ar/subscriptions/checkout'), '');
  assert.equal(safeMp('https://evil.mercadopago.com.ar.attacker.test/pay'), '');
  assert.equal(safeMp('javascript:alert(1)'), '');
  assert.equal(safeMp('https://user:pass@www.mercadopago.com.ar/pay'), '');

  const mockFetch = async (url) => {
    const body = url === '/api/billing/plans'
      ? {
          ok: true,
          plans: [
            { id: 'ciudadano', nombre: 'Ciudadano', publico_objetivo: 'Público general', cantidad_usuarios: { min: 1, max: 1 }, capacidad_almacenamiento: { storage_mb: 5, max_dossiers: 3, max_seguimientos: 5 }, limites_uso: { consultas_estadisticas_dia: 40, exportaciones_mes: 10 }, funciones_investigacion: 'Lectura pública', exportaciones: ['CSV'], informes: ['Briefing'], alertas: 'Locales' },
            { id: 'professional', nombre: 'Professional <img src=x onerror=alert(1)>', publico_objetivo: 'Consultores', cantidad_usuarios: { min: 1, max: 3 }, capacidad_almacenamiento: { storage_mb: 25, max_dossiers: 50, max_seguimientos: 40 }, limites_uso: { consultas_estadisticas_dia: 300, exportaciones_mes: 120 }, funciones_investigacion: 'Flujos guiados', exportaciones: ['JSON'], informes: ['10 modelos'], alertas: 'Estratégicas' },
            { id: 'enterprise', nombre: 'Enterprise', publico_objetivo: 'Grandes orgs', cantidad_usuarios: { min: 1, max: 100 }, capacidad_almacenamiento: { storage_mb: 500, max_dossiers: 2500, max_seguimientos: 1000 }, limites_uso: { consultas_estadisticas_dia: 10000, exportaciones_mes: 3000 }, funciones_investigacion: 'Total', exportaciones: ['PDF'], informes: ['Ejecutivos'], alertas: 'Sectoriales' }
          ],
          billing: {
            ok: true,
            env: 'disabled',
            billing_enabled: false,
            currency: 'ARS',
            grace_days: 7,
            tax_note: 'Impuestos según normativa vigente.',
            cancellation_policy: 'Sin pérdida de datos.',
            receipts_available: false,
            receipts_note: 'Las facturas todavía no están disponibles (MP_ENV=disabled).',
            tariffs: [
              { plan_id: 'professional', billing_cycle: 'monthly', currency: 'ARS', amount_ars: 19500, enabled: true },
              { plan_id: 'enterprise', billing_cycle: 'monthly', currency: 'ARS', amount_ars: null, enabled: false }
            ]
          }
        }
      : { ok: false };
    return {
      status: body.ok ? 200 : 401,
      headers: { get: () => 'application/json' },
      json: async () => body
    };
  };

  const { ctx, makeEl } = createMinimalDomHarness('#/planes?payment=approved', mockFetch);
  const rootEl = makeEl('pl-root');
  vm.runInNewContext(src, ctx, { filename: 'plans_ui.js' });
  assert.ok(ctx.TABS.some((t) => t[0] === 'planes'));
  assert.equal(typeof ctx.V.planes, 'function');

  ctx.V.planes();
  await flushPromises();
  const html = rootEl.innerHTML;
  assert.match(html, /Elegí el plan según tu forma de trabajar/);
  assert.match(html, /19\.500 ARS/);
  assert.match(html, /Precio a definir/);
  assert.match(html, /Contratación mediante Mercado Pago deshabilitada temporalmente \(MP_ENV=disabled\)/);
  assert.match(html, /únicamente informativo/i, 'debe advertir que ?payment=approved no activa el plan');
  assert.match(html, /facturas todavía no están disponibles/i);
  assert.match(html, /referenciales/i);
  assert.match(html, /Pendiente \(pending\)/);
  assert.match(html, /Rechazado \(rejected\)/);
  assert.match(html, /Cancelada \(canceled\)/);
  assert.match(html, /Vencida \(expired\)/);
  assert.doesNotMatch(html, /data-pl-select=/i, 'con MP_ENV=disabled no debe habilitar botón de selección paga');
  assert.doesNotMatch(html, /<img src=x onerror=/i, 'debe escapar XSS en nombres de plan');
});

test('UX05: auth_ui.js usa contrato real sanitizePaymentForOrg, controla comprobantes honestamente, ofrece cancelación/reconciliación a org_admin y respeta rol usuario', async () => {
  const src = fs.readFileSync(path.join(ROOT, 'auth_ui.js'), 'utf8');
  const codeOnly = stripJsComments(src);
  assert.doesNotMatch(codeOnly, /\bon(?:click|submit|change|input|load)\s*=/i);
  assert.doesNotMatch(codeOnly, /\blocalStorage\b|\bsessionStorage\b/);
  assert.doesNotMatch(codeOnly, /latestPayment\.status\b|latestPayment\.created_at\b|latestPayment\.at\b/, 'no debe leer campos inexistentes del sanitizador');
  assert.match(src, /Suscripción, pagos y comprobantes/);
  assert.match(src, /Último pago \(estado financiero\)/);
  assert.match(src, /Facturas y recibos:/);
  assert.match(src, /Verificar estado en servidor/);
  assert.match(src, /Solicitar cancelación/);
  assert.match(src, /Confirmar cancelación/);
  assert.match(src, /href="#\/espacio-clientes\?tab=facturacion"/);
  assert.match(src, /Comparar planes/);
  assert.match(src, /focus-visible/);
  assert.match(src, /tabular-nums/);
  assert.match(src, /prefers-reduced-motion/);
  assert.match(src, /@media\(max-width:720px\)/);

  const makeFetchFor = (user, ent, bill, pubBilling) => async (url) => {
    let body = { ok: false };
    if (url === '/api/auth/providers') body = { ok: true, email_password: true, google: { configured: false }, facebook: { configured: false }, mail_mode: 'manual' };
    else if (url === '/api/billing/plans') body = { ok: true, billing: pubBilling || { receipts_available: false, receipts_note: 'Sin comprobantes emitidos aún (MP_ENV=disabled).' } };
    else if (url === '/api/auth/me') body = { ok: true, user };
    else if (url === '/api/auth/csrf') body = { ok: true, csrfToken: 'csrf_test' };
    else if (url === '/api/auth/entitlements') body = { ok: true, access: ent };
    else if (url.endsWith('/billing/status')) body = bill;
    return { status: body.ok !== false ? 200 : 403, headers: { get: () => 'application/json' }, json: async () => body };
  };

  const renderAdminWithPayments = async (payments, subStatus = 'past_due', paidThrough = '2027-01-15T00:00:00.000Z', extraBill = {}, pubBilling = null) => {
    const h = createMinimalDomHarness('#/acceso', makeFetchFor(
      { id: 'u1', nombre: 'Ana Admin', email: 'ana@norte.test', role: 'org_admin', orgId: 'org_1', emailVerified: true, providers: [{ provider: 'email_password', email: 'ana@norte.test', verified: true }] },
      { role: 'org_admin', org_name: 'Consultora Norte', plan: { id: 'professional', etiqueta_display: 'Professional' }, subscription_status: subStatus },
      Object.assign({ ok: true, org_id: 'org_1', org_plan: 'professional', org_subscription_status: subStatus, assignment_mode: 'mercadopago', env: 'disabled', projection: { paid_through: paidThrough }, subscriptions: [{ id: 'sub_1', plan_id: 'professional', status: subStatus, cancel_at_period_end: false, paid_through: paidThrough }], payments }, extraBill),
      pubBilling
    ));
    const root = h.makeEl('au-root');
    vm.runInNewContext(src, h.ctx, { filename: 'auth_ui.js' });
    h.ctx.V.acceso();
    await flushPromises();
    return root.innerHTML;
  };

  // Caso 1: Ausencia de pagos
  const htmlNone = await renderAdminWithPayments([], 'pending', null);
  assert.match(htmlNone, /Sin pagos registrados en Mercado Pago/);
  assert.match(htmlNone, /Sin vigencia registrada/);
  assert.match(htmlNone, /Verificar estado en servidor/);
  assert.match(htmlNone, /Solicitar cancelación/);
  assert.doesNotMatch(htmlNone, /\bundefined\b/);

  // Caso 2: Pago aprobado (campos reales de sanitizePaymentForOrg)
  const htmlApproved = await renderAdminWithPayments([{
    id: 'paymp_1',
    mp_payment_id: 'mp_1',
    subscription_id: 'sub_1',
    currency_id: 'ARS',
    transaction_amount: 24000,
    transaction_amount_refunded: 0,
    mp_status: 'approved',
    mp_status_detail: 'accredited',
    effective_financial_state: 'settled_approved',
    date_approved: '2026-12-10T10:00:00.000Z',
    period_start: '2026-12-10T10:00:00.000Z',
    period_end: '2027-01-10T10:00:00.000Z',
    updated_at: '2026-12-10T10:00:00.000Z'
  }], 'active', '2027-01-10T10:00:00.000Z');
  assert.match(htmlApproved, /Aprobado · accredited/);
  assert.match(htmlApproved, /aprobado /);
  assert.match(htmlApproved, /Activa/);
  assert.doesNotMatch(htmlApproved, /Descargar comprobante/, 'no debe mostrar enlaces de comprobantes cuando receipts_available=false');
  assert.doesNotMatch(htmlApproved, /\bundefined\b/);

  // Caso 2b: Comprobantes visibles SOLO cuando receipts_available=true con URL HTTPS
  const htmlReceipts = await renderAdminWithPayments([], 'active', '2027-01-10T10:00:00.000Z', {
    receipts: [
      { id: 'rec_1', label: 'Recibo Diciembre', issued_at: '2026-12-10T10:00:00.000Z', url: 'https://www.mercadopago.com.ar/receipt/1' },
      { id: 'rec_bad', label: 'Inseguro', issued_at: '2026-12-10T10:00:00.000Z', url: 'javascript:alert(1)' }
    ]
  }, { receipts_available: true, receipts_note: 'Comprobantes disponibles.' });
  assert.match(htmlReceipts, /https:\/\/www\.mercadopago\.com\.ar\/receipt\/1/);
  assert.doesNotMatch(htmlReceipts, /javascript:alert/);

  // Caso 3: Pago rechazado (campos reales de sanitizePaymentForOrg)
  const htmlRejected = await renderAdminWithPayments([{
    id: 'paymp_2',
    mp_payment_id: 'mp_2',
    subscription_id: 'sub_1',
    currency_id: 'ARS',
    transaction_amount: 24000,
    transaction_amount_refunded: 0,
    mp_status: 'rejected',
    mp_status_detail: 'cc_rejected_other_reason',
    effective_financial_state: 'rejected',
    date_approved: null,
    period_start: null,
    period_end: null,
    updated_at: '2026-12-11T10:00:00.000Z'
  }], 'past_due', '2027-01-15T00:00:00.000Z');
  assert.match(htmlRejected, /Rechazado · cc_rejected_other_reason/);
  assert.match(htmlRejected, /actualizado /);
  assert.match(htmlRejected, /Pago atrasado \(en gracia\)/);
  assert.match(htmlRejected, /MP_ENV=disabled/);
  assert.match(htmlRejected, /Sin comprobantes emitidos aún/);
  assert.doesNotMatch(htmlRejected, /\bundefined\b/);

  // Caso 4: Estado financiero no verificable (neutral y explícito, sin inventar fecha)
  const htmlUnknown = await renderAdminWithPayments([{
    id: 'paymp_3',
    mp_payment_id: 'mp_3',
    subscription_id: 'sub_1',
    currency_id: 'ARS',
    transaction_amount: 24000,
    transaction_amount_refunded: 0,
    mp_status: null,
    mp_status_detail: '',
    effective_financial_state: 'unknown_future_state',
    date_approved: null,
    period_start: null,
    period_end: null,
    updated_at: null
  }], 'suspended', null);
  assert.match(htmlUnknown, /Estado financiero no verificable \(sin fecha verificable\)/);
  assert.match(htmlUnknown, /Sin vigencia registrada/);
  assert.doesNotMatch(htmlUnknown, /\bundefined\b/);

  // Caso 5: Rol usuario (sin acceso a detalle comercial privado ni botones de cancelación)
  let calledBilling = false;
  const userHarness = createMinimalDomHarness('#/acceso', async (url) => {
    if (url.endsWith('/billing/status')) calledBilling = true;
    return makeFetchFor(
      { id: 'u2', nombre: 'Juan Lector', email: 'juan@norte.test', role: 'usuario', orgId: 'org_1', emailVerified: true, providers: [{ provider: 'email_password', email: 'juan@norte.test', verified: true }] },
      { role: 'usuario', org_name: 'Consultora Norte', plan: { id: 'professional', etiqueta_display: 'Professional' }, subscription_status: 'active' },
      { ok: false }
    )(url);
  });
  const userRoot = userHarness.makeEl('au-root');
  vm.runInNewContext(src, userHarness.ctx, { filename: 'auth_ui.js' });
  userHarness.ctx.V.acceso();
  await flushPromises();
  assert.equal(calledBilling, false, 'rol usuario no debe consultar /billing/status');
  assert.match(userRoot.innerHTML, /solo lectura/i);
  assert.doesNotMatch(userRoot.innerHTML, /Solicitar cancelación|Verificar estado en servidor/);
});

test('UX06: index.html carga plans_ui.js y platform_ui.js enlaza #/planes y soporta ?tab=facturacion', () => {
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const pf = fs.readFileSync(path.join(ROOT, 'platform_ui.js'), 'utf8');
  const idxAuth = html.indexOf('<script src="auth_ui.js"></script>');
  const idxPlans = html.indexOf('<script src="plans_ui.js"></script>');
  assert.ok(idxAuth > 0 && idxPlans > idxAuth, 'plans_ui.js debe cargarse después de auth_ui.js');
  assert.match(pf, /href="#\/planes">Planes<\/a>/);
  assert.match(pf, /'facturacion'\]\.includes\(t\)/);
  assert.match(pf, /Precio no configurado/);
  assert.match(pf, /No disponible \(deshabilitado\)/);
});

test('UX07: Integración owner_security (MP_ENV/MP_ACCESS_TOKEN/MP_WEBHOOK_SECRET) y round-trip backup/restore/rollback de cuentas individuales', async () => {
  // Parte A: estados honestos de Mercado Pago en getIntegrationsStatus
  const stEmpty = { owner_credential: null, owner_mfa: { enabled: false }, owner_bootstrap: { consumed_at: null } };
  const prevMpEnv = process.env.MP_ENV;
  const prevMpTok = process.env.MP_ACCESS_TOKEN;
  const prevMpSec = process.env.MP_WEBHOOK_SECRET;
  try {
    process.env.MP_ENV = 'disabled';
    delete process.env.MP_ACCESS_TOKEN;
    delete process.env.MP_WEBHOOK_SECRET;
    let mp = ownerSecurity.getIntegrationsStatus(stEmpty).find((i) => i.id === 'mercado_pago');
    assert.equal(mp.estado, 'disabled');
    assert.equal(mp.activo, false);
    assert.equal(mp.configured, false);

    process.env.MP_ENV = 'sandbox';
    mp = ownerSecurity.getIntegrationsStatus(stEmpty).find((i) => i.id === 'mercado_pago');
    assert.equal(mp.estado, 'missing_credentials');
    assert.equal(mp.activo, false);

    process.env.MP_ACCESS_TOKEN = 'fake_tok_never_leaked';
    process.env.MP_WEBHOOK_SECRET = 'fake_sec_never_leaked';
    mp = ownerSecurity.getIntegrationsStatus(stEmpty).find((i) => i.id === 'mercado_pago');
    assert.equal(mp.estado, 'credentials_present_unverified');
    assert.equal(mp.configured, true);
    assert.equal(mp.activo, false, 'presencia de env vars no implica que Mercado Pago esté operativo');
    assert.doesNotMatch(JSON.stringify(mp), /fake_tok_never_leaked|fake_sec_never_leaked/);
  } finally {
    if (prevMpEnv === undefined) delete process.env.MP_ENV; else process.env.MP_ENV = prevMpEnv;
    if (prevMpTok === undefined) delete process.env.MP_ACCESS_TOKEN; else process.env.MP_ACCESS_TOKEN = prevMpTok;
    if (prevMpSec === undefined) delete process.env.MP_WEBHOOK_SECRET; else process.env.MP_WEBHOOK_SECRET = prevMpSec;
  }

  // Parte B: round-trip backup/restore/rollback para individual_users y personal_workspaces
  const srv = await createTestServer({ mpEnv: 'disabled' });
  try {
    const owner = await srv.loginOwner();

    // Crear usuario individual real y verificarlo
    await srv.req('POST', '/api/auth/register', {
      body: { nombre: 'Sofía Backup', email: 'sofia.bk@ciudadana.test', password: 'Sofia!Pass#2026' }
    });
    const vfEvt = srv.capturedTokens.find((t) => t.purpose === 'email_verify' && t.userKind === 'individual');
    assert.ok(vfEvt && vfEvt.token);
    await srv.req('POST', '/api/auth/verify-email', { body: { token: vfEvt.token } });
    srv.platform.updateState((st) => {
      const u = st.individual_users.find((x) => x.email === 'sofia.bk@ciudadana.test');
      st.personal_workspaces[u.id] = { dossiers: [{ id: 'dos_1', titulo: 'Nota personal' }], follows: [], notes: [] };
    });

    const exp = await srv.req('POST', '/api/owner/backups/export', { token: owner.token });
    assert.equal(exp.status, 200);
    const bundle = exp.json.bundle;
    assert.equal(bundle.counts.individual_users, 1);
    assert.equal(bundle.payload.individual_users.length, 1);
    const exportedUser = bundle.payload.individual_users[0];
    assert.equal('passwordHash' in exportedUser, false, 'no debe exportar passwordHash');
    assert.equal('passwordSalt' in exportedUser, false, 'no debe exportar passwordSalt');
    assert.equal('passwordKdf' in exportedUser, false, 'no debe exportar passwordKdf');
    assert.equal('passwordPepperMode' in exportedUser, false, 'no debe exportar passwordPepperMode');
    assert.equal(bundle.payload.personal_workspaces[exportedUser.id].dossiers.length, 1);

    // Validación negativa: bundle con passwordHash o role='owner' en individual_users debe rechazarse
    const badCredBundle = JSON.parse(JSON.stringify(bundle));
    badCredBundle.payload.individual_users[0].passwordHash = 'leak';
    badCredBundle.integrity.payload_sha256 = crypto.createHash('sha256').update(JSON.stringify(badCredBundle.payload, Object.keys(badCredBundle.payload).sort())).digest('hex');
    assert.equal(srv.platform.validateBackupBundle(badCredBundle).ok, false);

    // Mutar estado personal y restaurar backup -> recupera nota personal y preserva contraseña existente
    srv.platform.updateState((st) => {
      st.personal_workspaces[exportedUser.id] = { dossiers: [], follows: [], notes: [] };
    });
    const restoreRes = await srv.req('POST', '/api/owner/backups/restore', { token: owner.token, body: { bundle } });
    assert.equal(restoreRes.status, 200, restoreRes.text);
    assert.equal(restoreRes.json.restored_counts.individual_users, 1);
    const afterRestore = srv.platform.loadState();
    assert.equal(afterRestore.personal_workspaces[exportedUser.id].dossiers.length, 1);
    const restoredLogin = await srv.req('POST', '/api/auth/login', {
      body: { kind: 'client', email: 'sofia.bk@ciudadana.test', password: 'Sofia!Pass#2026' }
    });
    assert.equal(restoredLogin.status, 200, 'credencial existente debe preservarse tras restore');

    // Rollback vuelve al snapshot previo (0 dossiers)
    const rbRes = await srv.req('POST', '/api/owner/backups/rollback', { token: owner.token, body: { rollback_id: restoreRes.json.rollback_id } });
    assert.equal(rbRes.status, 200, rbRes.text);
    assert.equal(srv.platform.loadState().personal_workspaces[exportedUser.id].dossiers.length, 0);
  } finally {
    await srv.close();
  }
});
