import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CORE = require('../consulta_core.js');
const ONTO = require('../ontologia_core.js');
const ATLAS = require('../atlas_core.js');

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), rel), 'utf-8'));
}

const ds = {
  personas: readJson('data/politicians.json').map((p) => ({
    id: p.id,
    nombre: p.name,
    cargo: p.cargo || '',
    bloque: p.bloque || ''
  })),
  fuentesIndex: readJson('data/fuentes_index.json'),
  trazabilidad: readJson('data/trazabilidad_documental.json'),
  oficiales: readJson('data/oficiales.json').items || [],
  oficialesArchivo: readJson('data/oficiales_archivo.json').items || [],
  sesiones: readJson('data/orden_del_dia.json').items || [],
  saltaExpansion: readJson('data/salta_expansion_ckan.json'),
  georefSalta: readJson('data/georef_salta.json'),
  seriesNacionales: readJson('data/series_nacionales.json'),
  fuentesEstadoCiclo: readJson('data/fuentes_estado_ciclo.json'),
  obrasSalta: readJson('data/obras_salta.json'),
  consultoras: readJson('data/consultoras.json'),
  consultorasNews: readJson('data/consultoras_news.json'),
  macroMundo: readJson('data/macro_mundo.json'),
  atlasOsint: readJson('data/atlas_osint.json'),
  osintCiclo: readJson('data/osint_ciclo_actualizacion.json'),
  osintHist: readJson('data/osint_snapshots_hist.json')
};
const traceIndex = CORE.buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
const onto = ONTO.buildOntology(ds, traceIndex);

test('1. (Macro-07 §3) Radar de Cobertura y Brechas cubre 7 dimensiones y separa cantidad vs completitud', () => {
  const cov = ATLAS.buildCoverageAndGapsRadar({ datasets: ds, refDateIso: '2026-12-14' });
  assert.ok(cov.cantidad_vs_calidad.total_actores >= 1000);
  assert.ok(cov.cantidad_vs_calidad.indice_completitud_actores_pct >= 0 && cov.cantidad_vs_calidad.indice_completitud_actores_pct <= 100);
  assert.match(cov.cantidad_vs_calidad.advertencia, /volumen alto/i);

  const dims = Object.keys(cov.mapas_7_dimensiones);
  for (const key of ['territorio', 'sector', 'categoria_actor', 'fuente', 'tipo_financiamiento', 'indicador_estadistico', 'fecha_actualizacion']) {
    assert.ok(dims.includes(key), `Falta dimensión ${key} en mapas_7_dimensiones`);
  }
  assert.ok(cov.mapas_7_dimensiones.territorio.length >= 3);
  assert.equal(cov.mapas_7_dimensiones.sector.length, 8);
  assert.equal(cov.mapas_7_dimensiones.categoria_actor.length, 5);
  assert.ok(cov.mapas_7_dimensiones.fuente.length >= 30);
  assert.ok(cov.brechas_prioritarias.length >= 2);
});

test('2. (Macro-07 §5) Ficha Profunda de Actor en 17 dimensiones declara faltantes, protege homónimos y lee historial', () => {
  const deep = ATLAS.buildActorDeepProfile('Fundación ProYungas', { datasets: ds, ontology: onto, refDateIso: '2026-12-14' });
  assert.equal(deep.ok, true);
  assert.ok(deep.identidad_completa.cuit_o_registro_fiscal);
  assert.ok(deep.presencia_territorial.pais);
  assert.ok(Array.isArray(deep.actos_y_documentos));
  assert.ok(Array.isArray(deep.programas_y_financiamiento));
  assert.ok(Array.isArray(deep.convocatorias_relacionadas));
  assert.ok(Array.isArray(deep.homonimos_y_filiales_no_fusionados));
  assert.ok(Array.isArray(deep.informacion_faltante) && deep.informacion_faltante.length >= 1);
  assert.ok(Array.isArray(deep.historial_cambios_detectados));
  assert.ok(deep.calidad_ficha_pct >= 40 && deep.calidad_ficha_pct <= 100);
  assert.match(deep.advertencia_epistemica, /homónimos nunca se fusionan/i);

  // Historial sintético por cambio real de actor
  const synthDs = Object.assign({}, ds, {
    osintHist: {
      perfiles_historial: {
        [deep.id]: [{ fecha: '2026-12-14', campo: 'web_oficial', anterior: 'No disponible', nuevo: 'https://proyungas.org.ar' }]
      }
    }
  });
  const deepHist = ATLAS.buildActorDeepProfile(deep.id, { datasets: synthDs });
  assert.equal(deepHist.historial_cambios_detectados.length, 1);
});

test('3. (Macro-07 §6) Auditoría Financiera de 7 Etapas aísla monedas estrictamente y genera alertas de trazabilidad', () => {
  const audit = ATLAS.auditFinancingTraceability({ datasets: ds });
  assert.equal(audit.estados_definidos.length, 7);
  assert.deepEqual(audit.estados_definidos, [
    'Anuncio', 'Presupuesto', 'Aprobación', 'Compromiso', 'Desembolso', 'Ejecución', 'Resultado reportado'
  ]);
  const keysMonEtapa = audit.subtotales_aislados.map((s) => `${s.moneda}|${s.etapa}`);
  assert.equal(new Set(keysMonEtapa).size, audit.subtotales_aislados.length, 'Cada par moneda+etapa debe estar aislado');
  assert.ok(audit.subtotales_aislados.some((s) => s.moneda === 'USD' && s.etapa === 'Aprobación'));
  assert.ok(audit.subtotales_aislados.some((s) => s.moneda === 'MUSD' && s.etapa === 'Compromiso'));
  assert.ok(audit.subtotales_aislados.some((s) => s.moneda === 'ARS' && s.etapa === 'Presupuesto'));
  assert.ok(audit.alertas_trazabilidad.length >= 1);
  assert.match(audit.reglas_estrictas, /prohíbe sumar monedas/i);
});

