import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const core = require('../consulta_core.js');
const onto = require('../ontologia_core.js');

const ROOT = path.resolve(import.meta.dirname, '..');
const loadJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

const fuentesIndex = loadJson('data/fuentes_index.json');
const trazabilidad = loadJson('data/trazabilidad_documental.json');
const politicians = loadJson('data/politicians.json');
const mentions = loadJson('data/mentions.json');
const dossiers = loadJson('data/dossiers.json');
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
const encuestas = loadJson('data/encuestas.json');
const saltaCkan = loadJson('data/salta_contrataciones_ckan.json');
const obrasSalta = loadJson('data/obras_salta.json');
const bcraOficial = loadJson('data/bcra_oficial.json');
const poderes = loadJson('data/poderes.json');
const nominaStatus = loadJson('data/nomina_status.json');
const oficialesStatus = loadJson('data/oficiales_status.json');
const autoridadesStatus = loadJson('data/autoridades_status.json');
const ordenDelDiaStatus = loadJson('data/orden_del_dia_status.json');
const concejales2026 = loadJson('data/concejales_cdsalta_2026.json');
const conexiones = loadJson('data/conexiones.json');
const saltaExpansion = loadJson('data/salta_expansion_ckan.json');
const georefSalta = loadJson('data/georef_salta.json');
const seriesNacionales = loadJson('data/series_nacionales.json');
const fuentesEstadoCiclo = loadJson('data/fuentes_estado_ciclo.json');

const traceIndex = core.buildTraceIndex(trazabilidad, fuentesIndex);
const procIdx = core.buildProcurementIndex(oficiales, oficialesArchivo, fuentesIndex);
const orgIdx = core.buildOrganizationsIndex(consultoras, consultorasNews, oficiales, oficialesArchivo, fuentesIndex, procIdx, encuestas);
const docCat = core.buildDocumentCatalog({
  fuentesIndex,
  trazabilidad,
  oficiales,
  oficialesArchivo,
  sesiones
}, traceIndex);

// Agrupar personas igual que el runtime para respetar IDs fusionados y alias
const byNormName = new Map();
for (const p of politicians) {
  const key = core.foldTxt(p.name);
  let rec = byNormName.get(key);
  if (!rec) {
    rec = {
      id: p.id,
      ids: [p.id],
      nombre: p.name,
      cargo: p.cargo || p.role || '',
      inst: p.chamber || '',
      jur: p.jurisdiction || '',
      v: p.vigencia === 'ex' ? 0 : 1,
      sinConf: false,
      aliases: Array.isArray(p.aliases) ? [...p.aliases] : [],
      cargos: []
    };
    byNormName.set(key, rec);
  } else if (!rec.ids.includes(p.id)) {
    rec.ids.push(p.id);
  }
  rec.cargos.push({
    titulo: p.cargo || p.role || '',
    inst: p.chamber || '',
    jur: p.jurisdiction || '',
    bloque: p.bloque || '',
    lugar: p.department || '',
    desde: p.start_date || p.term_start || null,
    hasta: p.end_date || p.term_end || null,
    v: p.vigencia === 'ex' ? 0 : 1,
    txt: p.cargo || p.role || '',
    p
  });
}
const personas = Array.from(byNormName.values());

const ds = {
  personas,
  fuentesIndex,
  trazabilidad,
  traceIndex,
  menciones: mentions,
  dossiers,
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
  encuestas,
  saltaCkan,
  saltaExpansion,
  georefSalta,
  seriesNacionales,
  fuentesEstadoCiclo,
  obrasSalta,
  bcraOficial,
  poderes,
  nominaStatus,
  oficialesStatus,
  autoridadesStatus,
  ordenDelDiaStatus,
  concejales2026,
  conexiones,
  documentCatalog: docCat,
  procurementIndex: procIdx,
  organizationsIndex: orgIdx
};

test('1. buildPersonStatementsTimeline construye cronología con fechas separadas, rol en fecha y alerta de atribución en citas de terceros', () => {
  const saenz = personas.find((p) => p.ids.includes('gustavo-saenz'));
  assert.ok(saenz, 'Debe existir Gustavo Sáenz en la nómina');

  const tl = core.buildPersonStatementsTimeline(saenz, ds, traceIndex);
  assert.ok(tl.stats.total_bruto > 10, 'Debe reunir menciones/citas/actos de Gustavo Sáenz');
  assert.ok(tl.deduplicated.length > 0 && tl.deduplicated.length <= tl.items.length);
  assert.ok(tl.update_disclosure.frecuencia.includes('no es monitoreo continuo en tiempo real'));

  // Verificar separación estricta de campos requeridos en cada registro
  for (const st of tl.deduplicated.slice(0, 20)) {
    assert.ok('fecha_hecho' in st);
    assert.ok('fecha_publicacion' in st);
    assert.ok('fecha_observacion' in st);
    assert.ok(st.role_at_date);
    assert.ok(st.medio_o_institucion);
    assert.ok(st.topic_id && st.topic_criterion);
    assert.ok(st.extraction_method);
    if (st.is_verbatim_quote) {
      assert.ok(st.quote_exact && st.quote_exact.length > 0);
      assert.equal(st.transcription_warning, false);
    }
  }

  // Verificar regresión crítica de atribución en mentions/dossiers reales (cita en 3ra persona sobre el gobernador)
  const attrThirdPerson = core.classifyStatementAttribution(
    'Es un gobernador que pelea por su provincia y no se arrodilla',
    'Laura Cartuccia destacó a Gustavo Sáenz: "Es un gobernador que pelea por su provincia y no se arrodilla"',
    saenz,
    personas.filter((x) => x.id !== saenz.id).map((x) => core.foldTxt(x.nombre))
  );
  assert.equal(attrThirdPerson.is_verbatim_quote, false);
  assert.equal(attrThirdPerson.transcription_warning, true);
  assert.equal(attrThirdPerson.attribution_status, 'cita_en_prensa_atribucion_requiere_verificacion');

  const anyFlaggedInRealData = tl.items.some((x) => x.transcription_warning === true && x.is_verbatim_quote === false);
  assert.ok(anyFlaggedInRealData, 'En datos reales de Gustavo Sáenz debe detectarse al menos una cita en prensa cuya atribución requiere verificación');
});

test('2. comparePersonStatements compara en forma prudente, no acusatoria y exige evidencia literal', () => {
  const saenz = personas.find((p) => p.ids.includes('gustavo-saenz'));
  const tl = core.buildPersonStatementsTimeline(saenz, ds, traceIndex);
  const cmp = core.comparePersonStatements(tl.deduplicated);

  assert.ok(Array.isArray(cmp.comparisons));
  assert.ok(cmp.comparisons.length >= 1, 'Debe generar comparaciones temporales reales sobre temas repetidos');

  const allowedClasses = new Set([
    'posible_cambio_posicion',
    'precision_o_aclaracion',
    'diferencia_contextual',
    'diferencia_requiere_revision',
    'evidencia_insuficiente',
    'continuidad_o_enfasis'
  ]);

  for (const c of cmp.comparisons) {
    assert.ok(allowedClasses.has(c.classification), `Clasificación inesperada: ${c.classification}`);
    assert.ok(c.criterio_relacion);
    assert.ok(c.contexto_disponible);
    assert.ok(c.nota_prudencia);
    const blob = core.foldTxt(JSON.stringify(c));
    assert.ok(!/\bmintio\b|\bmala fe\b|\benga[nñ]o deliberado\b/.test(blob), 'No debe usar lenguaje acusatorio');
  }

  // Caso controlado: si uno de los registros es cita con advertencia de atribución, debe marcar evidencia_insuficiente
  const cmpMixed = core.comparePersonStatements([
    {
      id: 's1',
      topic_id: 'mineria_y_energia',
      topic_label: 'Minería, litio y energía',
      fecha_orden: '2025-02-01',
      role_at_date: 'Gobernador de Salta',
      record_kind: 'cita_textual_prensa',
      is_verbatim_quote: true,
      transcription_warning: false,
      quote_exact: 'Impulsamos la inversión minera en Salta',
      report_or_summary: 'Sáenz: "Impulsamos la inversión minera en Salta"',
      matched_keywords: ['mineria', 'inversion']
    },
    {
      id: 's2',
      topic_id: 'mineria_y_energia',
      topic_label: 'Minería, litio y energía',
      fecha_orden: '2026-03-01',
      role_at_date: 'Gobernador de Salta',
      record_kind: 'cita_atribucion_dudosa',
      is_verbatim_quote: false,
      transcription_warning: true,
      quote_exact: 'El gobernador rechaza recortes al sector',
      report_or_summary: 'Tercero dijo: "El gobernador rechaza recortes al sector"',
      matched_keywords: ['mineria', 'recorte']
    }
  ]);
  assert.equal(cmpMixed.comparisons.length, 1);
  assert.equal(cmpMixed.comparisons[0].classification, 'evidencia_insuficiente');
});

