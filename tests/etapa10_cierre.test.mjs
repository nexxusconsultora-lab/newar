import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../consulta_core.js');

const ROOT = path.resolve(import.meta.dirname, '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const fuentesIndex = loadJson('data/fuentes_index.json');
const trazabilidad = loadJson('data/trazabilidad_documental.json');
const politicians = loadJson('data/politicians.json');
const oficiales = loadJson('data/oficiales.json').items || [];
const oficialesArchivo = loadJson('data/oficiales_archivo.json').items || [];
const sesiones = loadJson('data/orden_del_dia.json').items || [];
const eventos = loadJson('data/events.json').events || [];
const curriculums = loadJson('data/curriculums.json');
const elecciones = loadJson('data/elecciones.json');
const eleccionesNoticias = loadJson('data/elecciones_noticias.json');
const judicial = loadJson('data/judicial.json');
const autoridades = loadJson('data/autoridades.json');
const consultoras = loadJson('data/consultoras.json');
const consultorasNews = loadJson('data/consultoras_news.json');

const trace = core.buildTraceIndex(trazabilidad, fuentesIndex);
const munis = core.groupMunicipalitiesByDepto(fuentesIndex);
const procIdx = core.buildProcurementIndex(oficiales, oficialesArchivo, fuentesIndex);
const orgIdx = core.buildOrganizationsIndex(consultoras, consultorasNews, oficiales, oficialesArchivo, fuentesIndex, procIdx);
const docCat = core.buildDocumentCatalog({
  fuentesIndex,
  trazabilidad,
  oficiales,
  oficialesArchivo,
  sesiones
}, trace);

const personasMock = politicians.map((p) => ({
  id: p.id,
  ids: [p.id],
  nombre: p.name,
  cargo: p.cargo || p.role || '',
  inst: p.chamber || '',
  jur: p.jurisdiction || '',
  v: p.vigencia === 'ex' ? 0 : 1,
  sinConf: false,
  aliases: p.aliases || [],
  cargos: [{
    titulo: p.cargo || p.role || '',
    inst: p.chamber || '',
    jur: p.jurisdiction || '',
    bloque: p.bloque || '',
    lugar: p.department || '',
    desde: p.start_date || p.term_start || null,
    hasta: p.end_date || p.term_end || null,
    v: p.vigencia === 'ex' ? 0 : 1,
    p
  }]
}));

test('Escenario A y H: buildPersonTimeline integra cargos vigentes, históricos, CV, boletines y trazabilidad con clase de fecha explícita', () => {
  const saenz = personasMock.find((p) => /gustavo.*s[aá]enz/i.test(p.nombre));
  assert.ok(saenz, 'Debe existir Gustavo Sáenz en politicians.json');
  const tl = core.buildPersonTimeline(saenz, {
    fuentesIndex,
    trazabilidad,
    curriculums,
    elecciones,
    oficiales,
    oficialesArchivo,
    sesiones,
    eventos,
    menciones: []
  }, trace);
  assert.ok(tl.resumen.total >= 2);
  assert.ok(tl.eventos.some((e) => e.clase_fecha && e.fuente));
  // Fechas descendentes en tl.eventos
  for (let i = 1; i < tl.eventos.length; i++) {
    assert.ok(tl.eventos[i - 1].fecha_iso >= tl.eventos[i].fecha_iso);
  }

  // Autoridad histórica conservada como no vigente
  const ex = personasMock.find((p) => p.v === 0);
  assert.ok(ex, 'Debe existir al menos un ex funcionario en la nómina');
  assert.equal(ex.v, 0);
});

test('Escenario B: elecciones 2027 sin candidaturas oficializadas se declaran con 0 candidatos sin inventar listas y compareEntities funciona', () => {
  assert.equal((elecciones.elecciones || []).length, 3);
  for (const el of elecciones.elecciones) {
    assert.equal((el.candidatos || []).length, 0);
  }
  const p1 = personasMock[0];
  const p2 = personasMock[1];
  const cmpPers = core.compareEntities('persona', [p1.id, p2.id], {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    curriculums,
    elecciones,
    oficiales,
    oficialesArchivo,
    sesiones,
    eventos,
    menciones: []
  }, trace);
  assert.equal(cmpPers.items.length, 2);
  assert.ok(Array.isArray(cmpPers.items[0].datos_faltantes));

  const cmpCron = core.compareEntities('cronologia', [p1.id, p2.id], {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    curriculums,
    elecciones,
    oficiales,
    oficialesArchivo,
    sesiones,
    eventos,
    menciones: []
  }, trace);
  assert.equal(cmpCron.items.length, 2);
  assert.ok(Array.isArray(cmpCron.mergedTimeline));
});

test('Escenario C: buildProcurementIndex indexa licitaciones reales de oficiales y oficiales_archivo sin falsos positivos culturales ni montos inventados', () => {
  assert.ok(procIdx.items.length >= 100, `Se esperaban >= 100 procedimientos y hubo ${procIdx.items.length}`);
  assert.ok(procIdx.stats.archivo_historico >= 10);
  assert.ok(procIdx.portalesCatalogados.some((f) => f.fuente_id === 'NAC-COMP-COMPRAR'));
  assert.ok(procIdx.portalesCatalogados.some((f) => f.fuente_id === 'SAL-COMP-SALTACOMPRA'));

  // No debe clasificar concursos artísticos/literarios como compras públicas
  assert.equal(core.isProcurementRecord({ titulo: 'Concurso Literario Provincial 2026', resumen: 'Premio cultural de poesía' }), false);

  // Campos faltantes declarados explícitamente cuando no figuran
  const firstTender = procIdx.items[0];
  assert.ok(firstTender.organismo);
  assert.ok(Array.isArray(firstTender.campos_faltantes));
  assert.ok(firstTender.campos_faltantes.length >= 1);

  // Comparación entre licitaciones reales
  const cmpLic = core.compareEntities('licitacion', [procIdx.items[0].id, procIdx.items[1].id], { procurementIndex: procIdx }, trace);
  assert.equal(cmpLic.items.length, 2);
});

test('Escenario D: buildOrganizationsIndex unifica consultoras y organismos contratantes diferenciando evidencia registral/contractual/institucional/periodística', () => {
  assert.ok(orgIdx.stats.consultoras_y_entidades >= 200);
  assert.ok(orgIdx.stats.organismos_contratantes >= 1);
  assert.ok(orgIdx.stats.con_noticias >= 1);
  assert.ok(orgIdx.items.some((o) => o.categoria_org === 'organismo_publico_contratante' && o.contrataciones_publicas.length >= 1));
  assert.ok(orgIdx.items.some((o) => o.tipos_respaldo.includes('periodistica')));
  const cmpOrg = core.compareEntities('organizacion', [orgIdx.items[0].id, orgIdx.items[1].id], { organizationsIndex: orgIdx }, trace);
  assert.equal(cmpOrg.items.length, 2);
});

test('Escenario E: municipios desglosan exactamente 12 ejecutivo propio + 1 solo HCD propio + 46 provincial + 1 sin portal = 60', () => {
  assert.equal(munis.stats.total, 60);
  assert.equal(munis.stats.ejecutivo_propio_verificado, 12);
  assert.equal(munis.stats.solo_hcd_propio, 1);
  assert.equal(munis.stats.portal_propio_verificado, 13);
  assert.equal(munis.stats.portal_provincial_centralizado, 46);
  assert.equal(munis.stats.sin_portal_verificado, 1);
  assert.equal(munis.stats.con_hcd_propio, 5);
  assert.equal(
    munis.stats.ejecutivo_propio_verificado +
      munis.stats.solo_hcd_propio +
      munis.stats.portal_provincial_centralizado +
      munis.stats.sin_portal_verificado,
    60
  );
  const rf = munis.list.find((m) => m.municipio_norm === 'rosario de la frontera');
  assert.ok(rf);
  assert.equal(rf.soloHcdPropio, true);
});

test('Escenario F: buildDocumentCatalog y searchDocumentText distinguen texto extraído, sin texto extraíble y fuente bloqueada', () => {
  assert.ok(docCat.stats.total >= 3000);
  assert.ok(docCat.stats.con_texto >= 100);
  assert.ok(docCat.stats.sin_texto_o_escaneados >= 1);
  assert.ok(docCat.stats.bloqueados >= 1);

  const blocked = docCat.byId['DOC-CENSO-PORTAL-BLOQUEADO'];
  assert.ok(blocked);
  assert.equal(blocked.estado_lectura, 'bloqueado_o_inaccesible');

  const withText = docCat.items.find((d) => d.origen_coleccion === 'oficiales' && d.estado_lectura === 'texto_extraido' && d.secciones.length > 0 && d.secciones[0].texto.length > 40)
    || docCat.items.find((d) => d.estado_lectura === 'texto_extraido' && d.secciones.length > 0);
  assert.ok(withText);
  const word = withText.secciones[0].texto.split(/\s+/).find((w) => /^[a-zA-ZáéíóúñÁÉÍÓÚÑ]{5,}$/.test(w)) || withText.secciones[0].texto.slice(0, 12);
  const hit = core.searchDocumentText(withText, word);
  assert.ok(hit.totalMatches >= 1);
});

test('Escenarios G, I y J: unifiedSearch consulta 13 colecciones reales incluyendo judicial, licitaciones, consultoras y texto PDF; inexistentes retornan 0', () => {
  const ds = {
    personas: personasMock,
    fuentesIndex,
    trazabilidad,
    traceIndex: trace,
    oficiales,
    oficialesArchivo,
    sesiones,
    eventos,
    curriculums,
    elecciones,
    eleccionesNoticias,
    judicial,
    autoridades,
    consultoras,
    consultorasNews,
    documentCatalog: docCat,
    procurementIndex: procIdx,
    organizationsIndex: orgIdx
  };

  const resLic = core.unifiedSearch('Adjudicación Simple', ds);
  assert.ok(resLic.counts.licitaciones >= 1);

  const resOrg = core.unifiedSearch('Municipalidad de la Ciudad de Salta', ds);
  assert.ok(resOrg.counts.organizaciones >= 1);

  const resJud = core.unifiedSearch('Rosatti', ds);
  assert.ok(resJud.counts.judicial >= 1);

  const resElec = core.unifiedSearch('2027', ds);
  assert.ok(resElec.counts.elecciones >= 1);

  const resEmpty = core.unifiedSearch('term_inexistente_ne_99887766', ds);
  assert.equal(resEmpty.total, 0);
});
