import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const playwrightPath = process.env.PW_MODULE_PATH || '/usr/local/share/bun-global/node_modules/playwright';
const { chromium } = require(playwrightPath);

const EXECUTABLE_PATH = process.env.CHROMIUM_PATH || '/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-linux64/chrome-headless-shell';
const PORT = 3099;
const BASE_URL = `http://127.0.0.1:${PORT}`;

function checkReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url + '/api/platform/status', (res) => {
      res.resume();
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m10-e2e-store-'));
  const dlDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m10-e2e-dl-'));

  const proc = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: Object.assign({}, process.env, { PORT: String(PORT), NEWAR_PLATFORM_DIR: tmpStore }),
    stdio: 'ignore',
    detached: false
  });

  for (let i = 0; i < 30; i++) {
    if (await checkReady(BASE_URL)) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  assert.ok(await checkReady(BASE_URL), 'No se pudo iniciar servidor aislado de pruebas en puerto ' + PORT);

  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(EXECUTABLE_PATH) ? EXECUTABLE_PATH : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const consoleErrors = [];
  const pageErrors = [];
  const server500s = [];
  const ownerPass = 'ClaveOwner12!';
  const clientPass = 'ClaveOrg123!';

  try {
    const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });
    page.on('response', (res) => {
      if (res.url().startsWith(BASE_URL) && res.status() >= 500) {
        server500s.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. NEWAR PUBLIC (#/inicio): muestra barra de entorno público, sin publicidad por defecto y sin desbordar
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pf-public-env-bar');
    const barTxt = await page.locator('#pf-public-env-bar').innerText();
    assert.match(barTxt, /NEWAR PUBLIC/i);
    assert.equal(await page.locator('#pf-public-ad-slot').count(), 0);

    // 2. NEWAR OWNER (#/owner): reclamo inicial + alta de org + usuario + publicidad aislada + backup + móvil 375px
    await page.goto(`${BASE_URL}/#/owner`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pf-owner-claim-form');
    await page.fill('#pf-oc-email', 'owner@nexus.test');
    await page.fill('#pf-oc-pass', ownerPass);
    await page.fill('#pf-oc-pass2', ownerPass);
    await page.locator('#pf-owner-claim-form button[type="submit"]').click();

    await page.waitForSelector('[data-pf-otab="clientes"]');
    await page.locator('[data-pf-otab="clientes"]').click();
    await page.waitForSelector('#pf-org-form');
    await page.fill('#pf-org-name', 'Organismo de Control Salta');
    await page.locator('#pf-org-form button[type="submit"]').click();
    await page.waitForTimeout(250);

    await page.fill('#pf-usr-name', 'Analista Prueba');
    await page.fill('#pf-usr-email', 'analista@control.org');
    await page.fill('#pf-usr-pass', clientPass);
    await page.locator('#pf-usr-form button[type="submit"]').click();
    await page.waitForTimeout(250);

    // Activar slot publicitario transparente en Planes y Publicidad
    await page.locator('[data-pf-otab="planes"]').click();
    await page.waitForSelector('#pf-ad-form');
    await page.check('#pf-ad-en');
    await page.check('#pf-ad-slot-on');
    await page.fill('#pf-ad-t', 'Espacio Cívico Abierto');
    await page.locator('#pf-ad-form button[type="submit"]').click();
    await page.waitForTimeout(250);

    // Descargar respaldo SHA-256 desde Respaldos e Integridad
    await page.locator('[data-pf-otab="seguridad"]').click();
    await page.waitForSelector('#pf-bk-export');
    const dlPromise = page.waitForEvent('download');
    await page.locator('#pf-bk-export').click();
    const dl = await dlPromise;
    const dlPath = path.join(dlDir, dl.suggestedFilename());
    await dl.saveAs(dlPath);
    const parsedBk = JSON.parse(fs.readFileSync(dlPath, 'utf8'));
    assert.equal(parsedBk.schema, 'newar_owner_platform_backup_v1');
    assert.equal(parsedBk.counts.orgs, 1);

    // Verificar diseño responsivo 375px en Owner sin desbordamiento horizontal
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(150);
    const ownerOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(ownerOverflow <= 2, `Desbordamiento en #/owner móvil: ${ownerOverflow}px`);
    await page.setViewportSize({ width: 1366, height: 900 });

    // Cerrar sesión Owner
    await page.locator('#pf-owner-logout').click();
    await page.waitForSelector('#pf-owner-login-form');

    // 3. Verificar que publicidad aparece únicamente en portada pública (#/inicio) y NUNCA en #/estadisticas o #/informes
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pf-public-ad-slot');
    const adTxt = await page.locator('#pf-public-ad-slot').innerText();
    assert.match(adTxt, /Espacio publicitario/i);
    assert.match(adTxt, /Espacio Cívico Abierto/);

    for (const blocked of ['#/estadisticas', '#/informes', '#/workspace']) {
      await page.goto(`${BASE_URL}/${blocked}`, { waitUntil: 'networkidle' });
      await page.waitForSelector('#pf-public-env-bar');
      assert.equal(await page.locator('#pf-public-ad-slot').count(), 0, `Publicidad prohibida en ${blocked}`);
    }

    // 4. NEWAR CLIENTES (#/espacio-clientes): login analista, crear dossier privado, verificar RBAC en #/owner
    await page.goto(`${BASE_URL}/#/espacio-clientes`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#pf-client-login-form');
    await page.fill('#pf-cl-email', 'analista@control.org');
    await page.fill('#pf-cl-pass', clientPass);
    await page.locator('#pf-client-login-form button[type="submit"]').click();

    await page.waitForSelector('#pf-cl-dos-form');
    await page.fill('#pf-cd-tit', 'Auditoría Contrataciones 2026');
    await page.fill('#pf-cd-preg', '¿Qué resoluciones respaldan las compras analizadas?');
    await page.locator('#pf-cl-dos-form button[type="submit"]').click();
    await page.waitForTimeout(300);
    const wsTxt = await page.locator('#pf-clientes-root').innerText();
    assert.match(wsTxt, /Auditoría Contrataciones 2026/);

    // Cliente intentando entrar a #/owner debe ser bloqueado explícitamente
    await page.goto(`${BASE_URL}/#/owner`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.pf-alert.err');
    const denyTxt = await page.locator('#pf-owner-root').innerText();
    assert.match(denyTxt, /bloqueado por RBAC/i);

    assert.equal(consoleErrors.length, 0, `Consola con errores: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Excepciones de página: ${pageErrors.join('; ')}`);
    assert.equal(server500s.length, 0, `Errores HTTP >= 500: ${server500s.join('; ')}`);

    console.log('MACRO10_E2E_OK');
  } finally {
    await browser.close();
    proc.kill('SIGTERM');
    fs.rmSync(tmpStore, { recursive: true, force: true });
    fs.rmSync(dlDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('MACRO10_E2E_FAIL:', err);
  process.exit(1);
});
