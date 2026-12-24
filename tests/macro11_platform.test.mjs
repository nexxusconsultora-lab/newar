import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const temporalCore = require('../temporal_core.js');
const clasificacionCore = require('../clasificacion_core.js');
const electoralSaltaCore = require('../electoral_salta_core.js');
const platformCore = require('../platform_core.js');
const { createPlatformService } = require('../platform_server.js');
const ownerSecurity = require('../owner_security.js');

const ROOT = process.cwd();
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

test('Prioridad 1: data/elecciones.json mantiene 3 procesos y fecha oficial conciliada 2027-05-16 para Salta', () => {
  const doc = readJson('data/elecciones.json');
  assert.equal((doc.elecciones || []).length, 3);

  const salta = doc.elecciones.find((e) => e.id === 'salta-provincial-2027');
  assert.ok(salta, 'Debe existir salta-provincial-2027');
  assert.equal(salta.fecha, '2027-05-16');
  assert.equal(salta.fecha_confirmacion, 'confirmada_oficialmente');
  assert.ok(Array.isArray(salta.candidatos));
  assert.equal(salta.candidatos.length, 0, 'No debe inventar candidatos ni listas aún');
  assert.ok(Array.isArray(salta.fuentes) && salta.fuentes.length >= 2);
  assert.ok(Array.isArray(salta.cronograma_hitos) && salta.cronograma_hitos.length >= 3);
  assert.ok(Array.isArray(salta.procesos_relacionados_separados));
  assert.ok(salta.procesos_relacionados_separados.some((p) => p.id === 'elecciones-ippis-2027'));
});

test('Prioridad 1: electoral_salta_core concilia Salta 2027, separa IPPIS/Nacionales, declara 0 encuestas Salta y prohíbe predicciones', () => {
  const ds = {
    elecciones: readJson('data/elecciones.json'),
    oficiales: readJson('data/oficiales.json'),
    eleccionesNoticias: readJson('data/elecciones_noticias.json'),
    encuestas: readJson('data/encuestas.json'),
    politicians: readJson('data/politicians.json'),
    mentions: readJson('data/mentions.json'),
    fuentesIndex: readJson('data/fuentes_index.json')
  };

  const center = electoralSaltaCore.buildSaltaElectoralCenter(ds, {
    nowMs: Date.parse('2026-12-16T12:00:00-03:00')
  });

  assert.equal(center.prohibiciones_activas.sin_predicciones_ganador, true);
  assert.equal(center.prohibiciones_activas.sin_probabilidades_triunfo, true);
  assert.equal(center.prohibiciones_activas.sin_rankings_preferencia, true);

  assert.equal(center.conciliacion.fecha_oficial_conciliada, '2027-05-16');
  assert.equal(center.conciliacion.estado_fecha, 'confirmada_oficialmente');
  assert.ok(center.conciliacion.dias_restantes > 100);
  assert.ok(center.conciliacion.documentos_respaldo.length >= 2);
  assert.ok(center.conciliacion.discrepancias_resueltas.length >= 3);

  // Separación estricta IPPIS vs provincial
  assert.ok(center.procesos_relacionados_separados.some((p) => /ippis/i.test(p.id)));
  for (const act of center.conciliacion.documentos_respaldo) {
    assert.equal(act.proceso_separado_ippis, false);
  }

  // Encuestas: 0 específicas de Salta, nacionales separadas
  assert.equal(center.encuestas.salta_count, 0);
  assert.ok(center.encuestas.nacional_count >= 1);
  assert.match(center.encuestas.advertencia_salta, /0/);

  // Trazabilidad completa de 10 campos en cada registro
  const reqFields = [
    'tipo_dato',
    'entidad_o_proceso',
    'ambito_territorial',
    'fuente_primaria_o_secundaria',
    'fecha_hecho_o_acto',
    'fecha_publicacion',
    'fecha_captura',
    'estado_epistemico',
    'observacion_discrepancia',
    'url_original'
  ];
  assert.ok(center.trazabilidad.length >= 4);
  for (const tr of center.trazabilidad) {
    for (const f of reqFields) {
      assert.ok(Object.prototype.hasOwnProperty.call(tr, f), `Falta campo de trazabilidad ${f}`);
    }
  }
});

