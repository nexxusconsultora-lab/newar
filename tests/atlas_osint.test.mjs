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

const politiciansRaw = readJson('data/politicians.json');
const personas = politiciansRaw.map(p => ({ id: p.id, nombre: p.name, cargo: p.cargo || '', bloque: p.bloque || '' }));
const fuentesIndex = readJson('data/fuentes_index.json');
const trazabilidad = readJson('data/trazabilidad_documental.json');
const oficiales = readJson('data/oficiales.json');
const oficialesArchivo = readJson('data/oficiales_archivo.json');
const sesiones = readJson('data/orden_del_dia.json');
const saltaExpansion = readJson('data/salta_expansion_ckan.json');
const georefSalta = readJson('data/georef_salta.json');
const seriesNacionales = readJson('data/series_nacionales.json');
const fuentesEstadoCiclo = readJson('data/fuentes_estado_ciclo.json');
const obrasSalta = readJson('data/obras_salta.json');
const consultoras = readJson('data/consultoras.json');
const consultorasNews = readJson('data/consultoras_news.json');
const macroMundo = readJson('data/macro_mundo.json');
const atlasOsint = readJson('data/atlas_osint.json');

const traceIndex = CORE.buildTraceIndex(trazabilidad, fuentesIndex);
const ds = {
  personas,
  fuentesIndex,
  trazabilidad,
  oficiales: oficiales.items || [],
  oficialesArchivo: oficialesArchivo.items || [],
  sesiones: sesiones.items || [],
  saltaExpansion,
  georefSalta,
  seriesNacionales,
  fuentesEstadoCiclo,
  obrasSalta,
  consultoras,
  consultorasNews,
  macroMundo,
  atlasOsint
};

test('1. (Macro-06 §2) Atlas Global de Actores separa preexistentes vs nuevos OSINT y cubre las 5 macro-categorías', () => {
  const atlas = ATLAS.buildGlobalActorsAtlas(ds);
  assert.ok(atlas.stats.total_integrado >= 800, 'Debe integrar actores preexistentes y nuevos');
  assert.ok(atlas.stats.actores_nuevos_osint >= 300, 'Debe incorporar >=300 actores reales nuevos');
  assert.ok(atlas.stats.actores_preexistentes >= 500, 'Debe preservar >=500 actores preexistentes');
  for (const cat of ['sociedad_civil', 'empresas', 'instituciones_publicas', 'organismos_internacionales', 'conocimiento']) {
    assert.ok((atlas.stats.por_macro_categoria[cat] || 0) >= 15, `Macro-categoría ${cat} debe tener cobertura real`);
  }
  const proyungas = ATLAS.filterActors(atlas, { texto: 'ProYungas' });
  assert.ok(proyungas.length >= 1, 'Fundación ProYungas debe existir en el Atlas desde ROR');
  assert.ok(atlas.items.every((a) => ['permitido', 'no_determinado', 'prohibido'].includes(a.uso_comercial)));
});

test('2. (Macro-06 §3) Motor de descubrimiento detecta actores no catalogados con estado pendiente_validacion_humana', () => {
  const actors = ATLAS.buildGlobalActorsAtlas(ds);
  const disc = ATLAS.discoverUnknownActors(ds, actors);
  assert.ok(disc.total_detectados >= 20);
  assert.ok(disc.nuevos_no_catalogados >= 5);
  const noCat = disc.candidatos.filter((c) => !c.ya_existe_en_newar);
  assert.ok(noCat.every((c) => c.estado_revision === 'pendiente_validacion_humana'));
  assert.ok(noCat.every((c) => c.apariciones.length >= 1 && c.apariciones[0].fuente));
});

test('3. (Macro-06 §4) Atlas de Financiamiento separa estados financieros sin equipararlos y reconstruye cadena', () => {
  const fin = ATLAS.buildFinancingAtlas(ds);
  assert.ok(fin.items.length >= 200);
  assert.ok(fin.resumen.proyectos_salta >= 20);
  assert.ok(fin.resumen.total_aprobado_bid_usd > 0);
  assert.ok(fin.resumen.total_comprometido_bm_musd > 0);
  assert.ok(fin.items.every((f) => Array.isArray(f.cadena_financiera) && f.cadena_financiera.length >= 5));
  assert.match(fin.regla_financiera, /separa estrictamente/i);
});

test('4. (Macro-06 §5) Radar de Oportunidades separa abiertas con fecha válida vs cerradas/vencidas', () => {
  const refDate = '2026-12-13';
  const radar = ATLAS.buildOpportunitiesRadar(ds, refDate);
  assert.ok(radar.stats.abiertas >= 5);
  assert.ok(radar.stats.cerradas_o_vencidas >= 10);
  for (const ab of radar.abiertas) {
    assert.equal(ab.abierta, true);
    assert.equal(ab.estado, 'abierta');
    if (ab.fecha_cierre && /^\d{4}-\d{2}-\d{2}$/.test(ab.fecha_cierre)) {
      assert.ok(ab.fecha_cierre >= refDate, 'Ninguna convocatoria vencida puede quedar marcada como abierta');
    }
  }
  const vencidaForzada = ATLAS.buildOpportunitiesRadar({
    atlasOsint: {
      convocatorias: [{ id: 'test-v', titulo: 'Test Vencida', organismo_convocante: 'Test', fecha_cierre: '2025-01-01', estado: 'abierta', fuente_url: 'https://example.org' }]
    }
  }, refDate);
  assert.equal(vencidaForzada.abiertas.length, 0);
  assert.equal(vencidaForzada.cerradas_o_vencidas[0].estado, 'cerrada');
});

