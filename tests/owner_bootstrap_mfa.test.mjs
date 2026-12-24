import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');
const ownerSecurity = require('../owner_security.js');
const appMain = require('../server.js');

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
  return { status: res.status, data, headers: res.headers };
}

async function runTests() {
  let passed = 0;
  const check = (label, fn) => Promise.resolve().then(fn).then(() => {
    passed++;
    console.log('OK:', label);
  });

  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-owner-sec-'));
  const BOOTSTRAP_TOKEN = 'env-bootstrap-secret-77889900112233445566';
  const OWNER_EMAIL = 'propietario.confirmado@ejemplo.org';
  const OWNER_PASS = 'OwnerFuerte#2026!XYZ';
  const capturedTokens = [];

  const app = express();
  const svc = createPlatformService({
    rootDir: ROOT,
    storeDir: tmpStore,
    ownerBootstrapToken: BOOTSTRAP_TOKEN,
    onTokenGenerated: (evt) => capturedTokens.push(evt)
  });
  svc.attachToExpress(app, express);
  const srv = await new Promise((resolve) => {
    const s = http.createServer(app);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;

  let ownerToken = '';
  let totpSecret = '';
  let recoveryCodes = [];
  let orgId = '';
  let orgAdminToken = '';
  let indToken = '';

  try {
    // 1. Registro público jamás puede crear OWNER
    await check('Registro público ignora role=owner y nunca crea privilegios globales', async () => {
      const reg = await httpReq(baseUrl, 'POST', '/api/auth/register', {
        body: { nombre: 'Ciudadano Común', email: 'ciudadano@ejemplo.org', password: 'ClavePublicaSegura#2026!', role: 'owner' }
      });
      assert.equal(reg.status, 202);
      const st = svc.loadState();
      assert.equal(st.owner_credential, null);
      const ind = st.individual_users.find((u) => u.email === 'ciudadano@ejemplo.org');
      assert.ok(ind);
      assert.equal(ind.role, 'member');

      // Verificar correo y loguearse como usuario individual
      const vTok = capturedTokens.find((t) => t.purpose === 'email_verify' && t.userId === ind.id).token;
      const ver = await httpReq(baseUrl, 'POST', '/api/auth/verify-email', { body: { token: vTok } });
      assert.equal(ver.status, 200);
      const logInd = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ciudadano@ejemplo.org', password: 'ClavePublicaSegura#2026!' }
      });
      assert.equal(logInd.status, 200);
      assert.equal(logInd.data.user.role, 'member');
      indToken = logInd.data.token;
    });

    // 2. Ruta pública POST /api/auth/owner/claim eliminada por completo (404)
    await check('Ruta pública POST /api/auth/owner/claim ya no existe (404 incluso con bootstrap token)', async () => {
      const r1 = await httpReq(baseUrl, 'POST', '/api/auth/owner/claim', {
        body: { email: OWNER_EMAIL, passcode: OWNER_PASS, bootstrap_token: BOOTSTRAP_TOKEN }
      });
      assert.equal(r1.status, 404);
      const st = svc.loadState();
      assert.equal(st.owner_credential, null);
    });

    // 3. Bootstrap único exclusivamente vía CLI scripts/bootstrap_owner.js + login pre-MFA
    await check('Bootstrap exclusivo por CLI crea único OWNER, invalida el token y es idempotente', async () => {
      const envBoot = Object.assign({}, process.env, {
        NEWAR_OWNER_BOOTSTRAP_TOKEN: BOOTSTRAP_TOKEN,
        NEWAR_OWNER_INIT_PASSWORD: OWNER_PASS
      });
      execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', OWNER_EMAIL, '--name', 'Propietario Real', '--store-dir', tmpStore], {
        cwd: ROOT,
        env: envBoot,
        stdio: 'pipe'
      });
      const secondOut = execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'segundo@ejemplo.org', '--store-dir', tmpStore], {
        cwd: ROOT,
        env: envBoot,
        encoding: 'utf8'
      });
      assert.match(secondOut, /Idempotente/i);

      const st = svc.loadState();
      assert.ok(st.owner_bootstrap.consumed_at);
      assert.equal(st.owner_bootstrap.method, 'cli_bootstrap');
      assert.equal(st.owner_credential.email, OWNER_EMAIL);
      assert.ok(!JSON.stringify(st).includes(BOOTSTRAP_TOKEN));
      assert.ok(!JSON.stringify(st).includes(OWNER_PASS));

      const loginPreMfa = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS }
      });
      assert.equal(loginPreMfa.status, 200);
      assert.equal(loginPreMfa.data.mfa_enrollment_required, true);
      assert.equal(loginPreMfa.data.user.mfaVerified, false);
      ownerToken = loginPreMfa.data.token;
    });

    // 4. Funciones críticas, /api/orgs/:orgId/* y alertas/sesiones bloqueadas hasta activar MFA TOTP
    await check('Funciones críticas OWNER, acceso org y alertas/sesiones están bloqueados antes de activar MFA', async () => {
      for (const ep of ['/api/owner/dashboard', '/api/owner/users/search', '/api/owner/payments', '/api/owner/integrations', '/api/owner/orgs']) {
        const r = await httpReq(baseUrl, 'GET', ep, { token: ownerToken });
        assert.equal(r.status, 403, `Se esperaba 403 en ${ep}`);
        assert.equal(r.data.code, 'MFA_ENROLLMENT_REQUIRED');
      }

      // Acceso cross-org de OWNER sin MFA también debe devolver 403 MFA_VERIFICATION_REQUIRED
      const orgBypassAttempt = await httpReq(baseUrl, 'GET', '/api/orgs/org_cualquiera/workspace', { token: ownerToken });
      assert.equal(orgBypassAttempt.status, 403);
      assert.equal(orgBypassAttempt.data.code, 'MFA_VERIFICATION_REQUIRED');

      // Pre-MFA status/sessions no exponen alertas ni sesiones activas
      const preStatus = await httpReq(baseUrl, 'GET', '/api/owner/security/status', { token: ownerToken });
      assert.equal(preStatus.status, 200);
      assert.deepEqual(preStatus.data.alerts, []);
      assert.deepEqual(preStatus.data.sessions, []);
      assert.equal(preStatus.data.unread_alerts, 0);

      const preSessions = await httpReq(baseUrl, 'GET', '/api/owner/sessions', { token: ownerToken });
      assert.equal(preSessions.status, 200);
      assert.deepEqual(preSessions.data.sessions, []);

      // OWNER no puede vincular OAuth (evita bypass de MFA)
      const oauthBlock = await httpReq(baseUrl, 'GET', '/api/auth/oauth/google/url?intent=link', { token: ownerToken });
      assert.equal(oauthBlock.status, 403);
      assert.equal(oauthBlock.data.code, 'OWNER_OAUTH_FORBIDDEN');
    });

    // 5. Enrolamiento MFA TOTP + expiración de secreto pendiente + códigos de recuperación de un solo uso
    await check('Enrolamiento MFA expira secretos pendientes (>15m), cifra secreto en reposo y entrega 10 códigos', async () => {
      // Simular secreto pendiente vencido (>15 min)
      const expStart = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/start', { token: ownerToken });
      assert.equal(expStart.status, 200);
      svc.updateState((st) => {
        st.owner_mfa.pending_created_at = new Date(Date.now() - 20 * 60 * 1000).toISOString();
      });
      const stepExp = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
      const expConfirm = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/confirm', {
        token: ownerToken,
        body: { totp_code: ownerSecurity.computeTotp(expStart.data.manual_secret, stepExp) }
      });
      assert.equal(expConfirm.status, 400);
      assert.equal(expConfirm.data.code, 'MFA_PENDING_EXPIRED');

      const start = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/start', { token: ownerToken });
      assert.equal(start.status, 200);
      assert.ok(start.data.manual_secret);
      assert.ok(start.data.otpauth_uri.startsWith('otpauth://totp/'));
      totpSecret = start.data.manual_secret;

      const badCode = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/confirm', {
        token: ownerToken,
        body: { totp_code: '000000' }
      });
      assert.equal(badCode.status, 400);

      const step = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
      const confirm = await httpReq(baseUrl, 'POST', '/api/owner/mfa/enroll/confirm', {
        token: ownerToken,
        body: { totp_code: ownerSecurity.computeTotp(totpSecret, step) }
      });
      assert.equal(confirm.status, 200);
      assert.equal(confirm.data.recovery_codes.length, 10);
      recoveryCodes = confirm.data.recovery_codes;

      // El secreto TOTP y los códigos planos NO están en platform_state.json ni en /security/status
      const rawState = fs.readFileSync(path.join(tmpStore, 'platform_state.json'), 'utf8');
      assert.ok(!rawState.includes(totpSecret), 'El secreto TOTP no debe guardarse en texto plano');
      assert.ok(!rawState.includes(recoveryCodes[0]), 'Los códigos de recuperación no deben guardarse en texto plano');

      const secStatus = await httpReq(baseUrl, 'GET', '/api/owner/security/status', { token: ownerToken });
      assert.equal(secStatus.status, 200);
      assert.equal(secStatus.data.mfa.enabled, true);
      assert.equal(secStatus.data.mfa.recovery_codes_remaining, 10);
      assert.ok(secStatus.data.alerts.length >= 1);
      assert.ok(secStatus.data.sessions.length >= 1);
      assert.ok(!JSON.stringify(secStatus.data).includes(totpSecret));
    });

    // 6. Login con MFA TOTP, anti-replay, y código de recuperación de un solo uso
    await check('Login OWNER exige MFA, bloquea replay TOTP y consume código de recuperación una sola vez con alerta crítica', async () => {
      const noMfa = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS }
      });
      assert.equal(noMfa.status, 401);
      assert.equal(noMfa.data.code, 'MFA_REQUIRED');

      // Mismo step recién usado en enrolamiento -> replay bloqueado
      const stepNow = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
      const replay = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS, totp_code: ownerSecurity.computeTotp(totpSecret, stepNow) }
      });
      assert.equal(replay.status, 401);

      // Código de recuperación funciona una sola vez y emite alerta crítica
      const rcLogin = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS, recovery_code: recoveryCodes[0] }
      });
      assert.equal(rcLogin.status, 200);
      assert.equal(rcLogin.data.recovery_codes_remaining, 9);
      ownerToken = rcLogin.data.token;

      // Segundo uso del mismo código de recuperación -> rechazado
      const rcReplay = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { kind: 'owner', email: OWNER_EMAIL, passcode: OWNER_PASS, recovery_code: recoveryCodes[0] }
      });
      assert.equal(rcReplay.status, 401);

      const alerts = svc.loadState().security_alerts;
      assert.ok(alerts.some((a) => a.category === 'owner_recovery_code_used' && a.severity === 'critical'));
    });

    // 7. Reautenticación paso a paso (REAUTH_REQUIRED cuando expira)
    await check('Acciones sensibles exigen reautenticación reciente (403 REAUTH_REQUIRED)', async () => {
      svc.updateState((st) => {
        for (const s of st.auth_sessions) {
          if (s.user_kind === 'owner') s.reauth_at = Date.now() - 20 * 60 * 1000;
        }
      });
      const denied = await httpReq(baseUrl, 'POST', '/api/owner/plans', {
        token: ownerToken,
        body: { id: 'prensa-test', nombre: 'Prensa Test', motivo: 'Prueba de reauth' }
      });
      assert.equal(denied.status, 403);
      assert.equal(denied.data.code, 'REAUTH_REQUIRED');

      const reauth = await httpReq(baseUrl, 'POST', '/api/owner/reauth', {
        token: ownerToken,
        body: { password: OWNER_PASS, recovery_code: recoveryCodes[1] }
      });
      assert.equal(reauth.status, 200);

      const created = await httpReq(baseUrl, 'POST', '/api/owner/plans', {
        token: ownerToken,
        body: { id: 'prensa-test', nombre: 'Prensa Test', max_users: 7, max_dossiers: 15, max_seguimientos: 15, storage_mb: 25, motivo: 'Convenio regional de prueba' }
      });
      assert.equal(created.status, 201);
      assert.equal(created.data.plan.id, 'prensa-test');
      assert.equal(created.data.plan.cobro_operativo, false);

      // Bloquear crear plan "owner" o con permisos owner:*
      const badOwnerPlan = await httpReq(baseUrl, 'POST', '/api/owner/plans', {
        token: ownerToken,
        body: { id: 'owner', nombre: 'Fake', motivo: 'Intento inválido' }
      });
      assert.equal(badOwnerPlan.status, 403);

      const badEsc = await httpReq(baseUrl, 'POST', '/api/owner/plans', {
        token: ownerToken,
        body: { id: 'esc-test', nombre: 'Esc', entitlements: { 'owner:global_control': true }, motivo: 'Intento escalación' }
      });
      assert.equal(badEsc.status, 403);
    });

    // 8. Consola OWNER ampliada: crear org/org_admin, buscar usuarios, extender suscripción, pagos, parámetros comerciales, integraciones
    await check('Endpoints ampliados OWNER funcionan sin exponer secretos ni activar cobros', async () => {
      const org = await httpReq(baseUrl, 'POST', '/api/owner/orgs', {
        token: ownerToken,
        body: { nombre: 'Fundación Salta Test', plan: 'prensa-test', motivo: 'Alta prueba' }
      });
      assert.equal(org.status, 201);
      orgId = org.data.org.id;

      const adm = await httpReq(baseUrl, 'POST', '/api/owner/users', {
        token: ownerToken,
        body: { org_id: orgId, nombre: 'Admin Org', email: 'admin@fundacion.org', role: 'org_admin', password: 'AdminOrgPassword#26' }
      });
      assert.equal(adm.status, 201);

      const admLogin = await httpReq(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'admin@fundacion.org', password: 'AdminOrgPassword#26' }
      });
      assert.equal(admLogin.status, 200);
      orgAdminToken = admLogin.data.token;

      const search = await httpReq(baseUrl, 'GET', '/api/owner/users/search?q=ejemplo.org', { token: ownerToken });
      assert.equal(search.status, 200);
      assert.ok(search.data.users.some((u) => u.email === 'ciudadano@ejemplo.org'));
      assert.ok(!JSON.stringify(search.data).includes('passwordHash'));

      const ext = await httpReq(baseUrl, 'POST', `/api/owner/orgs/${orgId}/subscription/extend`, {
        token: ownerToken,
        body: { days: 45, motivo: 'Extensión sin cargo aprobada' }
      });
      assert.equal(ext.status, 200);
      assert.ok(ext.data.org.subscription_expires_at);

      const pays = await httpReq(baseUrl, 'GET', '/api/owner/payments', { token: ownerToken });
      assert.equal(pays.status, 200);
      assert.equal(pays.data.billing_enabled, false);
      assert.ok(pays.data.events.length >= 1);

      const cp = await httpReq(baseUrl, 'PUT', '/api/owner/commercial-params', {
        token: ownerToken,
        body: { currency_label: 'ARS', support_contact: 'soporte@ejemplo.org', billing_mode: 'active_stripe_attempt' }
      });
      assert.equal(cp.status, 200);
      assert.equal(cp.data.commercial_params.cobro_operativo, false);
      assert.equal(cp.data.commercial_params.billing_mode, 'no_billing_0_ars');

      const ints = await httpReq(baseUrl, 'GET', '/api/owner/integrations', { token: ownerToken });
      assert.equal(ints.status, 200);
      assert.ok(!JSON.stringify(ints.data).includes(BOOTSTRAP_TOKEN));
      assert.ok(ints.data.integrations.some((i) => i.id === 'owner_mfa' && i.configured === true));
      assert.ok(ints.data.integrations.some((i) => i.id === 'owner_bootstrap' && i.consumed === true));
    });

    // 9. Pruebas críticas de acceso directo denegado: usuario común y org_admin NO pueden entrar a NINGUNA ruta OWNER
    await check('Usuario individual y org_admin reciben 403 al intentar acceder directamente a rutas OWNER', async () => {
      const routes = [
        ['GET', '/api/owner/dashboard'],
        ['GET', '/api/owner/security/status'],
        ['POST', '/api/owner/mfa/enroll/start'],
        ['POST', '/api/owner/mfa/rotate'],
        ['GET', '/api/owner/sessions'],
        ['POST', '/api/owner/sessions/revoke'],
        ['POST', '/api/owner/security/email'],
        ['POST', '/api/owner/security/password'],
        ['GET', '/api/owner/users/search'],
        ['GET', '/api/owner/payments'],
        ['PUT', '/api/owner/commercial-params'],
        ['GET', '/api/owner/integrations'],
        ['GET', '/api/owner/audit'],
        ['GET', '/api/owner/orgs'],
        ['POST', '/api/owner/plans'],
        ['PUT', '/api/owner/plans'],
        ['POST', `/api/owner/orgs/${orgId}/subscription/extend`],
        ['POST', '/api/owner/backups/export']
      ];
      for (const [label, tok] of [['individual', indToken], ['org_admin', orgAdminToken]]) {
        for (const [m, p] of routes) {
          const r = await httpReq(baseUrl, m, p, { token: tok, body: ['POST', 'PUT', 'PATCH'].includes(m) ? { motivo: 'intento directo' } : undefined });
          assert.equal(r.status, 403, `${label} debería recibir 403 en ${m} ${p}, obtuvo ${r.status}`);
        }
      }
    });

    // 10. CLI scripts/bootstrap_owner.js: bootstrap único, rechazo de flags secretos, rechazo de reuso del bootstrap en --recover y MFA reset obligatorio
    await check('CLI bootstrap_owner.js rechaza secretos por args, es idempotente y --recover (sin --reset-mfa) exige nuevo secreto y reinicia MFA', async () => {
      const cliStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-owner-cli-'));
      try {
        const BOOT_TOK = 'cli-temp-bootstrap-secret-2026-0011223344';
        const REC_TOK = 'cli-recovery-secret-2026-998877665544';
        // Negativa: rechazar secretos pasados por línea de comandos
        for (const badFlag of [['--token', BOOT_TOK], ['--password', 'CliOwnerPassword#2026!'], ['--recovery-token', REC_TOK]]) {
          assert.throws(() => {
            execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'cli@ejemplo.org', '--store-dir', cliStore, ...badFlag], { cwd: ROOT, stdio: 'pipe' });
          });
        }

        const envBoot = Object.assign({}, process.env, {
          NEWAR_OWNER_BOOTSTRAP_TOKEN: BOOT_TOK,
          NEWAR_OWNER_INIT_PASSWORD: 'CliOwnerPassword#2026!'
        });
        execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'cli@ejemplo.org', '--store-dir', cliStore], { cwd: ROOT, env: envBoot, stdio: 'pipe' });
        const out2 = execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'otro-cli@ejemplo.org', '--store-dir', cliStore], { cwd: ROOT, env: envBoot, encoding: 'utf8' });
        assert.match(out2, /Idempotente/i);

        // Simular MFA activo + sesión OWNER activa antes de --recover
        const stBefore = JSON.parse(fs.readFileSync(path.join(cliStore, 'platform_state.json'), 'utf8'));
        assert.equal(stBefore.owner_credential.email, 'cli@ejemplo.org');
        assert.ok(stBefore.owner_bootstrap.consumed_at);
        stBefore.owner_mfa = { enabled: true, secret_enc: { alg: 'aes-256-gcm', iv: 'AA==', tag: 'AA==', ct: 'AA==' }, recovery_codes: [] };
        stBefore.auth_sessions = [{ digest: 'abc123', user_kind: 'owner', user_id: 'owner', expires_at: Date.now() + 3600000, revoked_at: null }];
        fs.writeFileSync(path.join(cliStore, 'platform_state.json'), JSON.stringify(stBefore, null, 2));

        // Negativa: --recover debe RECHAZAR reutilizar el token original de bootstrap
        assert.throws(() => {
          execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--recover', '--email', 'cli@ejemplo.org', '--store-dir', cliStore], {
            cwd: ROOT,
            env: Object.assign({}, process.env, {
              NEWAR_OWNER_RECOVERY_TOKEN: BOOT_TOK,
              NEWAR_OWNER_NEW_PASSWORD: 'CliRecoveredPassword#2026!'
            }),
            stdio: 'pipe'
          });
        });

        // --recover SIN --reset-mfa debe igualmente reiniciar MFA y revocar todas las sesiones OWNER
        const envRec = Object.assign({}, process.env, {
          NEWAR_OWNER_RECOVERY_TOKEN: REC_TOK,
          NEWAR_OWNER_NEW_PASSWORD: 'CliRecoveredPassword#2026!'
        });
        execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--recover', '--email', 'cli@ejemplo.org', '--store-dir', cliStore], { cwd: ROOT, env: envRec, stdio: 'pipe' });
        const state2 = JSON.parse(fs.readFileSync(path.join(cliStore, 'platform_state.json'), 'utf8'));
        assert.equal(state2.owner_mfa.enabled, false, 'MFA debe reiniciarse obligatoriamente en toda recuperación');
        assert.equal(state2.owner_mfa.secret_enc, null);
        assert.ok(state2.auth_sessions[0].revoked_at, 'Todas las sesiones OWNER previas deben quedar revocadas');
        assert.equal(state2.owner_bootstrap.consumed_recovery_digests.length, 1);
        assert.ok(state2.security_alerts.some((a) => a.category === 'owner_cli_recovery' && a.severity === 'critical'));
        assert.ok(state2.audit_log.some((a) => a.action === 'owner_recovered_cli'));

        // Ningún secreto en texto plano persistido
        const raw2 = fs.readFileSync(path.join(cliStore, 'platform_state.json'), 'utf8');
        assert.ok(!raw2.includes(BOOT_TOK));
        assert.ok(!raw2.includes(REC_TOK));
        assert.ok(!raw2.includes('CliRecoveredPassword#2026!'));

        // Reutilización del mismo token de recuperación debe fallar
        assert.throws(() => {
          execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--recover', '--email', 'cli@ejemplo.org', '--store-dir', cliStore], { cwd: ROOT, env: envRec, stdio: 'pipe' });
        });
      } finally {
        fs.rmSync(cliStore, { recursive: true, force: true });
      }
    });

    // 11. Concurrencia REAL entre 4 procesos OS ejecutando bootstrap_owner.js simultáneamente
    await check('Concurrencia real: 4 procesos paralelos de bootstrap_owner.js crean exactamente un único OWNER sin corrupción', async () => {
      const raceStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-owner-race-'));
      try {
        const candidates = [
          { email: 'race1@ejemplo.org', pass: 'RaceOnePassword#2026!' },
          { email: 'race2@ejemplo.org', pass: 'RaceTwoPassword#2026!' },
          { email: 'race3@ejemplo.org', pass: 'RaceThreePassword#2026!' },
          { email: 'race4@ejemplo.org', pass: 'RaceFourPassword#2026!' }
        ];
        const runProc = (cand) => new Promise((resolve) => {
          const child = spawn(process.execPath, ['scripts/bootstrap_owner.js', '--email', cand.email, '--store-dir', raceStore], {
            cwd: ROOT,
            env: Object.assign({}, process.env, {
              NEWAR_OWNER_BOOTSTRAP_TOKEN: 'race-bootstrap-secret-2026-1122334455',
              NEWAR_OWNER_INIT_PASSWORD: cand.pass
            }),
            stdio: ['ignore', 'pipe', 'pipe']
          });
          let stdout = '';
          let stderr = '';
          child.stdout.on('data', (c) => { stdout += c.toString(); });
          child.stderr.on('data', (c) => { stderr += c.toString(); });
          child.on('close', (code) => resolve({ code, stdout, stderr, email: cand.email }));
        });

        const results = await Promise.all(candidates.map(runProc));
        for (const r of results) {
          assert.equal(r.code, 0, `Proceso para ${r.email} falló (${r.code}): ${r.stderr}`);
        }
        const winners = results.filter((r) => /cuenta OWNER inicial creada/i.test(r.stdout));
        const idempotent = results.filter((r) => /Idempotente/i.test(r.stdout));
        assert.equal(winners.length, 1, `Debe haber exactamente 1 ganador, hubo ${winners.length}`);
        assert.equal(idempotent.length, 3, `Debe haber 3 salidas idempotentes, hubo ${idempotent.length}`);

        const finalState = JSON.parse(fs.readFileSync(path.join(raceStore, 'platform_state.json'), 'utf8'));
        assert.equal(finalState.owner_credential.email, winners[0].email);
        assert.ok(!fs.existsSync(path.join(raceStore, '.owner_bootstrap.lock')), 'El lockfile debe limpiarse al terminar');
      } finally {
        fs.rmSync(raceStore, { recursive: true, force: true });
      }
    });

    // 12. Respaldo exportado NO expone credenciales, secreto TOTP, códigos de recuperación ni clave MFA
    await check('POST /api/owner/backups/export excluye owner_credential, owner_mfa, owner_bootstrap y secretos', async () => {
      const exp = await httpReq(baseUrl, 'POST', '/api/owner/backups/export', { token: ownerToken });
      assert.equal(exp.status, 200);
      const serialized = JSON.stringify(exp.data);
      assert.equal('owner_credential' in exp.data.bundle.payload, false);
      assert.equal('owner_mfa' in exp.data.bundle.payload, false);
      assert.equal('owner_bootstrap' in exp.data.bundle.payload, false);
      assert.equal('auth_sessions' in exp.data.bundle.payload, false);
      assert.ok(!serialized.includes(totpSecret));
      assert.ok(!serialized.includes(BOOTSTRAP_TOKEN));
      assert.ok(!serialized.includes(OWNER_PASS));
      assert.ok(!serialized.includes(recoveryCodes[0]));
    });

    // 13. server.js bloquea descarga estática directa de módulos internos, almacén, clave MFA y scripts
    await check('server.js bloquea descarga estática de /owner_security.js, /.newar-store/* y /scripts/* (404)', async () => {
      const staticSrv = await new Promise((resolve) => {
        const s = http.createServer(appMain);
        s.listen(0, '127.0.0.1', () => resolve(s));
      });
      try {
        const staticUrl = `http://127.0.0.1:${staticSrv.address().port}`;
        for (const p of ['/owner_security.js', '/.newar-store/platform_state.json', '/.newar-store/.owner_mfa_key', '/scripts/bootstrap_owner.js']) {
          const r = await httpReq(staticUrl, 'GET', p);
          assert.equal(r.status, 404, `Se esperaba 404 en ${p}`);
        }
      } finally {
        staticSrv.close();
      }
    });

    console.log(`\nowner_bootstrap_mfa.test.mjs: ${passed} pruebas superadas.`);
  } finally {
    srv.close();
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('FALLÓ owner_bootstrap_mfa.test.mjs:', err);
  process.exit(1);
});