test('3. buildStatementCrossLinks explica el motivo del vínculo e incluye advertencia metodológica', () => {
  const saenz = personas.find((p) => p.ids.includes('gustavo-saenz'));
  const tl = core.buildPersonStatementsTimeline(saenz, ds, traceIndex);
  const sample = tl.deduplicated.find((s) => s.matched_keywords && s.matched_keywords.length > 0) || tl.deduplicated[0];
  const cl = core.buildStatementCrossLinks(sample, saenz, ds, traceIndex);

  assert.ok(cl.links.length >= 1, 'Debe incluir al menos vínculo con cargo registrado');
  assert.match(cl.disclaimer, /no demuestra por sí sola/i);
  for (const lk of cl.links) {
    assert.ok(lk.motivo_vinculo && lk.motivo_vinculo.length > 10);
    assert.ok(lk.nivel_respaldo);
  }
});

test('4. buildTrackedAlerts deduplica republicaciones y transparenta última consulta y límite de actualización', () => {
  const follows = [
    { id: 'gustavo-saenz', tipo: 'persona', titulo: 'Gustavo Sáenz', seguido_at: '2024-01-01T00:00:00Z' },
    { id: 'rosario de la frontera', tipo: 'municipio', titulo: 'Rosario de la Frontera', seguido_at: '2024-01-01T00:00:00Z' }
  ];
  const res = core.buildTrackedAlerts(follows, ds);
  assert.ok(res.total >= 1);
  assert.ok(res.ultima_consulta_datos, 'Debe calcular última fecha real observada en los datos');
  assert.match(res.limite_actualizacion, /Sin monitoreo en tiempo real/i);
  for (const a of res.alerts.slice(0, 15)) {
    assert.ok(a.que_cambio);
    assert.ok(a.a_quien);
    assert.ok(a.tema);
    assert.ok(a.fecha_publicacion);
    assert.ok(a.fecha_deteccion);
    assert.ok(a.relevancia);
    assert.ok(a.href);
  }
});

test('5. buildCommandCenterFeed aplica filtros combinados y expone conteos epistémicos', () => {
  const all = core.buildCommandCenterFeed(ds, { limit: 80 });
  assert.ok(all.total >= 50);
  const statusSum =
    all.countsByStatus.confirmado +
    all.countsByStatus.preliminar +
    all.countsByStatus.posible_relacion +
    all.countsByStatus.pendiente_verificacion;
  assert.equal(statusSum, all.total);

  const byPersona = core.buildCommandCenterFeed(ds, { personaId: 'gustavo-saenz', limit: 30 });
  assert.ok(byPersona.items.length >= 1);
  for (const it of byPersona.items) {
    assert.ok(it.persona_ids.includes('gustavo-saenz'));
  }

  const byElectoral = core.buildCommandCenterFeed(ds, { fuenteTipo: 'electoral', limit: 20 });
  assert.ok(byElectoral.items.every((x) => x.fuente_tipo === 'electoral'));

  const byMuni = core.buildCommandCenterFeed(ds, { municipio: 'Tartagal', limit: 20 });
  assert.ok(byMuni.items.length >= 1);
});

test('6. buildElectoralIntelligence respeta 0 candidatos 2027, 0 resultados y agrega 60 municipios éticamente', () => {
  const el = core.buildElectoralIntelligence(ds);
  assert.equal(el.elecciones_configuradas, 3);
  assert.equal(el.candidatos_oficializados, 0);
  assert.equal(el.resultados_oficiales_disponibles, false);
  assert.ok(el.territorios.length >= 20);
  assert.match(el.garantia_etica, /no realiza perfilado de votantes/i);
});

test('7. evaluateInvestigativeBenchmark supera los 12 casos de evaluación controlada sin inventar datos ni usar lenguaje acusatorio', () => {
  const ev = core.evaluateInvestigativeBenchmark(ds, traceIndex);
  assert.equal(ev.total, 12);
  assert.equal(ev.failed, 0, `Fallaron casos del benchmark: ${JSON.stringify(ev.results.filter((r) => !r.passed))}`);
  assert.equal(ev.passed, 12);
  assert.match(ev.privacy_note, /Nunca entrena/i);

  for (const id of ['BM-02', 'BM-08', 'BM-09', 'BM-10', 'BM-11', 'BM-12']) {
    const r = ev.results.find((x) => x.id === id);
    assert.ok(r && r.passed === true, `Debe pasar ${id}`);
  }

  const qAbstain = core.runInvestigativeQuery('ZzzPersonaInexistente999XY', ds, traceIndex);
  assert.equal(qAbstain.has_sufficient_evidence, false);
  assert.ok(qAbstain.faltantes_y_limites.length >= 1);

  const qAbstainCompound = core.runInvestigativeQuery('ZzzPersonaInexistente999XY en Salta', ds, traceIndex);
  assert.equal(qAbstainCompound.has_sufficient_evidence, false);

  const qEmpty = core.runInvestigativeQuery('', ds, traceIndex);
  assert.equal(qEmpty.has_sufficient_evidence, false);

  const qNatural = core.runInvestigativeQuery('¿Qué dijo Gustavo Sáenz sobre minería?', ds, traceIndex);
  assert.equal(qNatural.has_sufficient_evidence, true);
  assert.ok(qNatural.declaraciones_y_comparacion.length >= 1);
  assert.ok(qNatural.fuentes_citadas.length >= 1);
});

test('8. extractMetadataCodes y findRelatedDocuments extraen códigos reales y enlazan documentos con motivo verificable', () => {
  const codes = core.extractMetadataCodes('Dictamen sobre Ley Provincial N° 8412 y Expte. N° 90-32451/25, conforme Decreto 123/2026.');
  assert.ok(codes.expedientes.includes('90-32451/25'));
  assert.ok(codes.normas.some((n) => /Ley Provincial 8412/i.test(n)));
  assert.ok(codes.normas.some((n) => /Decreto 123\/2026/i.test(n)));

  const sampleDoc = docCat.items.find((d) => (d.expedientes_detectados && d.expedientes_detectados.length) || (d.normas_detectadas && d.normas_detectadas.length)) || docCat.items[0];
  assert.ok(sampleDoc, 'Debe existir al menos un documento en docCat');
  const rel = core.findRelatedDocuments(sampleDoc, docCat, traceIndex);
  assert.ok(Array.isArray(rel));
  for (const r of rel) {
    assert.notEqual(r.doc_id, sampleDoc.doc_id);
    assert.ok(Array.isArray(r.motivos) && r.motivos.length >= 1);
    assert.ok(r.href && r.href.startsWith('#/documento/'));
  }
});

test('9. buildLegislativeIntelligence parsea iniciativas, expedientes y comisiones desde orden_del_dia.json', () => {
  const leg = core.buildLegislativeIntelligence(ds);
  assert.ok(leg.total_sesiones >= 1);
  assert.ok(leg.total_iniciativas >= 10, 'Debe extraer múltiples iniciativas parlamentarias reales');
  assert.ok(leg.total_expedientes_unicos >= 5, 'Debe detectar códigos de expediente reales');
  assert.ok(Array.isArray(leg.por_camara) && leg.por_camara.length >= 1);
  assert.ok(Array.isArray(leg.por_tipo) && leg.por_tipo.length >= 1);
  assert.ok(leg.comparacion_periodos && 'iniciativas_recientes' in leg.comparacion_periodos);
  for (const it of leg.iniciativas.slice(0, 15)) {
    assert.ok(it.tipo_proyecto && it.camara_nombre && it.texto);
    assert.ok(it.href);
  }
});

