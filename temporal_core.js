/* ===== NEWAR · Macro 12 — Núcleo Temporal y Epistémico Compartido (temporal_core.js) =====
   UMD: Browser (window.NewarTemporalCore) + Node.js (module.exports).
   Consolidación cronológica universal:
   - 8 roles temporales explícitos (nunca mezcla captura con publicación/hecho/documento).
   - Preservación estricta de precisión (YYYY, YYYY-MM, YYYY-MM-DD, datetime) sin inventar horas/días.
   - Rechazo estricto de placeholders inválidos ('0', 's/d', 's/f', 'sin fecha', fechas < 1900).
   - Comparador universal que SIEMPRE coloca registros sin fecha al FINAL (en ASC y en DESC).
   - Guardia de fechas futuras/invertidas al resolver anclas temporales del dataset.
   - 7 estados epistémicos independientes y auditoría automática de anomalías temporales. */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.NewarTemporalCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var SALTA_TZ = 'America/Argentina/Salta';
  var HOUR_MS = 3600000;
  var DAY_MS = 86400000;
  var MIN_VALID_YEAR = 1900;
  var MAX_VALID_YEAR = 2100;

  var TEMPORAL_ROLES = [
    { id: 'fecha_acontecimiento', label: 'Fecha del acontecimiento / hecho' },
    { id: 'fecha_publicacion', label: 'Fecha de publicación o emisión' },
    { id: 'fecha_documento', label: 'Fecha del documento oficial / norma' },
    { id: 'fecha_actualizacion', label: 'Fecha de actualización / corte' },
    { id: 'fecha_captura', label: 'Fecha de captura o monitoreo' },
    { id: 'fecha_incorporacion', label: 'Fecha de incorporación al repositorio' },
    { id: 'fecha_vigencia', label: 'Fecha de vigencia / inicio' },
    { id: 'fecha_fin_reemplazo', label: 'Fecha de cierre / fin / reemplazo' }
  ];

  var EPISTEMIC_STATES = [
    { id: 'hecho_oficial_verificado', label: 'Hecho oficial verificado', tone: 'pos', description: 'Dato respaldado por documento público, boletín oficial, norma vigente o registro estadístico oficial.' },
    { id: 'declaracion_atribuida', label: 'Declaración atribuida', tone: 'ind', description: 'Afirmación textual atribuida a un actor, funcionario o referente con cita y fuente identificable.' },
    { id: 'reporte_periodistico', label: 'Reporte periodístico', tone: 'neu', description: 'Cobertura informativa publicada por un medio de prensa con fecha y enlace verificable.' },
    { id: 'estimacion_o_inferencia', label: 'Estimación / inferencia analítica', tone: 'warnc', description: 'Cálculo, cruce o proyección derivada de fuentes secundarias o encuestas; sujeta a margen.' },
    { id: 'hipotesis_abierta', label: 'Hipótesis abierta a verificación', tone: 'warnc', description: 'Línea de análisis o seguimiento en curso que aún requiere contrastación documental.' },
    { id: 'discrepancia_documentada', label: 'Discrepancia entre fuentes', tone: 'neg', description: 'Diferencia observable entre organismos, medios o series temporales sobre un mismo hecho.' },
    { id: 'dato_pendiente_o_no_disponible', label: 'Dato pendiente / no disponible', tone: 'neu', description: 'Campo sin publicación oficial verificada, sin fecha válida o pendiente de confirmación electoral/institucional.' }
  ];

  var INVALID_PLACEHOLDERS = new Set([
    '', '0', '00', '0000', '0000-00-00', 's/d', 's/f', 'n/d', 'na', 'n/a',
    'null', 'undefined', 'nan', 'sin fecha', 'sin dato', 'sin datos',
    'no disponible', 'fecha no disponible', 'sin fecha verificada',
    'desconocida', 'fecha desconocida', 'pendiente', '-', '—', '--'
  ]);

  var WINDOWS = [
    { id: '1h', label: 'Última 1 h', hours: 1 },
    { id: '6h', label: 'Últimas 6 h', hours: 6 },
    { id: '12h', label: 'Últimas 12 h', hours: 12 },
    { id: '24h', label: 'Últimas 24 h', hours: 24 },
    { id: '48h', label: 'Últimas 48 h', hours: 48 },
    { id: '7d', label: 'Últimos 7 días', hours: 168 },
    { id: '30d', label: 'Últimos 30 días', hours: 720 },
    { id: 'custom', label: 'Rango personalizado', hours: null },
    { id: 'hist', label: 'Todo / Histórico', hours: null }
  ];

  /* Conjuntos estructurales o históricos: NO corresponden a actualización continua de 6 horas */
  var NON_CONTINUOUS_DATASETS = [
    { id: 'censo_salta', nombre: 'Censo Nacional 2022 (INDEC)', frecuencia: 'decenal / estructural', motivo: 'Serie censal estructural; no cambia en ventanas de 6 horas.' },
    { id: 'provincias_ar', nombre: 'Jurisdicciones y superficies IGN/INDEC', frecuencia: 'estructural', motivo: 'Datos geográficos y censales de referencia estable.' },
    { id: 'constitucion_leyes', nombre: 'Marco constitucional y leyes orgánicas', frecuencia: 'normativo estructural', motivo: 'Solo cambia ante reforma o sanción legislativa oficial.' },
    { id: 'obras_salta_historico', nombre: 'Registro histórico de obras y contrataciones CKAN', frecuencia: 'corte periódico portal abierto', motivo: 'Los lotes CSV abiertos se actualizan por publicación oficial periódica, no hora a hora.' },
    { id: 'indec_eph', nombre: 'INDEC EPH Pobreza / Mercado de Trabajo (Salta)', frecuencia: 'trimestral / semestral', motivo: 'Indicadores estadísticos oficiales con rezago de publicación.' },
    { id: 'bcra_ipc_rem', nombre: 'BCRA IPC / REM (mensuales)', frecuencia: 'mensual', motivo: 'Series macroeconómicas mensuales; nunca se rotulan como tiempo real.' }
  ];

  var BRIEFING_CATEGORIES = [
    { id: 'salta', label: 'Salta', keywords: ['salta', 'salten', 'oran', 'tartagal', 'metan', 'cafayate', 'guemes', 'cerrillos', 'saenz', 'durand', 'grand bourg', 'aguas del norte', 'saeta', 'edesa', 'legislatura de salta'] },
    { id: 'elecciones', label: 'Elecciones', keywords: ['eleccion', 'electoral', 'tribunal electoral', 'comicio', 'cronograma', 'padron', 'candidat', 'precandidat', 'boleta unica', 'bue', 'paso', 'scrutinio', 'escrutinio', 'convocatoria', 'alianza', 'frente'] },
    { id: 'politica_gobierno', label: 'Política y gobierno', keywords: ['gobierno', 'gobernador', 'presidente', 'milei', 'gabinete', 'ministro', 'ministerio', 'intendente', 'municipal', 'casa rosada', 'oposicion', 'oficialismo', 'senador', 'diputado'] },
    { id: 'economia_precios', label: 'Economía y precios', keywords: ['economi', 'inflacion', 'ipc', 'precios', 'canasta', 'tarifa', 'presupuesto', 'ajuste', 'fmi', 'recesion', 'salario', 'paritaria', 'consumo', 'superavit', 'deficit', 'empleo'] },
    { id: 'empresas_sectores', label: 'Empresas y sectores', keywords: ['empresa', 'litio', 'mineria', 'agro', 'industria', 'pyme', 'campo', 'soja', 'tabaco', 'exportacion', 'energia', 'yacimiento', 'camara empresaria', 'comercio', 'turismo', 'construccion'] },
    { id: 'finanzas_mercados', label: 'Finanzas y mercados', keywords: ['dolar', 'bcra', 'banco central', 'riesgo pais', 'merval', 'bono', 'plazo fijo', 'tasa de interes', 'mercado', 'bolsa', 'accion', 'divisa', 'wall street', 'fed'] },
    { id: 'legislacion_decretos', label: 'Legislación y decretos', keywords: ['decreto', 'ley ', 'proyecto de ley', 'resolucion', 'boletin oficial', 'ordenanza', 'veto', 'reglamentacion', 'norma', 'senado', 'camara de diputados', 'concejo deliberante', 'orden del dia'] },
    { id: 'justicia_causas', label: 'Justicia y causas', keywords: ['justicia', 'juez', 'jueza', 'fiscal', 'tribunal', 'corte suprema', 'corte de justicia', 'causa ', 'imputad', 'procesad', 'sentencia', 'fallo', 'amparo', 'denuncia', 'allanam'] },
    { id: 'actividad_institucional', label: 'Actividad institucional', keywords: ['convenio', 'acto oficial', 'jornada', 'consejo', 'audiencia publica', 'universidad', 'unsa', 'hospital', 'organismo', 'licitacion', 'adjudicacion', 'designacion'] },
    { id: 'otras_provincias', label: 'Otras provincias', keywords: ['buenos aires', 'pba', 'cordoba', 'santa fe', 'mendoza', 'jujuy', 'tucuman', 'catamarca', 'chaco', 'corrientes', 'neuquen', 'rio negro', 'chubut', 'entre rios', 'misiones', 'formosa', 'santiago del estero', 'la pampa', 'san juan', 'san luis', 'la rioja', 'tierra del fuego', 'caba', 'kicillof', 'pullaro', 'llaryora'] },
    { id: 'argentina', label: 'Argentina', keywords: ['argentina', 'nacional', 'pais', 'nacion', 'congreso de la nacion', 'arca ', 'anses', 'indec', 'coparticipacion'] },
    { id: 'relaciones_internacionales', label: 'Relaciones internacionales', keywords: ['canciller', 'cancilleria', 'embajada', 'mercosur', 'acuerdo bilateral', 'tratado', 'g20', 'onu', 'oea', 'fmi', 'arancel', 'importacion', 'exportacion', 'cumbre'] },
    { id: 'mundo_relevante', label: 'Mundo relevante', keywords: ['estados unidos', 'eeuu', 'trump', 'europa', 'china', 'rusia', 'ucrania', 'brasil', 'chile', 'bolivia', 'paraguay', 'uruguay', 'medio oriente', 'gaza', 'iran', 'otan', 'banco mundial'] }
  ];

  function fold(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function isValidYmd(y, m, d) {
    if (y < MIN_VALID_YEAR || y > MAX_VALID_YEAR || m < 1 || m > 12 || d < 1 || d > 31) return false;
    var chk = new Date(Date.UTC(y, m - 1, d));
    return chk.getUTCFullYear() === y && chk.getUTCMonth() === m - 1 && chk.getUTCDate() === d;
  }

  /* Parser estricto que preserva la granularidad original y rechaza 0 / 1970 / placeholders */
  function parseTemporalValue(v) {
    if (v == null || v === false || v === true) {
      return { valid: false, reason: 'empty', raw: v, precision: null, ms: null, date: null, iso: null };
    }
    if (typeof v === 'object' && v.valid !== undefined && v.precision !== undefined) {
      return v;
    }
    if (v instanceof Date) {
      var t = v.getTime();
      if (isNaN(t)) return { valid: false, reason: 'invalid_date', raw: v, precision: null, ms: null, date: null, iso: null };
      var yrD = v.getUTCFullYear();
      if (yrD < MIN_VALID_YEAR || yrD > MAX_VALID_YEAR) {
        return { valid: false, reason: 'out_of_range_year', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      return { valid: true, raw: v.toISOString(), precision: 'datetime', year: yrD, month: v.getUTCMonth() + 1, day: v.getUTCDate(), ms: t, date: v, iso: v.toISOString() };
    }
    if (typeof v === 'number') {
      if (!isFinite(v) || v <= 0) {
        return { valid: false, reason: 'invalid_number', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      if (Number.isInteger(v) && v >= MIN_VALID_YEAR && v <= MAX_VALID_YEAR) {
        var dy = new Date(Date.UTC(v, 0, 1, 15, 0, 0));
        return { valid: true, raw: String(v), precision: 'year', year: v, month: null, day: null, ms: dy.getTime(), date: dy, iso: String(v) };
      }
      if (v < 1e10) {
        return { valid: false, reason: 'out_of_range_number', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      var dn = new Date(v);
      if (isNaN(dn.getTime())) return { valid: false, reason: 'invalid_epoch', raw: v, precision: null, ms: null, date: null, iso: null };
      var yrN = dn.getUTCFullYear();
      if (yrN < MIN_VALID_YEAR || yrN > MAX_VALID_YEAR) {
        return { valid: false, reason: 'out_of_range_year', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      return { valid: true, raw: String(v), precision: 'datetime', year: yrN, month: dn.getUTCMonth() + 1, day: dn.getUTCDate(), ms: dn.getTime(), date: dn, iso: dn.toISOString() };
    }

    var s = String(v).trim();
    var sf = fold(s);
    if (!sf || INVALID_PLACEHOLDERS.has(sf)) {
      return { valid: false, reason: 'placeholder', raw: v, precision: null, ms: null, date: null, iso: null };
    }

    var mYear = s.match(/^(\d{4})$/);
    if (mYear) {
      var yy = Number(mYear[1]);
      if (yy < MIN_VALID_YEAR || yy > MAX_VALID_YEAR) {
        return { valid: false, reason: 'out_of_range_year', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      var dYear = new Date(Date.UTC(yy, 0, 1, 15, 0, 0));
      return { valid: true, raw: s, precision: 'year', year: yy, month: null, day: null, ms: dYear.getTime(), date: dYear, iso: s };
    }

    var mMonth = s.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
    if (mMonth) {
      var ym = Number(mMonth[1]);
      var mm = Number(mMonth[2]);
      if (ym < MIN_VALID_YEAR || ym > MAX_VALID_YEAR) {
        return { valid: false, reason: 'out_of_range_year', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      var dMonth = new Date(Date.UTC(ym, mm - 1, 1, 15, 0, 0));
      return { valid: true, raw: s, precision: 'month', year: ym, month: mm, day: null, ms: dMonth.getTime(), date: dMonth, iso: s };
    }

    var mYmd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (mYmd) {
      var y1 = Number(mYmd[1]), mo1 = Number(mYmd[2]), da1 = Number(mYmd[3]);
      if (!isValidYmd(y1, mo1, da1)) {
        return { valid: false, reason: 'invalid_calendar_date', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      var dYmd = new Date(s + 'T12:00:00-03:00');
      return { valid: true, raw: s, precision: 'date', year: y1, month: mo1, day: da1, ms: dYmd.getTime(), date: dYmd, iso: s };
    }

    var mDmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (mDmy) {
      var da2 = Number(mDmy[1]), mo2 = Number(mDmy[2]), y2 = Number(mDmy[3]);
      if (!isValidYmd(y2, mo2, da2)) {
        return { valid: false, reason: 'invalid_calendar_date', raw: v, precision: null, ms: null, date: null, iso: null };
      }
      var iso2 = y2 + '-' + ('0' + mo2).slice(-2) + '-' + ('0' + da2).slice(-2);
      var dDmy = new Date(iso2 + 'T12:00:00-03:00');
      return { valid: true, raw: s, precision: 'date', year: y2, month: mo2, day: da2, ms: dDmy.getTime(), date: dDmy, iso: iso2 };
    }

    var dFull = new Date(s);
    if (isNaN(dFull.getTime())) {
      return { valid: false, reason: 'unparseable', raw: v, precision: null, ms: null, date: null, iso: null };
    }
    var yrF = dFull.getUTCFullYear();
    if (yrF < MIN_VALID_YEAR || yrF > MAX_VALID_YEAR) {
      return { valid: false, reason: 'out_of_range_year', raw: v, precision: null, ms: null, date: null, iso: null };
    }
    return {
      valid: true,
      raw: s,
      precision: 'datetime',
      year: yrF,
      month: dFull.getUTCMonth() + 1,
      day: dFull.getUTCDate(),
      ms: dFull.getTime(),
      date: dFull,
      iso: dFull.toISOString()
    };
  }

  function parseDate(v) {
    var p = parseTemporalValue(v);
    return p.valid ? p.date : null;
  }

  function toMs(v) {
    var p = parseTemporalValue(v);
    return p.valid ? p.ms : null;
  }

  function formatSalta(v, opts) {
    var p = parseTemporalValue(v);
    if (!p.valid) return 'Fecha no disponible';
    if (!opts) {
      if (p.precision === 'year') return String(p.year);
      if (p.precision === 'month') return ('0' + p.month).slice(-2) + '/' + p.year;
      if (p.precision === 'date') return ('0' + p.day).slice(-2) + '/' + ('0' + p.month).slice(-2) + '/' + p.year;
    }
    try {
      var fmtOpts = Object.assign({ timeZone: SALTA_TZ }, opts || {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
      return p.date.toLocaleString('es-AR', fmtOpts) + ' (ART)';
    } catch (_) {
      var art = new Date(p.ms - 3 * HOUR_MS);
      return art.toISOString().slice(0, 16).replace('T', ' ') + ' (ART)';
    }
  }

  function saltaDateKey(v) {
    var p = parseTemporalValue(v);
    if (!p.valid) return '';
    if (p.precision === 'year') return String(p.year);
    if (p.precision === 'month') return p.year + '-' + ('0' + p.month).slice(-2);
    if (p.precision === 'date' && /^\d{4}-\d{2}-\d{2}$/.test(p.iso || '')) return p.iso;
    var art = new Date(p.ms - 3 * HOUR_MS);
    return art.toISOString().slice(0, 10);
  }

  /* Separa explícitamente los 8 roles temporales sin sustituir fecha real por captura. */
  function extractTimestamps(item, options) {
    var it = item || {};
    var opts = options || {};
    var nowMs = opts.nowMs != null ? Number(opts.nowMs) : Date.now();

    var eventRaw = it.event_at || it.fecha_hecho || it.fecha_acontecimiento || it.fecha_acto || null;
    var pubRaw = it.published_iso || it.published_at || it.published || it.fecha_publicacion || it.publicado || it.fecha || it.date || null;
    var docRaw = it.fecha_documento || it.fecha_norma || it.fecha_resolucion || it.fecha_sancion || it.fecha_sesion || (it.anio !== undefined ? it.anio : (it.an !== undefined ? it.an : null));
    var updRaw = it.updated_at || it.fecha_actualizacion || it.actualizado || it.modified_at || null;
    var colRaw = it.collected_at || it.first_seen || it.fetched_at || it.fecha_captura || it.recolectado || null;
    var ingRaw = it.ingested_at || it.fecha_incorporacion || it.created_at || null;
    var vigRaw = it.fecha_vigencia || it.valid_from || it.fecha_inicio || null;
    var endRaw = it.fecha_fin || it.fecha_reemplazo || it.valid_to || it.caducidad || it.fecha_cierre || null;

    var evP = parseTemporalValue(eventRaw);
    var pbP = parseTemporalValue(pubRaw);
    var dcP = parseTemporalValue(docRaw);
    var upP = parseTemporalValue(updRaw);
    var clP = parseTemporalValue(colRaw);
    var igP = parseTemporalValue(ingRaw);
    var vgP = parseTemporalValue(vigRaw);
    var enP = parseTemporalValue(endRaw);

    var eventMs = evP.valid ? evP.ms : null;
    var pubMs = pbP.valid ? pbP.ms : null;
    var docMs = dcP.valid ? dcP.ms : null;
    var updMs = upP.valid ? upP.ms : null;
    var colMs = clP.valid ? clP.ms : null;
    var ingMs = igP.valid ? igP.ms : null;
    var vigMs = vgP.valid ? vgP.ms : null;
    var endMs = enP.valid ? enP.ms : null;

    var primaryMs = pubMs != null ? pubMs : (eventMs != null ? eventMs : (docMs != null ? docMs : null));
    var primaryRole = pubMs != null ? 'fecha_publicacion' : (eventMs != null ? 'fecha_acontecimiento' : (docMs != null ? 'fecha_documento' : null));
    var primaryParsed = pubMs != null ? pbP : (eventMs != null ? evP : (docMs != null ? dcP : null));

    var gapMin = (pubMs != null && colMs != null) ? Math.round((colMs - pubMs) / 60000) : null;
    var staleDelayedCapture = gapMin != null && gapMin > 360;
    var isFuturePub = primaryMs != null && primaryMs > nowMs + HOUR_MS;
    var invertedPubVsCapture = pubMs != null && colMs != null && pubMs > colMs + HOUR_MS;

    return {
      event_at: evP.valid ? evP.iso : null,
      published_at: pbP.valid ? pbP.iso : null,
      document_at: dcP.valid ? dcP.iso : null,
      updated_at: upP.valid ? upP.iso : null,
      collected_at: clP.valid ? clP.iso : null,
      ingested_at: igP.valid ? igP.iso : null,
      valid_from_at: vgP.valid ? vgP.iso : null,
      valid_to_at: enP.valid ? enP.iso : null,
      event_ms: eventMs,
      published_ms: pubMs,
      document_ms: docMs,
      updated_ms: updMs,
      collected_ms: colMs,
      ingested_ms: ingMs,
      valid_from_ms: vigMs,
      valid_to_ms: endMs,
      primary_ms: primaryMs,
      primary_role: primaryRole,
      primary_precision: primaryParsed ? primaryParsed.precision : null,
      primary_iso: primaryParsed ? primaryParsed.iso : null,
      effective_ms: primaryMs != null ? primaryMs : updMs,
      tz: SALTA_TZ,
      has_verified_published_at: pubMs != null,
      publication_vs_capture_gap_min: gapMin,
      delayed_capture_old_news: staleDelayedCapture,
      is_future_anomaly: isFuturePub || invertedPubVsCapture,
      inverted_pub_vs_capture: invertedPubVsCapture,
      raw_primary_invalid: Boolean((pubRaw || eventRaw || docRaw) && primaryMs == null)
    };
  }

  function stableRecordKey(r) {
    if (!r || typeof r !== 'object') return '';
    return String(r.id || r.link || r.url || r.title || r.titulo || r.nombre || r.codigo || '');
  }

  /* Comparador universal obligatorio:
     - Registros sin fecha válida SIEMPRE van DESPUÉS de registros fechados (en ASC y en DESC).
     - Desempate determinista: fecha de captura descendente, luego clave estable en español. */
  function compareRecords(a, b, order, opts) {
    var o = opts || {};
    var asc = order === 'asc' || order === 'chronological_asc';
    var tsA = (a && a._ts && !o.field && !o.getMs) ? a._ts : (o.getMs ? null : extractTimestamps(a));
    var tsB = (b && b._ts && !o.field && !o.getMs) ? b._ts : (o.getMs ? null : extractTimestamps(b));

    var ta = o.getMs ? toMs(o.getMs(a)) : (o.field ? toMs(a && a[o.field]) : (o.useEffective ? tsA.effective_ms : tsA.primary_ms));
    var tb = o.getMs ? toMs(o.getMs(b)) : (o.field ? toMs(b && b[o.field]) : (o.useEffective ? tsB.effective_ms : tsB.primary_ms));

    if (ta == null && tb != null) return 1;
    if (ta != null && tb == null) return -1;
    if (ta != null && tb != null && ta !== tb) return asc ? (ta - tb) : (tb - ta);

    var ca = tsA ? tsA.collected_ms : toMs(a && (a.collected_at || a.first_seen));
    var cb = tsB ? tsB.collected_ms : toMs(b && (b.collected_at || b.first_seen));
    if (ca == null && cb != null) return 1;
    if (ca != null && cb == null) return -1;
    if (ca != null && cb != null && ca !== cb) return cb - ca;

    return stableRecordKey(a).localeCompare(stableRecordKey(b), 'es');
  }

  function sortRecords(items, order, opts) {
    var list = Array.isArray(items) ? items.slice() : [];
    list.sort(function (a, b) { return compareRecords(a, b, order, opts); });
    return list;
  }

  function formatDualTimestamps(item) {
    var ts = (item && item._ts) ? item._ts : extractTimestamps(item);
    var pubLabel = 'Fecha no disponible';
    if (ts.primary_ms != null) {
      pubLabel = formatSalta(ts.primary_iso || ts.primary_ms);
    }
    var capLabel = ts.collected_ms != null ? formatSalta(ts.collected_ms) : 'Sin registro de captura';
    var roleObj = TEMPORAL_ROLES.find(function (r) { return r.id === ts.primary_role; });
    return {
      publishedLabel: pubLabel,
      capturedLabel: capLabel,
      roleLabel: roleObj ? roleObj.label : 'Sin fecha verificada',
      precision: ts.primary_precision,
      anomalous: !!ts.is_future_anomaly,
      delayed: !!ts.delayed_capture_old_news
    };
  }

  function resolveReferencePoint(items, options) {
    var opts = options || {};
    var refMode = opts.refMode === 'realtime' ? 'realtime' : 'dataset';
    var nowMs = opts.nowMs != null ? Number(opts.nowMs) : Date.now();
    var maxPubMs = null;
    var maxColMs = null;
    var futureAnomaliesCount = 0;

    (items || []).forEach(function (it) {
      var ts = it && it._ts ? it._ts : extractTimestamps(it, { nowMs: nowMs });
      if (ts.published_ms != null) {
        var futureVsNow = ts.published_ms > nowMs + HOUR_MS;
        var futureVsCapture = ts.collected_ms != null && ts.published_ms > ts.collected_ms + HOUR_MS;
        if (futureVsNow || futureVsCapture) {
          futureAnomaliesCount++;
        } else if (maxPubMs == null || ts.published_ms > maxPubMs) {
          maxPubMs = ts.published_ms;
        }
      }
      if (ts.collected_ms != null && ts.collected_ms <= nowMs + HOUR_MS && (maxColMs == null || ts.collected_ms > maxColMs)) {
        maxColMs = ts.collected_ms;
      }
    });

    var anchorMs = refMode === 'realtime' ? nowMs : (maxPubMs != null ? maxPubMs : (maxColMs != null ? maxColMs : nowMs));
    return {
      refMode: refMode,
      nowMs: nowMs,
      anchorMs: anchorMs,
      maxPublishedMs: maxPubMs,
      maxCollectedMs: maxColMs,
      futureAnomaliesCount: futureAnomaliesCount,
      anchorIso: new Date(anchorMs).toISOString(),
      datasetCutIso: (maxPubMs != null || maxColMs != null) ? new Date(maxPubMs != null ? maxPubMs : maxColMs).toISOString() : null,
      hoursBehindRealtime: maxPubMs != null ? Math.max(0, Math.round((nowMs - maxPubMs) / HOUR_MS * 10) / 10) : null
    };
  }

  /* Regla crítica: una noticia vieja capturada tarde o con fecha futura anómala NO contamina ventanas recientes */
  function filterByWindow(items, options) {
    var opts = options || {};
    var list = Array.isArray(items) ? items : [];
    var winId = opts.windowId || '6h';
    var ref = resolveReferencePoint(list, opts);
    var endMs = ref.anchorMs;
    var startMs = null;

    if (winId === 'custom') {
      var sMs = opts.customFrom ? toMs(opts.customFrom) : null;
      var eMs = opts.customTo ? toMs(opts.customTo) : null;
      startMs = sMs;
      if (eMs != null) endMs = eMs;
    } else if (winId !== 'hist') {
      var def = WINDOWS.find(function (w) { return w.id === winId; });
      var hours = opts.hours != null ? Number(opts.hours) : (def && def.hours != null ? def.hours : 6);
      startMs = endMs - hours * HOUR_MS;
    }

    var accepted = [];
    var excludedOldCapturedLate = 0;
    var excludedNoPublishedDate = 0;
    var excludedFutureAnomalies = 0;

    list.forEach(function (it) {
      var ts = extractTimestamps(it, { nowMs: ref.nowMs });
      var tMs = ts.primary_ms;
      if (ts.is_future_anomaly && !opts.includeFutureAnomalies) {
        excludedFutureAnomalies++;
        return;
      }
      if (winId !== 'hist' && tMs == null) {
        excludedNoPublishedDate++;
        return;
      }
      if (startMs != null && tMs != null && tMs < startMs) {
        if (ts.collected_ms != null && ts.collected_ms >= startMs) {
          excludedOldCapturedLate++;
        }
        return;
      }
      if (endMs != null && tMs != null && tMs > endMs + 5 * 60000) {
        return;
      }
      accepted.push(Object.assign({}, it, { _ts: ts }));
    });

    accepted.sort(function (a, b) {
      return compareRecords(a, b, opts.sortOrder === 'chronological_asc' ? 'asc' : 'desc');
    });

    return {
      items: accepted,
      windowId: winId,
      ref: ref,
      startMs: startMs,
      endMs: endMs,
      startIso: startMs != null ? new Date(startMs).toISOString() : null,
      endIso: endMs != null ? new Date(endMs).toISOString() : null,
      excludedOldCapturedLate: excludedOldCapturedLate,
      excludedNoPublishedDate: excludedNoPublishedDate,
      excludedFutureAnomalies: excludedFutureAnomalies
    };
  }

  function normHeadlineKey(title) {
    return fold(title)
      .replace(/\s+-\s+[^-]+$/, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\b(el|la|los|las|de|del|y|en|a|un|una|por|para|con|que|se|su|al)\b/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .split(' ')
      .filter(function (w) { return w.length >= 3; })
      .slice(0, 7)
      .join(' ');
  }

  function tokenSet(title) {
    var k = normHeadlineKey(title);
    return new Set(k ? k.split(' ') : []);
  }

  function tokenSimilarity(aSet, bSet) {
    if (!aSet.size || !bSet.size) return 0;
    var inter = 0;
    aSet.forEach(function (w) { if (bSet.has(w)) inter++; });
    var minLen = Math.min(aSet.size, bSet.size);
    return minLen ? inter / minLen : 0;
  }

  /* Agrupa publicaciones que cubren el mismo hecho sin perder medios, títulos ni horarios originales */
  function clusterStories(items, options) {
    var opts = options || {};
    var sortMode = opts.sortOrder || 'chronological_desc';
    var simThreshold = opts.similarityThreshold != null ? Number(opts.similarityThreshold) : 0.72;
    var clusters = [];

    (items || []).forEach(function (raw) {
      var ts = raw._ts || extractTimestamps(raw);
      var title = String(raw.title || raw.titulo || '').trim();
      var link = String(raw.link || raw.url || '').trim();
      var source = String(raw.source || raw.medio || raw.fuente || 'Sin fuente').trim();
      var tSet = tokenSet(title);
      var matched = null;

      for (var i = 0; i < clusters.length; i++) {
        var c = clusters[i];
        if (ts.primary_ms != null && c.latestMs != null && Math.abs(ts.primary_ms - c.latestMs) > 48 * HOUR_MS) {
          continue;
        }
        var sim = tokenSimilarity(tSet, c._tokens);
        if (sim >= simThreshold || (c.exactKey && c.exactKey === normHeadlineKey(title) && c.exactKey.length >= 12)) {
          matched = c;
          break;
        }
      }

      var artEntry = {
        id: raw.id || link || (source + ':' + title.slice(0, 32)),
        title: title,
        link: link,
        source: source,
        category: raw.category || raw.ambito || '',
        sentiment: raw.sentiment_label || '',
        published_at: ts.published_at,
        collected_at: ts.collected_at,
        published_ms: ts.primary_ms,
        raw: raw
      };

      if (!matched) {
        clusters.push({
          cluster_id: 'evt-' + (clusters.length + 1),
          title: title,
          exactKey: normHeadlineKey(title),
          _tokens: tSet,
          latestMs: ts.primary_ms,
          earliestMs: ts.primary_ms,
          latestIso: ts.published_at || ts.event_at || null,
          earliestIso: ts.published_at || ts.event_at || null,
          sources: source ? [source] : [],
          categories: raw.category ? [raw.category] : [],
          articles: [artEntry],
          publications_count: 1,
          is_update_cluster: false
        });
      } else {
        var dupLink = link && matched.articles.some(function (a) { return a.link === link && a.source === source; });
        if (!dupLink) {
          matched.articles.push(artEntry);
          matched.publications_count = matched.articles.length;
          if (source && matched.sources.indexOf(source) < 0) matched.sources.push(source);
          if (raw.category && matched.categories.indexOf(raw.category) < 0) matched.categories.push(raw.category);
          if (ts.primary_ms != null) {
            if (matched.latestMs == null || ts.primary_ms > matched.latestMs) {
              matched.latestMs = ts.primary_ms;
              matched.latestIso = ts.published_at;
            }
            if (matched.earliestMs == null || ts.primary_ms < matched.earliestMs) {
              matched.earliestMs = ts.primary_ms;
              matched.earliestIso = ts.published_at;
            }
          }
          if (matched.articles.length > 1) matched.is_update_cluster = true;
        }
      }
    });

    clusters.forEach(function (c) {
      c.articles.sort(function (a, b) {
        return compareRecords({ primary_ms: a.published_ms, collected_at: a.collected_at, title: a.title }, { primary_ms: b.published_ms, collected_at: b.collected_at, title: b.title }, 'desc', {
          getMs: function (x) { return x.primary_ms; }
        });
      });
      delete c._tokens;
    });

    clusters.sort(function (a, b) {
      if (sortMode === 'coverage') {
        var cd = b.sources.length - a.sources.length;
        if (cd !== 0) return cd;
      }
      if (a.latestMs == null && b.latestMs != null) return 1;
      if (a.latestMs != null && b.latestMs == null) return -1;
      if (a.latestMs != null && b.latestMs != null && a.latestMs !== b.latestMs) {
        return sortMode === 'chronological_asc' ? (a.latestMs - b.latestMs) : (b.latestMs - a.latestMs);
      }
      return String(a.title || '').localeCompare(String(b.title || ''), 'es');
    });

    return clusters;
  }

  function classifyBriefingDomains(item) {
    var text = fold([
      item && (item.title || item.titulo),
      item && (item.summary || item.resumen || item.snippet),
      item && (item.source || item.medio || item.fuente),
      item && item.category,
      item && (item.country || item.pais || item.region)
    ].join(' '));

    var matched = [];
    BRIEFING_CATEGORIES.forEach(function (cat) {
      var hits = 0;
      for (var i = 0; i < cat.keywords.length; i++) {
        if (text.indexOf(cat.keywords[i]) >= 0) hits++;
      }
      if (hits > 0) matched.push({ id: cat.id, label: cat.label, score: hits });
    });

    var srcF = fold(item && (item.source || item.medio || ''));
    if (item && (item.category === 'Provincial' || /tribuno|quepasasalta|fm899|aries|informatesalta|salta|cuarto|cuerpopolitico|salta4400|defrentesalta/.test(srcF))) {
      if (!matched.some(function (m) { return m.id === 'salta'; })) {
        matched.unshift({ id: 'salta', label: 'Salta', score: 2 });
      }
    } else if (item && item.category === 'Nacional') {
      if (!matched.some(function (m) { return m.id === 'argentina'; })) {
        matched.push({ id: 'argentina', label: 'Argentina', score: 1 });
      }
    } else if (item && item.region && !matched.some(function (m) { return m.id === 'mundo_relevante'; })) {
      matched.push({ id: 'mundo_relevante', label: 'Mundo relevante', score: 2 });
    }

    if (!matched.length) {
      matched.push({ id: 'argentina', label: 'Argentina', score: 0 });
    }

    matched.sort(function (a, b) { return b.score - a.score; });
    return matched.map(function (m) { return m.id; });
  }

  function detectTemporalAnomalies(items, options) {
    var opts = options || {};
    var nowMs = opts.nowMs != null ? Number(opts.nowMs) : Date.now();
    var list = Array.isArray(items) ? items : [];
    var missingPrimary = 0;
    var futurePub = 0;
    var invertedPubCap = 0;
    var invalidRaw = 0;
    var delayedCap = 0;
    var samples = { future: [], inverted: [], missing: [], invalid: [] };

    list.forEach(function (it) {
      var ts = extractTimestamps(it, { nowMs: nowMs });
      var label = String((it && (it.title || it.titulo || it.n || it.nombre || it.id)) || 'Registro').slice(0, 90);
      if (ts.raw_primary_invalid) {
        invalidRaw++;
        if (samples.invalid.length < 5) samples.invalid.push(label);
      }
      if (ts.primary_ms == null) {
        missingPrimary++;
        if (samples.missing.length < 5) samples.missing.push(label);
      }
      if (ts.primary_ms != null && ts.primary_ms > nowMs + HOUR_MS) {
        futurePub++;
        if (samples.future.length < 5) samples.future.push(label + ' (' + (ts.primary_iso || '') + ')');
      }
      if (ts.inverted_pub_vs_capture) {
        invertedPubCap++;
        if (samples.inverted.length < 5) samples.inverted.push(label + ' (pub ' + (ts.published_at || '').slice(0, 10) + ' > cap ' + (ts.collected_at || '').slice(0, 10) + ')');
      }
      if (ts.delayed_capture_old_news) {
        delayedCap++;
      }
    });

    return {
      total_checked: list.length,
      missing_primary_date: missingPrimary,
      future_publication: futurePub,
      inverted_pub_vs_capture: invertedPubCap,
      invalid_year_or_placeholder: invalidRaw,
      delayed_capture_old_news: delayedCap,
      samples: samples
    };
  }

  function inferEpistemicLabel(item) {
    var it = item || {};
    var explicit = fold(it.epistemic_state || it.estado_epistemico || '');
    if (explicit) {
      var found = EPISTEMIC_STATES.find(function (s) { return s.id === explicit || fold(s.label) === explicit; });
      if (found) return found;
    }
    var nat = fold(it.naturaleza_valor || it.naturaleza || '');
    if (/discrepancia/.test(nat)) return EPISTEMIC_STATES[5];
    if (/hipotesis/.test(nat)) return EPISTEMIC_STATES[4];
    if (/estimacion|proyeccion|inferencia/.test(nat)) return EPISTEMIC_STATES[3];
    if (/no_disponible|pendiente|incompleto/.test(nat)) return EPISTEMIC_STATES[6];
    if (it.quote || /declaracion|cita/.test(nat)) return EPISTEMIC_STATES[1];
    if (it.source_type === 'oficial' || /boletin oficial|indec|bcra|ckan|tribunal electoral|boletin_oficial|gobierno/i.test(String(it.source || it.fuente || it.fuente_oficial || ''))) {
      return EPISTEMIC_STATES[0];
    }
    if (it.source || it.link) return EPISTEMIC_STATES[2];
    return EPISTEMIC_STATES[6];
  }

  /* Calcula diferencias temporales entre la ventana actual y la ventana equivalente anterior */
  function analyzeTemporalDelta(allItems, options) {
    var opts = options || {};
    var winId = opts.windowId || '6h';
    var currentRes = filterByWindow(allItems, opts);
    var curClusters = clusterStories(currentRes.items, opts);

    var prevRes = null;
    var prevClusters = [];
    if (currentRes.startMs != null && currentRes.endMs != null) {
      var span = Math.max(HOUR_MS, currentRes.endMs - currentRes.startMs);
      prevRes = filterByWindow(allItems, {
        windowId: 'custom',
        customFrom: currentRes.startMs - span,
        customTo: currentRes.startMs - 1
      });
      prevClusters = clusterStories(prevRes.items, opts);
    }

    var prevKeys = new Set(prevClusters.map(function (c) { return c.exactKey; }).filter(Boolean));
    var newEvents = [];
    var updatesToPrior = [];

    curClusters.forEach(function (c) {
      if (c.exactKey && prevKeys.has(c.exactKey)) {
        updatesToPrior.push(c);
      } else {
        newEvents.push(c);
      }
    });

    var discrepancies = [];
    curClusters.forEach(function (c) {
      if (c.articles.length >= 2) {
        var datesFound = [];
        c.articles.forEach(function (a) {
          var m = String(a.title || '').match(/\b(\d{1,2}\s+de\s+[a-zñáéíóú]+(?:\s+de\s+20\d{2})?)\b/gi);
          if (m) m.forEach(function (x) { if (datesFound.indexOf(x.toLowerCase()) < 0) datesFound.push(x.toLowerCase()); });
        });
        if (datesFound.length > 1) {
          discrepancies.push({
            cluster_id: c.cluster_id,
            title: c.title,
            detail: 'Citas de fechas distintas entre cobertura de medios: ' + datesFound.join(' vs '),
            sources: c.sources
          });
        }
      }
    });

    return {
      windowId: winId,
      ref: currentRes.ref,
      startIso: currentRes.startIso,
      endIso: currentRes.endIso,
      publications_count: currentRes.items.length,
      unique_events_count: curClusters.length,
      prev_publications_count: prevRes ? prevRes.items.length : null,
      prev_unique_events_count: prevRes ? prevClusters.length : null,
      delta_publications: prevRes ? (currentRes.items.length - prevRes.items.length) : null,
      delta_unique_events: prevRes ? (curClusters.length - prevClusters.length) : null,
      new_events: newEvents,
      updates_to_prior_events: updatesToPrior,
      continuities: updatesToPrior.map(function (c) { return c.title; }).slice(0, 8),
      discrepancies: discrepancies,
      excluded_old_captured_late: currentRes.excludedOldCapturedLate,
      excluded_no_published_date: currentRes.excludedNoPublishedDate,
      excluded_future_anomalies: currentRes.excludedFutureAnomalies,
      clusters: curClusters
    };
  }

  /* Clasifica y audita fuentes (Salta / Argentina / Mundo) separando actualizables vs estáticas/manuales */
  function evaluateSourcesFreshness(datasets) {
    var ds = datasets || {};
    var nowMs = ds.nowMs != null ? Number(ds.nowMs) : Date.now();
    var out = [];

    var cicloList = (ds.ciclo && Array.isArray(ds.ciclo.fuentes)) ? ds.ciclo.fuentes : [];
    cicloList.forEach(function (f) {
      var ts = f.fecha_verificacion || null;
      var ok = f.estado_ciclo === 'actualizacion_verificada' && !f.error;
      var autoUpdatable = !/manual|html institucional estatico/i.test(String(f.metodo_acceso || ''));
      out.push({
        id: f.fuente_id || f.clave || f.nombre,
        nombre: f.nombre || f.fuente_id,
        ambito: f.jurisdiccion || 'Salta / Nacional',
        grupo: /internacional/i.test(String(f.jurisdiccion || '')) ? 'Mundo / Internacional' : (/salta/i.test(String(f.jurisdiccion || '')) ? 'Salta' : 'Argentina'),
        metodo: f.metodo_acceso || 'API / CSV',
        actualizable_automatica: autoUpdatable,
        estado: ok ? 'ok' : (f.error ? 'error' : (f.estado_ciclo || 'sin_dato')),
        ultima_actualizacion: ts,
        ultima_captura_exitosa: ok ? ts : null,
        ultimo_error: f.error || null,
        http_status: f.http_status || null,
        registros: f.registros != null ? f.registros : null,
        url: f.url || f.dataset_url || ''
      });
    });

    var ofSources = (ds.oficiales_status && ds.oficiales_status.sources) ? Object.values(ds.oficiales_status.sources) : [];
    ofSources.forEach(function (s) {
      var ok = s.state === 'ok';
      var ts = ds.oficiales_status.generated_at || s.checked_at || null;
      out.push({
        id: 'OF-' + (s.id || s.name),
        nombre: s.name || s.id,
        ambito: /nacion/i.test(String(s.name || '')) ? 'Nacional' : 'Salta',
        grupo: /nacion/i.test(String(s.name || '')) ? 'Argentina' : 'Salta',
        metodo: 'Recolector oficial (RSS/HTML público)',
        actualizable_automatica: true,
        estado: ok ? 'ok' : (s.state || 'error'),
        ultima_actualizacion: ts,
        ultima_captura_exitosa: ok ? ts : null,
        ultimo_error: ok ? null : (s.message || 'Sin respuesta válida'),
        http_status: null,
        registros: s.items != null ? s.items : null,
        url: s.url || ''
      });
    });

    var nomSources = (ds.nomina_status && ds.nomina_status.sources) ? Object.values(ds.nomina_status.sources) : [];
    nomSources.forEach(function (s) {
      var manual = s.state === 'manual';
      var ok = s.state === 'ok';
      var ts = ds.nomina_status.generated_at || null;
      out.push({
        id: 'NOM-' + (s.id || s.name),
        nombre: 'Nómina · ' + (s.name || s.id),
        ambito: /nacion/i.test(String(s.name || '')) ? 'Nacional' : 'Salta',
        grupo: /nacion/i.test(String(s.name || '')) ? 'Argentina' : 'Salta',
        metodo: manual ? 'Curación manual / PDF oficial' : 'Lectura automática diaria',
        actualizable_automatica: !manual,
        estado: ok ? 'ok' : (manual ? 'manual_estatica' : (s.state || 'error')),
        ultima_actualizacion: ts,
        ultima_captura_exitosa: ok ? ts : null,
        ultimo_error: (ok || manual) ? null : (s.message || 'Error en lectura de nómina'),
        http_status: null,
        registros: s.count != null ? s.count : null,
        url: s.url || ''
      });
    });

    var intMedios = (ds.internacional_status && ds.internacional_status.medios) ? Object.entries(ds.internacional_status.medios) : [];
    intMedios.forEach(function (entry) {
      var name = entry[0];
      var info = entry[1] || {};
      var ok = info.state === 'ok';
      var ts = info.checked_at || ds.internacional_status.generated_at || null;
      out.push({
        id: 'INT-' + fold(name).replace(/[^a-z0-9]+/g, '-'),
        nombre: name + ' (' + (info.region || 'Internacional') + ')',
        ambito: info.region || 'Internacional',
        grupo: 'Mundo / Internacional',
        metodo: 'RSS público internacional (' + (info.via || 'rss') + ')',
        actualizable_automatica: true,
        estado: ok ? 'ok' : (info.state || 'error'),
        ultima_actualizacion: ts,
        ultima_captura_exitosa: ok ? ts : null,
        ultimo_error: ok ? null : (info.message || 'Error de lectura RSS'),
        http_status: null,
        registros: info.items != null ? info.items : 0,
        url: ''
      });
    });

    out.sort(function (a, b) {
      return compareRecords(
        { fecha_publicacion: a.ultima_actualizacion, title: a.nombre },
        { fecha_publicacion: b.ultima_actualizacion, title: b.nombre },
        'desc'
      );
    });

    var okCount = out.filter(function (x) { return x.estado === 'ok'; }).length;
    var errCount = out.filter(function (x) { return x.ultimo_error || x.estado === 'error'; }).length;
    var autoCount = out.filter(function (x) { return x.actualizable_automatica; }).length;
    var staticCount = out.length - autoCount;
    var latestMs = null;
    out.forEach(function (x) {
      var m = toMs(x.ultima_actualizacion);
      if (m != null && (latestMs == null || m > latestMs)) latestMs = m;
    });

    return {
      total: out.length,
      ok: okCount,
      errors: errCount,
      auto_updatable: autoCount,
      non_auto_or_static: staticCount,
      latest_capture_iso: latestMs != null ? new Date(latestMs).toISOString() : null,
      hours_since_latest_capture: latestMs != null ? Math.round((nowMs - latestMs) / HOUR_MS * 10) / 10 : null,
      execution_model_note: 'Los archivos en data/ provienen de recolectores externos o programados (GitHub Actions / scripts Python). Esta interfaz web no finge ejecución en vivo 24/7 cuando se sirve como sitio estático.',
      non_continuous_datasets: NON_CONTINUOUS_DATASETS,
      sources: out
    };
  }

  return {
    SALTA_TZ: SALTA_TZ,
    TEMPORAL_ROLES: TEMPORAL_ROLES,
    EPISTEMIC_STATES: EPISTEMIC_STATES,
    WINDOWS: WINDOWS,
    BRIEFING_CATEGORIES: BRIEFING_CATEGORIES,
    NON_CONTINUOUS_DATASETS: NON_CONTINUOUS_DATASETS,
    fold: fold,
    parseTemporalValue: parseTemporalValue,
    parseDate: parseDate,
    toMs: toMs,
    formatSalta: formatSalta,
    formatSaltaDateTime: formatSalta,
    saltaDateKey: saltaDateKey,
    formatDualTimestamps: formatDualTimestamps,
    extractTimestamps: extractTimestamps,
    compareRecords: compareRecords,
    sortRecords: sortRecords,
    resolveReferencePoint: resolveReferencePoint,
    filterByWindow: filterByWindow,
    clusterStories: clusterStories,
    classifyBriefingDomains: classifyBriefingDomains,
    detectTemporalAnomalies: detectTemporalAnomalies,
    inferEpistemicLabel: inferEpistemicLabel,
    analyzeTemporalDelta: analyzeTemporalDelta,
    evaluateSourcesFreshness: evaluateSourcesFreshness
  };
});
