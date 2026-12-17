/* ===== NEWAR · Macro 11 — Núcleo del Centro Electoral Provincial de Salta (Módulo UMD) =====
   Prioridad 1 del Macro 11:
   - Conciliación documental de la fecha oficial de elecciones provinciales de Salta: 16 de mayo de 2027.
   - Separación explícita respecto del proceso IPPIS 2027 y de elecciones nacionales 2027.
   - Estructuración integral: cronograma, cargos (23 deptos / 60 municipios), bloques/partidos actuales,
     encuestas con ficha técnica (declarando explícitamente cuando Salta tiene 0 encuestas verificadas),
     declaraciones atribuidas, actos oficiales, alertas de calendario/cambios y trazabilidad 10 campos.
   - Prohibición estricta: NUNCA genera predicciones, probabilidades de triunfo ni rankings de preferencia. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewarElectoralSaltaCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DAY_MS = 86400000;
  var SALTA_TZ = 'America/Argentina/Salta';

  function fold(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  function safeUrl(u) {
    var s = String(u || '').trim();
    return /^https?:\/\//i.test(s) ? s : '';
  }

  function parseTs(v) {
    if (!v) return 0;
    if (typeof v === 'number' && isFinite(v)) return v;
    var s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      var d = Date.parse(s + 'T12:00:00-03:00');
      return isNaN(d) ? 0 : d;
    }
    var ms = Date.parse(s);
    return isNaN(ms) ? 0 : ms;
  }

  function daysUntil(targetIso, nowMs) {
    if (!targetIso || !/^\d{4}-\d{2}-\d{2}$/.test(targetIso)) return null;
    var target = Date.parse(targetIso + 'T00:00:00-03:00');
    var now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
    var todayStr = new Date(now - 3 * 3600000).toISOString().slice(0, 10);
    var todayMs = Date.parse(todayStr + 'T00:00:00-03:00');
    if (isNaN(target) || isNaN(todayMs)) return null;
    return Math.round((target - todayMs) / DAY_MS);
  }

  function buildTraceRecord(opts) {
    opts = opts || {};
    return {
      tipo_dato: opts.tipo_dato || 'registro_electoral',
      entidad_o_proceso: opts.entidad_o_proceso || 'Elecciones Salta 2027',
      ambito_territorial: opts.ambito_territorial || 'Salta',
      fuente_primaria_o_secundaria: opts.fuente_primaria_o_secundaria || 'Sin fuente declarada',
      fecha_hecho_o_acto: opts.fecha_hecho_o_acto || 'Sin fecha especificada',
      fecha_publicacion: opts.fecha_publicacion || 'Sin fecha de publicación',
      fecha_captura: opts.fecha_captura || 'Sin fecha de captura',
      estado_epistemico: opts.estado_epistemico || 'sin_verificar',
      observacion_discrepancia: opts.observacion_discrepancia || 'Sin discrepancias detectadas',
      url_original: safeUrl(opts.url_original) || ''
    };
  }

  function buildSaltaElectoralCenter(ds, options) {
    ds = ds || {};
    options = options || {};
    var nowMs = typeof options.nowMs === 'number' && isFinite(options.nowMs) ? options.nowMs : Date.now();

    var eleccionesCfg = ds.elecciones && Array.isArray(ds.elecciones.elecciones) ? ds.elecciones.elecciones : [];
    var saltaCfg = eleccionesCfg.find(function (e) { return e && e.id === 'salta-provincial-2027'; }) || eleccionesCfg[0] || {};
    var nacionalesCfg = eleccionesCfg.filter(function (e) { return e && e.id !== 'salta-provincial-2027'; });

    var oficiales = Array.isArray(ds.oficiales) ? ds.oficiales
      : (ds.oficiales && Array.isArray(ds.oficiales.items) ? ds.oficiales.items : []);
    var noticiasElectorales = ds.eleccionesNoticias && Array.isArray(ds.eleccionesNoticias.noticias)
      ? ds.eleccionesNoticias.noticias : [];
    var oficialesElectorales = ds.eleccionesNoticias && Array.isArray(ds.eleccionesNoticias.oficiales)
      ? ds.eleccionesNoticias.oficiales : [];
    var convocatorias = ds.eleccionesNoticias && Array.isArray(ds.eleccionesNoticias.convocatorias)
      ? ds.eleccionesNoticias.convocatorias : [];
    var encuestas = ds.encuestas || {};
    var politicians = Array.isArray(ds.politicians) ? ds.politicians : [];
    var mentions = Array.isArray(ds.mentions) ? ds.mentions : [];
    var fuentesIndex = ds.fuentesIndex || {};
    var municipiosIdx = Array.isArray(fuentesIndex.municipios_salta) ? fuentesIndex.municipios_salta : [];

    var traceRecords = [];

    // 1. Detección y conciliación de actos oficiales electorales en oficiales.json + elecciones_noticias.json
    var rxElecSalta = /\b(tribunal electoral|cronograma de las elecciones|convoco para el 16 de mayo|cuerpo electoral|elecciones provinciales|boleta unica electronica|elecciones ippis)\b/i;
    var officialActs = [];
    var seenAct = new Set();

    oficiales.concat(oficialesElectorales).forEach(function (it) {
      if (!it || !it.id) return;
      var txt = fold([it.titulo, it.contexto, it.resumen, it.organismo, it.fuente].join(' '));
      var jur = fold(it.jurisdiccion || '');
      if (!rxElecSalta.test(txt)) return;
      if (jur && jur.indexOf('salta') < 0 && txt.indexOf('salta') < 0 && txt.indexOf('ippis') < 0) return;
      if (seenAct.has(it.id)) return;
      seenAct.add(it.id);

      var esIppis = /\bippis\b/i.test(txt);
      var fechaPub = it.fecha_publicacion || it.fecha || (it.first_seen ? String(it.first_seen).slice(0, 10) : '');
      var actObj = {
        id: it.id,
        titulo: it.titulo,
        organismo: it.organismo || it.fuente || 'Fuente oficial de Salta',
        jurisdiccion: it.jurisdiccion || 'Salta',
        tipo_acto: it.tipo_acto || it.tipo || 'Acto oficial',
        fecha_publicacion: it.fecha_publicacion || null,
        fecha_referencia: fechaPub,
        fecha_captura: it.first_seen || it.fecha_observacion || null,
        url: safeUrl(it.url),
        proceso_separado_ippis: esIppis,
        estado_epistemico: esIppis ? 'proceso_separado' : 'confirmado_oficialmente'
      };
      officialActs.push(actObj);

      traceRecords.push(buildTraceRecord({
        tipo_dato: esIppis ? 'proceso_electoral_separado' : 'acto_oficial_electoral',
        entidad_o_proceso: esIppis ? 'Elecciones IPPIS 2027 (separado)' : 'Elecciones Provinciales Salta 2027',
        ambito_territorial: 'Provincia de Salta',
        fuente_primaria_o_secundaria: 'Primaria oficial — ' + actObj.organismo,
        fecha_hecho_o_acto: actObj.fecha_referencia || 'No informada',
        fecha_publicacion: actObj.fecha_publicacion || 'No informada en extracto (ver captura)',
        fecha_captura: actObj.fecha_captura || 'Ver metadata del recolector',
        estado_epistemico: esIppis ? 'dato_verificado_proceso_distinto' : 'hecho_oficial_verificado',
        observacion_discrepancia: esIppis
          ? 'Acto referido a autoridades indígenas (IPPIS 2027); excluido del cronograma provincial general.'
          : 'Respalda la fecha oficial del 16 de mayo de 2027 y/o la autoridad del Tribunal Electoral.',
        url_original: actObj.url
      }));
    });

    officialActs.sort(function (a, b) {
      return parseTs(b.fecha_referencia || b.fecha_captura) - parseTs(a.fecha_referencia || a.fecha_captura);
    });

    // Conciliación de fecha principal de Salta 2027
    var convAct = officialActs.find(function (a) { return /16 de mayo de 2027/i.test(a.titulo) && /convoc/i.test(a.titulo); });
    var cronAct = officialActs.find(function (a) { return /cronograma/i.test(a.titulo) && /16 de mayo de 2027/i.test(a.titulo); });

    var fechaOficial = (saltaCfg.fecha && /^\d{4}-\d{2}-\d{2}$/.test(saltaCfg.fecha)) ? saltaCfg.fecha : '2027-05-16';
    var diasRestantes = daysUntil(fechaOficial, nowMs);

    var conciliacion = {
      fecha_oficial_conciliada: fechaOficial,
      anio: 2027,
      estado_fecha: (saltaCfg.fecha === '2027-05-16' || convAct || cronAct) ? 'confirmada_oficialmente' : 'pendiente_verificacion',
      dias_restantes: diasRestantes,
      resumen_conciliacion: 'El 16/11/2026 el Poder Ejecutivo de Salta convocó oficialmente para el domingo 16 de mayo de 2027 las elecciones provinciales y municipales; el 24/11/2026 el Tribunal Electoral de Salta aprobó el cronograma oficial para esa misma fecha. La versión preliminar del 04/11/2026 en data/elecciones.json (null / 16 o 23 de mayo) y la errata de prensa del 16/11/2026 ("17 de mayo") quedaron formalmente superadas.',
      documentos_respaldo: officialActs.filter(function (a) { return !a.proceso_separado_ippis; }),
      discrepancias_resueltas: [
        {
          id: 'disc-cfg-nov04',
          tipo: 'Actualización documental de fecha',
          detalle: 'data/elecciones.json del 2026-11-04 consignaba fecha: null y rumor "16 o 23 de mayo" previo al decreto.',
          resolucion: 'Actualizado a 2027-05-16 con base en convocatoria oficial del 16/11/2026 y aprobación de cronograma del 24/11/2026.'
        },
        {
          id: 'disc-lanacion-nov16',
          tipo: 'Errata periodística detectada en resumen histórico',
          detalle: 'Cobertura periodística inicial del 2026-11-16 mencionó "17 de mayo" en contradicción con el decreto.',
          resolucion: 'Corregido el 2026-11-17 al domingo 16 de mayo de 2027, coincidente con Gobierno y Poder Judicial de Salta.'
        },
        {
          id: 'disc-ippis-dic14',
          tipo: 'Separación de proceso electoral paralelo',
          detalle: 'El 2026-12-14 se constituyó el Tribunal Electoral de Garantías para las Elecciones IPPIS 2027.',
          resolucion: 'Clasificado como proceso sectorial separado (Pueblos Indígenas), sin mezclarlo con las elecciones generales provinciales del 16/05/2027.'
        }
      ]
    };

    // 2. Cronograma y hitos (sin inventar fechas no publicadas)
    var cronograma = Array.isArray(saltaCfg.cronograma_hitos) && saltaCfg.cronograma_hitos.length
      ? saltaCfg.cronograma_hitos
      : [
        {
          id: 'jornada-salta-2027',
          titulo: 'Elecciones generales provinciales y municipales de Salta',
          fecha: fechaOficial,
          estado: 'confirmado_oficialmente',
          tipo: 'Jornada electoral',
          fuente_url: (cronAct && cronAct.url) || 'https://www.electoralsalta.gov.ar'
        }
      ];

    // 3. Sistema electoral, cargos en disputa y base territorial (23 departamentos / 60 municipios)
    var deptosMap = {};
    municipiosIdx.forEach(function (m) {
      var dep = m.departamento || 'Sin departamento';
      if (!deptosMap[dep]) deptosMap[dep] = { departamento: dep, municipios: 0, nombres: [] };
      deptosMap[dep].municipios++;
      deptosMap[dep].nombres.push(m.municipio || m.nombre || '');
    });
    var departamentos = Object.values(deptosMap).sort(function (a, b) {
      return a.departamento.localeCompare(b.departamento, 'es');
    });

    // Bloques y partidos vigentes actualmente en Salta según nómina (no implica candidatura confirmada 2027)
    var bloquesMap = {};
    politicians.forEach(function (p) {
      if (!p || p.vigencia === 'ex') return;
      var jur = fold(p.jurisdiction || '');
      if (jur && jur.indexOf('salta') < 0 && jur.indexOf('municipal') < 0 && jur.indexOf('nacional') < 0) return;
      var bloque = String(p.bloque || p.espacio || '').trim();
      if (!bloque) return;
      if (!bloquesMap[bloque]) {
        bloquesMap[bloque] = {
          nombre: bloque,
          representantes_actuales: 0,
          camaras: new Set(),
          referentes: []
        };
      }
      bloquesMap[bloque].representantes_actuales++;
      if (p.chamber) bloquesMap[bloque].camaras.add(p.chamber);
      if (bloquesMap[bloque].referentes.length < 5) {
        bloquesMap[bloque].referentes.push({ id: p.id, nombre: p.name, cargo: p.cargo || p.role || '' });
      }
    });
    var bloquesActuales = Object.values(bloquesMap).map(function (b) {
      return {
        nombre: b.nombre,
        representantes_actuales: b.representantes_actuales,
        camaras: Array.from(b.camaras),
        referentes: b.referentes,
        estado_2027: 'espacio_actual_en_nomina_no_es_lista_2027'
      };
    }).sort(function (a, b) { return b.representantes_actuales - a.representantes_actuales; });

    // Candidaturas / precandidaturas: estrictamente desde elecciones.json (hoy 0 oficializadas)
    var candidatosOficiales = Array.isArray(saltaCfg.candidatos) ? saltaCfg.candidatos : [];

    // 4. Noticias y declaraciones electorales de Salta vs Argentina
    var saltaNews = [];
    var argentinaNews = [];
    noticiasElectorales.forEach(function (n) {
      if (!n || !n.titulo) return;
      var lvl = fold(n.nivel || '');
      var txt = fold([n.titulo, n.fuente].join(' '));
      var esSalta = lvl === 'salta' || /\bsalta\b|\bsaenz\b|\bdurand\b|\btribunal electoral\b/.test(txt);
      var item = {
        id: n.id,
        titulo: n.titulo,
        fuente: n.fuente || 'Medio de prensa',
        fecha_publicacion: n.fecha || null,
        ts: parseTs(n.fecha),
        nivel: esSalta ? 'salta' : 'argentina',
        url: safeUrl(n.url),
        estado_epistemico: 'cobertura_periodistica'
      };
      if (esSalta) saltaNews.push(item);
      else argentinaNews.push(item);
    });
    saltaNews.sort(function (a, b) { return b.ts - a.ts; });
    argentinaNews.sort(function (a, b) { return b.ts - a.ts; });

    // Declaraciones atribuidas en agenda electoral
    var rxDecl = /\b(elecci|candidat|precandidat|reelecci|boleta|frente|alianza|lista|cronograma|tribunal electoral|paso|2027|gobernador)\b/i;
    var declaraciones = [];
    var declSeen = new Set();
    mentions.forEach(function (m) {
      if (!m || !m.quote) return;
      var txt = fold([m.quote, m.title].join(' '));
      if (!rxDecl.test(txt)) return;
      var key = fold(m.quote).slice(0, 90);
      if (declSeen.has(key)) return;
      declSeen.add(key);
      var pol = politicians.find(function (p) { return p.id === m.politician_id; });
      declaraciones.push({
        politico_id: m.politician_id || '',
        nombre: (pol && pol.name) || m.politician_name || 'Actor político',
        cargo_actual: (pol && (pol.cargo || pol.role)) || '',
        cita: m.quote,
        titular: m.title || '',
        medio: m.source || 'Prensa',
        fecha_publicacion: m.published || null,
        ts: parseTs(m.published),
        url: safeUrl(m.link),
        es_salta: !!(pol && /salta|municipal/i.test(pol.jurisdiction || '')) || /\bsalta\b|\bsaenz\b/i.test(txt),
        estado_epistemico: 'declaracion_atribuida_prensa'
      });
    });
    declaraciones.sort(function (a, b) { return b.ts - a.ts; });

    // 5. Encuestas publicadas con ficha técnica honesta y separación de ámbito Salta vs Nacional
    var regsEnc = Array.isArray(encuestas.registros) ? encuestas.registros : [];
    var encuestasSalta = [];
    var encuestasNacionales = [];
    regsEnc.forEach(function (r) {
      if (!r) return;
      var texto = fold([r.sujeto, r.ambito, (r.notas || []).map(function (n) { return n.titulo; }).join(' ')].join(' '));
      var esSaltaEnc = /\bsalta\b|\bsaenz\b|\bdurand\b|\bbiella\b/.test(texto);
      var primeraNota = (Array.isArray(r.notas) && r.notas[0]) || {};
      var ficha = {
        id: r.id,
        encuestadora: r.encuestadora || r.enc || 'No especificada',
        sujeto: r.sujeto || 'Sin sujeto',
        tipo_sujeto: r.sujeto_tipo || 'general',
        medida: r.medida || 'Sin clasificar',
        valor_pct: typeof r.valor === 'number' ? r.valor : null,
        ambito: esSaltaEnc ? 'Salta' : (r.ambito || 'Nacional'),
        fecha_nota: r.fecha || primeraNota.fecha || null,
        fecha_deteccion: r.detectado || null,
        cobertura_medios: r.cobertura || (r.notas ? r.notas.length : 1),
        confianza_extraccion: r.confianza || 'media',
        fuente_periodistica: primeraNota.medio || '',
        titular_fuente: primeraNota.titulo || '',
        url_fuente: safeUrl(primeraNota.url),
        ficha_tecnica: {
          trabajo_de_campo: 'No informado en extracto automático del titular de prensa (verificar nota original).',
          tamano_muestral: 'No informado en data/encuestas.json (extracción automática de titulares).',
          margen_de_error: 'No informado en data/encuestas.json.',
          metodologia: 'No declarada en el resumen de titular; exige lectura directa de la fuente citada.'
        },
        estado_epistemico: 'encuesta_publicada_prensa_sin_ficha_completa'
      };
      if (esSaltaEnc) encuestasSalta.push(ficha);
      else encuestasNacionales.push(ficha);
    });

    // 6. Alertas electorales objetivas (sin predicciones)
    var alertas = [];
    if (diasRestantes != null) {
      alertas.push({
        id: 'alerta-proximidad-salta-2027',
        severidad: diasRestantes <= 60 ? 'alta' : 'media',
        tipo: 'Calendario oficial',
        titulo: 'Cuenta regresiva oficial a las elecciones de Salta: faltan ' + diasRestantes + ' días (' + fechaOficial + ')',
        detalle: 'Habilitación automática de vista de candidatos 60 días antes (17/03/2027) salvo fecha anticipada en cronograma.',
        url: conciliacion.documentos_respaldo[0] ? conciliacion.documentos_respaldo[0].url : 'https://www.electoralsalta.gov.ar'
      });
    }
    if (cronAct) {
      alertas.push({
        id: 'alerta-cronograma-te-salta',
        severidad: 'alta',
        tipo: 'Acto oficial reciente',
        titulo: 'Tribunal Electoral aprobó el cronograma provincial 2027 (' + (cronAct.fecha_publicacion || '2026-11-24') + ')',
        detalle: 'Pendiente incorporar el desglose día por día de fechas límite de frentes y listas desde publicación del Tribunal Electoral.',
        url: cronAct.url
      });
    }
    if (convocatorias.length) {
      convocatorias.forEach(function (c, idx) {
        alertas.push({
          id: 'alerta-conv-' + idx,
          severidad: 'alta',
          tipo: 'Detección de boletín',
          titulo: c.titulo || 'Posible convocatoria detectada',
          detalle: (c.jurisdiccion || '') + (c.fecha ? ' · publicado ' + c.fecha : ''),
          url: safeUrl(c.url)
        });
      });
    }
    alertas.push({
      id: 'alerta-reforma-nacional-paso',
      severidad: 'media',
      tipo: 'Seguimiento legislativo nacional',
      titulo: 'Debate parlamentario sobre PASO nacionales 2027 (no altera la fecha provincial de Salta)',
      detalle: 'Las elecciones de Salta se rigen por el régimen provincial sin PASO y convocatoria propia (16/05/2027).',
      url: 'https://www.argentina.gob.ar/interior/observatorioelectoral'
    });
    alertas.push({
      id: 'alerta-ippis-separado',
      severidad: 'info',
      tipo: 'Desambiguación de proceso',
      titulo: 'Elecciones IPPIS 2027 mantenidas en carril separado del calendario provincial',
      detalle: 'Constitución del Tribunal Electoral de Garantías del IPPIS (14/12/2026) registrada sin mezclar con el 16/05/2027.',
      url: 'https://www.salta.gob.ar/prensa/noticias/elecciones-ippis-2027-se-constituyo-el-tribunal-electoral-de-garantias-que-supervisara-el-proceso-electoral-111593'
    });

    // Trazabilidad adicional para cobertura prensa y encuestas
    if (saltaNews.length) {
      traceRecords.push(buildTraceRecord({
        tipo_dato: 'noticias_electorales_salta',
        entidad_o_proceso: 'Cobertura de prensa electoral Salta (' + saltaNews.length + ' notas)',
        ambito_territorial: 'Provincia de Salta',
        fuente_primaria_o_secundaria: 'Secundaria periodística (' + saltaNews[0].fuente + ' y otros)',
        fecha_hecho_o_acto: saltaNews[0].fecha_publicacion || 'Ver notas',
        fecha_publicacion: saltaNews[0].fecha_publicacion || 'Ver notas',
        fecha_captura: (ds.eleccionesNoticias && ds.eleccionesNoticias.generado) || 'Ver corte',
        estado_epistemico: 'cobertura_periodistica',
        observacion_discrepancia: 'Los titulares periodísticos se indexan como cobertura o declaraciones atribuidas; nunca confirman candidaturas por sí solos.',
        url_original: saltaNews[0].url
      }));
    }
    traceRecords.push(buildTraceRecord({
      tipo_dato: 'encuestas_electorales_salta',
      entidad_o_proceso: 'Encuestas específicas de Salta 2027 (' + encuestasSalta.length + ' registradas)',
      ambito_territorial: 'Provincia de Salta',
      fuente_primaria_o_secundaria: 'Monitoreo de encuestas en prensa (data/encuestas.json)',
      fecha_hecho_o_acto: 'No aplicable (0 encuestas específicas de Salta publicadas en corte)',
      fecha_publicacion: (encuestas && encuestas.generado) || 'Sin fecha',
      fecha_captura: (encuestas && encuestas.generado) || 'Sin fecha',
      estado_epistemico: 'dato_faltante_declarado',
      observacion_discrepancia: 'Cero encuestas provinciales de Salta en el corte actual; sí hay ' + encuestasNacionales.length + ' mediciones nacionales de opinión pública separadas explícitamente.',
      url_original: 'https://www.electoralsalta.gov.ar'
    }));

    return {
      prioridad: 'Elecciones Provinciales de Salta 2027',
      prohibiciones_activas: {
        sin_predicciones_ganador: true,
        sin_probabilidades_triunfo: true,
        sin_rankings_preferencia: true
      },
      conciliacion: conciliacion,
      autoridad_electoral: saltaCfg.autoridad_electoral || {
        organismo: 'Tribunal Electoral de la Provincia de Salta',
        periodo_integracion: '2026-2028',
        sitio_web: 'https://www.electoralsalta.gov.ar',
        sistema_votacion: 'Boleta Única Electrónica (BUE), sin PASO provinciales.'
      },
      cronograma: cronograma,
      cargos_en_disputa: Array.isArray(saltaCfg.cargos_detalle) ? saltaCfg.cargos_detalle : [],
      territorio_salta: {
        departamentos_total: departamentos.length || 23,
        municipios_total: municipiosIdx.length || 60,
        departamentos: departamentos
      },
      bloques_y_espacios_actuales: bloquesActuales,
      candidaturas_oficializadas: candidatosOficiales,
      candidaturas_estado: {
        oficializadas_count: candidatosOficiales.length,
        estado: candidatosOficiales.length ? 'con_listas_cargadas' : 'sin_listas_oficializadas_aun',
        nota: candidatosOficiales.length
          ? 'Listas verificadas en data/elecciones.json.'
          : 'Aún no hay listas oficializadas cargadas en data/elecciones.json. NEWAR no convierte versiones periodísticas en candidaturas oficiales.'
      },
      encuestas: {
        salta_count: encuestasSalta.length,
        nacional_count: encuestasNacionales.length,
        salta: encuestasSalta,
        nacionales: encuestasNacionales,
        advertencia_salta: encuestasSalta.length
          ? 'Encuestas sobre Salta registradas con fuente periodística y ficha técnica parcial.'
          : 'Encuestas provinciales específicas de Salta verificadas en los snapshots actuales: 0. Se mantienen separadas las mediciones nacionales sin extrapolarlas a la provincia.',
        advertencia_metodologica: encuestas.nota || 'Las encuestas extraídas de prensa requieren verificar ficha técnica completa (tamaño muestral, campo, margen de error) antes de citar.'
      },
      noticias_salta: saltaNews,
      noticias_argentina: argentinaNews,
      declaraciones: declaraciones,
      escrutinio: {
        estado: 'sin_escrutinio_abierto',
        nota: 'Los comicios se celebran el 16 de mayo de 2027. El día de la votación, el escrutinio provisorio se difundirá con rótulo expreso de sin valor legal hasta el escrutinio definitivo del Tribunal Electoral de Salta.',
        resultados_url: saltaCfg.resultados_url || 'data/elecciones_resultados.json'
      },
      procesos_relacionados_separados: saltaCfg.procesos_relacionados_separados || [],
      nacionales_contexto: nacionalesCfg,
      alertas: alertas,
      trazabilidad: traceRecords
    };
  }

  return {
    SALTA_TZ: SALTA_TZ,
    buildSaltaElectoralCenter: buildSaltaElectoralCenter,
    buildTraceRecord: buildTraceRecord,
    daysUntil: daysUntil
  };
});
