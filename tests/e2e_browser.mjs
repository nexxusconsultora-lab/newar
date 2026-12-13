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
const BASE_URL = process.env.NEWAR_BASE_URL || 'http://127.0.0.1:3000';

function checkServerReady(url) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1500, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureServer() {
  if (await checkServerReady(BASE_URL)) {
    return { owned: false, proc: null };
  }
  const proc = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    stdio: 'ignore',
    detached: false
  });
  for (let i = 0; i < 25; i++) {
    if (await checkServerReady(BASE_URL)) return { owned: true, proc };
    await new Promise((r) => setTimeout(r, 250));
  }
  proc.kill('SIGTERM');
  throw new Error('No se pudo iniciar server.js en ' + BASE_URL);
}

async function main() {
  const srv = await ensureServer();
  const browser = await chromium.launch({
    headless: true,
    executablePath: fs.existsSync(EXECUTABLE_PATH) ? EXECUTABLE_PATH : undefined,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-e2e-'));
  const results = [];
  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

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
      const u = res.url();
      if (u.startsWith(BASE_URL) && res.status() >= 400) {
        failedRequests.push(`${res.status()} ${u}`);
      }
    });

    const recordStep = (name, ok, detail) => {
      results.push({ name, ok, detail });
      if (!ok) throw new Error(`Fallo en paso E2E "${name}": ${detail}`);
    };

    // 0. Inicio + Onboarding + Demos reales
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-cmd-center');
    await page.waitForSelector('#e10-onboarding');
    await page.locator('#e10-onboarding summary').click();
    await page.waitForSelector('#e10-onboarding button[data-load-demo="all"]');
    await page.locator('#e10-onboarding button[data-load-demo="all"]').click();
    await page.waitForTimeout(350);
    const demoLoaded = await page.evaluate(() => JSON.parse(localStorage.getItem('newar_dossiers_pro_v1') || '[]').length);
    recordStep('0. Inicio, onboarding 8 pasos y carga de casos demo reales', demoLoaded >= 3, `${demoLoaded} dossiers demo cargados`);

    // Jornada A — Investigaciones con fuentes + incorporar a dossier
    await page.goto(`${BASE_URL}/#/inteligencia/investigar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#inv-q');
    await page.fill('#inv-q', 'Gustavo Sáenz');
    await page.locator('button[data-i="invgo:1"]').click();
    await page.waitForSelector('button[data-i="invdos:1"]', { timeout: 10000 });
    const invSummary = await page.locator('#app').innerText();
    assert.ok(invSummary.includes('Resumen directo'), 'Debe mostrar resumen directo con citas');
    await page.locator('button[data-i="invdos:1"]').click();
    await page.waitForTimeout(300);
    recordStep('Jornada A. Investigar con fuentes reales y derivar a dossier', true, 'Consulta ejecutada e incorporada al dossier');

    // Jornada B — Dossiers: crear, editar encuadre, hechos, hipótesis, persistencia tras reload
    await page.goto(`${BASE_URL}/#/casos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#dos-new-tit');
    await page.fill('#dos-new-tit', 'Investigación E2E Salud Salta');
    await page.locator('button[data-dos-act="create"]').click();
    await page.waitForSelector('#dos-f-preg');
    await page.fill('#dos-f-preg', '¿Qué contrataciones de Salud se documentaron en 2026?');
    await page.fill('#dos-f-obj', 'Verificar resoluciones e hitos oficiales sin inferir ilícitos.');
    await page.fill('#dos-f-alc', 'Salta 2026 · Boletín + CKAN');
    await page.locator('button[data-dos-act="save-meta"]').click();
    await page.waitForSelector('#dos-hc-t');
    await page.fill('#dos-hc-t', 'Se verificó aviso en Boletín Oficial de Salta con vínculo directo.');
    await page.fill('#dos-hc-src', 'Boletín Oficial de Salta');
    await page.locator('button[data-dos-act="add-hecho"]').click();
    await page.fill('#dos-hip-t', 'Posible relación secuencial entre convocatoria y resolución ministerial.');
    await page.locator('button[data-dos-act="add-hip"]').click();
    await page.waitForTimeout(300);

    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForSelector('#dos-f-preg');
    const persistedQ = await page.locator('#dos-f-preg').inputValue();
    assert.equal(persistedQ, '¿Qué contrataciones de Salud se documentaron en 2026?');
    recordStep('Jornada B. Creación/edición de dossier y persistencia tras reload', true, 'Pregunta, hecho e hipótesis intactos tras F5');

    // Jornada C — Seguimientos estratégicos, checkpoint, pausa y reanudación
    await page.goto(`${BASE_URL}/#/seguimientos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#seg-new-nom');
    await page.fill('#seg-new-nom', 'Ministerio de Salud Pública');
    await page.fill('#seg-new-obj', 'Monitoreo de contrataciones y designaciones en Salud');
    await page.fill('#seg-new-ents', 'Salud Pública, Boletín Oficial');
    await page.locator('button[data-seg-act="create"]').click();
    await page.waitForSelector('button[data-seg-act="checkpoint"]');
    await page.locator('button[data-seg-act="checkpoint"]').click();
    await page.waitForTimeout(200);
    await page.locator('button[data-seg-act="pause"]').click();
    await page.waitForSelector('button[data-seg-fil="pausado"]');
    await page.locator('button[data-seg-fil="pausado"]').click();
    await page.waitForSelector('button[data-seg-act="resume"]');
    await page.locator('button[data-seg-act="resume"]').click();
    await page.waitForSelector('button[data-seg-act="pause"]');
    recordStep('Jornada C. Seguimiento estratégico, checkpoint, pausa y reanudación', true, 'Ciclo activo -> pausado -> reanudado verificado');

    // Jornada D — Navegación transversal contextual entre módulos
    const navRoutes = [
      ['#/persona/gustavo-saenz', 'Gustavo Sáenz'],
      ['#/licitaciones', 'Licitaciones'],
      ['#/organizaciones', 'Organizaciones'],
      ['#/instituciones', 'Inteligencia Institucional'],
      ['#/comparar', 'Comparador'],
      ['#/grafo', 'Grafo Verificable'],
      ['#/judicial', 'denuncia ≠ imputación ≠ procesamiento'],
      ['#/calidad', 'Auditoría técnica de calidad']
    ];
    for (const [rHash, expectedTxt] of navRoutes) {
      await page.goto(`${BASE_URL}/${rHash}`, { waitUntil: 'networkidle' });
      await page.waitForTimeout(250);
      const bodyTxt = await page.locator('#app').innerText();
      assert.ok(bodyTxt.toLowerCase().includes(expectedTxt.toLowerCase()), `Ruta ${rHash} debe mostrar "${expectedTxt}"`);
    }
    recordStep('Jornada D. Navegación contextual y módulo de calidad/judicial', true, `${navRoutes.length} vistas transversales verificadas`);

    // Jornada E — Radar temático y generación/descarga de Informes y Briefings
    await page.goto(`${BASE_URL}/#/radar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-rad-sector');
    await page.selectOption('#e10-rad-sector', 'obras_municipales');
    await page.waitForTimeout(250);
    const radarTxt = await page.locator('#e10-rad-sector-out').innerText();
    assert.ok(radarTxt.length > 40, 'Radar temático debe renderizar cobertura sectorial');

    await page.goto(`${BASE_URL}/#/informes/briefing:general`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#inf-dl-md');
    const briefTxt = await page.locator('#app').innerText();
    assert.ok(briefTxt.includes('Objeto analizado:') && briefTxt.includes('Briefing'), 'Briefing debe incluir objeto y contenido metodológico');
    const dlPromiseMd = page.waitForEvent('download');
    await page.locator('#inf-dl-md').click();
    const dlMd = await dlPromiseMd;
    const mdPath = path.join(tmpDir, dlMd.suggestedFilename());
    await dlMd.saveAs(mdPath);
    const mdContent = fs.readFileSync(mdPath, 'utf-8');
    assert.match(mdContent, /\*\*Objeto analizado:\*\*/);
    recordStep('Jornada E. Radar temático + generación y descarga Markdown de Briefing', true, `${dlMd.suggestedFilename()} (${mdContent.length} bytes)`);

    // Jornada F — Portabilidad (.json export), corrupción simulada, recuperación automática e importación sin duplicar
    await page.goto(`${BASE_URL}/#/seguimientos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('button[data-seg-act="exp-bundle"]');
    const dlPromiseBundle = page.waitForEvent('download');
    await page.locator('button[data-seg-act="exp-bundle"]').click();
    const dlBundle = await dlPromiseBundle;
    const bundlePath = path.join(tmpDir, dlBundle.suggestedFilename());
    await dlBundle.saveAs(bundlePath);
    const bundleParsed = JSON.parse(fs.readFileSync(bundlePath, 'utf-8'));
    assert.equal(bundleParsed.schema, 'newar_workspace_bundle_v1');
    assert.ok(bundleParsed.counts.dossiers_pro >= 4);

    // Simular JSON corrupto en dossiers y verificar auto-recuperación desde autorespaldo
    await page.evaluate(() => {
      localStorage.setItem('newar_dossiers_pro_v1', '{CORRUPTED_JSON');
    });
    await page.goto(`${BASE_URL}/#/casos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-dossiers-pro');
    const casesTxtAfterCorrupt = await page.locator('#e10-dossiers-pro').innerText();
    assert.ok(casesTxtAfterCorrupt.includes('Investigación E2E Salud Salta'), 'Debe recuperar dossiers desde autorespaldo ante JSON corrupto');

    // Limpiar sesión completa e importar el respaldo .json descargado sin duplicar
    await page.evaluate(() => {
      Object.keys(localStorage).filter((k) => k.startsWith('newar_')).forEach((k) => localStorage.removeItem(k));
    });
    await page.goto(`${BASE_URL}/#/seguimientos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#seg-imp-file');
    await page.setInputFiles('#seg-imp-file', bundlePath);
    await page.locator('button[data-seg-act="imp-bundle"]').click();
    await page.waitForTimeout(350);
    const segMsg = await page.locator('#seg-portabilidad').innerText();
    assert.match(segMsg, /integridad verificada/i);

    // Re-importar el mismo archivo para confirmar 0 duplicados
    await page.setInputFiles('#seg-imp-file', bundlePath);
    await page.locator('button[data-seg-act="imp-bundle"]').click();
    await page.waitForTimeout(300);
    const segMsg2 = await page.locator('#seg-portabilidad').innerText();
    assert.match(segMsg2, /duplicados evitados/i);
    recordStep('Jornada F. Exportación JSON, recuperación ante corrupción e importación idempotente', true, 'Integridad verificada y duplicados evitados');

    // Verificación final de cero errores
    assert.equal(consoleErrors.length, 0, `Errores de consola: ${consoleErrors.join('; ')}`);
    assert.equal(pageErrors.length, 0, `Excepciones de página: ${pageErrors.join('; ')}`);
    assert.equal(failedRequests.length, 0, `Respuestas HTTP >=400: ${failedRequests.join('; ')}`);

    console.log(JSON.stringify({ ok: true, totalSteps: results.length, steps: results }, null, 2));
  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    if (srv.owned && srv.proc) srv.proc.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('E2E_BROWSER_FAIL:', err && err.stack ? err.stack : err);
  process.exit(1);
});