test('4. (Macro-07 §7) Investigación reproducible de 8 pasos y repetición preservando conclusiones previas', () => {
  const inv1 = ATLAS.createInvestigationCycle({ titulo: 'Minería en Salta', pregunta: 'Minería' }, { datasets: ds, refDateIso: '2026-12-13' });
  assert.equal(inv1.pasos_8.length, 8);
  assert.equal(inv1.conclusiones_previas.length, 1);
  assert.ok(inv1.ultima_corrida.conteos.actores >= 5);

  // Simular nueva convocatoria abierta agregada en segunda ejecución
  const ds2 = Object.assign({}, ds, {
    atlasOsint: Object.assign({}, ds.atlasOsint, {
      convocatorias: (ds.atlasOsint.convocatorias || []).concat([
        {
          id: 'conv-delta-mineria-2026',
          titulo: 'Fondo Especial de Minería Sostenible en Salta',
          organismo_convocante: 'BID Test',
          sector: 'Minería y Recursos Críticos',
          pais: 'Argentina',
          jurisdiccion: 'Salta',
          fecha_cierre: '2027-06-30',
          estado: 'abierta',
          abierta: true,
          fuente_id: 'INT-ORG-BID-DATA',
          fuente_url: 'https://www.iadb.org/',
          uso_comercial: 'no_determinado'
        }
      ])
    })
  });
  const inv2 = ATLAS.repeatInvestigationCycle(inv1, { datasets: ds2, refDateIso: '2026-12-14' });
  assert.equal(inv2.conclusiones_previas.length, 2, 'Las conclusiones de la corrida previa deben conservarse');
  assert.equal(inv2.conclusiones_previas[0].fecha_ejecucion, '2026-12-13');
  assert.equal(inv2.ultima_comparacion.cambio_detectado, true);
  assert.ok(inv2.ultima_comparacion.nuevas_convocatorias.includes('conv-delta-mineria-2026'));
});

test('5. (Macro-07 §8) Generador de los 10 Modelos A-J produce 12 secciones y Markdown válido', () => {
  assert.equal(ATLAS.REPORT_MODELS_AJ.length, 10);
  for (const mod of ATLAS.REPORT_MODELS_AJ) {
    const rep = ATLAS.generateStrategicAtlasReport(mod.codigo, { sector: 'Minería y Recursos Críticos', refDateIso: '2026-12-14' }, { datasets: ds });
    assert.equal(rep.modelo, mod.codigo);
    assert.equal(Object.keys(rep.secciones_12).length, 12, `Modelo ${mod.codigo} debe tener 12 secciones`);
    const md = ATLAS.strategicReportToMarkdown(rep);
    assert.ok(md.includes('## 2. Resumen ejecutivo'));
    assert.ok(md.includes('## 10. Riesgos metodológicos'));
    assert.ok(md.includes('## 12. Anexo de fuentes verificadas'));
  }
});

test('6. (Macro-07 §10 & §12) Alertas OSINT distinguen diff real vs recaptura y Auditoría Calidad tiene 11 categorías', () => {
  const alerts = ATLAS.buildUnifiedChangeAlerts({ datasets: ds, refDateIso: '2026-12-14' });
  assert.ok(alerts.recapturas_sin_cambio_real >= 0);
  assert.match(alerts.politica_monitoreo, /GitHub Actions semanal|sin monitoreo push 24\/7/i);
  assert.ok(alerts.alertas.some((a) => a.tipo === 'cambio_contenido_real' || a.tipo === 'error_o_bloqueo_fuente'));

  const q11 = ATLAS.buildComprehensiveQualityAudit({ datasets: ds });
  assert.equal(q11.total_categorias, 11);
  assert.equal(q11.categorias.length, 11);
  assert.ok(q11.prioridad_alta >= 4);
  assert.match(q11.regla_preservacion, /Nunca se eliminan registros/i);
});

test('7. (Macro-07 §13 & §16) Todos los 8 Casos de Utilidad Real Nexus aprueban y alcance se mantiene $0', () => {
  const nCases = ATLAS.runNexusUtilityCases({ datasets: ds, refDateIso: '2026-12-14' });
  assert.equal(nCases.total, 8);
  assert.equal(nCases.aprobados, 8, 'Fallaron casos Nexus: ' + nCases.casos.filter((c) => !c.ok).map((c) => c.id).join(', '));

  const files = [
    'atlas_core.js',
    'etapa10_ui.js',
    'scripts/actualizar_osint.py',
    'scripts/expandir_atlas_osint.py',
    '.github/workflows/actualizar_atlas_osint.yml'
  ];
  for (const rel of files) {
    const txt = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
    for (const bad of ['Etapa 11', 'Stripe', 'MercadoPago', 'suscripción paga', 'SERPAPI_KEY', 'OPENAI_API_KEY']) {
      assert.equal(txt.includes(bad), false, `${rel} no debe incluir ${bad}`);
    }
  }
});
