import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CORE = require('../consulta_core.js');
const ESTAT = require('../estadisticas_core.js');
const ATLAS = require('../atlas_core.js');
const WS = require('../workspace_core.js');

function readJsonOpt(rel, fallback = {}) {
  const full = path.join(process.cwd(), rel);
  if (!fs.existsSync(full)) return fallback;
  return JSON.parse(fs.readFileSync(full, 'utf-8'));
}

const polRaw = readJsonOpt('data/politicians.json', []);
const polList = Array.isArray(polRaw) ? polRaw : (polRaw.personas || polRaw.politicians || []);
const fidx = readJsonOpt('data/fuentes_index.json', { fuentes: {}, recursos: {}, municipios_salta: [] });
const tdoc = readJsonOpt('data/trazabilidad_documental.json', { documentos: {} });
const of = readJsonOpt('data/oficiales.json', { items: [] });
const ofa = readJsonOpt('data/oficiales_archivo.json', { items: [] });
const odd = readJsonOpt('data/orden_del_dia.json', { items: [] });
const ev = readJsonOpt('data/events.json', { events: [] });
const obr = readJsonOpt('data/obras_salta.json', { items: [] });
const cen = readJsonOpt('data/censo_salta.json', { departamentos: [] });
const geoSal = readJsonOpt('data/georef_salta.json', { municipios: [] });
const sck = readJsonOpt('data/salta_contrataciones_ckan.json', {});
const sckexp = readJsonOpt('data/salta_expansion_ckan.json', {});
const estInt = readJsonOpt('data/estadisticas_inteligencia.json', {});
const estHist = readJsonOpt('data/estadisticas_snapshots_hist.json', {});
const indSalta = readJsonOpt('data/indec_salta.json', {});
const serNac = readJsonOpt('data/series_nacionales.json', {});
const bcra = readJsonOpt('data/bcra_oficial.json', {});
const pais = readJsonOpt('data/provincias_ar.json', {});
const macro = readJsonOpt('data/macro_mundo.json', {});
const atlasOs = readJsonOpt('data/atlas_osint.json', {});
const osintCiclo = readJsonOpt('data/osint_ciclo_actualizacion.json', {});
const osintHist = readJsonOpt('data/osint_snapshots_hist.json', {});
const fciclo = readJsonOpt('data/fuentes_estado_ciclo.json', {});
const elec = readJsonOpt('data/elecciones.json', {});
const elres = readJsonOpt('data/elecciones_resultados.json', {});
const jud = readJsonOpt('data/judicial.json', {});
const aut = readJsonOpt('data/autoridades.json', {});
const pod = readJsonOpt('data/poderes.json', {});
const con = readJsonOpt('data/consultoras.json', {});
const conw = readJsonOpt('data/consultoras_news.json', {});
const en = readJsonOpt('data/encuestas.json', {});

const tr = CORE.buildTraceIndex(tdoc, fidx);
const ds = {
  personas: polList,
  fidx,
  fuentesIndex: fidx,
  tdoc,
  trazabilidad: tdoc,
  traceIndex: tr,
  of,
  oficiales: of.items || [],
  ofa,
  oficialesArchivo: ofa.items || [],
  odd,
  sesiones: odd.items || [],
  ev,
  eventos: ev.events || [],
  obr,
  obrasSalta: obr,
  obras: obr.items || [],
  cen,
  censoSalta: cen,
  geoSal,
  georefSalta: geoSal,
  sck,
  saltaCkan: sck,
  sckexp,
  saltaExpansion: sckexp,
  estInt,
  estadisticasInteligencia: estInt,
  estHist,
  estadisticasHist: estHist,
  indecSalta: indSalta,
  serNac,
  seriesNacionales: serNac,
  bcra,
  bcraOficial: bcra,
  pais,
  provinciasAr: pais,
  macro,
  macroMundo: macro,
  atlasOs,
  atlasOsint: atlasOs,
  osintCiclo,
  osintHist,
  fciclo,
  elec,
  elecciones: elec,
  elres,
  eleccionesResultados: elres,
  jud,
  judicial: jud,
  aut,
  autoridades: aut,
  pod,
  poderes: pod,
  con,
  consultoras: con,
  conw,
  consultorasNews: conw,
  en,
  encuestas: en
};

