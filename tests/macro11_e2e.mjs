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
const PORT = 3098;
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
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m11-e2e-store-'));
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

    // 1. Prioridad 1 — Centro Electoral Salta 2027 (#/elecciones)
    await page.goto(`${BASE_URL}/#/elecciones`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#el-centro-salta');
    const elHtml = await page.locator('#el-centro-salta').innerText();
    assert.match(elHtml, /16\/05\/2027|2027-05-16|16 de mayo de 2027/i);
    assert.match(elHtml, /IPPIS 2027/i);
    assert.match(elHtml, /0 encuestas|Encuestas.*Salta.*0|ninguna encuesta/i);

    // Subvista Noticias electorales con filtro temporal de 6 h
    await page.locator('.el-sub a[href="#/elecciones/noticias"]').click();
    await page.waitForSelector('#elnot [data-el-win="6h"]');
    await page.locator('#elnot [data-el-win="6h"]').click();
    await page.waitForTimeout(150);

    // 2. Prioridad 2 — Clasificación Universal (#/clasificacion)
    await page.goto(`${BASE_URL}/#/clasificacion`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#clf-root');
    const clfCountBefore = await page.locator('#clf-count').innerText();
    assert.match(clfCountBefore, /módulos, subrutas y herramientas registradas/i);
    await page.selectOption('#clf-cat', 'seguimiento_electoral');
    await page.waitForTimeout(150);
    const clfTextFiltered = await page.locator('#clf-root').innerText();
    assert.match(clfTextFiltered, /Centro Electoral Salta/i);

    // 3. Prioridad 3 — Briefing 6h y 13 categorías (#/briefing)
    await page.goto(`${BASE_URL}/#/briefing`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#brf .domg');
    const brfText = await page.locator('#brf').innerText();
    assert.match(brfText, /6 h|Últimas 6 h|Briefing de las últimas/i);
    const domainCount = await page.locator('#brf .domc').count();
    assert.equal(domainCount, 13, 'Briefing debe renderizar las 13 categorías');
    // Cambiar a Tiempo real para confirmar reporte explícito sin inventar datos
    await page.locator('#brf [data-brf="refMode:realtime"]').click();
    await page.waitForTimeout(250);
    const brfRealtime = await page.locator('#brf').innerText();
    assert.match(brfRealtime, /Sin novedades verificadas/i);

    // 4. Prioridad 4 — Resumen Temporal (#/resumen)
    await page.goto(`${BASE_URL}/#/resumen`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#rdelta');
    await page.waitForSelector('#rl');
    await page.locator('#rb button[data-h="6"]').click();
    await page.waitForTimeout(200);
    const resDeltaText = await page.locator('#rdelta').innerText();
    assert.match(resDeltaText, /Hechos únicos|Publicaciones/i);

    // 5. Prioridad 5 — Monitor Internacional (#/mundo)
    await page.goto(`${BASE_URL}/#/mundo`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#mnd .tb');
    await page.locator('#mnd [data-mnd="win:6h"]').click();
    await page.waitForTimeout(200);
    await page.locator('#mnd [data-mnd="tipo:estatal"]').click();
    await page.waitForTimeout(200);
    const mndText = await page.locator('#mnd').innerText();
    assert.match(mndText, /6 h|Últimas 6 h/i);

    // 6. Prioridad 6 y 7 — Auditoría de fuentes (#/fuentes y #/control)
    await page.goto(`${BASE_URL}/#/fuentes`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#faudit .boxes');
    const fAuditText = await page.locator('#faudit').innerText();
    assert.match(fAuditText, /Censo Nacional 2022|INDEC EPH|Auto-actualizables/i);

    await page.goto(`${BASE_URL}/#/control`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#app .row2');
    const ctrlText = await page.locator('#app').innerText();
    assert.match(ctrlText, /Auditoría unificada de frescura/i);

    // Verificar diseño móvil 375px sin desbordamiento en rutas nuevas
    await page.setViewportSize({ width: 375, height: 812 });
    for (const r of ['#/elecciones', '#/clasificacion', '#/briefing', '#/resumen', '#/mundo']) {
      await page.goto(`${BASE_URL}/${r}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(200);
      const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(ov <= 2, `Desbordamiento horizontal en ${r} (375px): ${ov}px`);
    }

    assert.deepEqual(consoleErrors, [], `Errores de consola: ${consoleErrors.join('; ')}`);
    assert.deepEqual(pageErrors, [], `Excepciones no capturadas: ${pageErrors.join('; ')}`);
    assert.deepEqual(failedRequests, [], `Peticiones HTTP>=400: ${failedRequests.join('; ')}`);
    console.log('E2E Macro 11 PASS: todas las vistas, filtros de 6h, 13 categorías, Centro Electoral Salta y Clasificación Universal verificados sin errores.');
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