test('5. (Macro-06 §7-8-11-12-15) Sectores, Estadísticas Globales, Descubrimiento Inverso, Radar Emergentes y Deduplicación', () => {
  const actors = ATLAS.buildGlobalActorsAtlas(ds);
  const fin = ATLAS.buildFinancingAtlas(ds);
  const opp = ATLAS.buildOpportunitiesRadar(ds, '2026-12-13');
  const stats = ATLAS.buildGlobalStatisticsAtlas(ds);
  const sec = ATLAS.buildSectoralIntelligence(ds, actors, fin, opp, stats);

  assert.equal(sec.total_sectores, 8);
  const mineria = sec.sectores.find((s) => s.sector === 'Minería y Recursos Críticos');
  assert.ok(mineria && mineria.actores_count >= 5 && mineria.estadisticas_count >= 1);
  assert.ok(stats.total >= 20);
  assert.ok(stats.indicadores.some((i) => i.paises && i.paises.ARG && i.paises.CHL));
  assert.ok(stats.indicadores.some((i) => i.nivel === 'provincial_salta'));

  const rev = ATLAS.runReverseDiscovery('Minería', { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec });
  assert.ok(rev.organizaciones.length >= 5);
  assert.ok(rev.estadisticas.length >= 1);

  const emg = ATLAS.detectEmergingActorsRadar(ds, actors);
  assert.ok(emg.total_senales >= 10);
  assert.ok(emg.senales.every((s) => !!s.advertencia_no_acusatoria));

  const resAudit = ATLAS.auditAtlasEntityResolution(actors);
  assert.ok(resAudit.total_pares >= 5);
  assert.ok(resAudit.pares.every((p) => p.fusion_automatica_prohibida === true));
});

test('6. (Macro-06 §10) Registro Maestro de Fuentes declara 8 etapas, uso_comercial y fallas reales sin ocultarlas', () => {
  assert.ok(fuentesEstadoCiclo.resumen.total >= 30);
  assert.equal(Object.keys(fuentesEstadoCiclo.definicion_estados_8 || {}).length, 8);
  for (const f of fuentesEstadoCiclo.fuentes) {
    assert.ok(f.etapas_8 && typeof f.etapas_8 === 'object' && Object.keys(f.etapas_8).length === 8, `Fuente ${f.fuente_id} debe declarar 8 etapas`);
    assert.ok(['permitido', 'no_determinado', 'prohibido'].includes(f.uso_comercial), `Fuente ${f.fuente_id} debe declarar uso_comercial`);
  }
  assert.ok(fuentesEstadoCiclo.fuentes.some((f) => /blocked|403|429|404|error|sin_api/i.test(String(f.error || '') + ' ' + f.estado_ciclo)));
});

test('7. (Macro-06 §6 & §14) Ontología y Agentes integran Atlas OSINT preservando 12 relaciones, 10 agentes y suites 6/6', () => {
  assert.equal(ONTO.ONTOLOGY_SCHEMA.relationTypes.length, 12);
  assert.equal(ONTO.AGENT_PROFILES.length, 10);
  const g = ONTO.buildOntology(ds, traceIndex);
  assert.ok(g.entities['ter:pais:AR'], 'Debe existir nodo territorial Argentina');
  assert.ok((g.stats.por_tipo_entidad.financiamiento || 0) >= 50);
  assert.ok((g.stats.por_tipo_entidad.convocatoria || 0) >= 10);

  const coreSuite = ONTO.runAgentEvaluationSuite(g, ds, traceIndex);
  assert.equal(coreSuite.total, 6);
  assert.equal(coreSuite.aprobados, 6);

  const osintSuite = ONTO.runAtlasAgentEvaluationSuite(g, ds, traceIndex);
  assert.equal(osintSuite.total, 6);
  assert.equal(osintSuite.aprobados, 6);
});

test('8. (Macro-06 §20) Todos los 8 casos obligatorios aprueban con datos reales y sin alucinaciones', () => {
  const val = ATLAS.runRequiredValidationCases({ datasets: ds, refDateIso: '2026-12-13' });
  assert.equal(val.total, 8);
  assert.equal(val.aprobados, 8, 'Fallaron casos: ' + val.casos.filter((c) => !c.ok).map((c) => c.id).join(', '));
});

test('9. Política comercial y alcance $0: ningún módulo nuevo introduce pagos ni Etapa 11', () => {
  for (const rel of ['atlas_core.js', 'ontologia_core.js', 'newar-inteligencia.js', 'etapa10_ui.js']) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf-8');
    for (const bad of ['Etapa 11', 'Stripe', 'MercadoPago', 'suscripción paga']) {
      assert.equal(src.includes(bad), false, `${rel} no debe incluir ${bad}`);
    }
  }
});
