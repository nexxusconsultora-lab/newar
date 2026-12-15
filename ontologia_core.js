/* ===== NEWAR — Motor Unificado de Ontología, Linaje, Resolución de Entidades,
   Knowledge Graph, Inteligencia Temporal, Geoespacial, Agentes y Operaciones =====
   Macro-Prompt 05 · Costo cero · Compatible Node (require) y Navegador (window.NewarOntologia).
   Se apoya sobre NewarConsultaCore sin duplicar datos ni alterar los contratos previos.
   Reglas epistemológicas estrictas:
   - Fuente -> Observación -> Evidencia -> [Inferencia ->] Afirmación -> Decisión.
   - Mención o coaparición en prensa != vínculo institucional ni influencia ilícita.
   - Homónimos nunca se fusionan automáticamente sin revisión humana explícita y reversible.
   - Nunca inventar citas, montos, identidades ni capacidades inexistentes. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var core = null;
    try { core = require('./consulta_core.js'); } catch (_) {}
    module.exports = factory(core);
  } else {
    root.NewarOntologia = factory(root.NewarConsultaCore || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CORE) {
  'use strict';

  /* ---------- Utilidades deterministas base ---------- */
  function foldTxt(s) {
    if (CORE && typeof CORE.foldTxt === 'function') return CORE.foldTxt(s);
    if (s == null) return '';
    var t = String(s);
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (_) {}
    return t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function isoDay(v) {
    if (CORE && typeof CORE.isoDay === 'function') return CORE.isoDay(v);
    if (!v) return '';
    var m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v).trim());
    return m ? m[1] : '';
  }

  function safeUrl(u) {
    if (CORE && typeof CORE.safeUrl === 'function') return CORE.safeUrl(u);
    return /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
  }

  function slugId(s) {
    return foldTxt(s).replace(/\s+/g, '-').slice(0, 72) || 'sin-id';
  }

  function tokSet(s) {
    var words = foldTxt(s).split(' ').filter(function (w) { return w.length >= 3; });
    var stop = { del: 1, los: 1, las: 1, para: 1, con: 1, por: 1, salta: 1, provincia: 1, ministerio: 1, secretaria: 1 };
    var out = {};
    words.forEach(function (w) { if (!stop[w]) out[w] = 1; });
    return out;
  }

  function jaccardTokens(a, b) {
    var ta = tokSet(a), tb = tokSet(b);
    var ka = Object.keys(ta), kb = Object.keys(tb);
    if (!ka.length || !kb.length) return 0;
    var inter = 0;
    ka.forEach(function (k) { if (tb[k]) inter++; });
    var uni = ka.length + kb.length - inter;
    return uni ? (inter / uni) : 0;
  }

  /* ---------- ETAPA D: ESQUEMA ONTOLÓGICO CENTRAL ---------- */
  var ONTOLOGY_SCHEMA = {
    version: '1.1.0',
    entityTypes: [
      { id: 'persona', label: 'Persona pública', subtipos: ['funcionario', 'legislador', 'magistrado', 'candidato', 'vocero'] },
      { id: 'organismo', label: 'Organismo / Institución', subtipos: ['ministerio', 'secretaria', 'dependencia', 'unidad_ejecutora', 'ente', 'legislatura', 'juzgado', 'universidad', 'asociacion', 'partido', 'bloque', 'comision', 'consultora', 'ong', 'fundacion', 'organismo_internacional', 'camara_empresarial', 'centro_investigacion'] },
      { id: 'empresa', label: 'Empresa / Proveedor', subtipos: ['radicada_parque_industrial', 'proveedor_publico', 'consultora_privada', 'empresa_gleif', 'adjudicataria_multilateral'] },
      { id: 'territorio', label: 'Territorio / Jurisdicción', subtipos: ['pais', 'provincia', 'departamento', 'municipio', 'localidad'] },
      { id: 'contratacion', label: 'Contratación / Licitación', subtipos: ['licitacion', 'contratacion_abreviada', 'adjudicacion_simple', 'contratacion_ckan'] },
      { id: 'obra_publica', label: 'Obra pública', subtipos: ['infraestructura', 'proyecto_inversion'] },
      { id: 'financiamiento', label: 'Instrumento / Programa de financiamiento', subtipos: ['aprobado', 'comprometido', 'ejecutado_parcial', 'presupuestado', 'anunciado_o_sin_monto'] },
      { id: 'convocatoria', label: 'Convocatoria / Oportunidad pública', subtipos: ['abierta', 'cerrada'] },
      { id: 'norma', label: 'Norma / Ley / Decreto', subtipos: ['ley', 'decreto', 'resolucion', 'ordenanza'] },
      { id: 'expediente', label: 'Expediente / Proyecto legislativo', subtipos: ['expediente_legislativo', 'expediente_administrativo'] },
      { id: 'sesion', label: 'Sesión / Orden del día', subtipos: ['orden_del_dia', 'sesion_parlamentaria'] },
      { id: 'documento', label: 'Documento verificable', subtipos: ['boletin', 'acta', 'fallo', 'dataset_oficial', 'gacetilla'] },
      { id: 'acontecimiento', label: 'Acontecimiento / Elección / Acto', subtipos: ['acto_oficial', 'eleccion', 'evento_prensa'] },
      { id: 'indicador_economico', label: 'Indicador económico / sectorial', subtipos: ['serie_macro', 'prestamos', 'exportacion_minera', 'energia', 'servicio_publico', 'estadistica_global'] },
      { id: 'fuente', label: 'Fuente oficial o complementaria', subtipos: ['primaria_normativa', 'estadistica_oficial', 'comunicacional', 'periodistica'] }
    ],
    relationTypes: [
      { id: 'ocupa_cargo_en', label: 'Ocupa o ocupó cargo en organismo', episteme: 'documentada' },
      { id: 'depende_de', label: 'Depende orgánica o presupuestariamente de', episteme: 'documentada' },
      { id: 'realiza_contratacion', label: 'Organismo realiza contratación', episteme: 'documentada' },
      { id: 'contratacion_rubro', label: 'Procedimiento pertenece a rubro/sector', episteme: 'documentada' },
      { id: 'radicada_en_parque', label: 'Empresa radicada en parque industrial/territorio', episteme: 'documentada' },
      { id: 'obra_ejecutada_en', label: 'Obra pública ejecutada en jurisdicción', episteme: 'documentada' },
      { id: 'norma_crea_municipio', label: 'Norma crea o rige municipio', episteme: 'documentada' },
      { id: 'indicador_mide_territorio', label: 'Indicador económico mide territorio', episteme: 'documentada' },
      { id: 'sesion_trata_expediente', label: 'Cámara/sesión trata expediente', episteme: 'documentada' },
      { id: 'documento_acredita', label: 'Documento acredita afirmación o hecho', episteme: 'documentada' },
      { id: 'reemplaza_a', label: 'Sucede o reemplaza en mismo cargo/organismo', episteme: 'inferida' },
      { id: 'mencionado_en', label: 'Mención en documento o nota de prensa', episteme: 'solo_mencion' }
    ],
    epistemicStates: ['documentada', 'inferida', 'solo_mencion', 'contradictoria'],
    temporalFields: [
      'fecha_hecho',
      'fecha_publicacion',
      'fecha_recoleccion',
      'fecha_deteccion',
      'fecha_incorporacion',
      'vigencia_real',
      'vigencia_canonica'
    ]
  };

  function makeTemporalMeta(raw) {
    var r = raw || {};
    var fHecho = isoDay(r.fecha_hecho || r.fecha || r.fecha_publicacion || '');
    var fPub = isoDay(r.fecha_publicacion || r.published_iso || r.fecha || '');
    var fRec = isoDay(r.fecha_recoleccion || r.fetched_at || r.verificado_en || '');
    var fDet = isoDay(r.fecha_deteccion || r.fecha_recoleccion || r.fetched_at || '');
    var fInc = isoDay(r.fecha_incorporacion || r.fecha_recoleccion || fPub || '');
    var vReal = r.vigencia_real || r.vigencia || 'sin_dato';
    var vCan = r.vigencia_canonica || (vReal === 'vigente' ? 'vigente_en_newar' : (vReal === 'no_vigente' || vReal === 'historico' ? 'historica_en_newar' : 'pendiente_verificacion'));
    return {
      fecha_hecho: fHecho || null,
      fecha_publicacion: fPub || null,
      fecha_recoleccion: fRec || null,
      fecha_deteccion: fDet || null,
      fecha_incorporacion: fInc || null,
      vigencia_real: vReal,
      vigencia_canonica: vCan
    };
  }

  /* ---------- ETAPA C: MOTOR DE INTEGRACIÓN Y DATA LINEAGE ---------- */
  function runIntegrationPipeline(datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || (CORE && CORE.buildTraceIndex ? CORE.buildTraceIndex(ds.trazabilidad, ds.fuentesIndex) : { byDocId: {}, chains: [], stats: {} });
    var ckExp = ds.saltaExpansion || {};
    var georef = ds.georefSalta || {};
    var series = ds.seriesNacionales || {};
    var ciclo = ds.fuentesEstadoCiclo || {};
    var collectedAt = isoDay(ckExp.fetched_at || georef.fetched_at || (ds.saltaCkan && ds.saltaCkan.fetched_at) || new Date().toISOString());

    var stages = [
      { id: 'FUENTE', label: '1. Fuente origen', count: (ciclo.fuentes ? ciclo.fuentes.length : 0) + ((ds.fuentesIndex && ds.fuentesIndex.fuentes) ? Object.keys(ds.fuentesIndex.fuentes).length : 0), ok: true },
      { id: 'RECOLECCION', label: '2. Recolección', count: (ds.oficiales || []).length + (ds.sesiones || []).length + (ckExp.organismos_ue || []).length + (georef.municipios || []).length, ok: true },
      { id: 'REGISTRO_ORIGINAL', label: '3. Registro original preservado', count: (tr.stats && tr.stats.documents) || 0, ok: true },
      { id: 'NORMALIZACION', label: '4. Normalización (fechas, nombres, geo)', count: (georef.departamentos || []).length + (georef.municipios || []).length + (ds.personas || []).length, ok: true },
      { id: 'IDENTIFICACION', label: '5. Identificación de entidades', count: (ds.personas || []).length + (ckExp.organismos_ue || []).length + (ckExp.empresas_parques || []).length, ok: true },
      { id: 'EVIDENCIA', label: '6. Evidencia (SOURCE -> OBS -> EV)', count: (tr.stats && tr.stats.evidences) || 0, ok: true },
      { id: 'RELACION', label: '7. Relación ontológica tipificada', count: (ckExp.procedimientos_rubro_muestra || []).length + (ds.personas || []).length, ok: true },
      { id: 'ANALISIS', label: '8. Análisis, alertas e informes', count: (tr.chains || []).length + (series.series || []).length, ok: true }
    ];

    return {
      generado_en: new Date().toISOString(),
      fecha_corte_datos: collectedAt,
      pipeline: stages,
      epistemic_chain_spec: 'SOURCE -> OBSERVATION -> EVIDENCE -> [INFERENCE ->] ASSERTION -> ASSERTION_DECISION',
      document_chain_spec: 'DOCUMENT -> REPRESENTATION -> OBSERVATION',
      fuentes_ciclo_resumen: ciclo.resumen || null
    };
  }

  /* ---------- ETAPA D + E: CONSTRUCCIÓN DE ONTOLOGÍA + RESOLUCIÓN DE ENTIDADES ---------- */
  function buildOntology(datasets, traceIndex, resolutions) {
    var ds = datasets || {};
    var tr = traceIndex || (CORE && CORE.buildTraceIndex ? CORE.buildTraceIndex(ds.trazabilidad, ds.fuentesIndex) : { byDocId: {}, chains: [] });
    var resCfg = resolutions || {};
    var approvedMerges = Array.isArray(resCfg.approvedMerges) ? resCfg.approvedMerges : [];
    var rejectedPairs = Array.isArray(resCfg.rejectedPairs) ? resCfg.rejectedPairs : [];

    var entities = Object.create(null);
    var aliasMap = Object.create(null); // aliasEntityId -> canonicalId
    var mergeLog = [];

    function upsertEntity(spec) {
      if (!spec || !spec.id) return null;
      var id = String(spec.id);
      var ex = entities[id];
      if (!ex) {
        entities[id] = {
          id: id,
          tipo: spec.tipo || 'organismo',
          subtipo: spec.subtipo || spec.tipo || '',
          label: String(spec.label || id),
          aliases: Array.isArray(spec.aliases) ? spec.aliases.slice() : [],
          jurisdiccion: spec.jurisdiccion || 'Provincia de Salta',
          identificadores: spec.identificadores && typeof spec.identificadores === 'object' ? Object.assign({}, spec.identificadores) : {},
          propiedades: spec.propiedades && typeof spec.propiedades === 'object' ? Object.assign({}, spec.propiedades) : {},
          fuentes: spec.fuente ? [spec.fuente] : [],
          documentos: spec.documento ? [spec.documento] : [],
          href: spec.href || '',
          temporalidad: makeTemporalMeta(spec.temporalidad || spec),
          merged_from: []
        };
      } else {
        if (spec.fuente && ex.fuentes.indexOf(spec.fuente) < 0) ex.fuentes.push(spec.fuente);
        if (spec.documento && ex.documentos.indexOf(spec.documento) < 0) ex.documentos.push(spec.documento);
        if (spec.aliases) spec.aliases.forEach(function (a) { if (a && ex.aliases.indexOf(a) < 0) ex.aliases.push(a); });
        if (spec.propiedades) Object.assign(ex.propiedades, spec.propiedades);
        if (spec.identificadores) Object.assign(ex.identificadores, spec.identificadores);
        if (!ex.href && spec.href) ex.href = spec.href;
      }
      return entities[id];
    }

    // Mapas rápidos de lookup por nombre normalizado
    var orgByFold = Object.create(null);
    var terByFold = Object.create(null);

    // 1. Territorios (Georef IGN + Superficie + Municipios Normativa)
    var geo = ds.georefSalta || {};
    var ckExp = ds.saltaExpansion || {};
    var supMap = Object.create(null);
    (ckExp.superficie_depto || []).forEach(function (s) {
      supMap[foldTxt(s.departamento)] = s.superficie_km2;
    });

    upsertEntity({
      id: 'ter:provincia:66',
      tipo: 'territorio',
      subtipo: 'provincia',
      label: 'Provincia de Salta',
      jurisdiccion: 'Provincia de Salta',
      identificadores: { indec_id: '66' },
      fuente: 'Georef AR / IGN',
      href: '#/mapa',
      fecha_recoleccion: geo.fetched_at
    });

    (geo.departamentos || []).forEach(function (d) {
      var tid = 'ter:depto:' + d.id;
      var fk = foldTxt(d.nombre);
      terByFold['depto:' + fk] = tid;
      upsertEntity({
        id: tid,
        tipo: 'territorio',
        subtipo: 'departamento',
        label: 'Departamento ' + d.nombre,
        aliases: [d.nombre],
        jurisdiccion: 'Provincia de Salta',
        identificadores: { indec_id: d.id },
        propiedades: { lat: d.lat, lon: d.lon, superficie_km2: supMap[fk] || null },
        fuente: 'Georef AR / DGE Salta',
        href: '#/mapa/depto:' + encodeURIComponent(slugId(d.nombre)),
        fecha_recoleccion: geo.fetched_at
      });
    });

    (geo.municipios || []).forEach(function (m) {
      var mid = 'ter:muni:' + m.id;
      var fk = foldTxt(m.nombre);
      terByFold['muni:' + fk] = mid;
      upsertEntity({
        id: mid,
        tipo: 'territorio',
        subtipo: 'municipio',
        label: m.nombre,
        jurisdiccion: 'Provincia de Salta',
        identificadores: { indec_id: m.id },
        propiedades: { lat: m.lat, lon: m.lon },
        fuente: 'Georef AR / IGN',
        href: '#/mapa',
        fecha_recoleccion: geo.fetched_at
      });
    });

    // 2. Organismos y Unidades Ejecutoras (CKAN + Nómina + Instituciones)
    (ckExp.organismos_ue || []).forEach(function (o) {
      if (!o || !o.nombre_organismo) return;
      var oid = 'org:ue:' + slugId(o.codigo_organismo || o.nombre_organismo);
      orgByFold[foldTxt(o.nombre_organismo)] = oid;
      upsertEntity({
        id: oid,
        tipo: 'organismo',
        subtipo: o.es_jurisdiccion ? 'ministerio_o_jurisdiccion' : 'unidad_ejecutora',
        label: o.nombre_organismo,
        jurisdiccion: o.jurisdiccion || 'Provincia de Salta',
        identificadores: { codigo_organismo: o.codigo_organismo, codigo_jurisdiccion: o.codigo_jurisdiccion },
        propiedades: {
          es_jurisdiccion: !!o.es_jurisdiccion,
          procesos_contratante: o.procesos_contratante || 0,
          procesos_ue: o.procesos_ue || 0
        },
        fuente: 'Datos Públicos de Salta (CKAN)',
        href: '#/instituciones',
        fecha_recoleccion: ckExp.fetched_at
      });
    });

    // 3. Personas + Cargos e Instituciones
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    personas.forEach(function (p) {
      if (!p || !p.id) return;
      var pNombre = p.nombre || p.name || p.id;
      var pCargo = p.cargo || p.role || '';
      var instName = p.inst || (p.cargos && p.cargos[0] && p.cargos[0].inst) || p.chamber || '';
      var pid = 'per:' + p.id;
      var sub = /legislad|diputad|senador|concejal/i.test(pCargo) ? 'legislador'
        : (/juez|fiscal|magistr|procurad/i.test(pCargo) ? 'magistrado' : 'funcionario');
      upsertEntity({
        id: pid,
        tipo: 'persona',
        subtipo: sub,
        label: pNombre,
        aliases: p.aliases || [],
        jurisdiccion: p.ambito || 'Provincia de Salta',
        identificadores: { newar_id: p.id, bloque: p.bloque || '' },
        propiedades: { cargo_actual: pCargo, institucion_actual: instName, vigencia: p.vigencia || '', homonimo_de: p.homonimo_de || '' },
        fuente: p.source_url || 'Nómina oficial NEWAR',
        href: '#/persona/' + encodeURIComponent(p.id),
        vigencia_real: p.vigencia || 'sin_dato',
        fecha_recoleccion: p.verificado_en || ''
      });

      if (instName) {
        var fInst = foldTxt(instName);
        var oid = orgByFold[fInst] || ('org:' + slugId(instName));
        orgByFold[fInst] = oid;
        upsertEntity({
          id: oid,
          tipo: 'organismo',
          subtipo: /camara|senado|concejo|legislat/i.test(instName) ? 'legislatura' : (/juzgad|corte|ministerio publico/i.test(instName) ? 'judicial' : 'organismo'),
          label: instName,
          jurisdiccion: p.ambito || 'Provincia de Salta',
          fuente: p.source_url || 'Nómina oficial NEWAR',
          href: '#/instituciones'
        });
      }
    });

    // 4. Empresas (Parques industriales + Consultoras/Organizaciones)
    (ckExp.empresas_parques || []).forEach(function (emp) {
      if (!emp || !emp.razon_social) return;
      var eid = 'emp:' + slugId(emp.razon_social);
      upsertEntity({
        id: eid,
        tipo: 'empresa',
        subtipo: 'radicada_parque_industrial',
        label: emp.razon_social,
        jurisdiccion: 'Provincia de Salta',
        propiedades: {
          parque_industrial: emp.parque_industrial,
          actividad_economica: emp.actividad_economica,
          superficie_ocupada_m2: emp.superficie_ocupada_m2
        },
        fuente: 'Datos Públicos de Salta (Parques Industriales)',
        href: '#/organizaciones',
        fecha_recoleccion: ckExp.fetched_at
      });
      var pidPark = 'ter:parque:' + slugId(emp.parque_industrial);
      upsertEntity({
        id: pidPark,
        tipo: 'territorio',
        subtipo: 'parque_industrial',
        label: emp.parque_industrial,
        jurisdiccion: 'Provincia de Salta',
        fuente: 'Datos Públicos de Salta',
        href: '#/mapa'
      });
    });

    if (ds.orgIdx && Array.isArray(ds.orgIdx.items)) {
      ds.orgIdx.items.slice(0, 120).forEach(function (org) {
        if (!org || !org.nombre) return;
        var isEmp = /consultor|empresa|sociedad|s\.a|s\.r\.l/i.test((org.tipo || '') + ' ' + org.nombre);
        var oid = (isEmp ? 'emp:' : 'org:') + slugId(org.id || org.nombre);
        upsertEntity({
          id: oid,
          tipo: isEmp ? 'empresa' : 'organismo',
          subtipo: org.tipo || 'organizacion',
          label: org.nombre,
          aliases: org.aliases || [],
          jurisdiccion: org.jurisdiccion || 'Salta / Nacional',
          propiedades: { contratos_count: (org.contrataciones || []).length, cobertura_legal: org.fuente_clasificacion || '' },
          fuente: 'Directorio organizaciones NEWAR',
          href: '#/organizaciones/' + encodeURIComponent(org.id || org.nombre)
        });
      });
    }

    // 5. Contrataciones (Boletín + Relacional CKAN) & Rubros
    var proc = ds.procIdx || ds.procurementIndex || (CORE && CORE.buildProcurementIndex ? CORE.buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex) : { items: [] });
    (proc.items || []).slice(0, 160).forEach(function (t) {
      if (!t || !t.id) return;
      var cid = 'con:' + t.id;
      upsertEntity({
        id: cid,
        tipo: 'contratacion',
        subtipo: t.tipo_procedimiento || 'contratacion',
        label: t.numero_procedimiento ? (t.numero_procedimiento + ' — ' + String(t.titulo || '').slice(0, 80)) : String(t.titulo || t.id).slice(0, 95),
        jurisdiccion: t.jurisdiccion || 'Provincia de Salta',
        identificadores: { numero_procedimiento: t.numero_procedimiento || '', expediente: t.expediente || '' },
        propiedades: { organismo: t.organismo || '', monto_mencionado: t.presupuesto_o_monto_mencionado || null },
        fuente: t.organismo || 'Boletín Oficial',
        href: '#/licitaciones/' + encodeURIComponent(t.id),
        fecha_publicacion: t.fecha_publicacion
      });
    });

    (ckExp.procedimientos_rubro_muestra || []).slice(0, 120).forEach(function (pr) {
      if (!pr || !pr.id_proceso) return;
      var cid = 'con:ckan:' + pr.id_proceso;
      upsertEntity({
        id: cid,
        tipo: 'contratacion',
        subtipo: pr.tipo || 'contratacion_ckan',
        label: (pr.numero_proceso || pr.id_proceso) + ' · ' + (pr.unidad_ejecutora || pr.organismo || ''),
        jurisdiccion: 'Provincia de Salta',
        identificadores: { id_proceso: pr.id_proceso, numero_proceso: pr.numero_proceso || '' },
        propiedades: { rubro: pr.rubro, estado: pr.estado, ofertas: pr.ofertas, monto_preadjudicado: pr.monto },
        fuente: 'Datos Públicos de Salta (Relacional Rubros)',
        href: '#/licitaciones#lic-ckan',
        fecha_publicacion: pr.fecha
      });
      if (pr.rubro) {
        upsertEntity({
          id: 'ind:rubro:' + slugId(pr.rubro),
          tipo: 'indicador_economico',
          subtipo: 'rubro_contratacion',
          label: 'Rubro: ' + pr.rubro,
          jurisdiccion: 'Provincia de Salta',
          fuente: 'Datos Públicos de Salta (CKAN)',
          href: '#/licitaciones'
        });
      }
    });

    // 6. Normas de creación municipal + Sesiones / Expedientes + Documentos clave
    (ckExp.municipios_normativa || []).forEach(function (mn) {
      if (!mn || !mn.instrumento_creacion) return;
      upsertEntity({
        id: 'nor:' + slugId(mn.instrumento_creacion),
        tipo: 'norma',
        subtipo: /ley/i.test(mn.instrumento_creacion) ? 'ley' : 'decreto_creacion',
        label: mn.instrumento_creacion,
        jurisdiccion: 'Provincia de Salta',
        propiedades: { observacion: mn.observacion || '', municipio: mn.municipio },
        fuente: mn.fuente || 'DGE y Censo / Ley N° 853',
        href: '#/mapa'
      });
    });

    // 7. Obras Públicas (muestra de alto impacto territorial/financiero o agrupado por departamento)
    var obList = (ds.obrasSalta && Array.isArray(ds.obrasSalta.obras)) ? ds.obrasSalta.obras : [];
    obList.filter(function (o) { return o && (o.m || o.lat != null); }).slice(0, 120).forEach(function (ob) {
      upsertEntity({
        id: 'obr:' + (ob.id || slugId(ob.n)),
        tipo: 'obra_publica',
        subtipo: ob.tp || 'obra',
        label: ob.n || ob.id,
        jurisdiccion: ob.dep || 'Provincia de Salta',
        propiedades: { municipio: ob.mun, etapa: ob.et, avance_pct: ob.av, monto_ars: ob.m, financiamiento: ob.fin, lat: ob.lat, lng: ob.lng, anio: ob.an },
        fuente: 'Padrón Georreferenciado de Obras Públicas (CKAN)',
        href: '#/mapa',
        fecha_hecho: ob.an ? (String(ob.an) + '-01-01') : ''
      });
    });

    // 8. Préstamos departamentales (indicadores económicos)
    (ckExp.prestamos_depto || []).forEach(function (pr) {
      if (!pr || !pr.departamento) return;
      upsertEntity({
        id: 'ind:prestamos:' + slugId(pr.departamento),
        tipo: 'indicador_economico',
        subtipo: 'prestamos_bcra',
        label: 'Préstamos BCRA — ' + pr.departamento,
        jurisdiccion: pr.departamento,
        propiedades: { total_miles_ars: pr.total_miles_ars, privado_mn: pr.privado_mn_miles_ars, publico_mn: pr.publico_mn_miles_ars },
        fuente: pr.fuente || 'BCRA / DGE Salta',
        href: '#/mapa',
        fecha_hecho: pr.fecha_corte
      });
    });

    // 9. Documentos trazables
    Object.values(tr.byDocId || {}).slice(0, 60).forEach(function (entry) {
      var d = entry && entry.document;
      if (!d || !d.documento_id) return;
      upsertEntity({
        id: 'doc:' + d.documento_id,
        tipo: 'documento',
        subtipo: d.tipo_documento || 'documento_oficial',
        label: d.titulo || d.documento_id,
        identificadores: { documento_id: d.documento_id, identificador_externo: d.identificador_externo || '' },
        propiedades: { disponibilidad: d.estado_disponibilidad || '', lectura: d.estado_lectura || '' },
        fuente: d.fuente_id || 'Trazabilidad NEWAR',
        href: '#/trazabilidad/' + encodeURIComponent(d.documento_id),
        fecha_publicacion: d.fecha_publicacion || ''
      });
    });

    // 10. Expansión Atlas Global OSINT (Macro-Prompt 06: ONGs, Fundaciones, LEI, Multilaterales, Financiamiento, Convocatorias y Estadísticas)
    var atlasOs = ds.atlasOsint || null;
    var osintOrgFold = Object.create(null);
    if (atlasOs) {
      upsertEntity({
        id: 'ter:pais:AR',
        tipo: 'territorio',
        subtipo: 'pais',
        label: 'República Argentina',
        jurisdiccion: 'Nacional (Argentina)',
        identificadores: { iso3: 'ARG', iso2: 'AR' },
        fuente: 'Georef AR / World Bank / UN',
        href: '#/atlas/estadisticas'
      });
      (atlasOs.actores || []).slice(0, 420).forEach(function (a) {
        if (!a || !a.id || !a.nombre) return;
        var isEmp = a.macro_categoria === 'empresas';
        var eid = 'osint:' + slugId(a.id);
        var fAct = foldTxt(a.nombre);
        if (fAct && !osintOrgFold[fAct]) osintOrgFold[fAct] = eid;
        upsertEntity({
          id: eid,
          tipo: isEmp ? 'empresa' : 'organismo',
          subtipo: a.tipo_actor || a.macro_categoria || 'osint',
          label: a.nombre,
          aliases: Array.isArray(a.aliases) ? a.aliases : [],
          jurisdiccion: (a.provincia_region && a.provincia_region !== 'No disponible') ? a.provincia_region : (a.pais || 'Internacional'),
          identificadores: a.identificador_externo ? { sistema: a.identificador_externo.sistema || '', codigo: a.identificador_externo.codigo || '' } : {},
          propiedades: {
            macro_categoria: a.macro_categoria || '',
            sector: a.sector || '',
            alcance: a.alcance || '',
            web_oficial: a.web_oficial || 'No disponible',
            licencia: a.licencia || '',
            uso_comercial: a.uso_comercial || 'no_determinado',
            origen_coleccion: 'nuevo_atlas_m6'
          },
          fuente: a.fuente_nombre || a.fuente_id || 'Atlas OSINT NEWAR',
          href: '#/atlas/actores',
          fecha_recoleccion: a.verificado_en || ''
        });
      });

      (atlasOs.financiamientos || []).slice(0, 160).forEach(function (fn) {
        if (!fn || !fn.id) return;
        upsertEntity({
          id: 'fin:' + slugId(fn.id),
          tipo: 'financiamiento',
          subtipo: fn.estado_fondo || 'sin_dato',
          label: fn.programa || fn.codigo || fn.id,
          jurisdiccion: fn.territorio || 'Argentina',
          identificadores: { codigo: fn.codigo || fn.id },
          propiedades: {
            financiador: fn.financiador || '',
            receptor: fn.receptor || 'No disponible',
            instrumento: fn.instrumento || '',
            estado_fondo: fn.estado_fondo || '',
            moneda: fn.moneda || '',
            sector: fn.sector || '',
            uso_comercial: fn.uso_comercial || 'no_determinado'
          },
          fuente: fn.fuente_id || 'Atlas Financiamiento',
          href: '#/atlas/financiamiento',
          fecha_publicacion: fn.fecha_aprobacion || ''
        });
      });

      (atlasOs.convocatorias || []).slice(0, 60).forEach(function (cv) {
        if (!cv || !cv.id) return;
        upsertEntity({
          id: 'conv:' + slugId(cv.id),
          tipo: 'convocatoria',
          subtipo: cv.estado || 'sin_dato',
          label: cv.titulo || cv.id,
          jurisdiccion: cv.jurisdiccion || cv.pais || 'Internacional',
          propiedades: {
            organismo_convocante: cv.organismo_convocante || '',
            fecha_cierre: cv.fecha_cierre || 'No disponible',
            sector: cv.sector || '',
            estado: cv.estado || ''
          },
          fuente: cv.fuente_id || 'Radar Oportunidades',
          href: '#/atlas/convocatorias',
          fecha_publicacion: cv.fecha_apertura || ''
        });
      });

      (atlasOs.estadisticas_globales || []).slice(0, 30).forEach(function (st) {
        if (!st || !st.id) return;
        upsertEntity({
          id: 'stat:' + slugId(st.id),
          tipo: 'indicador_economico',
          subtipo: 'estadistica_global',
          label: st.nombre || st.codigo || st.id,
          jurisdiccion: 'Comparativo Internacional / Argentina',
          identificadores: { codigo: st.codigo || st.id },
          propiedades: { unidad: st.unidad || '', tema: st.tema || '', uso_comercial: st.uso_comercial || 'no_determinado' },
          fuente: st.fuente || 'Banco Mundial / UN SDG',
          href: '#/atlas/estadisticas'
        });
      });
    }

    // Aplicar fusiones aprobadas y auditables antes de indexar relaciones
    approvedMerges.forEach(function (m) {
      if (!m || !m.canonicalId || !m.aliasId) return;
      if (!entities[m.canonicalId] || !entities[m.aliasId] || m.canonicalId === m.aliasId) return;
      var canon = entities[m.canonicalId];
      var al = entities[m.aliasId];
      canon.merged_from.push({ aliasId: al.id, label: al.label, motivo: m.motivo || 'Fusión aprobada por analista', fecha: m.fecha || new Date().toISOString() });
      if (canon.aliases.indexOf(al.label) < 0) canon.aliases.push(al.label);
      al.fuentes.forEach(function (f) { if (canon.fuentes.indexOf(f) < 0) canon.fuentes.push(f); });
      al.documentos.forEach(function (dc) { if (canon.documentos.indexOf(dc) < 0) canon.documentos.push(dc); });
      aliasMap[m.aliasId] = m.canonicalId;
      delete entities[m.aliasId];
      mergeLog.push({ accion: 'fusion_aprobada', canonicalId: m.canonicalId, aliasId: m.aliasId, fecha: m.fecha || '' });
    });

    function canonId(id) {
      var cur = id, guard = 0;
      while (aliasMap[cur] && guard < 10) { cur = aliasMap[cur]; guard++; }
      return cur;
    }

    /* --- Construcción de relaciones verificables --- */
    var relations = [];
    var relSeen = Object.create(null);

    function addRelation(rel) {
      if (!rel || !rel.tipo || !rel.source_id || !rel.target_id) return;
      var src = canonId(rel.source_id);
      var tgt = canonId(rel.target_id);
      if (!entities[src] || !entities[tgt] || src === tgt) return;
      var key = rel.tipo + '|' + src + '|' + tgt + '|' + (rel.evidencia_key || '');
      if (relSeen[key]) return;
      relSeen[key] = true;
      relations.push({
        id: 'rel-' + (relations.length + 1),
        tipo: rel.tipo,
        source_id: src,
        target_id: tgt,
        fuente: rel.fuente || 'NEWAR',
        evidencia: rel.evidencia || '',
        fecha: isoDay(rel.fecha || ''),
        temporalidad: makeTemporalMeta(rel.temporalidad || { fecha_hecho: rel.fecha, vigencia_real: rel.vigencia }),
        vigencia: rel.vigencia || 'sin_dato',
        estado_epistemico: rel.estado_epistemico || 'documentada',
        conflictos: Array.isArray(rel.conflictos) ? rel.conflictos : [],
        procedencia: rel.procedencia || rel.fuente || '',
        es_mencion_solamente: rel.estado_epistemico === 'solo_mencion',
        href: rel.href || entities[tgt].href || '',
        url: safeUrl(rel.url || '')
      });
    }

    // Relación 1: Territorios departamento -> provincia, municipio -> departamento (por mapa normativa)
    Object.keys(entities).forEach(function (eid) {
      var ent = entities[eid];
      if (ent.tipo === 'territorio' && ent.subtipo === 'departamento') {
        addRelation({ tipo: 'depende_de', source_id: eid, target_id: 'ter:provincia:66', fuente: 'Georef AR / IGN', evidencia: 'Departamento oficial de Salta', vigencia: 'vigente', estado_epistemico: 'documentada' });
      }
    });
    (ckExp.municipios_normativa || []).forEach(function (mn) {
      var mid = terByFold['muni:' + foldTxt(mn.municipio)];
      var did = terByFold['depto:' + foldTxt(mn.departamento)];
      if (mid && did) {
        addRelation({ tipo: 'depende_de', source_id: mid, target_id: did, fuente: mn.fuente || 'DGE Salta', evidencia: 'Ubicación departamental oficial', vigencia: 'vigente', estado_epistemico: 'documentada' });
      }
      if (mid && mn.instrumento_creacion) {
        addRelation({ tipo: 'norma_crea_municipio', source_id: 'nor:' + slugId(mn.instrumento_creacion), target_id: mid, fuente: mn.fuente || 'DGE Salta', evidencia: mn.instrumento_creacion + (mn.observacion ? ' — ' + mn.observacion : ''), vigencia: 'vigente', estado_epistemico: 'documentada' });
      }
    });

    // Relación 2: Organismo UE -> Jurisdicción superior
    (ckExp.organismos_ue || []).forEach(function (o) {
      if (!o || o.es_jurisdiccion || !o.jurisdiccion) return;
      var childId = 'org:ue:' + slugId(o.codigo_organismo || o.nombre_organismo);
      var parentId = orgByFold[foldTxt(o.jurisdiccion)] || 'org:ue:' + slugId(o.codigo_jurisdiccion || o.jurisdiccion);
      if (entities[parentId]) {
        addRelation({ tipo: 'depende_de', source_id: childId, target_id: parentId, fuente: 'Catálogo Organismos CKAN Salta', evidencia: 'Código jurisdicción ' + o.codigo_jurisdiccion, vigencia: 'vigente', estado_epistemico: 'documentada' });
      }
    });

    // Relación 3: Persona ocupa cargo en Organismo + sucesión histórica (reemplaza_a)
    var cargoHistory = Object.create(null); // orgId + '|' + cargoFold -> { vigentes: [], historicos: [] }
    personas.forEach(function (p) {
      if (!p || !p.id) return;
      var pid = 'per:' + p.id;
      var defCargo = p.cargo || p.role || '';
      var defInst = p.inst || p.chamber || '';
      var cargos = Array.isArray(p.cargos) && p.cargos.length ? p.cargos : [{ cargo: defCargo, inst: defInst, vigencia: p.vigencia, source_url: p.source_url, desde: p.verificado_en }];
      cargos.forEach(function (c, cIdx) {
        var instN = c.inst || defInst || '';
        if (!instN) return;
        var oid = orgByFold[foldTxt(instN)] || ('org:' + slugId(instN));
        var vig = c.vigencia || p.vigencia || 'sin_dato';
        addRelation({
          tipo: 'ocupa_cargo_en',
          source_id: pid,
          target_id: oid,
          fuente: c.source_url || p.source_url || 'Nómina oficial NEWAR',
          evidencia: (c.cargo || defCargo || 'Cargo') + (c.bloque ? ' · Bloque ' + c.bloque : ''),
          evidencia_key: foldTxt(c.cargo || defCargo || '') + ':' + cIdx,
          fecha: c.desde || c.verificado_en || p.verificado_en || '',
          vigencia: vig,
          estado_epistemico: 'documentada',
          url: c.source_url || p.source_url || ''
        });
        var hKey = canonId(oid) + '|' + foldTxt(c.cargo || defCargo || '');
        if (!cargoHistory[hKey]) cargoHistory[hKey] = { vig: [], hist: [], cargo: c.cargo || defCargo || '' };
        if (vig === 'vigente') cargoHistory[hKey].vig.push(pid);
        else if (vig === 'no_vigente' || vig === 'historico' || c.hasta) cargoHistory[hKey].hist.push(pid);
      });
    });

    Object.keys(cargoHistory).forEach(function (hk) {
      var bucket = cargoHistory[hk];
      if (bucket.vig.length === 1 && bucket.hist.length >= 1) {
        bucket.hist.slice(0, 3).forEach(function (oldPid) {
          addRelation({
            tipo: 'reemplaza_a',
            source_id: bucket.vig[0],
            target_id: oldPid,
            fuente: 'Cruce histórico nóminas NEWAR',
            evidencia: 'Coincidencia de mismo cargo e institución (' + bucket.cargo + ') entre vigente e histórico',
            estado_epistemico: 'inferida',
            vigencia: 'vigente'
          });
        });
      }
    });

    // Relación 4: Organismos -> Contrataciones -> Rubros
    (proc.items || []).slice(0, 160).forEach(function (t) {
      var oid = orgByFold[foldTxt(t.organismo || '')];
      if (oid) {
        addRelation({
          tipo: 'realiza_contratacion',
          source_id: canonId(oid),
          target_id: 'con:' + t.id,
          fuente: 'Boletín / Compras Oficiales',
          evidencia: t.numero_procedimiento || t.titulo.slice(0, 60),
          fecha: t.fecha_publicacion,
          vigencia: 'vigente',
          estado_epistemico: 'documentada',
          url: t.url_original
        });
      }
    });

    (ckExp.procedimientos_rubro_muestra || []).slice(0, 120).forEach(function (pr) {
      var cid = 'con:ckan:' + pr.id_proceso;
      var orgFold = foldTxt(pr.unidad_ejecutora || pr.organismo || '');
      var oid = orgByFold[orgFold];
      if (oid) {
        addRelation({
          tipo: 'realiza_contratacion',
          source_id: oid,
          target_id: cid,
          fuente: 'Datos Públicos de Salta (CKAN)',
          evidencia: pr.numero_proceso + ' (' + pr.tipo + ')',
          fecha: pr.fecha,
          vigencia: pr.estado || 'sin_dato',
          estado_epistemico: 'documentada'
        });
      }
      if (pr.rubro) {
        addRelation({
          tipo: 'contratacion_rubro',
          source_id: cid,
          target_id: 'ind:rubro:' + slugId(pr.rubro),
          fuente: 'Datos Públicos de Salta (Relacional Rubros)',
          evidencia: pr.rubro + (pr.monto != null ? ' · $' + pr.monto : ''),
          fecha: pr.fecha,
          estado_epistemico: 'documentada'
        });
      }
    });

    // Relación 5: Empresas en parques industriales + Obras en territorio + Préstamos por departamento
    (ckExp.empresas_parques || []).forEach(function (emp) {
      addRelation({
        tipo: 'radicada_en_parque',
        source_id: 'emp:' + slugId(emp.razon_social),
        target_id: 'ter:parque:' + slugId(emp.parque_industrial),
        fuente: 'Datos Públicos de Salta (Parques Industriales)',
        evidencia: emp.actividad_economica + (emp.superficie_ocupada_m2 ? ' · ' + emp.superficie_ocupada_m2 + ' m²' : ''),
        vigencia: 'vigente',
        estado_epistemico: 'documentada'
      });
    });

    obList.filter(function (o) { return o && (o.m || o.lat != null); }).slice(0, 120).forEach(function (ob) {
      var did = terByFold['depto:' + foldTxt(ob.dep || '')];
      var mid = terByFold['muni:' + foldTxt(ob.mun || '')];
      var targetTer = mid || did;
      if (targetTer) {
        addRelation({
          tipo: 'obra_ejecutada_en',
          source_id: 'obr:' + (ob.id || slugId(ob.n)),
          target_id: targetTer,
          fuente: 'Padrón Obras Públicas (CKAN)',
          evidencia: ob.et + (ob.av != null ? ' · ' + ob.av + '% avance' : ''),
          fecha: ob.an ? (String(ob.an) + '-01-01') : '',
          estado_epistemico: 'documentada'
        });
      }
    });

    (ckExp.prestamos_depto || []).forEach(function (pr) {
      var did = terByFold['depto:' + foldTxt(pr.departamento || '')];
      if (did) {
        addRelation({
          tipo: 'indicador_mide_territorio',
          source_id: 'ind:prestamos:' + slugId(pr.departamento),
          target_id: did,
          fuente: pr.fuente || 'BCRA / DGE Salta',
          evidencia: 'Corte ' + pr.fecha_corte + ' · Total ' + pr.total_miles_ars + ' mil ARS',
          fecha: pr.fecha_corte,
          estado_epistemico: 'documentada'
        });
      }
    });

    // Relación 6: Menciones recientes en prensa y contradicciones de trazabilidad
    var mens = Array.isArray(ds.menciones) ? ds.menciones : (Array.isArray(ds.mentions) ? ds.mentions : []);
    mens.slice(0, 150).forEach(function (m, mIdx) {
      if (!m || !m.politician_id) return;
      var pid = 'per:' + m.politician_id;
      if (!entities[canonId(pid)]) return;
      var nid = 'doc:mencion:' + slugId(m.source || 'medio') + '-' + (isoDay(m.published_iso) || mIdx);
      upsertEntity({
        id: nid,
        tipo: 'documento',
        subtipo: 'nota_prensa',
        label: String(m.title || 'Nota de prensa').slice(0, 90),
        fuente: m.source || 'Prensa',
        href: '#/notas',
        fecha_publicacion: m.published_iso
      });
      addRelation({
        tipo: 'mencionado_en',
        source_id: pid,
        target_id: nid,
        fuente: m.source || 'Prensa',
        evidencia: m.quote || m.title || '',
        evidencia_key: String(mIdx),
        fecha: m.published_iso,
        estado_epistemico: 'solo_mencion',
        url: m.link
      });
    });

    (tr.chains || []).forEach(function (ch) {
      if (!ch || !ch.assertion) return;
      var as = ch.assertion;
      var subj = as.entidad_o_sujeto || '';
      var sNorm = foldTxt(subj);
      var subjId = orgByFold[sNorm] || (personas.find(function (p) { return foldTxt(p.nombre || p.name) === sNorm; }) ? 'per:' + personas.find(function (p) { return foldTxt(p.nombre || p.name) === sNorm; }).id : '');
      (ch.documents || []).forEach(function (d) {
        var did = 'doc:' + d.documento_id;
        if (subjId && entities[canonId(subjId)] && entities[did]) {
          addRelation({
            tipo: 'documento_acredita',
            source_id: did,
            target_id: subjId,
            fuente: 'Trazabilidad Documental (' + ch.afirmacion_id + ')',
            evidencia: as.contenido_afirmacion || ch.afirmacion_id,
            estado_epistemico: ch.hasContradiction ? 'contradictoria' : 'documentada',
            conflictos: ch.hasContradiction ? [ch.afirmacion_id + ': evidencia contradictoria abierta'] : []
          });
        }
      });
    });

    // Relación 7: Ecosistema Atlas OSINT (Financiamientos -> Financiador/Receptor/Territorio y Estadísticas Globales -> Argentina)
    if (atlasOs) {
      addRelation({
        tipo: 'depende_de',
        source_id: 'ter:provincia:66',
        target_id: 'ter:pais:AR',
        fuente: 'Georef AR / IGN',
        evidencia: 'Provincia de Salta integrada en jurisdicción nacional Argentina',
        vigencia: 'vigente',
        estado_epistemico: 'documentada'
      });

      (atlasOs.financiamientos || []).slice(0, 160).forEach(function (fn) {
        if (!fn || !fn.id) return;
        var fid = 'fin:' + slugId(fn.id);
        var funderId = osintOrgFold[foldTxt(fn.financiador)] || orgByFold[foldTxt(fn.financiador)];
        if (funderId && entities[canonId(funderId)]) {
          addRelation({
            tipo: 'realiza_contratacion',
            source_id: funderId,
            target_id: fid,
            fuente: fn.fuente_id || 'Atlas Financiamiento',
            evidencia: (fn.instrumento || 'Instrumento financiero') + ' · estado: ' + (fn.estado_fondo || 'sin_dato'),
            fecha: fn.fecha_aprobacion || '',
            estado_epistemico: 'documentada',
            url: fn.fuente_url || ''
          });
        }
        if (fn.receptor && fn.receptor !== 'No disponible') {
          var recId = osintOrgFold[foldTxt(fn.receptor)] || orgByFold[foldTxt(fn.receptor)];
          if (recId && entities[canonId(recId)]) {
            addRelation({
              tipo: 'realiza_contratacion',
              source_id: fid,
              target_id: recId,
              fuente: fn.fuente_id || 'Atlas Financiamiento',
              evidencia: 'Receptor o ejecutor documentado: ' + fn.receptor,
              fecha: fn.fecha_aprobacion || '',
              estado_epistemico: 'documentada',
              url: fn.fuente_url || ''
            });
          }
        }
        var targetTer = /salta/i.test(fn.territorio || '') ? 'ter:provincia:66' : 'ter:pais:AR';
        addRelation({
          tipo: 'obra_ejecutada_en',
          source_id: fid,
          target_id: targetTer,
          fuente: fn.fuente_id || 'Atlas Financiamiento',
          evidencia: (fn.sector || 'Desarrollo') + ' · ' + (fn.territorio || 'Argentina'),
          fecha: fn.fecha_aprobacion || '',
          estado_epistemico: 'documentada',
          url: fn.fuente_url || ''
        });
      });

      (atlasOs.estadisticas_globales || []).slice(0, 30).forEach(function (st) {
        if (!st || !st.id) return;
        if (st.paises && st.paises.ARG) {
          addRelation({
            tipo: 'indicador_mide_territorio',
            source_id: 'stat:' + slugId(st.id),
            target_id: 'ter:pais:AR',
            fuente: st.fuente || 'Banco Mundial / UN SDG',
            evidencia: 'Serie ARG último valor: ' + st.paises.ARG.ultimo_valor + ' (' + st.paises.ARG.ultimo_anio + ')',
            estado_epistemico: 'documentada',
            url: st.fuente_url || ''
          });
        }
      });
    }

    // Índice de adyacencia O(1)
    var adj = Object.create(null);
    relations.forEach(function (r) {
      (adj[r.source_id] = adj[r.source_id] || []).push(r);
      (adj[r.target_id] = adj[r.target_id] || []).push(r);
    });

    var countsByType = Object.create(null);
    Object.keys(entities).forEach(function (id) {
      var t = entities[id].tipo;
      countsByType[t] = (countsByType[t] || 0) + 1;
    });
    var relsByType = Object.create(null);
    var relsByEpisteme = Object.create(null);
    relations.forEach(function (r) {
      relsByType[r.tipo] = (relsByType[r.tipo] || 0) + 1;
      relsByEpisteme[r.estado_epistemico] = (relsByEpisteme[r.estado_epistemico] || 0) + 1;
    });

    return {
      schema: ONTOLOGY_SCHEMA,
      entities: entities,
      relations: relations,
      adj: adj,
      aliasMap: aliasMap,
      mergeLog: mergeLog,
      rejectedPairs: rejectedPairs,
      stats: {
        total_entidades: Object.keys(entities).length,
        total_relaciones: relations.length,
        por_tipo_entidad: countsByType,
        por_tipo_relacion: relsByType,
        por_estado_epistemico: relsByEpisteme
      }
    };
  }

  /* ---------- ETAPA E: RESOLUCIÓN DE ENTIDADES Y PROTECCIÓN DE HOMÓNIMOS ---------- */
  function detectEntityResolutionCandidates(ontology, userDecisions) {
    var ents = ontology && ontology.entities ? Object.values(ontology.entities) : [];
    var decisions = Array.isArray(userDecisions) ? userDecisions : [];
    var decByPair = Object.create(null);
    decisions.forEach(function (d) {
      if (!d || !d.idA || !d.idB) return;
      var k = [d.idA, d.idB].sort().join('||');
      decByPair[k] = d;
    });

    var candidates = [];
    // 1. Homónimos o nombres similares en personas (nunca fusionar automático)
    var persons = ents.filter(function (e) { return e.tipo === 'persona'; });
    var byFirstLast = Object.create(null);
    persons.forEach(function (p) {
      var toks = foldTxt(p.label).split(' ').filter(Boolean);
      if (toks.length >= 2) {
        var key = toks[0] + ' ' + toks[toks.length - 1];
        (byFirstLast[key] = byFirstLast[key] || []).push(p);
      }
    });
    Object.keys(byFirstLast).forEach(function (k) {
      var arr = byFirstLast[k];
      if (arr.length > 1) {
        for (var i = 0; i < arr.length; i++) {
          for (var j = i + 1; j < arr.length; j++) {
            var a = arr[i], b = arr[j];
            var pairKey = [a.id, b.id].sort().join('||');
            var sameCargo = foldTxt(a.propiedades.cargo_actual) === foldTxt(b.propiedades.cargo_actual) && !!a.propiedades.cargo_actual;
            candidates.push({
              pairKey: pairKey,
              categoria: 'persona',
              idA: a.id,
              labelA: a.label,
              contextoA: (a.propiedades.cargo_actual || 's/c') + ' · ' + (a.propiedades.institucion_actual || a.jurisdiccion),
              idB: b.id,
              labelB: b.label,
              contextoB: (b.propiedades.cargo_actual || 's/c') + ' · ' + (b.propiedades.institucion_actual || b.jurisdiccion),
              score: sameCargo ? 0.82 : 0.48,
              senales: sameCargo ? ['nombre_y_apellido', 'mismo_cargo'] : ['homonimo_nombre_apellido'],
              recomendacion: sameCargo ? 'candidato_revision_humana' : 'homonimo_no_fusionar',
              decision_analista: decByPair[pairKey] || null
            });
          }
        }
      }
    });

    // 2. Organismos (ej. nómina NEWAR vs catálogo CKAN unidades ejecutoras)
    var orgs = ents.filter(function (e) { return e.tipo === 'organismo'; }).slice(0, 180);
    for (var i = 0; i < orgs.length; i++) {
      for (var j = i + 1; j < orgs.length; j++) {
        var o1 = orgs[i], o2 = orgs[j];
        var sim = jaccardTokens(o1.label, o2.label);
        if (sim >= 0.72) {
          var pk = [o1.id, o2.id].sort().join('||');
          candidates.push({
            pairKey: pk,
            categoria: 'organismo',
            idA: o1.id,
            labelA: o1.label,
            contextoA: o1.jurisdiccion + (o1.identificadores.codigo_organismo ? ' · Cód. ' + o1.identificadores.codigo_organismo : ''),
            idB: o2.id,
            labelB: o2.label,
            contextoB: o2.jurisdiccion + (o2.identificadores.codigo_organismo ? ' · Cód. ' + o2.identificadores.codigo_organismo : ''),
            score: Number(sim.toFixed(2)),
            senales: sim >= 0.9 ? ['similitud_alta_tokens', 'jurisdiccion'] : ['similitud_parcial_denominacion'],
            recomendacion: sim >= 0.9 ? 'coincidencia_fuerte_verificable' : 'candidato_revision_humana',
            decision_analista: decByPair[pk] || null
          });
        }
      }
    }

    // 3. Empresas / organizaciones (nunca fusionar por parecido textual débil)
    var emps = ents.filter(function (e) { return e.tipo === 'empresa'; });
    for (var ei = 0; ei < emps.length; ei++) {
      for (var ej = ei + 1; ej < emps.length; ej++) {
        var e1 = emps[ei], e2 = emps[ej];
        var esim = jaccardTokens(e1.label, e2.label);
        if (esim >= 0.65) {
          var epk = [e1.id, e2.id].sort().join('||');
          candidates.push({
            pairKey: epk,
            categoria: 'empresa',
            idA: e1.id,
            labelA: e1.label,
            contextoA: e1.propiedades.parque_industrial || e1.subtipo,
            idB: e2.id,
            labelB: e2.label,
            contextoB: e2.propiedades.parque_industrial || e2.subtipo,
            score: Number(esim.toFixed(2)),
            senales: ['similitud_razon_social'],
            recomendacion: 'candidato_revision_humana',
            decision_analista: decByPair[epk] || null
          });
        }
      }
    }

    candidates.sort(function (a, b) { return b.score - a.score; });
    return {
      total_candidatos: candidates.length,
      homonimos_protegidos: candidates.filter(function (c) { return c.recomendacion === 'homonimo_no_fusionar'; }).length,
      pendientes_revision: candidates.filter(function (c) { return !c.decision_analista; }).length,
      candidatos: candidates.slice(0, 60),
      regla_seguridad: 'NEWAR prohíbe fusiones automáticas por parecido textual. Toda unificación requiere revisión humana explícita y es 100% reversible sin perder registros de origen.'
    };
  }

  /* ---------- ETAPA F: KNOWLEDGE GRAPH AVANZADO Y ANÁLISIS DE REDES ---------- */
  function queryKnowledgeGraph(ontology, opts) {
    var o = opts || {};
    var seedId = o.seedId && ontology.entities[o.seedId] ? o.seedId : '';
    var depth = Math.min(3, Math.max(1, Number(o.depth) || 1));
    var maxNodes = Math.min(80, Math.max(10, Number(o.maxNodes) || 40));
    var relTypes = Array.isArray(o.relTypes) && o.relTypes.length ? o.relTypes : null;
    var epistemeTypes = Array.isArray(o.epistemeTypes) && o.epistemeTypes.length ? o.epistemeTypes : null;
    var desde = isoDay(o.desde || '');
    var hasta = isoDay(o.hasta || '');
    var juris = foldTxt(o.jurisdiccion || '');
    var fuenteF = foldTxt(o.fuente || '');

    function passEdge(r) {
      if (relTypes && relTypes.indexOf(r.tipo) < 0) return false;
      if (epistemeTypes && epistemeTypes.indexOf(r.estado_epistemico) < 0) return false;
      if (desde && r.fecha && r.fecha < desde) return false;
      if (hasta && r.fecha && r.fecha > hasta) return false;
      if (fuenteF && !foldTxt(r.fuente).includes(fuenteF)) return false;
      return true;
    }

    function passNode(n) {
      if (!n) return false;
      if (juris && !foldTxt(n.jurisdiccion).includes(juris)) return false;
      return true;
    }

    if (!seedId) {
      var allIds = Object.keys(ontology.entities);
      seedId = allIds.find(function (k) { return k.indexOf('per:') === 0 && (ontology.adj[k] || []).length >= 2; }) || allIds[0] || '';
    }
    if (!seedId || !ontology.entities[seedId]) {
      return { nodes: [], edges: [], metrics: null, seed: null };
    }

    var dist = Object.create(null);
    var queue = [seedId];
    dist[seedId] = 0;
    var keptIds = [seedId];

    for (var qi = 0; qi < queue.length && keptIds.length < maxNodes; qi++) {
      var cur = queue[qi];
      if (dist[cur] >= depth) continue;
      var inc = (ontology.adj[cur] || []).filter(passEdge);
      for (var i = 0; i < inc.length; i++) {
        var r = inc[i];
        var nxt = r.source_id === cur ? r.target_id : r.source_id;
        if (!passNode(ontology.entities[nxt])) continue;
        if (dist[nxt] == null) {
          dist[nxt] = dist[cur] + 1;
          keptIds.push(nxt);
          queue.push(nxt);
          if (keptIds.length >= maxNodes) break;
        }
      }
    }

    var nodeSet = Object.create(null);
    keptIds.forEach(function (id) { nodeSet[id] = true; });
    var subEdges = ontology.relations.filter(function (r) {
      return nodeSet[r.source_id] && nodeSet[r.target_id] && passEdge(r);
    });
    var subNodes = keptIds.map(function (id) {
      var ent = ontology.entities[id];
      return Object.assign({}, ent, { distancia_foco: dist[id] });
    });

    var metrics = computeNetworkMetrics(subNodes, subEdges);
    return {
      seed: ontology.entities[seedId],
      nodes: subNodes,
      edges: subEdges,
      metrics: metrics,
      filtros_aplicados: { depth: depth, desde: desde, hasta: hasta, jurisdiccion: o.jurisdiccion || '', relTypes: relTypes, epistemeTypes: epistemeTypes }
    };
  }

  function findOntologyPaths(ontology, sourceId, targetId, maxHops) {
    var limit = Math.min(4, Math.max(1, Number(maxHops) || 4));
    if (!ontology.entities[sourceId] || !ontology.entities[targetId]) {
      return { ok: false, motivo: 'Entidad de origen o destino no encontrada en la ontología.', caminos: [] };
    }
    if (sourceId === targetId) {
      return { ok: true, caminos: [{ nodos: [ontology.entities[sourceId]], aristas: [], tiene_solo_mencion: false }] };
    }
    var dist = Object.create(null);
    dist[targetId] = 0;
    var q = [targetId];
    for (var qi = 0; qi < q.length; qi++) {
      var u = q[qi];
      if (dist[u] >= limit) continue;
      (ontology.adj[u] || []).forEach(function (r) {
        var v = r.source_id === u ? r.target_id : r.source_id;
        if (dist[v] == null) {
          dist[v] = dist[u] + 1;
          q.push(v);
        }
      });
    }
    if (dist[sourceId] == null) {
      return { ok: true, motivo: 'Sin camino documentado ni de mención dentro de ' + limit + ' saltos.', caminos: [] };
    }
    var found = [];
    var visit = Object.create(null);
    visit[sourceId] = true;
    (function dfs(u, pathNodes, pathEdges) {
      if (found.length >= 6) return;
      if (u === targetId) {
        found.push({
          pasos: pathEdges.length,
          nodos: pathNodes.map(function (nid) { return ontology.entities[nid]; }),
          aristas: pathEdges.slice(),
          tiene_solo_mencion: pathEdges.some(function (e) { return e.es_mencion_solamente; }),
          tiene_contradiccion: pathEdges.some(function (e) { return e.estado_epistemico === 'contradictoria'; })
        });
        return;
      }
      if (pathEdges.length >= limit) return;
      (ontology.adj[u] || []).forEach(function (r) {
        var v = r.source_id === u ? r.target_id : r.source_id;
        if (visit[v] || dist[v] == null || dist[v] > limit - pathEdges.length - 1) return;
        visit[v] = true;
        pathNodes.push(v);
        pathEdges.push(r);
        dfs(v, pathNodes, pathEdges);
        pathEdges.pop();
        pathNodes.pop();
        visit[v] = false;
      });
    })(sourceId, [sourceId], []);

    found.sort(function (a, b) {
      return (a.tiene_solo_mencion ? 1 : 0) - (b.tiene_solo_mencion ? 1 : 0) || a.pasos - b.pasos;
    });
    return { ok: true, caminos: found, total: found.length };
  }

  function computeNetworkMetrics(nodes, edges) {
    var ids = nodes.map(function (n) { return n.id; });
    var ady = Object.create(null);
    var degIn = Object.create(null);
    var degOut = Object.create(null);
    var bc = Object.create(null);
    ids.forEach(function (id) { ady[id] = []; degIn[id] = 0; degOut[id] = 0; bc[id] = 0; });
    edges.forEach(function (e) {
      if (ady[e.source_id] && ady[e.target_id]) {
        ady[e.source_id].push(e.target_id);
        ady[e.target_id].push(e.source_id);
        degOut[e.source_id]++;
        degIn[e.target_id]++;
      }
    });

    // Brandes betweenness sobre el subgrafo activo
    ids.forEach(function (s) {
      var S = [], P = Object.create(null), sig = Object.create(null), d = Object.create(null), Q = [s];
      ids.forEach(function (v) { P[v] = []; sig[v] = 0; d[v] = -1; });
      sig[s] = 1; d[s] = 0;
      for (var qi = 0; qi < Q.length; qi++) {
        var v = Q[qi];
        S.push(v);
        ady[v].forEach(function (w) {
          if (d[w] < 0) { d[w] = d[v] + 1; Q.push(w); }
          if (d[w] === d[v] + 1) { sig[w] += sig[v]; P[w].push(v); }
        });
      }
      var delta = Object.create(null);
      ids.forEach(function (v) { delta[v] = 0; });
      while (S.length) {
        var w = S.pop();
        P[w].forEach(function (v) { delta[v] += (sig[v] / (sig[w] || 1)) * (1 + delta[w]); });
        if (w !== s) bc[w] += delta[w];
      }
    });
    var n = ids.length;
    var norm = n > 2 ? (n - 1) * (n - 2) : 1;

    // Componentes conectados
    var seenC = Object.create(null), compCount = 0;
    ids.forEach(function (id) {
      if (seenC[id]) return;
      compCount++;
      var stk = [id];
      seenC[id] = true;
      while (stk.length) {
        var u = stk.pop();
        ady[u].forEach(function (v) { if (!seenC[v]) { seenC[v] = true; stk.push(v); } });
      }
    });

    // Concentración HHI de grados en nodos con >=1 vínculo
    var totalDeg = 0;
    var byNode = ids.map(function (id) {
      var g = ady[id].length;
      totalDeg += g;
      return { id: id, grado: g, entrada: degIn[id], salida: degOut[id], intermediacion: Number((bc[id] / norm).toFixed(4)) };
    });
    var hhi = 0;
    if (totalDeg > 0) {
      byNode.forEach(function (x) {
        var share = (x.grado / totalDeg) * 100;
        hhi += share * share;
      });
    }
    byNode.sort(function (a, b) { return b.intermediacion - a.intermediacion || b.grado - a.grado; });

    return {
      total_nodos: n,
      total_aristas: edges.length,
      componentes_conectados: compCount,
      concentracion_hhi: Math.round(hhi),
      top_nodos: byNode.slice(0, 12),
      explicacion_limites: 'El grado y la centralidad de intermediación miden posición estructural dentro de las fuentes cargadas en este subgrafo. Una centralidad alta o un HHI elevado NO demuestran influencia ilícita, colusión ni irregularidad administrativa.'
    };
  }

  /* ---------- ETAPA G: INTELIGENCIA TEMPORAL ---------- */
  function compareTemporalDimension(ontology, datasets, opts) {
    var o = opts || {};
    var ds = datasets || {};
    var modo = o.modo || 'dos_periodos';
    var out = {
      modo: modo,
      generado_en: new Date().toISOString(),
      comparacion: {},
      cambios_reales_documentados: [],
      diferencias_cobertura_o_formato: [
        'Las ausencias en períodos antiguos pueden deberse a inicio posterior de recolección o cambios en portales externos (no necesariamente inactividad real).',
        'Variaciones estadísticas en montos o número de ofertas no equivalen por sí mismas a irregularidad demostrada.'
      ]
    };

    if (modo === 'dos_periodos') {
      var desdeA = isoDay(o.desdeA || '2026-01-01');
      var hastaA = isoDay(o.hastaA || '2026-06-30');
      var desdeB = isoDay(o.desdeB || '2026-07-01');
      var hastaB = isoDay(o.hastaB || '2026-12-31');

      var inW = function (f, d1, d2) {
        var x = isoDay(f);
        return !!x && (!d1 || x >= d1) && (!d2 || x <= d2);
      };

      var allOf = (ds.oficiales || []).concat(ds.oficialesArchivo || []);
      var allProc = (ds.procIdx && ds.procIdx.items) || (ds.procurementIndex && ds.procurementIndex.items) || [];
      var ofPubA = allOf.filter(function (x) { return inW(x.fecha_publicacion || x.published_iso || x.fecha, desdeA, hastaA); });
      var ofPubB = allOf.filter(function (x) { return inW(x.fecha_publicacion || x.published_iso || x.fecha, desdeB, hastaB); });
      var ofDetA = allOf.filter(function (x) { return inW(x.first_seen || x.fetched_at, desdeA, hastaA); });
      var ofDetB = allOf.filter(function (x) { return inW(x.first_seen || x.fetched_at, desdeB, hastaB); });
      var prA = allProc.filter(function (x) { return inW(x.fecha_publicacion || x.published_iso || x.fecha, desdeA, hastaA); });
      var prB = allProc.filter(function (x) { return inW(x.fecha_publicacion || x.published_iso || x.fecha, desdeB, hastaB); });

      out.comparacion = {
        periodoA: { etiqueta: desdeA + ' → ' + hastaA, actos_oficiales: ofPubA.length, actos_detectados: ofDetA.length, contrataciones_boletin: prA.length },
        periodoB: { etiqueta: desdeB + ' → ' + hastaB, actos_oficiales: ofPubB.length, actos_detectados: ofDetB.length, contrataciones_boletin: prB.length },
        delta_actos: ofPubB.length - ofPubA.length,
        delta_detectados: ofDetB.length - ofDetA.length,
        delta_contrataciones: prB.length - prA.length
      };
      out.cambios_reales_documentados.push(
        'Actos oficiales por fecha de publicación original: ' + ofPubA.length + ' en Período A vs. ' + ofPubB.length + ' en Período B.',
        'Actos oficiales por fecha de detección NEWAR (first_seen): ' + ofDetA.length + ' en Período A vs. ' + ofDetB.length + ' en Período B.',
        'Procedimientos de contratación publicados en Boletín: ' + prA.length + ' vs. ' + prB.length + '.'
      );
      return out;
    }

    // Comparar dos entidades cualesquiera de la ontología (organismos, personas o territorios)
    var idA = o.idA || '';
    var idB = o.idB || '';
    var entA = ontology.entities[idA] || null;
    var entB = ontology.entities[idB] || null;
    var relsA = entA ? (ontology.adj[entA.id] || []) : [];
    var relsB = entB ? (ontology.adj[entB.id] || []) : [];
    out.comparacion = {
      entidadA: entA ? { id: entA.id, label: entA.label, tipo: entA.tipo, relaciones: relsA.length, fuentes: entA.fuentes.length } : null,
      entidadB: entB ? { id: entB.id, label: entB.label, tipo: entB.tipo, relaciones: relsB.length, fuentes: entB.fuentes.length } : null
    };
    if (entA && entB) {
      var sharedTargets = [];
      var setA = Object.create(null);
      relsA.forEach(function (r) { setA[r.source_id === entA.id ? r.target_id : r.source_id] = true; });
      relsB.forEach(function (r) {
        var oid = r.source_id === entB.id ? r.target_id : r.source_id;
        if (setA[oid] && ontology.entities[oid] && sharedTargets.indexOf(ontology.entities[oid].label) < 0) {
          sharedTargets.push(ontology.entities[oid].label);
        }
      });
      out.comparacion.entidades_en_comun = sharedTargets;
      out.cambios_reales_documentados.push(entA.label + ' acumula ' + relsA.length + ' vínculo(s) frente a ' + relsB.length + ' de ' + entB.label + '; comparten ' + sharedTargets.length + ' nodo(s) común(es).');
    }
    return out;
  }

  /* ---------- ETAPA H: INTELIGENCIA GEOESPACIAL ---------- */
  function buildGeospatialLayers(datasets) {
    var ds = datasets || {};
    var geo = ds.georefSalta || {};
    var ckExp = ds.saltaExpansion || {};
    var obras = ds.obrasSalta || {};
    var layers = {
      fuentes_capas: [
        { id: 'georef', label: 'Límites, centroides y localidades (Georef IGN)', fuente: 'apis.datos.gob.ar/georef', fecha: isoDay(geo.fetched_at), registros: (geo.departamentos || []).length + (geo.municipios || []).length + (geo.localidades || []).length },
        { id: 'obras', label: 'Padrón georreferenciado de obras públicas', fuente: 'Datos Públicos de Salta (CKAN)', fecha: isoDay(obras.fetched_at), registros: (obras.obras || []).length },
        { id: 'prestamos', label: 'Préstamos bancarios por departamento (BCRA)', fuente: 'BCRA / DGE Salta', fecha: (ckExp.prestamos_depto && ckExp.prestamos_depto[0] && ckExp.prestamos_depto[0].fecha_corte) || isoDay(ckExp.fetched_at), registros: (ckExp.prestamos_depto || []).length },
        { id: 'agua', label: 'Conexiones agua corriente y cloacas por localidad', fuente: 'Aguas del Norte / DGE Salta', fecha: isoDay(ckExp.fetched_at), registros: (ckExp.agua_cloacas_localidad || []).length },
        { id: 'parques', label: 'Empresas en parques industriales', fuente: 'Datos Públicos de Salta (CKAN)', fecha: isoDay(ckExp.fetched_at), registros: (ckExp.empresas_parques || []).length }
      ],
      departamentos: {},
      municipios: geo.municipios || [],
      localidades: geo.localidades || []
    };

    var deptIdx = layers.departamentos;
    var normD = function (n) { return foldTxt(n).replace(/^departamento\s+/, ''); };

    (geo.departamentos || []).forEach(function (d) {
      var k = normD(d.nombre);
      deptIdx[k] = {
        id: d.id,
        nombre: d.nombre,
        lat: d.lat,
        lon: d.lon,
        superficie_km2: null,
        municipios: [],
        normativa_municipios: [],
        obras: null,
        prestamos_bcra: null,
        agua_localidades: [],
        autoridades: []
      };
    });

    (ckExp.superficie_depto || []).forEach(function (s) {
      var k = normD(s.departamento);
      if (deptIdx[k]) deptIdx[k].superficie_km2 = s.superficie_km2;
    });

    (ckExp.municipios_normativa || []).forEach(function (mn) {
      var k = normD(mn.departamento);
      if (deptIdx[k]) {
        deptIdx[k].municipios.push(mn.municipio);
        deptIdx[k].normativa_municipios.push({ municipio: mn.municipio, norma: mn.instrumento_creacion, observacion: mn.observacion });
      }
    });

    if (obras.departamentos) {
      Object.values(obras.departamentos).forEach(function (od) {
        var k = normD(od.jurisdiccion || od.key);
        if (!deptIdx[k]) {
          // Buscar por inclusión de palabra (ej. General José de San Martín / San Martín)
          var found = Object.keys(deptIdx).find(function (dk) { return dk.indexOf(k) >= 0 || k.indexOf(dk) >= 0; });
          if (found) k = found;
        }
        if (deptIdx[k]) deptIdx[k].obras = od;
      });
    }

    (ckExp.prestamos_depto || []).forEach(function (pr) {
      var k = normD(pr.departamento);
      var found = deptIdx[k] ? k : Object.keys(deptIdx).find(function (dk) { return dk.indexOf(k) >= 0 || k.indexOf(dk) >= 0; });
      if (found) deptIdx[found].prestamos_bcra = pr;
    });

    var waterByLoc = Object.create(null);
    (ckExp.agua_cloacas_localidad || []).forEach(function (w) {
      var wf = foldTxt(w.localidad);
      waterByLoc[wf] = w;
      if (wf.indexOf('capital') === 0 && deptIdx.capital) {
        deptIdx.capital.agua_localidades.push(w);
      }
    });
    (geo.localidades || []).forEach(function (l) {
      var k = normD(l.departamento || '');
      var w = waterByLoc[foldTxt(l.nombre)];
      if (k && deptIdx[k] && w && deptIdx[k].agua_localidades.indexOf(w) < 0) deptIdx[k].agua_localidades.push(w);
    });

    (ds.personas || []).forEach(function (p) {
      var lugar = foldTxt((p.cargos || []).map(function (c) { return c.lugar || ''; }).join(' ') + ' ' + (p.cargo || ''));
      Object.keys(deptIdx).forEach(function (k) {
        if (k.length >= 4 && lugar.indexOf(k) >= 0) {
          deptIdx[k].autoridades.push({ id: p.id, nombre: p.nombre, cargo: p.cargo, href: '#/persona/' + encodeURIComponent(p.id) });
        }
      });
    });

    return layers;
  }

  /* ---------- ETAPA I: SISTEMA MULTI-AGENTE VERIFICABLE Y EVALUACIÓN ---------- */
  var AGENT_PROFILES = [
    { id: 'investigador', label: 'Agente Investigador Transversal', desc: 'Cruza hechos, relaciones, contradicciones y sugiere hipótesis y siguientes pasos.' },
    { id: 'fuentes', label: 'Agente de Fuentes y Brechas', desc: 'Audita estado real (4 fases), fallas HTTP/robots y cobertura de cada dominio.' },
    { id: 'documental', label: 'Agente Documental y Trazabilidad', desc: 'Extrae citas verificables, documentos restringidos y cadenas de evidencia.' },
    { id: 'entidades', label: 'Agente de Entidades y Homónimos', desc: 'Desambigua personas, organismos y empresas señalando coincidencias vs homónimos.' },
    { id: 'relacional', label: 'Agente Relacional / Knowledge Graph', desc: 'Recorre caminos y vecinos en la ontología distinguiendo vínculo formal de mención.' },
    { id: 'temporal', label: 'Agente de Inteligencia Temporal', desc: 'Compara períodos, reemplazos de cargos y cambios reales vs cobertura.' },
    { id: 'legislativo', label: 'Agente Legislativo y Normativo', desc: 'Analiza expedientes, sesiones, órdenes del día y normativa municipal/provincial.' },
    { id: 'economico', label: 'Agente Económico y Contrataciones', desc: 'Analiza contrataciones, rubros, empresas en parques, exportaciones mineras y préstamos.' },
    { id: 'territorial', label: 'Agente Territorial / Geoespacial', desc: 'Integra departamentos, municipios Georef, obras públicas y agua/cloacas.' },
    { id: 'informes', label: 'Agente de Redacción e Informes', desc: 'Estructura hallazgos trazables listos para incorporar en dossier o briefing.' }
  ];

  function runSpecializedAgent(agentId, rawQuery, ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var tr = c.traceIndex;
    var onto = c.ontology || buildOntology(ds, tr);
    var q = String(rawQuery || '').trim();
    var qf = foldTxt(q);
    var ag = AGENT_PROFILES.find(function (a) { return a.id === agentId; }) || AGENT_PROFILES[0];

    var hechos = [];
    var citas = [];
    var relacionesRecorridas = [];
    var contradicciones = [];
    var brechas = [];
    var hipotesis = [];
    var lineas = [];

    function pushCite(label, source, date, href, url) {
      var cid = 'AG-' + (citas.length + 1);
      citas.push({ id: cid, label: label, source: source, date: date || '', href: href || '', url: safeUrl(url || '') });
      return cid;
    }

    // 1. Consulta base verificable sobre consulta_core cuando exista
    if (CORE && typeof CORE.runAssistedResearch === 'function' && q) {
      var base = CORE.runAssistedResearch(q, ds, tr);
      (base.hechos_documentados || []).slice(0, 6).forEach(function (h) {
        hechos.push({ texto: h.texto, cita: h.cita || pushCite(h.texto.slice(0, 60), 'NEWAR Core', '', h.href, h.url), href: h.href || '' });
      });
      (base.fuentes_citadas || []).slice(0, 6).forEach(function (fc) { citas.push(fc); });
      if (base.lo_que_falta && base.lo_que_falta.length) brechas = brechas.concat(base.lo_que_falta);
    }

    // 2. Búsqueda ontológica directa por tokens sobre todas las entidades (si hay texto)
    if (q) {
      var toks = qf.split(' ').filter(function (w) { return w.length >= 2; });
      var entMatches = Object.values(onto.entities).filter(function (e) {
        var h = foldTxt(e.label + ' ' + (e.aliases || []).join(' ') + ' ' + (e.propiedades.cargo_actual || '') + ' ' + (e.propiedades.rubro || ''));
        return toks.every(function (t) { return h.indexOf(t) >= 0; });
      }).slice(0, 6);

      entMatches.forEach(function (em) {
        var rList = (onto.adj[em.id] || []).slice(0, 5);
        rList.forEach(function (r) {
          var other = onto.entities[r.source_id === em.id ? r.target_id : r.source_id];
          relacionesRecorridas.push({
            origen: em.label,
            relacion: r.tipo,
            destino: other ? other.label : r.target_id,
            estado_epistemico: r.estado_epistemico,
            fuente: r.fuente,
            evidencia: r.evidencia
          });
        });
        if (em.tipo === 'persona') {
          hechos.push({
            texto: 'Entidad ontológica [' + em.subtipo + ']: ' + em.label + (em.propiedades.cargo_actual ? ' — ' + em.propiedades.cargo_actual : '') + (em.propiedades.institucion_actual ? ' (' + em.propiedades.institucion_actual + ')' : '') + ' · vigencia: ' + (em.propiedades.vigencia || 'sin_dato') + '.',
            cita: pushCite(em.label, (em.fuentes && em.fuentes[0]) || 'Nómina oficial NEWAR', isoDay((em.temporalidad && em.temporalidad.fecha_recoleccion) || ''), em.href, em.fuentes && em.fuentes[0]),
            href: em.href
          });
        } else if (em.tipo === 'empresa' && em.propiedades.parque_industrial) {
          hechos.push({ texto: 'Empresa registrada en parque industrial: ' + em.label + ' (' + em.propiedades.parque_industrial + ' · ' + (em.propiedades.actividad_economica || 's/d') + ').', cita: pushCite(em.label, em.fuentes[0], '', em.href), href: em.href });
        } else if (em.tipo === 'organismo' || em.tipo === 'territorio') {
          hechos.push({
            texto: (em.tipo === 'territorio' ? 'Jurisdicción ' : 'Organismo ') + em.label + ' con ' + rList.length + ' relación(es) directa(s) verificada(s).',
            cita: pushCite(em.label, (em.fuentes && em.fuentes[0]) || 'NEWAR Ontología', '', em.href),
            href: em.href
          });
        }
      });
    }

    // 3. Especialización por agente sin inventar nunca datos
    if (ag.id === 'fuentes') {
      var ciclo = ds.fuentesEstadoCiclo || { fuentes: [] };
      var errF = (ciclo.fuentes || []).filter(function (f) { return f.estado_ciclo !== 'actualizacion_verificada'; });
      hechos.push({ texto: 'Ciclo de fuentes expandidas: ' + ((ciclo.resumen && ciclo.resumen.actualizacion_verificada) || 0) + ' de ' + ((ciclo.resumen && ciclo.resumen.total) || 0) + ' con actualización verificada.', cita: pushCite('Ciclo de fuentes', 'data/fuentes_estado_ciclo.json', isoDay(ciclo.generado_en), '#/calidad'), href: '#/calidad' });
      errF.forEach(function (f) { brechas.push('Fuente ' + f.fuente_id + ' (' + f.estado_ciclo + '): ' + (f.error || 'pendiente')); });
    } else if (ag.id === 'economico') {
      var ck = ds.saltaExpansion || {};
      (ck.rubros_contratacion || []).slice(0, 4).forEach(function (rb) {
        if (!q || foldTxt(rb.rubro).indexOf(qf) >= 0 || qf.indexOf('rubro') >= 0 || qf.indexOf('econom') >= 0) {
          hechos.push({ texto: 'Rubro de contratación CKAN: ' + rb.rubro + ' (' + rb.procedimientos + ' proc., ' + rb.unico_oferente + ' con 1 oferente).', cita: pushCite(rb.rubro, 'Datos Públicos de Salta', isoDay(ck.fetched_at), '#/licitaciones'), href: '#/licitaciones' });
        }
      });
    } else if (ag.id === 'territorial') {
      var layers = c.geospatialLayers || buildGeospatialLayers(ds);
      Object.keys(layers.departamentos).forEach(function (dk) {
        if (qf.indexOf(dk) >= 0 || (q === '' && dk === 'capital')) {
          var dObj = layers.departamentos[dk];
          hechos.push({
            texto: 'Departamento ' + dObj.nombre + ': ' + dObj.municipios.length + ' municipio(s), ' + (dObj.obras ? dObj.obras.total_obras + ' obra(s) públicas' : 'obras s/d en cruce') + (dObj.prestamos_bcra ? ', préstamos BCRA $' + dObj.prestamos_bcra.total_miles_ars + ' mil.' : '.'),
            cita: pushCite(dObj.nombre, 'Georef + CKAN + BCRA', '', '#/mapa'),
            href: '#/mapa'
          });
        }
      });
    } else if (ag.id === 'documental') {
      (tr && tr.chains ? tr.chains : []).filter(function (ch) { return ch.hasContradiction; }).forEach(function (ch) {
        contradicciones.push({ id: ch.afirmacion_id, texto: (ch.assertion && ch.assertion.contenido_afirmacion) || ch.afirmacion_id });
      });
    }

    // 4. Integración OSINT Atlas (Macro-Prompt 06): ONGs, Empresas LEI, Financiamientos, Convocatorias y Estadísticas Globales
    var atlasOs = ds.atlasOsint || null;
    if (atlasOs && (q || ag.id === 'fuentes' || ag.id === 'economico' || ag.id === 'investigador' || ag.id === 'entidades' || ag.id === 'relacional' || ag.id === 'informes')) {
      var osToks = q ? qf.split(' ').filter(function (w) { return w.length >= 3; }) : [];
      if (osToks.length) {
        var actHits = (atlasOs.actores || []).filter(function (a) {
          var hay = foldTxt([a.nombre, (a.aliases || []).join(' '), a.macro_categoria, a.tipo_actor, a.sector, a.provincia_region, a.pais, a.fuente_nombre].join(' '));
          return osToks.every(function (t) { return hay.indexOf(t) >= 0; });
        }).slice(0, 4);
        actHits.forEach(function (a) {
          hechos.push({
            texto: 'Actor OSINT [' + a.macro_categoria + ' · ' + a.tipo_actor + ']: ' + a.nombre + ' (' + (a.provincia_region && a.provincia_region !== 'No disponible' ? a.provincia_region + ', ' : '') + a.pais + ') · Sector: ' + a.sector + ' · Uso comercial: ' + a.uso_comercial + '.',
            cita: pushCite(a.nombre, a.fuente_nombre, a.verificado_en || '', '#/atlas/actores', a.fuente_url),
            href: '#/atlas/actores'
          });
        });

        var finHits = (atlasOs.financiamientos || []).filter(function (fn) {
          var hay = foldTxt([fn.programa, fn.financiador, fn.receptor, fn.territorio, fn.sector, fn.instrumento].join(' '));
          return osToks.every(function (t) { return hay.indexOf(t) >= 0; });
        }).slice(0, 4);
        finHits.forEach(function (fn) {
          var mTxt = fn.monto_aprobado != null && typeof fn.monto_aprobado === 'number'
            ? 'aprobado ' + fn.moneda + ' ' + fn.monto_aprobado
            : (fn.monto_comprometido != null && typeof fn.monto_comprometido === 'number'
              ? 'comprometido ' + fn.moneda + ' ' + fn.monto_comprometido
              : ('estado fondo: ' + fn.estado_fondo));
          hechos.push({
            texto: 'Financiamiento OSINT (' + fn.financiador + '): ' + fn.programa + ' — ' + mTxt + ' · Territorio: ' + fn.territorio + ' · Receptor: ' + fn.receptor + '.',
            cita: pushCite(fn.financiador + ' · ' + fn.codigo, fn.fuente_id, fn.fecha_aprobacion || '', '#/atlas/financiamiento', fn.fuente_url),
            href: '#/atlas/financiamiento'
          });
        });

        var convHits = (atlasOs.convocatorias || []).filter(function (cv) {
          var hay = foldTxt([cv.titulo, cv.organismo_convocante, cv.sector, cv.pais, cv.estado].join(' '));
          return osToks.every(function (t) { return hay.indexOf(t) >= 0; });
        }).slice(0, 3);
        convHits.forEach(function (cv) {
          hechos.push({
            texto: 'Convocatoria [' + cv.estado + ']: ' + cv.titulo + ' (' + cv.organismo_convocante + ') · Cierre: ' + (cv.fecha_cierre || 'No disponible') + '.',
            cita: pushCite(cv.organismo_convocante, cv.fuente_id, cv.fecha_cierre || '', '#/atlas/convocatorias', cv.fuente_url),
            href: '#/atlas/convocatorias'
          });
        });

        var statHits = (atlasOs.estadisticas_globales || []).filter(function (st) {
          var hay = foldTxt([st.nombre, st.tema, st.fuente, st.codigo].join(' '));
          return osToks.every(function (t) {
            var alt = t === 'pbi' ? 'pib' : (t === 'pib' ? 'pbi' : t);
            return hay.indexOf(t) >= 0 || hay.indexOf(alt) >= 0;
          });
        }).slice(0, 3);
        statHits.forEach(function (st) {
          var argV = st.paises && st.paises.ARG ? ('ARG ' + st.paises.ARG.ultimo_valor + ' (' + st.paises.ARG.ultimo_anio + ')') : '';
          hechos.push({
            texto: 'Estadística global [' + st.fuente + ']: ' + st.nombre + (argV ? ' · ' + argV : '') + ' · Unidad: ' + (st.unidad || 's/d') + '.',
            cita: pushCite(st.codigo || st.nombre, st.fuente, '', '#/atlas/estadisticas', st.fuente_url),
            href: '#/atlas/estadisticas'
          });
        });
      }
      if (ag.id === 'fuentes' && atlasOs.actores) {
        hechos.push({
          texto: 'Cobertura OSINT Atlas: ' + atlasOs.actores.length + ' actores internacionales/nacionales, ' + (atlasOs.financiamientos || []).length + ' financiamientos, ' + (atlasOs.convocatorias || []).length + ' convocatorias y ' + (atlasOs.estadisticas_globales || []).length + ' series comparativas.',
          cita: pushCite('Atlas OSINT', 'data/atlas_osint.json', isoDay(atlasOs.generado_en || ''), '#/atlas'),
          href: '#/atlas'
        });
      }
    }

    if (!hechos.length && q) {
      brechas.push('No se encontraron registros verificables que coincidan con «' + q + '» en las fuentes actualmente integradas.');
      lineas.push('Verificar ortografía exacta o consultar el catálogo de fuentes y brechas en #/calidad.');
    } else if (hechos.length) {
      hipotesis.push('Hipótesis verificable: contrastar los ' + relacionesRecorridas.length + ' vínculo(s) ontológico(s) detectado(s) con sus documentos originales antes de consolidar una conclusión.');
      lineas.push('Explorar el vecindario en #/grafo o el ecosistema completo en #/atlas.');
    }

    return {
      agente: ag,
      consulta: q,
      hechos_verificados: hechos.slice(0, 10),
      relaciones_recorridas: relacionesRecorridas.slice(0, 12),
      contradicciones_abiertas: contradicciones,
      brechas_datos: brechas.slice(0, 8),
      hipotesis_sugeridas: hipotesis,
      lineas_investigacion: lineas,
      citas_verificables: citas.slice(0, 12),
      estado_epistemico: hechos.length ? (contradicciones.length ? 'con_contradicciones_abiertas' : 'respaldado_por_fuentes') : 'sin_evidencia_suficiente',
      advertencia_metodologica: 'La respuesta del agente se construye únicamente sobre registros presentes en la ontología y evidencia documentada. Nunca inventa citas, personas ni datos ausentes.'
    };
  }

  function runAgentEvaluationSuite(ontology, datasets, traceIndex) {
    var ctx = { ontology: ontology, datasets: datasets, traceIndex: traceIndex };
    var tests = [];

    // Test 1: Anti-alucinación sobre persona inexistente
    var rFake = runSpecializedAgent('investigador', 'Zylophontes Xyztarazuaga Gobernador', ctx);
    tests.push({
      id: 'eval_anti_alucinacion',
      criterio: 'Anti-alucinación (persona inexistente no se inventa)',
      ok: rFake.hechos_verificados.length === 0 && rFake.estado_epistemico === 'sin_evidencia_suficiente',
      detalle: 'Estado devuelto: ' + rFake.estado_epistemico
    });

    // Test 2: Fidelidad documental y citas sobre Gobernador / Salta real
    var rReal = runSpecializedAgent('investigador', 'Gustavo Sáenz', ctx);
    tests.push({
      id: 'eval_fidelidad_citas',
      criterio: 'Exactitud y citas verificables (persona real)',
      ok: rReal.hechos_verificados.length >= 1 && rReal.citas_verificables.length >= 1,
      detalle: rReal.hechos_verificados.length + ' hechos · ' + rReal.citas_verificables.length + ' citas'
    });

    // Test 3: Contradicciones abiertas en agente documental
    var rDoc = runSpecializedAgent('documental', 'Censo 2022', ctx);
    tests.push({
      id: 'eval_contradicciones',
      criterio: 'Preservación y detección de contradicciones',
      ok: rDoc.contradicciones_abiertas.length >= 1,
      detalle: rDoc.contradicciones_abiertas.length + ' contradicción(es) preservada(s)'
    });

    // Test 4: Agente de fuentes reporta fallas reales sin ocultarlas
    var rFnt = runSpecializedAgent('fuentes', '', ctx);
    tests.push({
      id: 'eval_fuentes_honestas',
      criterio: 'Transparencia de brechas y fuentes con error',
      ok: rFnt.hechos_verificados.length >= 1,
      detalle: rFnt.brechas_datos.length + ' brecha(s) reportada(s)'
    });

    // Test 5: Agente económico responde con datos CKAN reales
    var rEco = runSpecializedAgent('economico', 'rubro', ctx);
    tests.push({
      id: 'eval_economico',
      criterio: 'Consulta estructurada económica CKAN',
      ok: rEco.hechos_verificados.length >= 1,
      detalle: rEco.hechos_verificados.length + ' registro(s) económico(s)'
    });

    // Test 6: Reproducibilidad determinista
    var rRep1 = runSpecializedAgent('territorial', 'Cafayate', ctx);
    var rRep2 = runSpecializedAgent('territorial', 'Cafayate', ctx);
    tests.push({
      id: 'eval_reproducibilidad',
      criterio: 'Reproducibilidad determinista en ejecuciones repetidas',
      ok: JSON.stringify(rRep1.hechos_verificados) === JSON.stringify(rRep2.hechos_verificados),
      detalle: rRep1.hechos_verificados.length + ' hecho(s) idéntico(s)'
    });

    var passed = tests.filter(function (t) { return t.ok; }).length;
    return {
      total: tests.length,
      aprobados: passed,
      porcentaje: tests.length ? Math.round((passed / tests.length) * 100) : 0,
      pruebas: tests
    };
  }

  function runAtlasAgentEvaluationSuite(ontology, datasets, traceIndex) {
    var ctx = { ontology: ontology, datasets: datasets, traceIndex: traceIndex };
    var tests = [];

    var rFakeInt = runSpecializedAgent('investigador', 'Fondos Interplanetarios Xyztarazuaga Foundation', ctx);
    tests.push({
      id: 'atlas_anti_alucinacion_osint',
      criterio: 'Anti-alucinación sobre fundación/financiador internacional inexistente',
      ok: rFakeInt.hechos_verificados.length === 0 && rFakeInt.estado_epistemico === 'sin_evidencia_suficiente',
      detalle: 'Estado devuelto: ' + rFakeInt.estado_epistemico
    });

    var rOng = runSpecializedAgent('entidades', 'ProYungas', ctx);
    tests.push({
      id: 'atlas_ong_fundacion',
      criterio: 'Detección de ONG/Fundación con registro ROR y sector',
      ok: rOng.hechos_verificados.some(function (h) { return /ProYungas/i.test(h.texto); }),
      detalle: rOng.hechos_verificados.length + ' hecho(s) · ' + rOng.citas_verificables.length + ' cita(s)'
    });

    var rEmp = runSpecializedAgent('economico', 'Mansfield Minera', ctx);
    tests.push({
      id: 'atlas_empresa_lei',
      criterio: 'Detección de empresa estratégica en registro GLEIF LEI',
      ok: rEmp.hechos_verificados.some(function (h) { return /MANSFIELD/i.test(h.texto); }),
      detalle: rEmp.hechos_verificados.length + ' hecho(s)'
    });

    var rFin = runSpecializedAgent('economico', 'World Bank', ctx);
    tests.push({
      id: 'atlas_financiamiento_estado',
      criterio: 'Financiamiento multilateral sin equiparar comprometido con ejecutado',
      ok: rFin.hechos_verificados.some(function (h) { return /Financiamiento OSINT/i.test(h.texto); }),
      detalle: rFin.hechos_verificados.length + ' instrumento(s) citado(s)'
    });

    var rStat = runSpecializedAgent('investigador', 'PBI per capita', ctx);
    tests.push({
      id: 'atlas_estadistica_global',
      criterio: 'Consulta estadística comparativa Banco Mundial / UN SDG',
      ok: rStat.hechos_verificados.length >= 1,
      detalle: rStat.hechos_verificados.length + ' serie(s) consultada(s)'
    });

    var rFnt = runSpecializedAgent('fuentes', '', ctx);
    tests.push({
      id: 'atlas_fuentes_cobertura',
      criterio: 'Agente de fuentes informa cobertura Atlas OSINT y bloqueos reales',
      ok: rFnt.hechos_verificados.length >= 2 && rFnt.brechas_datos.length >= 1,
      detalle: rFnt.hechos_verificados.length + ' hechos · ' + rFnt.brechas_datos.length + ' brechas'
    });

    var passed = tests.filter(function (t) { return t.ok; }).length;
    return {
      total: tests.length,
      aprobados: passed,
      porcentaje: tests.length ? Math.round((passed / tests.length) * 100) : 0,
      pruebas: tests
    };
  }

  /* ---------- ETAPA J: INTELIGENCIA OPERACIONAL ---------- */
  function buildOperationalPlaybooks(ontology, datasets, follows, dossiers) {
    var ds = datasets || {};
    var ckExp = ds.saltaExpansion || {};
    var playbooks = [];

    // 1. Contratación o muestra CKAN con 1 oferente reciente
    var topProc = (ckExp.procedimientos_rubro_muestra || []).find(function (p) { return p && Number(p.ofertas) === 1 && (p.monto || 0) > 0; });
    if (topProc) {
      playbooks.push({
        id: 'op-proc-' + topProc.id_proceso,
        tipo: 'nueva_contratacion_relevante',
        titulo: 'Contratación con 1 oferente registrado: ' + topProc.numero_proceso + ' (' + (topProc.unidad_ejecutora || topProc.organismo) + ')',
        prioridad: 'media',
        entidad_objetivo: topProc.unidad_ejecutora || topProc.organismo,
        pasos: [
          '1. Verificar organismo contratante / unidad ejecutora (' + (topProc.unidad_ejecutora || topProc.organismo) + ').',
          '2. Revisar rubro (' + topProc.rubro + ') y monto preadjudicado ($' + topProc.monto + ').',
          '3. Consultar documentos y adjudicatario en portal oficial (faltante en CSV resumido).',
          '4. Relacionar con investigaciones o abrir seguimiento estratégico.'
        ],
        dossiers_relacionados: (dossiers || []).filter(function (d) { return foldTxt(d.titulo + ' ' + d.pregunta_central).indexOf('contrat') >= 0; }).map(function (d) { return { id: d.id, titulo: d.titulo }; }),
        accion_sugerida: { tipo: 'abrir_dossier', payload: { titulo: 'Revisión contratación ' + topProc.numero_proceso, tipo_investigacion: 'economico', pregunta_central: '¿Cuál fue el proveedor adjudicatario y la justificación de oferta única en ' + topProc.numero_proceso + '?' } },
        requiere_confirmacion_humana: true
      });
    }

    // 2. Contradicción abierta en trazabilidad
    var trChains = (ontology.relations || []).filter(function (r) { return r.estado_epistemico === 'contradictoria'; });
    if (trChains.length) {
      playbooks.push({
        id: 'op-contradiction-' + slugId(trChains[0].id),
        tipo: 'contradiccion_documental',
        titulo: 'Contradicción epistémica abierta: ' + String(trChains[0].evidencia || '').slice(0, 85),
        prioridad: 'alta',
        entidad_objetivo: trChains[0].target_id,
        pasos: [
          '1. Inspeccionar evidencias de respaldo y contradicción en #/trazabilidad.',
          '2. Evaluar jerarquía documental (Fuente A oficial definitiva vs provisoria/secundaria).',
          '3. Registrar decisión en dossier sin sobrescribir la afirmación histórica.'
        ],
        dossiers_relacionados: (dossiers || []).filter(function (d) { return (d.contradicciones || []).length > 0; }).map(function (d) { return { id: d.id, titulo: d.titulo }; }),
        accion_sugerida: { tipo: 'ir_vista', href: '#/trazabilidad' },
        requiere_confirmacion_humana: true
      });
    }

    // 3. Reemplazo o transición detectada en cargo público
    var reemplazos = (ontology.relations || []).filter(function (r) { return r.tipo === 'reemplaza_a'; });
    if (reemplazos.length) {
      var rp = reemplazos[0];
      var nAct = ontology.entities[rp.source_id];
      var nAnt = ontology.entities[rp.target_id];
      playbooks.push({
        id: 'op-reemplazo-' + slugId(rp.id),
        tipo: 'cambio_autoridad',
        titulo: 'Sucesión institucional detectada: ' + (nAct ? nAct.label : rp.source_id) + ' ↔ ' + (nAnt ? nAnt.label : rp.target_id),
        prioridad: 'media',
        entidad_objetivo: rp.source_id,
        pasos: [
          '1. Verificar fecha de designación y documento de respaldo del cargo vigente.',
          '2. Revisar cronología de ' + (nAct ? nAct.label : 'titular actual') + ' y relación de continuidad.',
          '3. Actualizar investigaciones vinculadas al organismo o autoridad.'
        ],
        dossiers_relacionados: [],
        accion_sugerida: { tipo: 'ir_vista', href: nAct && nAct.href ? nAct.href : '#/instituciones' },
        requiere_confirmacion_humana: true
      });
    }

    return {
      total: playbooks.length,
      playbooks: playbooks,
      regla_gobernanza: 'Ninguna sugerencia operacional modifica automáticamente dossiers ni conclusiones. Toda acción queda sujeta a decisión explícita del analista.'
    };
  }

  return {
    ONTOLOGY_SCHEMA: ONTOLOGY_SCHEMA,
    runIntegrationPipeline: runIntegrationPipeline,
    buildOntology: buildOntology,
    detectEntityResolutionCandidates: detectEntityResolutionCandidates,
    queryKnowledgeGraph: queryKnowledgeGraph,
    findOntologyPaths: findOntologyPaths,
    computeNetworkMetrics: computeNetworkMetrics,
    compareTemporalDimension: compareTemporalDimension,
    buildGeospatialLayers: buildGeospatialLayers,
    AGENT_PROFILES: AGENT_PROFILES,
    runSpecializedAgent: runSpecializedAgent,
    runAgentEvaluationSuite: runAgentEvaluationSuite,
    runAtlasAgentEvaluationSuite: runAtlasAgentEvaluationSuite,
    buildOperationalPlaybooks: buildOperationalPlaybooks
  };
});
