import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const EST = require('../estadisticas_core.js');

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), rel), 'utf-8'));
}

const ds = {
  estadisticasInteligencia: readJson('data/estadisticas_inteligencia.json'),
  estadisticasHist: readJson('data/estadisticas_snapshots_hist.json'),
  indecSalta: readJson('data/indec_salta.json'),
  seriesNacionales: readJson('data/series_nacionales.json'),
  bcraOficial: readJson('data/bcra_oficial.json'),
  censoSalta: readJson('data/censo_salta.json'),
  provinciasAr: readJson('data/provincias_ar.json'),
  saltaExpansion: readJson('data/salta_expansion_ckan.json'),
  obrasSalta: readJson('data/obras_salta.json'),
  macroMundo: readJson('data/macro_mundo.json'),
  georefSalta: readJson('data/georef_salta.json'),
  atlasOsint: readJson('data/atlas_osint.json')
};

const index = EST.buildStatisticalIndex(ds);

test('1. (Macro-08 §2 & §3) Catálogo estadístico cubre las 8 dimensiones A-H y alcanza >= 90 series integradas', () => {
  assert.equal(EST.DIMENSIONES_8.length, 8);
  assert.deepEqual(EST.DIMENSIONES_8.map(d => d.codigo), ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']);
  for (const dm of EST.DIMENSIONES_8) {
    assert.ok((index.byDimension[dm.codigo] || []).length >= 1, `Dimensión ${dm.codigo} debe tener indicadores`);
  }
  assert.ok(index.total_indicadores >= 90, `Se esperaban >= 90 series integradas, hay ${index.total_indicadores}`);
  assert.equal(index.departamentos.length, 23);
  assert.equal(index.provincias.length, 24);
});

test('2. (Macro-08 §5) Ficha universal cumple 24 campos obligatorios y taxonomía estricta NATURALEZA_9', () => {
  assert.equal(EST.NATURALEZA_9.length, 9);
  const sample = index.byId['dge:expo-totales-salta'];
  assert.ok(sample, 'Debe existir dge:expo-totales-salta');
  const requiredFields24 = [
    'id', 'nombre', 'codigo', 'dimension', 'categoria', 'subcategoria',
    'definicion', 'metodologia', 'formula', 'unidad', 'periodo_referencia',
    'frecuencia', 'cobertura_geografica', 'nivel_agregacion', 'naturaleza_valor',
    'fuente_oficial', 'organismo_productor', 'fuente_url', 'licencia',
    'uso_comercial', 'fecha_actualizacion_fuente', 'fecha_extraccion_newar',
    'nivel_confianza_confiabilidad', 'historial_valores', 'advertencias_y_limitaciones'
  ];
  for (const field of requiredFields24) {
    assert.ok(field in sample, `Falta el campo universal obligatorio: ${field}`);
  }
  assert.ok(EST.NATURALEZA_9.includes(sample.naturaleza_valor));
  assert.ok(Array.isArray(sample.historial_valores) && sample.historial_valores.length >= 2);
});

test('3. (Macro-08 §6) Motor de consulta NL responde en < 20 ms y separa brechas/proxies honestamente', () => {
  const rPbg = EST.queryStatisticsNL('¿Cuál es el PBG de Salta?', index);
  assert.ok(rPbg.tiempo_ms < 20, `Latencia PBG (${rPbg.tiempo_ms} ms) debe ser < 20 ms`);
  assert.equal(rPbg.estado_respuesta, 'dato_no_disponible_con_proxies');
  assert.ok(rPbg.brechaDetectada && rPbg.fuentesSugeridas.length >= 2);
  assert.equal(rPbg.resultados[0].id, 'gap:salta-pbg');
  assert.equal(rPbg.resultados[0].naturaleza_valor, 'dato_no_disponible');

  const rEco = EST.queryStatisticsNL('¿Cómo está la economía de Salta?', index);
  assert.ok(rEco.tiempo_ms < 20, `Latencia Economía (${rEco.tiempo_ms} ms) debe ser < 20 ms`);
  assert.ok(rEco.resultados.length >= 5);
  assert.match(rEco.respuesta_concreta, /PBG oficial no disponible/i);

  const rInd = EST.queryStatisticsNL('¿Cuántos establecimientos industriales hay en Salta?', index);
  assert.ok(rInd.tiempo_ms < 20);
  assert.equal(rInd.estado_respuesta, 'cobertura_parcial_documentada');
  assert.match(rInd.respuesta_concreta, /189/);
});

test('4. (Macro-08 §7 & §13) Comparador prohíbe sumar unidades/coberturas incompatibles y exporta CSV/Markdown válidos', () => {
  const cCombM3 = index.byId['ckan:venta_combustibles_m3'];
  const cCombTn = index.byId['ckan:venta_combustibles_tn'];
  const guard = EST.checkCompatibility(cCombM3, cCombTn);
  assert.equal(guard.arithmeticComparable, false);
  assert.ok(guard.warnings.some(w => /unidades distintas/i.test(w)));

  const cDge = index.byId['dge:expo-totales-salta'];
  const cCkan = index.byId['ckan:exportaciones_origen_rubros'];
  const cmpSeries = EST.compareStatisticalEntities({ modo: 'indicadores', entidadA: cDge.id, entidadB: cCkan.id }, index);
  assert.ok(cmpSeries.discrepancias_detectadas.length >= 1);

  const cmpProv = EST.compareStatisticalEntities({ modo: 'provincias', entidadA: 'salta', entidadB: 'tucuman' }, index);
  assert.ok(cmpProv.filas.length >= 5);
  const csv = EST.comparatorToCSV(cmpProv);
  assert.match(csv, /Salta/);
  assert.match(csv, /Tucuman/);
  const md = EST.comparatorToMarkdown(cmpProv);
  assert.match(md, /\| Métrica \/ Período \|/);
});

test('5. (Macro-08 §8, §9 & §10) Capas estadísticas Georef, cruce OSINT y alertas funcionan sin inventar coordenadas', () => {
  for (const layerId of ['poblacion', 'crecimiento', 'densidad', 'agua_red', 'industria_empleo', 'obras_cantidad', 'prestamos_bcra']) {
    const ml = EST.buildStatisticalMapLayers(index, layerId);
    assert.equal(ml.departamentos.length, 23);
    assert.ok(ml.departamentos.every(d => d.lat != null && d.lon != null), `Todos los deptos en capa ${layerId} deben tener lat/lon Georef`);
  }

  const ecoLinks = EST.linkStatisticsToEcosystem(index.byId['salta:parques-empresas'], ds);
  assert.ok(ecoLinks.enlaces.some(e => e.nivel_relacion === 'vinculo_documentado'));
  assert.match(ecoLinks.regla, /vínculo documentado/i);

  const alerts = EST.buildStatisticalAlerts(index);
  assert.ok(alerts.total >= 4);
  assert.match(alerts.politica_monitoreo, /GitHub Actions|CLI/i);
  assert.ok(alerts.alertas.some(a => a.tipo === 'fuente_bloqueada_o_inaccesible'));
  assert.ok(alerts.alertas.some(a => a.tipo === 'discrepancia_interinstitucional'));
});

test('6. (Macro-08 §11) Todos los 10 Modelos de Informes Estadísticos A-J generan estructura completa y Markdown', () => {
  assert.equal(EST.STATISTICAL_REPORT_MODELS_AJ.length, 10);
  for (const mod of EST.STATISTICAL_REPORT_MODELS_AJ) {
    const rep = EST.generateStatisticalReport(mod.codigo, {}, index, ds);
    assert.equal(rep.modelo, mod.codigo);
    assert.ok(rep.titulo.includes(mod.codigo));
    const md = EST.statisticalReportToMarkdown(rep);
    assert.ok(md.includes('## 1. Resumen ejecutivo'));
    assert.ok(md.includes('## 3. Cuadro estadístico de indicadores'));
  }
});

test('7. (Macro-08 §16) Banco completo de 15 Casos Obligatorios aprueba 15/15 y política se mantiene estrictamente $0', () => {
  const res = EST.runMandatoryStatisticalCases(index, ds);
  assert.equal(res.total, 15);
  assert.equal(res.aprobados, 15, 'Fallaron casos: ' + res.casos.filter(c => c.estado !== 'ok').map(c => c.id + ':' + c.label).join(', '));
  assert.equal(res.ok, true);
  assert.ok(res.latencia_max_ms < 50, `Latencia máxima (${res.latencia_max_ms} ms) debe ser < 50 ms`);

  for (const rel of ['estadisticas_core.js', 'etapa10_ui.js', 'scripts/actualizar_estadisticas.py']) {
    const txt = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
    for (const bad of ['Stripe', 'MercadoPago', 'OPENAI_API_KEY', 'SERPAPI_KEY']) {
      assert.equal(txt.includes(bad), false, `${rel} no debe incluir ${bad}`);
    }
  }
});