test('Prioridad 2: clasificacion_core separa dimensiones ortogonales y cubre todas las rutas clave', () => {
  const sum = clasificacionCore.summarizeCatalog();
  assert.equal(sum.dimensions.functional_categories, 8);
  assert.equal(sum.dimensions.content_natures, 16);
  assert.equal(sum.dimensions.territory_levels, 6);
  assert.equal(sum.dimensions.topics, 21);
  assert.equal(sum.dimensions.actor_types, 12);
  assert.equal(sum.dimensions.epistemic_states, 9);
  assert.ok(sum.total_entries >= 40);

  const electResults = clasificacionCore.searchCatalog({
    functional_category: 'seguimiento_electoral',
    territory: 'salta'
  });
  assert.ok(electResults.some((x) => x.route === '#/elecciones'));

  const ownerOnly = clasificacionCore.searchCatalog({ availability: 'owner' });
  const publicAlso = clasificacionCore.searchCatalog({ availability: 'public' });
  assert.ok(ownerOnly.some((x) => x.route === '#/owner'));
  assert.ok(!publicAlso.some((x) => x.route === '#/owner'));

  const classified = clasificacionCore.classifyRecord({
    title: 'Tribunal Electoral aprobó cronograma de elecciones provinciales en Salta',
    source: 'Boletín Oficial de Salta',
    published_iso: '2026-11-24T12:00:00-03:00'
  }, { isOfficial: true });
  assert.equal(classified.functional_category, 'seguimiento_electoral');
  assert.equal(classified.territory, 'salta');
  assert.equal(classified.epistemic_state, 'oficial_confirmado');
});

test('Prioridad 3, 4, 5, 6 y 7: temporal_core filtra 6h exacto, excluye captura tardía antigua, deduplica, cubre 13 categorías y audita frescura', () => {
  assert.equal(temporalCore.SALTA_TZ, 'America/Argentina/Salta');
  assert.equal(temporalCore.BRIEFING_CATEGORIES.length, 13);
  assert.ok(temporalCore.NON_CONTINUOUS_DATASETS.some((d) => /Censo/i.test(d.nombre)));
  assert.ok(temporalCore.NON_CONTINUOUS_DATASETS.some((d) => /EPH/i.test(d.nombre)));

  const nowMs = Date.parse('2026-12-16T18:00:00-03:00');
  const sampleItems = [
    {
      id: 'recent-1',
      title: 'Tribunal Electoral de Salta publicó cronograma provincial',
      source: 'El Tribuno',
      category: 'Provincial',
      link: 'https://example.com/1',
      published_iso: '2026-12-16T15:30:00-03:00',
      collected_at: '2026-12-16T16:00:00-03:00'
    },
    {
      id: 'recent-1b',
      title: 'Tribunal Electoral Salta publicó cronograma provincial 2027',
      source: 'InformateSalta',
      category: 'Provincial',
      link: 'https://example.com/2',
      published_iso: '2026-12-16T16:00:00-03:00',
      collected_at: '2026-12-16T16:05:00-03:00'
    },
    {
      id: 'old-captured-late',
      title: 'Nota vieja de noviembre capturada hoy',
      source: 'Diario X',
      category: 'Nacional',
      link: 'https://example.com/3',
      published_iso: '2026-11-10T10:00:00-03:00',
      collected_at: '2026-12-16T17:50:00-03:00'
    },
    {
      id: 'no-date',
      title: 'Nota sin fecha de publicación',
      source: 'Diario Y',
      link: 'https://example.com/4'
    }
  ];

  // Regla anti-contaminación: old-captured-late debe excluirse de las 6h aunque collected_at sea de hace 10 min
  const res6h = temporalCore.filterByWindow(sampleItems, {
    windowId: '6h',
    refMode: 'realtime',
    nowMs
  });
  assert.equal(res6h.items.length, 2);
  assert.equal(res6h.excludedOldCapturedLate, 1);
  assert.equal(res6h.excludedNoPublishedDate, 1);

  // Deduplicación preservando todas las fuentes
  const clusters = temporalCore.clusterStories(res6h.items, { similarityThreshold: 0.3 });
  assert.equal(clusters.length, 1);
  assert.equal(clusters[0].sources.length, 2);
  assert.equal(clusters[0].articles.length, 2);

  // Análisis temporal comparativo
  const delta = temporalCore.analyzeTemporalDelta(sampleItems, {
    windowId: '6h',
    refMode: 'realtime',
    nowMs
  });
  assert.equal(delta.publications_count, 2);
  assert.equal(delta.unique_events_count, 1);
  assert.equal(delta.excluded_old_captured_late, 1);

  // Evaluación real de frescura sobre snapshots del repositorio
  const audit = temporalCore.evaluateSourcesFreshness({
    ciclo: readJson('data/fuentes_estado_ciclo.json'),
    oficiales_status: readJson('data/oficiales_status.json'),
    nomina_status: readJson('data/nomina_status.json'),
    internacional_status: readJson('data/internacional_status.json'),
    nowMs
  });
  assert.ok(audit.total >= 50);
  assert.ok(audit.auto_updatable > 0);
  assert.ok(audit.non_continuous_datasets.length >= 4);
  assert.ok(audit.errors > 0, 'Debe reportar errores reales del ciclo de fuentes sin ocultarlos');
});