const statIdx = ESTAT.buildStatisticalIndex(ds);
const actorsAtlas = ATLAS.buildGlobalActorsAtlas(ds);
const financingAtlas = ATLAS.buildFinancingAtlas(ds);
const oppRadar = ATLAS.buildOpportunitiesRadar(ds);
const statsAtlas = ATLAS.buildGlobalStatisticsAtlas(ds);
const sectoralIntel = ATLAS.buildSectoralIntelligence(ds, actorsAtlas, financingAtlas, oppRadar, statsAtlas);
const atlasBundle = { actorsAtlas, financingAtlas, oppRadar, statsAtlas, sectoralIntel };
const docCat = CORE.buildDocumentCatalog({
  fuentesIndex: fidx,
  trazabilidad: tdoc,
  oficiales: of.items || [],
  oficialesArchivo: ofa.items || [],
  sesiones: odd.items || []
}, tr);
const procIdx = CORE.buildProcurementIndex(of.items || [], ofa.items || [], fidx);
const deps = { CORE, ESTAT, ATLAS, ds, tr, statIdx, atlasBundle, docCat, procIdx, follows: [], dossiers: [] };

test('1. (Macro-09 §2, §4 & §13) Define los 6 problemas centrales, 5 perfiles profesionales y 7 consultas reales de primer uso', () => {
  assert.equal(WS.SIX_CORE_PROBLEMS.length, 6);
  assert.equal(WS.PROFESSIONAL_ROLES.length, 5);
  assert.deepEqual(
    WS.PROFESSIONAL_ROLES.map(r => r.id),
    ['legislador', 'gobierno', 'consultora', 'empresa', 'investigador']
  );
  assert.equal(WS.FIRST_USE_EXAMPLES.length, 7);
  for (const ex of WS.FIRST_USE_EXAMPLES) {
    assert.ok(ex.pregunta && ex.flujo && ex.ruta, `Ejemplo ${ex.id} debe estar completo`);
  }
});

test('2. (Macro-09 §5 & §14) Ejecuta los 6 flujos profesionales de punta a punta con brechas honestas y neutralidad', () => {
  const wfMuni = WS.executeProfessionalWorkflow('municipio', 'Salta', deps);
  assert.equal(wfMuni.flow_id, 'municipio');
  assert.equal(wfMuni.secciones.length, 5);
  assert.ok(wfMuni.fuentes.length >= 1);
  assert.ok(wfMuni.tiempo_ms < 500);

  const wfInst = WS.executeProfessionalWorkflow('institucion', 'Ministerio de Salud Pública', deps);
  assert.equal(wfInst.flow_id, 'institucion');
  assert.equal(wfInst.secciones.length, 4);
  assert.ok(wfInst.dossier_seed && wfInst.dossier_seed.titulo);

  const wfPer = WS.executeProfessionalWorkflow('persona', '', deps);
  assert.equal(wfPer.flow_id, 'persona');
  assert.match(wfPer.secciones[0].items.join(' '), /homónimos/i);
  assert.ok(wfPer.brechas_y_limitaciones.some(b => /no infiere intenciones|culpabilidad/i.test(b)));

  const wfSec = WS.executeProfessionalWorkflow('sector', 'Industria', deps);
  assert.equal(wfSec.flow_id, 'sector');
  assert.ok(wfSec.indicadores.some(i => i.id === 'gap:salta-establecimientos-totales'));
  assert.ok(wfSec.brechas_y_limitaciones.some(b => /censo industrial|parques/i.test(b)));

  const wfLeg = WS.executeProfessionalWorkflow('legislativo', 'Presupuesto', deps);
  assert.equal(wfLeg.flow_id, 'legislativo');
  assert.equal(wfLeg.secciones.length, 3);

  const wfBrief = WS.executeProfessionalWorkflow('briefing', 'Salta', deps);
  assert.equal(wfBrief.flow_id, 'briefing');
  assert.equal(wfBrief.secciones.length, 4);
});