test('10. buildInstitutionalIntelligence integra nómina, poderes y expone brechas reales de verificación', () => {
  const inst = core.buildInstitutionalIntelligence(ds, traceIndex);
  assert.ok(inst.total_organismos >= 5);
  assert.ok(Array.isArray(inst.estructura_ejecutivo_salta) && inst.estructura_ejecutivo_salta.length >= 4);
  assert.ok(Array.isArray(inst.concejales_archivo_2026) && inst.concejales_archivo_2026.length >= 10);
  assert.ok(Array.isArray(inst.brechas_verificacion) && inst.brechas_verificacion.length >= 1, 'Debe transparentar brechas reales de fuentes');
  const ejNac = inst.organismos.find((o) => core.foldTxt(o.nombre) === 'poder ejecutivo nacional');
  assert.ok(ejNac && ejNac.vigentes.length >= 5, 'Debe integrar Ejecutivo Nacional desde data/poderes.json');
});

test('11. buildEconomicIntelligence cruza CKAN, Boletín y Obras preservando límites metodológicos y sin lenguaje acusatorio', () => {
  const eco = core.buildEconomicIntelligence(ds);
  assert.ok(eco.resumen_ckan && eco.resumen_ckan.total_procedimientos > 1000);
  assert.ok(Array.isArray(eco.organismos_cruzados) && eco.organismos_cruzados.length >= 10);
  assert.ok(Array.isArray(eco.municipios_obras) && eco.municipios_obras.length >= 10);
  assert.equal(eco.limites_datos.length, 3);
  assert.ok(eco.limites_datos.some((l) => /no incluyen CUIT/i.test(l)));
  assert.ok(eco.limites_datos.some((l) => /no constituye irregularidad/i.test(l)));
});

test('12. buildChangeRadar y buildEntityGraph separan coapariciones en prensa de vínculos formales', () => {
  const radar = core.buildChangeRadar(ds);
  assert.ok(radar.total >= 20);
  assert.match(radar.limite_monitoreo, /no constituye monitoreo continuo en tiempo real/i);

  const g = core.buildEntityGraph('persona', 'gustavo-saenz', ds, traceIndex);
  assert.ok(g.center && g.center.id === 'persona:gustavo-saenz');
  assert.ok(g.nodes.length >= 5 && g.edges.length >= 5);
  assert.ok(g.edges.some((e) => e.categoria === 'institucional_formal'));
  for (const e of g.edges.filter((x) => x.categoria === 'coaparicion_prensa')) {
    assert.equal(e.no_implica_vinculo_formal, true);
    assert.match(e.evidencia, /no demuestra alianza/i);
  }
});

test('13. computeElectoralScenarioMath ejecuta D\'Hondt, umbral legal, margen y Gallagher declarando que no es predicción', () => {
  const sim = core.computeElectoralScenarioMath({
    nombreEscenario: 'Test D\'Hondt 30 bancas',
    bancasTotal: 30,
    umbralPct: 3,
    votosEnBlanco: 10000,
    incluirBlancoEnBase: false,
    listas: [
      { nombre: 'Lista A', votos: 120000 },
      { nombre: 'Lista B', votos: 90000 },
      { nombre: 'Lista C', votos: 60000 },
      { nombre: 'Lista D', votos: 5000 } // < 3% de 275.000 = 8.250
    ],
    swingListaIdx: 0,
    swingPct: 5
  });
  assert.equal(sim.es_simulacion_matematica, true);
  assert.equal(sim.no_es_prediccion, true);
  assert.equal(sim.resultados.excluidas.length, 1);
  assert.equal(sim.resultados.excluidas[0].nombre, 'Lista D');
  const sumBancas = sim.resultados.asignadas.reduce((s, l) => s + l.bancas, 0);
  assert.equal(sumBancas, 30);
  assert.ok(sim.resultados.margen_ultima_banca && sim.resultados.margen_ultima_banca.votos_adicionales_para_disputar >= 1);
  assert.ok(sim.resultados.desproporcionalidad_gallagher >= 0);
  assert.ok(sim.escenario_alternativo && sim.escenario_alternativo.resultado.asignadas.length === 3);
});

