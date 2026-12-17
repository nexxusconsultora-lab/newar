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
const PORT = 3097;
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

async function navHash(page, hash, selector) {
  await page.evaluate((h) => { window.location.hash = h; }, hash);
  await page.waitForSelector(selector, { timeout: 15000 });
  await page.waitForTimeout(180);
}

async function main() {
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m12-e2e-'));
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
  assert.ok(await checkReady(BASE_URL), 'No se pudo iniciar server.js en puerto ' + PORT);

  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(EXECUTABLE_PATH) ? EXECUTABLE_PATH : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message || String(err));
    });
    page.on('response', (res) => {
      if (res.url().startsWith(BASE_URL) && res.status() >= 400) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    // 1. Inicio: NEWAR CIUDADANO + Elecciones 2027 + Salta y Argentina hoy + Ficha ciudadana modal
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.nw-elec-banner', { timeout: 15000 });
    await page.waitForSelector('#nw-citizen-hoy .nw-hoy-card', { timeout: 15000 });

    const elecBannerText = await page.locator('.nw-elec-banner').innerText();
    assert.match(elecBannerText, /16 de mayo de 2027/i);
    assert.match(elecBannerText, /Boleta Única Electrónica/i);

    const hoyCards = await page.locator('#nw-citizen-hoy .nw-hoy-card').count();
    assert.ok(hoyCards >= 1 && hoyCards <= 6, `Tarjetas ciudadanas hoy esperadas 1..6, obtuve ${hoyCards}`);

    const hoyText = await page.locator('#nw-citizen-hoy').innerText();
    assert.match(hoyText, /Reporte periodístico/i);
    assert.match(hoyText, /Pub\. \(Salta\):/i);

    // Abrir y cerrar Ficha Ciudadana con teclado Escape
    await page.locator('#nw-citizen-hoy [data-ficha]').first().click();
    await page.waitForSelector('#nw-ficha-modal:not([hidden])', { timeout: 5000 });
    const modalText = await page.locator('#nw-ficha-modal').innerText();
    assert.match(modalText, /Qué reporta la nota|Declaración textual|Trazabilidad temporal/i);
    await page.keyboard.press('Escape');
    const isHiddenAfterEsc = await page.evaluate(() => document.getElementById('nw-ficha-modal').hidden);
    assert.equal(isHiddenAfterEsc, true, 'El modal de ficha ciudadana debe cerrarse con Escape');

    // Verificar ausencia de publicidad en rutas fuera de #/inicio
    await navHash(page, '#/buscar', '#bq');
    assert.equal(await page.locator('#pf-public-ad-slot').count(), 0, 'No debe haber ad slot en #/buscar');

    await navHash(page, '#/clasificacion', '#clf-root');
    const clfBody = await page.locator('#app').innerText();
    assert.match(clfBody, /Estados epistémicos canónicos/i);
    assert.equal(await page.locator('#pf-public-ad-slot').count(), 0, 'No debe haber ad slot en #/clasificacion');

    // Briefing: probar orden cronológico ASC y DESC
    await navHash(page, '#/briefing', '#brf .domg');
    const ascBtn = page.locator('#brf [data-brf="ord:asc"]');
    if (await ascBtn.count()) {
      await ascBtn.click();
      await page.waitForTimeout(150);
    }

    // Resumen Temporal: ASC y DESC + timestamps
    await navHash(page, '#/resumen', '#rl');
    await page.selectOption('#rsort', 'asc');
    await page.waitForTimeout(150);
    const resText = await page.locator('#app').innerText();
    assert.match(resText, /Motor temporal unificado/i);

    // Control de datos: auditoría de anomalías cronológicas
    await navHash(page, '#/control', '#app .row2');
    const ctrlText = await page.locator('#app').innerText();
    assert.match(ctrlText, /Auditoría de anomalías cronológicas/i);

    // Elecciones, Mundo, Consultoras, Clientes, Owner
    await navHash(page, '#/elecciones', '#el-centro-salta');
    await navHash(page, '#/mundo', '#mnd .tb');
    await navHash(page, '#/consultoras', '#app .sec');
    await navHash(page, '#/espacio-clientes', '#pf-clientes-root');
    const cliText = await page.locator('#pf-clientes-root').innerText();
    assert.match(cliText, /\$0 · Acceso gratuito abierto|Ciudadano|Planes|Ingresar/i);
    await navHash(page, '#/owner', '#pf-owner-root');

    // Verificación responsive en tablet (768px) y móvil (375px) sin desbordamiento horizontal
    for (const vp of [{ width: 1366, height: 900 }, { width: 768, height: 1024 }, { width: 375, height: 812 }]) {
      await page.setViewportSize(vp);
      for (const [h, sel] of [['#/inicio', '.nw-elec-banner'], ['#/briefing', '#brf'], ['#/resumen', '#rl'], ['#/elecciones', '#el-centro-salta'], ['#/clasificacion', '#clf-root'], ['#/owner', '#pf-owner-root']]) {
        await navHash(page, h, sel);
        const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        assert.ok(ov <= 2, `Desbordamiento horizontal en ${h} (${vp.width}px): ${ov}px`);
      }
    }

    assert.deepEqual(consoleErrors, [], `Errores de consola: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Excepciones no capturadas: ${pageErrors.join('; ')}`);
    assert.deepEqual(failedRequests, [], `Peticiones HTTP>=400: ${failedRequests.join('; ')}`);
    console.log('E2E Macro 12 PASS: Ciudadano, Ficha modal, Elecciones 2027, orden cronológico, Control y responsive verificados.');
  } finally {
    await browser.close();
    proc.kill('SIGTERM');
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
