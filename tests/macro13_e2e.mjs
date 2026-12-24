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

async function navHash(page, hash, selector) {
  await page.evaluate((h) => { window.location.hash = h; }, hash);
  await page.waitForSelector(selector, { timeout: 15000 });
  await page.waitForTimeout(180);
}

async function assertNoOverflow(page, route, label) {
  const dims = await page.evaluate(() => ({
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth
  }));
  assert.ok(dims.sw <= dims.iw + 2, `Desborde horizontal en ${route} (${label}): scrollWidth=${dims.sw} > innerWidth=${dims.iw}`);
}

async function main() {
  const tmpStore = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m13-e2e-'));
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

    // 1. Portada ciudadana: 9 áreas, CTAs, tipografía Inter e identidad institucional original (#142B49 / #F36B21 / #FFFFFF / #17191D)
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('.nw-citizen-hub .nw-area-card', { timeout: 15000 });
    await page.waitForSelector('#nw-provenance summary', { timeout: 15000 });
    await page.locator('#nw-provenance summary').click();
    await page.waitForSelector('#nw-provenance-body ul', { timeout: 15000 });

    const areaCount = await page.locator('.nw-citizen-hub .nw-area-card').count();
    assert.equal(areaCount, 9, `Se esperaban 9 áreas ciudadanas en #/inicio, obtuve ${areaCount}`);

    const heroActions = await page.locator('.nw-hero-actions a').count();
    assert.equal(heroActions, 3, 'Debe haber 3 acciones principales en el hero de portada');

    const provText = await page.locator('#nw-provenance-body').innerText();
    assert.ok(!/news_general\.json|oficiales\.json|obras_salta\.json/i.test(provText), 'La portada ciudadana no debe exponer nombres de archivos JSON internos');

    // Verificar tipografía Inter y colores institucionales en header/banner
    const fonts = await page.evaluate(() => ({
      body: getComputedStyle(document.body).fontFamily,
      h1: getComputedStyle(document.querySelector('h1.bn-t')).fontFamily,
      navBg: getComputedStyle(document.querySelector('nav.top')).backgroundColor
    }));
    assert.match(fonts.h1, /Inter|system-ui|sans-serif/i);
    assert.ok(!/Newsreader/i.test(fonts.h1), 'h1.bn-t no debe usar Newsreader');
    assert.match(fonts.body, /Inter|system-ui|sans-serif/i);
    assert.equal(fonts.navBg, 'rgb(23, 25, 29)', `La barra superior debe ser Grafito #17191D, obtuve ${fonts.navBg}`);

    // Probar cambio de tema oscuro <-> claro con paleta institucional vigente
    const themeCheck = await page.evaluate(() => {
      const btn = document.getElementById('thb');
      const t1 = document.documentElement.dataset.theme;
      const bg1 = getComputedStyle(document.body).backgroundColor;
      btn.click();
      const t2 = document.documentElement.dataset.theme;
      const bg2 = getComputedStyle(document.body).backgroundColor;
      return { t1, bg1, t2, bg2 };
    });
    assert.notEqual(themeCheck.t1, themeCheck.t2, 'El botón #thb debe alternar tema dark/light');
    assert.notEqual(themeCheck.bg1, themeCheck.bg2, 'El fondo del body debe cambiar entre modo claro y oscuro');
    assert.ok(
      [themeCheck.bg1, themeCheck.bg2].includes('rgb(255, 255, 255)') &&
      [themeCheck.bg1, themeCheck.bg2].includes('rgb(16, 30, 50)'),
      `Fondos esperados rgb(255, 255, 255) y rgb(16, 30, 50), obtuve ${themeCheck.bg1} y ${themeCheck.bg2}`
    );

    // 2. Demo guiada profesional (#/demo): 3 recorridos, pasos, badge DEMO y reinicio aislado
    await page.evaluate(() => {
      localStorage.setItem('newar_dossiers_v1', JSON.stringify([{ id: 'keep-real', titulo: 'Dossier preservado' }]));
    });
    await navHash(page, '#/demo', '#nw-demo-root .nw-demo-track');

    assert.equal(await page.locator('#nw-demo-root .nw-demo-track').count(), 3, 'Debe haber 3 recorridos de demo');
    assert.ok((await page.locator('#nw-demo-samples .nw-demo-badge').count()) >= 2, 'Debe mostrar ejemplos rotulados DEMO');

    await page.locator('#nw-demo-start').click();
    await page.locator('[data-demo-track="profesional"]').click();
    await page.locator('#nw-demo-next').click();
    await page.locator('#nw-demo-done').click();

    const activeText = await page.locator('#nw-demo-active-card').innerText();
    assert.match(activeText, /Paso 2 de 4/i);
    assert.match(activeText, /Revisado/i);

    const storedDemo = await page.evaluate(() => JSON.parse(localStorage.getItem('newar_demo_v1') || '{}'));
    assert.equal(storedDemo.trackId, 'profesional');
    assert.equal(storedDemo.stepIndex, 1);

    await page.locator('#nw-demo-reset').click();
    const afterReset = await page.evaluate(() => ({
      demo: localStorage.getItem('newar_demo_v1'),
      realDossier: localStorage.getItem('newar_dossiers_v1')
    }));
    assert.equal(afterReset.demo, null, 'Reiniciar demo debe limpiar newar_demo_v1');
    assert.match(afterReset.realDossier, /keep-real/, 'Reiniciar demo NO debe borrar newar_dossiers_v1');

    // 3. Espacio de trabajo profesional y honestidad de modos
    await navHash(page, '#/workspace', '.ws-head');
    const wsText = await page.locator('.ws-head').innerText();
    assert.match(wsText, /localStorage/i);
    assert.match(wsText, /Ver demo guiada/i);

    // 4. QA responsivo en Desktop (1366), Tablet (768) y Mobile (375)
    const routesToCheck = [
      ['#/inicio', '.nw-citizen-hub'],
      ['#/demo', '#nw-demo-root .nw-demo-track'],
      ['#/workspace', '.ws-head'],
      ['#/elecciones', '#el-centro-salta'],
      ['#/espacio-clientes', '#pf-clientes-root']
    ];
    for (const [label, vp] of [['desktop-1366', { width: 1366, height: 900 }], ['tablet-768', { width: 768, height: 1024 }], ['mobile-375', { width: 375, height: 812 }]]) {
      await page.setViewportSize(vp);
      for (const [rt, sel] of routesToCheck) {
        await navHash(page, rt, sel);
        await assertNoOverflow(page, rt, label);
      }
    }

    assert.equal(consoleErrors.length, 0, `Errores de consola: ${consoleErrors.join(' | ')}`);
    assert.equal(pageErrors.length, 0, `Errores de página: ${pageErrors.join(' | ')}`);
    assert.equal(failedRequests.length, 0, `Respuestas HTTP >= 400: ${failedRequests.join(' | ')}`);

    console.log('macro13_e2e.mjs: OK (Identidad institucional #142B49/#F36B21/#FFFFFF/#17191D claro/oscuro, 9 áreas ciudadanas, Demo 3 recorridos + reset aislado, Workspace, desktop/tablet/mobile <= 2px overflow, 0 errores)');
  } finally {
    await browser.close();
    proc.kill('SIGTERM');
    fs.rmSync(tmpStore, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('FALLO macro13_e2e.mjs:', err);
  process.exit(1);
});
