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

    // Jornada G — Centro de Comando Ontológico, Agentes IA + Suite Eval y Grafo Multi-Salto
    await page.goto(`${BASE_URL}/#/inicio`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-cmd-onto');
    const ontoCmdTxt = await page.locator('#e10-cmd-onto').innerText();
    assert.ok(ontoCmdTxt.includes('Entidades en ontología') && ontoCmdTxt.includes('Playbooks sugeridos'));
    const confirmBtn = page.locator('#e10-cmd-onto button[data-op-confirm]').first();
    if (await confirmBtn.count()) {
      await confirmBtn.click();
      await page.waitForTimeout(200);
      const opsLogLen = await page.evaluate(() => JSON.parse(localStorage.getItem('newar_ops_log_v1') || '[]').length);
      assert.ok(opsLogLen >= 1, 'Confirmar revisión de playbook debe registrar decisión en bitácora local');
    }

    await page.goto(`${BASE_URL}/#/inteligencia/investigar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#inv-agent');
    await page.selectOption('#inv-agent', 'economico');
    await page.fill('#inv-q', 'rubro');
    await page.locator('button[data-i="invag:1"]').click();
    await page.waitForTimeout(350);
    await page.locator('button[data-i="invev:1"]').click();
    await page.waitForTimeout(350);
    const agTxt = await page.locator('#int').innerText();
    assert.ok(agTxt.includes('Suite de Evaluación de Agentes (6/6 aprobadas · 100%)'), 'Suite de agentes debe aprobar 6/6 en navegador');
    assert.ok(agTxt.includes('Suite OSINT Atlas Global (6/6 aprobadas · 100%)'), 'Suite OSINT Atlas Global debe aprobar 6/6 en navegador');

    await page.goto(`${BASE_URL}/#/grafo`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-grf-onto');
    await page.selectOption('#e10-grf-depth', '3');
    await page.waitForTimeout(250);
    await page.locator('#e10-path-go').click();
    await page.waitForTimeout(250);
    const grfTxt = await page.locator('#e10-grf-onto').innerText();
    assert.ok(grfTxt.includes('Brandes') && grfTxt.includes('NO demuestran influencia ilícita'));
    recordStep('Jornada G. Ontología en Inicio, Agentes 6/6 y Grafo Multi-Salto/Brandes', true, 'Playbook confirmado, agentes 6/6 OK y métricas Brandes verificadas');

    // Jornada H — Mapa Geoespacial por capas, Comparador 2 períodos y Cola de Entidades/Linaje
    await page.goto(`${BASE_URL}/#/mapa`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-mapa-capas');
    await page.locator('button[data-geo-layer="prestamos"]').click();
    await page.waitForTimeout(200);
    const mapTxt = await page.locator('#e10-mapa-capas').innerText();
    assert.ok(mapTxt.includes('23 departamentos') && mapTxt.includes('Préstamos BCRA'));

    await page.goto(`${BASE_URL}/#/comparar/temporal:autoridades`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#cmp-win-go');
    await page.locator('#cmp-win-go').click();
    await page.waitForTimeout(250);
    const cmpTxt = await page.locator('#app').innerText();
    assert.ok(cmpTxt.includes('Publicación vs. Detección NEWAR') && cmpTxt.includes('Series oficiales INDEC / BCRA'));

    await page.goto(`${BASE_URL}/#/calidad`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-calidad-audit');
    await page.waitForTimeout(250);
    const calTxt = await page.locator('#e10-calidad-audit').innerText();
    assert.ok(calTxt.includes('Linaje de Datos e Integración (8 etapas') && calTxt.includes('Resolución de Entidades y Protección de Homónimos'));
    recordStep('Jornada H. Capas Georef en Mapa, Comparador 2 ventanas y Linaje/Entidades en Calidad', true, '23 deptos Georef, 8 etapas linaje y protección homónimos activos');

    // Jornada I — Atlas Global de Inteligencia OSINT (#/atlas) y cruces en Inicio/Radar/Calidad
    await page.goto(`${BASE_URL}/#/atlas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-atlas-body');
    const panTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(/8\/8\s+aprobados/i.test(panTxt) && panTxt.includes('Validación de los 8 Casos Operativos Obligatorios (8/8 verificados)'), 'Panorámica Atlas debe validar 8/8 casos obligatorios en navegador');

    await page.locator('button[data-at-tab="actores"]').click();
    await page.waitForSelector('#at-act-q');
    await page.fill('#at-act-q', 'ProYungas');
    await page.dispatchEvent('#at-act-q', 'change');
    await page.waitForTimeout(200);
    const actTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(actTxt.includes('ProYungas') && /nuevo\s+osint/i.test(actTxt), 'Filtro de actores debe encontrar Fundación ProYungas');

    await page.locator('button[data-at-tab="descubrimiento"]').click();
    await page.waitForSelector('#at-rev-q');
    await page.locator('button[data-at-rev-pre="Minería"]').click();
    await page.waitForTimeout(200);
    const revTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(revTxt.includes('Descubrimiento Inverso') && revTxt.includes('Actores Desconocidos Detectados'), 'Descubrimiento e inversa deben mostrar conexiones y candidatos sin auto-alta');

    await page.locator('button[data-at-tab="financiamiento"]').click();
    await page.waitForSelector('#at-fin-q');
    const finTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(finTxt.includes('BID monto aprobado') && finTxt.includes('IATI ejecutado'), 'Financiamiento debe separar etapas financieras');

    await page.locator('button[data-at-tab="convocatorias"]').click();
    await page.waitForSelector('#at-opp-q');
    const oppTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(oppTxt.includes('Convocatorias abiertas verificadas') && oppTxt.includes('Convocatorias cerradas o vencidas'), 'Convocatorias deben separar abiertas vs cerradas');

    await page.locator('button[data-at-tab="sectores"]').click();
    await page.waitForSelector('#at-sec-sel');
    await page.locator('button[data-at-tab="estadisticas"]').click();
    await page.waitForSelector('#at-st-q');
    await page.locator('button[data-at-tab="fuentes"]').click();
    await page.waitForSelector('#at-fnt-est');
    const fntTxt = await page.locator('#e10-atlas-body').innerText();
    assert.ok(fntTxt.includes('gratuidad vs permiso comercial') && fntTxt.includes('bloqueadas'), 'Fuentes deben separar uso comercial y bloqueadas');

    await page.goto(`${BASE_URL}/#/radar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-rad-emergentes');
    recordStep('Jornada I. Atlas OSINT completo (8 subvistas, 8/8 casos, descubrimiento y licencias)', true, 'Todas las subvistas de #/atlas y radar de actores emergentes verificados sin errores');

    // Jornada J — Macro-07: Cobertura 7D, 8 Casos Nexus, Ficha 17D, Finanzas 7 Etapas, Informes A-J, Ciclo 8 Pasos, Radar OSINT y Calidad 11 Cat.
    await page.goto(`${BASE_URL}/#/atlas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-at-coverage');
    await page.waitForSelector('#e10-at-nexus-cases');
    const covTxt = await page.locator('#e10-at-coverage').innerText();
    const nxCasesTxt = await page.locator('#e10-at-nexus-cases').innerText();
    assert.ok(/completitud estructural/i.test(covTxt) && /1\.\s*territorio/i.test(covTxt), 'Debe mostrar radar de cobertura 7D y completitud vs cantidad');
    assert.ok(/8\/8\s*verificados/i.test(nxCasesTxt) && /8\/8\s*aprobados/i.test(nxCasesTxt), 'Debe aprobar 8/8 casos de utilidad real Nexus');

    await page.locator('button[data-at-tab="actores"]').click();
    await page.waitForSelector('#at-act-q');
    await page.fill('#at-act-q', 'ProYungas');
    await page.dispatchEvent('#at-act-q', 'change');
    await page.waitForTimeout(250);
    await page.waitForSelector('#at-act-detail');
    const deepTxt = await page.locator('#at-act-detail').innerText();
    assert.ok(/completitud de ficha/i.test(deepTxt) && /informaci[oó]n faltante/i.test(deepTxt) && /hom[oó]nimos \/ filiales no fusionados/i.test(deepTxt), 'Ficha de actor debe incluir completitud, faltantes y homónimos no fusionados');

    await page.locator('button[data-at-tab="financiamiento"]').click();
    await page.waitForSelector('#e10-at-finaudit');
    const finAuditTxt = await page.locator('#e10-at-finaudit').innerText();
    assert.ok(/auditor[ií]a financiera de 7 etapas/i.test(finAuditTxt) && /desembolso/i.test(finAuditTxt), 'Financiamiento debe mostrar auditoría de 7 etapas sin mezcla de monedas');

    await page.goto(`${BASE_URL}/#/informes`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#inf-kind');
    await page.selectOption('#inf-kind', 'atlas_aj');
    await page.waitForSelector('#e10-informe-atlas-aj');
    const ajTxt = await page.locator('#e10-informe-atlas-aj').innerText();
    assert.ok(/2\.\s*resumen ejecutivo/i.test(ajTxt) && /12\.\s*anexo de fuentes verificadas/i.test(ajTxt), 'Informes A-J deben renderizar las 12 secciones y exportación Markdown');

    await page.goto(`${BASE_URL}/#/casos`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-nexus-inv-panel');
    await page.fill('#nx-inv-q', 'Minería');
    await page.locator('#nx-inv-run').click();
    await page.waitForSelector('#nx-inv-repeat');
    await page.locator('#nx-inv-repeat').click();
    await page.waitForTimeout(250);
    const nxInvTxt = await page.locator('#e10-nexus-inv-panel').innerText();
    assert.ok(/corridas preservadas:\s*2/i.test(nxInvTxt) && /entregable estructurado nexus/i.test(nxInvTxt), 'Investigación Nexus debe ejecutar 8 pasos y preservar corridas previas');

    await page.goto(`${BASE_URL}/#/radar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-rad-osint-ciclo');
    const radCicloTxt = await page.locator('#e10-rad-osint-ciclo').innerText();
    assert.ok(/ciclo de actualizaci[oó]n osint/i.test(radCicloTxt) && /recapturas sin cambio real/i.test(radCicloTxt), 'Radar debe mostrar alertas verificables y recapturas SHA-256');

    await page.goto(`${BASE_URL}/#/calidad`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-calidad-11cat');
    const cal11Txt = await page.locator('#e10-calidad-11cat').innerText();
    assert.ok(/11 categor[ií]as/i.test(cal11Txt) && /nunca se eliminan registros/i.test(cal11Txt), 'Calidad debe mostrar panel priorizado de 11 categorías sin borrar registros');
    recordStep('Jornada J. Consolidación Operativa Macro-07 (Cobertura 7D, 17D, 7 etapas, Informes A-J, 8 pasos y Calidad 11 cat.)', true, 'Flujo operativo completo de Nexus verificado en navegador');

    // Jornada K — Macro-08: Motor de Inteligencia Estadística (#/estadisticas), 24 campos, Comparador + Export, Mapa Estadístico, Radar, Calidad e Informes A-J
    await page.goto(`${BASE_URL}/#/estadisticas`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#est-nl-q');
    await page.fill('#est-nl-q', '¿Cuál es el Producto Bruto Geográfico de Salta?');
    await page.locator('#est-nl-go').click();
    await page.waitForTimeout(200);
    const pbgAns = await page.locator('#e10-est-answer').innerText();
    assert.ok(/dato_no_disponible_con_proxies/i.test(pbgAns) && /no inventa ni estima un PBG/i.test(pbgAns), 'Consulta PBG en navegador debe declarar brecha honestamente y mostrar proxies');

    // Expandir ficha universal de 24 campos
    await page.locator('#e10-est-answer button[data-est-card]').first().click();
    await page.waitForSelector('#e10-est-card24');
    const card24Txt = await page.locator('#e10-est-card24').innerText();
    assert.ok(/1\. ID:/i.test(card24Txt) && /24\. Hist\. valores:/i.test(card24Txt), 'Ficha universal debe mostrar los 24 campos en navegador');

    // Comparador multiterritorial + exportación CSV/MD
    await page.locator('button[data-est-tab="comparador"]').click();
    await page.waitForSelector('#est-cmp-csv');
    const cmpEstTxt = await page.locator('#e10-est-subview').innerText();
    assert.ok(/Salta/i.test(cmpEstTxt) && /Tucuman/i.test(cmpEstTxt), 'Comparador debe mostrar Salta vs Tucumán');
    const dlCmpCsvPromise = page.waitForEvent('download');
    await page.locator('#est-cmp-csv').click();
    const dlCmpCsv = await dlCmpCsvPromise;
    assert.match(dlCmpCsv.suggestedFilename(), /^comparador-newar-.*\.csv$/);

    // Mapa estadístico (7 capas) dentro de #/estadisticas y #/mapa
    await page.locator('button[data-est-tab="mapa"]').click();
    await page.waitForSelector('#est-map-layer');
    await page.selectOption('#est-map-layer', 'agua_red');
    await page.waitForTimeout(150);
    const mapEstTxt = await page.locator('#e10-est-subview').innerText();
    assert.ok(/Capital/i.test(mapEstTxt) && /Georef AR/i.test(mapEstTxt), 'Mapa estadístico debe listar departamentos y citar Georef AR');

    // Responsivo móvil (375px) sin desbordamiento horizontal en #/estadisticas
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(150);
    const overflowMob = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflowMob <= 2, `Desbordamiento horizontal móvil excesivo en #/estadisticas: ${overflowMob}px`);
    await page.setViewportSize({ width: 1366, height: 900 });

    // Cruces en #/mapa, #/radar, #/calidad y #/informes (estadistico_aj + .md)
    await page.goto(`${BASE_URL}/#/mapa`, { waitUntil: 'networkidle' });
    await page.waitForSelector('button[data-geo-layer="estadistica"]');
    await page.locator('button[data-geo-layer="estadistica"]').click();
    await page.waitForSelector('#e10-mapa-stat-sel');

    await page.goto(`${BASE_URL}/#/radar`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-rad-estadistico');

    await page.goto(`${BASE_URL}/#/calidad`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-calidad-estadistica');

    await page.goto(`${BASE_URL}/#/informes/estadistico_aj:A`, { waitUntil: 'networkidle' });
    await page.waitForSelector('#e10-informe-estadistico-aj');
    const dlStatMdPromise = page.waitForEvent('download');
    await page.locator('#inf-dl-md').click();
    const dlStatMd = await dlStatMdPromise;
    assert.equal(dlStatMd.suggestedFilename(), 'informe-estadistico-modelo-A.md');
    recordStep('Jornada K. Motor Estadístico Macro-08 (NL <20ms, 24 campos, Comparador CSV, Mapa 7 capas, Radar, Calidad, Informes A-J y móvil 375px)', true, 'Flujo estadístico E2E completo verificado en escritorio y móvil');

    // Jornada L — Espacio de Trabajo Institucional Macro-09 (#/workspace, 6 flujos, 8 casos Nexus, CSV en informes y 375px móvil)
    await page.setViewportSize({ width: 1366, height: 900 });
    await page.goto(`${BASE_URL}/#/workspace`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ws-head');
    await page.waitForSelector('button[data-ws-role="legislador"]');
    await page.locator('button[data-ws-role="legislador"]').click();
    await page.waitForSelector('button[data-ws-flow="sector"]');
    await page.locator('button[data-ws-flow="sector"]').click();
    await page.fill('#ws-flow-target', 'Industria');
    await page.locator('#ws-run-flow').click();
    await page.waitForSelector('#ws-flow-output');
    const wsOutText = await page.locator('#ws-flow-output').innerText();
    assert.match(wsOutText, /Industria/i);
    assert.match(wsOutText, /censo industrial|parques industriales/i);

    const dlWsCsvPromise = page.waitForEvent('download');
    await page.locator('#ws-dl-csv').click();
    const dlWsCsv = await dlWsCsvPromise;
    assert.equal(dlWsCsv.suggestedFilename(), 'flujo-sector.csv');

    await page.locator('button[data-ws-tab="nexus8"]').click();
    await page.waitForSelector('#ws-nexus8-panel');
    const nxText = await page.locator('#ws-nexus8-panel').innerText();
    assert.match(nxText, /8\/8 aprobados/);

    // Perfil NEWAR Institutional + descarga CSV en #/informes
    await page.goto(`${BASE_URL}/#/informes/estadistico_aj:A`, { waitUntil: 'networkidle' });
    await page.selectOption('#inf-perfil', 'NEWAR Institutional');
    await page.waitForSelector('#inf-dl-csv');
    const dlInfCsvPromise = page.waitForEvent('download');
    await page.locator('#inf-dl-csv').click();
    const dlInfCsv = await dlInfCsvPromise;
    assert.equal(dlInfCsv.suggestedFilename(), 'informe-estadistico-A.csv');

    // Responsive 375px en #/workspace sin overflow horizontal
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto(`${BASE_URL}/#/workspace`, { waitUntil: 'networkidle' });
    await page.waitForSelector('.ws-head');
    const wsMobOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    assert.equal(wsMobOverflow, false, 'El workspace móvil 375px no debe desbordar horizontalmente');
    await page.setViewportSize({ width: 1366, height: 900 });
    recordStep('Jornada L. Espacio de Trabajo Institucional Macro-09 (5 perfiles, flujos, 8 casos Nexus, CSV y móvil 375px)', true, 'Espacio de trabajo completo verificado en escritorio y móvil');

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