test('Integración plataforma: platform_core y platform_server exponen módulos Macro 11 e integridad verificada', async () => {
  assert.ok(platformCore.MODULE_CATALOG.some((m) => m.id === 'clasificacion'));
  assert.ok(platformCore.MODULE_CATALOG.some((m) => m.id === 'elecciones'));
  assert.ok(platformCore.MODULE_CATALOG.some((m) => m.id === 'mundo'));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'newar-m11-test-'));
  const app = express();
  const TEST_BOOTSTRAP_TOK = 'test-m11-bootstrap-token-998877665544332211';
  const svc = createPlatformService({ rootDir: ROOT, storeDir: tmpDir, ownerBootstrapToken: TEST_BOOTSTRAP_TOK });
  svc.attachToExpress(app, express);

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const removedRes = await fetch(`${baseUrl}/api/auth/owner/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'owner@newar.local', nombre: 'Owner', passcode: 'ClaveMaestraSegura#26!', bootstrap_token: TEST_BOOTSTRAP_TOK })
    });
    assert.equal(removedRes.status, 404);

    execFileSync(process.execPath, ['scripts/bootstrap_owner.js', '--email', 'owner@newar.local', '--name', 'Owner', '--store-dir', tmpDir], {
      cwd: ROOT,
      env: Object.assign({}, process.env, {
        NEWAR_OWNER_BOOTSTRAP_TOKEN: TEST_BOOTSTRAP_TOK,
        NEWAR_OWNER_INIT_PASSWORD: 'ClaveMaestraSegura#26!'
      }),
      stdio: 'pipe'
    });

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'owner', email: 'owner@newar.local', passcode: 'ClaveMaestraSegura#26!' })
    });
    const claimData = await loginRes.json();
    assert.equal(loginRes.status, 200);
    assert.ok(claimData.token);

    const mfaStart = await (await fetch(`${baseUrl}/api/owner/mfa/enroll/start`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${claimData.token}` }
    })).json();
    const stepNow = Math.floor(Date.now() / 1000 / ownerSecurity.TOTP_STEP_SECONDS);
    await fetch(`${baseUrl}/api/owner/mfa/enroll/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${claimData.token}` },
      body: JSON.stringify({ totp_code: ownerSecurity.computeTotp(mfaStart.manual_secret, stepNow) })
    });

    const dashRes = await fetch(`${baseUrl}/api/owner/dashboard`, {
      headers: { Authorization: `Bearer ${claimData.token}` }
    });
    const dash = await dashRes.json();
    assert.equal(dashRes.status, 200);
    assert.equal(dash.integrity.overall_ok, true);
    assert.ok(dash.macro11);
    assert.equal(dash.macro11.salta_2027_fecha, '2027-05-16');
    assert.equal(dash.macro11.salta_2027_candidatos_oficiales, 0);
    assert.equal(dash.macro11.encuestas_salta, 0);
    assert.ok(dash.macro11.encuestas_nacionales_separadas >= 1);
    assert.equal(dash.macro11.tz_referencia, 'America/Argentina/Salta');
    assert.equal(dash.macro11.ventana_operativa_principal, '6h');
  } finally {
    server.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
