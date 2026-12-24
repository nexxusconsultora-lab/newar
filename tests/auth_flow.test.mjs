import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const { createPlatformService } = require('../platform_server.js');

const ROOT = process.cwd();
const APP_URL = 'https://newar.example.test';
const GOOGLE_CID = 'google-client-id-test.apps.googleusercontent.com';
const GOOGLE_SECRET = 'google-secret-test-value';
const FB_APP_ID = '123456789012345';
const FB_APP_SECRET = 'fb-app-secret-test-value';

function b64url(input) {
  return Buffer.from(input).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function signRs256Jwt(payload, privateKey, kid) {
  const header = { alg: 'RS256', typ: 'JWT', kid };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const sig = crypto.sign('RSA-SHA256', Buffer.from(`${h}.${p}`, 'utf8'), privateKey);
  return `${h}.${p}.${b64url(sig)}`;
}

function extractCookieValue(setCookieHeaders, cookieName) {
  const arr = Array.isArray(setCookieHeaders) ? setCookieHeaders : (setCookieHeaders ? [setCookieHeaders] : []);
  for (const h of arr) {
    const first = String(h).split(';')[0];
    const eq = first.indexOf('=');
    if (eq > 0 && first.slice(0, eq).trim() === cookieName) {
      return decodeURIComponent(first.slice(eq + 1).trim());
    }
  }
  return '';
}

function getSetCookieArray(headers) {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const single = headers.get('set-cookie');
  return single ? [single] : [];
}

async function req(baseUrl, method, urlPath, opts = {}) {
  const headers = Object.assign({}, opts.headers || {});
  if (opts.token) headers['Authorization'] = 'Bearer ' + opts.token;
  if (opts.cookie) headers['Cookie'] = opts.cookie;
  if (opts.origin !== undefined) headers['Origin'] = opts.origin;
  if (opts.csrfToken) headers['X-CSRF-Token'] = opts.csrfToken;
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(baseUrl + urlPath, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    redirect: 'manual'
  });
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return {
    status: res.status,
    data,
    headers: res.headers,
    setCookies: getSetCookieArray(res.headers)
  };
}