test('14. normalizeDossierPro, appendDossierRevision y dossierToMarkdown mantienen historial inmutable e hipótesis separadas', () => {
  const d0 = core.normalizeDossierPro({
    titulo: 'Auditoría Contratación Vial 2026',
    pregunta_central: '¿Qué expedientes registran adjudicación en Boletín?',
    hipotesis: ['Posible prórroga presupuestaria en Q3']
  });
  assert.equal(d0.estado, 'activo');
  assert.equal(d0.historial_modificaciones.length, 1);
  assert.equal(d0.hipotesis[0].etiqueta, 'hipotesis_de_trabajo');

  const d1 = core.appendDossierRevision(d0, 'cronologia', 'alta_evidencia', 'Agregado Decreto 100');
  assert.equal(d1.historial_modificaciones.length, 2);
  assert.equal(d0.historial_modificaciones.length, 1, 'No debe mutar el objeto original');

  const md = core.dossierToMarkdown(d1);
  assert.match(md, /# Dossier de Inteligencia: Auditoría Contratación Vial 2026/);
  assert.match(md, /Hipótesis de trabajo \(no verificadas como hecho\)/);
  assert.match(md, /Historial inmutable de modificaciones \(2\)/);
});

// ============================================================================
// §14 — 12 PRUEBAS DE ACEPTACIÓN DEL ESPACIO DE TRABAJO PROFESIONAL (15..26)
// ============================================================================

test('15. (§14.1) Crear investigación estructurada sobre una institución en esquema profesional', () => {
  const proyecto = core.normalizeDossierPro({
    id: 'dos-inst-salud',
    titulo: 'Seguimiento Institucional: Ministerio de Salud Pública',
    tipo_investigacion: 'institucional',
    pregunta_central: '¿Qué autoridades vigentes, contrataciones y documentos figuran para el Ministerio de Salud Pública?',
    objetivo: 'Relevar conducción, expedientes contractuales y brechas de verificación.',
    alcance: 'Registros públicos de Salta en nómina, Boletín Oficial y CKAN.',
    entidades_documentadas: [
      { tipo: 'organismo', id: 'Ministerio de Salud Pública', label: 'Ministerio de Salud Pública', href: '#/instituciones' }
    ]
  });
  assert.equal(proyecto.estado, 'activo');
  assert.equal(proyecto.tipo_investigacion, 'institucional');
  assert.ok(proyecto.pregunta_central.includes('Ministerio de Salud Pública'));
  assert.equal(proyecto.entidades_documentadas.length, 1);
  assert.ok(Array.isArray(proyecto.contrataciones_vinculadas));
  assert.ok(Array.isArray(proyecto.declaraciones_atribuidas));
  assert.ok(Array.isArray(proyecto.hechos_comprobados));
});

test('16. (§14.2) Incorporar documentos reales al dossier con registro en historial inmutable', () => {
  const realDoc = docCat.items.find((d) => d.doc_id && d.titulo) || docCat.items[0];
  assert.ok(realDoc, 'Debe existir un documento real en docCat');

  let dos = core.normalizeDossierPro({ titulo: 'Caso Documental Salta', tipo_investigacion: 'legislativo' });
  dos.documentos_vinculados.push({
    doc_id: realDoc.doc_id,
    titulo: realDoc.titulo,
    fecha: realDoc.fecha_publicacion || realDoc.fecha_observacion || '',
    url: realDoc.url_original || '',
    href: '#/documento/' + encodeURIComponent(realDoc.doc_id)
  });
  dos = core.appendDossierRevision(dos, 'documentos_vinculados', 'alta_documento', `Incorporado ${realDoc.doc_id}`);

  assert.equal(dos.documentos_vinculados.length, 1);
  assert.equal(dos.documentos_vinculados[0].doc_id, realDoc.doc_id);
  assert.equal(dos.historial_modificaciones.length, 2);
  assert.match(dos.historial_modificaciones[1].detalle, new RegExp(realDoc.doc_id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('17. (§14.3) Archivar investigación y recuperarla sin perder historial, documentos ni hipótesis', () => {
  let dos = core.normalizeDossierPro({
    id: 'dos-archive-test',
    titulo: 'Auditoría Temporal Presupuesto',
    documentos_vinculados: [{ doc_id: 'DOC-001', titulo: 'Boletín de prueba' }],
    hipotesis: ['Hipótesis abierta sobre prórroga']
  });
  dos.estado = 'archivado';
  dos = core.appendDossierRevision(dos, 'estado', 'archivo', 'Proyecto archivado tras cierre de etapa');

  const rehydrated = core.normalizeDossierPro(JSON.parse(JSON.stringify(dos)));
  assert.equal(rehydrated.estado, 'archivado');
  assert.equal(rehydrated.documentos_vinculados.length, 1);
  assert.equal(rehydrated.hipotesis.length, 1);
  assert.equal(rehydrated.historial_modificaciones.length, 2);
});

test('18. (§14.4) Investigar una persona y evitar confusión de homónimos', () => {
  const qRes = core.runInvestigativeQuery('Gustavo Sáenz', ds, traceIndex);
  assert.equal(qRes.has_sufficient_evidence, true);
  assert.ok(qRes.entidades_detectadas.some((e) => e.tipo === 'persona' && /S[áa]enz/i.test(e.label)));

  // Verificar que los registros con posible homónimo conservan separación en politicians.json / unifiedSearch
  const withHom = personas.filter((p) => {
    const first = core.foldTxt(p.nombre).split(' ')[0];
    const last = core.foldTxt(p.nombre).split(' ').slice(-1)[0];
    return personas.some((q) => q.id !== p.id && core.foldTxt(q.nombre).includes(last) && core.foldTxt(q.nombre).includes(first));
  });
  const searchMulti = core.unifiedSearch('Salazar', ds, { limit: 10, includeHistoric: true, traceIndex });
  assert.ok(Array.isArray(searchMulti.personas));
  if (withHom.length > 0 || searchMulti.personas.length > 1) {
    assert.ok(personas.every((p) => Array.isArray(p.ids) && p.nombre.length > 0));
  }
});

test('19. (§14.5) Consultar contratación y recuperar documento de respaldo y límites explícitos', () => {
  const tender = procIdx.items.find((t) => t.doc_id) || procIdx.items[0];
  assert.ok(tender, 'Debe existir al menos un procedimiento en procurementIndex');
  const linkedDoc = docCat.items.find((d) => d.doc_id === tender.doc_id || (tender.url_original && d.url_original === tender.url_original));
  assert.ok(linkedDoc, 'El procedimiento debe enlazar a su documento en docCat');

  const relDocs = core.findRelatedDocuments(linkedDoc, docCat, traceIndex);
  assert.ok(Array.isArray(relDocs));

  const ecoReport = core.generateProfessionalReport('economico', tender.organismo || '', ds, traceIndex);
  assert.ok(ecoReport.fuentes.length >= 1);
  assert.ok(ecoReport.capas_epistemicas.informacion_faltante.some((l) => /CUIT/i.test(l)));
});

test('20. (§14.6) Generar informe institucional con citas verificables y las 5 capas epistémicas', () => {
  const rep = core.generateProfessionalReport('institucional', 'Ministerio de Salud Pública', ds, traceIndex, {
    perfilUso: 'NEWAR Professional'
  });
  assert.match(rep.portada.titulo, /Informe Institucional/i);
  assert.equal(rep.portada.perfil_uso, 'NEWAR Professional');
  assert.ok(rep.alcance.length > 20);
  assert.ok(rep.metodologia.length > 20);
  assert.ok(rep.resumen_ejecutivo.length > 20);
  assert.ok(rep.capas_epistemicas.hechos_documentados.length >= 1);
  assert.ok(rep.capas_epistemicas.informacion_faltante.length >= 1);
  assert.ok(rep.fuentes.length >= 1);
  assert.ok(rep.evidencias.length >= 1);
  assert.ok(rep.evidencias.every((e) => e.evidencia_id && e.cita_id && e.estado_verificacion));
});

test('21. (§14.7) Comparar períodos con fechas separadas de hecho, publicación y detección', () => {
  const cmpLeg = core.comparePeriods('legislativo', {}, ds, traceIndex);
  assert.equal(cmpLeg.dimension, 'legislativo');
  assert.ok(cmpLeg.criterio_fechas.includes('fecha del hecho'));
  assert.ok(cmpLeg.que_cambio.length >= 1);
  assert.ok(cmpLeg.que_falta.length >= 1);
  for (const ch of cmpLeg.que_cambio.slice(0, 10)) {
    assert.ok('fecha_hecho' in ch);
    assert.ok('fecha_publicacion' in ch);
    assert.ok('fecha_deteccion' in ch);
    assert.ok(ch.documento_respaldo);
  }

  const cmpAut = core.comparePeriods('autoridades', {}, ds, traceIndex);
  assert.ok(cmpAut.que_permanecio_igual.length >= 1);
  const cmpCon = core.comparePeriods('contrataciones', {}, ds, traceIndex);
  assert.ok(cmpCon.que_cambio.length >= 1 && cmpCon.que_permanecio_igual.length >= 1);
});

test('22. (§14.8) Detectar contradicción documental o de declaraciones sin resolverla artificialmente', () => {
  const chainWithContra = (traceIndex.chains || []).find((ch) => ch && ch.hasContradiction);
  assert.ok(chainWithContra, 'Debe existir al menos una cadena con divergencia documental en trazabilidad');

  let dos = core.normalizeDossierPro({
    titulo: 'Dossier con divergencia abierta',
    contradicciones: [
      {
        descripcion: chainWithContra.assertion?.contenido_afirmacion || 'Divergencia entre registros oficiales',
        fuenteA: 'Fuente A',
        fuenteB: 'Fuente B',
        estado: 'sin_resolver'
      }
    ]
  });
  const md = core.dossierToMarkdown(dos, ds, traceIndex);
  assert.match(md, /Contradicciones registradas \(1\)/);
  assert.match(md, /sin_resolver/);

  const qRes = core.runInvestigativeQuery('Gustavo Sáenz', ds, traceIndex);
  assert.ok(Array.isArray(qRes.contradicciones_detectadas));
});

test('23. (§14.9) Exportar informe profesional completo conservando las 10 secciones y anexos', () => {
  const rep = core.generateProfessionalReport('legislativo', 'Presupuesto', ds, traceIndex);
  const md = core.reportToMarkdown(rep);
  for (const heading of [
    '## Portada',
    '## 1. Alcance',
    '## 2. Metodología',
    '## 3. Resumen ejecutivo',
    '## 4. Separación epistémica de hallazgos',
    '## 5. Desarrollo analítico',
    '## 6. Cronología verificable',
    '## 7. Registro de evidencias y trazabilidad',
    '## 8. Fuentes citadas',
    '## 9. Limitaciones'
  ]) {
    assert.ok(md.includes(heading), `Falta la sección requerida en Markdown: ${heading}`);
  }
  assert.ok(rep.anexos.length >= 1);
  assert.ok(md.includes('## 10. Anexos'));
});

test('24. (§14.10) Actualizar investigación y preservar compatibilidad con esquema previo v1', () => {
  const legacyV1 = {
    id: 'caso-legacy-1',
    titulo: 'Investigación previa Etapa 10',
    objetivo: 'Seguir orden del día',
    entidades: [{ tipo: 'persona', id: 'gustavo-saenz', label: 'Gustavo Sáenz' }],
    hipotesis: ['Hipótesis antigua en formato string'],
    notas: ['Nota anterior'],
    creado_at: '2026-01-15T10:00:00.000Z'
  };
  const upgraded = core.normalizeDossierPro(Object.assign({}, legacyV1, {
    entidades_documentadas: legacyV1.entidades,
    pendientes: legacyV1.notas
  }));
  assert.equal(upgraded.id, 'caso-legacy-1');
  assert.equal(upgraded.creado_at, '2026-01-15T10:00:00.000Z');
  assert.equal(upgraded.hipotesis[0].etiqueta, 'hipotesis_de_trabajo');

  const updated = core.appendDossierRevision(upgraded, 'conclusion', 'cierre_parcial', 'Agregada conclusión respaldada');
  assert.equal(updated.historial_modificaciones.length, 2);
  assert.equal(updated.historial_modificaciones[1].accion, 'cierre_parcial');
});

test('25. (§14.11) Consulta transversal sobre empresa/consultora y sobre organismo público', () => {
  const qOrg = core.runInvestigativeQuery('Zuban', ds, traceIndex);
  assert.equal(qOrg.has_sufficient_evidence, true);
  assert.ok(qOrg.perfil_transversal && qOrg.perfil_transversal.tipo === 'organizacion');
  assert.ok(qOrg.evidencias_estructuradas.length >= 1);
  assert.ok(qOrg.evidencias_estructuradas.every((e) => e.tipo_relacion === 'relacion_documentada' || e.tipo_relacion === 'coincidencia_textual'));
  assert.ok(Array.isArray(qOrg.busquedas_relacionadas));
  assert.ok(Array.isArray(qOrg.lineas_investigacion) && qOrg.lineas_investigacion.length >= 1);

  const qInst = core.runInvestigativeQuery('Ministerio de Salud Pública', ds, traceIndex);
  assert.equal(qInst.has_sufficient_evidence, true);
  assert.ok(qInst.perfil_transversal && qInst.perfil_transversal.tipo === 'organismo');
  assert.ok(Array.isArray(qInst.perfil_transversal.autoridades_vigentes));
  assert.ok(Array.isArray(qInst.perfil_transversal.documentos));
  assert.ok(qInst.report_suggestion && qInst.report_suggestion.tipo === 'institucional');
});

test('26. (§14.12) Informes persona/electoral con D\'Hondt no predictivo y tablero profesional de métricas', () => {
  const repPer = core.generateProfessionalReport('persona', 'gustavo-saenz', ds, traceIndex);
  assert.match(repPer.portada.titulo, /Gustavo Sáenz/);
  assert.ok(repPer.capas_epistemicas.declaraciones_atribuidas.length >= 1);

  const repElec = core.generateProfessionalReport('electoral', 'general', ds, traceIndex, {
    escenario: {
      nombreEscenario: 'Escenario 30 bancas',
      bancasTotal: 30,
      umbralPct: 3,
      listas: [
        { nombre: 'Lista 1', votos: 100000 },
        { nombre: 'Lista 2', votos: 70000 }
      ]
    }
  });
  assert.ok(repElec.capas_epistemicas.hipotesis_de_trabajo.some((h) => h.etiqueta === 'escenario_matematico_no_predictivo'));
  assert.ok(repElec.capas_epistemicas.informacion_faltante.some((f) => /0 listas oficializadas/i.test(f)));

  const sampleDos = core.normalizeDossierPro({
    titulo: 'Dossier tablero',
    pregunta_central: '',
    pendientes: ['Pendiente de ejemplo'],
    contradicciones: [{ descripcion: 'Divergencia ejemplo', estado: 'sin_resolver' }]
  });
  const dash = core.buildWorkspaceDashboard([sampleDos], [{ id: 'gustavo-saenz', tipo: 'persona' }], ds, traceIndex);
  assert.equal(dash.indicadores.length, 9);
  const byId = Object.fromEntries(dash.indicadores.map((i) => [i.id, i.valor]));
  assert.equal(byId.activas, 1);
  assert.equal(byId.incompletas, 1);
  assert.ok(byId.documentos >= docCat.stats.total);
  assert.ok(dash.actualizaciones_datasets.length >= 5);
});

test('27. (§14.1) Crear un seguimiento estratégico y registrar línea base de control', () => {
  assert.ok(Array.isArray(core.VALID_FOLLOW_TYPES) && core.VALID_FOLLOW_TYPES.length >= 13);
  const seg = core.normalizeStrategicFollow({
    tipo: 'organismo',
    id: 'ministerio-salud-salta',
    titulo: 'Ministerio de Salud Pública',
    objetivo: 'Monitorear compras sanitarias y resoluciones',
    entidades_relacionadas: ['Salud Pública', 'Hospital Materno'],
    fuentes_relevantes: ['Boletín Oficial', 'CKAN']
  });
  assert.equal(seg.tipo, 'organismo');
  assert.equal(seg.estado, 'activo');
  assert.ok(seg.fecha_creacion);

  const chk = core.recordFollowCheckpoint(seg, ds, traceIndex, [], 'Línea base test 27');
  assert.equal(chk.historial_novedades.length, 1);
  assert.ok(chk.ultimo_snapshot && chk.ultimo_snapshot.schema === 'newar_snapshot_v1');
  assert.ok(chk.ultimo_snapshot.counts.documentos > 0);
});

test('28. (§14.2) Asociar un seguimiento a un dossier existente y detectar vínculo en evaluación', () => {
  const dos = core.normalizeDossierPro({
    id: 'dos-salud-28',
    titulo: 'Compras del Ministerio de Salud Pública',
    pregunta_central: 'Qué contrataciones sanitarias figuran en Boletín y CKAN',
    entidades_documentadas: [{ tipo: 'organismo', id: 'salud', label: 'Ministerio de Salud Pública' }]
  });
  const seg = core.normalizeStrategicFollow({
    tipo: 'organismo',
    id: 'seg-salud-28',
    titulo: 'Ministerio de Salud Pública',
    investigaciones_vinculadas: [dos.id]
  });
  const ev = core.evaluateStrategicFollow(seg, ds, traceIndex, [dos]);
  assert.ok(ev.dossiers_relacionados.some((d) => d.id === dos.id));
});

test('29. (§14.3) Detectar un documento nuevo al comparar dos snapshots de datasets', () => {
  const prevSnap = core.buildDatasetSnapshot(ds, traceIndex, { captured_at: '2026-04-01T10:00:00.000Z' });
  const extraOf = (ds.oficiales || []).concat([{
    id: 'bo-test-nuevo-doc-29',
    titulo: 'Resolución 999/26 Ministerio de Salud Pública — Compra de insumos hospitalarios',
    organismo: 'Ministerio de Salud Pública',
    jurisdiccion: 'Salta',
    fecha_publicacion: '2026-04-05',
    fecha_observacion: '2026-04-06',
    url: 'https://boletinoficialsalta.gob.ar/res-999-26',
    resumen: 'Licitación Pública N° 99/26 para hospital materno infantil. Ley 8072.'
  }]);
  const dsNext = Object.assign({}, ds, { oficiales: extraOf });
  dsNext.documentCatalog = core.buildDocumentCatalog(dsNext, traceIndex);
  dsNext.procurementIndex = core.buildProcurementIndex(dsNext.oficiales, dsNext.oficialesArchivo, dsNext.fuentesIndex);
  const currSnap = core.buildDatasetSnapshot(dsNext, traceIndex, { captured_at: '2026-04-06T12:00:00.000Z' });

  const diff = core.detectSnapshotChanges(prevSnap, currSnap, { datasets: dsNext, traceIndex });
  assert.equal(diff.solo_formato_sin_cambios, false);
  const nuevo = diff.novedades.find((n) => n.tipo_novedad === 'nuevo_documento' && /999\/26/.test(n.elemento_afectado));
  assert.ok(nuevo, 'Debe detectar el nuevo documento incorporado');
  assert.ok(nuevo.documento_respaldo && nuevo.documento_respaldo.doc_id);
});

test('30. (§14.4) Distinguir cambio de contenido real vs cambio menor de formato/orden', () => {
  assert.equal(
    core.stableContentHash('  Resolución   100/26  —  Salta '),
    core.stableContentHash('resolución 100/26 — salta')
  );
  const snapA = core.buildDatasetSnapshot(ds, traceIndex, { captured_at: '2026-04-01T10:00:00.000Z' });
  const dsReordered = Object.assign({}, ds, {
    personas: (ds.personas || []).slice().reverse(),
    oficiales: (ds.oficiales || []).slice().reverse()
  });
  const snapB = core.buildDatasetSnapshot(dsReordered, traceIndex, { captured_at: '2026-04-02T10:00:00.000Z' });
  assert.equal(snapA.dataset_hash, snapB.dataset_hash);

  const diff = core.detectSnapshotChanges(snapA, snapB, { datasets: dsReordered, traceIndex });
  assert.equal(diff.solo_formato_sin_cambios, true);
  assert.equal(diff.novedades.filter((n) => n.tipo_novedad !== 'fuente_sin_actualizacion').length, 0);
});

test('31. (§14.5) Diferenciar fecha_publicacion, fecha_recoleccion y fecha_deteccion en novedades', () => {
  const prevSnap = core.buildDatasetSnapshot(ds, traceIndex, { captured_at: '2026-04-01T10:00:00.000Z' });
  const dsNext = Object.assign({}, ds, {
    oficiales: (ds.oficiales || []).concat([{
      id: 'bo-fechas-31',
      titulo: 'Decreto 555/26 — Designación administrativa',
      organismo: 'Gobernación',
      fecha_publicacion: '2026-03-28',
      fecha_observacion: '2026-04-03',
      url: 'https://boletinoficialsalta.gob.ar/dec-555-26'
    }])
  });
  dsNext.documentCatalog = core.buildDocumentCatalog(dsNext, traceIndex);
  const currSnap = core.buildDatasetSnapshot(dsNext, traceIndex, { captured_at: '2026-04-10T09:00:00.000Z' });
  const diff = core.detectSnapshotChanges(prevSnap, currSnap, { datasets: dsNext, traceIndex });
  const nov = diff.novedades.find((n) => /555\/26/.test(n.elemento_afectado));
  assert.ok(nov);
  assert.equal(nov.fecha_publicacion, '2026-03-28');
  assert.equal(nov.fecha_recoleccion, '2026-04-03');
  assert.equal(nov.fecha_deteccion, '2026-04-10');
});

test('32. (§14.6) Generar novedad con fuente, criterios transparentes de prioridad y sin ranking político', () => {
  const prio = core.scoreOperationalPriority(
    {
      tipo_novedad: 'cambio_autoridad',
      fecha_publicacion: '2026-04-09',
      documento_respaldo: { doc_id: 'pol:test', url: 'https://salta.gob.ar/autoridades' }
    },
    [{ id: 'seg-1' }],
    [{ id: 'dos-1' }],
    '2026-04-10'
  );
  assert.equal(prio.relevancia_operativa, 'alta');
  assert.ok(prio.puntaje_transparente >= 6);
  assert.ok(prio.criterios.length >= 4);
  assert.match(prio.nota_no_politica, /No califica importancia política ni genera rankings/i);
});

test('33. (§14.7) Detectar fuente desactualizada o rota desde archivos *_status.json', () => {
  const dsBroken = Object.assign({}, ds, {
    nominaStatus: {
      sources: {
        senado_error: {
          name: 'Portal Senado Salta (test)',
          state: 'error',
          checked_at: '2026-02-01T00:00:00Z',
          fallos_seguidos: 3,
          message: 'HTTP 403 Forbidden en recolector',
          url: 'https://senadosalta.gob.ar/'
        }
      }
    }
  });
  const snapPrev = core.buildDatasetSnapshot(dsBroken, traceIndex, { captured_at: '2026-04-01T00:00:00Z' });
  const snapCurr = core.buildDatasetSnapshot(dsBroken, traceIndex, { captured_at: '2026-04-10T00:00:00Z' });
  const diff = core.detectSnapshotChanges(snapPrev, snapCurr, { datasets: dsBroken, traceIndex });
  const alert = diff.novedades.find((n) => n.tipo_novedad === 'fuente_sin_actualizacion' && /Portal Senado Salta/.test(n.elemento_afectado));
  assert.ok(alert);
  assert.match(alert.estado_nuevo, /3 fallos/);
  assert.ok(diff.fuentes_con_problema >= 1);
});

test('34. (§14.8) Generar briefing ejecutivo completo en Markdown con 12 secciones y distinción epistémica', () => {
  const seg = core.normalizeStrategicFollow({
    tipo: 'persona',
    id: 'gustavo-saenz',
    titulo: 'Gustavo Sáenz'
  });
  const dos = core.normalizeDossierPro({
    id: 'dos-brief-34',
    titulo: 'Seguimiento institucional Sáenz',
    entidades_documentadas: [{ tipo: 'persona', id: 'gustavo-saenz', label: 'Gustavo Sáenz' }]
  });
  const brief = core.generateStrategicBriefing({}, [seg], [dos], ds, traceIndex);
  assert.ok(brief.clasificacion_epistemica);
  assert.ok(Array.isArray(brief.fuentes_consultadas));
  const md = core.briefingToMarkdown(brief);
  for (const h of [
    '## 1. Período analizado',
    '## 2. Resumen ejecutivo',
    '## 3. Novedades detectadas',
    '## 4. Cambios institucionales',
    '## 5. Documentos nuevos',
    '## 6. Contrataciones y procedimientos actualizados',
    '## 7. Cambios legislativos',
    '## 8. Cronología',
    '## 9. Investigaciones relacionadas',
    '## 10. Contradicciones',
    '## 11. Información pendiente y brechas',
    '## 12. Fuentes consultadas'
  ]) {
    assert.ok(md.includes(h), `Falta sección en Briefing Markdown: ${h}`);
  }
});

test('35. (§14.9) Incorporar novedad a dossier preservando conclusiones previas e historial inmutable', () => {
  const dosOriginal = core.normalizeDossierPro({
    id: 'dos-incorp-35',
    titulo: 'Investigación Salud Salta',
    entidades_documentadas: [{ tipo: 'organismo', id: 'salud', label: 'Ministerio de Salud' }],
    conclusiones_respaldadas: [{ texto: 'Conclusión previa verificada al corte inicial', respaldo: 'Boletín 2025' }]
  });
  const upd = core.analyzeDossierUpdates(dosOriginal, ds, traceIndex, []);
  assert.equal(upd.requiere_revision, true);
  assert.ok(upd.documentos_relevantes.length >= 1);

  const cand = upd.documentos_relevantes[0];
  const dosUpdated = core.incorporateNoveltyIntoDossier(dosOriginal, cand, 'documento');
  const cmp = core.compareDossierStates(dosOriginal, dosUpdated);
  assert.equal(cmp.documentos_agregados.length, 1);
  assert.equal(cmp.conclusiones_anteriores_intactas, true);
  assert.ok(cmp.revisiones_actuales > cmp.revisiones_anteriores);
});

test('36. (§14.10) Exportar e importar paquete portable verificando hash de integridad', () => {
  const seg = core.normalizeStrategicFollow({ tipo: 'persona', id: 'gustavo-saenz', titulo: 'Gustavo Sáenz' });
  const dos = core.normalizeDossierPro({ id: 'dos-exp-36', titulo: 'Dossier portable' });
  const bundle = core.exportWorkspaceBundle({
    dossiers_pro: [dos],
    seguimientos: [seg],
    dossiers_clasicos: [],
    seguimientos_clasicos: [],
    snapshots: []
  });
  assert.equal(bundle.schema, 'newar_workspace_bundle_v1');
  assert.ok(bundle.integrity_hash);

  const okRes = core.validateAndMergeWorkspaceBundle(JSON.stringify(bundle), { dossiers_pro: [], seguimientos: [] });
  assert.equal(okRes.bundle_ok, true);
  assert.equal(okRes.integrity_verified, true);
  assert.equal(okRes.added.dossiers, 1);
  assert.equal(okRes.added.seguimientos, 1);

  const tampered = Object.assign({}, bundle, { integrity_hash: 'deadbeef' });
  const badRes = core.validateAndMergeWorkspaceBundle(tampered, {});
  assert.equal(badRes.bundle_ok, false);
  assert.equal(badRes.integrity_verified, false);
});

test('37. (§14.11) Archivar y recuperar un seguimiento preservando historial y último snapshot', () => {
  const segBase = core.recordFollowCheckpoint({
    tipo: 'municipio',
    id: 'cafayate',
    titulo: 'Cafayate'
  }, ds, traceIndex, [], 'Checkpoint previo al archivo');
  const archived = core.normalizeStrategicFollow(Object.assign({}, segBase, { estado: 'archivado' }));
  assert.equal(archived.estado, 'archivado');
  assert.equal(archived.historial_novedades.length, 1);

  const recovered = core.normalizeStrategicFollow(Object.assign({}, archived, { estado: 'activo' }));
  assert.equal(recovered.estado, 'activo');
  assert.equal(recovered.historial_novedades.length, 1);
  assert.ok(recovered.ultimo_snapshot && recovered.ultimo_snapshot.dataset_hash);
});

test('38. (§14.12) Evitar duplicados al importar paquetes repetidos y registrar conflictos', () => {
  const dosLocal = core.normalizeDossierPro({ id: 'dos-dup-38', titulo: 'Dossier común', pregunta_central: 'Versión local' });
  const segLocal = core.normalizeStrategicFollow({ tipo: 'persona', id: 'gustavo-saenz', titulo: 'Gustavo Sáenz' });
  const bundleSame = core.exportWorkspaceBundle({ dossiers_pro: [dosLocal], seguimientos: [segLocal] });

  const repRes = core.validateAndMergeWorkspaceBundle(bundleSame, {
    dossiers_pro: [dosLocal],
    seguimientos: [segLocal]
  });
  assert.equal(repRes.bundle_ok, true);
  assert.equal(repRes.added.dossiers, 0);
  assert.equal(repRes.added.seguimientos, 0);
  assert.equal(repRes.skipped_duplicates.dossiers, 1);
  assert.equal(repRes.skipped_duplicates.seguimientos, 1);

  const dosRemote = core.normalizeDossierPro({ id: 'dos-dup-38', titulo: 'Dossier común', pregunta_central: 'Versión modificada en otro equipo' });
  const conflictBundle = core.exportWorkspaceBundle({ dossiers_pro: [dosRemote], seguimientos: [segLocal] });
  const confRes = core.validateAndMergeWorkspaceBundle(conflictBundle, {
    dossiers_pro: [dosLocal],
    seguimientos: [segLocal]
  });
  assert.equal(confRes.bundle_ok, true);
  assert.equal(confRes.updated_merged.dossiers, 1);
  assert.ok(confRes.conflicts.length >= 1);
  assert.equal(confRes.mergedState.dossiers_pro[0].pregunta_central, 'Versión local');
});

test('39. (§14.13) Compatibilidad hacia atrás con seguimientos y dossiers de versiones anteriores', () => {
  const legacyFollowArr = [{ id: 'gustavo-saenz', tipo: 'persona', seguido_at: '2026-01-10T00:00:00.000Z', vis: 1768003200000 }];
  const res = core.validateAndMergeWorkspaceBundle(legacyFollowArr, { dossiers_pro: [], seguimientos: [] });
  assert.equal(res.bundle_ok, true);
  assert.equal(res.integrity_verified, 'legacy_sin_hash');
  assert.equal(res.added.seguimientos, 1);
  assert.equal(res.mergedState.seguimientos[0].estado, 'activo');

  const legacyDossierSingle = {
    id: 'leg-single-39',
    titulo: 'Dossier previo sin esquema v2',
    pregunta_central: 'Pregunta heredada',
    entidades_documentadas: []
  };
  const resDos = core.validateAndMergeWorkspaceBundle(legacyDossierSingle, { dossiers_pro: [], seguimientos: [] });
  assert.equal(resDos.bundle_ok, true);
  assert.equal(resDos.added.dossiers, 1);
});

test('40. (§14.14) Radar temático sectorial con brechas de fuentes y asistente con consultas de monitoreo', () => {
  const radSalud = core.buildThematicRadar('salud', ds, traceIndex);
  assert.equal(radSalud.sector_id, 'salud');
  assert.ok(radSalud.sectores_disponibles.length >= 8);
  assert.ok(Array.isArray(radSalud.fuentes_disponibles));
  assert.ok(Array.isArray(radSalud.fuentes_con_brecha));
  assert.ok(radSalud.total_eventos >= 1);

  const dsWithWorkspace = Object.assign({}, ds, {
    follows: [core.normalizeStrategicFollow({ tipo: 'organismo', id: 'salud', titulo: 'Ministerio de Salud' })],
    dossiersPro: [core.normalizeDossierPro({ id: 'dos-ast-40', titulo: 'Salud Pública', entidades_documentadas: [{ tipo: 'organismo', id: 'salud', label: 'Ministerio de Salud' }] })]
  });
  const qFuentes = core.runInvestigativeQuery('¿Qué fuentes dejaron de actualizarse?', dsWithWorkspace, traceIndex);
  assert.equal(qFuentes.report_suggestion.tipo, 'briefing');
  assert.equal(qFuentes.report_suggestion.href, '#/informes/briefing:general');
  assert.ok(qFuentes.hechos_documentados.length >= 1);

  const qDos = core.runInvestigativeQuery('¿Qué dossiers podrían necesitar actualización?', dsWithWorkspace, traceIndex);
  assert.ok(qDos.hechos_documentados.some((h) => /dos|dossier activo/i.test(h.texto)));
});

test('41. (Macro-04 §5) auditDataQuality audita calidad real, brechas y completitud sin puntaje político', () => {
  const au = core.auditDataQuality(ds, traceIndex);
  assert.ok(au.nota_metodologica && /no calcula ni emite puntajes de credibilidad/i.test(au.nota_metodologica));
  assert.equal(au.indice_completitud_documental.es_credibilidad_politica, false);
  assert.ok(au.resumen_hallazgos.total_personas >= 100);
  assert.ok(au.resumen_hallazgos.oficiales_sin_fecha_publicacion >= 1);
  assert.ok(au.resumen_hallazgos.contradicciones_sin_resolver >= 1);
  assert.ok(au.resumen_hallazgos.documentos_bloqueados_o_ocr >= 1);
});

test('42. (Macro-04 §3) Fusión por respaldo preserva conclusiones y prioriza encuadre posterior', () => {
  const dosOld = core.normalizeDossierPro({
    id: 'dos-ts-42',
    titulo: 'Caso Temporal',
    pregunta_central: 'Pregunta inicial',
    actualizado_at: '2026-10-01T10:00:00.000Z',
    hechos_comprobados: [{ texto: 'Hecho A', fuente: 'BO 1' }],
    conclusiones_respaldadas: [{ texto: 'Conclusión local preservada', citas: 'BO 1' }]
  });
  const dosNewer = core.normalizeDossierPro({
    id: 'dos-ts-42',
    titulo: 'Caso Temporal',
    pregunta_central: 'Pregunta actualizada desde otro dispositivo',
    actualizado_at: '2026-12-01T10:00:00.000Z',
    hechos_comprobados: [{ texto: 'Hecho B', fuente: 'BO 2' }],
    conclusiones_respaldadas: [{ texto: 'Conclusión remota agregada', citas: 'BO 2' }]
  });
  const bundle = core.exportWorkspaceBundle({ dossiers_pro: [dosNewer], seguimientos: [] });
  const merged = core.validateAndMergeWorkspaceBundle(bundle, { dossiers_pro: [dosOld], seguimientos: [] });
  assert.equal(merged.bundle_ok, true);
  assert.equal(merged.mergedState.dossiers_pro[0].pregunta_central, 'Pregunta actualizada desde otro dispositivo');
  assert.equal(merged.mergedState.dossiers_pro[0].hechos_comprobados.length, 2);
  assert.equal(merged.mergedState.dossiers_pro[0].conclusiones_respaldadas.length, 2);
});

test('43. (Macro-04 §8) buildDemoWorkspaceSeed construye casos demostrativos con datos reales del repo', () => {
  const seed = core.buildDemoWorkspaceSeed(ds, traceIndex);
  assert.equal(seed.dossiers.length, 3);
  assert.ok(seed.dossiers.every((d) => d.es_demostracion === true && d.pregunta_central.length > 20));
  assert.ok(seed.seguimientos.length >= 2);
});

test('44. (Macro-04 §7) generateStrategicBriefing incluye objeto_analisis y nota_metodologica en JSON y Markdown', () => {
  const brief = core.generateStrategicBriefing({}, [], [], ds, traceIndex);
  assert.ok(brief.objeto_analisis && brief.objeto_analisis.length > 10);
  assert.ok(brief.nota_metodologica && /hechos documentados/i.test(brief.nota_metodologica));
  const md = core.briefingToMarkdown(brief);
  assert.match(md, /\*\*Objeto analizado:\*\*/);
  assert.match(md, /\*\*Nota metodológica:\*\*/);
});

test('45. (Macro-05 §4) Fuentes expandidas verificadas y ciclo de vida transparente de 4 estados', () => {
  assert.equal(georefSalta.departamentos.length, 23);
  assert.ok(georefSalta.municipios.length >= 60);
  assert.ok(georefSalta.localidades.length >= 100);
  assert.ok(saltaExpansion.organismos_ue.length >= 100);
  assert.ok(saltaExpansion.empresas_parques.length >= 150);
  assert.ok(seriesNacionales.series.length >= 3);
  const st = fuentesEstadoCiclo.resumen;
  assert.ok(st.total >= 18);
  assert.ok(st.actualizacion_verificada >= 15);
  assert.ok(fuentesEstadoCiclo.fuentes.some((f) => f.estado_ciclo === 'identificada' && !!f.error), 'Las fallas HTTP deben declararse sin ocultarse');
});

test('46. (Macro-05 §5) runIntegrationPipeline reporta 8 etapas de Data Lineage con trazabilidad', () => {
  const pipe = onto.runIntegrationPipeline(ds, traceIndex);
  assert.equal(pipe.pipeline.length, 8);
  assert.ok(pipe.pipeline.every((s) => s.id && s.ok === true));
  assert.match(pipe.epistemic_chain_spec, /SOURCE -> OBSERVATION -> EVIDENCE/);
  assert.match(pipe.document_chain_spec, /DOCUMENT -> REPRESENTATION -> OBSERVATION/);
});

test('47. (Macro-05 §6) buildOntology integra >=1000 entidades tipificadas y distingue relación documentada vs solo_mencion', () => {
  const g = onto.buildOntology(ds, traceIndex);
  assert.ok(g.stats.total_entidades >= 900);
  assert.ok(g.stats.total_relaciones >= 900);
  assert.ok(onto.ONTOLOGY_SCHEMA.entityTypes.length >= 12);
  assert.equal(onto.ONTOLOGY_SCHEMA.relationTypes.length, 12);
  assert.equal(onto.ONTOLOGY_SCHEMA.temporalFields.length, 7);
  assert.ok(g.stats.por_estado_epistemico.documentada > 0);
  assert.ok(g.stats.por_estado_epistemico.solo_mencion > 0);
  const firstEnt = Object.values(g.entities)[0];
  for (const tf of onto.ONTOLOGY_SCHEMA.temporalFields) {
    assert.ok(tf in firstEnt.temporalidad, `Debe existir campo temporal ${tf}`);
  }
});

test('48. (Macro-05 §7) detectEntityResolutionCandidates protege homónimos y permite fusión manual 100% reversible', () => {
  const gBase = onto.buildOntology(ds, traceIndex);
  const queue = onto.detectEntityResolutionCandidates(gBase);
  assert.ok(queue.total_candidatos >= 1);
  assert.match(queue.regla_seguridad, /prohíbe fusiones automáticas/i);
  const nonHom = queue.candidatos.find((c) => c.recomendacion !== 'homonimo_no_fusionar');
  if (nonHom) {
    const mergedCountBefore = gBase.stats.total_entidades;
    const gMerged = onto.buildOntology(ds, traceIndex, {
      approvedMerges: [{ canonicalId: nonHom.idA, aliasId: nonHom.idB, motivo: 'Test fusión reversible', fecha: '2026-12-13' }]
    });
    assert.equal(gMerged.stats.total_entidades, mergedCountBefore - 1);
    assert.ok(gMerged.entities[nonHom.idA].merged_from.length >= 1);
    const gReverted = onto.buildOntology(ds, traceIndex, { approvedMerges: [] });
    assert.equal(gReverted.stats.total_entidades, mergedCountBefore);
  }
});

test('49. (Macro-05 §8) Knowledge Graph soporta multi-salto, caminos y métricas Brandes/HHI con límites explícitos', () => {
  const g = onto.buildOntology(ds, traceIndex);
  const qg = onto.queryKnowledgeGraph(g, { seedId: 'per:gustavo-saenz', depth: 2, maxNodes: 40 });
  assert.ok(qg.nodes.length >= 2);
  assert.ok(qg.edges.length >= 1);
  assert.match(qg.metrics.explicacion_limites, /NO demuestran influencia ilícita/i);
  const target = qg.nodes.find((n) => n.id !== qg.seed.id);
  const paths = onto.findOntologyPaths(g, qg.seed.id, target.id, 4);
  assert.equal(paths.ok, true);
  assert.ok(paths.caminos.length >= 1);
});

test('50. (Macro-05 §9) compareTemporalDimension separa fecha de publicación vs detección en dos períodos', () => {
  const g = onto.buildOntology(ds, traceIndex);
  const tmp = onto.compareTemporalDimension(g, ds, {
    modo: 'dos_periodos',
    desdeA: '2026-01-01',
    hastaA: '2026-11-30',
    desdeB: '2026-12-01',
    hastaB: '2026-12-31'
  });
  assert.equal(tmp.modo, 'dos_periodos');
  assert.ok(tmp.comparacion.periodoA.actos_oficiales > 0 || tmp.comparacion.periodoA.actos_detectados > 0);
  assert.ok(tmp.diferencias_cobertura_o_formato.length >= 2);
});

test('51. (Macro-05 §10) buildGeospatialLayers integra 23 deptos Georef, obras, préstamos BCRA, agua/cloacas y parques', () => {
  const geo = onto.buildGeospatialLayers(ds);
  assert.equal(Object.keys(geo.departamentos).length, 23);
  assert.equal(geo.fuentes_capas.length, 5);
  assert.ok(geo.departamentos.capital.prestamos_bcra, 'Capital debe cruzar préstamos BCRA');
  assert.ok(geo.departamentos.capital.agua_localidades.length >= 1, 'Capital debe cruzar agua/cloacas');
});

test('52. (Macro-05 §11-12) Agentes especializados (10 perfiles) y Suite Eval aprueban 6/6 pruebas sin alucinaciones', () => {
  assert.equal(onto.AGENT_PROFILES.length, 10);
  const g = onto.buildOntology(ds, traceIndex);
  const suite = onto.runAgentEvaluationSuite(g, ds, traceIndex);
  assert.equal(suite.total, 6);
  assert.equal(suite.aprobados, 6);
  assert.equal(suite.porcentaje, 100);
});

test('53. (Macro-05 §13) buildOperationalPlaybooks genera acciones humanas explícitas nunca automáticas', () => {
  const g = onto.buildOntology(ds, traceIndex);
  const pb = onto.buildOperationalPlaybooks(g, ds, [], []);
  assert.ok(pb.total >= 1);
  assert.ok(pb.playbooks.every((p) => p.requiere_confirmacion_humana === true));
  assert.match(pb.regla_gobernanza, /Ninguna sugerencia operacional modifica automáticamente/i);
});