test('3. (Macro-09 §16) Los 8 casos reales de Nexus se ejecutan y aprueban 8/8 sobre el repositorio real', () => {
  const res = WS.runNexusEightUseCases(deps);
  assert.equal(res.total, 8);
  assert.equal(res.aprobados, 8, 'Los 8 casos Nexus deben aprobar sobre datos reales');
  for (const c of res.casos) {
    assert.equal(c.ok, true, `Caso Nexus #${c.numero} (${c.titulo}) debe aprobar`);
    assert.ok(c.servicio_nexus && c.utilidad_profesional);
    assert.ok(c.limitaciones.length >= 1);
  }
});

test('4. (Macro-09 §9, §10, §11 & §17) Exportación CSV segura, 10 modelos de informes, benchmark comparativo y métricas sin cifras inventadas', () => {
  assert.equal(WS.TEN_PRODUCT_REPORTS.length, 10);
  assert.equal(WS.COMMERCIAL_TIERS.length, 4);
  assert.deepEqual(
    WS.COMMERCIAL_TIERS.map(t => t.id),
    ['NEWAR Ciudadano', 'NEWAR Professional', 'NEWAR Institutional', 'NEWAR Enterprise']
  );
  // Verifica honestidad: sin cobros ni multiusuario real en tiers institucional/enterprise
  assert.match(WS.COMMERCIAL_TIERS[2].fuera_de_alcance_hoy, /No incluye cuentas multiusuario reales/i);
  assert.match(WS.COMMERCIAL_TIERS[3].fuera_de_alcance_hoy, /Sin conectores|suscripciones implementadas/i);

  assert.equal(WS.COMPETITIVE_BENCHMARK.plataformas.length, 6);
  const nombresPlat = WS.COMPETITIVE_BENCHMARK.plataformas.map(p => p.plataforma).join(' | ');
  assert.match(nombresPlat, /Palantir/i);
  assert.match(nombresPlat, /Maltego/i);
  assert.match(nombresPlat, /OpenCorporates/i);
  assert.match(nombresPlat, /Aleph/i);

  // CSV formula injection mitigation
  assert.equal(WS.escCsvCell('=SUM(A1:A2)'), '"\'=SUM(A1:A2)"');
  assert.equal(WS.escCsvCell('+cmd'), '"\'+cmd"');
  assert.equal(WS.escCsvCell('@evil'), '"\'@evil"');

  const wf = WS.executeProfessionalWorkflow('municipio', 'Orán', deps);
  const md = WS.workflowToMarkdown(wf);
  const csv = WS.workflowToCSV(wf);
  assert.match(md, /# Investigación Municipal \/ Territorial/);
  assert.match(csv, /"Flujo","Objeto","Seccion","Elemento","Fuentes"/);

  const estRep = ESTAT.generateStatisticalReport('A', {}, statIdx, ds);
  const repCsv = WS.reportToCSV('estadistico_aj', { estRep });
  assert.match(repCsv, /estadistico_aj:A/);

  const overview = WS.buildWorkspaceOverview({
    roleId: 'legislador',
    dossiers: [CORE.normalizeDossierPro(wf.dossier_seed)],
    follows: [],
    ds,
    tr,
    statIdx,
    CORE,
    opsLog: [{ accion: 'Revisión prueba' }],
    backupMeta: {}
  });
  assert.equal(overview.role.id, 'legislador');
  assert.equal(overview.informes_disponibles.length, 10);
  assert.match(overview.metricas_locales.disposicion_a_pagar, /A validar/i);
});

test('5. (Macro-09 §19) Presupuesto $0 verificado en package.json sin dependencias pagas', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf-8'));
  const allDeps = Object.keys(pkg.dependencies || {}).concat(Object.keys(pkg.devDependencies || {}));
  assert.equal(allDeps.some(d => /stripe|mercadopago|paypal|openai|anthropic/i.test(d)), false);
});
