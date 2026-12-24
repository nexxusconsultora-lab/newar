import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const platformCore = require('../platform_core.js');
const { createPlatformService } = require('../platform_server.js');
const ownerSecurity = require('../owner_security.js');

const ROOT = process.cwd();

async function httpReq(baseUrl, method, urlPath, body, token) {
  const headers = {};
  if (token) headers['Authorization'] = 'Bearer ' + token;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(baseUrl + urlPath, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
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

  // 1. platform_core: 3 entornos + RBAC
  await check('platform_core define los 3 entornos diferenciados y matriz RBAC', () => {
    assert.deepEqual(Object.keys(platformCore.ENVIRONMENTS).sort(), ['clientes', 'owner', 'public']);
    assert.equal(platformCore.canAccessEnvironment('owner', 'owner'), true);
    assert.equal(platformCore.canAccessEnvironment('org_admin', 'owner'), false);
    assert.equal(platformCore.canAccessEnvironment('analista', 'owner'), false);
    assert.equal(platformCore.canAccessEnvironment('usuario', 'owner'), false);
    assert.equal(platformCore.canAccessEnvironment('public', 'owner'), false);
    assert.equal(platformCore.canAccessEnvironment('public', 'public'), true);
    assert.equal(platformCore.canAccessEnvironment('public', 'clientes'), false);

    assert.equal(platformCore.hasPermission('owner', 'owner:publish'), true);
    assert.equal(platformCore.hasPermission('org_admin', 'owner:console'), false);
    assert.equal(platformCore.hasPermission('org_admin', 'org:manage_users'), true);
    assert.equal(platformCore.hasPermission('analista', 'org:write_dossiers'), true);
    assert.equal(platformCore.hasPermission('analista', 'org:manage_users'), false);
    assert.equal(platformCore.hasPermission('usuario', 'org:write_dossiers'), false);
    assert.equal(platformCore.hasPermission('usuario', 'org:read'), true);
  });

  // 2. platform_core: 4 planes comerciales completos sin cobros activos
  await check('platform_core define 4 planes comerciales con todas las dimensiones y cobro desactivado', () => {
    const ids = platformCore.COMMERCIAL_PLANS.map((p) => p.id);
    assert.deepEqual(ids, ['ciudadano', 'professional', 'institutional', 'enterprise']);
    for (const p of platformCore.COMMERCIAL_PLANS) {
      assert.equal(p.cobro_operativo, false);
      assert.equal(p.proveedores_pago, false);
      assert.ok(p.acceso_modulos.length >= 1);
      assert.ok(p.limites_uso.consultas_estadisticas_dia > 0);
      assert.ok(p.cantidad_usuarios.max >= p.cantidad_usuarios.min);
      assert.ok(p.capacidad_almacenamiento.storage_mb >= 5);
      assert.ok(p.funciones_investigacion.length > 10);
      assert.ok(p.exportaciones.length >= 2);
      assert.ok(p.informes.length >= 1);
      assert.ok(p.alertas.length > 5);
      assert.ok(p.administracion_espacios.length > 5);
    }
    const limOk = platformCore.validatePlanLimits('ciudadano', { users: 1, dossiers: 3, follows: 5 });
    assert.equal(limOk.ok, true);
    const limBad = platformCore.validatePlanLimits('ciudadano', { users: 2, dossiers: 4 });
    assert.equal(limBad.ok, false);
    assert.equal(limBad.violations.length, 2);
  });

  // 3. platform_core: reglas invariables de publicidad
  await check('platform_core aisla publicidad de búsquedas, rankings, indicadores, informes y espacios privados', () => {
    const adCfg = platformCore.sanitizeAdConfig({
      enabled_in_public_free: true,
      external_providers_enabled: true, // intenta forzar proveedor externo -> debe bloquearse
      slots: [{ id: 's1', titulo: 'Aviso', texto: 'Institucional', enlace: 'javascript:alert(1)', activo: true }]
    });
    assert.equal(adCfg.external_providers_enabled, false);
    assert.equal(adCfg.slots[0].enlace, '');
    assert.equal(adCfg.policy.no_altera_busquedas, true);
    assert.equal(adCfg.policy.no_influye_rankings, true);
    assert.equal(adCfg.policy.no_modifica_indicadores, true);
    assert.equal(adCfg.policy.no_interviene_informes, true);

    assert.equal(platformCore.filterAdSlotsForRoute(adCfg, 'inicio', 'public').length, 1);
    for (const blocked of ['owner', 'espacio-clientes', 'workspace', 'casos', 'informes', 'buscar', 'estadisticas']) {
      assert.equal(platformCore.filterAdSlotsForRoute(adCfg, blocked, 'public').length, 0);
    }
    assert.equal(platformCore.filterAdSlotsForRoute(adCfg, 'inicio', 'clientes').length, 0);
  });

  // 4. Servidor real aislado: auth scrypt, RBAC, aislamiento multi-org, respaldos SHA-256 e integridad
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m10-test-'));
  const app = express();
  const TEST_BOOTSTRAP_TOK = 'test-m10-bootstrap-token-998877665544332211';
  const svc = createPlatformService({ rootDir: ROOT, storeDir: tmpStore, ownerBootstrapToken: TEST_BOOTSTRAP_TOK });
  svc.attachToExpress(app, express);
  const srv = await new Promise((resolve) => {
    const s = http.createServer(app);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const ownerPass = 'ClaveMaestraSegura#26!';
  const userPass = 'ClaveUser12!';
  let ownerTotpSecret = '';

  try {
    let ownerToken = '';
    await check('Status público inicial muestra claim_required sin exponer secretos', async () => {
      const r = await httpReq(baseUrl, 'GET', '/api/platform/status');
      assert.equal(r.status, 200);
      assert.equal(r.data.mode, 'server');
      assert.equal(r.data.owner_auth.claim_required, true);
      assert.equal(JSON.stringify(r.data).includes('passwordHash'), false);
    });

    await check('Bootstrap exclusivo por CLI crea OWNER único, bloquea ruta HTTP (404) y es idempotente', async () => {
      const removedRoute = await httpReq(baseUrl, 'POST', '/api/auth/owner/claim', {
        email: 'owner@nexus.org',
        passcode: ownerPass,
        bootstrap_token: TEST_BOOTSTRAP_TOK
      });
      assert.equal(removedRoute.status, 404);

      const envBoot = Object.assign({}, process.env, {
        NEWAR_OWNER_BOOTSTRAP_TOKEN: TEST_BOOTSTRAP_TOK,
        NEWAR_OWNER_INIT_PASSWORD: ownerPass
      });
      execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'owner@nexus.org', '--name', 'Director', '--store-dir', tmpStore], {
        cwd: ROOT,
        env: envBoot,
        stdio: 'pipe'
      });
      const out2 = execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'otro@test.org', '--store-dir', tmpStore], {
        cwd: ROOT,
        env: envBoot,
        encoding: 'utf8'
      });
      assert.match(out2, /Idempotente/i);

      const loginPre = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        kind: 'owner',
        email: 'owner@nexus.org',
        passcode: ownerPass
      });
      assert.equal(loginPre.status, 200);
      assert.ok(loginPre.data.token);
      assert.equal(loginPre.data.user.role, 'owner');
      ownerToken = loginPre.data.token;

      // Enrolar MFA TOTP obligatorio
      const mfaStart = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/start', {}, ownerToken);
      assert.equal(mfaStart.status, 200);
      ownerTotpSecret = mfaStart.data.manual_secret;
      const stepNow = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
      const mfaConfirm = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/confirm', {
        totp_code: ownerSecurity.computeTotp(ownerTotpSecret, stepNow)
      }, ownerToken);
      assert.equal(mfaConfirm.status, 200);
      assert.equal(mfaConfirm.data.recovery_codes.length, 10);
    });

    await check('Login Owner rechaza clave errónea (401), permite correcta con MFA y aplica rate limit (429)', async () => {
      const wrong = await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'owner', email: 'owner@nexus.org', passcode: 'Incorrecta99' });
      assert.equal(wrong.status, 401);

      const nextStep = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS) + 1;
      const good = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        kind: 'owner',
        email: 'owner@nexus.org',
        passcode: ownerPass,
        totp_code: ownerSecurity.computeTotp(ownerTotpSecret, nextStep)
      });
      assert.equal(good.status, 200);
      assert.ok(good.data.token);
      ownerToken = good.data.token;

      // Forzar 10 fallos seguidos para verificar rate-limit 429
      for (let i = 0; i < 10; i++) {
        await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'client', email: 'brute@org.test', password: userPass });
      }
      const blocked = await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'client', email: 'brute@org.test', password: userPass });
      assert.equal(blocked.status, 429);
    });

    let orgAId = '';
    let orgBId = '';
    let adminAToken = '';
    let analystBToken = '';
    let readerAToken = '';

    await check('Owner crea dos organizaciones aisladas y usuarios con cuotas de plan', async () => {
      const oA = await httpReq(baseUrl, 'POST', '/api/owner/orgs', { nombre: 'Municipalidad Norte', plan: 'professional' }, ownerToken);
      const oB = await httpReq(baseUrl, 'POST', '/api/owner/orgs', { nombre: 'Cámara Minera', plan: 'ciudadano' }, ownerToken);
      assert.equal(oA.status, 201);
      assert.equal(oB.status, 201);
      orgAId = oA.data.org.id;
      orgBId = oB.data.org.id;

      // Org A: admin + usuario lectura
      const uA = await httpReq(baseUrl, 'POST', '/api/owner/users', {
        org_id: orgAId, nombre: 'Admin A', email: 'admin-a@org.test', role: 'org_admin', password: userPass
      }, ownerToken);
      const rA = await httpReq(baseUrl, 'POST', '/api/owner/users', {
        org_id: orgAId, nombre: 'Lector A', email: 'lector-a@org.test', role: 'usuario', password: userPass
      }, ownerToken);
      assert.equal(uA.status, 201);
      assert.equal(rA.status, 201);

      // Org B: plan ciudadano max_users = 1 -> primero pasa, segundo bloquea (409)
      const uB1 = await httpReq(baseUrl, 'POST', '/api/owner/users', {
        org_id: orgBId, nombre: 'Analista B', email: 'analista-b@org.test', role: 'analista', password: userPass
      }, ownerToken);
      assert.equal(uB1.status, 201);
      const uB2 = await httpReq(baseUrl, 'POST', '/api/owner/users', {
        org_id: orgBId, nombre: 'Extra B', email: 'extra-b@org.test', role: 'analista', password: userPass
      }, ownerToken);
      assert.equal(uB2.status, 409);

      const lA = await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'client', email: 'admin-a@org.test', password: userPass });
      const lR = await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'client', email: 'lector-a@org.test', password: userPass });
      const lB = await httpReq(baseUrl, 'POST', '/api/auth/login', { kind: 'client', email: 'analista-b@org.test', password: userPass });
      adminAToken = lA.data.token;
      readerAToken = lR.data.token;
      analystBToken = lB.data.token;
      assert.ok(adminAToken && readerAToken && analystBToken);
    });

    await check('Aislamiento estricto multi-organización y bloqueo de escalada de privilegios', async () => {
      // Anónimo no accede a Owner ni Clientes
      assert.equal((await httpReq(baseUrl, 'GET', '/api/owner/dashboard')).status, 401);
      assert.equal((await httpReq(baseUrl, 'GET', `/api/orgs/${orgAId}/workspace`)).status, 401);

      // Cliente nunca accede a NEWAR OWNER
      const denyOwner = await httpReq(baseUrl, 'GET', '/api/owner/dashboard', undefined, adminAToken);
      assert.equal(denyOwner.status, 403);

      // Org B no puede leer ni escribir en Org A
      const crossRead = await httpReq(baseUrl, 'GET', `/api/orgs/${orgAId}/workspace`, undefined, analystBToken);
      assert.equal(crossRead.status, 403);
      const crossWrite = await httpReq(baseUrl, 'POST', `/api/orgs/${orgAId}/dossiers`, { titulo: 'Intruso' }, analystBToken);
      assert.equal(crossWrite.status, 403);

      // Rol usuario (solo lectura) no puede crear dossiers
      const readerWrite = await httpReq(baseUrl, 'POST', `/api/orgs/${orgAId}/dossiers`, { titulo: 'No permitido' }, readerAToken);
      assert.equal(readerWrite.status, 403);

      // org_admin no puede crear cuenta owner
      const esc = await httpReq(baseUrl, 'POST', `/api/orgs/${orgAId}/members`, {
        nombre: 'Fake Owner', email: 'fake@org.test', role: 'owner', password: userPass
      }, adminAToken);
      assert.equal(esc.status, 403);

      // Admin A crea dossier privado en su propia org
      const dosOk = await httpReq(baseUrl, 'POST', `/api/orgs/${orgAId}/dossiers`, {
        titulo: 'Dossier Privado Norte',
        hechos_comprobados: [{ texto: 'Resolución 12/2026', fuente: 'Boletín' }]
      }, adminAToken);
      assert.equal(dosOk.status, 201);
      const wsB = await httpReq(baseUrl, 'GET', `/api/orgs/${orgBId}/workspace`, undefined, analystBToken);
      assert.equal(wsB.status, 200);
      assert.equal(wsB.data.dossiers.length, 0);
    });

    await check('Respaldo SHA-256, rechazo ante alteración, restauración con snapshot previo y reversión', async () => {
      const exp = await httpReq(baseUrl, 'POST', '/api/owner/backups/export', undefined, ownerToken);
      assert.equal(exp.status, 200);
      const bundle = exp.data.bundle;
      assert.equal(bundle.schema, 'newar_owner_platform_backup_v1');
      assert.equal(bundle.counts.orgs, 2);

      // Tampering rechazado
      const tampered = JSON.parse(JSON.stringify(bundle));
      tampered.payload.version = '99.9.9-tampered';
      const badRestore = await httpReq(baseUrl, 'POST', '/api/owner/backups/restore', { bundle: tampered }, ownerToken);
      assert.equal(badRestore.status, 400);

      // Modificar estado (crear 3ra org) y luego restaurar al backup de 2 orgs -> debe crear rollback_id
      const oC = await httpReq(baseUrl, 'POST', '/api/owner/orgs', { nombre: 'Org Temporal', plan: 'professional' }, ownerToken);
      assert.equal(oC.status, 201);

      const rst = await httpReq(baseUrl, 'POST', '/api/owner/backups/restore', { bundle }, ownerToken);
      assert.equal(rst.status, 200);
      assert.ok(rst.data.rollback_id);
      assert.equal(rst.data.restored_counts.orgs, 2);

      // Revertir al snapshot previo -> recupera las 3 orgs
      const rb = await httpReq(baseUrl, 'POST', '/api/owner/backups/rollback', { rollback_id: rst.data.rollback_id }, ownerToken);
      assert.equal(rb.status, 200);
      const dash = await httpReq(baseUrl, 'GET', '/api/owner/dashboard', undefined, ownerToken);
      assert.equal(dash.data.orgs.length, 3);
      // Verificar que los rechazos de seguridad quedaron registrados en bitácora de auditoría
      const deniedActions = dash.data.audit_log.filter((a) => a.status === 'denied').map((a) => a.action);
      assert.ok(deniedActions.includes('authz_owner_denied'));
      assert.ok(deniedActions.includes('authz_cross_org_denied'));
    });

    await check('Integridad SHA-256 captura línea base y verifica consistencia JSON', async () => {
      const cap = await httpReq(baseUrl, 'POST', '/api/owner/integrity/baseline', undefined, ownerToken);
      assert.equal(cap.status, 200);
      assert.equal(cap.data.report.has_baseline, true);
      assert.equal(cap.data.report.json_consistency_ok, true);
      assert.equal(cap.data.report.changed_files.length, 0);
      assert.equal(cap.data.report.ad_isolation_verified, true);
    });

    await check('server.js bloquea rutas privadas (/.newar-store, /platform_server.js, /scripts)', async () => {
      const serverApp = require('../server.js');
      const liveSrv = await new Promise((resolve) => {
        const s = http.createServer(serverApp);
        s.listen(0, '127.0.0.1', () => resolve(s));
      });
      const liveUrl = `http://127.0.0.1:${liveSrv.address().port}`;
      try {
        for (const p of ['/.newar-store/platform_state.json', '/platform_server.js', '/scripts/auditoria_seguridad.py', '/.env.example']) {
          const r = await fetch(liveUrl + p);
          assert.equal(r.status, 404, `Debe bloquear ${p}`);
        }
      } finally {
        await new Promise((res) => liveSrv.close(res));
      }
    });

    console.log(`\nMACRO 10 TESTS OK (${passed}/${passed} aprobados)`);
  } finally {
    await new Promise((resolve) => srv.close(resolve));
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('MACRO10_TEST_FAIL:', err);
  process.exit(1);
});