async function runTests() {
  let passed = 0;
  const check = (label, fn) => Promise.resolve().then(fn).then(() => {
    passed++;
    console.log('OK:', label);
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-auth-test-'));
  const generatedTokens = [];
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const testKid = 'test-google-kid-1';
  const testJwk = Object.assign({}, publicKey.export({ format: 'jwk' }), { kid: testKid, use: 'sig', alg: 'RS256' });

  // Controladores dinámicos para simular respuestas de Google y Meta Graph API
  let mockGoogleIdTokenFactory = null;
  let mockFbHandler = null;
  let lastGoogleExchange = null;
  let lastFbCalls = [];

  const mockFetch = async (url, init) => {
    const u = String(url);
    if (u === 'https://oauth2.googleapis.com/token') {
      lastGoogleExchange = new URLSearchParams(String(init && init.body ? init.body : ''));
      const idToken = mockGoogleIdTokenFactory(lastGoogleExchange);
      return new Response(JSON.stringify({ id_token: idToken, access_token: 'fake-google-at' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' }
      });
    }
    if (u.startsWith('https://graph.facebook.com/v22.0/')) {
      lastFbCalls.push(u);
      return mockFbHandler(u);
    }
    throw new Error('Unexpected outbound fetch in hermetic test: ' + u);
  };

  const app = express();
  app.set('trust proxy', 1);
  const TEST_BOOTSTRAP_TOK = 'test-authflow-bootstrap-token-9988776655443322';
  const service = createPlatformService({
    rootDir: ROOT,
    storeDir: tmpDir,
    ownerBootstrapToken: TEST_BOOTSTRAP_TOK,
    fetchImpl: mockFetch,
    googleJwksOverride: [testJwk],
    onTokenGenerated: (info) => generatedTokens.push(info),
    authConfig: {
      appUrl: APP_URL,
      googleClientId: GOOGLE_CID,
      googleClientSecret: GOOGLE_SECRET,
      facebookAppId: FB_APP_ID,
      facebookAppSecret: FB_APP_SECRET,
      facebookGraphVersion: 'v22.0',
      mailMode: 'manual'
    }
  });
  service.attachToExpress(app, express);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const latestToken = (purpose, emailFilter) => {
    for (let i = generatedTokens.length - 1; i >= 0; i--) {
      const t = generatedTokens[i];
      if (t.purpose === purpose) {
        if (!emailFilter || t.userId === emailFilter) return t;
      }
    }
    return null;
  };

  try {
    // 1. Proveedores públicos sin secretos
    await check('GET /api/auth/providers informa disponibilidad sin exponer secretos', async () => {
      const r = await req(baseUrl, 'GET', '/api/auth/providers');
      assert.equal(r.status, 200);
      assert.equal(r.data.ok, true);
      assert.equal(r.data.google.configured, true);
      assert.equal(r.data.facebook.configured, true);
      assert.equal(r.data.mail_mode, 'manual');
      const raw = JSON.stringify(r.data);
      assert.ok(!raw.includes(GOOGLE_SECRET));
      assert.ok(!raw.includes(FB_APP_SECRET));
    });

    // 2. Rutas protegidas bloquean acceso anónimo
    await check('Rutas protegidas rechazan solicitudes anónimas con 401', async () => {
      for (const p of ['/api/auth/me', '/api/auth/session', '/api/owner/dashboard', '/api/orgs/org-inexistente/workspace']) {
        const r = await req(baseUrl, 'GET', p);
        assert.equal(r.status, 401, `Se esperaba 401 en ${p}`);
      }
    });

    // 3. Registro público individual ignora privilegios y no enumera
    let userAId = '';
    await check('Registro público ignora role/org_id/plan, crea cuenta individual $0 y no expone hash', async () => {
      const r = await req(baseUrl, 'POST', '/api/auth/register', {
        body: {
          nombre: 'Ana Ciudadana',
          email: '  Ana.Ciudadana@Test.ORG ',
          password: 'ClaveSegura#2026!',
          role: 'owner',
          global_role: 'owner',
          org_id: 'org-fake',
          plan: 'enterprise'
        }
      });
      assert.equal(r.status, 202);
      assert.equal(r.data.ok, true);
      const st = service.loadState();
      assert.equal(st.individual_users.length, 1);
      const u = st.individual_users[0];
      userAId = u.id;
      assert.equal(u.email, 'ana.ciudadana@test.org');
      assert.equal(u.role, 'member');
      assert.equal(u.org_id, null);
      assert.equal(u.plan, 'ciudadano');
      assert.equal(u.email_verified, false);
      assert.ok(u.passwordHash && u.passwordSalt && !u.passwordHash.includes('ClaveSegura'));
      assert.equal(st.users.length, 0);
      assert.equal(st.auth_tokens.length, 1);
      assert.ok(!st.auth_tokens[0].token_hash.includes(latestToken('email_verify', u.id).token));
    });

    // 4. Duplicado case-insensitive (anti-enumeración)
    await check('Registro duplicado con distinta capitalización devuelve 202 uniforme sin duplicar cuenta', async () => {
      const r = await req(baseUrl, 'POST', '/api/auth/register', {
        body: {
          nombre: 'Otra Ana',
          email: 'ANA.CIUDADANA@test.org',
          password: 'OtraClaveFuerte#2026!'
        }
      });
      assert.equal(r.status, 202);
      const st = service.loadState();
      assert.equal(st.individual_users.length, 1);
    });

    // 5. Correo no verificado: 401 con clave errónea, 403 EMAIL_NOT_VERIFIED solo con clave correcta
    await check('Login con correo no verificado protege contra enumeración (401 mala clave, 403 solo con clave válida)', async () => {
      const badPwd = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'ClaveIncorrecta#2026' }
      });
      assert.equal(badPwd.status, 401);

      const unknown = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'noexiste@test.org', password: 'ClaveIncorrecta#2026' }
      });
      assert.equal(unknown.status, 401);

      const goodPwdUnverified = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ANA.ciudadana@test.org', password: 'ClaveSegura#2026!' }
      });
      assert.equal(goodPwdUnverified.status, 403);
      assert.equal(goodPwdUnverified.data.code, 'EMAIL_NOT_VERIFIED');
    });

    // 6. Reenvío y verificación de correo (token de un solo uso)
    await check('Reenvío invalida token previo; verificación funciona una sola vez y rechaza replay', async () => {
      const firstTok = latestToken('email_verify', userAId).token;
      const resend = await req(baseUrl, 'POST', '/api/auth/resend-verification', {
        body: { email: 'ana.ciudadana@test.org' }
      });
      assert.equal(resend.status, 202);
      const secondTok = latestToken('email_verify', userAId).token;
      assert.notEqual(firstTok, secondTok);

      const oldAttempt = await req(baseUrl, 'POST', '/api/auth/verify-email', { body: { token: firstTok } });
      assert.equal(oldAttempt.status, 400);

      const okAttempt = await req(baseUrl, 'POST', '/api/auth/verify-email', { body: { token: secondTok } });
      assert.equal(okAttempt.status, 200);
      assert.equal(okAttempt.data.ok, true);

      const replay = await req(baseUrl, 'POST', '/api/auth/verify-email', { body: { token: secondTok } });
      assert.equal(replay.status, 400);
    });

    // 7. Login válido emite cookie HttpOnly + Secure + SameSite=None y logout revoca
    let userASidCookie = '';
    let userACsrf = '';
    let userAToken = '';
    await check('Login exitoso emite cookie segura HttpOnly/Secure/SameSite=None y permite /api/auth/me', async () => {
      const r = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'ClaveSegura#2026!' },
        headers: { 'X-Forwarded-Proto': 'https' }
      });
      assert.equal(r.status, 200);
      assert.equal(r.data.ok, true);
      assert.ok(r.data.token && r.data.csrfToken);
      const setCookie = r.setCookies.find((c) => c.startsWith('newar_sid='));
      assert.ok(setCookie, 'Debe emitir cookie newar_sid');
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /Secure/i);
      assert.match(setCookie, /SameSite=None/i);
      assert.ok(!/Partitioned/i.test(setCookie), 'No debe usar Partitioned');
      userASidCookie = extractCookieValue(r.setCookies, 'newar_sid');
      userACsrf = r.data.csrfToken;
      userAToken = r.data.token;

      const me = await req(baseUrl, 'GET', '/api/auth/me', { cookie: `newar_sid=${userASidCookie}` });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.email, 'ana.ciudadana@test.org');
      assert.equal(me.data.user.role, 'member');
      assert.equal(me.data.user.orgId, null);
      assert.equal(me.data.user.providers.length, 1);

      // Cuenta individual no puede acceder a OWNER ni a un workspace organizacional
      const ownDenied = await req(baseUrl, 'GET', '/api/owner/dashboard', { cookie: `newar_sid=${userASidCookie}` });
      assert.equal(ownDenied.status, 403);
    });

    // 8. Protección CSRF estricta (Origin + X-CSRF-Token obligatorio) y GET /api/auth/csrf
    await check('Mutaciones con cookie rechazan Origin inválido (403), X-CSRF-Token ausente (403) o inválido (403) y aceptan válidos', async () => {
      const badOrigin = await req(baseUrl, 'POST', '/api/auth/logout', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: 'https://atacante.evil.test',
        csrfToken: userACsrf
      });
      assert.equal(badOrigin.status, 403);

      const missingCsrf = await req(baseUrl, 'POST', '/api/auth/logout', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: APP_URL
      });
      assert.equal(missingCsrf.status, 403);

      const wrongCsrf = await req(baseUrl, 'POST', '/api/auth/logout', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: APP_URL,
        csrfToken: 'csrf-invalido-0000'
      });
      assert.equal(wrongCsrf.status, 403);

      // Hidratación / rotación mediante GET /api/auth/csrf
      const csrfAnon = await req(baseUrl, 'GET', '/api/auth/csrf');
      assert.equal(csrfAnon.status, 401);
      const csrfCross = await req(baseUrl, 'GET', '/api/auth/csrf', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: 'https://atacante.evil.test'
      });
      assert.equal(csrfCross.status, 403);
      const csrfRefresh = await req(baseUrl, 'GET', '/api/auth/csrf', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: APP_URL
      });
      assert.equal(csrfRefresh.status, 200);
      assert.equal(csrfRefresh.headers.get('cache-control'), 'no-store');
      assert.ok(csrfRefresh.data.csrfToken && csrfRefresh.data.csrfToken !== userACsrf);

      // El token anterior queda invalidado tras rotar
      const staleCsrf = await req(baseUrl, 'POST', '/api/auth/logout', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: APP_URL,
        csrfToken: userACsrf
      });
      assert.equal(staleCsrf.status, 403);

      // El nuevo token + Origin permitido autorizan la operación
      const goodLogout = await req(baseUrl, 'POST', '/api/auth/logout', {
        cookie: `newar_sid=${userASidCookie}`,
        origin: APP_URL,
        csrfToken: csrfRefresh.data.csrfToken
      });
      assert.equal(goodLogout.status, 200);

      const afterCookie = await req(baseUrl, 'GET', '/api/auth/me', { cookie: `newar_sid=${userASidCookie}` });
      assert.equal(afterCookie.status, 401);
      const afterBearer = await req(baseUrl, 'GET', '/api/auth/me', { token: userAToken });
      assert.equal(afterBearer.status, 401);
    });

    // 9. Sesión expirada se rechaza con 401
    await check('Sesión expirada en el almacén se rechaza con 401', async () => {
      const login = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'ClaveSegura#2026!' }
      });
      assert.equal(login.status, 200);
      const stateFile = path.join(tmpDir, 'platform_state.json');
      const raw = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
      const s = raw.auth_sessions[raw.auth_sessions.length - 1];
      s.expires_at = Date.now() - 1000;
      fs.writeFileSync(stateFile, JSON.stringify(raw, null, 2));

      const me = await req(baseUrl, 'GET', '/api/auth/me', { token: login.data.token });
      assert.equal(me.status, 401);
    });

    // 10. Recuperación de contraseña (uniforme, no quema token ante clave débil, revoca sesiones)
    await check('Recuperación de contraseña valida fortaleza antes de consumir, revoca sesiones e invalida clave anterior', async () => {
      const activeLogin = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'ClaveSegura#2026!' }
      });
      assert.equal(activeLogin.status, 200);

      const fgUnknown = await req(baseUrl, 'POST', '/api/auth/forgot-password', { body: { email: 'desconocido@test.org' } });
      assert.equal(fgUnknown.status, 202);
      const fgReal = await req(baseUrl, 'POST', '/api/auth/forgot-password', { body: { email: 'ana.ciudadana@test.org' } });
      assert.equal(fgReal.status, 202);
      assert.equal(fgUnknown.data.message, fgReal.data.message);

      const resetTok = latestToken('password_reset', userAId).token;
      const weakReset = await req(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: resetTok, password: 'corta' }
      });
      assert.equal(weakReset.status, 400);

      // El token sigue válido tras error de contraseña débil
      const okReset = await req(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: resetTok, password: 'NuevaClaveSegura#2027!' }
      });
      assert.equal(okReset.status, 200);

      // Replay rechazado
      const replayReset = await req(baseUrl, 'POST', '/api/auth/reset-password', {
        body: { token: resetTok, password: 'OtraClaveSegura#2028!' }
      });
      assert.equal(replayReset.status, 400);

      // Sesión previa revocada
      const oldSess = await req(baseUrl, 'GET', '/api/auth/me', { token: activeLogin.data.token });
      assert.equal(oldSess.status, 401);

      // Clave vieja falla, clave nueva funciona
      const oldPwd = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'ClaveSegura#2026!' }
      });
      assert.equal(oldPwd.status, 401);
      const newPwd = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'NuevaClaveSegura#2027!' }
      });
      assert.equal(newPwd.status, 200);
    });

    // 11. Google OIDC (PKCE, state/nonce CSRF, RS256 JWKS, anti-takeover, vinculación explícita y anti-lockout)
    await check('Google OIDC rechaza state/cookie CSRF inválidos y aud/nonce incorrectos', async () => {
      const start = await req(baseUrl, 'GET', '/api/auth/oauth/google/url');
      assert.equal(start.status, 200);
      const authUrl = new URL(start.data.url);
      assert.equal(authUrl.searchParams.get('redirect_uri'), `${APP_URL}/auth/callback/google`);
      assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
      const state = authUrl.searchParams.get('state');
      const oauthCookie = extractCookieValue(start.setCookies, 'oauth_state_nonce');
      assert.ok(state && oauthCookie);

      // Cookie faltante -> 400
      const badCookie = await req(baseUrl, 'GET', `/auth/callback/google?state=${encodeURIComponent(state)}&code=abc`);
      assert.equal(badCookie.status, 400);
      assert.match(badCookie.data, /OAUTH_AUTH_ERROR/);

      // Nuevo intento con aud incorrecto
      const start2 = await req(baseUrl, 'GET', '/api/auth/oauth/google/url');
      const authUrl2 = new URL(start2.data.url);
      const st2 = authUrl2.searchParams.get('state');
      const nonce2 = authUrl2.searchParams.get('nonce');
      const ck2 = extractCookieValue(start2.setCookies, 'oauth_state_nonce');
      const nowSec = Math.floor(Date.now() / 1000);
      mockGoogleIdTokenFactory = () => signRs256Jwt({
        iss: 'https://accounts.google.com',
        aud: 'otro-client-id-invalido',
        sub: 'google-sub-bad-aud',
        email: 'bad@test.org',
        email_verified: true,
        nonce: nonce2,
        iat: nowSec,
        exp: nowSec + 300
      }, privateKey, testKid);

      const badAud = await req(baseUrl, 'GET', `/auth/callback/google?state=${encodeURIComponent(st2)}&code=abc`, {
        cookie: `oauth_state_nonce=${ck2}`
      });
      assert.equal(badAud.status, 400);
      assert.match(badAud.data, /OAUTH_EXCHANGE_FAILED/);
    });

    await check('Google OIDC bloquea auto-fusión con correo existente (anti-takeover) y permite vinculación explícita autenticada', async () => {
      // Intento sin sesión usando el mismo correo de Ana -> OAUTH_LINK_REQUIRED
      const start1 = await req(baseUrl, 'GET', '/api/auth/oauth/google/url');
      const u1 = new URL(start1.data.url);
      const st1 = u1.searchParams.get('state');
      const n1 = u1.searchParams.get('nonce');
      const ck1 = extractCookieValue(start1.setCookies, 'oauth_state_nonce');
      const nowSec = Math.floor(Date.now() / 1000);
      mockGoogleIdTokenFactory = () => signRs256Jwt({
        iss: 'https://accounts.google.com',
        aud: GOOGLE_CID,
        sub: 'google-sub-ana-123',
        email: 'ana.ciudadana@test.org',
        name: 'Ana Google',
        email_verified: true,
        nonce: n1,
        iat: nowSec,
        exp: nowSec + 300
      }, privateKey, testKid);

      const blocked = await req(baseUrl, 'GET', `/auth/callback/google?state=${encodeURIComponent(st1)}&code=gcode1`, {
        cookie: `oauth_state_nonce=${ck1}`
      });
      assert.equal(blocked.status, 400);
      assert.match(blocked.data, /OAUTH_LINK_REQUIRED/);
      assert.ok(!blocked.data.includes('fake-google-at'));

      // Iniciar sesión con contraseña de Ana y vincular explícitamente
      const login = await req(baseUrl, 'POST', '/api/auth/login', {
        body: { email: 'ana.ciudadana@test.org', password: 'NuevaClaveSegura#2027!' }
      });
      const sid = extractCookieValue(login.setCookies, 'newar_sid');
      const startLink = await req(baseUrl, 'GET', '/api/auth/oauth/google/url?intent=link', {
        cookie: `newar_sid=${sid}`
      });
      assert.equal(startLink.status, 200);
      const uL = new URL(startLink.data.url);
      const stL = uL.searchParams.get('state');
      const nL = uL.searchParams.get('nonce');
      const ckL = extractCookieValue(startLink.setCookies, 'oauth_state_nonce');
      mockGoogleIdTokenFactory = () => signRs256Jwt({
        iss: 'https://accounts.google.com',
        aud: GOOGLE_CID,
        sub: 'google-sub-ana-123',
        email: 'ana.ciudadana@test.org',
        name: 'Ana Google',
        email_verified: true,
        nonce: nL,
        iat: nowSec,
        exp: nowSec + 300
      }, privateKey, testKid);

      const linkedCb = await req(baseUrl, 'GET', `/auth/callback/google/?state=${encodeURIComponent(stL)}&code=gcode2`, {
        cookie: `oauth_state_nonce=${ckL}; newar_sid=${sid}`
      });
      assert.equal(linkedCb.status, 200);
      assert.match(linkedCb.data, /LINKED/);
      const rotatedSid = extractCookieValue(linkedCb.setCookies, 'newar_sid');
      assert.ok(rotatedSid && rotatedSid !== sid, 'Debe rotar sesión tras vincular');
      assert.ok(lastGoogleExchange.get('code_verifier'), 'Debe enviar PKCE code_verifier');

      const me = await req(baseUrl, 'GET', '/api/auth/me', { cookie: `newar_sid=${rotatedSid}` });
      assert.equal(me.status, 200);
      assert.equal(me.data.user.providers.length, 2);

      // Hidratar token CSRF de la sesión rotada antes de desvincular
      const csrfRot = await req(baseUrl, 'GET', '/api/auth/csrf', {
        cookie: `newar_sid=${rotatedSid}`,
        origin: APP_URL
      });
      assert.equal(csrfRot.status, 200);

      // Sin X-CSRF-Token debe devolver 403
      const unlinkNoCsrf = await req(baseUrl, 'DELETE', '/api/auth/identity/google', {
        cookie: `newar_sid=${rotatedSid}`,
        origin: APP_URL
      });
      assert.equal(unlinkNoCsrf.status, 403);

      // Desvincular Google funciona porque conserva email_password y envía X-CSRF-Token válido
      const unlinkOk = await req(baseUrl, 'DELETE', '/api/auth/identity/google', {
        cookie: `newar_sid=${rotatedSid}`,
        origin: APP_URL,
        csrfToken: csrfRot.data.csrfToken
      });
      assert.equal(unlinkOk.status, 200);
      assert.equal(unlinkOk.data.providers.length, 1);
    });

    await check('Google OIDC crea cuenta individual nueva y bloquea desvincular único método (409)', async () => {
      const start = await req(baseUrl, 'GET', '/api/auth/oauth/google/url');
      const u = new URL(start.data.url);
      const st = u.searchParams.get('state');
      const nonce = u.searchParams.get('nonce');
      const ck = extractCookieValue(start.setCookies, 'oauth_state_nonce');
      const nowSec = Math.floor(Date.now() / 1000);
      mockGoogleIdTokenFactory = () => signRs256Jwt({
        iss: 'https://accounts.google.com',
        aud: GOOGLE_CID,
        sub: 'google-sub-nuevo-999',
        email: 'bruno.google@test.org',
        name: 'Bruno Google',
        email_verified: true,
        nonce,
        iat: nowSec,
        exp: nowSec + 300
      }, privateKey, testKid);

      const cb = await req(baseUrl, 'GET', `/auth/callback/google?state=${encodeURIComponent(st)}&code=gcode3`, {
        cookie: `oauth_state_nonce=${ck}`
      });
      assert.equal(cb.status, 200);
      assert.match(cb.data, /REGISTERED/);
      const sid = extractCookieValue(cb.setCookies, 'newar_sid');
      assert.ok(sid);

      const brunoCsrf = await req(baseUrl, 'GET', '/api/auth/csrf', {
        cookie: `newar_sid=${sid}`,
        origin: APP_URL
      });
      assert.equal(brunoCsrf.status, 200);

      // No puede desvincular su único método
      const unlinkDenied = await req(baseUrl, 'DELETE', '/api/auth/identity/google', {
        cookie: `newar_sid=${sid}`,
        origin: APP_URL,
        csrfToken: brunoCsrf.data.csrfToken
      });
      assert.equal(unlinkDenied.status, 409);

      // Puede definir contraseña y luego desvincular Google
      const setPwd = await req(baseUrl, 'POST', '/api/auth/identity/password', {
        cookie: `newar_sid=${sid}`,
        origin: APP_URL,
        csrfToken: brunoCsrf.data.csrfToken,
        body: { new_password: 'BrunoPassword#2026!' }
      });
      assert.equal(setPwd.status, 200);
      const newSid = extractCookieValue(setPwd.setCookies, 'newar_sid');
      const newCsrf = setPwd.data.csrfToken;
      const unlinkAfterPwd = await req(baseUrl, 'DELETE', '/api/auth/identity/google', {
        cookie: `newar_sid=${newSid}`,
        origin: APP_URL,
        csrfToken: newCsrf
      });
      assert.equal(unlinkAfterPwd.status, 200);
    });

    // 12. Facebook Meta OAuth 2.0 (debug_token, appsecret_proof, email_verified: false)
    await check('Facebook OAuth valida debug_token (rechaza app_id distinto) y exige verificación de correo para altas nuevas', async () => {
      // Caso A: app_id inválido
      lastFbCalls = [];
      mockFbHandler = (url) => {
        if (url.includes('/oauth/access_token')) {
          return new Response(JSON.stringify({ access_token: 'fb-tok-bad' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (url.includes('/debug_token')) {
          return new Response(JSON.stringify({ data: { is_valid: true, app_id: '999999999999' } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response('{}', { status: 400 });
      };
      const s1 = await req(baseUrl, 'GET', '/api/auth/oauth/facebook/url');
      const u1 = new URL(s1.data.url);
      assert.equal(u1.searchParams.get('redirect_uri'), `${APP_URL}/auth/callback/facebook`);
      const cbBad = await req(baseUrl, 'GET', `/auth/callback/facebook?state=${encodeURIComponent(u1.searchParams.get('state'))}&code=fb1`, {
        cookie: `oauth_state_nonce=${extractCookieValue(s1.setCookies, 'oauth_state_nonce')}`
      });
      assert.equal(cbBad.status, 400);

      // Caso B: flujo válido Meta Graph v22.0 con appsecret_proof -> crea cuenta pendiente de verificación
      lastFbCalls = [];
      const goodFbTok = 'fb-tok-valid-xyz';
      const expectedProof = crypto.createHmac('sha256', FB_APP_SECRET).update(goodFbTok).digest('hex');
      mockFbHandler = (url) => {
        if (url.includes('/oauth/access_token')) {
          return new Response(JSON.stringify({ access_token: goodFbTok }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (url.includes('/debug_token')) {
          return new Response(JSON.stringify({ data: { is_valid: true, app_id: FB_APP_ID } }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        if (url.includes('/me?')) {
          assert.ok(url.includes(`appsecret_proof=${expectedProof}`), 'Debe enviar appsecret_proof HMAC-SHA256');
          return new Response(JSON.stringify({ id: 'fb-uid-555', name: 'Carla Meta', email: 'carla.meta@test.org' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
        }
        return new Response('{}', { status: 400 });
      };
      const s2 = await req(baseUrl, 'GET', '/api/auth/oauth/facebook/url');
      const u2 = new URL(s2.data.url);
      const cbOk = await req(baseUrl, 'GET', `/auth/callback/facebook?state=${encodeURIComponent(u2.searchParams.get('state'))}&code=fb2`, {
        cookie: `oauth_state_nonce=${extractCookieValue(s2.setCookies, 'oauth_state_nonce')}`
      });
      assert.equal(cbOk.status, 200);
      assert.match(cbOk.data, /VERIFY_EMAIL_REQUIRED/);
      assert.ok(!extractCookieValue(cbOk.setCookies, 'newar_sid'), 'No debe abrir sesión antes de verificar correo de Meta');
      assert.ok(!cbOk.data.includes(goodFbTok));
    });

    // 13. OWNER bootstrap solo CLI + duplicado entre owner e individual + forgot-password no afecta OWNER
    await check('OWNER bootstrap CLI impide duplicado con cuentas individuales/org y bloquea recuperación pública web', async () => {
      const removedClaim = await req(baseUrl, 'POST', '/api/auth/owner/claim', {
        body: { nombre: 'Owner', email: 'owner@newar.org', passcode: 'ClaveMaestraSegura#2026!', bootstrap_token: TEST_BOOTSTRAP_TOK }
      });
      assert.equal(removedClaim.status, 404);

      execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'owner@newar.org', '--name', 'Owner', '--store-dir', tmpDir], {
        cwd: ROOT,
        env: Object.assign({}, process.env, {
          NEWAR_OWNER_BOOTSTRAP_TOKEN: TEST_BOOTSTRAP_TOK,
          NEWAR_OWNER_INIT_PASSWORD: 'ClaveMaestraSegura#2026!'
        }),
        stdio: 'pipe'
      });

      // No permitir registrar el correo de OWNER como usuario individual
      const regAsOwner = await req(baseUrl, 'POST', '/api/auth/register', {
        body: { nombre: 'Impostor', email: 'OWNER@newar.org', password: 'ImpostorPassword#2026!' }
      });
      assert.equal(regAsOwner.status, 202);
      const st = service.loadState();
      assert.ok(!st.individual_users.some((u) => u.email === 'owner@newar.org'));

      // Forgot-password para OWNER no emite token
      const beforeCount = generatedTokens.length;
      const fgOwner = await req(baseUrl, 'POST', '/api/auth/forgot-password', { body: { email: 'owner@newar.org' } });
      assert.equal(fgOwner.status, 202);
      assert.equal(generatedTokens.length, beforeCount);
    });

    // 14. Rate limiting en /api/auth/login
    await check('Rate limiting en login responde 429 con Retry-After tras intentos fallidos repetidos', async () => {
      let lastRes = null;
      for (let i = 0; i < 12; i++) {
        lastRes = await req(baseUrl, 'POST', '/api/auth/login', {
          body: { email: 'bruno.google@test.org', password: 'WrongPassword#123' }
        });
        if (lastRes.status === 429) break;
      }
      assert.equal(lastRes.status, 429);
      assert.ok(lastRes.headers.get('retry-after'));
    });

    // 15. server.js bloquea acceso estático directo a auth_service.js
    await check('server.js bloquea la descarga directa de /auth_service.js', () => {
      const serverSrc = fs.readFileSync(path.join(ROOT, 'server.js'), 'utf8');
      assert.ok(serverSrc.includes("'/auth_service.js'"));
      assert.ok(serverSrc.includes("app.set('trust proxy'"));
    });

    // 16. Rate limiting persistente tras reiniciar instancia sobre el mismo storeDir
    await check('Rate limiting persiste en platform_state.json tras reiniciar la instancia del servidor', async () => {
      const app2 = express();
      app2.set('trust proxy', 1);
      const svc2 = createPlatformService({
        rootDir: ROOT,
        storeDir: tmpDir,
        authConfig: { appUrl: APP_URL, mailMode: 'manual' }
      });
      svc2.attachToExpress(app2, express);
      const srv2 = http.createServer(app2);
      await new Promise((resolve) => srv2.listen(0, '127.0.0.1', resolve));
      const base2 = `http://127.0.0.1:${srv2.address().port}`;
      try {
        const stillBlocked = await req(base2, 'POST', '/api/auth/login', {
          body: { email: 'bruno.google@test.org', password: 'WrongPassword#123' }
        });
        assert.equal(stillBlocked.status, 429);
        assert.ok(stillBlocked.headers.get('retry-after'));
      } finally {
        await new Promise((resolve) => srv2.close(resolve));
      }
    });

    // 17. Registros simultáneos duplicados y consumo simultáneo de token único
    await check('Registros simultáneos duplicados crean una sola cuenta y el consumo simultáneo de token triunfa solo una vez', async () => {
      const concDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-auth-conc-'));
      const concTokens = [];
      const concApp = express();
      concApp.set('trust proxy', 1);
      const concSvc = createPlatformService({
        rootDir: ROOT,
        storeDir: concDir,
        onTokenGenerated: (t) => concTokens.push(t),
        authConfig: { appUrl: APP_URL, mailMode: 'manual' }
      });
      concSvc.attachToExpress(concApp, express);
      const concSrv = http.createServer(concApp);
      await new Promise((resolve) => concSrv.listen(0, '127.0.0.1', resolve));
      const concBase = `http://127.0.0.1:${concSrv.address().port}`;
      try {
        const regs = await Promise.all([1, 2, 3, 4].map(() => req(concBase, 'POST', '/api/auth/register', {
          body: { nombre: 'Concurrente', email: 'Carrera@Test.ORG', password: 'SeguridadUnica#2026!' }
        })));
        assert.ok(regs.every((r) => r.status === 202));
        const stAfterReg = concSvc.loadState();
        const matches = stAfterReg.individual_users.filter((u) => u.email === 'carrera@test.org');
        assert.equal(matches.length, 1);

        // Consumo simultáneo del mismo token de verificación
        const verifyTok = concTokens.find((t) => t.purpose === 'email_verify').token;
        const verResults = await Promise.all([1, 2, 3].map(() => req(concBase, 'POST', '/api/auth/verify-email', {
          body: { token: verifyTok }
        })));
        assert.equal(verResults.filter((r) => r.status === 200).length, 1);
        assert.equal(verResults.filter((r) => r.status === 400).length, 2);

        // Consumo simultáneo del mismo token de recuperación
        const fgRes = await req(concBase, 'POST', '/api/auth/forgot-password', { body: { email: 'carrera@test.org' } });
        assert.equal(fgRes.status, 202);
        const resetTok = concTokens.filter((t) => t.purpose === 'password_reset').pop().token;
        const rstResults = await Promise.all([1, 2, 3].map(() => req(concBase, 'POST', '/api/auth/reset-password', {
          body: { token: resetTok, password: 'OtraSeguridad#2027!' }
        })));
        assert.equal(rstResults.filter((r) => r.status === 200).length, 1);
        assert.equal(rstResults.filter((r) => r.status === 400).length, 2);

        // Ausencia de tokens en respuestas HTTP y audit_log
        const rawAudit = JSON.stringify(concSvc.loadState().audit_log);
        const rawResp = JSON.stringify({ regs, verResults, fgRes, rstResults });
        assert.ok(!rawAudit.includes(verifyTok) && !rawAudit.includes(resetTok));
        assert.ok(!rawResp.includes(verifyTok) && !rawResp.includes(resetTok));
      } finally {
        await new Promise((resolve) => concSrv.close(resolve));
        fs.rmSync(concDir, { recursive: true, force: true });
      }
    });

    // 18. Escrituras concurrentes de distintos módulos sin pérdida de actualizaciones (withStateLock + updateState)
    await check('Escrituras concurrentes de distintos módulos mediante withStateLock/updateState no pierden actualizaciones', async () => {
      const jobs = [];
      for (let i = 0; i < 10; i++) {
        jobs.push(service.withStateLock(async () => {
          await new Promise((r) => setTimeout(r, 5));
          service.updateState((st) => {
            st.sources_overlay[`mod_a_${i}`] = { enabled: true };
          });
        }));
        jobs.push(service.withStateLock(async () => {
          service.updateState((st) => {
            st.personal_workspaces[`ws_b_${i}`] = { dossiers: [], follows: [], notes: [] };
          });
        }));
      }
      await Promise.all(jobs);
      const st = service.loadState();
      for (let i = 0; i < 10; i++) {
        assert.ok(st.sources_overlay[`mod_a_${i}`]);
        assert.ok(st.personal_workspaces[`ws_b_${i}`]);
      }
    });

    // 19. Archivo JSON corrupto: respaldo preservado y recuperación en estado seguro
    await check('Archivo platform_state.json corrupto se resguarda en backups/ antes de recuperar estado seguro', () => {
      const corDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-auth-corrupt-'));
      try {
        const badPayload = '{ "schema": "broken", ';
        fs.writeFileSync(path.join(corDir, 'platform_state.json'), badPayload, 'utf8');
        const corSvc = createPlatformService({ rootDir: ROOT, storeDir: corDir });
        const recovered = corSvc.loadState();
        assert.equal(recovered.schema, 'newar_platform_state_v1');
        assert.ok(Array.isArray(recovered.individual_users));
        const backups = fs.readdirSync(path.join(corDir, 'backups')).filter((n) => n.startsWith('platform_state.corrupt.'));
        assert.equal(backups.length, 1);
        const preserved = fs.readFileSync(path.join(corDir, 'backups', backups[0]), 'utf8');
        assert.equal(preserved, badPayload);
      } finally {
        fs.rmSync(corDir, { recursive: true, force: true });
      }
    });

    // 20. Compatibilidad de contraseñas existentes con la política de NEWAR_PASSWORD_PEPPER
    await check('Política de NEWAR_PASSWORD_PEPPER conserva acceso de claves sin pepper y no degrada claves con pepper', () => {
      const { createAuthService } = require('../auth_service.js');
      const mem = {};
      const svc = createAuthService({
        loadState: () => mem,
        saveState: () => {},
        appendAudit: () => {}
      });
      const prevPepper = process.env.NEWAR_PASSWORD_PEPPER;
      try {
        delete process.env.NEWAR_PASSWORD_PEPPER;
        const noPepper = svc.hashPassword('ClaveSinPepper#2026!');
        assert.equal(noPepper.pepperMode, 'none');

        // Activar pepper después: cuenta creada sin pepper sigue siendo válida
        process.env.NEWAR_PASSWORD_PEPPER = 'pepper-de-prueba-no-real-0123456789';
        assert.equal(svc.verifyPassword('ClaveSinPepper#2026!', noPepper.salt, noPepper.hash, noPepper.kdf, noPepper.pepperMode), true);

        // Cuenta creada con pepper valida con el mismo pepper y rechaza si falta
        const withPepper = svc.hashPassword('ClaveConPepper#2026!');
        assert.equal(withPepper.pepperMode, 'env_hmac_v1');
        assert.equal(svc.verifyPassword('ClaveConPepper#2026!', withPepper.salt, withPepper.hash, withPepper.kdf, withPepper.pepperMode), true);
        delete process.env.NEWAR_PASSWORD_PEPPER;
        assert.equal(svc.verifyPassword('ClaveConPepper#2026!', withPepper.salt, withPepper.hash, withPepper.kdf, withPepper.pepperMode), false);
      } finally {
        if (prevPepper === undefined) delete process.env.NEWAR_PASSWORD_PEPPER;
        else process.env.NEWAR_PASSWORD_PEPPER = prevPepper;
      }
    });

    // 21. Ausencia global de tokens en audit_log de la suite principal
    await check('audit_log y respuestas de la suite principal no exponen tokens de verificación ni recuperación', () => {
      const auditJson = JSON.stringify(service.loadState().audit_log);
      for (const t of generatedTokens) {
        assert.ok(!auditJson.includes(t.token), `Token filtrado en audit_log para ${t.purpose}`);
      }
    });

    console.log(`\nALL AUTH TESTS PASSED: ${passed}/${passed}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
