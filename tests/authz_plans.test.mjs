import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');
const authzMod = require('../authz_service.js');
const ownerSecurity = require('../owner_security.js');

const ROOT = process.cwd();

async function httpReq(baseUrl, method, urlPath, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (opts.token) headers['Authorization'] = 'Bearer ' + opts.token;
  if (opts.cookie) headers['Cookie'] = opts.cookie;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(baseUrl + urlPath, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data };
}

async function runTests() {
  let passed = 0;
  const check = (label, fn) => Promise.resolve().then(fn).then(() => {
    passed++;
    console.log('OK:', label);
  });

  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-authz-test-'));
  const app = express();
  const capturedTokens = [];
  const TEST_BOOTSTRAP_TOK = 'test-authz-bootstrap-token-998877665544332211';
  const svc = createPlatformService({
    rootDir: ROOT,
    storeDir: tmpStore,
    ownerBootstrapToken: TEST_BOOTSTRAP_TOK,
    onTokenGenerated: (evt) => capturedTokens.push(evt)
  });
  svc.attachToExpress(app, express);
  const srv = await new Promise((resolve) => {
    const s = http.createServer(app);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const ownerPass = 'ClaveMaestraSegura#26!';
  const userPass = 'ClaveClienteUnica#26';

  try {
    // Bootstrap OWNER exclusivamente vía CLI + login + MFA TOTP obligatorio
    const removedClaim = await httpReq(baseUrl, 'POST', '/api/auth/owner/claim', {
      body: { email: 'owner@newar.local', nombre: 'Owner', passcode: ownerPass, bootstrap_token: TEST_BOOTSTRAP_TOK }
    });
    assert.equal(removedClaim.status, 404);

    execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'owner@newar.local', '--name', 'Owner', '--store-dir', tmpStore], {
      cwd: ROOT,
      env: Object.assign({}, process.env, {
        NEWAR_OWNER_BOOTSTRAP_TOKEN: TEST_BOOTSTRAP_TOK,
        NEWAR_OWNER_INIT_PASSWORD: ownerPass
      }),
      stdio: 'pipe'
    });
    const loginOwner = await httpReq(baseUrl, 'POST', '/api/auth/login', {
      body: { kind: 'owner', email: 'owner@newar.local', passcode: ownerPass }
    });
    assert.equal(loginOwner.status, 200);
    const ownerToken = loginOwner.data.token;
    const mfaStart = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/start', { token: ownerToken });
    assert.equal(mfaStart.status, 200);
    const stepNow = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
    const mfaOk = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/confirm', {
      token: ownerToken,
      body: { totp_code: ownerSecurity.computeTotp(mfaStart.data.manual_secret, stepNow) }
    });
    assert.equal(mfaOk.status, 200);

    // 1. Catálogo real y OWNER fuera del catálogo comercial
    await check('Catálogo authz excluye OWNER, mapea free->ciudadano y no simula cobros', async () => {
      assert.equal(authzMod.normalizePlanId('owner'), null);
      assert.equal(authzMod.normalizePlanId('free'), 'ciudadano');

      const cat = await httpReq(baseUrl, 'GET', '/api/owner/authz/catalog', { token: ownerToken });
      assert.equal(cat.status, 200);
      assert.equal(cat.data.catalog.owner_outside_catalog, true);
      assert.equal(cat.data.catalog.billing_enabled, false);
      assert.deepEqual(cat.data.catalog.commercial_plan_ids, ['ciudadano', 'professional', 'institutional', 'enterprise']);
      for (const p of cat.data.catalog.plans) {
        assert.equal(p.cobro_operativo, false);
        assert.equal(p.proveedores_pago, false);
        assert.equal('owner:global_control' in p.entitlements, false);
      }
      assert.ok(cat.data.catalog.unimplemented_items.length >= 4);
    });

    // Crear Org Free (ciudadano), Org Pro (professional), Org Ent (enterprise)
    const orgFreeRes = await httpReq(baseUrl, 'POST', '/api/owner/orgs', {
      token: ownerToken,
      body: { nombre: 'Org Gratuita', plan: 'free' }
    });
    assert.equal(orgFreeRes.status, 201);
    assert.equal(orgFreeRes.data.org.plan, 'ciudadano');
    const orgFreeId = orgFreeRes.data.org.id;

    const orgProRes = await httpReq(baseUrl, 'POST', '/api/owner/orgs', {
      token: ownerToken,
      body: { nombre: 'Org Profesional', plan: 'professional' }
    });
    assert.equal(orgProRes.status, 201);
    const orgProId = orgProRes.data.org.id;

    const orgEntRes = await httpReq(baseUrl, 'POST', '/api/owner/orgs', {
      token: ownerToken,
      body: { nombre: 'Org Enterprise', plan: 'enterprise' }
    });
    assert.equal(orgEntRes.status, 201);
    const orgEntId = orgEntRes.data.org.id;

    // Usuarios
    assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/users', {
      token: ownerToken,
      body: { org_id: orgFreeId, nombre: 'Admin Free', email: 'free-admin@test.org', role: 'org_admin', password: userPass }
    })).status, 201);
    assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/users', {
      token: ownerToken,
      body: { org_id: orgProId, nombre: 'Admin Pro', email: 'pro-admin@test.org', role: 'org_admin', password: userPass }
    })).status, 201);
    assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/users', {
      token: ownerToken,
      body: { org_id: orgProId, nombre: 'Analista Pro', email: 'pro-analyst@test.org', role: 'analista', password: userPass }
    })).status, 201);
    assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/users', {
      token: ownerToken,
      body: { org_id: orgEntId, nombre: 'Lector Ent', email: 'ent-user@test.org', role: 'usuario', password: userPass }
    })).status, 201);
    assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/users', {
      token: ownerToken,
      body: { org_id: orgEntId, nombre: 'Admin Ent', email: 'ent-admin@test.org', role: 'org_admin', password: userPass }
    })).status, 201);

    // Registrar cuenta individual Free (ciudadano)
    const regInd = await httpReq(baseUrl, 'POST', '/api/auth/register', {
      body: { nombre: 'Ciudadano Libre', email: 'ciudadano@test.org', password: userPass }
    });
    assert.equal(regInd.status, 202);
    const verifyEvt = capturedTokens.find((t) => t.purpose === 'email_verify');
    assert.ok(verifyEvt && verifyEvt.token);
    const verRes = await httpReq(baseUrl, 'POST', '/api/auth/verify-email', { body: { token: verifyEvt.token } });
    assert.equal(verRes.status, 200);

    const loginFreeAdmin = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'free-admin@test.org', password: userPass } })).data.token;
    const loginProAdmin = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'pro-admin@test.org', password: userPass } })).data.token;
    const loginProAnalyst = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'pro-analyst@test.org', password: userPass } })).data.token;
    const loginEntUser = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'ent-user@test.org', password: userPass } })).data.token;
    const loginEntAdmin = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'ent-admin@test.org', password: userPass } })).data.token;
    const loginInd = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'ciudadano@test.org', password: userPass } })).data.token;

    // 2. Prueba negativa obligatoria: Free intenta función Professional -> 403
    await check('NEGATIVA: usuario/org Free (ciudadano) recibe 403 en funciones Professional', async () => {
      const dosFree = await httpReq(baseUrl, 'POST', `/api/orgs/${orgFreeId}/dossiers`, {
        token: loginFreeAdmin,
        body: { titulo: 'Dossier no permitido en Free' }
      });
      assert.equal(dosFree.status, 403);
      assert.equal(dosFree.data.code, 'PLAN_UPGRADE_REQUIRED');

      const folFree = await httpReq(baseUrl, 'POST', `/api/orgs/${orgFreeId}/follows`, {
        token: loginFreeAdmin,
        body: { nombre: 'Actor' }
      });
      assert.equal(folFree.status, 403);

      const expFree = await httpReq(baseUrl, 'GET', `/api/orgs/${orgFreeId}/export`, { token: loginFreeAdmin });
      assert.equal(expFree.status, 403);

      // Usuario individual Free conserva sus funciones gratuitas pero no entra a orgs
      const indStatus = await httpReq(baseUrl, 'GET', '/api/platform/status', { token: loginInd });
      assert.equal(indStatus.status, 200);
      const indEnt = await httpReq(baseUrl, 'GET', '/api/auth/entitlements', { token: loginInd });
      assert.equal(indEnt.status, 200);
      assert.equal(indEnt.data.access.plan.id, 'ciudadano');
      assert.equal(indEnt.data.access.entitlements['public:read'], true);
      assert.equal(indEnt.data.access.entitlements['org:dossiers_write'], false);
      const indCross = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
        token: loginInd,
        body: { titulo: 'Intrusión individual' }
      });
      assert.equal(indCross.status, 403);
    });

    // 3. Prueba negativa obligatoria: miembro intenta leer otra organización -> 403
    await check('NEGATIVA: miembro de Org Pro recibe 403 al leer o exportar Org Enterprise', async () => {
      const r1 = await httpReq(baseUrl, 'GET', `/api/orgs/${orgEntId}/workspace`, { token: loginProAnalyst });
      assert.equal(r1.status, 403);
      assert.equal(r1.data.code, 'CROSS_ORG_DENIED');
      const r2 = await httpReq(baseUrl, 'GET', `/api/orgs/${orgEntId}/export`, { token: loginProAnalyst });
      assert.equal(r2.status, 403);
    });

    // 4. Prueba negativa obligatoria: org_admin intenta actuar como OWNER -> 403
    await check('NEGATIVA: org_admin (incluso Enterprise) recibe 403 en todas las rutas OWNER', async () => {
      assert.equal((await httpReq(baseUrl, 'GET', '/api/owner/dashboard', { token: loginEntAdmin })).status, 403);
      assert.equal((await httpReq(baseUrl, 'GET', '/api/owner/authz/catalog', { token: loginEntAdmin })).status, 403);
      assert.equal((await httpReq(baseUrl, 'PUT', '/api/owner/plans', {
        token: loginEntAdmin,
        body: { plan_id: 'ciudadano', motivo: 'Intento no autorizado', max_users: 99 }
      })).status, 403);
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgFreeId}`, {
        token: loginEntAdmin,
        body: { plan: 'enterprise', motivo: 'Intento no autorizado' }
      })).status, 403);
    });

    // 5. Prueba negativa obligatoria: manipulación de plan vía body/query/header/cookie -> 403
    await check('NEGATIVA: manipulación de plan por body, query, header o cookie es rechazada (403)', async () => {
      const b1 = await httpReq(baseUrl, 'POST', `/api/orgs/${orgFreeId}/dossiers`, {
        token: loginFreeAdmin,
        body: { titulo: 'Bypass body', plan: 'enterprise' }
      });
      assert.equal(b1.status, 403);
      assert.equal(b1.data.code, 'PLAN_TAMPER_FORBIDDEN');

      const b2 = await httpReq(baseUrl, 'GET', `/api/auth/entitlements?plan=enterprise`, { token: loginFreeAdmin });
      assert.equal(b2.status, 403);
      assert.equal(b2.data.code, 'PLAN_TAMPER_FORBIDDEN');

      const b3 = await httpReq(baseUrl, 'GET', `/api/orgs/${orgFreeId}/workspace`, {
        token: loginFreeAdmin,
        headers: { 'X-Plan': 'enterprise' }
      });
      assert.equal(b3.status, 403);
      assert.equal(b3.data.code, 'PLAN_TAMPER_FORBIDDEN');

      const b4 = await httpReq(baseUrl, 'GET', `/api/orgs/${orgFreeId}/export`, {
        token: loginFreeAdmin,
        cookie: 'newar_plan=enterprise'
      });
      assert.equal(b4.status, 403);
      assert.equal(b4.data.code, 'PLAN_TAMPER_FORBIDDEN');

      // Confirmar que el plan en servidor sigue siendo ciudadano
      const ent = await httpReq(baseUrl, 'GET', '/api/auth/entitlements', { token: loginFreeAdmin });
      assert.equal(ent.status, 200);
      assert.equal(ent.data.access.plan.id, 'ciudadano');
    });

    // 6. El plan pago NO eleva roles administrativos
    await check('Plan Enterprise NO eleva el rol usuario a escritor ni administrador', async () => {
      const r1 = await httpReq(baseUrl, 'POST', `/api/orgs/${orgEntId}/dossiers`, {
        token: loginEntUser,
        body: { titulo: 'No permitido para lector' }
      });
      assert.equal(r1.status, 403);
      assert.equal(r1.data.code, 'ROLE_DENIED');

      const r2 = await httpReq(baseUrl, 'POST', `/api/orgs/${orgEntId}/members`, {
        token: loginEntUser,
        body: { nombre: 'X', email: 'x-ent@test.org', role: 'analista', password: userPass }
      });
      assert.equal(r2.status, 403);
    });

    // 7. Ciclo de suscripción completo (6 estados): pending, active, past_due, canceled, expired, suspended + transiciones
    await check('Ciclo de 6 estados (pending, active, past_due, canceled, expired, suspended), transiciones y fail-closed', async () => {
      // Fail-closed de estados desconocidos
      assert.equal(authzMod.normalizeSubscriptionStatus('inventado'), null);
      assert.equal(authzMod.normalizeSubscriptionStatus('inventado', { failClosed: true }), 'suspended');
      assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/orgs', {
        token: ownerToken,
        body: { nombre: 'Org Estado Inválido', plan: 'professional', subscription_status: 'inventado' }
      })).status, 400);

      // Crear dossier real en Org Pro (active)
      const created = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
        token: loginProAdmin,
        body: { titulo: 'Dossier Persistente Pro' }
      });
      assert.equal(created.status, 201);

      // OWNER sin motivo en subscription_status o active -> 400
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { subscription_status: 'expired' }
      })).status, 400);
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { active: false }
      })).status, 400);

      // Estados solo lectura + exportación: past_due, expired, canceled
      for (const st of ['past_due', 'expired', 'canceled']) {
        const ch = await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
          token: ownerToken,
          body: { subscription_status: st, motivo: 'Prueba política ' + st }
        });
        assert.equal(ch.status, 200);

        const wBlocked = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
          token: loginProAdmin,
          body: { titulo: 'No debe crearse en ' + st }
        });
        assert.equal(wBlocked.status, 403);
        assert.equal(wBlocked.data.code, 'SUBSCRIPTION_INACTIVE');
        assert.equal(wBlocked.data.preserves_data, true);

        const readOk = await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/workspace`, { token: loginProAdmin });
        assert.equal(readOk.status, 200);
        assert.equal(readOk.data.dossiers.length, 1);
        assert.equal(readOk.data.dossiers[0].titulo, 'Dossier Persistente Pro');

        const expOk = await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/export`, { token: loginProAdmin });
        assert.equal(expOk.status, 200);
        assert.equal(expOk.data.payload.dossiers.length, 1);
      }

      // canceled -> pending (permitida); pending -> expired (PROHIBIDA -> 409)
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { subscription_status: 'pending', motivo: 'Paso a revisión pendiente' }
      })).status, 200);
      assert.equal((await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
        token: loginProAdmin,
        body: { titulo: 'No permitido en pending' }
      })).status, 403);
      assert.equal((await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/workspace`, { token: loginProAdmin })).status, 200);
      assert.equal((await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/export`, { token: loginProAdmin })).status, 200);

      const badTrans = await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { subscription_status: 'expired', motivo: 'Transición inválida directa' }
      });
      assert.equal(badTrans.status, 409);
      assert.equal(badTrans.data.code, 'INVALID_STATUS_TRANSITION');

      // pending -> suspended: bloquea lectura y escritura, conserva datos y permite exportación controlada
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { subscription_status: 'suspended', motivo: 'Suspensión preventiva auditada' }
      })).status, 200);
      const susRead = await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/workspace`, { token: loginProAdmin });
      assert.equal(susRead.status, 403);
      assert.equal(susRead.data.code, 'SUBSCRIPTION_INACTIVE');
      const susWrite = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
        token: loginProAdmin,
        body: { titulo: 'No permitido en suspended' }
      });
      assert.equal(susWrite.status, 403);
      const susExp = await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/export`, { token: loginProAdmin });
      assert.equal(susExp.status, 200);
      assert.equal(susExp.data.payload.dossiers.length, 1);

      // Reactivar para las siguientes pruebas (suspended -> active)
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/orgs/${orgProId}`, {
        token: ownerToken,
        body: { subscription_status: 'active', motivo: 'Reactivación verificada' }
      })).status, 200);
    });

    // 8. Edición en vivo de matriz de permisos y cuotas por OWNER (sin tocar código)
    await check('OWNER edita matriz y cuotas en vivo; prohíbe otorgar owner:* y exige motivo', async () => {
      // Prohibido sin motivo -> 400
      assert.equal((await httpReq(baseUrl, 'PUT', '/api/owner/plans', {
        token: ownerToken,
        body: { plan_id: 'professional', max_dossiers: 1 }
      })).status, 400);

      // Prohibido otorgar owner:global_control a un plan comercial -> 403
      const esc = await httpReq(baseUrl, 'PUT', '/api/owner/plans', {
        token: ownerToken,
        body: {
          plan_id: 'enterprise',
          motivo: 'Intento de escalación prohibida',
          entitlements: { 'owner:global_control': true }
        }
      });
      assert.equal(esc.status, 403);

      // Prohibido editar "owner" como plan comercial -> 400
      assert.equal((await httpReq(baseUrl, 'PUT', '/api/owner/plans', {
        token: ownerToken,
        body: { plan_id: 'owner', motivo: 'No permitido' }
      })).status, 400);

      // Bajar max_dossiers en vivo de professional a 1 (ya tiene 1 dossier) -> el 2do debe dar 409 (prueba uso de st.plans vivo!)
      const upd = await httpReq(baseUrl, 'PUT', '/api/owner/plans', {
        token: ownerToken,
        body: {
          plan_id: 'professional',
          max_dossiers: 1,
          entitlements: { 'org:follows_write': false },
          motivo: 'Ajuste en vivo para verificar aplicación inmediata'
        }
      });
      assert.equal(upd.status, 200);

      const secondDos = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/dossiers`, {
        token: loginProAdmin,
        body: { titulo: 'Supera cuota viva de 1' }
      });
      assert.equal(secondDos.status, 409);

      const folDisabled = await httpReq(baseUrl, 'POST', `/api/orgs/${orgProId}/follows`, {
        token: loginProAdmin,
        body: { nombre: 'Deshabilitado por matriz viva' }
      });
      assert.equal(folDisabled.status, 403);
      assert.equal(folDisabled.data.code, 'PLAN_UPGRADE_REQUIRED');

      // Verificar historial y auditoría
      const dash = await httpReq(baseUrl, 'GET', '/api/owner/dashboard', { token: ownerToken });
      assert.ok(dash.data.plan_history.length >= 2);
      assert.ok(dash.data.audit_log.some((a) => a.action === 'plan_updated'));
      assert.ok(dash.data.audit_log.some((a) => a.action === 'org_plan_changed'));
      assert.ok(dash.data.audit_log.some((a) => a.action === 'authz_plan_tamper_denied'));
      assert.ok(dash.data.audit_log.some((a) => a.action === 'org_status_transition_denied'));
    });

    // 8b. Revocación inmediata de Bearer token al degradar rol o deshabilitar usuario
    await check('NEGATIVA/REGRESIÓN: PATCH user rechaza owner, exige motivo y revoca Bearer inmediatamente', async () => {
      const dash = await httpReq(baseUrl, 'GET', '/api/owner/dashboard', { token: ownerToken });
      const proAnalyst = dash.data.users.find((u) => u.email === 'pro-analyst@test.org');
      assert.ok(proAnalyst);

      // Rechazar rol owner -> 403
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/users/${proAnalyst.id}`, {
        token: ownerToken,
        body: { role: 'owner', motivo: 'Escalada prohibida' }
      })).status, 403);

      // Rechazar cambio de rol sin motivo -> 400
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/users/${proAnalyst.id}`, {
        token: ownerToken,
        body: { role: 'usuario' }
      })).status, 400);

      // Degradar a usuario con motivo -> revoca Bearer previo de inmediato (401)
      const down = await httpReq(baseUrl, 'PATCH', `/api/owner/users/${proAnalyst.id}`, {
        token: ownerToken,
        body: { role: 'usuario', motivo: 'Ajuste de rol por auditoría' }
      });
      assert.equal(down.status, 200);
      assert.ok(down.data.sessions_revoked >= 1);
      assert.equal((await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/workspace`, { token: loginProAnalyst })).status, 401);

      // Deshabilitar y comprobar 401 inmediato en Bearer nuevo
      const newLogin = (await httpReq(baseUrl, 'POST', '/api/auth/login', { body: { kind: 'client', email: 'pro-analyst@test.org', password: userPass } })).data.token;
      assert.ok(newLogin);
      assert.equal((await httpReq(baseUrl, 'PATCH', `/api/owner/users/${proAnalyst.id}`, {
        token: ownerToken,
        body: { active: false }
      })).status, 200);
      assert.equal((await httpReq(baseUrl, 'GET', `/api/orgs/${orgProId}/workspace`, { token: newLogin })).status, 401);
    });

    // 8c. Restauración de respaldo rechaza owner:* en planes comerciales y estados de suscripción inválidos
    await check('NEGATIVA: backup/restore rechaza owner:* en plan comercial y subscription_status inválido', async () => {
      const crypto = await import('node:crypto');
      const stable = (obj) => {
        if (obj === null || typeof obj !== 'object') return JSON.stringify(obj);
        if (Array.isArray(obj)) return '[' + obj.map(stable).join(',') + ']';
        return '{' + Object.keys(obj).sort().map((k) => JSON.stringify(k) + ':' + stable(obj[k])).join(',') + '}';
      };
      const exp = await httpReq(baseUrl, 'POST', '/api/owner/backups/export', { token: ownerToken });
      assert.equal(exp.status, 200);

      const b1 = JSON.parse(JSON.stringify(exp.data.bundle));
      b1.payload.plans[0].entitlements = Object.assign({}, b1.payload.plans[0].entitlements, { 'owner:global_control': true });
      b1.integrity.payload_sha256 = crypto.createHash('sha256').update(stable(b1.payload)).digest('hex');
      assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/backups/restore', { token: ownerToken, body: { bundle: b1 } })).status, 400);

      const b2 = JSON.parse(JSON.stringify(exp.data.bundle));
      b2.payload.orgs[0].subscription_status = 'estado_falso';
      b2.integrity.payload_sha256 = crypto.createHash('sha256').update(stable(b2.payload)).digest('hex');
      assert.equal((await httpReq(baseUrl, 'POST', '/api/owner/backups/restore', { token: ownerToken, body: { bundle: b2 } })).status, 400);
    });

    // 9. server.js bloquea acceso estático a /authz_service.js
    await check('server.js bloquea acceso estático directo a /authz_service.js', async () => {
      const serverApp = require('../server.js');
      const liveSrv = await new Promise((resolve) => {
        const s = http.createServer(serverApp);
        s.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const r = await fetch(`http://127.0.0.1:${liveSrv.address().port}/authz_service.js`);
        assert.equal(r.status, 404);
      } finally {
        await new Promise((res) => liveSrv.close(res));
      }
    });

    console.log(`\nAUTHZ & PLANS TESTS OK (${passed}/${passed} aprobados)`);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('AUTHZ_PLANS_TEST_FAIL:', err);
  process.exit(1);
});
