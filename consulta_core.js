/* ===== NEWAR · Etapa 9/10 — Núcleo puro de consulta, trazabilidad y resolución territorial =====
   Compatible con navegador (window.NewarConsultaCore) y Node.js (module.exports) para pruebas unitarias.
   Respeta estrictamente:
   - SOURCE -> OBSERVATION -> EVIDENCE -> [INFERENCE ->] ASSERTION -> ASSERTION_DECISION -> PROJECTION
   - Separación entre estado epistémico (aceptada/rechazada/en_conflicto/pendiente) y canónico (vigente/historica/ninguno)
   - Separación de homónimos sin fusión automática indebida
   - Honestidad ante faltantes, fuentes bloqueadas o ausencia de evidencia (nunca inventa datos) */

(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewarConsultaCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var _CACHE_CAP = 4096;
  var _foldCache = new Map();
  var _hostCache = new Map();
  var _fonCache = new Map();

  function _cacheSet(map, k, v) {
    if (map.size >= _CACHE_CAP) map.clear();
    map.set(k, v);
    return v;
  }

  function foldTxt(s) {
    var raw = String(s == null ? '' : s);
    var cached = _foldCache.get(raw);
    if (cached !== undefined) return cached;
    return _cacheSet(_foldCache, raw, raw
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase());
  }

  function safeUrl(u) {
    var s = String(u == null ? '' : u).trim();
    return /^https?:\/\/[^\s"'<>]+$/i.test(s) ? s : '';
  }

  function getHost(u) {
    var su = safeUrl(u);
    if (!su) return '';
    var cached = _hostCache.get(su);
    if (cached !== undefined) return cached;
    var host = '';
    try {
      host = new URL(su).hostname.replace(/^www\./i, '').toLowerCase();
    } catch (_) {
      host = '';
    }
    return _cacheSet(_hostCache, su, host);
  }

  var DEPTO_ALIASES = {
    'anta': 'anta',
    'cachi': 'cachi',
    'cafayate': 'cafayate',
    'capital': 'capital',
    'cerrillos': 'cerrillos',
    'chicoana': 'chicoana',
    'general guemes': 'guemes',
    'gral guemes': 'guemes',
    'guemes': 'guemes',
    'general jose de san martin': 'san martin',
    'gral jose de san martin': 'san martin',
    'general san martin': 'san martin',
    'san martin': 'san martin',
    'guachipas': 'guachipas',
    'iruya': 'iruya',
    'la caldera': 'la caldera',
    'la candelaria': 'la candelaria',
    'la poma': 'la poma',
    'la vina': 'la vina',
    'los andes': 'los andes',
    'metan': 'metan',
    'molinos': 'molinos',
    'oran': 'oran',
    'rivadavia': 'rivadavia',
    'rosario de la frontera': 'rosario de la frontera',
    'r de la frontera': 'rosario de la frontera',
    'rosario de lerma': 'rosario de lerma',
    'san carlos': 'san carlos',
    'santa victoria': 'santa victoria'
  };

  function normDeptoKey(name) {
    var f = foldTxt(name)
      .replace(/[.,]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!f) return '';
    if (DEPTO_ALIASES[f]) return DEPTO_ALIASES[f];
    var stripped = f.replace(/^(general|gral)\s+(jose de\s+)?/, '').trim();
    return DEPTO_ALIASES[stripped] || stripped;
  }

  /* ---------- Fonética y similitud aproximada ---------- */
  function fon(s) {
    var raw = String(s == null ? '' : s);
    var cached = _fonCache.get(raw);
    if (cached !== undefined) return cached;
    return _cacheSet(_fonCache, raw, foldTxt(raw)
      .replace(/ll/g, 'y')
      .replace(/qu/g, 'k')
      .replace(/c(?=[ei])/g, 's')
      .replace(/z/g, 's')
      .replace(/c/g, 'k')
      .replace(/v/g, 'b')
      .replace(/h/g, '')
      .replace(/(.)\1+/g, '$1'));
  }

  function lev(a, b) {
    var m = a.length;
    var n = b.length;
    if (!m) return n;
    if (!n) return m;
    var d = [];
    for (var i = 0; i <= m; i++) {
      d[i] = [i];
      for (var j = 1; j <= n; j++) {
        d[i][j] = i === 0 ? j : 0;
      }
    }
    for (var ii = 1; ii <= m; ii++) {
      for (var jj = 1; jj <= n; jj++) {
        var cost = a[ii - 1] === b[jj - 1] ? 0 : 1;
        d[ii][jj] = Math.min(
          d[ii - 1][jj] + 1,
          d[ii][jj - 1] + 1,
          d[ii - 1][jj - 1] + cost
        );
      }
    }
    return d[m][n];
  }

  function tokenScore(qTok, targetTok, qFonOpt) {
    if (!qTok || !targetTok) return 0;
    if (targetTok === qTok) return 4;
    if (targetTok.indexOf(qTok) === 0) return 3;
    var fa = qFonOpt !== undefined ? qFonOpt : fon(qTok);
    var fb = fon(targetTok);
    if (fa.length >= 3 && (fb === fa || fb.indexOf(fa) === 0)) return 2;
    var tol = fa.length >= 8 ? 2 : (fa.length >= 5 ? 1 : 0);
    if (tol && Math.abs(fa.length - fb.length) <= tol && lev(fa, fb) <= tol) return 1;
    return 0;
  }

  function matchTextScore(rawQuery, text) {
    var q = foldTxt(rawQuery).trim();
    if (!q) return { matched: false, score: 0, exact: false };
    var hay = foldTxt(text);
    if (!hay) return { matched: false, score: 0, exact: false };
    if (hay.indexOf(q) >= 0) {
      return { matched: true, score: q.length >= 4 ? 10 : 7, exact: true };
    }
    var qToks = q.split(/[^a-z0-9]+/).filter(Boolean);
    var tToks = hay.split(/[^a-z0-9]+/).filter(Boolean);
    if (!qToks.length || !tToks.length) return { matched: false, score: 0, exact: false };
    var total = 0;
    var allExact = true;
    for (var i = 0; i < qToks.length; i++) {
      var qt = qToks[i];
      var qf = fon(qt);
      var best = 0;
      for (var j = 0; j < tToks.length; j++) {
        var sc = tokenScore(qt, tToks[j], qf);
        if (sc > best) {
          best = sc;
          if (best === 4) break;
        }
      }
      if (!best) return { matched: false, score: 0, exact: false };
      if (best < 3) allExact = false;
      total += best;
    }
    return { matched: true, score: total, exact: allExact };
  }

  /* ---------- Índice de trazabilidad documental (Etapa 4 -> Etapa 9) ---------- */
  function toList(val) {
    if (Array.isArray(val)) return val;
    if (val && typeof val === 'object') return Object.values(val);
    return [];
  }

  function buildTraceIndex(td, fuentesIndex) {
    var fi = fuentesIndex && typeof fuentesIndex === 'object' ? fuentesIndex : {};
    var fuentesMap = fi.fuentes && typeof fi.fuentes === 'object' ? fi.fuentes : {};
    var recursosMap = fi.recursos && typeof fi.recursos === 'object' ? fi.recursos : {};

    var raw = td && typeof td === 'object' ? td : {};
    var docsMap = raw.documents && typeof raw.documents === 'object' && !Array.isArray(raw.documents) ? raw.documents : {};
    var repsMap = raw.representations && typeof raw.representations === 'object' && !Array.isArray(raw.representations) ? raw.representations : {};
    var obsMap = raw.observations && typeof raw.observations === 'object' && !Array.isArray(raw.observations) ? raw.observations : {};
    var evsMap = raw.evidences && typeof raw.evidences === 'object' && !Array.isArray(raw.evidences) ? raw.evidences : {};
    var infsMap = raw.inferences && typeof raw.inferences === 'object' && !Array.isArray(raw.inferences) ? raw.inferences : {};
    var assertsMap = raw.assertions && typeof raw.assertions === 'object' && !Array.isArray(raw.assertions) ? raw.assertions : {};
    var decisionsList = Array.isArray(raw.decisions) ? raw.decisions.slice() : toList(raw.decisions);

    decisionsList.sort(function (a, b) {
      var oa = typeof a.orden === 'number' ? a.orden : 999999;
      var ob = typeof b.orden === 'number' ? b.orden : 999999;
      if (oa !== ob) return oa - ob;
      return String(a.fecha_decision || '').localeCompare(String(b.fecha_decision || ''));
    });

    var repsByDoc = {};
    toList(repsMap).forEach(function (r) {
      if (!r || !r.documento_id) return;
      (repsByDoc[r.documento_id] = repsByDoc[r.documento_id] || []).push(r);
    });

    var obsByDoc = {};
    toList(obsMap).forEach(function (o) {
      if (!o || !o.documento_id) return;
      (obsByDoc[o.documento_id] = obsByDoc[o.documento_id] || []).push(o);
    });

    var evsByAssert = {};
    var evsByObs = {};
    toList(evsMap).forEach(function (ev) {
      if (!ev) return;
      if (ev.afirmacion_id) (evsByAssert[ev.afirmacion_id] = evsByAssert[ev.afirmacion_id] || []).push(ev);
      if (ev.observacion_id) (evsByObs[ev.observacion_id] = evsByObs[ev.observacion_id] || []).push(ev);
    });

    var infsByAssert = {};
    toList(infsMap).forEach(function (inf) {
      if (!inf || !inf.produce_assertion_id) return;
      (infsByAssert[inf.produce_assertion_id] = infsByAssert[inf.produce_assertion_id] || []).push(inf);
    });

    var decsByAssert = {};
    decisionsList.forEach(function (dec) {
      if (!dec || !dec.afirmacion_id) return;
      (decsByAssert[dec.afirmacion_id] = decsByAssert[dec.afirmacion_id] || []).push(dec);
    });

    var chainsByAssertion = {};
    var bySubject = {};
    var docToAssertions = {};
    var fuenteToAssertions = {};

    toList(assertsMap).forEach(function (as) {
      if (!as || !as.afirmacion_id) return;
      var aid = as.afirmacion_id;
      var evs = (evsByAssert[aid] || []).slice();
      var infs = (infsByAssert[aid] || []).slice();
      var decs = (decsByAssert[aid] || []).slice();

      var obsSet = {};
      var repSet = {};
      var docSet = {};
      var fuenteSet = {};
      var recursoSet = {};

      evs.forEach(function (ev) {
        if (ev.observacion_id && obsMap[ev.observacion_id]) {
          obsSet[ev.observacion_id] = obsMap[ev.observacion_id];
        }
      });

      infs.forEach(function (inf) {
        (inf.observacion_ids || []).forEach(function (oid) {
          if (obsMap[oid]) obsSet[oid] = obsMap[oid];
        });
        (inf.evidencia_ids || []).forEach(function (eid) {
          if (evsMap[eid] && !evs.some(function (x) { return x.evidencia_id === eid; })) {
            evs.push(evsMap[eid]);
            if (evsMap[eid].observacion_id && obsMap[evsMap[eid].observacion_id]) {
              obsSet[evsMap[eid].observacion_id] = obsMap[evsMap[eid].observacion_id];
            }
          }
        });
      });

      var observations = Object.values(obsSet);
      observations.forEach(function (o) {
        if (o.representacion_id && repsMap[o.representacion_id]) {
          repSet[o.representacion_id] = repsMap[o.representacion_id];
        }
        if (o.documento_id && docsMap[o.documento_id]) {
          docSet[o.documento_id] = docsMap[o.documento_id];
        }
        if (o.fuente_id) {
          fuenteSet[o.fuente_id] = fuentesMap[o.fuente_id] || { fuente_id: o.fuente_id };
        }
        if (o.recurso_id) {
          recursoSet[o.recurso_id] = recursosMap[o.recurso_id] || { recurso_id: o.recurso_id };
        }
      });

      var documents = Object.values(docSet);
      documents.forEach(function (d) {
        if (d.fuente_id) fuenteSet[d.fuente_id] = fuentesMap[d.fuente_id] || { fuente_id: d.fuente_id };
        if (d.recurso_id) recursoSet[d.recurso_id] = recursosMap[d.recurso_id] || { recurso_id: d.recurso_id };
        (docToAssertions[d.documento_id] = docToAssertions[d.documento_id] || []).push(aid);
      });

      Object.keys(fuenteSet).forEach(function (fid) {
        (fuenteToAssertions[fid] = fuenteToAssertions[fid] || []).push(aid);
      });

      var hasContradiction = evs.some(function (e) { return e.caracter === 'contradiccion'; });
      var hasSupport = evs.some(function (e) { return e.caracter === 'respaldo'; });
      var hasBlockedDoc = documents.some(function (d) { return d.estado_disponibilidad && d.estado_disponibilidad !== 'disponible'; });

      var chain = {
        afirmacion_id: aid,
        assertion: as,
        decisions: decs,
        evidences: evs,
        inferences: infs,
        observations: observations,
        representations: Object.values(repSet),
        documents: documents,
        fuentes: Object.values(fuenteSet),
        recursos: Object.values(recursoSet),
        hasContradiction: hasContradiction,
        hasSupport: hasSupport,
        hasBlockedDoc: hasBlockedDoc
      };

      chainsByAssertion[aid] = chain;
      if (as.entidad_o_sujeto) {
        (bySubject[as.entidad_o_sujeto] = bySubject[as.entidad_o_sujeto] || []).push(chain);
      }
    });

    var byDocId = {};
    var byExtId = {};
    var byUrl = {};
    var byFuenteId = {};

    toList(docsMap).forEach(function (doc) {
      if (!doc || !doc.documento_id) return;
      var did = doc.documento_id;
      var obs = obsByDoc[did] || [];
      var reps = repsByDoc[did] || [];
      var evs = [];
      obs.forEach(function (o) {
        (evsByObs[o.observacion_id] || []).forEach(function (ev) {
          evs.push(ev);
        });
      });
      var assertionIds = docToAssertions[did] || [];
      var entry = {
        documento_id: did,
        document: doc,
        fuente: doc.fuente_id ? (fuentesMap[doc.fuente_id] || { fuente_id: doc.fuente_id }) : null,
        recurso: doc.recurso_id ? (recursosMap[doc.recurso_id] || { recurso_id: doc.recurso_id }) : null,
        representations: reps,
        observations: obs,
        evidences: evs,
        assertionIds: assertionIds,
        assertions: assertionIds.map(function (aid) { return chainsByAssertion[aid]; }).filter(Boolean)
      };
      byDocId[did] = entry;
      if (doc.identificador_externo) byExtId[doc.identificador_externo] = entry;
      if (doc.url_original) byUrl[doc.url_original] = entry;
      if (doc.url_canonica) byUrl[doc.url_canonica] = entry;
      if (doc.fuente_id) {
        (byFuenteId[doc.fuente_id] = byFuenteId[doc.fuente_id] || { docs: [], observations: [], assertionIds: [] }).docs.push(entry);
        obs.forEach(function (o) { byFuenteId[doc.fuente_id].observations.push(o); });
      }
    });

    Object.keys(fuenteToAssertions).forEach(function (fid) {
      byFuenteId[fid] = byFuenteId[fid] || { docs: [], observations: [], assertionIds: [] };
      byFuenteId[fid].assertionIds = fuenteToAssertions[fid];
    });

    var allDocs = toList(docsMap);
    var allReps = toList(repsMap);
    var allObs = toList(obsMap);
    var allEvs = toList(evsMap);
    var allInfs = toList(infsMap);
    var allAsserts = toList(assertsMap);

    var stats = {
      documents: allDocs.length,
      representations: allReps.length,
      observations: allObs.length,
      evidences: allEvs.length,
      contradicciones: allEvs.filter(function (e) { return e.caracter === 'contradiccion'; }).length,
      respaldos: allEvs.filter(function (e) { return e.caracter === 'respaldo'; }).length,
      inferences: allInfs.length,
      assertions: allAsserts.length,
      decisions: decisionsList.length,
      assertionsVigentes: allAsserts.filter(function (a) { return a.estado_canonico === 'vigente'; }).length,
      assertionsHistoricas: allAsserts.filter(function (a) { return a.estado_canonico === 'historica'; }).length,
      assertionsRechazadas: allAsserts.filter(function (a) { return a.estado_epistemico === 'rechazada'; }).length,
      docsBloqueados: allDocs.filter(function (d) { return d.estado_disponibilidad && d.estado_disponibilidad !== 'disponible'; }).length
    };

    return {
      raw: raw,
      chainsByAssertion: chainsByAssertion,
      chains: Object.values(chainsByAssertion),
      bySubject: bySubject,
      byDocId: byDocId,
      byExtId: byExtId,
      byUrl: byUrl,
      byFuenteId: byFuenteId,
      stats: stats
    };
  }

  /* ---------- Resolución de fuente para registros heterogéneos ---------- */
  var SOURCE_INDEX_CACHE = typeof WeakMap === 'function' ? new WeakMap() : null;

  function getSourceLookup(fi) {
    if (SOURCE_INDEX_CACHE && SOURCE_INDEX_CACHE.has(fi)) {
      return SOURCE_INDEX_CACHE.get(fi);
    }
    var fuentesList = toList(fi.fuentes);
    var recursosList = toList(fi.recursos);
    var resUrls = [];
    for (var i = 0; i < recursosList.length; i++) {
      var r = recursosList[i];
      var ru = r && (r.url_canonica || r.url || '');
      if (ru) resUrls.push({ r: r, u: ru });
    }
    var fuUrls = [];
    var byHost = {};
    for (var j = 0; j < fuentesList.length; j++) {
      var f = fuentesList[j];
      if (!f) continue;
      var fu = f.url_canonica || f.url_original || '';
      if (fu) {
        fuUrls.push({ f: f, u: fu });
        var fh = getHost(fu);
        if (fh) {
          (byHost[fh] = byHost[fh] || []).push(f);
        }
      }
    }
    Object.keys(byHost).forEach(function (h) {
      byHost[h].sort(function (a, b) {
        return String(a.confiabilidad_documental || 'Z').localeCompare(String(b.confiabilidad_documental || 'Z'));
      });
    });
    var lookup = { resUrls: resUrls, fuUrls: fuUrls, byHost: byHost };
    if (SOURCE_INDEX_CACHE) SOURCE_INDEX_CACHE.set(fi, lookup);
    return lookup;
  }

  function resolveSourceForRecord(record, fuentesIndex) {
    if (!record || typeof record !== 'object') return null;
    var fi = fuentesIndex && typeof fuentesIndex === 'object' ? fuentesIndex : {};
    var fuentesMap = fi.fuentes && typeof fi.fuentes === 'object' ? fi.fuentes : {};
    var recursosMap = fi.recursos && typeof fi.recursos === 'object' ? fi.recursos : {};

    var recFuente = null;
    var recRecurso = record.recurso_id ? (recursosMap[record.recurso_id] || null) : null;

    if (record.fuente_id && fuentesMap[record.fuente_id]) {
      recFuente = fuentesMap[record.fuente_id];
    } else if (recRecurso && recRecurso.fuente_id && fuentesMap[recRecurso.fuente_id]) {
      recFuente = fuentesMap[recRecurso.fuente_id];
    }

    var targetUrl = record.url || record.source_url || record.link || '';
    var targetHost = getHost(targetUrl);
    var lookup = (!recFuente && (targetUrl || targetHost)) ? getSourceLookup(fi) : null;

    if (!recFuente && targetUrl && lookup) {
      for (var i = 0; i < lookup.resUrls.length; i++) {
        var ru = lookup.resUrls[i];
        if (targetUrl === ru.u || targetUrl.indexOf(ru.u) === 0) {
          recRecurso = ru.r;
          if (ru.r.fuente_id && fuentesMap[ru.r.fuente_id]) recFuente = fuentesMap[ru.r.fuente_id];
          break;
        }
      }
    }

    if (!recFuente && targetHost && lookup) {
      for (var j = 0; j < lookup.fuUrls.length; j++) {
        var fu = lookup.fuUrls[j];
        if (targetUrl && (targetUrl === fu.u || targetUrl.indexOf(fu.u) === 0)) {
          recFuente = fu.f;
          break;
        }
      }
      if (!recFuente) {
        if (lookup.byHost[targetHost]) {
          recFuente = lookup.byHost[targetHost][0];
        } else {
          var parts = targetHost.split('.');
          for (var p = 1; p < parts.length - 1; p++) {
            var parentHost = parts.slice(p).join('.');
            if (lookup.byHost[parentHost]) {
              recFuente = lookup.byHost[parentHost][0];
              break;
            }
          }
        }
      }
    }

    var fechaPublicacion = record.fecha_publicacion || record.published_iso || record.published || null;
    var fechaObservacion = record.fecha_observacion || record.verificado_en || record.first_seen || record.collected_at || record.fecha_incorporacion || null;

    if (!recFuente && !record.fuente_id && !fechaPublicacion && !fechaObservacion) {
      return null;
    }

    return {
      fuente_id: (recFuente && recFuente.fuente_id) || record.fuente_id || null,
      recurso_id: (recRecurso && recRecurso.recurso_id) || record.recurso_id || null,
      nombre_oficial: (recFuente && recFuente.nombre_oficial) || record.fuente || record.organismo || null,
      confiabilidad_documental: record.confiabilidad_documental || (recFuente && recFuente.confiabilidad_documental) || null,
      estado_verificacion: (recFuente && recFuente.estado_verificacion) || null,
      disponibilidad: (recFuente && recFuente.disponibilidad) || null,
      ambito: (recFuente && recFuente.ambito) || null,
      url_fuente: (recFuente && (recFuente.url_original || recFuente.url_canonica)) || safeUrl(targetUrl) || null,
      fecha_publicacion: fechaPublicacion,
      fecha_observacion: fechaObservacion,
      fuente: recFuente,
      recurso: recRecurso
    };
  }

  /* ---------- Cobertura territorial de los 60 municipios de Salta ---------- */
  function groupMunicipalitiesByDepto(fuentesIndex) {
    var fi = fuentesIndex && typeof fuentesIndex === 'object' ? fuentesIndex : {};
    var ms = Array.isArray(fi.municipios_salta) ? fi.municipios_salta : [];
    var fuentesMap = fi.fuentes && typeof fi.fuentes === 'object' ? fi.fuentes : {};

    var byDepto = {};
    var list = [];
    var stats = {
      total: ms.length,
      portal_propio_verificado: 0,
      ejecutivo_propio_verificado: 0,
      solo_hcd_propio: 0,
      portal_provincial_centralizado: 0,
      sin_portal_verificado: 0,
      otros_estados: 0,
      con_hcd_propio: 0
    };

    ms.forEach(function (m) {
      if (!m) return;
      var dk = normDeptoKey(m.departamento || m.departamento_norm || '');
      var ejFuente = m.fuente_id ? (fuentesMap[m.fuente_id] || null) : null;
      var hcdFuente = m.hcd_fuente_id ? (fuentesMap[m.hcd_fuente_id] || null) : null;
      var estado = m.estado_digital || 'sin_dato';
      var hasEjPropio = estado === 'portal_propio_verificado' && !!(m.fuente_id && m.fuente_id !== 'SAL-BO-MUN');
      var onlyHcdPropio = estado === 'portal_propio_verificado' && !hasEjPropio && !!m.hcd_fuente_id;

      if (estado === 'portal_propio_verificado') {
        stats.portal_propio_verificado++;
        if (hasEjPropio) stats.ejecutivo_propio_verificado++;
        else if (onlyHcdPropio) stats.solo_hcd_propio++;
      } else if (estado === 'portal_provincial_centralizado') stats.portal_provincial_centralizado++;
      else if (estado === 'sin_portal_verificado') stats.sin_portal_verificado++;
      else stats.otros_estados++;
      if (m.hcd_fuente_id) stats.con_hcd_propio++;

      var enriched = {
        municipio: m.municipio,
        municipio_norm: m.municipio_norm || foldTxt(m.municipio),
        departamento: m.departamento,
        depto_key: dk,
        estado_digital: estado,
        hasEjecutivoPropio: hasEjPropio,
        soloHcdPropio: onlyHcdPropio,
        hasHcdPropio: !!m.hcd_fuente_id,
        fuente_id: m.fuente_id || null,
        hcd_fuente_id: m.hcd_fuente_id || null,
        observaciones: m.observaciones || '',
        ejFuente: ejFuente,
        hcdFuente: hcdFuente
      };
      list.push(enriched);
      if (dk) {
        (byDepto[dk] = byDepto[dk] || []).push(enriched);
      }
    });

    Object.keys(byDepto).forEach(function (dk) {
      byDepto[dk].sort(function (a, b) {
        return String(a.municipio || '').localeCompare(String(b.municipio || ''), 'es');
      });
    });
    list.sort(function (a, b) {
      return String(a.municipio || '').localeCompare(String(b.municipio || ''), 'es');
    });

    return {
      byDepto: byDepto,
      list: list,
      stats: stats
    };
  }

  /* ---------- Ficha institucional completa de una fuente ---------- */
  function getInstitutionDetail(fuenteId, fuentesIndex, traceIndex) {
    if (!fuenteId || !fuentesIndex || !fuentesIndex.fuentes) return null;
    var f = fuentesIndex.fuentes[fuenteId];
    if (!f) return null;
    var recursosMap = fuentesIndex.recursos || {};
    var recursos = (f.recurso_ids || [])
      .map(function (rid) { return recursosMap[rid] || { recurso_id: rid }; });
    toList(recursosMap).forEach(function (r) {
      if (r && r.fuente_id === fuenteId && !recursos.some(function (x) { return x.recurso_id === r.recurso_id; })) {
        recursos.push(r);
      }
    });

    var municipios = (fuentesIndex.municipios_salta || []).filter(function (m) {
      return m && (m.fuente_id === fuenteId || m.hcd_fuente_id === fuenteId);
    });

    var tr = traceIndex && traceIndex.byFuenteId ? (traceIndex.byFuenteId[fuenteId] || null) : null;
    var assertions = [];
    if (tr && tr.assertionIds && traceIndex.chainsByAssertion) {
      assertions = tr.assertionIds.map(function (aid) { return traceIndex.chainsByAssertion[aid]; }).filter(Boolean);
    }

    return {
      fuente: f,
      recursos: recursos,
      municipios: municipios,
      documents: tr ? tr.docs : [],
      observations: tr ? tr.observations : [],
      assertions: assertions
    };
  }

  /* ---------- Utilidades comunes Etapa 10 ---------- */
  function isoDay(val) {
    if (!val) return '';
    var s = String(val).trim();
    var m = s.match(/^(\d{4}-\d{2}-\d{2})/);
    if (m) return m[1];
    var dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (dmy) {
      var dd = String(dmy[1]).padStart(2, '0');
      var mm = String(dmy[2]).padStart(2, '0');
      return dmy[3] + '-' + mm + '-' + dd;
    }
    var d = new Date(s);
    if (!isNaN(d)) {
      var y = d.getFullYear();
      var mo = String(d.getMonth() + 1).padStart(2, '0');
      var da = String(d.getDate()).padStart(2, '0');
      return y + '-' + mo + '-' + da;
    }
    return '';
  }

  function extractMetadataCodes(rawText) {
    var txt = String(rawText || '');
    var expedientes = [];
    var seenExp = Object.create(null);
    var expRe = /\b(?:Expte\.?\s*(?:N[°ºo.]*)?|Expediente\s*(?:N[°ºo.]*)?)\s*([0-9A-Za-z.\-\/]{3,28})/gi;
    var em;
    while ((em = expRe.exec(txt)) !== null) {
      var code = em[1].replace(/[.,;:]+$/, '');
      if (code && /\d/.test(code) && !seenExp[code]) {
        seenExp[code] = 1;
        expedientes.push(code);
      }
    }
    var normas = [];
    var seenNorm = Object.create(null);
    var normRe = /\b(Ley(?:\s+Provincial|\s+Nacional)?|Decreto(?:\s+de\s+Necesidad\s+y\s+Urgencia|\s+DNU)?|DNU|Resoluci[oó]n|Ordenanza|Disposici[oó]n)\s*(?:N[°ºo.]*)?\s*(\d[\d.\-\/]{0,18})/gi;
    var nm;
    while ((nm = normRe.exec(txt)) !== null) {
      var label = (nm[1].replace(/\s+/g, ' ').trim() + ' ' + nm[2].replace(/[.,;:]+$/, '')).trim();
      var key = foldTxt(label);
      if (label && !seenNorm[key]) {
        seenNorm[key] = 1;
        normas.push(label);
      }
    }
    return { expedientes: expedientes, normas: normas };
  }

  function inDateRange(dateStr, desde, hasta) {
    if (!desde && !hasta) return true;
    var d = isoDay(dateStr);
    if (!d) return false;
    if (desde && d < desde) return false;
    if (hasta && d > hasta) return false;
    return true;
  }

  /* ---------- Catálogo unificado de documentos y búsqueda interna ---------- */
  function parseContextosToSections(rec) {
    var secs = [];
    if (rec && Array.isArray(rec.destacados) && rec.destacados.length) {
      secs.push({
        pagina: null,
        etiqueta: 'Temas destacados leídos',
        texto: rec.destacados.map(function (d) {
          return '[' + (d.tipo || 'Ítem') + '] ' + (d.t || '');
        }).join('\n')
      });
    }
    if (rec && Array.isArray(rec.agenda) && rec.agenda.length) {
      secs.push({
        pagina: null,
        etiqueta: 'Orden del día (' + rec.agenda.length + ' ítems)',
        texto: rec.agenda.map(function (it, idx) { return (idx + 1) + '. ' + it; }).join('\n')
      });
    }
    if (rec && rec.extracto) {
      secs.push({
        pagina: rec.paginas ? 1 : null,
        etiqueta: 'Extracto de texto leído',
        texto: String(rec.extracto)
      });
    }
    if (rec && rec.contextos && typeof rec.contextos === 'object') {
      Object.entries(rec.contextos).forEach(function (pair) {
        var pid = pair[0];
        var txt = String(pair[1] || '');
        var pm = txt.match(/p[aá]g\.\s*(\d+)\s*:\s*(.+)$/i);
        secs.push({
          pagina: pm ? parseInt(pm[1], 10) : null,
          etiqueta: 'Mención a ' + pid,
          texto: pm ? pm[2] : txt,
          person_id: pid
        });
      });
    }
    if (rec && rec.contexto) {
      secs.push({
        pagina: null,
        etiqueta: 'Contexto extraído',
        texto: String(rec.contexto)
      });
    }
    if (rec && rec.resumen) {
      secs.push({
        pagina: null,
        etiqueta: 'Resumen registrado',
        texto: String(rec.resumen)
      });
    }
    return secs;
  }

  function buildDocumentCatalog(datasets, traceIndex) {
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var items = [];
    var byIdMap = {};
    var seenExt = {};
    var seenUrls = {};

    function addEntry(entry) {
      if (!entry || !entry.doc_id || byIdMap[entry.doc_id]) return;
      var txtBlob = [entry.titulo, entry.organismo]
        .concat((entry.secciones || []).map(function (s) { return s && s.texto; }))
        .filter(Boolean)
        .join(' ');
      var codes = extractMetadataCodes(txtBlob);
      entry.expedientes_detectados = codes.expedientes;
      entry.normas_detectadas = codes.normas;
      byIdMap[entry.doc_id] = entry;
      items.push(entry);
    }

    var rawCounts = {
      trazabilidad_documental: Object.keys(tr.byDocId || {}).length,
      oficiales: Array.isArray(ds.oficiales) ? ds.oficiales.filter(Boolean).length : 0,
      oficiales_archivo: Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo.filter(Boolean).length : 0,
      orden_del_dia: Array.isArray(ds.sesiones) ? ds.sesiones.filter(Boolean).length : 0
    };
    var rawTotal = rawCounts.trazabilidad_documental + rawCounts.oficiales + rawCounts.oficiales_archivo + rawCounts.orden_del_dia;
    var dedupCount = 0;

    // 1. Documentos trazados formalmente (data/trazabilidad_documental.json)
    Object.values(tr.byDocId || {}).forEach(function (t) {
      var d = t.document;
      var u = safeUrl(d.url_original || d.url_canonica);
      if (d.identificador_externo) seenExt[d.identificador_externo] = d.documento_id;
      if (u) seenUrls[u] = d.documento_id;
      var secs = [];
      (t.representations || []).forEach(function (rp) {
        if (rp.resumen_contenido || rp.extracto_texto || rp.ubicacion_o_referencia) {
          secs.push({
            pagina: null,
            etiqueta: 'Representación ' + (rp.representacion_id || '') + ' (' + (rp.tipo_representacion || rp.formato || 'texto') + ')',
            texto: [rp.resumen_contenido, rp.extracto_texto, rp.ubicacion_o_referencia].filter(Boolean).join('\n')
          });
        }
      });
      (t.observations || []).forEach(function (ob) {
        if (ob.que_se_observo) {
          secs.push({
            pagina: null,
            etiqueta: 'Observación ' + ob.observacion_id,
            texto: ob.que_se_observo + (ob.limitaciones ? '\nLimitaciones: ' + ob.limitaciones : '')
          });
        }
      });
      (t.evidences || []).forEach(function (ev) {
        if (ev.cita_o_referencia_textual) {
          var ub = ev.ubicacion_precisa || {};
          secs.push({
            pagina: ub.pagina != null ? ub.pagina : null,
            etiqueta: 'Evidencia ' + ev.evidencia_id + ' (' + (ev.caracter || 'respaldo') + ')',
            texto: ev.cita_o_referencia_textual
          });
        }
      });

      var isBlocked = !!(d.estado_disponibilidad && d.estado_disponibilidad !== 'disponible');
      var hasText = !isBlocked && secs.length > 0;
      addEntry({
        doc_id: d.documento_id,
        origen_coleccion: 'trazabilidad_documental',
        es_archivo: false,
        titulo: d.titulo || d.documento_id,
        organismo: d.organismo_emisor || '',
        jurisdiccion: d.jurisdiccion || '',
        tipo_documental: d.tipo_documental || 'Documento',
        formato: d.formato || 'PDF/Web',
        url_original: u,
        fuente_id: d.fuente_id || null,
        confiabilidad_documental: (t.fuente && t.fuente.confiabilidad_documental) || null,
        estado_disponibilidad: d.estado_disponibilidad || 'disponible',
        estado_lectura: isBlocked ? 'bloqueado_o_inaccesible' : (hasText ? 'texto_extraido' : 'sin_texto_extraible'),
        texto_extraible: hasText,
        paginas_leidas: null,
        fecha_publicacion: d.fecha_publicacion || null,
        fecha_observacion: d.fecha_incorporacion || null,
        personas_refs: [],
        secciones: secs,
        trace_doc_id: d.documento_id,
        raw: d
      });
    });

    // 2. Publicaciones oficiales recientes y archivo histórico
    var ofMerged = [];
    (Array.isArray(ds.oficiales) ? ds.oficiales : []).forEach(function (it) {
      if (it) ofMerged.push({ it: it, esArchivo: false });
    });
    (Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : []).forEach(function (it) {
      if (it) ofMerged.push({ it: it, esArchivo: true });
    });

    ofMerged.forEach(function (pair) {
      var it = pair.it;
      var u = safeUrl(it.url);
      if (it.id && seenExt[it.id]) { dedupCount++; return; }
      if (u && seenUrls[u]) { dedupCount++; return; }
      var docId = 'of:' + (it.id || u);
      if (byIdMap[docId]) { dedupCount++; return; }
      if (it.id) seenExt[it.id] = docId;
      if (u) seenUrls[u] = docId;

      var resolved = resolveSourceForRecord(it, fi);
      var secs = parseContextosToSections(it);
      var pdfFailed = it.pdf_leido === false;
      var hasExtract = secs.length > 0 && !pdfFailed;
      var estadoLectura = pdfFailed
        ? 'sin_texto_extraible'
        : (hasExtract ? 'texto_extraido' : 'metadatos_parciales');

      addEntry({
        doc_id: docId,
        origen_coleccion: pair.esArchivo ? 'oficiales_archivo' : 'oficiales',
        es_archivo: pair.esArchivo,
        titulo: it.titulo || docId,
        organismo: it.organismo || it.fuente || '',
        jurisdiccion: it.jurisdiccion || '',
        tipo_documental: it.tipo_acto || 'Publicación oficial',
        formato: (/\.pdf(\?|$)/i.test(u) || it.pdf_paginas || it.pdf_leido != null) ? 'PDF' : 'HTML/Web',
        url_original: u,
        fuente_id: resolved ? resolved.fuente_id : null,
        confiabilidad_documental: resolved ? resolved.confiabilidad_documental : null,
        estado_disponibilidad: (resolved && resolved.disponibilidad) || 'disponible',
        estado_lectura: estadoLectura,
        texto_extraible: hasExtract,
        pdf_leido: it.pdf_leido,
        pdf_motivo: it.pdf_motivo || null,
        paginas_leidas: typeof it.pdf_paginas === 'number' ? it.pdf_paginas : null,
        fecha_publicacion: it.fecha_publicacion || null,
        fecha_observacion: it.fecha_observacion || it.first_seen || null,
        personas_refs: Array.isArray(it.personas) ? it.personas : [],
        secciones: secs,
        trace_doc_id: null,
        raw: it
      });
    });

    // 3. Órdenes del día legislativas (data/orden_del_dia.json)
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).forEach(function (it) {
      if (!it) return;
      var u = safeUrl(it.url);
      if (it.id && seenExt[it.id]) { dedupCount++; return; }
      if (u && seenUrls[u]) { dedupCount++; return; }
      var docId = 'odd:' + (it.id || u);
      if (byIdMap[docId]) { dedupCount++; return; }
      var resolved = resolveSourceForRecord(it, fi);
      var secs = parseContextosToSections(it);
      var hasText = !!it.texto_leido && secs.length > 0;
      addEntry({
        doc_id: docId,
        origen_coleccion: 'orden_del_dia',
        es_archivo: false,
        titulo: it.titulo || docId,
        organismo: it.camara_nombre || it.camara || '',
        jurisdiccion: it.ambito || '',
        tipo_documental: 'Orden del día legislativo',
        formato: 'PDF',
        url_original: u,
        fuente_id: resolved ? resolved.fuente_id : null,
        confiabilidad_documental: resolved ? resolved.confiabilidad_documental : null,
        estado_disponibilidad: (resolved && resolved.disponibilidad) || 'disponible',
        estado_lectura: hasText ? 'texto_extraido' : (it.texto_leido === false ? 'sin_texto_extraible' : 'metadatos_parciales'),
        texto_extraible: hasText,
        paginas_leidas: typeof it.paginas === 'number' ? it.paginas : null,
        fecha_publicacion: it.fecha_mencionada || null,
        fecha_observacion: it.first_seen || null,
        personas_refs: Array.isArray(it.personas) ? it.personas : [],
        temas: Array.isArray(it.temas) ? it.temas : [],
        secciones: secs,
        trace_doc_id: null,
        raw: it
      });
    });

    var byOrigen = { trazabilidad_documental: 0, oficiales: 0, oficiales_archivo: 0, orden_del_dia: 0 };
    var byEstadoLectura = { texto_extraido: 0, sin_texto_extraible: 0, bloqueado_o_inaccesible: 0, metadatos_parciales: 0 };
    items.forEach(function (x) {
      byOrigen[x.origen_coleccion] = (byOrigen[x.origen_coleccion] || 0) + 1;
      byEstadoLectura[x.estado_lectura] = (byEstadoLectura[x.estado_lectura] || 0) + 1;
    });

    return {
      items: items,
      byId: byIdMap,
      seenExt: seenExt,
      stats: {
        total: items.length,
        entrada_bruta_total: rawTotal,
        deduplicados_entrada: dedupCount,
        entrada_por_fuente: rawCounts,
        byOrigen: byOrigen,
        byEstadoLectura: byEstadoLectura,
        con_texto: byEstadoLectura.texto_extraido,
        sin_texto_o_escaneados: byEstadoLectura.sin_texto_extraible,
        bloqueados: byEstadoLectura.bloqueado_o_inaccesible,
        metadatos_parciales: byEstadoLectura.metadatos_parciales,
        archivo_historico: byOrigen.oficiales_archivo
      }
    };
  }

  function searchDocumentText(docEntry, rawQuery) {
    var q = foldTxt(rawQuery).trim();
    if (!docEntry || !q) return { query: rawQuery || '', totalMatches: 0, matches: [] };
    var matches = [];
    var totalMatches = 0;

    function scanBlock(etiqueta, pagina, texto, idx) {
      var raw = String(texto || '');
      if (!raw) return;
      var folded = foldTxt(raw);
      var pos = folded.indexOf(q);
      if (pos < 0) return;
      var count = 0;
      var searchFrom = 0;
      while ((pos = folded.indexOf(q, searchFrom)) >= 0) {
        count++;
        searchFrom = pos + q.length;
      }
      totalMatches += count;
      var firstPos = folded.indexOf(q);
      var start = Math.max(0, firstPos - 70);
      var end = Math.min(raw.length, firstPos + q.length + 110);
      var snippet = (start > 0 ? '…' : '') + raw.slice(start, end).trim() + (end < raw.length ? '…' : '');
      matches.push({
        seccionIndex: idx,
        pagina: pagina,
        etiqueta: etiqueta,
        snippet: snippet,
        matchCount: count
      });
    }

    scanBlock('Título', null, docEntry.titulo, -1);
    (docEntry.secciones || []).forEach(function (sec, idx) {
      scanBlock(sec.etiqueta, sec.pagina, sec.texto, idx);
    });

    return {
      query: rawQuery,
      totalMatches: totalMatches,
      matches: matches
    };
  }

  /* ---------- Licitaciones, compras públicas y contrataciones ---------- */
  var PROC_POSITIVE_RX = /\b(licitaci[oó]n(?:\s+(?:p[uú]blica|privada|internacional|abreviada))?|contrataci[oó]n(?:\s+(?:directa|abreviada|por\s+adjudicaci[oó]n\s+simple|municipal))?|c\.?\s*a\.?\s*s\.?\s*n[°º]|adjudicaci[oó]n\s+simple|concurso\s+de\s+precios|compulsa\s+de\s+precios|obra\s+p[uú]blica|registro\s+de\s+proveedores|pliego\s+de\s+(?:bases|condiciones))\b/i;
  var PROC_NOISE_RX = /\b(canta y baila|concurso literario|historias y relatos|dibujo|pintura|fotograf[ií]a|cancionero|villancico)\b/i;

  function isProcurementRecord(rec) {
    if (!rec || typeof rec !== 'object') return false;
    var tipo = String(rec.tipo_acto || '');
    var hay = [tipo, rec.titulo, rec.resumen].filter(Boolean).join(' ');
    if (PROC_NOISE_RX.test(hay)) return false;
    if (foldTxt(tipo) === 'contratacion municipal') return true;
    return PROC_POSITIVE_RX.test(hay);
  }

  function extractTenderMetadata(rec, fuentesIndex) {
    var title = String(rec.titulo || '').trim();
    var resumen = String(rec.resumen || '').trim();
    var ctx = String(rec.contexto || '').trim();
    var fullTxt = [title, resumen, ctx].filter(Boolean).join(' ');

    var numMatch = title.match(/\b(?:N[°º]\s*|C\.?A\.?S\.?\s*N[°º]?\s*)([A-Z0-9\-\/]+)/i)
      || fullTxt.match(/(?:licitaci[oó]n|contrataci[oó]n|concurso)\s+[^\d]{0,20}N[°º]?\s*([A-Z0-9\-\/]+)/i);
    var expMatch = fullTxt.match(/EXPEDIENTE\s*(?:N[°º]?\s*)?[:.]?\s*([A-Z0-9\-\/]+)/i);
    var llamMatch = fullTxt.match(/(\d+[°º]?\s*LLAMADO)/i);
    var uoMatch = fullTxt.match(/((?:DIRECCI[OÓ]N\s+GENERAL|UNIDAD\s+OPERATIVA|SECRETAR[IÍ]A|SUBSECRETAR[IÍ]A)\s+DE\s+[^.\n–—-]{4,80})/i);
    var montoMatch = fullTxt.match(/(\$\s*[\d.,]+(?:\s*(?:millones|mil))?)/i);
    var adjMatch = fullTxt.match(/(?:adjudicad[oa]\s+a|adjudicatario\s*:?)\s+([^.,;\n]{3,90})/i);

    var fTitle = foldTxt(fullTxt);
    var tipoProc = 'Contratación pública';
    if (/licitacion internacional/.test(fTitle)) tipoProc = 'Licitación internacional';
    else if (/licitacion publica/.test(fTitle)) tipoProc = 'Licitación pública';
    else if (/licitacion privada/.test(fTitle)) tipoProc = 'Licitación privada';
    else if (/adjudicacion simple|c\.?\s*a\.?\s*s\.?/.test(fTitle)) tipoProc = 'Contratación por Adjudicación Simple';
    else if (/concurso de precios|compulsa/.test(fTitle)) tipoProc = 'Concurso / compulsa de precios';
    else if (/contratacion directa/.test(fTitle)) tipoProc = 'Contratación directa';
    else if (/registro de proveedores/.test(fTitle)) tipoProc = 'Gestión de proveedores';
    else if (/obra publica|ampliacion/.test(fTitle)) tipoProc = 'Obra / infraestructura pública';

    var estadoProc = 'Publicado sin estado detallado en el título';
    if (/se presentaron\s+\d+\s+ofer/i.test(fTitle) || /apertura de sobres/i.test(fTitle)) {
      estadoProc = 'Apertura / ofertas registradas según comunicado';
    } else if (/2[°º]?\s*llamado/i.test(fTitle)) {
      estadoProc = '2° llamado publicado';
    } else if (/adjudicacion simple/i.test(fTitle) && !adjMatch) {
      estadoProc = 'Convocatoria publicada (adjudicatario no informado en el listado)';
    }

    var resolved = resolveSourceForRecord(rec, fuentesIndex);
    var faltantes = [];
    if (!montoMatch) faltantes.push('Presupuesto oficial / monto adjudicado');
    if (!adjMatch) faltantes.push('Adjudicatario / proveedor ganador');
    if (!expMatch) faltantes.push('Número de expediente');
    faltantes.push('Nómina completa de oferentes / pliego técnico descargable');

    return {
      id: rec.id || safeUrl(rec.url),
      doc_id: 'of:' + (rec.id || safeUrl(rec.url)),
      titulo: title,
      numero_procedimiento: numMatch ? numMatch[1] : null,
      expediente: expMatch ? expMatch[1] : null,
      llamado: llamMatch ? llamMatch[1] : null,
      tipo_procedimiento: tipoProc,
      organismo: rec.organismo || rec.fuente || 'Sin organismo informado',
      unidad_operativa: uoMatch ? uoMatch[1].trim() : null,
      jurisdiccion: rec.jurisdiccion || 'Sin jurisdicción',
      objeto: resumen || title,
      presupuesto_o_monto_mencionado: montoMatch ? montoMatch[1] : null,
      adjudicatario: adjMatch ? adjMatch[1].trim() : null,
      oferentes: null,
      estado_procedimiento: estadoProc,
      fecha_publicacion: rec.fecha_publicacion || null,
      fecha_observacion: rec.first_seen || null,
      es_archivo: !!rec._es_archivo,
      url_original: safeUrl(rec.url),
      fuente_id: resolved ? resolved.fuente_id : null,
      confiabilidad_documental: resolved ? resolved.confiabilidad_documental : null,
      personas_refs: Array.isArray(rec.personas) ? rec.personas : [],
      campos_faltantes: faltantes,
      raw: rec
    };
  }

  function buildProcurementIndex(oficiales, oficialesArchivo, fuentesIndex) {
    var fi = fuentesIndex && typeof fuentesIndex === 'object' ? fuentesIndex : {};
    var seen = {};
    var items = [];

    function pushList(arr, isArchive) {
      (Array.isArray(arr) ? arr : []).forEach(function (it) {
        if (!it || !isProcurementRecord(it)) return;
        var key = it.id || it.url;
        if (!key || seen[key]) return;
        seen[key] = true;
        var copy = isArchive ? Object.assign({}, it, { _es_archivo: true }) : it;
        items.push(extractTenderMetadata(copy, fi));
      });
    }
    pushList(oficiales, false);
    pushList(oficialesArchivo, true);

    items.sort(function (a, b) {
      var da = isoDay(a.fecha_publicacion || a.fecha_observacion) || '0000-00-00';
      var db = isoDay(b.fecha_publicacion || b.fecha_observacion) || '0000-00-00';
      return db.localeCompare(da);
    });

    var byOrganismo = {};
    var byJurisdiccion = {};
    var byTipo = {};
    items.forEach(function (t) {
      byOrganismo[t.organismo] = (byOrganismo[t.organismo] || 0) + 1;
      byJurisdiccion[t.jurisdiccion] = (byJurisdiccion[t.jurisdiccion] || 0) + 1;
      byTipo[t.tipo_procedimiento] = (byTipo[t.tipo_procedimiento] || 0) + 1;
    });

    var portalesIds = ['NAC-COMP-COMPRAR', 'NAC-COMP-CONTRATAR', 'SAL-COMP-SALTACOMPRA', 'SAL-EJ-CONT', 'MUN-CAP-EJ', 'SAL-BO-MUN', 'SAL-BO-PROV'];
    var portalesCatalogados = portalesIds.map(function (fid) {
      return fi.fuentes && fi.fuentes[fid] ? fi.fuentes[fid] : null;
    }).filter(Boolean);

    var soloNum = 0, conAmbos = 0, soloExp = 0, sinIds = 0;
    items.forEach(function (x) {
      var hasN = !!x.numero_procedimiento;
      var hasE = !!x.expediente;
      if (hasN && hasE) conAmbos++;
      else if (hasN) soloNum++;
      else if (hasE) soloExp++;
      else sinIds++;
    });
    var archCount = items.filter(function (x) { return x.es_archivo; }).length;

    return {
      items: items,
      byId: items.reduce(function (m, it) { m[it.id] = it; return m; }, {}),
      stats: {
        total: items.length,
        actuales: items.length - archCount,
        archivo_historico: archCount,
        con_expediente: soloExp + conAmbos,
        sin_expediente: items.length - (soloExp + conAmbos),
        con_numero: soloNum + conAmbos,
        solo_numero: soloNum,
        con_ambos: conAmbos,
        solo_expediente: soloExp,
        sin_numero_ni_expediente: sinIds,
        con_monto_en_texto: items.filter(function (x) { return !!x.presupuesto_o_monto_mencionado; }).length,
        byOrganismo: byOrganismo,
        byJurisdiccion: byJurisdiccion,
        byTipo: byTipo
      },
      portalesCatalogados: portalesCatalogados
    };
  }

  /* ---------- Empresas, consultoras y organismos (con separación epistémica) ---------- */
  function buildOrganizationsIndex(consultorasData, consultorasNews, oficiales, oficialesArchivo, fuentesIndex, procurementIndex, encuestasData) {
    var cd = consultorasData && typeof consultorasData === 'object' ? consultorasData : {};
    var cn = consultorasNews && typeof consultorasNews === 'object' ? consultorasNews : {};
    var en = encuestasData && typeof encuestasData === 'object' ? encuestasData : {};
    var proc = procurementIndex || buildProcurementIndex(oficiales, oficialesArchivo, fuentesIndex);
    var fi = fuentesIndex && typeof fuentesIndex === 'object' ? fuentesIndex : {};

    var newsByOrg = {};
    (Array.isArray(cn.items) ? cn.items : []).forEach(function (n) {
      if (!n || !n.fuente) return;
      (newsByOrg[n.fuente] = newsByOrg[n.fuente] || []).push(n);
    });

    var cifrasByOrg = {};
    (Array.isArray(cd.cifras) ? cd.cifras : []).forEach(function (c) {
      if (!c || !c.fuente) return;
      (cifrasByOrg[c.fuente] = cifrasByOrg[c.fuente] || []).push(c);
    });

    var encByOrg = {};
    (Array.isArray(en.registros) ? en.registros : []).forEach(function (g) {
      if (!g) return;
      if (g.enc) (encByOrg[g.enc] = encByOrg[g.enc] || []).push(g);
      if (g.encuestadora) {
        var ek = 'nm:' + foldTxt(g.encuestadora);
        (encByOrg[ek] = encByOrg[ek] || []).push(g);
      }
    });

    var cneFuente = fi.fuentes && fi.fuentes['NAC-ELEC-CNE'] ? fi.fuentes['NAC-ELEC-CNE'] : null;
    var cneUrl = (cneFuente && safeUrl(cneFuente.url_original)) || 'https://www.electoral.gob.ar/empresas.php';

    var orgs = [];
    var byIdMap = {};

    (Array.isArray(cd.fuentes) ? cd.fuentes : []).forEach(function (f) {
      if (!f || !f.id) return;
      var orgNews = newsByOrg[f.id] || [];
      var orgCifras = cifrasByOrg[f.id] || [];
      var nameFold = foldTxt(f.nombre);
      var orgEncuestas = (encByOrg[f.id] || []).concat(encByOrg['nm:' + nameFold] || []);
      var seenEnc = {};
      orgEncuestas = orgEncuestas.filter(function (g) {
        var k = g.id || [g.sujeto, g.medida, g.valor, g.fecha].join('|');
        if (seenEnc[k]) return false;
        seenEnc[k] = true;
        return true;
      });
      var relatedTenders = proc.items.filter(function (t) {
        return nameFold.length >= 6 && foldTxt(t.titulo + ' ' + t.organismo + ' ' + t.objeto).includes(nameFold);
      });
      var matchedFuentes = toList(fi.fuentes).filter(function (sf) {
        return sf && sf.nombre_oficial && (foldTxt(sf.nombre_oficial) === nameFold || (f.url && sf.url_original && getHost(f.url) && getHost(f.url) === getHost(sf.url_original)));
      });
      var isEnc = foldTxt(f.tipo) === 'encuestadora';
      var epistemicRole = isEnc ? 'encuestadora' : (relatedTenders.length ? 'consultora_contratada' : 'entidad_analisis');
      var epistemicRoles = [epistemicRole];
      if (relatedTenders.length && epistemicRoles.indexOf('proveedor') < 0) epistemicRoles.push('proveedor');
      if (orgNews.length) epistemicRoles.push('mencion_periodistica');

      var advEpistemica = isEnc
        ? 'Separación epistémica: cobertura o cita periodística de encuestas no acredita inscripción vigente en el Registro de Empresas de Encuestas de la CNE (NAC-ELEC-CNE) ni demuestra contratos públicos o privados no publicados.'
        : 'Separación epistémica: una mención periodística o un informe público citado por la prensa no acredita contratación con el Estado salvo vínculo contractual explícito.';

      var entry = {
        id: 'org:' + f.id,
        raw_id: f.id,
        nombre: f.nombre,
        tipo: f.tipo || 'Organización',
        categoria_org: 'consultora_o_entidad',
        epistemic_role: epistemicRole,
        epistemic_roles: epistemicRoles,
        es_encuestadora: isEnc,
        cne_fuente_id: isEnc ? 'NAC-ELEC-CNE' : null,
        cne_registro_url: isEnc ? cneUrl : '',
        cne_formularios_url: isEnc ? 'https://formularios.electoral.gob.ar/registro-encuestas/' : '',
        cne_acreditacion_verificada: false,
        advertencia_epistemica: advEpistemica,
        pais: f.pais || '',
        region: f.region || '',
        actividad: f.que || '',
        aliases: Array.isArray(f.alias) ? f.alias : [],
        url_institucional: safeUrl(f.url),
        noticias_periodisticas: orgNews,
        encuestas_prensa: orgEncuestas,
        cifras_institucionales: orgCifras,
        contrataciones_publicas: relatedTenders,
        fuentes_oficiales: matchedFuentes,
        tipos_respaldo: [
          matchedFuentes.length ? 'registral' : null,
          relatedTenders.length ? 'contractual' : null,
          orgCifras.length || f.url ? 'institucional' : null,
          orgNews.length || orgEncuestas.length ? 'periodistica' : null
        ].filter(Boolean)
      };
      orgs.push(entry);
      byIdMap[entry.id] = entry;
      byIdMap[f.id] = entry;
    });

    // Organismos contratantes observados en licitaciones (separados como entidades públicas contratantes)
    var orgPubSeen = {};
    proc.items.forEach(function (t) {
      var oName = t.organismo || '';
      if (!oName) return;
      var k = 'pub:' + foldTxt(oName).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      if (!orgPubSeen[k]) {
        orgPubSeen[k] = {
          id: k,
          raw_id: k,
          nombre: oName,
          tipo: 'Organismo público contratante',
          categoria_org: 'organismo_publico_contratante',
          epistemic_role: 'organismo_publico_contratante',
          epistemic_roles: ['organismo_publico_contratante'],
          es_encuestadora: false,
          cne_fuente_id: null,
          cne_registro_url: '',
          cne_formularios_url: '',
          cne_acreditacion_verificada: false,
          advertencia_epistemica: 'Organismo público contratante registrado en boletines oficiales; sus avisos no prueban por sí solos adjudicaciones privadas a terceros no declarados.',
          pais: 'Argentina',
          region: t.jurisdiccion || 'Salta / Nación',
          actividad: 'Publica procedimientos de compras y contrataciones públicas.',
          aliases: [],
          url_institucional: t.fuente_id && fi.fuentes && fi.fuentes[t.fuente_id] ? safeUrl(fi.fuentes[t.fuente_id].url_original) : '',
          noticias_periodisticas: [],
          encuestas_prensa: [],
          cifras_institucionales: [],
          contrataciones_publicas: [],
          fuentes_oficiales: t.fuente_id && fi.fuentes && fi.fuentes[t.fuente_id] ? [fi.fuentes[t.fuente_id]] : [],
          tipos_respaldo: ['registral', 'contractual']
        };
        orgs.push(orgPubSeen[k]);
        byIdMap[k] = orgPubSeen[k];
      }
      orgPubSeen[k].contrataciones_publicas.push(t);
    });

    var porRol = {};
    orgs.forEach(function (o) {
      porRol[o.epistemic_role] = (porRol[o.epistemic_role] || 0) + 1;
    });

    return {
      items: orgs,
      byId: byIdMap,
      cne_url: cneUrl,
      stats: {
        total: orgs.length,
        consultoras_y_entidades: orgs.filter(function (o) { return o.categoria_org === 'consultora_o_entidad'; }).length,
        organismos_contratantes: orgs.filter(function (o) { return o.categoria_org === 'organismo_publico_contratante'; }).length,
        encuestadoras: orgs.filter(function (o) { return o.epistemic_role === 'encuestadora'; }).length,
        encuestadoras_en_prensa: orgs.filter(function (o) { return o.encuestas_prensa.length > 0; }).length,
        con_noticias: orgs.filter(function (o) { return o.noticias_periodisticas.length > 0; }).length,
        con_contrataciones: orgs.filter(function (o) { return o.contrataciones_publicas.length > 0; }).length,
        por_rol_epistemico: porRol
      }
    };
  }

  /* ---------- Normalizadores CKAN Salta, Obras Públicas y BCRA ---------- */
  function buildCkanAndObrasSummary(sck, obr, procIdx) {
    var ck = sck && typeof sck === 'object' ? sck : null;
    var ob = obr && typeof obr === 'object' ? obr : null;
    var ckRes = (ck && ck.resumen) || {};
    var ckCov = (ck && ck.cobertura_vs_boletin) || {};
    var obRes = (ob && ob.resumen) || {};
    var obList = (ob && Array.isArray(ob.obras)) ? ob.obras : [];
    var sinAnio = obList.filter(function (x) { return !x || !x.an || String(x.an) === '0'; }).length;

    return {
      disponible_ckan: !!ck,
      disponible_obras: !!ob,
      ckan: ck ? {
        fuente_id: ck.fuente_id || 'SAL-DA-PORTAL',
        fuente: ck.fuente || 'Portal de Datos Públicos de Salta (CKAN)',
        licencia: ck.licencia || 'CC BY 4.0',
        fetched_at: ck.fetched_at || null,
        resumen: ckRes,
        cobertura_vs_boletin: Object.assign({
          boletin_oficial_local_total: procIdx && procIdx.stats ? procIdx.stats.total : (ckCov.boletin_oficial_local_total || 0)
        }, ckCov),
        nota_estado_disponible: 'El estado «Disponible Para Adjudicar» en el CSV CKAN indica estado de circuito informado en el portal abierto; no equivale automáticamente a contrato ejecutado ni informa el CUIT de adjudicatario.',
        por_tipo: Array.isArray(ck.por_tipo) ? ck.por_tipo : [],
        por_estado: Array.isArray(ck.por_estado) ? ck.por_estado : [],
        por_anio: Array.isArray(ck.por_anio) ? ck.por_anio : [],
        serie_historica_anual: Array.isArray(ck.serie_historica_anual) ? ck.serie_historica_anual : [],
        serie_historica_por_tipo: Array.isArray(ck.serie_historica_por_tipo) ? ck.serie_historica_por_tipo : [],
        top_organismos: Array.isArray(ck.top_organismos) ? ck.top_organismos : [],
        procedimientos_muestra: Array.isArray(ck.procedimientos_muestra) ? ck.procedimientos_muestra : [],
        faltantes: Array.isArray(ck.faltantes) && ck.faltantes.length ? ck.faltantes : [
          'El CSV normalizado de procedimientos CKAN no incluye CUIT ni razón social del proveedor adjudicatario.'
        ],
        urls: ck.urls || {}
      } : null,
      obras: ob ? {
        fuente_id: ob.fuente_id || 'SAL-DA-PORTAL',
        fuente: ob.fuente || 'Portal de Datos Públicos de Salta (CKAN) — Obras Públicas',
        licencia: ob.licencia || 'CC BY 4.0',
        fetched_at: ob.fetched_at || null,
        resumen: obRes,
        sin_anio_licitacion_count: sinAnio,
        por_etapa: Array.isArray(ob.por_etapa) ? ob.por_etapa : [],
        por_financiamiento: Array.isArray(ob.por_financiamiento) ? ob.por_financiamiento : [],
        por_area: Array.isArray(ob.por_area) ? ob.por_area : [],
        por_anio: Array.isArray(ob.por_anio) ? ob.por_anio : [],
        departamentos: ob.departamentos || {},
        municipios: Array.isArray(ob.municipios) ? ob.municipios : [],
        cruces_municipio_contratacion: Array.isArray(ob.cruces_municipio_contratacion) ? ob.cruces_municipio_contratacion : [],
        obras: obList,
        faltantes: Array.isArray(ob.faltantes) ? ob.faltantes : [],
        urls: ob.urls || {}
      } : null
    };
  }

  function computeProcurementHeuristics(sck, procIdx) {
    var ck = sck && typeof sck === 'object' ? sck : {};
    var res = ck.resumen || {};
    var sen = ck.senales_competencia || {};
    var porTipo = Array.isArray(ck.por_tipo) ? ck.por_tipo : [];
    var porEstado = Array.isArray(ck.por_estado) ? ck.por_estado : [];
    var topOrgs = Array.isArray(ck.top_organismos) ? ck.top_organismos : [];
    var histTipo = Array.isArray(ck.serie_historica_por_tipo) ? ck.serie_historica_por_tipo : [];
    var totCk = Number(res.total_procedimientos || sen.total_evaluados || 0);
    var conOf = Number(res.con_ofertas_informadas || sen.con_ofertas_informadas || 0);
    var uniOf = Number(res.unico_oferente_count || sen.un_solo_oferente || 0);
    var ceroOf = Number(res.cero_ofertas_count || sen.cero_ofertas || 0);
    var sinOf = Number(res.sin_ofertas_informadas || sen.sin_dato_ofertas || 0);
    var sinMonto = Number(res.sin_monto_preadjudicado || 0);
    var conMonto = Number(res.con_monto_preadjudicado || 0);

    function findCount(arr, field, name) {
      var nf = foldTxt(name);
      var hit = arr.find(function (x) { return foldTxt(x[field]) === nf; });
      return hit ? Number(hit.cantidad || hit.publicaciones || 0) : 0;
    }

    var adjSimple = findCount(porTipo, 'tipo', 'Adjudicación Simple');
    var contAbrev = findCount(porTipo, 'tipo', 'Contratación Abreviada');
    var licPub = findCount(porTipo, 'tipo', 'Licitación Pública');
    var modAcotadas = adjSimple + contAbrev;

    var estSinEfecto = findCount(porEstado, 'estado', 'Dejado Sin Efecto');
    var estDesNuevo = findCount(porEstado, 'estado', 'Desierto con Nuevo Llamado');
    var estDesierto = findCount(porEstado, 'estado', 'Desierto');
    var estFracasado = findCount(porEstado, 'estado', 'Fracasado');
    var estImpug = findCount(porEstado, 'estado', 'En Proceso de Impugnación');
    var estDictFrac = findCount(porEstado, 'estado', 'Con Dictamen de Fracaso');
    var estadosInterrumpidos = estSinEfecto + estDesNuevo + estDesierto + estFracasado + estImpug + estDictFrac;

    var boItems = (procIdx && Array.isArray(procIdx.items)) ? procIdx.items : [];
    var boLlamados = boItems.filter(function (x) { return !!x.llamado; }).length;
    var boSinMonto = (procIdx && procIdx.stats) ? (procIdx.stats.total - procIdx.stats.con_monto_en_texto) : 0;

    var advGlobal = 'Panel descriptivo de señales observables e indicadores de opacidad documental. Ninguna métrica constituye por sí sola prueba ni acusación de corrupción o irregularidad: todo procedimiento debe analizarse junto a su expediente, pliego, causal legal y contexto operativo.';

    return {
      advertencia_global: advGlobal,
      resumen_general: {
        universo_ckan: totCk,
        universo_boletin: boItems.length,
        separacion_metodologica: 'CKAN y Boletín Oficial se calculan por separado (coberturas distintas, no sumables linealmente).'
      },
      senales: [
        {
          id: 'baja_competencia_observable',
          titulo: 'Baja competencia observable en ofertas presentadas',
          metrica_principal: {
            unico_oferente_count: uniOf,
            cero_ofertas_count: ceroOf,
            sin_dato_ofertas: sinOf,
            con_ofertas_informadas: conOf,
            pct_unico_sobre_informados: conOf ? Math.round((uniOf / conOf) * 1000) / 10 : null,
            pct_unico_sobre_total: totCk ? Math.round((uniOf / totCk) * 1000) / 10 : null
          },
          detalle: {
            por_tipo_unico_oferente: Array.isArray(sen.por_tipo_unico_oferente) ? sen.por_tipo_unico_oferente : [],
            ejemplos_mayor_monto: Array.isArray(sen.ejemplos_mayor_monto_unico_oferente) ? sen.ejemplos_mayor_monto_unico_oferente : []
          },
          formula: 'Recuento de procedimientos CKAN con cantidad_ofertas == 1 (' + uniOf + ') y cantidad_ofertas == 0 (' + ceroOf + ') sobre ' + conOf + ' con dato informado (' + sinOf + ' sin dato).',
          fuente: (ck.fuente || 'Datos Públicos de Salta CKAN') + ' [' + (ck.fuente_id || 'SAL-DA-PORTAL') + ']',
          limitaciones: 'Faltan ' + sinOf + ' registros sin cantidad_ofertas; no distingue ofertas rechazadas formalmente ni desglosa CUIT de oferentes.',
          explicaciones_administrativas_benignas: [
            'Proveedor único o exclusividad técnica/marca acreditada en expediente.',
            'Procedimientos publicados recientemente aún en etapa de apertura o recepción.',
            'Contrataciones locales de bajo interés económico donde se presentó un solo oferente habilitado.'
          ],
          advertencia_no_acusatoria: 'Una única oferta registrada es una señal descriptiva de competencia limitada en ese acto; no implica direccionamiento ni ilícito.'
        },
        {
          id: 'modalidades_acotadas_y_concentracion',
          titulo: 'Modalidades de selección acotada y concentración por organismo',
          metrica_principal: {
            adjudicacion_simple: adjSimple,
            contratacion_abreviada: contAbrev,
            licitacion_publica: licPub,
            pct_adjudicacion_simple: totCk ? Math.round((adjSimple / totCk) * 1000) / 10 : null,
            pct_acotadas_sin_licitacion_publica: totCk ? Math.round((modAcotadas / totCk) * 1000) / 10 : null
          },
          detalle: {
            top_organismos_ckan: topOrgs.slice(0, 12).map(function (o) {
              var tot = Number(o.total || 0);
              return {
                nombre: o.nombre,
                total: tot,
                adjudicacion_simple: Number(o.adjudicacion_simple || 0),
                unico_oferente: Number(o.unico_oferente || 0),
                pct_unico_oferente: tot ? Math.round((Number(o.unico_oferente || 0) / tot) * 1000) / 10 : null,
                monto_preadjudicado: o.monto_preadjudicado || 0
              };
            }),
            serie_historica_por_tipo: histTipo,
            concentracion_proveedores_calculable: false
          },
          formula: 'Proporción de procedimientos por tipo_procedimiento en CKAN normalizado y distribución de volúmenes por organismo_contratante / unidad_ejecutora.',
          fuente: (ck.fuente || 'Datos Públicos de Salta CKAN') + ' + Boletín Oficial local [' + (ck.fuente_id || 'SAL-DA-PORTAL') + ' / SAL-BO-PROV]',
          limitaciones: 'No se calcula concentración por proveedor (CUIT) porque el CSV normalizado CKAN omite CUIT y razón social adjudicataria en sus ' + totCk + ' filas.',
          explicaciones_administrativas_benignas: [
            'La Ley de Contrataciones de la Provincia habilita adjudicaciones simples y abreviadas por debajo de ciertos topes de unidades contratantes o en urgencias médicas/operativas.',
            'Organismos centralizadores (como Dirección General de Abastecimiento y Mantenimiento) concentran naturalmente miles de pedidos menores.'
          ],
          advertencia_no_acusatoria: 'El uso frecuente de modalidades abreviadas o la concentración en un organismo centralizador responde habitualmente a diseño presupuestario y topes reglamentarios.'
        },
        {
          id: 'cambios_estado_fracasos_y_prorrogas',
          titulo: 'Cambios de estado, procedimientos desiertos, fracasados o re-llamados',
          metrica_principal: {
            total_estados_interrupcion_o_rellamado: estadosInterrumpidos,
            dejado_sin_efecto: estSinEfecto,
            desierto_con_nuevo_llamado: estDesNuevo,
            desierto: estDesierto,
            fracasado: estFracasado,
            impugnacion: estImpug,
            boletin_segundos_llamados_o_prorrogas: boLlamados
          },
          detalle: {
            por_estado: porEstado
          },
          formula: 'Suma de estados CKAN en {Dejado Sin Efecto, Desierto con Nuevo Llamado, Desierto, Fracasado, En Proceso de Impugnación, Con Dictamen de Fracaso} más detección textual de re-llamados/prórrogas en Boletín Oficial.',
          fuente: 'CSV CKAN Procedimientos [' + (ck.fuente_id || 'SAL-DA-PORTAL') + '] y Boletín Oficial integrado',
          limitaciones: 'El CSV CKAN refleja la última foto de estado disponible y no conserva el historial completo de prórrogas de fechas por fila.',
          explicaciones_administrativas_benignas: [
            'Cambios inflacionarios o desajustes en presupuestos oficiales que dejan sin efecto ofertas por sobreprecios respecto al tope administrativo.',
            'Desiertos por ausencia de oferentes o incumplimiento documental formal que obligan a emitir nuevo llamado.',
            'Impugnaciones administrativas tramitadas dentro del procedimiento regular.'
          ],
          advertencia_no_acusatoria: 'Un llamado desierto, fracasado o dejado sin efecto suele indicar falla de mercado o control técnico-presupuestario exitoso antes que una irregularidad.'
        },
        {
          id: 'limites_comparacion_precios',
          titulo: 'Límites de comparabilidad de precios y vacíos de trazabilidad económica',
          metrica_principal: {
            ckan_sin_monto_preadjudicado: sinMonto,
            ckan_con_monto_preadjudicado: conMonto,
            pct_ckan_sin_monto: totCk ? Math.round((sinMonto / totCk) * 1000) / 10 : null,
            ckan_sin_cuit_proveedor: totCk,
            boletin_sin_monto_explicito: boSinMonto
          },
          detalle: {
            ausentes_estructurales: [
              'CUIT y razón social de proveedor adjudicatario (0 de ' + totCk + ' en CKAN normalizado)',
              'Precios unitarios e ítems desagregados por renglón',
              'Pliegos técnicos descargables y órdenes de compra finales liquidadas'
            ]
          },
          formula: 'Recuento de registros con monto_preadjudicado nulo (' + sinMonto + ' de ' + totCk + ' en CKAN) y ausencia de campos de proveedor o precios unitarios.',
          fuente: (ck.fuente || 'Datos Públicos de Salta CKAN') + ' + Portales restringidos [SAL-COMP-SALTACOMPRA, NAC-COMP-COMPRAR]',
          limitaciones: 'Sin cantidades, precios unitarios ni ajuste por fecha de contrato (IPC INDEC / TC BCRA), comparar montos totales globales entre procedimientos puede inducir a error.',
          explicaciones_administrativas_benignas: [
            'Procedimientos en curso («Publicado», «En Apertura», «En Evaluación») todavía no tienen dictamen ni monto preadjudicado cargado.',
            'Los datos nominales abarcan varios años (2023–2026) con variación de precios relativos e inflación acumulada.'
          ],
          advertencia_no_acusatoria: 'La falta de monto publicado o de CUIT es un límite de transparencia activa de la fuente pública de origen; NEWAR no estima precios testigo ni imputa sobreprecios.'
        }
      ]
    };
  }

  function buildBcraSummary(bcra) {
    var b = bcra && typeof bcra === 'object' ? bcra : null;
    if (!b) return null;
    var vars = (Array.isArray(b.variables) ? b.variables : []).map(function (v) {
      var per = String(v.periodicidad || 'N/D').toUpperCase();
      return Object.assign({}, v, {
        es_tiempo_real: false,
        es_mensual_o_menor_frecuencia: per !== 'D'
      });
    });
    var byIdVar = {};
    vars.forEach(function (v) { byIdVar[v.idVariable] = v; });
    return {
      fuente_id: b.fuente_id || 'NAC-FIN-BCRA',
      fuente: b.fuente || 'Banco Central de la República Argentina (BCRA)',
      licencia: b.licencia || 'Acceso público oficial BCRA',
      fetched_at: b.fetched_at || null,
      catalogo_total_variables: b.catalogo_total_variables || vars.length,
      variables: vars,
      byId: byIdVar,
      diarias: vars.filter(function (v) { return v.periodicidad === 'D'; }),
      mensuales_y_no_diarias: vars.filter(function (v) { return v.periodicidad !== 'D'; }),
      cotizaciones: b.cotizaciones || { detalle: [] },
      plazos_fijos: b.transparencia_plazos_fijos || { top_entidades: [] },
      informe_monetario_diario: b.informe_monetario_diario || { enlaces_pdf: [] },
      endpoints_consulta_puntual: Array.isArray(b.endpoints_consulta_puntual) ? b.endpoints_consulta_puntual : [],
      faltantes: Array.isArray(b.faltantes) ? b.faltantes : []
    };
  }

  /* ---------- Línea de tiempo cronológica verificable por persona ---------- */
  function buildPersonTimeline(person, datasets, traceIndex) {
    if (!person) return { eventos: [], sinFecha: [], resumen: { total: 0, porCategoria: {} } };
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var pids = Array.isArray(person.ids) && person.ids.length ? person.ids : [person.id];
    var foldNombre = foldTxt(person.nombre);
    var eventos = [];
    var sinFecha = [];
    var seen = {};

    function pushEv(ev) {
      var k = [ev.categoria, ev.fecha_iso || 'sf', foldTxt(ev.titulo).slice(0, 70)].join('|');
      if (seen[k]) return;
      seen[k] = true;
      if (ev.fecha_iso) eventos.push(ev);
      else sinFecha.push(ev);
    }

    // 1. Cargos (inicio / fin / verificación)
    (person.cargos || []).forEach(function (c) {
      var u = safeUrl(c.p && c.p.source_url);
      if (c.desde) {
        var f1 = String(c.desde).length === 4 ? c.desde + '-01-01' : isoDay(c.desde);
        pushEv({
          id: 'cargo-ini-' + c.id,
          fecha_iso: f1,
          fecha_label: String(c.desde),
          clase_fecha: String(c.desde).length === 4 ? 'aproximada' : 'hecho',
          categoria: 'cargo',
          titulo: 'Inicio registrado en cargo: ' + c.titulo,
          detalle: [c.inst, c.jur, c.bloque ? 'Bloque: ' + c.bloque : ''].filter(Boolean).join(' · '),
          fuente: 'Nómina oficial / data/politicians.json · ' + c.id,
          url: u,
          href_interno: '#/persona/' + encodeURIComponent(person.id)
        });
      }
      if (c.hasta) {
        var f2 = String(c.hasta).length === 4 ? c.hasta + '-12-10' : isoDay(c.hasta);
        pushEv({
          id: 'cargo-fin-' + c.id,
          fecha_iso: f2,
          fecha_label: String(c.hasta),
          clase_fecha: String(c.hasta).length === 4 ? 'aproximada' : 'hecho',
          categoria: 'cargo',
          titulo: (c.v === 0 ? 'Fin de mandato registrado: ' : 'Fin previsto de mandato: ') + c.titulo,
          detalle: c.txt || c.inst,
          fuente: 'Nómina oficial / data/politicians.json · ' + c.id,
          url: u,
          href_interno: '#/persona/' + encodeURIComponent(person.id)
        });
      }
      if (c.p && c.p.verificado_en) {
        pushEv({
          id: 'cargo-ver-' + c.id,
          fecha_iso: isoDay(c.p.verificado_en),
          fecha_label: isoDay(c.p.verificado_en),
          clase_fecha: 'observacion',
          categoria: 'cargo',
          titulo: 'Verificación de nómina oficial: ' + c.titulo,
          detalle: c.txt || '',
          fuente: 'Recolector nomina.py',
          url: u,
          href_interno: '#/persona/' + encodeURIComponent(person.id)
        });
      }
    });

    // 2. Currículums verificables
    var curMap = (ds.curriculums && ds.curriculums.personas) || {};
    pids.forEach(function (pid) {
      var cv = curMap[pid];
      if (!cv) return;
      var cvUrl = cv.fuentes && cv.fuentes[0] ? safeUrl(cv.fuentes[0].url) : '';
      (cv.trayectoria || []).forEach(function (t, i) {
        var ym = String(t.periodo || '').match(/(19\d{2}|20\d{2})/);
        pushEv({
          id: 'cv-' + pid + '-' + i,
          fecha_iso: ym ? ym[1] + '-01-01' : '',
          fecha_label: t.periodo || 'Sin año preciso',
          clase_fecha: ym ? 'aproximada' : 'hecho',
          categoria: 'cargo',
          titulo: 'Trayectoria pública: ' + t.cargo,
          detalle: 'Período declarado en currículum público: ' + (t.periodo || 'sin fecha'),
          fuente: (cv.fuentes && cv.fuentes[0] && cv.fuentes[0].titulo) || 'data/curriculums.json',
          url: cvUrl,
          href_interno: '#/persona/' + encodeURIComponent(person.id)
        });
      });
    });

    // 3. Trazabilidad documental
    pids.forEach(function (pid) {
      (tr.bySubject[pid] || []).forEach(function (ch) {
        var a = ch.assertion;
        pushEv({
          id: 'traz-' + a.afirmacion_id,
          fecha_iso: isoDay(a.vigente_desde || (ch.decisions[0] && ch.decisions[0].fecha_decision)),
          fecha_label: isoDay(a.vigente_desde || (ch.decisions[0] && ch.decisions[0].fecha_decision)) || 'Sin fecha',
          clase_fecha: 'hecho',
          categoria: 'trazabilidad',
          titulo: 'Afirmación ' + a.estado_epistemico + ' (' + a.estado_canonico + '): ' + a.contenido_afirmacion,
          detalle: ch.evidences.length + ' evidencia(s) · ' + ch.decisions.length + ' decisión(es)',
          fuente: 'data/trazabilidad_documental.json · ' + a.afirmacion_id,
          url: ch.documents[0] ? safeUrl(ch.documents[0].url_original) : '',
          href_interno: '#/trazabilidad/' + encodeURIComponent(a.afirmacion_id),
          estado_epistemico: a.estado_epistemico
        });
      });
    });

    // 4. Elecciones y candidaturas (solo si existen registros reales)
    var elecList = (ds.elecciones && ds.elecciones.elecciones) || [];
    elecList.forEach(function (el) {
      (el.candidatos || []).forEach(function (cand) {
        if (!cand) return;
        var matchId = cand.id && pids.includes(cand.id);
        var matchName = cand.nombre && foldTxt(cand.nombre) === foldNombre;
        if (!matchId && !matchName) return;
        pushEv({
          id: 'elec-' + el.id + '-' + (cand.id || cand.nombre),
          fecha_iso: isoDay(el.fecha),
          fecha_label: el.fecha || 'Sin fecha',
          clase_fecha: el.fecha_estimada ? 'aproximada' : 'hecho',
          categoria: 'electoral',
          titulo: 'Candidatura en ' + el.nombre + ': ' + (cand.cargo || 'cargo sin especificar'),
          detalle: [cand.alianza || cand.partido, cand.numero_lista ? 'Lista ' + cand.numero_lista : '', cand.resultado || cand.estado || 'Sin resultado publicado'].filter(Boolean).join(' · '),
          fuente: el.fuente_resultados || 'data/elecciones.json',
          url: safeUrl(el.resultados_url),
          href_interno: '#/elecciones'
        });
      });
    });

    // 5. Publicaciones oficiales y archivo
    var ofsAll = [].concat(Array.isArray(ds.oficiales) ? ds.oficiales : [], Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : []);
    ofsAll.forEach(function (it) {
      if (!it || !Array.isArray(it.personas) || !it.personas.some(function (x) { return pids.includes(x); })) return;
      var pub = isoDay(it.fecha_publicacion);
      var obs = isoDay(it.first_seen);
      pushEv({
        id: 'of-' + (it.id || it.url),
        fecha_iso: pub || obs,
        fecha_label: pub || obs,
        clase_fecha: pub ? 'publicacion' : 'observacion',
        categoria: 'oficial',
        titulo: it.titulo,
        detalle: [it.organismo || it.fuente, it.tipo_acto, pub && obs && pub !== obs ? 'Observado: ' + obs : ''].filter(Boolean).join(' · '),
        fuente: it.organismo || it.fuente || 'Publicación oficial',
        url: safeUrl(it.url),
        href_interno: '#/documento/' + encodeURIComponent('of:' + (it.id || safeUrl(it.url)))
      });
    });

    // 6. Órdenes del día legislativas
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).forEach(function (it) {
      if (!it) return;
      var hit = (Array.isArray(it.personas) && it.personas.some(function (n) { return foldTxt(n) === foldNombre || pids.includes(n); }))
        || (it.extracto && foldTxt(it.extracto).includes(foldNombre));
      if (!hit) return;
      var d = isoDay(it.fecha_mencionada || it.first_seen);
      pushEv({
        id: 'odd-' + (it.id || it.url),
        fecha_iso: d,
        fecha_label: it.fecha_mencionada || d,
        clase_fecha: it.fecha_mencionada ? 'publicacion' : 'observacion',
        categoria: 'legislativo',
        titulo: 'Sesión legislativa (' + (it.camara_nombre || it.camara) + '): ' + it.titulo,
        detalle: (it.temas || []).join(', '),
        fuente: it.camara_nombre || 'Orden del día',
        url: safeUrl(it.url),
        href_interno: '#/documento/' + encodeURIComponent('odd:' + (it.id || safeUrl(it.url)))
      });
    });

    // 7. Eventos conectados
    (Array.isArray(ds.eventos) ? ds.eventos : []).forEach(function (ev) {
      if (!ev) return;
      var hit = (Array.isArray(ev.politicians) && ev.politicians.some(function (n) { return foldTxt(n) === foldNombre; }));
      if (!hit) return;
      var d = isoDay((ev.items && ev.items[0] && ev.items[0].date) || '');
      pushEv({
        id: 'ev-' + ev.id,
        fecha_iso: d,
        fecha_label: d || 'Sin fecha',
        clase_fecha: 'publicacion',
        categoria: 'evento',
        titulo: ev.title,
        detalle: (ev.items_count || 0) + ' notas de prensa (' + (ev.sources || []).slice(0, 3).join(', ') + ')',
        fuente: 'Agrupamiento periodístico (data/events.json)',
        url: ev.items && ev.items[0] ? safeUrl(ev.items[0].link) : '',
        href_interno: '#/eventos'
      });
    });

    // 8. Menciones en prensa (top 30 más recientes para mantener la cronología legible)
    var pmList = (Array.isArray(ds.menciones) ? ds.menciones : []).filter(function (m) {
      return m && (pids.includes(m.politician_id) || pids.includes(m._pid));
    }).slice(0, 40);
    pmList.forEach(function (m) {
      var d = isoDay(m.published_iso || m.published);
      pushEv({
        id: 'men-' + (m.id || m.link),
        fecha_iso: d,
        fecha_label: d || 'Sin fecha',
        clase_fecha: 'publicacion',
        categoria: 'prensa',
        titulo: (m.legal_signal ? '[Vocabulario judicial en prensa · no es condena] ' : '') + m.title,
        detalle: [m.source, m.sentiment_label ? 'tono: ' + m.sentiment_label : ''].filter(Boolean).join(' · '),
        fuente: m.source || 'Prensa digital',
        url: safeUrl(m.link),
        href_interno: '#/persona/' + encodeURIComponent(person.id)
      });
    });

    eventos.sort(function (a, b) { return String(b.fecha_iso).localeCompare(String(a.fecha_iso)); });
    var porCategoria = {};
    eventos.concat(sinFecha).forEach(function (e) {
      porCategoria[e.categoria] = (porCategoria[e.categoria] || 0) + 1;
    });

    return {
      eventos: eventos,
      sinFecha: sinFecha,
      resumen: {
        total: eventos.length + sinFecha.length,
        fechados: eventos.length,
        sin_fecha: sinFecha.length,
        porCategoria: porCategoria
      }
    };
  }

  /* ---------- Comparador multi-entidad (sin rankings ni puntajes arbitrarios) ---------- */
  function compareEntities(kind, ids, datasets, traceIndex) {
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var idList = Array.isArray(ids) ? ids.filter(Boolean).slice(0, 4) : [];

    if (kind === 'persona' || kind === 'cronologia') {
      var personas = Array.isArray(ds.personas) ? ds.personas : [];
      var curMap = (ds.curriculums && ds.curriculums.personas) || {};
      var elecList = (ds.elecciones && ds.elecciones.elecciones) || [];
      var rows = idList.map(function (pid) {
        var p = personas.find(function (x) { return x && (x.id === pid || (x.ids || []).includes(pid)); });
        if (!p) return null;
        var tl = buildPersonTimeline(p, ds, tr);
        var pids = p.ids || [p.id];
        var cv = pids.map(function (k) { return curMap[k]; }).find(Boolean) || null;
        var elecCount = 0;
        elecList.forEach(function (el) {
          (el.candidatos || []).forEach(function (c) {
            if (c && ((c.id && pids.includes(c.id)) || foldTxt(c.nombre) === foldTxt(p.nombre))) elecCount++;
          });
        });
        var faltantes = [];
        if (!cv) faltantes.push('Currículum cargado');
        if (!elecCount) faltantes.push('Candidaturas registradas en elecciones cargadas');
        if (!(tl.resumen.porCategoria.trazabilidad)) faltantes.push('Cadenas individuales en trazabilidad_documental.json');
        if (p.homonimoDe || (p.homonimos && p.homonimos.length)) faltantes.push('Resolución de homónimo pendiente');

        return {
          id: p.id,
          nombre: p.nombre,
          vigencia: p.v === 1 ? 'Vigente' : (p.v === 0 ? (p.sinConf ? 'Mandato vencido sin confirmar' : 'No vigente / histórico') : 'Sin dato'),
          cargos_actuales: (p.cargos || []).filter(function (c) { return c.v === 1; }).map(function (c) { return c.titulo + ' (' + c.inst + ')'; }),
          cargos_historicos: (p.cargos || []).filter(function (c) { return c.v !== 1; }).map(function (c) { return c.titulo + ' (' + (c.desde || '?') + '–' + (c.hasta || '?') + ')'; }),
          instituciones: Array.from(new Set((p.cargos || []).map(function (c) { return c.inst; }))),
          curriculum_disponible: !!cv,
          elecciones_count: elecCount,
          documentos_oficiales: tl.resumen.porCategoria.oficial || 0,
          sesiones_legislativas: tl.resumen.porCategoria.legislativo || 0,
          menciones_prensa: (Array.isArray(ds.menciones) ? ds.menciones : []).filter(function (m) { return pids.includes(m.politician_id) || pids.includes(m._pid); }).length,
          trazabilidad_cadenas: tl.resumen.porCategoria.trazabilidad || 0,
          homonimo: !!(p.homonimoDe || (p.homonimos && p.homonimos.length)),
          datos_faltantes: faltantes,
          timeline: tl
        };
      }).filter(Boolean);

      var mergedTimeline = [];
      if (kind === 'cronologia') {
        rows.forEach(function (r) {
          r.timeline.eventos.forEach(function (ev) {
            mergedTimeline.push(Object.assign({}, ev, { sujeto_id: r.id, sujeto_nombre: r.nombre }));
          });
        });
        mergedTimeline.sort(function (a, b) { return String(b.fecha_iso).localeCompare(String(a.fecha_iso)); });
      }
      return { kind: kind, items: rows, mergedTimeline: mergedTimeline };
    }

    if (kind === 'licitacion') {
      var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
      return {
        kind: 'licitacion',
        items: idList.map(function (id) { return proc.byId[id] || null; }).filter(Boolean)
      };
    }

    if (kind === 'organizacion') {
      var orgIdx = ds.organizationsIndex || buildOrganizationsIndex(ds.consultoras, ds.consultorasNews, ds.oficiales, ds.oficialesArchivo, fi, ds.procurementIndex, ds.encuestas);
      return {
        kind: 'organizacion',
        items: idList.map(function (id) { return orgIdx.byId[id] || null; }).filter(Boolean)
      };
    }

    return { kind: kind, items: [] };
  }

  /* ---------- Buscador unificado multi-entidad (Etapa 10 integral) ---------- */
  function unifiedSearch(rawQuery, datasets, opts) {
    var options = opts || {};
    var q = String(rawQuery || '').trim();
    var limit = typeof options.limit === 'number' ? options.limit : 25;
    var includeHistoric = options.includeHistoric !== false;
    var exactOnly = !!options.exactOnly;
    var filterAmbito = options.ambito ? foldTxt(options.ambito) : '';
    var filterDesde = options.desde || '';
    var filterHasta = options.hasta || '';
    var filterFuente = options.fuenteId || '';
    var filterConf = options.confiabilidad || '';
    var filterEstado = options.estado || '';
    var ds = datasets || {};

    var out = {
      query: q,
      personas: [],
      fuentes: [],
      municipios: [],
      documentos: [],
      licitaciones: [],
      organizaciones: [],
      elecciones: [],
      judicial: [],
      noticias: [],
      afirmaciones: [],
      eventos: [],
      menciones: [],
      indicadores: [],
      ckanContrataciones: [],
      obras: [],
      bcra: [],
      counts: {},
      total: 0
    };
    if (!q) return out;

    var fi = ds.fuentesIndex || {};
    var trace = ds.traceIndex || buildTraceIndex(ds.trazabilidad, fi);

    function acceptMatch(m) {
      if (!m || !m.matched) return false;
      if (exactOnly && !m.exact) return false;
      return true;
    }

    // 1. Personas (respetando históricos y homónimos)
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    personas.forEach(function (p) {
      if (!p) return;
      if (!includeHistoric && p.v === 0 && !p.sinConf) return;
      if (filterAmbito && !foldTxt(p.jur + ' ' + p.niv).includes(filterAmbito)) return;
      if (filterEstado && ((filterEstado === 'vigente' && p.v !== 1) || (filterEstado === 'historica' && p.v !== 0))) return;
      var baseTxt = [
        p.nombre,
        (p.aliases || []).join(' '),
        p.cargo,
        p.inst,
        (p.cargos || []).map(function (c) { return [c.titulo, c.bloque, c.lugar].filter(Boolean).join(' '); }).join(' ')
      ].join(' ');
      var m = matchTextScore(q, baseTxt);
      if (!acceptMatch(m)) return;
      var nameMatch = matchTextScore(q, [p.nombre].concat(p.aliases || []).join(' '));
      var sc = m.score + (nameMatch.matched ? (nameMatch.exact ? 8 : 4) : 0) + (p.v === 1 ? 2 : 0);
      var trChains = [];
      (p.ids || [p.id]).forEach(function (pid) {
        (trace.bySubject[pid] || []).forEach(function (ch) { trChains.push(ch); });
      });
      out.personas.push({
        kind: 'persona',
        id: p.id,
        title: p.nombre,
        subtitle: p.cargo + (p.inst ? ' · ' + p.inst : ''),
        status: p.v === 1 ? 'vigente' : (p.v === 0 ? 'historica' : 'sin_dato'),
        homonimo: !!(p.homonimoDe || (p.homonimos && p.homonimos.length)),
        hasRejectedTrace: trChains.some(function (c) { return c.assertion && c.assertion.estado_epistemico === 'rechazada'; }),
        traceCount: trChains.length,
        matchKind: p.v === 0 && !p.sinConf ? 'historica' : (nameMatch.exact || m.exact ? 'exacta' : 'aproximada'),
        matchReason: nameMatch.matched ? 'Coincidencia en nombre/alias' : 'Coincidencia en cargo, bloque o jurisdicción',
        score: sc,
        href: '#/persona/' + encodeURIComponent(p.id),
        raw: p
      });
    });
    out.personas.sort(function (a, b) { return b.score - a.score || String(a.title).localeCompare(String(b.title), 'es'); });

    // 2. Fuentes institucionales (fuentes_index.fuentes)
    toList(fi.fuentes).forEach(function (f) {
      if (!f) return;
      if (filterFuente && f.fuente_id !== filterFuente) return;
      if (filterConf && f.confiabilidad_documental !== filterConf) return;
      if (filterAmbito && !foldTxt([f.ambito, f.jurisdiccion].join(' ')).includes(filterAmbito)) return;
      var hay = f.texto_busqueda || [
        f.fuente_id, f.nombre_oficial, f.organismo_responsable,
        f.jurisdiccion, f.alcance_geografico, f.categoria_tematica,
        (f.municipios || []).join(' ')
      ].join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      var idHit = foldTxt(f.fuente_id) === foldTxt(q);
      out.fuentes.push({
        kind: 'fuente',
        id: f.fuente_id,
        title: f.nombre_oficial || f.fuente_id,
        subtitle: [f.organismo_responsable, f.ambito, f.jurisdiccion].filter(Boolean).join(' · '),
        confiabilidad: f.confiabilidad_documental || null,
        estado_verificacion: f.estado_verificacion || null,
        disponibilidad: f.disponibilidad || null,
        fecha_observacion: f.ultima_verificacion || null,
        matchKind: (idHit || m.exact) ? 'exacta' : 'aproximada',
        matchReason: idHit ? 'Identificador oficial exacto' : 'Coincidencia en organismo, nombre o cobertura',
        score: m.score + (idHit ? 10 : 0) + (f.estado_verificacion === 'verificada' ? 2 : 0),
        href: '#/fuentes/' + encodeURIComponent(f.fuente_id),
        raw: f
      });
    });
    out.fuentes.sort(function (a, b) { return b.score - a.score || String(a.title).localeCompare(String(b.title), 'es'); });

    // 3. Municipios (60 municipios de Salta)
    var muniData = groupMunicipalitiesByDepto(fi);
    muniData.list.forEach(function (mu) {
      var hay = [mu.municipio, mu.departamento, mu.estado_digital, mu.observaciones, mu.fuente_id, mu.hcd_fuente_id].filter(Boolean).join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      var nameHit = matchTextScore(q, mu.municipio + ' ' + mu.departamento);
      out.municipios.push({
        kind: 'municipio',
        id: mu.municipio_norm,
        title: mu.municipio,
        subtitle: 'Departamento ' + mu.departamento,
        depto_key: mu.depto_key,
        estado_digital: mu.estado_digital,
        hasEjecutivoPropio: mu.hasEjecutivoPropio,
        fuente_id: mu.fuente_id,
        hcd_fuente_id: mu.hcd_fuente_id,
        matchKind: nameHit.exact ? 'exacta' : 'relacionada',
        matchReason: nameHit.matched ? 'Municipio o departamento' : 'Cobertura u observación municipal',
        score: m.score + (nameHit.matched ? 6 : 0),
        href: mu.depto_key ? ('#/mapa/depto:' + encodeURIComponent(mu.depto_key)) : '#/fuentes',
        raw: mu
      });
    });
    out.municipios.sort(function (a, b) { return b.score - a.score || String(a.title).localeCompare(String(b.title), 'es'); });

    // 4. Documentos integrados (tdoc + oficiales + oficiales_archivo + orden_del_dia, con búsqueda dentro del texto extraído)
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, trace);
    docCat.items.forEach(function (doc) {
      if (filterFuente && doc.fuente_id !== filterFuente) return;
      if (filterConf && doc.confiabilidad_documental !== filterConf) return;
      if (filterAmbito && !foldTxt(doc.jurisdiccion + ' ' + doc.organismo).includes(filterAmbito)) return;
      var refDate = doc.fecha_publicacion || doc.fecha_observacion;
      if (!inDateRange(refDate, filterDesde, filterHasta)) return;

      var secText = (doc.secciones || []).map(function (s) { return s.texto; }).join(' ');
      var metaTxt = [doc.doc_id, doc.titulo, doc.organismo, doc.jurisdiccion, doc.tipo_documental, doc.fuente_id].filter(Boolean).join(' ');
      var metaMatch = matchTextScore(q, metaTxt);
      var textHit = (!metaMatch.matched && secText) ? searchDocumentText(doc, q) : (secText ? searchDocumentText(doc, q) : { totalMatches: 0, matches: [] });
      var bodyMatch = (!metaMatch.matched && secText) ? matchTextScore(q, secText) : { matched: false, score: 0, exact: false };
      if (!acceptMatch(metaMatch) && !acceptMatch(bodyMatch) && textHit.totalMatches === 0) return;

      var bestScore = (metaMatch.matched ? metaMatch.score + 3 : 0) + (bodyMatch.matched ? bodyMatch.score : 0) + (textHit.totalMatches ? 2 : 0) + (doc.trace_doc_id ? 4 : 0);
      var firstMatch = textHit.matches && textHit.matches[0];
      var matchReason = metaMatch.matched
        ? 'Coincidencia en título/metadatos'
        : (firstMatch
          ? ('Coincidencia en texto extraído (' + (firstMatch.pagina ? 'pág. ' + firstMatch.pagina : firstMatch.etiqueta) + ')')
          : 'Coincidencia en contenido del documento');

      out.documentos.push({
        kind: 'documento',
        id: doc.doc_id,
        title: doc.titulo,
        subtitle: [doc.organismo, doc.tipo_documental, doc.fecha_publicacion ? 'pub. ' + isoDay(doc.fecha_publicacion) : (doc.fecha_observacion ? 'obs. ' + isoDay(doc.fecha_observacion) : ''), doc.es_archivo ? 'archivo histórico' : ''].filter(Boolean).join(' · '),
        disponibilidad: doc.estado_disponibilidad,
        estado_lectura: doc.estado_lectura,
        texto_extraible: doc.texto_extraible,
        hasTrace: !!doc.trace_doc_id,
        fuente_id: doc.fuente_id,
        confiabilidad: doc.confiabilidad_documental,
        fecha_publicacion: doc.fecha_publicacion,
        fecha_observacion: doc.fecha_observacion,
        matchSnippet: firstMatch ? firstMatch.snippet : null,
        matchPage: firstMatch ? firstMatch.pagina : null,
        matchKind: (metaMatch.exact || textHit.totalMatches > 0) ? 'exacta' : 'aproximada',
        matchReason: matchReason,
        score: bestScore,
        href: '#/documento/' + encodeURIComponent(doc.doc_id),
        url: doc.url_original,
        raw: doc
      });
    });
    out.documentos.sort(function (a, b) { return b.score - a.score; });

    // 5. Licitaciones y contrataciones públicas
    var procIdx = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
    procIdx.items.forEach(function (t) {
      if (filterFuente && t.fuente_id !== filterFuente) return;
      if (filterConf && t.confiabilidad_documental !== filterConf) return;
      if (filterAmbito && !foldTxt(t.jurisdiccion + ' ' + t.organismo).includes(filterAmbito)) return;
      if (!inDateRange(t.fecha_publicacion || t.fecha_observacion, filterDesde, filterHasta)) return;
      var hay = [t.numero_procedimiento, t.expediente, t.organismo, t.unidad_operativa, t.jurisdiccion, t.tipo_procedimiento, t.titulo, t.objeto, t.adjudicatario].filter(Boolean).join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      var idHit = (t.expediente && foldTxt(t.expediente).includes(foldTxt(q))) || (t.numero_procedimiento && foldTxt(t.numero_procedimiento).includes(foldTxt(q)));
      out.licitaciones.push({
        kind: 'licitacion',
        id: t.id,
        title: t.titulo,
        subtitle: [t.organismo, t.tipo_procedimiento, t.expediente ? 'Exp. ' + t.expediente : '', t.fecha_publicacion ? 'pub. ' + isoDay(t.fecha_publicacion) : ''].filter(Boolean).join(' · '),
        fuente_id: t.fuente_id,
        confiabilidad: t.confiabilidad_documental,
        fecha_publicacion: t.fecha_publicacion,
        fecha_observacion: t.fecha_observacion,
        matchKind: (idHit || m.exact) ? 'exacta' : 'aproximada',
        matchReason: idHit ? 'Número de licitación / expediente' : 'Objeto u organismo contratante',
        score: m.score + (idHit ? 8 : 0),
        href: '#/licitaciones/' + encodeURIComponent(t.id),
        url: t.url_original,
        raw: t
      });
    });
    out.licitaciones.sort(function (a, b) { return b.score - a.score; });

    // 6. Empresas, consultoras y organismos
    var orgIdx = ds.organizationsIndex || buildOrganizationsIndex(ds.consultoras, ds.consultorasNews, ds.oficiales, ds.oficialesArchivo, fi, procIdx, ds.encuestas);
    orgIdx.items.forEach(function (o) {
      var hay = [o.nombre, o.tipo, o.actividad, o.pais, o.region, (o.aliases || []).join(' ')].filter(Boolean).join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      var exactName = foldTxt(o.nombre) === foldTxt(q);
      out.organizaciones.push({
        kind: 'organizacion',
        id: o.id,
        title: o.nombre,
        subtitle: [o.tipo, o.pais, o.contrataciones_publicas.length ? o.contrataciones_publicas.length + ' contrataciones' : '', o.noticias_periodisticas.length ? o.noticias_periodisticas.length + ' notas' : ''].filter(Boolean).join(' · '),
        categoria_org: o.categoria_org,
        tipos_respaldo: o.tipos_respaldo,
        matchKind: (exactName || m.exact) ? 'exacta' : 'aproximada',
        matchReason: 'Nombre o actividad de organización',
        score: m.score + (exactName ? 8 : 0),
        href: '#/organizaciones/' + encodeURIComponent(o.id),
        url: o.url_institucional,
        raw: o
      });
    });
    out.organizaciones.sort(function (a, b) { return b.score - a.score; });

    // 7. Elecciones y noticias electorales
    var elecData = ds.elecciones || {};
    (Array.isArray(elecData.elecciones) ? elecData.elecciones : []).forEach(function (el) {
      if (!el) return;
      var hay = [el.nombre, el.ambito, el.distrito, el.fecha, el.nota_fecha, el.fuente_resultados, (el.candidatos || []).map(function (c) { return [c.nombre, c.partido, c.alianza, c.cargo].join(' '); }).join(' ')].join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      out.elecciones.push({
        kind: 'eleccion',
        id: el.id,
        title: el.nombre,
        subtitle: [el.ambito, el.distrito, el.fecha || 'fecha pendiente', (el.candidatos || []).length + ' candidato(s) oficializado(s)'].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Proceso electoral o calendario oficial',
        score: m.score,
        href: '#/elecciones',
        url: safeUrl(el.resultados_url),
        raw: el
      });
    });
    var elNot = ds.eleccionesNoticias || {};
    [].concat(Array.isArray(elNot.oficiales) ? elNot.oficiales : [], Array.isArray(elNot.noticias) ? elNot.noticias : []).forEach(function (n) {
      if (!n || !n.titulo) return;
      if (!inDateRange(n.fecha, filterDesde, filterHasta)) return;
      var m = matchTextScore(q, [n.titulo, n.fuente, n.jurisdiccion, n.tipo].filter(Boolean).join(' '));
      if (!acceptMatch(m)) return;
      out.elecciones.push({
        kind: 'eleccion_nota',
        id: n.id || n.url,
        title: n.titulo,
        subtitle: [n.fuente, n.tipo ? 'Oficial: ' + n.tipo : 'Nota periodística', n.fecha ? isoDay(n.fecha) : ''].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: n.tipo ? 'Publicación oficial electoral' : 'Cobertura periodística electoral',
        score: m.score,
        href: '#/elecciones',
        url: safeUrl(n.url),
        raw: n
      });
    });
    out.elecciones.sort(function (a, b) { return b.score - a.score; });

    // 8. Información judicial (autoridades, estructura, fueros, distritos, convocatorias)
    var jud = ds.judicial || {};
    var judEntries = [];
    if (jud.nacional) {
      (jud.nacional.autoridades || []).forEach(function (a, i) {
        judEntries.push({
          id: a.id || ('jud-nac-' + i),
          title: (a.nombre || a.n || a.cargo || 'Autoridad Judicial') + (a.cargo ? ' — ' + a.cargo : ''),
          sub: [a.organismo || 'Poder Judicial de la Nación', a.nota || ''].filter(Boolean).join(' · '),
          url: a.fuente || a.u || ''
        });
      });
      (jud.nacional.estructura || []).forEach(function (e, i) {
        judEntries.push({
          id: 'jud-nac-est-' + i,
          title: e.t || 'Órgano Judicial Nacional',
          sub: e.d || 'Estructura Judicial Nacional',
          url: e.url || ''
        });
      });
      (jud.nacional.fueros || []).forEach(function (f, i) {
        var fNom = typeof f === 'string' ? f : (f.t || f.nombre || 'Fuero nacional');
        var fDesc = typeof f === 'string' ? 'Fuero del Poder Judicial de la Nación' : (f.d || 'Fuero Judicial Nacional');
        judEntries.push({ id: 'jud-nac-f-' + i, title: 'Fuero ' + fNom + ' (Nación)', sub: fDesc, url: (f && f.u) || '' });
      });
    }
    if (jud.salta) {
      ((jud.salta.corte && jud.salta.corte.autoridades) || (Array.isArray(jud.salta.corte) ? jud.salta.corte : [])).forEach(function (a, i) {
        judEntries.push({ id: 'jud-sal-c-' + i, title: a.n || a.nombre || a.t || 'Corte de Justicia de Salta', sub: a.c || a.cargo || a.d || 'Poder Judicial de Salta', url: a.u || a.fuente || '' });
      });
      (jud.salta.organos || []).forEach(function (o, i) {
        judEntries.push({ id: 'jud-sal-o-' + i, title: o.t || o.nombre || 'Órgano Judicial de Salta', sub: o.d || 'Poder Judicial / Ministerio Público de Salta', url: o.url || o.u || '' });
      });
      (jud.salta.distritos || []).forEach(function (d, i) {
        var sedesTxt = Array.isArray(d.sedes) ? d.sedes.map(function (s) { return Array.isArray(s) ? s.join(' (') + ')' : String(s); }).join(' · ') : '';
        judEntries.push({ id: 'jud-sal-d-' + i, title: (d.t || d.n || d.nombre || 'Distrito Judicial'), sub: sedesTxt || d.sede || d.d || 'Distrito Judicial de Salta', url: jud.salta.distritos_fuente || '' });
      });
    }
    (jud.convocatorias || []).forEach(function (c, i) {
      judEntries.push({ id: 'jud-conv-' + i, title: c.t || 'Convocatoria Judicial', sub: [c.ambito || '', c.desde ? 'desde ' + c.desde : '', c.hasta ? 'hasta ' + c.hasta : '', c.d || ''].filter(Boolean).join(' · '), url: c.fuente || '' });
    });
    ((ds.autoridades && ds.autoridades.autoridades) || []).forEach(function (a) {
      judEntries.push({ id: 'aut-' + (a.id || a.nombre), title: a.nombre + ' — ' + a.cargo, sub: (a.camara || 'Autoridad institucional') + (a.fecha ? ' (' + a.fecha + ')' : ''), url: a.fuente || '' });
    });
    judEntries.forEach(function (je) {
      var m = matchTextScore(q, je.title + ' ' + je.sub);
      if (!acceptMatch(m)) return;
      out.judicial.push({
        kind: 'judicial',
        id: je.id,
        title: je.title,
        subtitle: je.sub,
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Registro judicial / autoridades institucionales',
        score: m.score,
        href: '#/judicial',
        url: safeUrl(je.url),
        raw: je
      });
    });
    out.judicial.sort(function (a, b) { return b.score - a.score; });

    // 9. Noticias periodísticas reales (news_general + consultoras_news, diferenciadas de fuentes oficiales)
    var seenNews = {};
    var newsSources = [].concat(
      Array.isArray(ds.noticias) ? ds.noticias : [],
      (ds.consultorasNews && Array.isArray(ds.consultorasNews.items)) ? ds.consultorasNews.items : []
    );
    newsSources.forEach(function (n) {
      if (!n || !n.title) return;
      var k = n.link || n.id;
      if (seenNews[k]) return;
      var pubD = n.published_iso || n.published || n.collected_at;
      if (!inDateRange(pubD, filterDesde, filterHasta)) return;
      if (filterAmbito && n.category && !foldTxt(n.category).includes(filterAmbito)) return;
      var m = matchTextScore(q, [n.title, n.source, n.quote, n.category].filter(Boolean).join(' '));
      if (!acceptMatch(m)) return;
      seenNews[k] = true;
      out.noticias.push({
        kind: 'noticia',
        id: n.id || k,
        title: n.title,
        subtitle: ['Fuente periodística: ' + (n.source || 'Prensa'), n.category || '', pubD ? 'pub. ' + isoDay(pubD) : ''].filter(Boolean).join(' · '),
        fecha_publicacion: pubD || null,
        fecha_observacion: n.collected_at || null,
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Cobertura periodística (titular o cita)',
        score: m.score,
        href: '#/notas',
        url: safeUrl(n.link),
        raw: n
      });
    });
    out.noticias.sort(function (a, b) { return b.score - a.score; });

    // 10. Afirmaciones & evidencias documentales (trazabilidad_documental.assertions)
    trace.chains.forEach(function (ch) {
      var a = ch.assertion;
      if (filterEstado && a.estado_epistemico !== filterEstado && a.estado_canonico !== filterEstado) return;
      var hay = [
        a.afirmacion_id,
        a.entidad_o_sujeto,
        a.tipo_afirmacion,
        a.contenido_afirmacion,
        ch.evidences.map(function (e) { return e.cita_o_referencia_textual || ''; }).join(' '),
        ch.observations.map(function (o) { return o.que_se_observo || ''; }).join(' ')
      ].join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      var mk = a.estado_epistemico === 'rechazada' ? 'rechazada' : (a.estado_canonico === 'historica' ? 'historica' : (m.exact ? 'exacta' : 'relacionada'));
      out.afirmaciones.push({
        kind: 'afirmacion',
        id: a.afirmacion_id,
        title: a.contenido_afirmacion,
        subtitle: [a.afirmacion_id, 'sujeto: ' + a.entidad_o_sujeto, 'epistémico: ' + a.estado_epistemico, 'canónico: ' + a.estado_canonico].join(' · '),
        estado_epistemico: a.estado_epistemico,
        estado_canonico: a.estado_canonico,
        hasContradiction: ch.hasContradiction,
        matchKind: mk,
        matchReason: 'Afirmación / evidencia trazada',
        score: m.score + (ch.hasContradiction ? 1 : 0),
        href: '#/trazabilidad/' + encodeURIComponent(a.afirmacion_id),
        raw: ch
      });
    });
    out.afirmaciones.sort(function (a, b) { return b.score - a.score; });

    // 11. Eventos conectados
    (Array.isArray(ds.eventos) ? ds.eventos : []).forEach(function (ev) {
      if (!ev) return;
      var hay = [ev.title, (ev.topics || []).join(' '), (ev.sources || []).join(' '), (ev.politicians || []).join(' ')].join(' ');
      var m = matchTextScore(q, hay);
      if (!acceptMatch(m)) return;
      out.eventos.push({
        kind: 'evento',
        id: ev.id,
        title: ev.title,
        subtitle: [(ev.items_count || 0) + ' notas', (ev.sources || []).slice(0, 3).join(', ')].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Acontecimiento conectado por cobertura múltiple',
        score: m.score,
        href: '#/eventos',
        raw: ev
      });
    });
    out.eventos.sort(function (a, b) { return b.score - a.score; });

    // 12. Menciones en prensa sobre personas de la nómina
    (Array.isArray(ds.menciones) ? ds.menciones : []).forEach(function (mn) {
      if (!mn || !mn.title) return;
      if (!inDateRange(mn.published_iso || mn.published, filterDesde, filterHasta)) return;
      var m = matchTextScore(q, [mn.title, mn.source, mn.politician_name].join(' '));
      if (!acceptMatch(m)) return;
      out.menciones.push({
        kind: 'mencion',
        id: mn.id || mn.link,
        title: mn.title,
        subtitle: [mn.source, mn.published_iso ? String(mn.published_iso).slice(0, 10) : ''].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Mención a persona de la nómina',
        score: m.score,
        url: safeUrl(mn.link),
        href: mn.politician_id ? ('#/persona/' + encodeURIComponent(mn.politician_id)) : '#/menciones',
        raw: mn
      });
    });
    out.menciones.sort(function (a, b) { return b.score - a.score; });

    // 13. Indicadores estadísticos y cifras verificadas (INDEC + consultoras)
    var indSalta = ds.indecSalta && Array.isArray(ds.indecSalta.indicadores) ? ds.indecSalta.indicadores : [];
    indSalta.forEach(function (ind) {
      var m = matchTextScore(q, [ind.titulo, ind.clave, ind.fuente, ind.unidad].filter(Boolean).join(' '));
      if (!acceptMatch(m)) return;
      out.indicadores.push({
        kind: 'indicador',
        id: 'indec:' + (ind.clave || ind.serie_id),
        title: ind.titulo,
        subtitle: [ind.fuente || 'INDEC', ind.ultimo ? 'último: ' + ind.ultimo.valor + ' ' + (ind.unidad || '') + ' (' + (ind.ultimo.periodo || '') + ')' : ''].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Indicador estadístico oficial',
        score: m.score,
        href: '#/estadisticas',
        url: safeUrl(ind.enlace),
        raw: ind
      });
    });
    var consInds = (ds.consultoras && Array.isArray(ds.consultoras.indicadores)) ? ds.consultoras.indicadores : [];
    consInds.forEach(function (ind) {
      var m = matchTextScore(q, [ind.t, ind.id, ind.u, ind.g].filter(Boolean).join(' '));
      if (!acceptMatch(m)) return;
      out.indicadores.push({
        kind: 'indicador',
        id: 'cons-ind:' + ind.id,
        title: ind.t,
        subtitle: ['Indicador económico/social', ind.u ? 'unidad: ' + ind.u : '', ind.g ? 'categoría: ' + ind.g : ''].filter(Boolean).join(' · '),
        matchKind: m.exact ? 'exacta' : 'relacionada',
        matchReason: 'Indicador registrado',
        score: m.score,
        href: '#/organizaciones',
        raw: ind
      });
    });

    // 14. Contrataciones CKAN de Salta (procedimientos normalizados y organismos)
    var sck = ds.saltaCkan && typeof ds.saltaCkan === 'object' ? ds.saltaCkan : null;
    if (sck && (!filterAmbito || filterAmbito.includes('salta'))) {
      var ckanMuestra = Array.isArray(sck.procedimientos_muestra) ? sck.procedimientos_muestra : [];
      ckanMuestra.forEach(function (p) {
        if (!p) return;
        if (!inDateRange(p.fpub || p.fape, filterDesde, filterHasta)) return;
        var hay = [p.nro, p.exp, p.org, p.ue, p.tipo, p.obj, p.est].filter(Boolean).join(' ');
        var m = matchTextScore(q, hay);
        if (!acceptMatch(m)) return;
        out.ckanContrataciones.push({
          kind: 'ckan_contratacion',
          id: 'ckan:' + (p.id || p.nro),
          title: (p.nro || p.id) + ' — ' + (p.obj || 'Procedimiento CKAN'),
          subtitle: [p.org || p.ue, p.tipo, p.est, p.fpub ? 'pub. ' + p.fpub : '', typeof p.of === 'number' ? p.of + ' oferta(s)' : 'ofertas s/d'].filter(Boolean).join(' · '),
          fuente_id: sck.fuente_id || 'SAL-DA-PORTAL',
          matchKind: m.exact ? 'exacta' : 'relacionada',
          matchReason: 'Contratación pública Salta CKAN (sin CUIT de proveedor en origen)',
          score: m.score + (p.nro && foldTxt(p.nro).includes(foldTxt(q)) ? 8 : 0),
          href: '#/licitaciones',
          url: safeUrl(sck.urls && sck.urls.procedimientos),
          raw: p
        });
      });
      var topCkOrgs = Array.isArray(sck.top_organismos) ? sck.top_organismos : [];
      topCkOrgs.forEach(function (o) {
        if (!o || !o.nombre) return;
        var m = matchTextScore(q, o.nombre);
        if (!acceptMatch(m)) return;
        out.ckanContrataciones.push({
          kind: 'ckan_organismo',
          id: 'ckan-org:' + foldTxt(o.nombre).replace(/[^a-z0-9]+/g, '-'),
          title: o.nombre + ' (CKAN Contrataciones)',
          subtitle: [o.total + ' procedimientos', (o.unico_oferente || 0) + ' con 1 oferente', (o.adjudicacion_simple || 0) + ' adjud. simple'].join(' · '),
          fuente_id: sck.fuente_id || 'SAL-DA-PORTAL',
          matchKind: m.exact ? 'exacta' : 'relacionada',
          matchReason: 'Organismo contratante en portal abierto CKAN Salta',
          score: m.score + 4,
          href: '#/licitaciones',
          url: safeUrl(sck.urls && sck.urls.procedimientos),
          raw: o
        });
      });
      out.ckanContrataciones.sort(function (a, b) { return b.score - a.score; });
    }

    // 15. Padrón Georreferenciado de Obras Públicas de Salta (2.947 obras / 60 municipios / 23 deptos)
    var obr = ds.obrasSalta && typeof ds.obrasSalta === 'object' ? ds.obrasSalta : null;
    if (obr && (!filterAmbito || filterAmbito.includes('salta'))) {
      (Array.isArray(obr.obras) ? obr.obras : []).forEach(function (o) {
        if (!o || !o.n) return;
        var hay = [o.n, o.ar, o.tp, o.et, o.fin, o.dep, o.mun].filter(Boolean).join(' ');
        var m = matchTextScore(q, hay);
        if (!acceptMatch(m)) return;
        out.obras.push({
          kind: 'obra_publica',
          id: 'obra:' + (o.id || o.n),
          title: o.n,
          subtitle: [o.mun, 'Depto. ' + (o.dep || '—'), o.et, o.ar, typeof o.av === 'number' ? o.av + '% avance' : ''].filter(Boolean).join(' · '),
          fuente_id: obr.fuente_id || 'SAL-DA-PORTAL',
          matchKind: m.exact ? 'exacta' : 'relacionada',
          matchReason: 'Obra pública georreferenciada (CKAN Salta; sin CUIT contratista en CSV)',
          score: m.score,
          href: o.dk ? ('#/mapa/depto:' + encodeURIComponent(o.dk)) : '#/mapa',
          url: safeUrl(obr.urls && obr.urls.padron),
          raw: o
        });
      });
      out.obras.sort(function (a, b) { return b.score - a.score; });
    }

    // 16. Variables monetarias, FX y Plazos Fijos del BCRA (sin rotular series mensuales como tiempo real)
    var bcra = ds.bcraOficial && typeof ds.bcraOficial === 'object' ? ds.bcraOficial : null;
    if (bcra) {
      (Array.isArray(bcra.variables) ? bcra.variables : []).forEach(function (v) {
        if (!v) return;
        var m = matchTextScore(q, [v.descripcion, v.categoria, v.tipoSerie, v.unidadExpresion, v.frecuencia_etiqueta, 'bcra', bcra.fuente_id, bcra.fuente].filter(Boolean).join(' '));
        if (!acceptMatch(m)) return;
        out.bcra.push({
          kind: 'bcra_variable',
          id: 'bcra-var:' + v.idVariable,
          title: v.descripcion,
          subtitle: [
            v.ultValorInformado != null ? ('último: ' + v.ultValorInformado + (v.unidadExpresion ? ' (' + v.unidadExpresion + ')' : '')) : 'sin dato',
            v.frecuencia_etiqueta || v.periodicidad,
            v.ultFechaInformada ? 'al ' + v.ultFechaInformada : ''
          ].filter(Boolean).join(' · '),
          fuente_id: bcra.fuente_id || 'NAC-FIN-BCRA',
          matchKind: m.exact ? 'exacta' : 'relacionada',
          matchReason: 'Serie oficial BCRA (' + (v.frecuencia_etiqueta || v.periodicidad || 'no es tiempo real') + ')',
          score: m.score + 2,
          href: '#/estadisticas',
          url: safeUrl(v.url_fuente),
          raw: v
        });
      });
      var cotDet = (bcra.cotizaciones && Array.isArray(bcra.cotizaciones.detalle)) ? bcra.cotizaciones.detalle : [];
      cotDet.forEach(function (c) {
        if (!c) return;
        var m = matchTextScore(q, [c.codigo, c.descripcion, 'dolar', 'divisa', 'cotizacion', 'bcra'].join(' '));
        if (!acceptMatch(m)) return;
        out.bcra.push({
          kind: 'bcra_cotizacion',
          id: 'bcra-fx:' + c.codigo,
          title: 'Cotización BCRA ' + c.codigo + ' — ' + (c.descripcion || ''),
          subtitle: [
            c.tipoCotizacion ? ('AR$ ' + c.tipoCotizacion) : '',
            bcra.cotizaciones.fecha ? ('rueda ' + bcra.cotizaciones.fecha) : '',
            bcra.cotizaciones.frecuencia_etiqueta || 'Diaria'
          ].filter(Boolean).join(' · '),
          fuente_id: bcra.fuente_id || 'NAC-FIN-BCRA',
          matchKind: m.exact ? 'exacta' : 'relacionada',
          matchReason: 'Tipo de cambio oficial BCRA Cotizaciones v1.0',
          score: m.score,
          href: '#/estadisticas',
          url: safeUrl(bcra.cotizaciones.url_fuente),
          raw: c
        });
      });
      out.bcra.sort(function (a, b) { return b.score - a.score; });
    }

    out.counts = {
      personas: out.personas.length,
      fuentes: out.fuentes.length,
      municipios: out.municipios.length,
      documentos: out.documentos.length,
      licitaciones: out.licitaciones.length,
      organizaciones: out.organizaciones.length,
      elecciones: out.elecciones.length,
      judicial: out.judicial.length,
      noticias: out.noticias.length,
      afirmaciones: out.afirmaciones.length,
      eventos: out.eventos.length,
      menciones: out.menciones.length,
      indicadores: out.indicadores.length,
      ckanContrataciones: out.ckanContrataciones.length,
      obras: out.obras.length,
      bcra: out.bcra.length
    };
    out.total = Object.values(out.counts).reduce(function (a, b) { return a + b; }, 0);

    if (limit > 0) {
      ['personas', 'fuentes', 'municipios', 'documentos', 'licitaciones', 'organizaciones', 'elecciones', 'judicial', 'noticias', 'afirmaciones', 'eventos', 'menciones', 'indicadores', 'ckanContrataciones', 'obras', 'bcra'].forEach(function (k) {
        out[k] = out[k].slice(0, limit);
      });
    }

    return out;
  }

  /* ========================================================================
   * CENTRO DE INTELIGENCIA POLÍTICA: DECLARACIONES, COMPARACIÓN Y CRUCES
   * ======================================================================== */

  var TOPIC_RULES = [
    { id: 'mineria_y_energia', label: 'Minería, litio y energía', kws: ['litio', 'mineria', 'minero', 'rigi', 'energia', 'gas', 'gasoducto', 'petroleo', 'hidrocarburo', 'cobre', 'salar', 'regalias'] },
    { id: 'obras_y_transporte', label: 'Obras públicas, infraestructura y transporte', kws: ['obra', 'obras', 'ruta', 'ramal', 'ramales', 'c-14', 'c-15', 'corredor', 'ferrocarril', 'vial', 'pavimento', 'puente', 'acueducto', 'agua', 'vivienda', 'transporte', 'colectivo', 'saeta', 'aeropuerto'] },
    { id: 'economia_y_presupuesto', label: 'Economía, presupuesto y coparticipación', kws: ['presupuesto', 'impuesto', 'impuestos', 'coparticipacion', 'ajuste', 'inflacion', 'dolar', 'deuda', 'bono', 'salario', 'salarios', 'paritaria', 'paritarias', 'recorte', 'subsidio', 'deficit', 'inversion', 'prorroga', 'pensiones', 'fondos'] },
    { id: 'contrataciones_y_gestion', label: 'Contrataciones, licitaciones y control público', kws: ['licitacion', 'adjudicacion', 'contratacion', 'contrato', 'expediente', 'decreto', 'resolucion', 'auditoria', 'tribunal de cuentas', 'transparencia', 'organismo'] },
    { id: 'elecciones_y_alianzas', label: 'Elecciones, candidaturas y alianzas', kws: ['eleccion', 'elecciones', 'candidato', 'candidata', 'candidatura', 'reeleccion', 'boleta', 'paso', 'frente', 'alianza', 'campana', 'apoyo', 'respaldo', 'voto', '2027', '2025'] },
    { id: 'legislativo_e_institucional', label: 'Actividad legislativa e institucional', kws: ['senado', 'diputados', 'concejo', 'sesion', 'proyecto', 'ley', 'ordenanza', 'orden del dia', 'dictamen', 'comision', 'reforma', 'constitucion', 'veto'] },
    { id: 'salud_y_social', label: 'Salud, educación y desarrollo social', kws: ['salud', 'hospital', 'medico', 'dengue', 'educacion', 'escuela', 'docente', 'universidad', 'pobreza', 'comedor', 'asistencia', 'discapacidad'] },
    { id: 'seguridad_y_justicia', label: 'Seguridad, frontera y justicia', kws: ['seguridad', 'policia', 'frontera', 'narcotrafico', 'delito', 'justicia', 'corte', 'juez', 'fiscal', 'imputado', 'denuncia', 'causa', 'juicio'] },
    { id: 'nacion_y_provincias', label: 'Relación Nación–Provincias', kws: ['nacion', 'milei', 'casa rosada', 'gobernadores', 'federal', 'provincias', 'patagonia', 'norte grande'] }
  ];

  function detectStatementTopics(text) {
    var f = ' ' + foldTxt(text).replace(/[^a-z0-9-]+/g, ' ').trim() + ' ';
    var matchedTopics = [];
    var allKws = [];
    TOPIC_RULES.forEach(function (r) {
      var hits = [];
      r.kws.forEach(function (k) {
        if (f.includes(' ' + k + ' ') || (k.length >= 5 && f.includes(k))) {
          hits.push(k);
        }
      });
      if (hits.length) {
        matchedTopics.push({ id: r.id, label: r.label, hits: hits });
        hits.forEach(function (h) { if (!allKws.includes(h)) allKws.push(h); });
      }
    });
    matchedTopics.sort(function (a, b) { return b.hits.length - a.hits.length; });
    return {
      primaryTopicId: matchedTopics[0] ? matchedTopics[0].id : 'agenda_general',
      primaryTopicLabel: matchedTopics[0] ? matchedTopics[0].label : 'Agenda pública general',
      topics: matchedTopics,
      matchedKeywords: allKws.slice(0, 8),
      criterion: matchedTopics[0]
        ? ('Clasificación determinística por palabras clave (' + matchedTopics[0].hits.slice(0, 4).join(', ') + ')')
        : 'Sin coincidencia temática específica; agrupado en agenda general'
    };
  }

  function resolveRoleAtDate(person, dateIso) {
    var p = person || {};
    var cargos = Array.isArray(p.cargos) ? p.cargos : [];
    if (!cargos.length) {
      return {
        cargo: p.cargo || 'Sin cargo especificado',
        institucion: p.inst || 'Sin institución especificada',
        certeza: 'sin_cargos_en_nomina',
        detalle: 'La ficha no tiene períodos registrados en la nómina.'
      };
    }
    var yr = dateIso ? parseInt(String(dateIso).slice(0, 4), 10) : NaN;
    if (isFinite(yr)) {
      var match = cargos.find(function (c) {
        var s = c.desde ? parseInt(String(c.desde).slice(0, 4), 10) : NaN;
        var e = c.hasta ? parseInt(String(c.hasta).slice(0, 4), 10) : NaN;
        if (isFinite(s) && isFinite(e)) return yr >= s && yr <= e;
        if (isFinite(s) && !isFinite(e)) return yr >= s && c.v !== 0;
        if (!isFinite(s) && isFinite(e)) return yr <= e;
        return false;
      });
      if (match) {
        return {
          cargo: match.titulo || p.cargo,
          institucion: match.inst || p.inst,
          certeza: 'confirmado_por_rango',
          detalle: 'Período registrado: ' + (match.desde || '?') + '–' + (match.hasta || (match.v === 1 ? 'vigente' : '?'))
        };
      }
      var anyVigente = cargos.find(function (c) { return c.v === 1; });
      if (anyVigente && !anyVigente.desde) {
        return {
          cargo: anyVigente.titulo || p.cargo,
          institucion: anyVigente.inst || p.inst,
          certeza: 'cargo_sin_rango_fechas',
          detalle: 'Cargo vigente en nómina oficial, pero sin año de inicio registrado para contrastar la fecha exacta.'
        };
      }
      var latest = cargos[0];
      return {
        cargo: latest.titulo || p.cargo,
        institucion: latest.inst || p.inst,
        certeza: 'fuera_de_rango_vigencia',
        detalle: 'La fecha del registro no cae dentro de un rango [desde, hasta] explícito en nómina.'
      };
    }
    return {
      cargo: cargos[0].titulo || p.cargo,
      institucion: cargos[0].inst || p.inst,
      certeza: 'sin_fecha_para_validar_cargo',
      detalle: 'Sin fecha verificable del hecho para cruzar con el período del cargo.'
    };
  }

  function classifyStatementAttribution(quote, title, person, otherPersonNames) {
    var qRaw = String(quote || '').trim();
    var tRaw = String(title || '').trim();
    if (!qRaw) {
      return {
        attribution_status: 'reporte_periodistico',
        is_verbatim_quote: false,
        transcription_warning: false,
        attribution_reason: 'La fuente es un titular o reporte periodístico sin cita entrecomillada.'
      };
    }

    var fq = foldTxt(qRaw);
    var ft = foldTxt(tRaw);
    var lastName = foldTxt(person && person.nombre ? person.nombre : '').split(/\s+/).filter(function (w) { return w.length >= 3; }).slice(-1)[0] || '';
    var fullFold = foldTxt(person && person.nombre ? person.nombre : '');
    var aliases = [fullFold].concat((person && Array.isArray(person.aliases) ? person.aliases : []).map(foldTxt)).filter(Boolean);

    // Detectar si la cita habla en 3ra persona sobre el propio cargo de la persona (ej. "Es un gobernador que pelea...")
    var cargoHead = foldTxt(person && person.cargo ? person.cargo : '').split(/\s+/).slice(0, 2).join(' ');
    var thirdPersonAboutRole = /\b(es un gobernador|es una gobernadora|es un intendente|es un ministro|es un diputado|es un senador|el gobernador|la gobernadora|el presidente|del gobernador)\b/.test(fq) ||
      (cargoHead && cargoHead.length >= 5 && new RegExp('\\bes un(a)?\\s+' + cargoHead.replace(/[^a-z0-9 ]/g, '')).test(fq));

    // Buscar posición de comillas o cita dentro del título
    var quotePos = ft.indexOf(fq.slice(0, Math.min(20, fq.length)));
    var prefix = quotePos > 0 ? ft.slice(0, quotePos) : ft;

    // Detectar si otro actor político conocido aparece en el prefijo con verbo de declaración/apoyo hacia la persona
    var speechVerbs = /(dijo|afirmo|aseguro|sostuvo|senalo|advirtio|anuncio|ratifico|pidio|reclamo|propuso|expreso|cuestiono|anticipo|confirmo|respaldo|destaco|remarco|apunto|agrego|explico|critico|respondio)/;
    var supportPattern = /(apoyo a|respaldo a|respaldo la|reeleccion de|junto a|contra|sobre|al gobernador|a saenz|criticas a|respuesta a)/;

    var otherSpeakerInPrefix = false;
    if (Array.isArray(otherPersonNames) && prefix) {
      for (var i = 0; i < otherPersonNames.length; i++) {
        var onm = otherPersonNames[i];
        if (!onm || onm.length < 6 || aliases.includes(onm)) continue;
        if (prefix.includes(onm)) {
          otherSpeakerInPrefix = true;
          break;
        }
      }
    }

    // Heurística cuando el prefijo dice "[Otro Nombre] confirmó su apoyo a [Apellido]: '...'"
    var personIdx = lastName ? prefix.indexOf(lastName) : -1;
    var colonIdx = prefix.lastIndexOf(':');
    var beforePerson = personIdx > 0 ? prefix.slice(0, personIdx) : '';
    var anotherPersonBeforeAction = beforePerson && /(confirmo su apoyo a|respaldo a|respaldo la|declaro sobre|hablo sobre|critico a|apunto contra|se refirio a)/.test(beforePerson);

    if (thirdPersonAboutRole || otherSpeakerInPrefix || anotherPersonBeforeAction || (personIdx > 0 && supportPattern.test(prefix.slice(Math.max(0, personIdx - 22), personIdx + lastName.length + 4)))) {
      return {
        attribution_status: 'cita_en_prensa_atribucion_requiere_verificacion',
        is_verbatim_quote: false,
        transcription_warning: true,
        attribution_reason: thirdPersonAboutRole
          ? 'La frase habla en tercera persona sobre el cargo y probablemente corresponde a otro orador en la nota.'
          : 'El titular menciona a otro actor o un respaldo/cruce hacia esta persona antes de la cita; no puede verificarse automáticamente como cita literal propia.'
      };
    }

    var directSubjectSpeech = aliases.some(function (al) {
      var idx = prefix.indexOf(al);
      if (idx < 0 && lastName) idx = prefix.indexOf(lastName);
      if (idx < 0) return false;
      var tail = prefix.slice(idx);
      return speechVerbs.test(tail) || colonIdx > idx || quotePos >= 0;
    });

    if (directSubjectSpeech) {
      return {
        attribution_status: 'cita_textual_atribuida',
        is_verbatim_quote: true,
        transcription_warning: false,
        attribution_reason: 'El titular atribuye directamente la frase entrecomillada a esta persona.'
      };
    }

    return {
      attribution_status: 'cita_en_prensa_atribucion_requiere_verificacion',
      is_verbatim_quote: false,
      transcription_warning: true,
      attribution_reason: 'Fragmento entrecomillado extraído del titular de prensa sin verificación automática de orador literal.'
    };
  }

  function makeDedupKey(text, dayIso) {
    var f = foldTxt(text)
      .replace(/\b(el|la|los|las|un|una|de|del|en|por|para|con|que|se|su|sus|al|a|y|o)\b/g, ' ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
      .split(/\s+/)
      .filter(function (w) { return w.length >= 4; })
      .slice(0, 7)
      .join('_');
    var monthBucket = dayIso ? String(dayIso).slice(0, 7) : 'sf';
    return monthBucket + '|' + (f || 'item');
  }

  function buildPersonStatementsTimeline(person, datasets, traceIndex) {
    var ds = datasets || {};
    var p = person || {};
    var pids = Array.isArray(p.ids) && p.ids.length ? p.ids : (p.id ? [p.id] : []);
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var personasList = Array.isArray(ds.personas) ? ds.personas : [];
    var otherNames = personasList
      .filter(function (x) { return x && x.nombre && foldTxt(x.nombre) !== foldTxt(p.nombre); })
      .map(function (x) { return foldTxt(x.nombre); });

    var rawItems = [];
    var seenKeys = Object.create(null);

    function addItem(it) {
      var k = (it.url_original || '') + '|' + foldTxt(it.quote_exact || it.report_or_summary || '').slice(0, 90);
      if (seenKeys[k]) return;
      seenKeys[k] = 1;
      rawItems.push(it);
    }

    // 1. Menciones en prensa (y citas extraídas)
    var menciones = Array.isArray(ds.menciones) ? ds.menciones : [];
    menciones.forEach(function (m, idx) {
      if (!m) return;
      var pid = m._pid || m.politician_id;
      if (!pids.includes(pid)) return;
      var fechaPub = isoDay(m.published_iso || m.published || '');
      var fechaObs = isoDay(m.collected_at || '');
      var role = resolveRoleAtDate(p, fechaPub || fechaObs);
      var hasQuote = !!(m.quote && String(m.quote).trim());
      var attr = classifyStatementAttribution(m.quote, m.title, p, otherNames);
      var textForTopic = [m.quote, m.title].filter(Boolean).join(' ');
      var tInfo = detectStatementTopics(textForTopic);
      var url = safeUrl(m.link);

      addItem({
        id: 'stmt-men-' + (m.id || idx),
        person_id: p.id,
        person_nombre: p.nombre,
        role_at_date: role.cargo,
        role_institucion: role.institucion,
        role_certeza: role.certeza,
        role_detalle: role.detalle,
        record_kind: hasQuote
          ? (attr.is_verbatim_quote ? 'cita_textual_prensa' : 'cita_atribucion_dudosa')
          : 'reporte_periodistico',
        is_verbatim_quote: attr.is_verbatim_quote,
        transcription_warning: attr.transcription_warning,
        attribution_status: attr.attribution_status,
        attribution_reason: attr.attribution_reason,
        quote_exact: hasQuote ? String(m.quote).trim() : null,
        report_or_summary: String(m.title || '').trim(),
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        matched_keywords: tInfo.matchedKeywords,
        topic_criterion: tInfo.criterion,
        fecha_hecho: null,
        fecha_hecho_nota: 'La fuente RSS informa fecha de publicación; no fecha separada del acto.',
        fecha_publicacion: fechaPub || null,
        fecha_observacion: fechaObs || null,
        fecha_orden: fechaPub || fechaObs || '',
        medio_o_institucion: m.source || getHost(url) || 'Medio sin especificar',
        fuente_id: null,
        url_original: url,
        location_ref: hasQuote ? 'Titular / extracto RSS (sin minuta ni timestamp de audio)' : 'Titular RSS',
        extraction_method: hasQuote
          ? 'Extracción automática de texto entrecomillado en titular RSS (Google News / medios digitales)'
          : 'Indexación automática de titular periodístico RSS',
        verification_status: attr.is_verbatim_quote
          ? 'cita_en_medio_digital_sin_cotejo_oficial'
          : (hasQuote ? 'atribucion_requiere_verificacion' : 'reporte_de_tercero_no_cita_textual'),
        sentiment_label: m.sentiment_label || 'neutral',
        dedup_key: makeDedupKey(m.quote || m.title, fechaPub || fechaObs),
        href_interno: '#/persona/' + encodeURIComponent(p.id),
        raw: m
      });
    });

    // 2. Dossiers (en caso de citas guardadas no presentes en S.men)
    var dos = ds.dossiers && typeof ds.dossiers === 'object' ? ds.dossiers : {};
    pids.forEach(function (pid) {
      var d = dos[pid];
      if (!d || !Array.isArray(d.quotes)) return;
      d.quotes.forEach(function (q, i) {
        if (!q || !q.quote) return;
        var fechaPub = isoDay(q.date || '');
        var role = resolveRoleAtDate(p, fechaPub);
        var attr = classifyStatementAttribution(q.quote, q.title || q.link || '', p, otherNames);
        var tInfo = detectStatementTopics(q.quote);
        var url = safeUrl(q.link);
        addItem({
          id: 'stmt-dos-' + pid + '-' + i,
          person_id: p.id,
          person_nombre: p.nombre,
          role_at_date: role.cargo,
          role_institucion: role.institucion,
          role_certeza: role.certeza,
          role_detalle: role.detalle,
          record_kind: attr.is_verbatim_quote ? 'cita_textual_prensa' : 'cita_atribucion_dudosa',
          is_verbatim_quote: attr.is_verbatim_quote,
          transcription_warning: attr.transcription_warning,
          attribution_status: attr.attribution_status,
          attribution_reason: attr.attribution_reason,
          quote_exact: String(q.quote).trim(),
          report_or_summary: q.title ? String(q.title).trim() : 'Cita archivada en dossier de prensa (' + (q.source || 'medio') + ')',
          topic_id: tInfo.primaryTopicId,
          topic_label: tInfo.primaryTopicLabel,
          matched_keywords: tInfo.matchedKeywords,
          topic_criterion: tInfo.criterion,
          fecha_hecho: null,
          fecha_hecho_nota: 'Solo consta fecha de publicación de la nota.',
          fecha_publicacion: fechaPub || null,
          fecha_observacion: null,
          fecha_orden: fechaPub || '',
          medio_o_institucion: q.source || getHost(url) || 'Medio digital',
          fuente_id: null,
          url_original: url,
          location_ref: 'Extracto en dossier de citas',
          extraction_method: 'Extracción automática de cita guardada en data/dossiers.json',
          verification_status: attr.is_verbatim_quote ? 'cita_en_medio_digital_sin_cotejo_oficial' : 'atribucion_requiere_verificacion',
          sentiment_label: 'neutral',
          dedup_key: makeDedupKey(q.quote, fechaPub),
          href_interno: '#/persona/' + encodeURIComponent(p.id),
          raw: q
        });
      });
    });

    // 3. Publicaciones oficiales (Boletines y Resoluciones)
    var pFold = foldTxt(p.nombre);
    var pLast = pFold.split(/\s+/).slice(-1)[0] || '';
    var allOf = [].concat(
      Array.isArray(ds.oficiales) ? ds.oficiales : [],
      Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : []
    );
    allOf.forEach(function (item, idx) {
      if (!item) return;
      var ofTitle = item.titulo || item.title || '';
      var ofLink = safeUrl(item.url || item.link);
      var ofOrg = item.organismo || item.fuente || item.source || '';
      var ofCtx = item.contextos ? Object.values(item.contextos).join(' ') : '';
      var hitId = Array.isArray(item.personas) && item.personas.some(function (x) { return pids.includes(x); });
      var hay = [ofTitle, item.resumen, item.contexto, ofCtx, item.extracto_texto, item.texto_extraido].filter(Boolean).join(' ');
      var hitName = pFold.length >= 6 && foldTxt(hay).includes(pFold);
      if (!hitId && !hitName) return;
      var fechaPub = isoDay(item.fecha_publicacion || item.published_iso || item.published || '');
      var fechaObs = isoDay(item.first_seen || '');
      var role = resolveRoleAtDate(p, fechaPub || fechaObs);
      var trDoc = tr.byExtId[String(item.id || '')] || tr.byUrl[ofLink] || null;
      var srcInfo = resolveSourceForRecord(item, fi);
      var tInfo = detectStatementTopics((ofTitle || '') + ' ' + (item.resumen || item.contexto || ''));
      var loc = [];
      if (item.tipo_acto) loc.push(item.tipo_acto);
      if (item.seccion) loc.push('Sección: ' + item.seccion);
      var pagCount = item.pdf_paginas != null ? item.pdf_paginas : item.paginas_leidas;
      if (pagCount) loc.push(pagCount + ' pág.');
      addItem({
        id: 'stmt-of-' + (item.id || idx),
        person_id: p.id,
        person_nombre: p.nombre,
        role_at_date: role.cargo,
        role_institucion: role.institucion,
        role_certeza: role.certeza,
        role_detalle: role.detalle,
        record_kind: 'documento_oficial',
        is_verbatim_quote: false,
        transcription_warning: false,
        attribution_status: 'documento_oficial_verificable',
        attribution_reason: hitId ? 'Vinculado explícitamente al identificador oficial de la persona.' : 'Coincidencia de nombre completo en publicación oficial.',
        quote_exact: null,
        report_or_summary: String(ofTitle || item.resumen || 'Documento oficial').trim(),
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        matched_keywords: tInfo.matchedKeywords,
        topic_criterion: tInfo.criterion,
        fecha_hecho: fechaPub || null,
        fecha_hecho_nota: fechaPub ? 'Fecha oficial de emisión/publicación.' : 'Solo consta fecha de detección del recolector.',
        fecha_publicacion: fechaPub || null,
        fecha_observacion: fechaObs || null,
        fecha_orden: fechaPub || fechaObs || '',
        medio_o_institucion: ofOrg || (srcInfo && srcInfo.nombre_oficial) || 'Boletín / Organismo Oficial',
        fuente_id: (trDoc && trDoc.fuente_id) || (srcInfo && srcInfo.fuente_id) || null,
        url_original: ofLink,
        location_ref: loc.length ? loc.join(' · ') : 'Documento oficial indexado',
        extraction_method: (item.pdf_leido || item.texto_leido) ? 'Lectura automática de PDF / texto oficial' : 'Metadatos de boletín oficial',
        verification_status: 'fuente_oficial_publicada',
        sentiment_label: 'neutral',
        dedup_key: makeDedupKey(ofTitle, fechaPub || fechaObs),
        href_interno: '#/documento/' + encodeURIComponent(trDoc ? trDoc.documento_id : ('of:' + (item.id || idx))),
        raw: item
      });
    });

    // 4. Órdenes del día legislativas (sesiones y asuntos)
    var ses = Array.isArray(ds.sesiones) ? ds.sesiones : [];
    ses.forEach(function (s, idx) {
      if (!s) return;
      var sCam = s.camara_nombre || s.organismo || s.cuerpo || s.camara || 'Poder Legislativo';
      var sExt = s.extracto || s.extracto_texto || s.resumen || '';
      var sAg = Array.isArray(s.agenda) ? s.agenda.join(' ') : '';
      var sPerArr = Array.isArray(s.personas) ? s.personas : [];
      var hitPerArr = sPerArr.some(function (pn) {
        var fp = foldTxt(pn);
        return fp === pFold || (p.aliases || []).some(function (al) { return foldTxt(al) === fp; });
      });
      var hay = [s.titulo, sCam, sExt, sAg].filter(Boolean).join(' ');
      if (!hitPerArr && (!pFold || !foldTxt(hay).includes(pFold))) {
        if (!(pLast && pLast.length >= 5 && foldTxt(hay).includes(pLast) && foldTxt(p.inst || '').includes(foldTxt(sCam || '___')))) {
          return;
        }
      }
      var fechaPub = isoDay(s.fecha_mencionada || s.fecha_sesion || s.fecha || '');
      var fechaObs = isoDay(s.first_seen || s.collected_at || '');
      var role = resolveRoleAtDate(p, fechaPub || fechaObs);
      var tInfo = detectStatementTopics((s.titulo || '') + ' ' + (sExt || sAg));
      var pagS = s.paginas != null ? s.paginas : s.paginas_leidas;
      addItem({
        id: 'stmt-odd-' + (s.id || idx),
        person_id: p.id,
        person_nombre: p.nombre,
        role_at_date: role.cargo,
        role_institucion: role.institucion,
        role_certeza: role.certeza,
        role_detalle: role.detalle,
        record_kind: 'sesion_legislativa',
        is_verbatim_quote: false,
        transcription_warning: false,
        attribution_status: 'documento_oficial_verificable',
        attribution_reason: hitPerArr ? 'Persona indexada explícitamente en orden del día legislativa.' : 'Referencia en texto de orden del día / acta legislativa.',
        quote_exact: null,
        report_or_summary: String(s.titulo || sExt || 'Sesión / Orden del día').trim(),
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        matched_keywords: tInfo.matchedKeywords,
        topic_criterion: tInfo.criterion,
        fecha_hecho: fechaPub || null,
        fecha_hecho_nota: fechaPub ? 'Fecha mencionada de sesión legislativa.' : 'Solo consta fecha de detección.',
        fecha_publicacion: fechaPub || null,
        fecha_observacion: fechaObs || null,
        fecha_orden: fechaPub || fechaObs || '',
        medio_o_institucion: sCam,
        fuente_id: null,
        url_original: safeUrl(s.url),
        location_ref: pagS ? (pagS + ' pág. · Orden del día') : 'Orden del día legislativo',
        extraction_method: s.texto_leido ? 'Extracción de PDF / HTML legislativo' : 'Metadatos de orden del día',
        verification_status: 'documento_legislativo_publicado',
        sentiment_label: 'neutral',
        dedup_key: makeDedupKey(s.titulo + '|' + sCam, fechaPub || fechaObs),
        href_interno: s.id ? ('#/documento/' + encodeURIComponent('odd:' + s.id)) : '#/sesiones',
        raw: s
      });
    });

    rawItems.sort(function (a, b) {
      var da = a.fecha_orden || '';
      var db = b.fecha_orden || '';
      if (da !== db) return db.localeCompare(da);
      return (a.is_verbatim_quote === b.is_verbatim_quote) ? 0 : (a.is_verbatim_quote ? -1 : 1);
    });

    // Deduplicar republicaciones manteniendo enlaces originales agrupados
    var dedupMap = Object.create(null);
    var deduplicated = [];
    rawItems.forEach(function (it) {
      var dk = it.record_kind.split('_')[0] + '|' + it.dedup_key;
      if (!dedupMap[dk]) {
        var copy = Object.assign({}, it, { republications: [] });
        dedupMap[dk] = copy;
        deduplicated.push(copy);
      } else {
        dedupMap[dk].republications.push({
          medio: it.medio_o_institucion,
          fecha: it.fecha_publicacion || it.fecha_observacion,
          url: it.url_original,
          title: it.report_or_summary
        });
      }
    });

    var topicsMap = Object.create(null);
    deduplicated.forEach(function (it) {
      if (!topicsMap[it.topic_id]) {
        topicsMap[it.topic_id] = { topic_id: it.topic_id, topic_label: it.topic_label, count: 0, verbatim_count: 0 };
      }
      topicsMap[it.topic_id].count++;
      if (it.is_verbatim_quote) topicsMap[it.topic_id].verbatim_count++;
    });

    var obsDates = rawItems.map(function (i) { return i.fecha_observacion || i.fecha_publicacion; }).filter(Boolean).sort();
    return {
      person_id: p.id,
      person_nombre: p.nombre,
      items: rawItems,
      deduplicated: deduplicated,
      topicsSummary: Object.values(topicsMap).sort(function (a, b) { return b.count - a.count; }),
      stats: {
        total_bruto: rawItems.length,
        unicos: deduplicated.length,
        duplicados_agrupados: rawItems.length - deduplicated.length,
        citas_textuales_directas: deduplicated.filter(function (x) { return x.is_verbatim_quote; }).length,
        citas_atribucion_dudosa: deduplicated.filter(function (x) { return x.transcription_warning; }).length,
        reportes_periodisticos: deduplicated.filter(function (x) { return x.record_kind === 'reporte_periodistico'; }).length,
        documentos_oficiales_o_sesiones: deduplicated.filter(function (x) { return x.record_kind === 'documento_oficial' || x.record_kind === 'sesion_legislativa'; }).length
      },
      update_disclosure: {
        ultima_consulta: obsDates.length ? obsDates[obsDates.length - 1] : null,
        frecuencia: 'Actualización por corridas programadas en lote; no es monitoreo continuo en tiempo real.'
      }
    };
  }

  function extractStanceSignals(text) {
    var f = ' ' + foldTxt(text).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
    var pos = ['apoyo', 'respaldo', 'acuerdo', 'avance', 'prorroga', 'inversion', 'defiende', 'impulsa', 'confirma', 'obra', 'acuerdo', 'logro', 'habilita', 'aprueba', 'suma', 'prioridad'];
    var neg = ['rechazo', 'critica', 'cuestiona', 'reclamo', 'reclama', 'denuncia', 'recorte', 'ajuste', 'freno', 'descarta', 'niega', 'falta', 'abandono', 'contra', 'advierte', 'preocupacion'];
    var pHits = pos.filter(function (w) { return f.includes(' ' + w + ' '); });
    var nHits = neg.filter(function (w) { return f.includes(' ' + w + ' '); });
    var dir = pHits.length > nHits.length ? 'favorable_o_impulso' : (nHits.length > pHits.length ? 'critico_o_reclamo' : 'informativo_o_mixto');
    return { dir: dir, pHits: pHits, nHits: nHits };
  }

  function comparePersonStatements(statements, opts) {
    var options = opts || {};
    var filterTopic = options.topicId || '';
    var list = Array.isArray(statements) ? statements : [];
    var byTopic = Object.create(null);

    list.forEach(function (st) {
      if (!st || !st.fecha_orden) return;
      if (filterTopic && st.topic_id !== filterTopic) return;
      if (!byTopic[st.topic_id]) byTopic[st.topic_id] = [];
      byTopic[st.topic_id].push(st);
    });

    var comparisons = [];
    Object.keys(byTopic).forEach(function (tid) {
      var group = byTopic[tid].slice().sort(function (a, b) { return String(a.fecha_orden).localeCompare(String(b.fecha_orden)); });
      if (group.length < 2) return;

      // Buscar pares en fechas distintas priorizando citas directas o documentos oficiales
      for (var i = 0; i < group.length; i++) {
        for (var j = group.length - 1; j > i; j--) {
          var a = group[i];
          var b = group[j];
          if (a.fecha_orden === b.fecha_orden) continue;

          var sA = extractStanceSignals((a.quote_exact || '') + ' ' + a.report_or_summary);
          var sB = extractStanceSignals((b.quote_exact || '') + ' ' + b.report_or_summary);
          var bothVerbatimOrOfficial = (a.is_verbatim_quote || a.record_kind === 'documento_oficial' || a.record_kind === 'sesion_legislativa') &&
            (b.is_verbatim_quote || b.record_kind === 'documento_oficial' || b.record_kind === 'sesion_legislativa');

          var classification = 'evidencia_insuficiente';
          var label = 'Evidencia insuficiente para comparar postura';
          var reason = 'Solo constan titulares de prensa o citas cuya atribución requiere verificación directa en la nota original.';

          if (!bothVerbatimOrOfficial || a.transcription_warning || b.transcription_warning) {
            classification = 'evidencia_insuficiente';
            label = 'Evidencia insuficiente / requiere lectura de fuente';
            reason = 'Al menos uno de los registros es paráfrasis periodística o una cita en prensa cuya atribución literal no está verificada; no corresponde inferir cambio de posición.';
          } else if (a.role_at_date !== b.role_at_date && a.role_at_date && b.role_at_date) {
            classification = 'diferencia_contextual';
            label = 'Diferencia contextual (distinto rol o momento)';
            reason = 'El cargo o ámbito institucional registrado difiere entre ambas fechas (' + a.role_at_date + ' vs. ' + b.role_at_date + ').';
          } else if (sA.dir !== sB.dir && sA.dir !== 'informativo_o_mixto' && sB.dir !== 'informativo_o_mixto') {
            classification = 'posible_cambio_posicion';
            label = 'Posible cambio de posición';
            reason = 'En el mismo tema (' + a.topic_label + '), los términos observables pasan de ' + sA.dir.replace(/_/g, ' ') + ' (' + sA.pHits.concat(sA.nHits).slice(0, 2).join(', ') + ') a ' + sB.dir.replace(/_/g, ' ') + ' (' + sB.pHits.concat(sB.nHits).slice(0, 2).join(', ') + ').';
          } else if (a.record_kind !== b.record_kind) {
            classification = 'precision_o_aclaracion';
            label = 'Precisión o contraste documental';
            reason = 'Contrasta registro de ' + a.record_kind.replace(/_/g, ' ') + ' con ' + b.record_kind.replace(/_/g, ' ') + ' sobre el mismo asunto.';
          } else if (sA.dir !== sB.dir) {
            classification = 'diferencia_requiere_revision';
            label = 'Diferencia que requiere revisión';
            reason = 'Se detectan énfasis distintos sobre ' + a.topic_label + ' entre ambas fechas; verificar contexto completo.';
          } else {
            classification = 'continuidad_o_enfasis';
            label = 'Continuidad temática o de énfasis';
            reason = 'Ambos registros mantienen un tono y vocabulario compatible sobre ' + a.topic_label + '.';
          }

          var sharedKws = (a.matched_keywords || []).filter(function (k) { return (b.matched_keywords || []).includes(k); });
          comparisons.push({
            id: 'cmp-' + a.id + '-' + b.id,
            topic_id: a.topic_id,
            topic_label: a.topic_label,
            classification: classification,
            classification_label: label,
            criterio_relacion: sharedKws.length
              ? ('Mismo tema (' + a.topic_label + ') y términos compartidos: ' + sharedKws.join(', '))
              : ('Mismo eje temático clasificado: ' + a.topic_label),
            contexto_disponible: reason,
            nota_prudencia: 'Las etiquetas describen únicamente diferencias observables en fuentes registradas. No atribuyen intención oculta, falsedad deliberada ni estado psicológico.',
            anterior: a,
            posterior: b,
            priority: bothVerbatimOrOfficial ? (classification === 'posible_cambio_posicion' ? 5 : 4) : 1
          });
          break; // mantener un par representativo por inicio i para evitar explosión combinatoria
        }
        if (comparisons.length >= 25) break;
      }
    });

    comparisons.sort(function (x, y) {
      if (y.priority !== x.priority) return y.priority - x.priority;
      return String(y.posterior.fecha_orden).localeCompare(String(x.posterior.fecha_orden));
    });

    return {
      comparisons: comparisons.slice(0, 15),
      insufficient_topics: Object.keys(byTopic).filter(function (t) { return byTopic[t].length < 2; }).map(function (t) {
        return { topic_id: t, topic_label: byTopic[t][0].topic_label, count: byTopic[t].length };
      })
    };
  }

  function buildStatementCrossLinks(statement, person, datasets, traceIndex) {
    var st = statement || {};
    var p = person || {};
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var links = [];
    var pids = Array.isArray(p.ids) ? p.ids : (p.id ? [p.id] : []);
    var stDay = st.fecha_orden || '';
    var stMs = stDay ? Date.parse(stDay + 'T00:00:00Z') : NaN;
    var kws = Array.isArray(st.matched_keywords) ? st.matched_keywords.filter(function (k) { return k.length >= 4; }) : [];
    var pFold = foldTxt(p.nombre || '');

    // 1. Cargo vigente / en fecha
    (p.cargos || []).forEach(function (c, i) {
      links.push({
        kind: 'cargo',
        title: c.titulo + ' · ' + c.inst,
        date: (c.desde || '?') + '–' + (c.hasta || (c.v === 1 ? 'vigente' : '?')),
        nivel_respaldo: 'directo_persona',
        motivo_vinculo: 'Cargo institucional registrado en data/politicians.json (' + c.txt + ').',
        href: '#/persona/' + encodeURIComponent(p.id),
        url: safeUrl(c.p && c.p.source_url)
      });
    });

    // 2. Documentos oficiales relacionados por persona o por palabras clave + ventana +/- 45 días
    var allOf = [].concat(
      Array.isArray(ds.oficiales) ? ds.oficiales : [],
      Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : []
    );
    allOf.forEach(function (ofItem) {
      if (!ofItem) return;
      var oTitle = ofItem.titulo || ofItem.title || '';
      var oUrl = safeUrl(ofItem.url || ofItem.link);
      var oCtx = ofItem.contextos ? Object.values(ofItem.contextos).join(' ') : '';
      var hayRaw = [oTitle, ofItem.resumen, ofItem.contexto, oCtx, ofItem.extracto_texto].filter(Boolean).join(' ');
      var direct = (Array.isArray(ofItem.personas) && ofItem.personas.some(function (x) { return pids.includes(x); })) ||
        (pFold.length >= 6 && foldTxt(hayRaw).includes(pFold));
      var hay = foldTxt(hayRaw);
      var kwHits = kws.filter(function (k) { return hay.includes(k); });
      var ofDay = isoDay(ofItem.fecha_publicacion || ofItem.published_iso || ofItem.published || ofItem.first_seen || '');
      var ofMs = ofDay ? Date.parse(ofDay + 'T00:00:00Z') : NaN;
      var closeInTime = !isFinite(stMs) || !isFinite(ofMs) || Math.abs(stMs - ofMs) <= 45 * 86400000;
      if (!direct && !(kwHits.length >= 2 && closeInTime)) return;
      var trDoc = tr.byExtId[String(ofItem.id || '')] || tr.byUrl[oUrl];
      links.push({
        kind: 'documento_oficial',
        title: oTitle || 'Publicación oficial',
        date: ofDay || 'sin fecha',
        nivel_respaldo: direct ? 'directo_persona' : 'coincidencia_tematica_temporal',
        motivo_vinculo: direct
          ? 'Documento oficial donde figura el nombre o ID de la persona.'
          : ('Coincidencia temática en palabras clave (' + kwHits.slice(0, 3).join(', ') + ') dentro de ±45 días; verificar si aplica al mismo expediente.'),
        href: '#/documento/' + encodeURIComponent(trDoc ? trDoc.documento_id : ('of:' + ofItem.id)),
        url: oUrl
      });
    });

    // 3. Sesiones legislativas
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).forEach(function (s) {
      if (!s) return;
      var sCam = s.camara_nombre || s.organismo || s.cuerpo || s.camara || '';
      var hay = foldTxt([s.titulo, s.extracto, s.extracto_texto, s.resumen, sCam]
        .concat(Array.isArray(s.agenda) ? s.agenda : [])
        .filter(Boolean).join(' '));
      var hitPer = Array.isArray(s.personas) && s.personas.some(function (pn) { return foldTxt(pn) === pFold; });
      var direct = hitPer || (pFold.length >= 6 && hay.includes(pFold));
      var kwHits = kws.filter(function (k) { return hay.includes(k); });
      if (!direct && kwHits.length < 2) return;
      links.push({
        kind: 'sesion_legislativa',
        title: (s.titulo || 'Sesión legislativa') + (sCam ? ' · ' + sCam : ''),
        date: isoDay(s.fecha_mencionada || s.fecha_sesion || s.fecha || s.first_seen || '') || 'sin fecha',
        nivel_respaldo: direct ? 'directo_persona' : 'coincidencia_tematica_temporal',
        motivo_vinculo: direct
          ? 'El nombre figura en el listado de personas o en el texto de la orden del día.'
          : ('Coincidencia temática (' + kwHits.slice(0, 3).join(', ') + ') en agenda legislativa.'),
        href: s.id ? ('#/documento/' + encodeURIComponent('odd:' + s.id)) : '#/sesiones',
        url: safeUrl(s.url)
      });
    });

    // 4. Eventos conectados
    (Array.isArray(ds.eventos) ? ds.eventos : []).forEach(function (ev) {
      if (!ev) return;
      var evPols = Array.isArray(ev.politicians) ? ev.politicians : [];
      var direct = evPols.some(function (x) { return pids.includes(x) || (x && pids.includes(x.id)); });
      var hay = foldTxt([ev.title, ev.summary].filter(Boolean).join(' '));
      var kwHits = kws.filter(function (k) { return hay.includes(k); });
      if (!direct && kwHits.length < 2) return;
      links.push({
        kind: 'evento',
        title: ev.title || 'Evento conectado',
        date: isoDay(ev.date || ev.published_iso || '') || 'sin fecha',
        nivel_respaldo: direct ? 'directo_persona' : 'coincidencia_tematica_temporal',
        motivo_vinculo: direct ? 'Persona conectada directamente al evento en NEWAR.' : ('Coincidencia temática en evento (' + kwHits.slice(0, 2).join(', ') + ').'),
        href: '#/eventos',
        url: safeUrl(ev.url)
      });
    });

    // 5. Contrataciones / Obras si el tema alude a obra pública o licitaciones
    if (kws.some(function (k) { return ['obra', 'obras', 'ruta', 'ramal', 'licitacion', 'contratacion', 'adjudicacion'].includes(k); })) {
      var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
      proc.items.forEach(function (t) {
        var hay = foldTxt(t.titulo + ' ' + t.organismo);
        var kh = kws.filter(function (k) { return hay.includes(k); });
        if (kh.length >= 1) {
          links.push({
            kind: 'licitacion',
            title: t.titulo,
            date: isoDay(t.fecha_publicacion || t.fecha_observacion || '') || 'sin fecha',
            nivel_respaldo: 'coincidencia_tematica_temporal',
            motivo_vinculo: 'Contratación/licitación con término coincidente (' + kh[0] + '). Coincidencia temática, no vínculo contractual probado.',
            href: '#/licitaciones/' + encodeURIComponent(t.id),
            url: t.url_original
          });
        }
      });
    }

    return {
      statement_id: st.id,
      links: links.slice(0, 20),
      disclaimer: 'Cada vínculo indica por qué aparece. Una coincidencia de nombres, temas o fechas no demuestra por sí sola una relación causal, contractual ni jurídica.'
    };
  }

  function buildTrackedAlerts(follows, datasets, opts) {
    var ds = datasets || {};
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var byIdMap = Object.create(null);
    personas.forEach(function (p) { (p.ids || [p.id]).forEach(function (i) { byIdMap[i] = p; }); });

    var fi = ds.fuentesIndex || {};
    var tr = ds.traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var munis = groupMunicipalitiesByDepto(fi);
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
    var allList = Array.isArray(follows) ? follows : [];
    var alerts = [];
    var dedupSeen = Object.create(null);

    function pushAlert(a) {
      var dk = a.target_type + '|' + a.target_id + '|' + (a.dedup_key || foldTxt(a.que_cambio).slice(0, 60));
      if (dedupSeen[dk]) {
        dedupSeen[dk].republications_count++;
        return;
      }
      dedupSeen[dk] = a;
      alerts.push(a);
    }

    allList.forEach(function (f) {
      if (!f || !f.id) return;
      var tipo = f.tipo || 'persona';
      var sinceDay = isoDay(f.seguido_at || (f.vis ? new Date(f.vis).toISOString() : '') || '');

      if (tipo === 'persona') {
        var per = byIdMap[f.id] || personas.find(function (x) { return foldTxt(x.nombre) === foldTxt(f.titulo); });
        if (!per) return;
        var tl = buildPersonStatementsTimeline(per, ds, tr);
        tl.deduplicated.slice(0, 12).forEach(function (st) {
          var isNew = !sinceDay || !st.fecha_orden || st.fecha_orden >= sinceDay;
          if (!isNew && alerts.length > 20) return;
          pushAlert({
            id: 'al-' + per.id + '-' + st.id,
            target_type: 'persona',
            target_id: per.id,
            target_title: per.nombre,
            es_nuevo_desde_seguimiento: !!isNew,
            que_cambio: st.is_verbatim_quote
              ? ('Cita atribuida: «' + st.quote_exact + '»')
              : (st.record_kind === 'documento_oficial'
                ? ('Publicación oficial: ' + st.report_or_summary)
                : ('Mención / reporte en prensa: ' + st.report_or_summary)),
            a_quien: per.nombre + ' (' + st.role_at_date + ')',
            tema: st.topic_label,
            fecha_publicacion: st.fecha_publicacion || 'sin fecha de publicación',
            fecha_deteccion: st.fecha_observacion || 'lote local cargado',
            relevancia: st.transcription_warning
              ? 'Cita en prensa que requiere verificar orador literal · ' + st.medio_o_institucion
              : (st.record_kind === 'documento_oficial' ? 'Fuente oficial publicada' : 'Cobertura reciente en ' + st.medio_o_institucion),
            dedup_key: st.dedup_key,
            republications_count: (st.republications || []).length,
            href: st.href_interno || ('#/persona/' + encodeURIComponent(per.id)),
            url: st.url_original
          });
        });
      } else if (tipo === 'municipio') {
        var mu = (munis.list || []).find(function (m) { return m.municipio_norm === f.id || foldTxt(m.municipio) === foldTxt(f.titulo); });
        var mf = foldTxt((mu && mu.municipio) || f.titulo || '');
        proc.items.filter(function (t) { return foldTxt(t.titulo + ' ' + t.organismo).includes(mf); }).slice(0, 6).forEach(function (t) {
          pushAlert({
            id: 'al-mu-' + t.id,
            target_type: 'municipio',
            target_id: f.id,
            target_title: (mu && mu.municipio) || f.titulo,
            es_nuevo_desde_seguimiento: !sinceDay || !t.fecha_publicacion || isoDay(t.fecha_publicacion) >= sinceDay,
            que_cambio: 'Procedimiento en Boletín: ' + t.titulo,
            a_quien: t.organismo || f.titulo,
            tema: 'Contrataciones y gestión territorial',
            fecha_publicacion: isoDay(t.fecha_publicacion) || 'sin fecha',
            fecha_deteccion: isoDay(t.fecha_observacion) || 'lote local',
            relevancia: 'Contratación pública vinculada territorialmente',
            dedup_key: makeDedupKey(t.titulo, isoDay(t.fecha_publicacion)),
            republications_count: 0,
            href: '#/licitaciones/' + encodeURIComponent(t.id),
            url: t.url_original
          });
        });
      } else if (tipo === 'licitacion') {
        var lic = proc.byId[f.id];
        if (lic) {
          pushAlert({
            id: 'al-lic-' + lic.id,
            target_type: 'licitacion',
            target_id: lic.id,
            target_title: lic.numero_procedimiento || lic.titulo,
            es_nuevo_desde_seguimiento: true,
            que_cambio: 'Estado: ' + lic.estado_procedimiento + (lic.adjudicatario ? ' · Adjudicatario: ' + lic.adjudicatario : ' · Sin adjudicatario publicado aún'),
            a_quien: lic.organismo,
            tema: 'Contrataciones públicas',
            fecha_publicacion: isoDay(lic.fecha_publicacion) || 'sin fecha',
            fecha_deteccion: isoDay(lic.fecha_observacion) || 'lote local',
            relevancia: 'Procedimiento seguido (' + lic.tipo_procedimiento + ')',
            dedup_key: makeDedupKey(lic.titulo, isoDay(lic.fecha_publicacion)),
            republications_count: 0,
            href: '#/licitaciones/' + encodeURIComponent(lic.id),
            url: lic.url_original
          });
        }
      } else if (tipo === 'busqueda') {
        var u = unifiedSearch(f.id, ds, { limit: 5 });
        [].concat(u.documentos, u.licitaciones, u.noticias, u.elecciones).slice(0, 5).forEach(function (hit) {
          pushAlert({
            id: 'al-q-' + hit.id,
            target_type: 'busqueda',
            target_id: f.id,
            target_title: f.titulo || f.id,
            es_nuevo_desde_seguimiento: true,
            que_cambio: hit.title,
            a_quien: hit.subtitle || f.id,
            tema: hit.kind,
            fecha_publicacion: isoDay(hit.fecha_publicacion || '') || 'ver ficha',
            fecha_deteccion: isoDay(hit.fecha_observacion || '') || 'lote local',
            relevancia: hit.matchReason || 'Coincidencia de búsqueda guardada',
            dedup_key: makeDedupKey(hit.title, isoDay(hit.fecha_publicacion || '')),
            republications_count: 0,
            href: hit.href,
            url: hit.url
          });
        });
      }
    });

    alerts.sort(function (a, b) {
      return String(b.fecha_publicacion || '').localeCompare(String(a.fecha_publicacion || ''));
    });

    var fechasReales = []
      .concat((Array.isArray(ds.menciones) ? ds.menciones : []).slice(0, 40).map(function (m) { return isoDay(m.collected_at || m.published_iso || ''); }))
      .concat((Array.isArray(ds.oficiales) ? ds.oficiales : []).slice(0, 40).map(function (o) { return isoDay(o.first_seen || o.published_iso || ''); }))
      .filter(Boolean)
      .sort();

    return {
      alerts: alerts,
      total: alerts.length,
      deduplicated_duplicates: alerts.reduce(function (s, a) { return s + (a.republications_count || 0); }, 0),
      ultima_consulta_datos: fechasReales.length ? fechasReales[fechasReales.length - 1] : null,
      limite_actualizacion: 'Sin monitoreo en tiempo real ni notificaciones push automáticas sin servidor; las alertas reflejan el último lote de datos cargado y evitan duplicados por republicación.'
    };
  }

  function buildCommandCenterFeed(datasets, filters) {
    var ds = datasets || {};
    var flt = filters || {};
    var desde = flt.desde || '';
    var hasta = flt.hasta || '';
    var personaId = flt.personaId || '';
    var institucion = flt.institucion ? foldTxt(flt.institucion) : '';
    var municipio = flt.municipio ? foldTxt(flt.municipio) : '';
    var temaFilter = flt.tema || '';
    var fuenteTipo = flt.fuenteTipo || '';
    var limit = typeof flt.limit === 'number' ? flt.limit : 60;

    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var byIdMap = Object.create(null);
    personas.forEach(function (p) { (p.ids || [p.id]).forEach(function (i) { byIdMap[i] = p; }); });
    var otherNames = personas.map(function (p) { return foldTxt(p.nombre); }).filter(Boolean);

    var fi = ds.fuentesIndex || {};
    var tr = ds.traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var feed = [];
    var seenDedup = Object.create(null);

    function addFeedItem(it) {
      if (desde || hasta) {
        if (!inDateRange(it.fecha, desde, hasta)) return;
      }
      if (personaId && !(it.persona_ids || []).includes(personaId)) return;
      if (institucion && !foldTxt((it.institucion || '') + ' ' + (it.subtitulo || '') + ' ' + (it.titulo || '')).includes(institucion)) return;
      if (municipio && !foldTxt((it.municipio || '') + ' ' + (it.titulo || '') + ' ' + (it.subtitulo || '')).includes(municipio)) return;
      if (temaFilter && it.topic_id !== temaFilter) return;
      if (fuenteTipo && it.fuente_tipo !== fuenteTipo) return;

      var dk = it.fuente_tipo + '|' + makeDedupKey(it.titulo, it.fecha);
      if (seenDedup[dk]) return;
      seenDedup[dk] = 1;
      feed.push(it);
    }

    // 1. Declaraciones y citas recientes en prensa
    (Array.isArray(ds.menciones) ? ds.menciones : []).slice(0, 600).forEach(function (m, idx) {
      if (!m || !m.title) return;
      var pid = m._pid || m.politician_id;
      var per = byIdMap[pid] || null;
      var fPub = isoDay(m.published_iso || m.published || '');
      var attr = classifyStatementAttribution(m.quote, m.title, per, otherNames);
      var tInfo = detectStatementTopics((m.quote || '') + ' ' + m.title);
      addFeedItem({
        id: 'cc-dec-' + (m.id || idx),
        categoria: 'Declaración / Prensa',
        fuente_tipo: 'declaracion_prensa',
        estado_epistemico: attr.is_verbatim_quote ? 'confirmado' : (m.quote ? 'pendiente_verificacion' : 'preliminar'),
        estado_label: attr.is_verbatim_quote ? 'Cita atribuida en prensa' : (m.quote ? 'Atribución por verificar' : 'Reporte periodístico'),
        titulo: m.quote ? ('«' + m.quote + '» — ' + m.title) : m.title,
        subtitulo: (per ? per.nombre + ' (' + per.cargo + ')' : (m.politician_name || 'Sin ficha')) + ' · ' + (m.source || 'Prensa'),
        por_que_importa: attr.attribution_reason,
        persona_ids: per ? (per.ids || [per.id]) : (pid ? [pid] : []),
        institucion: per ? per.inst : '',
        municipio: '',
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        fecha: fPub,
        fecha_deteccion: isoDay(m.collected_at || ''),
        href: per ? ('#/persona/' + encodeURIComponent(per.id)) : '#/menciones',
        url: safeUrl(m.link)
      });
    });

    // 2. Publicaciones oficiales y contrataciones
    var allOf = [].concat(
      Array.isArray(ds.oficiales) ? ds.oficiales : [],
      Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : []
    );
    allOf.slice(0, 400).forEach(function (o, idx) {
      if (!o) return;
      var oTitle = o.titulo || o.title || '';
      if (!oTitle) return;
      var oUrl = safeUrl(o.url || o.link);
      var oOrg = o.organismo || o.fuente || o.source || 'Boletín Oficial';
      var tInfo = detectStatementTopics(oTitle + ' ' + (o.resumen || o.contexto || ''));
      var fPub = isoDay(o.fecha_publicacion || o.published_iso || o.published || o.first_seen || '');
      var trDoc = tr.byExtId[String(o.id || '')] || tr.byUrl[oUrl];
      var isProc = isProcurementRecord(o);
      addFeedItem({
        id: 'cc-of-' + (o.id || idx),
        categoria: isProc ? 'Contratación / Boletín' : 'Norma o publicación oficial',
        fuente_tipo: isProc ? 'contratacion' : 'oficial',
        estado_epistemico: 'confirmado',
        estado_label: 'Confirmado en documento oficial',
        titulo: oTitle,
        subtitulo: oOrg + (o.tipo_acto ? ' · ' + o.tipo_acto : '') + (o.seccion ? ' · ' + o.seccion : ''),
        por_que_importa: isProc ? 'Procedimiento oficial de compra/licitación.' : 'Publicación normativa o acto administrativo oficial.',
        persona_ids: Array.isArray(o.personas) ? o.personas : [],
        institucion: oOrg,
        municipio: o.jurisdiccion || '',
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        fecha: fPub,
        fecha_deteccion: isoDay(o.first_seen || ''),
        href: '#/documento/' + encodeURIComponent(trDoc ? trDoc.documento_id : ('of:' + o.id)),
        url: oUrl
      });
    });

    // 3. Sesiones legislativas
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).slice(0, 200).forEach(function (s, idx) {
      if (!s) return;
      var sCam = s.camara_nombre || s.organismo || s.cuerpo || s.camara || 'Legislatura / Concejo';
      var sExt = s.extracto || s.extracto_texto || s.resumen || '';
      var sAg = Array.isArray(s.agenda) ? s.agenda.join(' ') : '';
      var tInfo = detectStatementTopics((s.titulo || '') + ' ' + sExt + ' ' + sAg);
      var fPub = isoDay(s.fecha_mencionada || s.fecha_sesion || s.fecha || s.first_seen || '');
      var matchedPids = [];
      var sFold = foldTxt([s.titulo, sExt, sAg].concat(Array.isArray(s.personas) ? s.personas : []).filter(Boolean).join(' '));
      personas.forEach(function (p) {
        if (foldTxt(p.nombre).length >= 6 && sFold.includes(foldTxt(p.nombre))) matchedPids.push(p.id);
      });
      addFeedItem({
        id: 'cc-leg-' + (s.id || idx),
        categoria: 'Sesión legislativa',
        fuente_tipo: 'legislativo',
        estado_epistemico: 'confirmado',
        estado_label: 'Orden del día publicada',
        titulo: (s.titulo || 'Orden del día') + (s.camara_nombre ? ' — ' + s.camara_nombre : ''),
        subtitulo: sCam + (Array.isArray(s.agenda) && s.agenda.length ? ' · ' + s.agenda.length + ' asuntos' : ''),
        por_que_importa: 'Agenda parlamentaria / proyectos e iniciativas en orden del día.',
        persona_ids: matchedPids,
        institucion: sCam,
        municipio: foldTxt(sCam).includes('concejo') ? 'Salta' : '',
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        fecha: fPub,
        fecha_deteccion: isoDay(s.first_seen || s.collected_at || ''),
        href: s.id ? ('#/documento/' + encodeURIComponent('odd:' + s.id)) : '#/sesiones',
        url: safeUrl(s.url)
      });
    });

    // 4. Hitos y novedades electorales
    var elNot = ds.eleccionesNoticias || {};
    [].concat(Array.isArray(elNot.oficiales) ? elNot.oficiales : [], Array.isArray(elNot.noticias) ? elNot.noticias : []).slice(0, 100).forEach(function (n, idx) {
      if (!n || !n.titulo) return;
      addFeedItem({
        id: 'cc-el-' + (n.id || idx),
        categoria: 'Electoral',
        fuente_tipo: 'electoral',
        estado_epistemico: n.tipo ? 'confirmado' : 'preliminar',
        estado_label: n.tipo ? 'Publicación oficial electoral' : 'Cobertura electoral (sin oficialización 2027)',
        titulo: n.titulo,
        subtitulo: (n.fuente || 'Fuente electoral') + (n.jurisdiccion ? ' · ' + n.jurisdiccion : ''),
        por_que_importa: n.convocatoria ? 'Posible convocatoria o hito normativo electoral.' : 'Seguimiento electoral.',
        persona_ids: personas.filter(function (p) { return foldTxt(n.titulo).includes(foldTxt(p.nombre)); }).map(function (p) { return p.id; }),
        institucion: n.fuente || 'Justicia Electoral',
        municipio: n.jurisdiccion || '',
        topic_id: 'elecciones_y_alianzas',
        topic_label: 'Elecciones, candidaturas y alianzas',
        fecha: isoDay(n.fecha || ''),
        fecha_deteccion: isoDay(elNot.generado || ''),
        href: '#/elecciones',
        url: safeUrl(n.url)
      });
    });

    // 5. Eventos conectados y territorios/obras CKAN
    (Array.isArray(ds.eventos) ? ds.eventos : []).slice(0, 120).forEach(function (ev, idx) {
      if (!ev || !ev.title) return;
      var tInfo = detectStatementTopics((ev.title || '') + ' ' + (ev.summary || ''));
      addFeedItem({
        id: 'cc-ev-' + (ev.id || idx),
        categoria: 'Acontecimiento conectado',
        fuente_tipo: 'evento',
        estado_epistemico: 'posible_relacion',
        estado_label: 'Cruce multi-fuente conectado',
        titulo: ev.title,
        subtitulo: ev.summary ? String(ev.summary).slice(0, 110) : 'Evento conectado en NEWAR',
        por_que_importa: 'Conecta actores y menciones en torno a un hecho concreto.',
        persona_ids: Array.isArray(ev.politicians) ? ev.politicians.map(function (x) { return typeof x === 'string' ? x : x.id; }).filter(Boolean) : [],
        institucion: '',
        municipio: '',
        topic_id: tInfo.primaryTopicId,
        topic_label: tInfo.primaryTopicLabel,
        fecha: isoDay(ev.date || ev.published_iso || ''),
        fecha_deteccion: '',
        href: '#/eventos',
        url: safeUrl(ev.url)
      });
    });

    var obr = ds.obrasSalta && Array.isArray(ds.obrasSalta.obras) ? ds.obrasSalta.obras : [];
    obr.slice(0, 150).forEach(function (o, idx) {
      if (!o || !o.n) return;
      addFeedItem({
        id: 'cc-obr-' + (o.id || idx),
        categoria: 'Obra pública / Municipio',
        fuente_tipo: 'territorio',
        estado_epistemico: 'preliminar',
        estado_label: 'Dato abierto CKAN (sin CUIT contratista)',
        titulo: o.n,
        subtitulo: [o.mun, 'Depto. ' + (o.dep || '—'), o.et, typeof o.av === 'number' ? o.av + '% avance' : ''].filter(Boolean).join(' · '),
        por_que_importa: 'Obra territorial reportada en Portal de Datos Públicos de Salta.',
        persona_ids: [],
        institucion: o.fin || 'Portal de Datos Públicos de Salta',
        municipio: o.mun || o.dep || '',
        topic_id: 'obras_y_transporte',
        topic_label: 'Obras públicas, infraestructura y transporte',
        fecha: (o.an && String(o.an) !== '0') ? (String(o.an) + '-01-01') : '',
        fecha_deteccion: isoDay((ds.obrasSalta && ds.obrasSalta.fetched_at) || ''),
        href: o.dk ? ('#/mapa/depto:' + encodeURIComponent(o.dk)) : '#/mapa',
        url: safeUrl(ds.obrasSalta && ds.obrasSalta.urls && ds.obrasSalta.urls.padron)
      });
    });

    // 6. Asuntos pendientes de verificación (trazabilidad con contradicciones o documentos bloqueados/parciales)
    (Array.isArray(tr.chains) ? tr.chains : []).filter(function (ch) {
      return ch && (ch.hasContradiction || ch.hasBlockedDoc || (ch.assertion && ch.assertion.estado_epistemico !== 'aceptada'));
    }).slice(0, 25).forEach(function (ch) {
      var doc = (ch.documents && ch.documents[0]) || {};
      var fu = (ch.fuentes && ch.fuentes[0]) || {};
      var as = ch.assertion || {};
      addFeedItem({
        id: 'cc-pend-' + (ch.afirmacion_id || doc.documento_id || 'tr'),
        categoria: 'Pendiente de verificación',
        fuente_tipo: 'verificacion',
        estado_epistemico: 'pendiente_verificacion',
        estado_label: ch.hasContradiction ? 'Contradicción documental registrada' : (ch.hasBlockedDoc ? 'Fuente bloqueada o inaccesible' : 'Trazabilidad pendiente de verificación'),
        titulo: as.contenido_afirmacion || as.texto_afirmacion || doc.titulo || ch.afirmacion_id,
        subtitulo: (fu.nombre_oficial || doc.fuente_id || 'Trazabilidad') + ' · estado: ' + (as.estado_epistemico || (ch.hasBlockedDoc ? 'bloqueada' : 'parcial')),
        por_que_importa: as.alcance || doc.motivo_bloqueo || 'Registro con contradicción o fuente bloqueada en trazabilidad documental; revisar evidencia primaria.',
        persona_ids: as.entidad_id ? [as.entidad_id] : (as.entidad_o_sujeto ? [as.entidad_o_sujeto] : []),
        institucion: fu.nombre_oficial || '',
        municipio: '',
        topic_id: 'contrataciones_y_gestion',
        topic_label: 'Contrataciones, licitaciones y control público',
        fecha: isoDay(as.vigente_desde || as.fecha_vigencia || doc.fecha_publicacion || doc.fecha_incorporacion || doc.fecha_primera_observacion || ''),
        fecha_deteccion: isoDay(doc.fecha_incorporacion || doc.fecha_primera_observacion || ''),
        href: doc.documento_id ? ('#/documento/' + encodeURIComponent(doc.documento_id)) : '#/fuentes',
        url: safeUrl(doc.url_original || fu.url_original)
      });
    });

    feed.sort(function (a, b) {
      var da = a.fecha || a.fecha_deteccion || '';
      var db = b.fecha || b.fecha_deteccion || '';
      return db.localeCompare(da);
    });

    var countsByStatus = { confirmado: 0, preliminar: 0, posible_relacion: 0, pendiente_verificacion: 0 };
    feed.forEach(function (it) {
      countsByStatus[it.estado_epistemico] = (countsByStatus[it.estado_epistemico] || 0) + 1;
    });

    var munisList = (groupMunicipalitiesByDepto(fi).list || []).map(function (m) { return m.municipio; }).sort();
    var instList = Array.from(new Set(personas.map(function (p) { return p.inst; }).filter(Boolean))).sort();

    return {
      items: limit > 0 ? feed.slice(0, limit) : feed,
      total: feed.length,
      countsByStatus: countsByStatus,
      facets: {
        temas: TOPIC_RULES.map(function (r) { return { id: r.id, label: r.label }; }),
        instituciones: instList,
        municipios: munisList,
        fuenteTipos: [
          { id: 'declaracion_prensa', label: 'Declaraciones y citas en prensa' },
          { id: 'oficial', label: 'Normas y publicaciones oficiales' },
          { id: 'contratacion', label: 'Contrataciones y licitaciones' },
          { id: 'legislativo', label: 'Sesiones legislativas' },
          { id: 'electoral', label: 'Elecciones y novedades' },
          { id: 'territorio', label: 'Municipios y obras públicas' },
          { id: 'evento', label: 'Acontecimientos conectados' },
          { id: 'verificacion', label: 'Pendientes de verificación' }
        ]
      }
    };
  }

  function buildElectoralIntelligence(datasets) {
    var ds = datasets || {};
    var elec = ds.elecciones && Array.isArray(ds.elecciones.elecciones) ? ds.elecciones.elecciones : [];
    var hitos = ds.elecciones && Array.isArray(ds.elecciones.hitos) ? ds.elecciones.hitos : [];
    var elNot = ds.eleccionesNoticias || {};
    var allNews = [].concat(Array.isArray(elNot.oficiales) ? elNot.oficiales : [], Array.isArray(elNot.noticias) ? elNot.noticias : []);
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var fi = ds.fuentesIndex || {};
    var munis = groupMunicipalitiesByDepto(fi);
    var obr = ds.obrasSalta && Array.isArray(ds.obrasSalta.obras) ? ds.obrasSalta.obras : [];
    var menciones = Array.isArray(ds.menciones) ? ds.menciones : [];

    // Identificar personas de la nómina vinculadas a candidaturas oficiales o a cobertura electoral actual
    var actorIndex = Object.create(null);
    elec.forEach(function (el) {
      (el.candidatos || []).forEach(function (c) {
        if (!c || !c.nombre) return;
        var k = foldTxt(c.nombre);
        actorIndex[k] = {
          nombre: c.nombre,
          politico_id: c.politico_id || null,
          eleccion: el.nombre,
          estado_candidatura: c.estado || 'Oficializada en elecciones.json',
          cargo_postulado: c.cargo || '',
          noticias_electorales: 0,
          declaraciones_citadas: 0
        };
      });
    });

    allNews.forEach(function (n) {
      if (!n || !n.titulo) return;
      var ft = foldTxt(n.titulo);
      personas.forEach(function (p) {
        if (foldTxt(p.nombre).length >= 6 && ft.includes(foldTxt(p.nombre))) {
          var k = foldTxt(p.nombre);
          if (!actorIndex[k]) {
            actorIndex[k] = {
              nombre: p.nombre,
              politico_id: p.id,
              eleccion: 'Cobertura electoral en prensa (no es candidatura oficializada)',
              estado_candidatura: 'Mencionado en cobertura electoral · sin lista oficializada en elecciones.json',
              cargo_postulado: p.cargo,
              noticias_electorales: 0,
              declaraciones_citadas: 0
            };
          }
          actorIndex[k].noticias_electorales++;
        }
      });
    });

    // Además sumar personas que en mentions tienen el tópico elecciones_y_alianzas
    menciones.forEach(function (m) {
      if (!m || !m.title) return;
      var t = detectStatementTopics((m.quote || '') + ' ' + m.title);
      if (t.primaryTopicId !== 'elecciones_y_alianzas') return;
      var pid = m._pid || m.politician_id;
      var per = personas.find(function (x) { return (x.ids || [x.id]).includes(pid); });
      if (!per) return;
      var k = foldTxt(per.nombre);
      if (!actorIndex[k]) {
        actorIndex[k] = {
          nombre: per.nombre,
          politico_id: per.id,
          eleccion: 'Menciones sobre agenda electoral 2025/2027',
          estado_candidatura: 'Sin candidatura oficializada en elecciones.json',
          cargo_postulado: per.cargo,
          noticias_electorales: 0,
          declaraciones_citadas: 0
        };
      }
      if (m.quote) actorIndex[k].declaraciones_citadas++;
    });

    var actors = Object.values(actorIndex).sort(function (a, b) {
      return (b.noticias_electorales + b.declaraciones_citadas) - (a.noticias_electorales + a.declaraciones_citadas);
    }).slice(0, 20);

    // Comparación agregada territorial (municipios + obras) sin perfilado individual de votantes
    var byDepto = Object.create(null);
    (munis.list || []).forEach(function (m) {
      var dk = m.depto_key || 'sin-depto';
      if (!byDepto[dk]) {
        byDepto[dk] = {
          depto_key: dk,
          departamento: m.departamento,
          municipios: 0,
          ejecutivo_propio: 0,
          obras_publicas: 0,
          autoridades_en_nomina: 0
        };
      }
      byDepto[dk].municipios++;
      if (m.hasEjecutivoPropio) byDepto[dk].ejecutivo_propio++;
    });
    obr.forEach(function (o) {
      var dk = o.dk || normDeptoKey(o.dep);
      if (byDepto[dk]) byDepto[dk].obras_publicas++;
    });
    personas.forEach(function (p) {
      (p.cargos || []).forEach(function (c) {
        if (c.lugar) {
          var dk = normDeptoKey(c.lugar);
          if (byDepto[dk]) byDepto[dk].autoridades_en_nomina++;
        }
      });
    });

    var totalOficializados = elec.reduce(function (s, e) { return s + ((e.candidatos && e.candidatos.length) || 0); }, 0);
    return {
      elecciones_configuradas: elec.length,
      hitos_activos: hitos.length,
      candidatos_oficializados: totalOficializados,
      resultados_oficiales_disponibles: false,
      noticias_electorales_total: allNews.length,
      actores_vinculados: actors,
      territorios: Object.values(byDepto).sort(function (a, b) { return b.obras_publicas - a.obras_publicas; }),
      garantia_etica: 'Solo métricas territoriales agregadas y fuentes institucionales/electorales públicas. NEWAR no realiza perfilado de votantes, inferencias psicológicas ni persuasión electoral.'
    };
  }

  function runInvestigativeQuery(rawQuery, datasets, traceIndex) {
    var q = String(rawQuery || '').trim();
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var fallback = {
      query: q,
      has_sufficient_evidence: false,
      resumen_directo: 'Ingresá una persona, tema, organismo, municipio o proceso electoral para generar un briefing con fuentes citadas.',
      hechos_documentados: [],
      declaraciones_y_comparacion: [],
      cruces_institucionales: [],
      interpretaciones_y_posibilidades: [],
      faltantes_y_limites: ['No se formuló una consulta con términos verificables.'],
      fuentes_citadas: []
    };
    if (!q) return fallback;

    var u = unifiedSearch(q, ds, { limit: 15, includeHistoric: true, traceIndex: tr });
    var qFoldInit = foldTxt(q);
    var stopQ = new Set(['que', 'dijo', 'declaro', 'hablo', 'opina', 'sobre', 'acerca', 'cual', 'cuales', 'quien', 'quienes', 'como', 'cuando', 'donde', 'hay', 'son', 'tiene', 'fueron', 'para', 'por', 'con', 'sin', 'del', 'los', 'las', 'una', 'uno', 'en', 'de', 'el', 'la', 'al', 'y', 'o', 'resultados', 'candidatos', 'candidato']);
    var qClean = qFoldInit.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(function (w) { return w && !stopQ.has(w); }).join(' ');

    if (u.total === 0 && qClean && qClean !== qFoldInit) {
      u = unifiedSearch(qClean, ds, { limit: 15, includeHistoric: true, traceIndex: tr });
    }
    if (u.total === 0 && (qFoldInit.includes('eleccion') || qFoldInit.includes('2027') || qFoldInit.includes('candidat'))) {
      u = unifiedSearch(qFoldInit.includes('2027') ? '2027' : 'elecciones', ds, { limit: 15, includeHistoric: true, traceIndex: tr });
    }

    // Detectar persona explícitamente nombrada dentro de una pregunta larga (ej: "¿Qué dijo Gustavo Sáenz sobre minería?")
    var explicitPersona = null;
    if (Array.isArray(ds.personas)) {
      explicitPersona = ds.personas.find(function (p) {
        var nm = p && p.nombre ? foldTxt(p.nombre) : '';
        return nm.length >= 6 && qFoldInit.includes(nm);
      }) || ds.personas.find(function (p) {
        var als = p && Array.isArray(p.aliases) ? p.aliases : [];
        return als.some(function (a) { var fa = foldTxt(a); return fa.length >= 6 && qFoldInit.includes(fa); });
      }) || null;
    }
    if (u.total === 0 && explicitPersona) {
      u = unifiedSearch(explicitPersona.nombre, ds, { limit: 15, includeHistoric: true, traceIndex: tr });
    }

    var citMap = Object.create(null);
    var citations = [];

    function cite(label, source, date, href, url, kind) {
      var key = (label || '') + '|' + (url || href || '');
      if (citMap[key]) return citMap[key];
      var cid = 'F' + (citations.length + 1);
      var obj = { id: cid, label: label, source: source || 'NEWAR', date: date || '', href: href || '', url: url || '', kind: kind || 'registro' };
      citMap[key] = cid;
      citations.push(obj);
      return cid;
    }

    var hechos = [];
    var declaraciones = [];
    var cruces = [];
    var interpretaciones = [];
    var faltantes = [];

    // Personas encontradas (priorizar coincidencia exacta o principal)
    var topPersonaHit = u.personas && u.personas[0];
    var topPersonaObj = explicitPersona || (topPersonaHit && topPersonaHit.raw ? topPersonaHit.raw : null);

    if (topPersonaObj) {
      var cidP = cite(topPersonaObj.nombre + ' — ' + topPersonaObj.cargo, 'Nómina politicians.json', '', '#/persona/' + encodeURIComponent(topPersonaObj.id), '', 'persona');
      hechos.push({
        texto: topPersonaObj.nombre + ' figura en la nómina con el cargo principal "' + topPersonaObj.cargo + '" (' + topPersonaObj.inst + '), estado calculado: ' + (topPersonaObj.v === 1 ? 'vigente' : (topPersonaObj.v === 0 ? 'no vigente' : 'sin dato')) + '.',
        cita: cidP,
        href: '#/persona/' + encodeURIComponent(topPersonaObj.id)
      });
      if (topPersonaObj.homonimoDe || (topPersonaObj.homonimos && topPersonaObj.homonimos.length)) {
        faltantes.push('Se registran homónimos sin unificar para este nombre; revisar identidades por separado antes de atribuir hechos.');
      }

      var tlStmt = buildPersonStatementsTimeline(topPersonaObj, ds, tr);
      var personNameTokens = new Set(foldTxt(topPersonaObj.nombre).split(/\s+/));
      var extraTopicTokens = qClean.split(/\s+/).filter(function (t) { return t && t.length >= 3 && !personNameTokens.has(t); });
      var orderedStmts = tlStmt.deduplicated.slice();
      if (extraTopicTokens.length) {
        var matchingTopicStmts = orderedStmts.filter(function (st) {
          var hay = foldTxt([st.quote_exact, st.report_or_summary, st.topic_label].filter(Boolean).join(' '));
          return extraTopicTokens.some(function (tok) { return hay.includes(tok); });
        });
        if (matchingTopicStmts.length) orderedStmts = matchingTopicStmts;
      }
      var cmpRes = comparePersonStatements(orderedStmts);
      orderedStmts.slice(0, 6).forEach(function (st) {
        var cId = cite(
          st.quote_exact ? ('«' + st.quote_exact + '»') : st.report_or_summary,
          st.medio_o_institucion,
          st.fecha_publicacion || st.fecha_observacion || '',
          st.href_interno,
          st.url_original,
          st.record_kind
        );
        declaraciones.push({
          tipo: st.is_verbatim_quote ? 'cita_literal_atribuida' : (st.transcription_warning ? 'cita_atribucion_por_verificar' : (st.record_kind === 'documento_oficial' ? 'documento_oficial' : 'reporte_periodistico')),
          texto: st.quote_exact
            ? ('«' + st.quote_exact + '» — en ' + st.medio_o_institucion + ' (' + (st.fecha_publicacion || 'sin fecha') + '). Rol en fecha: ' + st.role_at_date + '.')
            : (st.report_or_summary + ' — ' + st.medio_o_institucion + ' (' + (st.fecha_publicacion || 'sin fecha') + ').'),
          nota_rigor: st.attribution_reason,
          cita: cId,
          href: st.href_interno,
          url: st.url_original
        });
      });

      cmpRes.comparisons.slice(0, 3).forEach(function (cp) {
        var cA = cite(cp.anterior.report_or_summary, cp.anterior.medio_o_institucion, cp.anterior.fecha_orden, cp.anterior.href_interno, cp.anterior.url_original, 'comparacion');
        var cB = cite(cp.posterior.report_or_summary, cp.posterior.medio_o_institucion, cp.posterior.fecha_orden, cp.posterior.href_interno, cp.posterior.url_original, 'comparacion');
        declaraciones.push({
          tipo: 'comparacion_temporal',
          texto: cp.classification_label + ' en "' + cp.topic_label + '" (' + cp.anterior.fecha_orden + ' vs. ' + cp.posterior.fecha_orden + '): ' + cp.contexto_disponible,
          nota_rigor: cp.nota_prudencia,
          cita: cA + ', ' + cB,
          href: '#/persona/' + encodeURIComponent(topPersonaObj.id)
        });
      });

      if (tlStmt.deduplicated.length) {
        var cl = buildStatementCrossLinks(tlStmt.deduplicated[0], topPersonaObj, ds, tr);
        cl.links.slice(0, 5).forEach(function (lk) {
          var cL = cite(lk.title, lk.kind, lk.date, lk.href, lk.url, lk.kind);
          cruces.push({
            texto: lk.title + ' (' + lk.date + ') — ' + lk.motivo_vinculo,
            cita: cL,
            href: lk.href,
            url: lk.url
          });
        });
      }
      if (!tlStmt.deduplicated.length) {
        faltantes.push('No se encontraron declaraciones, menciones ni documentos oficiales asociados a ' + topPersonaObj.nombre + ' en las colecciones cargadas.');
      }
    }

    // Documentos, licitaciones y CKAN
    u.documentos.slice(0, 4).forEach(function (d) {
      var cid = cite(d.title, d.fuente_id || 'Documento NEWAR', isoDay(d.fecha_publicacion || d.fecha_observacion || ''), d.href, d.url, 'documento');
      hechos.push({
        texto: 'Documento "' + d.title + '" (' + d.subtitle + ') · ' + d.matchReason + '.',
        cita: cid,
        href: d.href,
        url: d.url
      });
    });

    u.licitaciones.slice(0, 4).forEach(function (l) {
      var cid = cite(l.title, l.fuente_id || 'Boletín Oficial', isoDay(l.fecha_publicacion || ''), l.href, l.url, 'licitacion');
      hechos.push({
        texto: 'Licitación/contratación en Boletín Oficial: ' + l.title + ' (' + l.subtitle + ').',
        cita: cid,
        href: l.href,
        url: l.url
      });
    });

    u.ckanContrataciones.slice(0, 3).forEach(function (ck) {
      var cid = cite(ck.title, 'SAL-DA-PORTAL (CKAN Salta)', '', ck.href, ck.url, 'ckan');
      hechos.push({
        texto: 'Portal CKAN Salta: ' + ck.title + ' (' + ck.subtitle + ').',
        cita: cid,
        href: ck.href,
        url: ck.url
      });
    });

    // Municipios y obras
    u.municipios.slice(0, 3).forEach(function (mu) {
      var cid = cite(mu.title + ' (' + mu.subtitle + ')', 'Índices municipales NEWAR', '', mu.href, '', 'municipio');
      hechos.push({
        texto: 'Municipio ' + mu.title + ' (' + mu.subtitle + '): cobertura digital "' + (mu.estado_digital || '').replace(/_/g, ' ') + '".',
        cita: cid,
        href: mu.href
      });
    });

    u.obras.slice(0, 3).forEach(function (ob) {
      var cid = cite(ob.title, 'Obras CKAN Salta', '', ob.href, ob.url, 'obra');
      cruces.push({
        texto: 'Obra pública georreferenciada: ' + ob.title + ' (' + ob.subtitle + ').',
        cita: cid,
        href: ob.href,
        url: ob.url
      });
    });

    // Elecciones (honestidad 2027)
    u.elecciones.slice(0, 4).forEach(function (el) {
      var cid = cite(el.title, 'Elecciones NEWAR', '', el.href, el.url, el.kind);
      hechos.push({
        texto: el.title + ' — ' + el.subtitle + '.',
        cita: cid,
        href: el.href,
        url: el.url
      });
    });

    // BCRA / Macro
    u.bcra.slice(0, 3).forEach(function (b) {
      var cid = cite(b.title, 'BCRA Oficial', '', b.href, b.url, 'bcra');
      hechos.push({
        texto: 'Serie oficial BCRA: ' + b.title + ' (' + b.subtitle + ').',
        cita: cid,
        href: b.href,
        url: b.url
      });
    });

    // Eventos y noticias adicionales si no hay persona específica
    u.eventos.slice(0, 3).forEach(function (ev) {
      var cid = cite(ev.title, 'Eventos NEWAR', '', ev.href, ev.url, 'evento');
      cruces.push({
        texto: 'Evento conectado: ' + ev.title + ' (' + ev.subtitle + ').',
        cita: cid,
        href: ev.href,
        url: ev.url
      });
    });

    if (!topPersonaObj) {
      u.noticias.slice(0, 4).forEach(function (n) {
        var cid = cite(n.title, n.subtitle || 'Prensa', isoDay(n.fecha_publicacion || ''), n.href, n.url, 'prensa');
        declaraciones.push({
          tipo: 'reporte_periodistico',
          texto: 'Nota periodística: ' + n.title + ' (' + n.subtitle + ').',
          nota_rigor: 'Reporte de prensa; no equivale a declaración literal ni a acto oficial.',
          cita: cid,
          href: n.href,
          url: n.url
        });
      });
    }

    // Cruces integrados Macro-Prompt 01 (legislativo, institucional, económico y radar de cambios)
    var wantLeg = /\b(expediente|expte|orden del dia|comision|legislat|proyecto|senado|diputados|concejo|ley|resolucion|declaracion)\b/.test(qFoldInit);
    var wantInst = /\b(gabinete|ministro|ministra|ministerio|organismo|estructura|institucion|ejecutivo|judicial|corte|autoridades|concejales|nomina)\b/.test(qFoldInit);
    var wantRadar = /\b(cambio|cambios|reemplazo|baja|renuncia|salida|asumio|novedad|radar|actualizacion|recolector|status)\b/.test(qFoldInit);
    var wantEcon = /\b(contratacion|contrataciones|licitacion|licitaciones|adjudicacion|adjudicaciones|obra|obras|proveedor|adjudicatario|ckan|presupuesto|monto|gasto|consultora)\b/.test(qFoldInit);

    if (wantLeg && Array.isArray(ds.sesiones) && ds.sesiones.length) {
      var legInt = buildLegislativeIntelligence(ds);
      var qToksL = qClean.split(/\s+/).filter(function (w) { return w.length >= 3; });
      var legHits = legInt.iniciativas.filter(function (ini) {
        var h = foldTxt([ini.expediente, ini.comision, ini.texto, ini.camara_nombre, ini.tipo_proyecto, (ini.autores || []).join(' ')].filter(Boolean).join(' '));
        return qToksL.some(function (t) { return h.includes(t); });
      }).slice(0, 6);
      legHits.forEach(function (ini) {
        var cL = cite((ini.expediente ? 'Expte. ' + ini.expediente + ' — ' : '') + ini.tipo_proyecto, ini.camara_nombre, ini.fecha, ini.href, ini.url, 'legislativo');
        hechos.push({
          texto: 'Iniciativa legislativa (' + ini.tipo_proyecto + (ini.expediente ? ', Expte. ' + ini.expediente : '') + ') en ' + ini.camara_nombre + (ini.comision ? ' · ' + ini.comision : '') + ': ' + String(ini.texto || '').slice(0, 170),
          cita: cL,
          href: ini.href,
          url: ini.url
        });
      });
    }

    if (wantInst || wantRadar) {
      var radarInt = buildChangeRadar(ds);
      var rToks = qClean.split(/\s+/).filter(function (w) { return w.length >= 3 && !['cambio', 'cambios', 'radar', 'institucion', 'gabinete', 'actualizacion'].includes(w); });
      var radarHits = radarInt.eventos.filter(function (ev) {
        if (!rToks.length) return true;
        var h = foldTxt([ev.titulo, ev.detalle, ev.entidad, ev.categoria].filter(Boolean).join(' '));
        return rToks.some(function (t) { return h.includes(t); });
      }).slice(0, 6);
      radarHits.forEach(function (ev) {
        var cR = cite(ev.titulo, ev.fuente, ev.fecha, ev.href, ev.url, 'radar');
        cruces.push({
          texto: '[' + ev.categoria + '] ' + ev.titulo + ' — ' + ev.detalle + (ev.fecha ? ' (' + ev.fecha + ')' : '') + '.',
          cita: cR,
          href: ev.href,
          url: ev.url
        });
      });
    }

    if (wantEcon) {
      var econInt = buildEconomicIntelligence(ds);
      var econStop = new Set(['contratacion', 'contrataciones', 'licitacion', 'licitaciones', 'adjudicacion', 'adjudicaciones', 'obra', 'obras', 'monto', 'ckan', 'boletin', 'organismo', 'organismos']);
      var eToks = qClean.split(/\s+/).filter(function (w) { return w.length >= 3 && !econStop.has(w); });
      econInt.top_organismos.filter(function (o) {
        var fn = foldTxt(o.nombre);
        return !eToks.length || eToks.some(function (t) { return fn.includes(t); });
      }).slice(0, 3).forEach(function (o) {
        var cE = cite(o.nombre + ' (CKAN Contrataciones)', 'SAL-DA-PORTAL', '', '#/licitaciones', econInt.urls.ckan_procedimientos, 'economico');
        cruces.push({
          texto: 'Organismo contratante en CKAN Salta: ' + o.nombre + ' (' + o.total + ' procedimientos; ' + o.unico_oferente + ' con 1 oferente; ' + o.adjudicacion_simple + ' adjudicaciones simples).',
          cita: cE,
          href: '#/licitaciones',
          url: econInt.urls.ckan_procedimientos
        });
      });
    }

    // Interpretaciones prudentes + faltantes honestos
    if (qFoldInit.includes('2027') || qFoldInit.includes('candidat') || qFoldInit.includes('eleccion') || qFoldInit.includes('resultado')) {
      var elInfo = buildElectoralIntelligence(ds);
      if (elInfo.candidatos_oficializados === 0) {
        faltantes.push('No existen candidatos oficializados en data/elecciones.json (0 listas oficializadas) ni resultados escrutados en data/elecciones_resultados.json.');
      }
      interpretaciones.push('Las notas periodísticas sobre eventuales postulaciones o apoyos políticos no equivalen a candidaturas oficializadas ante la Justicia Electoral.');
    }
    if (u.ckanContrataciones.length || u.obras.length || wantEcon) {
      faltantes.push('Los conjuntos abiertos CKAN de Salta cargados no incluyen CUIT del contratista en el CSV público de origen; para validar proveedor y adjudicación hay que contrastar con Boletín Oficial o expediente.');
    }
    if (u.bcra.length) {
      interpretaciones.push('Las variables oficiales del BCRA deben leerse respetando su periodicidad declarada (diaria hábil vs. mensual/REM, nunca como cotización instantánea en tiempo real).');
    }

    var hasEvidence = hechos.length > 0 || declaraciones.length > 0 || cruces.length > 0;
    if (!hasEvidence) {
      faltantes.push('No se encontraron registros verificables en las colecciones locales cargadas para "' + q + '". NEWAR no completa respuestas consultando redes sociales privadas ni inventa fuentes externas.');
    } else {
      interpretaciones.push('Hipótesis y cruces deben verificarse abriendo los enlaces originales listados en Fuentes citadas; la coexistencia en una búsqueda o fecha no prueba relación causal.');
      faltantes.push('Cobertura acotada al repositorio de datos actualmente indexado (prensa RSS pública, boletines oficiales, CKAN, BCRA, INDEC y nómina institucional). Sin acceso en vivo a redes privadas ni documentos protegidos por login/paywall.');
    }

    var resumenDirecto = hasEvidence
      ? ('Se localizaron ' + hechos.length + ' hechos o documentos indexados, ' + declaraciones.length + ' declaraciones/reportes y ' + cruces.length + ' cruces institucionales vinculados a "' + q + '" en las colecciones reales de NEWAR.')
      : ('Sin evidencia suficiente en los datos cargados para "' + q + '". No se registraron coincidencias verificables en nómina, prensa, documentos ni indicadores.');

    return {
      query: q,
      has_sufficient_evidence: hasEvidence,
      resumen_directo: resumenDirecto,
      hechos_documentados: hechos,
      declaraciones_y_comparacion: declaraciones,
      cruces_institucionales: cruces,
      interpretaciones_y_posibilidades: interpretaciones,
      faltantes_y_limites: Array.from(new Set(faltantes)),
      fuentes_citadas: citations
    };
  }

  /* ==========================================================================
     MACRO-PROMPT 01 · Motores avanzados de inteligencia política e institucional
     ========================================================================== */

  function findRelatedDocuments(docEntry, docCatalog, traceIndex) {
    if (!docEntry || !docCatalog || !Array.isArray(docCatalog.items)) return [];
    var exps = Array.isArray(docEntry.expedientes_detectados) ? docEntry.expedientes_detectados : [];
    var norms = (Array.isArray(docEntry.normas_detectadas) ? docEntry.normas_detectadas : []).map(foldTxt);
    var pers = (Array.isArray(docEntry.personas_refs) ? docEntry.personas_refs : []).map(foldTxt);
    var orgFold = foldTxt(docEntry.organismo || '');
    var docDay = isoDay(docEntry.fecha_publicacion || docEntry.fecha_observacion || '');
    var tr = traceIndex || null;
    var related = [];

    docCatalog.items.forEach(function (other) {
      if (!other || other.doc_id === docEntry.doc_id) return;
      var reasons = [];
      var score = 0;

      var oExps = Array.isArray(other.expedientes_detectados) ? other.expedientes_detectados : [];
      var sharedExp = exps.filter(function (e) { return oExps.includes(e); });
      if (sharedExp.length) {
        score += 10 * sharedExp.length;
        reasons.push('Expediente compartido: ' + sharedExp.slice(0, 2).join(', '));
      }

      var oNorms = (Array.isArray(other.normas_detectadas) ? other.normas_detectadas : []).map(foldTxt);
      var sharedNorm = norms.filter(function (n) { return oNorms.includes(n); });
      if (sharedNorm.length) {
        score += 7 * sharedNorm.length;
        reasons.push('Norma citada compartida: ' + sharedNorm.slice(0, 2).join(', '));
      }

      var oPers = (Array.isArray(other.personas_refs) ? other.personas_refs : []).map(foldTxt);
      var sharedPer = pers.filter(function (p) { return p.length >= 4 && oPers.includes(p); });
      if (sharedPer.length) {
        score += 5 * sharedPer.length;
        reasons.push('Actor citado en común (' + sharedPer.length + ')');
      }

      if (orgFold && orgFold.length >= 5 && foldTxt(other.organismo || '') === orgFold) {
        var oDay = isoDay(other.fecha_publicacion || other.fecha_observacion || '');
        if (docDay && oDay && Math.abs(Date.parse(docDay + 'T00:00:00Z') - Date.parse(oDay + 'T00:00:00Z')) <= 45 * 86400000) {
          score += 3;
          reasons.push('Mismo organismo (' + docEntry.organismo + ') en ventana ±45 días');
        }
      }

      if (tr && docEntry.trace_doc_id && other.trace_doc_id && tr.byDocId) {
        var cA = tr.byDocId[docEntry.trace_doc_id] ? tr.byDocId[docEntry.trace_doc_id].assertionIds || [] : [];
        var cB = tr.byDocId[other.trace_doc_id] ? tr.byDocId[other.trace_doc_id].assertionIds || [] : [];
        if (cA.some(function (id) { return cB.includes(id); })) {
          score += 9;
          reasons.push('Respaldan la misma afirmación en trazabilidad documental');
        }
      }

      if (score >= 5) {
        related.push({
          doc_id: other.doc_id,
          titulo: other.titulo,
          organismo: other.organismo,
          origen_coleccion: other.origen_coleccion,
          fecha_publicacion: other.fecha_publicacion || other.fecha_observacion || '',
          score: score,
          motivos: reasons,
          nivel_respaldo: sharedExp.length || sharedNorm.length ? 'referencia_normativa_o_expediente' : 'coincidencia_actor_o_contexto',
          href: '#/documento/' + encodeURIComponent(other.doc_id),
          url: other.url_original
        });
      }
    });

    related.sort(function (a, b) { return b.score - a.score; });
    return related.slice(0, 15);
  }

  function extractLegislativeItems(session) {
    if (!session) return [];
    var camaraNombre = session.camara_nombre || session.organismo || session.cuerpo || session.camara || 'Legislatura';
    var camaraId = session.camara || foldTxt(camaraNombre);
    var fecha = isoDay(session.fecha_mencionada || session.fecha_sesion || session.fecha || session.first_seen || '');
    var sessionDocId = session.id ? ('odd:' + session.id) : '';
    var rawUrl = safeUrl(session.url);
    var results = [];
    var seenTexts = Object.create(null);

    function classifyProjectType(t) {
      var ft = foldTxt(t);
      if (/proyecto\s+de\s+ley|\bde\s+ley\b/.test(ft)) return 'Proyecto de Ley';
      if (/proyecto\s+de\s+resolucion|\bresolucion\b/.test(ft)) return 'Proyecto de Resolución';
      if (/proyecto\s+de\s+declaracion|\bdeclaracion\b/.test(ft)) return 'Proyecto de Declaración';
      if (/\bordenanza\b/.test(ft)) return 'Ordenanza';
      if (/\bdictamen\b/.test(ft)) return 'Dictamen';
      return 'Asunto parlamentario';
    }

    function extractComision(chunk, fullText) {
      var m = String(chunk || '').match(/\bDe\s+(Educaci[oó]n[^.0-9]{3,65}|Econom[ií]a[^.0-9]{3,65}|Legislaci[oó]n[^.0-9]{3,65}|Obras[^.0-9]{3,65}|Salud[^.0-9]{3,65}|Minería[^.0-9]{3,65}|Justicia[^.0-9]{3,65}|Derechos[^.0-9]{3,65}|Especial\s+de\s+Homenaje|Peticiones[^.0-9]{3,65}|Hacienda[^.0-9]{3,65}|Seguridad[^.0-9]{3,65})/i);
      if (m) return m[0].trim();
      var mc = String(fullText || '').match(/Comisi[oó]n\s+de\s+[A-ZÁÉÍÓÚÑ][A-Za-záéíóúñÁÉÍÓÚÑ,\s]{4,60}/);
      return mc ? mc[0].trim() : '';
    }

    function pushItem(rawText, tipoHint, temasArr) {
      var clean = String(rawText || '').replace(/\s+/g, ' ').trim();
      if (clean.length < 15) return;
      var dk = foldTxt(clean).slice(0, 90);
      if (seenTexts[dk]) return;
      seenTexts[dk] = 1;
      var codes = extractMetadataCodes(clean);
      var com = extractComision(clean, clean);
      var tipo = tipoHint || classifyProjectType(clean);
      var matchedAutores = [];
      (Array.isArray(session.personas) ? session.personas : []).forEach(function (pname) {
        var fpn = foldTxt(pname);
        var tokens = fpn.split(/\s+/).filter(function (x) { return x.length >= 4; });
        var fc = foldTxt(clean);
        if (fc.includes(fpn) || (tokens.length >= 2 && tokens.filter(function (t) { return fc.includes(t); }).length >= 2)) {
          matchedAutores.push(pname);
        }
      });
      var tDet = detectStatementTopics(clean);
      results.push({
        id: (session.id || 'odd') + '-it-' + results.length,
        session_id: session.id || '',
        session_doc_id: sessionDocId,
        session_titulo: session.titulo || 'Orden del día',
        camara: camaraId,
        camara_nombre: camaraNombre,
        ambito: session.ambito || 'Salta',
        fecha: fecha,
        first_seen: isoDay(session.first_seen || ''),
        tipo_proyecto: tipo,
        expediente: codes.expedientes[0] || '',
        expedientes: codes.expedientes,
        normas: codes.normas,
        comision: com,
        autores: matchedAutores,
        temas: Array.isArray(temasArr) && temasArr.length ? temasArr : [tDet.primaryTopicLabel],
        texto: clean,
        href: sessionDocId ? ('#/documento/' + encodeURIComponent(sessionDocId)) : '#/sesiones',
        url: rawUrl
      });
    }

    // Parsear primero extracto numerado ("1.- Proyecto ... Expte...") cuando exista para preservar comisiones
    var ext = String(session.extracto || session.extracto_texto || '');
    if (ext) {
      var currentComision = '';
      var parts = ext.split(/(?=\b\d{1,2}\.\s*[-–—]?\s*(?:Proyecto|Dictamen|Expte|Expediente|Nota|Mensaje))/);
      parts.forEach(function (part) {
        var comMatch = part.match(/\b(De\s+[A-ZÁÉÍÓÚÑ][^.\n]{6,75}|Especial\s+de\s+Homenaje)\b/);
        if (/^\s*\d{1,2}\./.test(part)) {
          var preLen = results.length;
          pushItem(part, null, session.temas || []);
          if (results.length > preLen && currentComision && !results[results.length - 1].comision) {
            results[results.length - 1].comision = currentComision;
          }
        }
        if (comMatch && part.length < 180) currentComision = comMatch[1].trim();
      });
    }
    (Array.isArray(session.destacados) ? session.destacados : []).forEach(function (d) {
      if (d && d.t) pushItem(d.t, d.tipo ? (d.tipo.indexOf('Proyecto') === 0 ? d.tipo : 'Proyecto de ' + d.tipo) : null, d.temas || []);
    });
    (Array.isArray(session.agenda) ? session.agenda : []).forEach(function (a) {
      if (a) pushItem(a, null, session.temas || []);
    });
    return results;
  }

  function buildLegislativeIntelligence(datasets) {
    var ds = datasets || {};
    var sesiones = Array.isArray(ds.sesiones) ? ds.sesiones : [];
    var iniciativas = [];
    var porCamara = Object.create(null);
    var porTipo = Object.create(null);
    var porComision = Object.create(null);
    var porTema = Object.create(null);
    var expIndex = Object.create(null);

    sesiones.forEach(function (s) {
      if (!s) return;
      var cam = s.camara_nombre || s.camara || 'Sin cámara';
      if (!porCamara[cam]) porCamara[cam] = { camara: cam, sesiones: 0, iniciativas: 0, ultima_fecha: '' };
      porCamara[cam].sesiones++;
      var f = isoDay(s.fecha_mencionada || s.first_seen || '');
      if (f && (!porCamara[cam].ultima_fecha || f > porCamara[cam].ultima_fecha)) porCamara[cam].ultima_fecha = f;

      var parsed = extractLegislativeItems(s);
      porCamara[cam].iniciativas += parsed.length;
      parsed.forEach(function (it) {
        iniciativas.push(it);
        porTipo[it.tipo_proyecto] = (porTipo[it.tipo_proyecto] || 0) + 1;
        if (it.comision) porComision[it.comision] = (porComision[it.comision] || 0) + 1;
        (it.temas || []).forEach(function (tm) {
          porTema[tm] = (porTema[tm] || 0) + 1;
        });
        (it.expedientes || []).forEach(function (ex) {
          if (!expIndex[ex]) expIndex[ex] = [];
          expIndex[ex].push({
            session_id: it.session_id,
            session_titulo: it.session_titulo,
            camara_nombre: it.camara_nombre,
            fecha: it.fecha,
            tipo_proyecto: it.tipo_proyecto,
            href: it.href
          });
        });
      });
    });

    var fechas = sesiones.map(function (s) { return isoDay(s.first_seen || s.fecha_mencionada || ''); }).filter(Boolean).sort();
    var midpoint = fechas.length ? fechas[Math.floor(fechas.length / 2)] : '';
    var recientesCount = midpoint ? iniciativas.filter(function (x) { return (x.first_seen || x.fecha) >= midpoint; }).length : iniciativas.length;
    var anterioresCount = iniciativas.length - recientesCount;

    var recurrentes = Object.entries(expIndex)
      .filter(function (e) { return e[1].length >= 2; })
      .map(function (e) { return { expediente: e[0], apariciones: e[1].length, sesiones: e[1] }; })
      .sort(function (a, b) { return b.apariciones - a.apariciones; });

    return {
      total_sesiones: sesiones.length,
      total_iniciativas: iniciativas.length,
      total_expedientes_unicos: Object.keys(expIndex).length,
      expedientes_recurrentes: recurrentes,
      iniciativas: iniciativas,
      por_camara: Object.values(porCamara).sort(function (a, b) { return b.iniciativas - a.iniciativas; }),
      por_tipo: Object.entries(porTipo).map(function (e) { return { tipo: e[0], cantidad: e[1] }; }).sort(function (a, b) { return b.cantidad - a.cantidad; }),
      top_comisiones: Object.entries(porComision).map(function (e) { return { comision: e[0], cantidad: e[1] }; }).sort(function (a, b) { return b.cantidad - a.cantidad; }).slice(0, 15),
      temas_recurrentes: Object.entries(porTema).map(function (e) { return { tema: e[0], cantidad: e[1] }; }).sort(function (a, b) { return b.cantidad - a.cantidad; }).slice(0, 15),
      comparacion_periodos: {
        fecha_corte: midpoint,
        iniciativas_recientes: recientesCount,
        iniciativas_anteriores: anterioresCount
      },
      estado_fuentes_legislativas: (ds.ordenDelDiaStatus && ds.ordenDelDiaStatus.paginas) ? Object.values(ds.ordenDelDiaStatus.paginas) : []
    };
  }

  function buildInstitutionalIntelligence(datasets, traceIndex) {
    var ds = datasets || {};
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var poderes = ds.poderes || {};
    var aut = (ds.autoridades && Array.isArray(ds.autoridades.autoridades)) ? ds.autoridades.autoridades : [];
    var jud = ds.judicial || {};
    var fi = ds.fuentesIndex || {};
    var munis = groupMunicipalitiesByDepto(fi);
    var conc2026 = (ds.concejales2026 && Array.isArray(ds.concejales2026.concejales)) ? ds.concejales2026.concejales : [];

    var organismosMap = Object.create(null);
    function ensureOrg(name, ambito, nivel, competencias, sourceUrl) {
      var k = foldTxt(name);
      if (!organismosMap[k]) {
        organismosMap[k] = {
          id: 'org-inst-' + k.replace(/[^a-z0-9]+/g, '-').slice(0, 40),
          nombre: name,
          ambito: ambito || 'Provincial',
          nivel: nivel || 'Institucional',
          competencias: competencias || '',
          vigentes: [],
          historicos: [],
          autoridades_mesa: [],
          pendientes: [],
          source_url: safeUrl(sourceUrl)
        };
      }
      return organismosMap[k];
    }

    personas.forEach(function (p) {
      if (!p || !Array.isArray(p.cargos)) return;
      p.cargos.forEach(function (c) {
        var orgName = c.inst || 'Sin institución especificada';
        var org = ensureOrg(orgName, c.jur || '', c.niv || '', '', c.p && c.p.source_url);
        var holder = {
          id: p.id,
          nombre: p.nombre,
          cargo: c.titulo || p.cargo,
          bloque: c.bloque || '',
          lugar: c.lugar || '',
          desde: c.desde || null,
          hasta: c.hasta || null,
          vigente: c.v === 1,
          estado_texto: c.txt || '',
          verificado_en: (c.p && c.p.verificado_en) || null,
          ex_desde: (c.p && c.p.ex_desde) || null,
          source_url: safeUrl(c.p && c.p.source_url),
          href: '#/persona/' + encodeURIComponent(p.id)
        };
        if (c.v === 1) org.vigentes.push(holder);
        else if (c.v === 0) org.historicos.push(holder);
        else org.pendientes.push(holder);
      });
    });

    // Integrar Ejecutivo Nacional curado (poderes.json)
    if (poderes.ejecutivo_nacional && Array.isArray(poderes.ejecutivo_nacional.autoridades)) {
      var ejNac = ensureOrg('Poder Ejecutivo Nacional', 'República Argentina', 'nacional', poderes.ejecutivo_nacional.aviso || '', 'https://www.argentina.gob.ar/');
      poderes.ejecutivo_nacional.autoridades.forEach(function (a) {
        var rec = {
          id: a.id || a.nombre,
          nombre: a.nombre,
          cargo: a.cargo,
          desde: null,
          hasta: a.hasta || null,
          vigente: a.vigente !== false,
          estado_texto: a.nota || (a.vigente === false ? 'Cargo finalizado' : 'Vigente según fuente curada'),
          verificado_en: a.verificado || poderes.actualizado || null,
          source_url: safeUrl(a.fuente)
        };
        if (rec.vigente) ejNac.vigentes.push(rec);
        else ejNac.historicos.push(rec);
      });
      (poderes.ejecutivo_nacional.sin_dato || []).forEach(function (sd) {
        ejNac.pendientes.push({ nombre: 'Sin dato verificado', cargo: sd.cargo, estado_texto: sd.motivo });
      });
    }

    // Integrar autoridades de cámara / Corte (autoridades.json)
    aut.forEach(function (a) {
      var cam = a.camara === 'Corte de Justicia' ? 'Poder Judicial / Corte de Justicia de Salta' : a.camara;
      var org = ensureOrg(cam, 'Provincia de Salta', 'institucional', '', a.fuente);
      org.autoridades_mesa.push({
        cargo: a.cargo,
        nombre: a.nombre,
        fecha: a.fecha || '',
        fuente: safeUrl(a.fuente),
        href: a.id ? ('#/persona/' + encodeURIComponent(a.id)) : ''
      });
    });

    // Brechas de verificación explícitas (nómina concejales pendiente, Diputados Nación 403, Ejecutivo 2021)
    var gaps = [];
    if (conc2026.length) {
      gaps.push({
        organismo: 'Concejo Deliberante de la Ciudad de Salta',
        motivo: 'El archivo data/concejales_cdsalta_2026.json documenta ' + conc2026.length + ' concejales (revisado ' + (ds.concejales2026.revisado || '') + ') separados de la nómina principal para validación manual de bloques.',
        fuente: safeUrl(ds.concejales2026.fuente)
      });
    }
    if (ds.nominaStatus && ds.nominaStatus.sources) {
      Object.values(ds.nominaStatus.sources).forEach(function (st) {
        if (st && st.state !== 'ok') {
          gaps.push({
            organismo: st.name,
            motivo: '[' + st.state + '] ' + (st.message || 'Sin verificación automática'),
            fuente: safeUrl(st.url)
          });
        }
      });
    }

    var organismos = Object.values(organismosMap).sort(function (a, b) {
      return (b.vigentes.length + b.historicos.length) - (a.vigentes.length + a.historicos.length);
    });

    return {
      organismos: organismos,
      total_organismos: organismos.length,
      estructura_ejecutivo_salta: poderes.ejecutivo_salta_estructura || [],
      estructura_legislativo: poderes.legislativo_estructura || {},
      poder_judicial_resumen: jud.fuero || jud.estructura || null,
      concejales_archivo_2026: conc2026,
      municipios_stats: munis.stats,
      brechas_verificacion: gaps,
      actualizado_poderes: poderes.actualizado || null
    };
  }

  function buildEconomicIntelligence(datasets) {
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
    var sck = ds.saltaCkan && typeof ds.saltaCkan === 'object' ? ds.saltaCkan : null;
    var obr = ds.obrasSalta && typeof ds.obrasSalta === 'object' ? ds.obrasSalta : null;
    var orgs = ds.organizationsIndex || buildOrganizationsIndex(ds.consultoras, ds.consultorasNews, ds.oficiales, ds.oficialesArchivo, fi, proc, ds.encuestas);

    var byOrgMap = Object.create(null);
    function touchOrg(name) {
      var clean = String(name || 'Sin especificar').trim();
      var k = foldTxt(clean);
      if (!byOrgMap[k]) {
        byOrgMap[k] = {
          nombre: clean,
          ckan_procedimientos: 0,
          ckan_unico_oferente: 0,
          ckan_adjudicacion_simple: 0,
          ckan_monto_preadjudicado: 0,
          boletin_avisos: 0,
          adjudicatarios_boletin: []
        };
      }
      return byOrgMap[k];
    }

    if (sck && Array.isArray(sck.top_organismos)) {
      sck.top_organismos.forEach(function (o) {
        var r = touchOrg(o.nombre);
        r.ckan_procedimientos = o.total || 0;
        r.ckan_unico_oferente = o.unico_oferente || 0;
        r.ckan_adjudicacion_simple = o.adjudicacion_simple || 0;
        r.ckan_monto_preadjudicado = o.monto_preadjudicado || 0;
      });
    }

    var adjudicatarios = [];
    (proc.items || []).forEach(function (t) {
      var r = touchOrg(t.organismo || 'Boletín Oficial');
      r.boletin_avisos++;
      if (t.adjudicatario) {
        if (!r.adjudicatarios_boletin.includes(t.adjudicatario)) r.adjudicatarios_boletin.push(t.adjudicatario);
        adjudicatarios.push({
          adjudicatario: t.adjudicatario,
          organismo: t.organismo,
          licitacion_id: t.id,
          titulo: t.titulo,
          monto_texto: t.monto_texto || '',
          fecha: t.fecha_publicacion || '',
          href: '#/licitaciones/' + encodeURIComponent(t.id),
          url: t.url_original
        });
      }
    });

    var topMunisObras = (obr && Array.isArray(obr.municipios))
      ? obr.municipios.slice().sort(function (a, b) { return (b.monto_total || 0) - (a.monto_total || 0); })
      : [];

    return {
      resumen_ckan: sck ? sck.resumen : null,
      cobertura_vs_boletin: sck ? sck.cobertura_vs_boletin : null,
      serie_historica_anual: sck && Array.isArray(sck.serie_historica_anual) ? sck.serie_historica_anual : [],
      top_organismos: sck && Array.isArray(sck.top_organismos) ? sck.top_organismos : [],
      organismos_cruzados: Object.values(byOrgMap).sort(function (a, b) {
        return (b.ckan_procedimientos + b.boletin_avisos * 5) - (a.ckan_procedimientos + a.boletin_avisos * 5);
      }),
      boletin_procedimientos: proc.items || [],
      adjudicatarios_detectados: adjudicatarios,
      obras_resumen: obr ? obr.resumen : null,
      municipios_obras: topMunisObras,
      cruces_municipio_contratacion: (obr && Array.isArray(obr.cruces_municipio_contratacion)) ? obr.cruces_municipio_contratacion : [],
      consultoras_count: orgs && Array.isArray(orgs.consultoras) ? orgs.consultoras.length : 0,
      urls: {
        ckan_procedimientos: safeUrl(sck && sck.urls && sck.urls.procedimientos),
        obras_padron: safeUrl(obr && obr.urls && obr.urls.padron)
      },
      limites_datos: [
        'Los CSV públicos CKAN de Salta no incluyen CUIT del contratista en las columnas publicadas; no debe inferirse vinculación societaria sin verificar el expediente o Boletín Oficial.',
        'Una sola oferta o adjudicación simple no constituye irregularidad ni delito: puede responder a proveedor único, monto menor o desierto previo.',
        'Los universos del Portal CKAN (2014–2026 / 7.225 procedimientos) y el Boletín Oficial diario indexado no deben sumarse como equivalentes.'
      ]
    };
  }

  function buildChangeRadar(datasets) {
    var ds = datasets || {};
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var poderes = ds.poderes || {};
    var eventos = [];

    function pushEv(ev) {
      eventos.push(Object.assign({
        id: 'rad-' + eventos.length,
        categoria: 'Institucional',
        severidad: 'informativo',
        fecha: '',
        entidad: '',
        titulo: '',
        detalle: '',
        fuente: '',
        href: '#/inicio',
        url: ''
      }, ev));
    }

    // 1. Cambios y bajas registradas en la nómina de personas
    personas.forEach(function (p) {
      if (!p || !Array.isArray(p.cargos)) return;
      p.cargos.forEach(function (c) {
        if (c.v === 0) {
          var fCambio = isoDay((c.p && (c.p.ex_desde || c.p.verificado_en)) || c.hasta || '');
          pushEv({
            id: 'rad-baja-' + (c.id || p.id),
            categoria: 'Nómina y cargos',
            severidad: 'cambio_cargo',
            fecha: fCambio,
            entidad: p.nombre,
            persona_id: p.id,
            titulo: p.nombre + ' — cargo registrado como no vigente (' + c.titulo + ')',
            detalle: c.txt || 'Ya no figura en la nómina oficial vigente.',
            fuente: 'data/politicians.json',
            href: '#/persona/' + encodeURIComponent(p.id),
            url: safeUrl(c.p && c.p.source_url)
          });
        }
        if (c.p && c.p.licencia) {
          pushEv({
            id: 'rad-lic-' + (c.id || p.id),
            categoria: 'Nómina y cargos',
            severidad: 'licencia',
            fecha: isoDay(c.p.verificado_en || ''),
            entidad: p.nombre,
            persona_id: p.id,
            titulo: p.nombre + ' — licencia registrada (' + c.titulo + ')',
            detalle: String(c.p.licencia),
            fuente: 'data/politicians.json',
            href: '#/persona/' + encodeURIComponent(p.id),
            url: safeUrl(c.p.source_url)
          });
        }
      });
    });

    // 2. Cambios curados en Ejecutivo Nacional (poderes.json)
    if (poderes.ejecutivo_nacional && Array.isArray(poderes.ejecutivo_nacional.autoridades)) {
      poderes.ejecutivo_nacional.autoridades.forEach(function (a) {
        if (a.nota || a.vigente === false) {
          pushEv({
            id: 'rad-pod-' + (a.id || a.nombre),
            categoria: 'Gabinete nacional',
            severidad: a.vigente === false ? 'cambio_cargo' : 'nota_reemplazo',
            fecha: isoDay(a.hasta || a.verificado || poderes.actualizado || ''),
            entidad: a.nombre,
            titulo: a.nombre + ' — ' + a.cargo,
            detalle: a.nota || a.motivo || 'Movimiento de gabinete verificado en fuente oficial/prensa.',
            fuente: 'data/poderes.json',
            href: '#/ejecutivo',
            url: safeUrl(a.fuente)
          });
        }
      });
    }

    // 3. Publicaciones oficiales recientes (oficiales.json)
    (Array.isArray(ds.oficiales) ? ds.oficiales : []).slice(0, 60).forEach(function (o, i) {
      if (!o) return;
      var f = isoDay(o.first_seen || o.fecha_publicacion || o.published_iso || '');
      pushEv({
        id: 'rad-of-' + (o.id || i),
        categoria: 'Boletín y actos oficiales',
        severidad: 'publicacion_oficial',
        fecha: f,
        entidad: o.organismo || o.fuente || 'Boletín Oficial',
        titulo: o.titulo || o.title || 'Publicación oficial',
        detalle: [o.tipo_acto, o.jurisdiccion, o.resumen].filter(Boolean).join(' · '),
        fuente: o.organismo || 'data/oficiales.json',
        href: '#/documento/' + encodeURIComponent('of:' + (o.id || i)),
        url: safeUrl(o.url || o.link)
      });
    });

    // 4. Órdenes del día legislativas recientes
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).slice(0, 40).forEach(function (s, i) {
      if (!s) return;
      pushEv({
        id: 'rad-odd-' + (s.id || i),
        categoria: 'Agenda legislativa',
        severidad: 'orden_del_dia',
        fecha: isoDay(s.first_seen || s.fecha_mencionada || ''),
        entidad: s.camara_nombre || s.camara || 'Legislatura',
        titulo: (s.titulo || 'Orden del día') + ' · ' + (s.camara_nombre || ''),
        detalle: (Array.isArray(s.agenda) ? s.agenda.length + ' asuntos listados · ' : '') + (Array.isArray(s.temas) && s.temas.length ? 'Temas: ' + s.temas.join(', ') : ''),
        fuente: s.camara_nombre || 'data/orden_del_dia.json',
        href: s.id ? ('#/documento/' + encodeURIComponent('odd:' + s.id)) : '#/sesiones',
        url: safeUrl(s.url)
      });
    });

    // 5. Convocatorias / noticias oficiales electorales
    var elNot = ds.eleccionesNoticias || {};
    [].concat(Array.isArray(elNot.oficiales) ? elNot.oficiales : [], Array.isArray(elNot.noticias) ? elNot.noticias : [])
      .filter(function (n) { return n && (n.convocatoria || n.tipo); })
      .slice(0, 20)
      .forEach(function (n, i) {
        pushEv({
          id: 'rad-el-' + (n.id || i),
          categoria: 'Electoral',
          severidad: n.convocatoria ? 'alerta_electoral' : 'informativo',
          fecha: isoDay(n.fecha || ''),
          entidad: n.fuente || 'Electoral',
          titulo: n.titulo,
          detalle: n.convocatoria ? 'Referencia a convocatoria/calendario electoral.' : 'Publicación electoral oficial.',
          fuente: n.fuente || 'data/elecciones_noticias.json',
          href: '#/elecciones',
          url: safeUrl(n.url)
        });
      });

    // 6. Estado de recolectores (caídas, timeouts, fuentes manuales)
    if (ds.nominaStatus && ds.nominaStatus.sources) {
      Object.values(ds.nominaStatus.sources).forEach(function (st) {
        if (!st) return;
        pushEv({
          id: 'rad-nomst-' + foldTxt(st.name),
          categoria: 'Salud de fuentes',
          severidad: st.state === 'error' ? 'falla_fuente' : (st.state === 'manual' ? 'manual' : 'recolector_ok'),
          fecha: isoDay(st.checked_at || ds.nominaStatus.generated_at || ''),
          entidad: st.name,
          titulo: 'Nómina [' + st.state + ']: ' + st.name,
          detalle: st.message || '',
          fuente: 'data/nomina_status.json',
          href: '#/fuentes',
          url: safeUrl(st.url)
        });
      });
    }
    if (ds.oficialesStatus && ds.oficialesStatus.sources) {
      Object.values(ds.oficialesStatus.sources).forEach(function (st) {
        if (!st || (st.state === 'ok' && !String(st.message || '').includes('nueva'))) return;
        pushEv({
          id: 'rad-ofst-' + foldTxt(st.name),
          categoria: 'Salud de fuentes',
          severidad: st.state === 'error' ? 'falla_fuente' : 'actualizacion_fuente',
          fecha: isoDay(st.checked_at || ds.oficialesStatus.generated_at || ''),
          entidad: st.name,
          titulo: 'Fuente oficial [' + st.state + ']: ' + st.name,
          detalle: st.message || '',
          fuente: 'data/oficiales_status.json',
          href: '#/control',
          url: safeUrl(st.url)
        });
      });
    }
    if (ds.autoridadesStatus && ds.autoridadesStatus.mensaje) {
      pushEv({
        id: 'rad-autst',
        categoria: 'Salud de fuentes',
        severidad: ds.autoridadesStatus.ok ? 'recolector_ok' : 'falla_fuente',
        fecha: isoDay(ds.autoridadesStatus.fecha || ''),
        entidad: 'Cúpula Senado de Salta',
        titulo: 'Control de autoridades: ' + ds.autoridadesStatus.mensaje,
        detalle: 'Verificación periódica contra nómina de autoridades de cámara.',
        fuente: 'data/autoridades_status.json',
        href: '#/legislativo',
        url: safeUrl(ds.autoridadesStatus.fuente)
      });
    }

    eventos.sort(function (a, b) {
      return String(b.fecha || '').localeCompare(String(a.fecha || ''));
    });

    var byCat = Object.create(null);
    eventos.forEach(function (e) { byCat[e.categoria] = (byCat[e.categoria] || 0) + 1; });
    return {
      total: eventos.length,
      eventos: eventos,
      por_categoria: byCat,
      limite_monitoreo: 'Los cambios se detectan comparando estados, fechas de verificación y corridas periódicas de los recolectores del repositorio; no constituye monitoreo continuo en tiempo real.'
    };
  }

  function buildEntityGraph(seedType, seedId, datasets, traceIndex) {
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var personas = Array.isArray(ds.personas) ? ds.personas : [];
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);

    var nodes = [];
    var nodeMap = Object.create(null);
    var edges = [];
    var seenEdge = Object.create(null);
    var contradictions = [];

    function addNode(n) {
      if (!n || !n.id) return n;
      if (!nodeMap[n.id]) {
        nodeMap[n.id] = n;
        nodes.push(n);
      }
      return nodeMap[n.id];
    }

    function addEdge(e) {
      if (!e || !e.source || !e.target) return;
      var k = [e.source, e.target, e.tipo_relacion, e.etiqueta].join('|');
      if (seenEdge[k]) return;
      seenEdge[k] = 1;
      edges.push(Object.assign({
        id: 'ed-' + edges.length,
        categoria: 'documental',
        estado_verificacion: 'confirmado_en_fuente',
        no_implica_vinculo_formal: e.categoria === 'coaparicion_prensa',
        contradicciones: []
      }, e));
    }

    var rootNode = null;

    if (seedType === 'persona') {
      var per = personas.find(function (p) { return p.id === seedId || (p.ids || []).includes(seedId); }) || null;
      if (per) {
        rootNode = addNode({ id: 'persona:' + per.id, tipo: 'persona', label: per.nombre, detalle: per.cargo + ' · ' + per.inst, center: true, href: '#/persona/' + encodeURIComponent(per.id) });
        if (per.homonimos && per.homonimos.length) {
          contradictions.push('Existen registros homónimos separados para "' + per.nombre + '" que no se fusionan en el grafo.');
        }

        // 1. Cargos e instituciones formales
        (per.cargos || []).forEach(function (c) {
          var oId = 'organismo:' + foldTxt(c.inst || 'institucion');
          addNode({ id: oId, tipo: 'organismo', label: c.inst || 'Institución', detalle: c.jur || '', href: '#/instituciones' });
          addEdge({
            source: rootNode.id,
            target: oId,
            tipo_relacion: c.v === 1 ? 'cargo_vigente' : 'cargo_historico',
            categoria: 'institucional_formal',
            etiqueta: c.titulo + (c.bloque ? ' (' + c.bloque + ')' : ''),
            fuente: 'data/politicians.json',
            evidencia: c.txt || c.titulo,
            fecha_inicio: c.desde || '',
            fecha_fin: c.hasta || (c.v === 1 ? 'vigente' : ''),
            estado_verificacion: c.v === 1 ? 'confirmado_vigente' : 'historico_no_vigente',
            href: '#/persona/' + encodeURIComponent(per.id),
            url: safeUrl(c.p && c.p.source_url)
          });
          if (c.lugar) {
            var mId = 'territorio:' + foldTxt(c.lugar);
            addNode({ id: mId, tipo: 'municipio', label: c.lugar, detalle: 'Distrito / Departamento', href: '#/municipios' });
            addEdge({
              source: rootNode.id,
              target: mId,
              tipo_relacion: 'representacion_territorial',
              categoria: 'institucional_formal',
              etiqueta: 'Representación / distrito: ' + c.lugar,
              fuente: 'data/politicians.json',
              evidencia: c.titulo + ' por ' + c.lugar,
              fecha_inicio: c.desde || '',
              fecha_fin: c.hasta || '',
              estado_verificacion: 'confirmado',
              href: '#/municipios'
            });
          }
        });

        // 2. Documentos oficiales, órdenes del día y trazabilidad
        var tl = buildPersonStatementsTimeline(per, ds, tr);
        tl.deduplicated.filter(function (s) { return s.record_kind === 'documento_oficial' || s.record_kind === 'sesion_legislativa'; }).slice(0, 14).forEach(function (st) {
          var dId = 'doc:' + st.id;
          addNode({ id: dId, tipo: 'documento', label: String(st.report_or_summary || '').slice(0, 72), detalle: st.medio_o_institucion, href: st.href_interno });
          addEdge({
            source: rootNode.id,
            target: dId,
            tipo_relacion: st.record_kind === 'sesion_legislativa' ? 'mencion_en_orden_del_dia' : 'acto_o_mencion_oficial',
            categoria: 'documental',
            etiqueta: st.topic_label || st.record_kind,
            fuente: st.medio_o_institucion,
            evidencia: st.attribution_reason,
            fecha_inicio: st.fecha_publicacion || st.fecha_observacion || '',
            fecha_fin: '',
            estado_verificacion: 'documento_oficial_publicado',
            href: st.href_interno,
            url: st.url_original
          });
        });

        // 3. Eventos conectados y coaparición en prensa (separado estrictamente de vínculos formales)
        var cx = ds.conexiones && Array.isArray(ds.conexiones.aristas) ? ds.conexiones.aristas : [];
        var cxNodes = ds.conexiones && Array.isArray(ds.conexiones.nodos) ? ds.conexiones.nodos : [];
        var cxMap = Object.create(null);
        cxNodes.forEach(function (cn) { if (cn && cn.id) cxMap[cn.id] = cn; });
        var myCxId = 'p:' + per.id;
        cx.forEach(function (ar) {
          var a = ar.s || ar.source || ar.a;
          var b = ar.t || ar.target || ar.b;
          var otherCx = a === myCxId ? b : (b === myCxId ? a : null);
          if (!otherCx) return;
          var oNode = cxMap[otherCx];
          if (!oNode) return;
          var nid = 'prensa-actor:' + otherCx;
          addNode({ id: nid, tipo: oNode.t === 'p' ? 'persona' : 'tema_prensa', label: oNode.l || otherCx, detalle: (oNode.r || 'Actor en prensa') + ' (coaparición RSS)', href: oNode.t === 'p' && String(otherCx).startsWith('p:') ? ('#/persona/' + encodeURIComponent(otherCx.slice(2))) : '#/red' });
          addEdge({
            source: rootNode.id,
            target: nid,
            tipo_relacion: 'coaparicion_en_prensa',
            categoria: 'coaparicion_prensa',
            etiqueta: (ar.w || ar.n || 1) + ' coaparición/es en notas de prensa (sin vínculo formal)',
            fuente: 'data/conexiones.json',
            evidencia: 'Coincidencia en titulares RSS dentro de ventana de 45 días; no demuestra alianza, contrato ni relación orgánica.',
            fecha_inicio: '',
            fecha_fin: '',
            estado_verificacion: 'observacion_periodistica_no_formal',
            href: '#/red'
          });
        });

        // 4. Cobertura electoral
        var el = buildElectoralIntelligence(ds);
        el.actores_vinculados.filter(function (a) { return a.politico_id === per.id; }).forEach(function (a) {
          var eId = 'electoral:' + foldTxt(a.eleccion);
          addNode({ id: eId, tipo: 'proceso_electoral', label: a.eleccion, detalle: a.estado_candidatura, href: '#/elecciones' });
          addEdge({
            source: rootNode.id,
            target: eId,
            tipo_relacion: 'mencion_electoral',
            categoria: 'electoral',
            etiqueta: a.estado_candidatura,
            fuente: 'data/elecciones.json + data/elecciones_noticias.json',
            evidencia: a.noticias_electorales + ' nota(s) electorales',
            fecha_inicio: '',
            fecha_fin: '',
            estado_verificacion: el.candidatos_oficializados > 0 ? 'oficializado' : 'sin_oficializacion_2027',
            href: '#/elecciones'
          });
        });
      }
    } else if (seedType === 'organismo' || seedType === 'licitacion' || seedType === 'municipio') {
      var seedLabel = seedId;
      var qFoldS = foldTxt(seedId);
      if (seedType === 'licitacion' && proc.byId && proc.byId[seedId]) {
        var lic = proc.byId[seedId];
        seedLabel = lic.numero_procedimiento || lic.titulo;
        rootNode = addNode({ id: 'licitacion:' + lic.id, tipo: 'licitacion', label: seedLabel, detalle: lic.organismo, center: true, href: '#/licitaciones/' + encodeURIComponent(lic.id) });
        if (lic.organismo) {
          var loId = 'organismo:' + foldTxt(lic.organismo);
          addNode({ id: loId, tipo: 'organismo', label: lic.organismo, detalle: 'Organismo convocante', href: '#/instituciones' });
          addEdge({
            source: rootNode.id,
            target: loId,
            tipo_relacion: 'convoca_organismo',
            categoria: 'contractual',
            etiqueta: lic.tipo_procedimiento + ' (' + lic.estado_procedimiento + ')',
            fuente: lic.fuente_id || 'Boletín Oficial',
            evidencia: lic.titulo,
            fecha_inicio: lic.fecha_publicacion || '',
            fecha_fin: '',
            estado_verificacion: 'confirmado_boletin',
            href: '#/documento/' + encodeURIComponent(lic.doc_id || ('of:' + lic.id)),
            url: lic.url_original
          });
        }
        if (lic.adjudicatario) {
          var adjId = 'proveedor:' + foldTxt(lic.adjudicatario);
          addNode({ id: adjId, tipo: 'empresa', label: lic.adjudicatario, detalle: 'Adjudicatario publicado', href: '#/organizaciones' });
          addEdge({
            source: rootNode.id,
            target: adjId,
            tipo_relacion: 'adjudicacion_publicada',
            categoria: 'contractual',
            etiqueta: 'Adjudicatario: ' + lic.adjudicatario,
            fuente: lic.fuente_id || 'Boletín Oficial',
            evidencia: lic.titulo,
            fecha_inicio: lic.fecha_publicacion || '',
            fecha_fin: '',
            estado_verificacion: 'confirmado_boletin',
            url: lic.url_original
          });
        }
      } else {
        rootNode = addNode({ id: seedType + ':' + seedId, tipo: seedType, label: seedLabel, detalle: seedType, center: true, href: seedType === 'municipio' ? '#/municipios' : '#/instituciones' });
        // Vincular personas cuyo cargo o distrito coincida
        personas.forEach(function (p) {
          (p.cargos || []).forEach(function (c) {
            if (foldTxt(c.inst + ' ' + c.lugar).includes(qFoldS)) {
              var pn = addNode({ id: 'persona:' + p.id, tipo: 'persona', label: p.nombre, detalle: c.titulo, href: '#/persona/' + encodeURIComponent(p.id) });
              addEdge({
                source: pn.id,
                target: rootNode.id,
                tipo_relacion: c.v === 1 ? 'cargo_vigente' : 'cargo_historico',
                categoria: 'institucional_formal',
                etiqueta: c.titulo,
                fuente: 'data/politicians.json',
                evidencia: c.txt,
                fecha_inicio: c.desde || '',
                fecha_fin: c.hasta || '',
                estado_verificacion: c.v === 1 ? 'confirmado_vigente' : 'historico',
                href: '#/persona/' + encodeURIComponent(p.id)
              });
            }
          });
        });
        // Vincular documentos y licitaciones del organismo/municipio
        docCat.items.filter(function (d) { return foldTxt(d.organismo + ' ' + d.titulo).includes(qFoldS); }).slice(0, 10).forEach(function (d) {
          var dn = addNode({ id: 'doc:' + d.doc_id, tipo: 'documento', label: String(d.titulo || '').slice(0, 70), detalle: d.tipo_documental, href: '#/documento/' + encodeURIComponent(d.doc_id) });
          addEdge({
            source: rootNode.id,
            target: dn.id,
            tipo_relacion: 'emision_o_mencion_documental',
            categoria: 'documental',
            etiqueta: d.tipo_documental,
            fuente: d.fuente_id || d.origen_coleccion,
            evidencia: d.organismo + ' — ' + d.titulo,
            fecha_inicio: d.fecha_publicacion || d.fecha_observacion || '',
            fecha_fin: '',
            estado_verificacion: d.estado_lectura,
            href: '#/documento/' + encodeURIComponent(d.doc_id),
            url: d.url_original
          });
        });
        proc.items.filter(function (t) { return foldTxt(t.organismo + ' ' + t.titulo).includes(qFoldS); }).slice(0, 10).forEach(function (t) {
          var ln = addNode({ id: 'licitacion:' + t.id, tipo: 'licitacion', label: t.numero_procedimiento || String(t.titulo || '').slice(0, 65), detalle: t.estado_procedimiento, href: '#/licitaciones/' + encodeURIComponent(t.id) });
          addEdge({
            source: rootNode.id,
            target: ln.id,
            tipo_relacion: 'contratacion_publica',
            categoria: 'contractual',
            etiqueta: t.tipo_procedimiento,
            fuente: t.fuente_id || 'Boletín Oficial',
            evidencia: t.titulo,
            fecha_inicio: t.fecha_publicacion || '',
            fecha_fin: '',
            estado_verificacion: 'confirmado_boletin',
            href: '#/licitaciones/' + encodeURIComponent(t.id),
            url: t.url_original
          });
        });
      }
    }

    // Incorporar divergencias documentales de trazabilidad si tocan nodos presentes
    (Array.isArray(tr.chains) ? tr.chains : []).filter(function (ch) { return ch && ch.hasContradiction; }).forEach(function (ch) {
      var as = ch.assertion || {};
      var entMatch = rootNode && (foldTxt(as.entidad_id || '') === foldTxt(seedId) || foldTxt(as.contenido_afirmacion || '').includes(foldTxt(rootNode.label)));
      if (entMatch) {
        contradictions.push(as.contenido_afirmacion || ch.afirmacion_id);
        edges.forEach(function (e) {
          if (e.categoria === 'documental') e.contradicciones.push(ch.afirmacion_id);
        });
      }
    });

    var countsByCategoria = Object.create(null);
    edges.forEach(function (e) { countsByCategoria[e.categoria] = (countsByCategoria[e.categoria] || 0) + 1; });

    return {
      seed_type: seedType,
      seed_id: seedId,
      center: rootNode,
      nodes: nodes,
      edges: edges,
      counts_by_categoria: countsByCategoria,
      contradicciones: contradictions,
      nota_metodologica: 'Grafo verificable: separa relaciones institucionales/documentales/contractuales formales de coapariciones en prensa RSS. Cada arista cita fuente, fechas y evidencia sin inferir relaciones societarias ni jurídicas no documentadas.'
    };
  }

  function computeElectoralScenarioMath(input) {
    var cfg = input || {};
    var bancasTotal = Math.max(1, Math.min(257, parseInt(cfg.bancasTotal, 10) || 30));
    var thresholdPct = Math.max(0, Math.min(20, parseFloat(cfg.umbralPct) || 0));
    var votosBlanco = Math.max(0, Number(cfg.votosEnBlanco) || 0);
    var incluirBlancoEnBase = !!cfg.incluirBlancoEnBase;
    var rawLists = Array.isArray(cfg.listas) ? cfg.listas : [];

    var listasLimpias = rawLists
      .map(function (l, i) {
        return {
          idx: i,
          nombre: String((l && l.nombre) || ('Lista ' + (i + 1))).trim(),
          votos: Math.max(0, Number(l && l.votos) || 0)
        };
      })
      .filter(function (l) { return l.nombre && l.votos >= 0; });

    function solveDhondt(listArr, seats, threshPct, blankVotes, includeBlankBase) {
      var sumPositivos = listArr.reduce(function (s, l) { return s + l.votos; }, 0);
      var baseUmbral = includeBlankBase ? (sumPositivos + blankVotes) : sumPositivos;
      if (sumPositivos <= 0) {
        return {
          sum_positivos: 0,
          base_umbral: 0,
          umbral_votos: 0,
          excluidas: [],
          asignadas: [],
          cocientes_top: [],
          margen_ultima_banca: null,
          desproporcionalidad_gallagher: 0
        };
      }
      var umbralVotos = (threshPct / 100) * baseUmbral;
      var elegibles = [];
      var excluidas = [];
      listArr.forEach(function (l) {
        var pctVal = (l.votos / sumPositivos) * 100;
        var pctBase = baseUmbral > 0 ? (l.votos / baseUmbral) * 100 : 0;
        if (l.votos > 0 && l.votos >= umbralVotos) {
          elegibles.push({ nombre: l.nombre, votos: l.votos, pct_positivos: pctVal, pct_base: pctBase, bancas: 0 });
        } else {
          excluidas.push({ nombre: l.nombre, votos: l.votos, pct_positivos: pctVal, motivo: l.votos <= 0 ? '0 votos' : 'Bajo umbral legal (' + threshPct + '%)' });
        }
      });

      var quotients = [];
      elegibles.forEach(function (l) {
        for (var div = 1; div <= seats; div++) {
          quotients.push({
            lista: l.nombre,
            divisor: div,
            votos: l.votos,
            cociente: l.votos / div,
            asignado: false
          });
        }
      });
      quotients.sort(function (a, b) {
        if (b.cociente !== a.cociente) return b.cociente - a.cociente;
        return b.votos - a.votos;
      });

      var winners = quotients.slice(0, seats);
      var byName = Object.create(null);
      elegibles.forEach(function (e) { byName[e.nombre] = e; });
      winners.forEach(function (w) {
        w.asignado = true;
        if (byName[w.lista]) byName[w.lista].bancas++;
      });

      var lastWon = winners.length ? winners[winners.length - 1] : null;
      var firstLost = quotients.length > seats ? quotients[seats] : null;
      var margin = (lastWon && firstLost)
        ? {
          ultima_banca_lista: lastWon.lista,
          ultima_banca_cociente: Number(lastWon.cociente.toFixed(2)),
          siguiente_competidor: firstLost.lista,
          siguiente_cociente: Number(firstLost.cociente.toFixed(2)),
          votos_adicionales_para_disputar: Math.max(1, Math.ceil((lastWon.cociente * firstLost.divisor) - firstLost.votos))
        }
        : null;

      var gallagherSum = 0;
      elegibles.forEach(function (l) {
        var sPct = (l.bancas / seats) * 100;
        gallagherSum += Math.pow(l.pct_positivos - sPct, 2);
      });
      var gallagher = Number(Math.sqrt(0.5 * gallagherSum).toFixed(2));

      return {
        sum_positivos: sumPositivos,
        base_umbral: baseUmbral,
        umbral_votos: Number(umbralVotos.toFixed(2)),
        excluidas: excluidas,
        asignadas: elegibles.map(function (e) {
          return {
            nombre: e.nombre,
            votos: e.votos,
            pct_votos_positivos: Number(e.pct_positivos.toFixed(2)),
            bancas: e.bancas,
            pct_bancas: Number(((e.bancas / seats) * 100).toFixed(2))
          };
        }).sort(function (a, b) { return b.bancas - a.bancas || b.votos - a.votos; }),
        cocientes_top: quotients.slice(0, Math.min(quotients.length, seats + 6)).map(function (q, idx) {
          return Object.assign({ orden: idx + 1, cociente_redondeado: Number(q.cociente.toFixed(2)) }, q);
        }),
        margen_ultima_banca: margin,
        desproporcionalidad_gallagher: gallagher
      };
    }

    var base = solveDhondt(listasLimpias, bancasTotal, thresholdPct, votosBlanco, incluirBlancoEnBase);

    var alt = null;
    if (cfg.swingListaIdx != null && cfg.swingPct) {
      var sIdx = parseInt(cfg.swingListaIdx, 10);
      var sDelta = parseFloat(cfg.swingPct) || 0;
      if (listasLimpias[sIdx] && sDelta !== 0) {
        var totalBase = base.sum_positivos;
        var shiftVotes = Math.round((Math.abs(sDelta) / 100) * totalBase);
        var altList = listasLimpias.map(function (l, i) {
          if (i === sIdx) return { nombre: l.nombre, votos: Math.max(0, l.votos + (sDelta >= 0 ? shiftVotes : -shiftVotes)) };
          return { nombre: l.nombre, votos: l.votos };
        });
        alt = {
          descripcion: (sDelta >= 0 ? '+' : '') + sDelta + '% de variación sobre "' + listasLimpias[sIdx].nombre + '" (' + (sDelta >= 0 ? '+' : '-') + shiftVotes + ' votos manteniendo constantes las demás listas)',
          resultado: solveDhondt(altList, bancasTotal, thresholdPct, votosBlanco, incluirBlancoEnBase)
        };
      }
    }

    return {
      es_simulacion_matematica: true,
      no_es_prediccion: true,
      nombre_escenario: cfg.nombreEscenario || 'Simulación matemática D\'Hondt',
      variables_usadas: {
        bancas_en_juego: bancasTotal,
        umbral_legal_pct: thresholdPct,
        votos_en_blanco: votosBlanco,
        base_calculo_umbral: incluirBlancoEnBase ? 'votos_positivos_mas_blanco' : 'solo_votos_afirmativos_positivos'
      },
      formula_aplicada: 'Reparto proporcional D\'Hondt: para cada lista elegible (>= umbral) se calculan los cocientes V / 1, V / 2, ..., V / ' + bancasTotal + ' y se asignan las ' + bancasTotal + ' bancas a los mayores cocientes.',
      supuestos: [
        'Asume circunscripción única con lista plurinominal (no modela distritos uninominales como el Senado provincial de Salta, donde cada departamento elige 1 banca por mayoría simple).',
        'No estima intención de voto futura ni incorpora variables no declaradas por el usuario.'
      ],
      limites_matematicos: [
        'Las reglas provinciales o nacionales específicas (piso sobre padrón vs. sobre votos válidos, empates por sorteo o mayor cantidad de votos totales) pueden variar según decreto de convocatoria.',
        'Cualquier cálculo matemático depende íntegramente de las cifras hipotéticas o históricas ingresadas.'
      ],
      resultados: base,
      escenario_alternativo: alt
    };
  }

  /* ---------- Dossiers Profesionales de Investigación (evolucionados compatible v1 -> workspace profesional) ---------- */
  function normalizeDossierPro(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var nowIso = new Date().toISOString();
    var hist = Array.isArray(r.historial_modificaciones) ? r.historial_modificaciones.slice() : [];
    if (!hist.length) {
      hist.push({ fecha: r.creado_at || nowIso, accion: 'creacion', campo: 'dossier', detalle: 'Creación / normalización del dossier profesional' });
    }
    var validTypes = ['transversal', 'institucional', 'persona', 'legislativo', 'economico', 'electoral'];
    var tipoInv = validTypes.includes(r.tipo_investigacion) ? r.tipo_investigacion : 'transversal';
    return {
      id: String(r.id || ('dos-pro-' + Date.now())),
      titulo: String(r.titulo || 'Dossier sin título').trim(),
      tipo_investigacion: tipoInv,
      es_demostracion: !!r.es_demostracion,
      estado: r.estado === 'archivado' ? 'archivado' : 'activo',
      pregunta_central: String(r.pregunta_central || ''),
      objetivo: String(r.objetivo || ''),
      alcance: String(r.alcance || ''),
      entidades_documentadas: Array.isArray(r.entidades_documentadas) ? r.entidades_documentadas : [],
      documentos_vinculados: Array.isArray(r.documentos_vinculados) ? r.documentos_vinculados : [],
      contrataciones_vinculadas: Array.isArray(r.contrataciones_vinculadas) ? r.contrataciones_vinculadas : [],
      acontecimientos: Array.isArray(r.acontecimientos) ? r.acontecimientos : [],
      hechos_comprobados: Array.isArray(r.hechos_comprobados) ? r.hechos_comprobados : [],
      declaraciones_atribuidas: Array.isArray(r.declaraciones_atribuidas) ? r.declaraciones_atribuidas : [],
      cronologia: Array.isArray(r.cronologia) ? r.cronologia : [],
      evidencias: Array.isArray(r.evidencias) ? r.evidencias : [],
      contradicciones: Array.isArray(r.contradicciones) ? r.contradicciones : [],
      hipotesis: Array.isArray(r.hipotesis) ? r.hipotesis.map(function (h) {
        return typeof h === 'string'
          ? { texto: h, etiqueta: 'hipotesis_de_trabajo', estado: 'abierta', fuente_ref: '' }
          : Object.assign({ texto: '', etiqueta: 'hipotesis_de_trabajo', estado: 'abierta', fuente_ref: '' }, h);
      }) : [],
      pendientes: Array.isArray(r.pendientes) ? r.pendientes : [],
      conclusiones_respaldadas: Array.isArray(r.conclusiones_respaldadas) ? r.conclusiones_respaldadas : [],
      creado_at: r.creado_at || nowIso,
      actualizado_at: r.actualizado_at || nowIso,
      historial_modificaciones: hist
    };
  }

  function appendDossierRevision(dossier, campo, accion, detalle) {
    var norm = normalizeDossierPro(dossier);
    var nowIso = new Date().toISOString();
    var hist = norm.historial_modificaciones.concat([{
      fecha: nowIso,
      accion: String(accion || 'actualizacion'),
      campo: String(campo || 'general'),
      detalle: String(detalle || '')
    }]);
    return Object.assign({}, norm, {
      actualizado_at: nowIso,
      historial_modificaciones: hist
    });
  }

  /* ---------- Motor de investigación transversal + asistente profesional ---------- */
  function enrichInvestigativeQuery(baseResult, datasets, traceIndex) {
    var r = baseResult || {};
    var q = String(r.query || '').trim();
    var ds = datasets || {};
    var fi = ds.fuentesIndex || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, fi);
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, fi);
    var orgIdx = ds.organizationsIndex || buildOrganizationsIndex(ds.consultoras, ds.consultorasNews, ds.oficiales, ds.oficialesArchivo, fi, proc, ds.encuestas);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var qFold = foldTxt(q);
    if (!q) return Object.assign({}, r, { entidades_detectadas: [], contradicciones_detectadas: [], evidencias_estructuradas: [], cronologia_extraida: [], busquedas_relacionadas: [], lineas_investigacion: [], perfil_transversal: null, report_suggestion: null });

    var u = unifiedSearch(q, ds, { limit: 12, includeHistoric: true, traceIndex: tr });
    var stopWords = new Set(['sobre', 'acerca', 'contrataciones', 'contratacion', 'licitacion', 'licitaciones', 'organismo', 'empresa', 'consultora', 'informe', 'datos', 'publicos', 'salta', 'nacion', 'para', 'desde', 'hasta']);
    var qTokens = qFold.replace(/[^a-z0-9\s-]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 4 && !stopWords.has(w); });

    var entidades = [];
    var seenEnt = Object.create(null);
    function pushEnt(tipo, id, label, detalle, href, homonimo) {
      var k = tipo + ':' + id;
      if (seenEnt[k]) return;
      seenEnt[k] = 1;
      entidades.push({ tipo: tipo, id: id, label: label, detalle: detalle || '', href: href || '#/inicio', homonimo: !!homonimo });
    }

    (u.personas || []).slice(0, 5).forEach(function (p) {
      pushEnt('persona', p.id, p.title, p.subtitle, p.href, p.homonimo);
    });
    (u.organizaciones || []).slice(0, 5).forEach(function (o) {
      pushEnt('organizacion', o.id, o.title, o.subtitle, o.href, false);
    });
    (u.municipios || []).slice(0, 3).forEach(function (m) {
      pushEnt('municipio', m.id, m.title, m.subtitle, m.href, false);
    });

    // Buscar coincidencia de organismo institucional o ministerio/organismo contratante
    var instIntel = buildInstitutionalIntelligence(ds, tr);
    var ecoIntelPre = buildEconomicIntelligence(ds);
    var matchedOrgInst = instIntel.organismos.find(function (o) {
      var fo = foldTxt(o.nombre);
      return (fo.length >= 6 && qFold.includes(fo)) || (qTokens.length >= 2 && qTokens.filter(function (t) { return fo.includes(t); }).length >= Math.min(2, qTokens.length));
    }) || null;
    if (!matchedOrgInst) {
      var ecoOrgHit = (ecoIntelPre.organismos_cruzados || []).find(function (eo) {
        var fo = foldTxt(eo.nombre);
        return fo.length >= 6 && (qFold.includes(fo) || (qTokens.length >= 2 && qTokens.filter(function (t) { return fo.includes(t); }).length >= Math.min(2, qTokens.length)));
      });
      if (ecoOrgHit) {
        var eFold = foldTxt(ecoOrgHit.nombre);
        var eShort = eFold.replace(/^ministerio de\s+/, '').trim();
        var matchingPer = (ds.personas || []).filter(function (p) {
          return foldTxt((p.cargo || '') + ' ' + (p.inst || '')).includes(eShort || eFold);
        });
        matchedOrgInst = {
          nombre: ecoOrgHit.nombre,
          ambito: 'Organismo contratante / Ejecutivo',
          nivel: 'Provincial / Municipal',
          vigentes: matchingPer.filter(function (p) { return p.v === 1; }).map(function (p) {
            return { nombre: p.nombre, cargo: p.cargo, href: '#/persona/' + encodeURIComponent(p.id), verificado_en: '', source_url: '' };
          }),
          historicos: matchingPer.filter(function (p) { return p.v === 0; }).map(function (p) {
            return { nombre: p.nombre, cargo: p.cargo, href: '#/persona/' + encodeURIComponent(p.id), verificado_en: '', source_url: '' };
          }),
          autoridades_mesa: [],
          competencias: ecoOrgHit.ckan_procedimientos + ' procedimientos en portal CKAN Salta · ' + ecoOrgHit.boletin_avisos + ' aviso(s) en Boletín Oficial.',
          source_url: ecoIntelPre.urls && ecoIntelPre.urls.ckan_procedimientos
        };
      }
    }
    if (matchedOrgInst) {
      pushEnt('organismo', matchedOrgInst.nombre, matchedOrgInst.nombre, matchedOrgInst.vigentes.length + ' vigentes · ' + matchedOrgInst.historicos.length + ' históricos', '#/instituciones', false);
    }

    var matchedOrgEmp = (u.organizaciones && u.organizaciones[0] && u.organizaciones[0].raw) || orgIdx.items.find(function (o) {
      var fo = foldTxt(o.nombre);
      return fo.length >= 5 && (qFold.includes(fo) || (qTokens.length && qTokens.every(function (t) { return fo.includes(t); })));
    }) || null;

    // Adjudicatarios mencionados en licitaciones que coincidan con la consulta
    var matchedAdjudicaciones = proc.items.filter(function (t) {
      var hay = foldTxt([t.adjudicatario, t.organismo, t.titulo].filter(Boolean).join(' '));
      return qFold.length >= 5 && (hay.includes(qFold) || (qTokens.length >= 1 && qTokens.every(function (tok) { return hay.includes(tok); })));
    }).slice(0, 12);

    var perfilTransversal = null;
    var extraHechos = [];
    var extraCruces = [];
    var extraFaltantes = [];
    var extraCitations = (r.fuentes_citadas || []).slice();
    var seenCitKey = Object.create(null);
    extraCitations.forEach(function (c) { seenCitKey[(c.label || '') + '|' + (c.url || c.href || '')] = c.id; });
    function citeExtra(label, source, date, href, url, kind) {
      var k = (label || '') + '|' + (url || href || '');
      if (seenCitKey[k]) return seenCitKey[k];
      var id = 'F' + (extraCitations.length + 1);
      seenCitKey[k] = id;
      extraCitations.push({ id: id, label: label, source: source || 'NEWAR', date: date || '', href: href || '', url: url || '', kind: kind || 'registro' });
      return id;
    }

    if (matchedOrgEmp && !(u.personas && u.personas[0] && foldTxt(u.personas[0].title) === qFold)) {
      var orgFold = foldTxt(matchedOrgEmp.nombre);
      var docsMentionOrg = docCat.items.filter(function (d) {
        var hay = foldTxt([d.titulo, d.organismo].concat((d.secciones || []).map(function (s) { return s.texto; })).join(' '));
        return orgFold.length >= 5 && hay.includes(orgFold);
      }).slice(0, 10);
      var normsSet = new Set();
      var persDocMap = Object.create(null);
      docsMentionOrg.forEach(function (d) {
        (d.normas_detectadas || []).forEach(function (n) { normsSet.add(n); });
        (d.personas_refs || []).forEach(function (pid) { persDocMap[pid] = true; });
      });
      var tendersOrg = (matchedOrgEmp.contrataciones_publicas || []).concat(matchedAdjudicaciones);
      var seenT = Object.create(null);
      tendersOrg = tendersOrg.filter(function (t) { if (!t || seenT[t.id]) return false; seenT[t.id] = 1; return true; });

      var contratantes = Array.from(new Set(tendersOrg.map(function (t) { return t.organismo; }).filter(Boolean)));
      var montosObs = tendersOrg.filter(function (t) { return !!t.presupuesto_o_monto_mencionado; }).map(function (t) {
        return { titulo: t.titulo, monto: t.presupuesto_o_monto_mencionado, fecha: t.fecha_publicacion || t.fecha_observacion || '', id: t.id };
      });
      var cOrg = citeExtra(matchedOrgEmp.nombre + ' (' + matchedOrgEmp.tipo + ')', 'Directorio de organizaciones NEWAR', '', '#/organizaciones/' + encodeURIComponent(matchedOrgEmp.id), matchedOrgEmp.url_institucional, 'organizacion');
      extraHechos.push({
        texto: 'Organización indexada: ' + matchedOrgEmp.nombre + ' (' + matchedOrgEmp.tipo + '). ' + (matchedOrgEmp.actividad || '') + ' Contrataciones asociadas en Boletín: ' + tendersOrg.length + '; documentos que la citan: ' + docsMentionOrg.length + '; noticias periodísticas: ' + (matchedOrgEmp.noticias_periodisticas || []).length + '.',
        cita: cOrg,
        href: '#/organizaciones/' + encodeURIComponent(matchedOrgEmp.id),
        url: matchedOrgEmp.url_institucional
      });
      if (matchedOrgEmp.es_encuestadora) {
        extraFaltantes.push('Para encuestadoras citadas en prensa no consta acreditación vigente automática ante CNE (NAC-ELEC-CNE) en los índices cargados.');
      }
      if (!tendersOrg.length) {
        extraFaltantes.push('No figuran contrataciones públicas explícitas vinculadas a "' + matchedOrgEmp.nombre + '" en el Boletín Oficial indexado (y los CSV CKAN públicos no publican CUIT).');
      }

      perfilTransversal = {
        tipo: 'organizacion',
        nombre: matchedOrgEmp.nombre,
        subtitulo: matchedOrgEmp.tipo + (matchedOrgEmp.region ? ' · ' + matchedOrgEmp.region : ''),
        advertencia_epistemica: matchedOrgEmp.advertencia_epistemica,
        documentos: docsMentionOrg.map(function (d) { return { doc_id: d.doc_id, titulo: d.titulo, fecha: d.fecha_publicacion || d.fecha_observacion || '', href: '#/documento/' + encodeURIComponent(d.doc_id), url: d.url_original }; }),
        contrataciones: tendersOrg.slice(0, 10),
        organismos_contratantes: contratantes,
        montos_y_fechas: montosObs,
        noticias: (matchedOrgEmp.noticias_periodisticas || []).slice(0, 8),
        personas_en_documentos: Object.keys(persDocMap),
        normativa_relacionada: Array.from(normsSet).slice(0, 12),
        href: '#/organizaciones/' + encodeURIComponent(matchedOrgEmp.id)
      };
    } else if (matchedOrgInst) {
      var instFold = foldTxt(matchedOrgInst.nombre);
      var legIntel = buildLegislativeIntelligence(ds);
      var ecoIntel = buildEconomicIntelligence(ds);
      var radarIntel = buildChangeRadar(ds);
      var docsInst = docCat.items.filter(function (d) {
        return foldTxt(d.organismo + ' ' + d.titulo).includes(instFold) || (instFold.includes('senad') && foldTxt(d.organismo).includes('senad')) || (instFold.includes('diputad') && foldTxt(d.organismo).includes('diputad'));
      }).slice(0, 12);
      var legInst = legIntel.iniciativas.filter(function (ini) {
        return foldTxt(ini.camara_nombre).includes(instFold) || foldTxt(ini.texto).includes(instFold);
      }).slice(0, 10);
      var ecoInst = ecoIntel.organismos_cruzados.filter(function (o) {
        return foldTxt(o.nombre).includes(instFold) || instFold.includes(foldTxt(o.nombre));
      });
      var cambiosInst = radarIntel.eventos.filter(function (ev) {
        return foldTxt(ev.entidad + ' ' + ev.titulo + ' ' + ev.detalle).includes(instFold);
      }).slice(0, 10);
      var normsInst = Array.from(new Set(docsInst.reduce(function (acc, d) { return acc.concat(d.normas_detectadas || []); }, []))).slice(0, 12);

      var cInst = citeExtra(matchedOrgInst.nombre, 'Directorio institucional NEWAR', instIntel.actualizado_poderes || '', '#/instituciones', matchedOrgInst.source_url, 'organismo');
      extraHechos.push({
        texto: 'Organismo público: ' + matchedOrgInst.nombre + ' (' + matchedOrgInst.ambito + '). Autoridades vigentes indexadas: ' + matchedOrgInst.vigentes.length + '; históricas: ' + matchedOrgInst.historicos.length + '; documentos relacionados: ' + docsInst.length + '; iniciativas legislativas vinculadas: ' + legInst.length + '.',
        cita: cInst,
        href: '#/grafo/organismo:' + encodeURIComponent(matchedOrgInst.nombre),
        url: matchedOrgInst.source_url
      });

      perfilTransversal = {
        tipo: 'organismo',
        nombre: matchedOrgInst.nombre,
        subtitulo: [matchedOrgInst.ambito, matchedOrgInst.nivel].filter(Boolean).join(' · '),
        autoridades_vigentes: matchedOrgInst.vigentes.slice(0, 20),
        autoridades_historicas: matchedOrgInst.historicos.slice(0, 20),
        autoridades_mesa: matchedOrgInst.autoridades_mesa || [],
        estructura: matchedOrgInst.competencias || (instFold.includes('ejecutivo') ? 'Ver estructura ministerial en data/poderes.json' : ''),
        actividad_legislativa: legInst,
        documentos: docsInst.map(function (d) { return { doc_id: d.doc_id, titulo: d.titulo, fecha: d.fecha_publicacion || d.fecha_observacion || '', href: '#/documento/' + encodeURIComponent(d.doc_id), url: d.url_original }; }),
        contrataciones_y_presupuestos: ecoInst,
        cambios_institucionales: cambiosInst,
        normativa_relacionada: normsInst,
        brechas: instIntel.brechas_verificacion.filter(function (b) { return foldTxt(b.organismo).includes(instFold); }),
        href: '#/grafo/organismo:' + encodeURIComponent(matchedOrgInst.nombre)
      };
    }

    // Contradicciones reales registradas en el sistema (no resueltas artificialmente)
    var contradicciones = [];
    (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).forEach(function (ch) {
      var as = ch.assertion || {};
      var hay = foldTxt([as.contenido_afirmacion, as.entidad_id, as.entidad_o_sujeto].filter(Boolean).join(' '));
      if (!qTokens.length || qTokens.some(function (t) { return hay.includes(t); }) || hay.includes(qFold)) {
        contradicciones.push({
          tipo: 'trazabilidad_documental',
          titulo: as.contenido_afirmacion || ch.afirmacion_id,
          detalle: 'Divergencia documental registrada sin resolución artificial en trazabilidad (' + ch.afirmacion_id + ').',
          fuente: 'data/trazabilidad_documental.json',
          href: '#/trazabilidad'
        });
      }
    });
    (r.declaraciones_y_comparacion || []).filter(function (d) {
      return d.tipo === 'comparacion_temporal' && /requiere|cambio|diferencia/i.test(d.texto);
    }).forEach(function (d) {
      contradicciones.push({
        tipo: 'comparacion_declaraciones',
        titulo: d.texto.slice(0, 140),
        detalle: d.nota_rigor || 'Comparación entre registros públicos de distinta fecha; revisar contexto literal.',
        fuente: 'Declaraciones comparadas (' + (d.cita || 'NEWAR') + ')',
        href: d.href || '#/inicio'
      });
    });

    // Estructurar evidencias (§6 y §9: distinguir relación comprobada vs coincidencia textual)
    var evidencias = [];
    var hechosMerged = (r.hechos_documentados || []).concat(extraHechos);
    var crucesMerged = (r.cruces_institucionales || []).concat(extraCruces);
    var citById = Object.create(null);
    extraCitations.forEach(function (c) { citById[c.id] = c; });

    hechosMerged.forEach(function (h, i) {
      var cit = citById[h.cita] || {};
      var isDoc = /of:|odd:|DOC-/.test(String(h.href || '') + String(cit.label || '')) || cit.kind === 'documento' || cit.kind === 'licitacion' || cit.kind === 'legislativo' || cit.kind === 'persona' || cit.kind === 'organismo';
      evidencias.push({
        evidencia_id: 'EV-' + (i + 1),
        afirmacion: h.texto,
        tipo_relacion: isDoc ? 'relacion_documentada' : 'coincidencia_textual',
        por_que_relevante: isDoc ? 'Registro estructurado o documento público indexado coincidente por identidad, organismo o expediente.' : 'Coincidencia de términos de búsqueda en catálogo o serie.',
        fuente_original: cit.source || 'NEWAR',
        url: h.url || cit.url || '',
        organismo_emisor: cit.source || 'Ver ficha',
        fecha_hecho: cit.date || '',
        fecha_publicacion: cit.date || '',
        fecha_recoleccion: '',
        documento_asociado: h.href || cit.href || '',
        estado_verificacion: isDoc ? 'verificado_en_registro' : 'requiere_revision_manual',
        contradicciones: contradicciones.length ? contradicciones.map(function (c) { return c.titulo; }) : [],
        cita_id: h.cita || ''
      });
    });

    // Cronología consolidada a partir de citas y perfil transversal
    var crono = [];
    extraCitations.forEach(function (c) {
      if (c.date) {
        crono.push({
          fecha_hecho: isoDay(c.date) || c.date,
          fecha_publicacion: isoDay(c.date) || c.date,
          fecha_recoleccion: '',
          descripcion: c.label,
          fuente: c.source,
          href: c.href,
          url: c.url
        });
      }
    });
    crono.sort(function (a, b) { return String(b.fecha_hecho).localeCompare(String(a.fecha_hecho)); });

    // Búsquedas relacionadas y líneas de investigación propuestas
    var busqRel = [];
    entidades.slice(0, 4).forEach(function (en) {
      if (foldTxt(en.label) !== qFold) busqRel.push(en.label);
    });
    if (perfilTransversal && Array.isArray(perfilTransversal.organismos_contratantes)) {
      perfilTransversal.organismos_contratantes.slice(0, 2).forEach(function (oc) { busqRel.push(oc + ' contrataciones'); });
    }
    if (perfilTransversal && Array.isArray(perfilTransversal.normativa_relacionada)) {
      perfilTransversal.normativa_relacionada.slice(0, 2).forEach(function (nr) { busqRel.push(nr); });
    }
    busqRel = Array.from(new Set(busqRel)).slice(0, 6);

    var lineas = [];
    if (matchedOrgInst) {
      lineas.push('Contrastar autoridades vigentes e históricas de ' + matchedOrgInst.nombre + ' en el informe institucional y verificar brechas declaradas.');
      lineas.push('Revisar expedientes legislativos y contrataciones del organismo en la comparación temporal entre períodos.');
    }
    if (matchedOrgEmp) {
      lineas.push('Verificar expedientes y publicaciones del Boletín Oficial donde figure "' + matchedOrgEmp.nombre + '" (el portal CKAN no publica CUIT).');
    }
    if (u.personas && u.personas[0]) {
      lineas.push('Auditar cronología de declaraciones literales vs. reportes de prensa y verificar si existen homónimos separados para ' + u.personas[0].title + '.');
    }
    if (contradicciones.length) {
      lineas.push('Documentar en el dossier las ' + contradicciones.length + ' divergencia(s) detectada(s) sin forzar síntesis concluyente.');
    }
    if (!lineas.length) {
      lineas.push('Ampliar términos con número de expediente, organismo contratante o municipio para cruzar módulos adicionales.');
    }

    var reportSug = null;
    var exactPersonaQuery = u.personas && u.personas[0] && (qFold.includes(foldTxt(u.personas[0].title)) || (!matchedOrgInst && !matchedOrgEmp));
    if (exactPersonaQuery) reportSug = { tipo: 'persona', targetId: u.personas[0].id, label: 'Informe de persona pública: ' + u.personas[0].title };
    else if (matchedOrgInst) reportSug = { tipo: 'institucional', targetId: matchedOrgInst.nombre, label: 'Informe institucional: ' + matchedOrgInst.nombre };
    else if (qFold.includes('licitacion') || qFold.includes('ckan') || qFold.includes('contratacion') || matchedOrgEmp) reportSug = { tipo: 'economico', targetId: matchedOrgEmp ? matchedOrgEmp.nombre : q, label: 'Informe económico: ' + (matchedOrgEmp ? matchedOrgEmp.nombre : q) };
    else if (qFold.includes('eleccion') || qFold.includes('2027') || (u.municipios && u.municipios.length)) reportSug = { tipo: 'electoral', targetId: 'general', label: 'Informe electoral y territorial' };
    else if (qFold.includes('proyecto') || qFold.includes('senado') || qFold.includes('expediente') || qFold.includes('orden del dia')) reportSug = { tipo: 'legislativo', targetId: q, label: 'Informe legislativo: ' + q };

    var hasEvidenceFinal = hechosMerged.length > 0 || (r.declaraciones_y_comparacion && r.declaraciones_y_comparacion.length > 0) || crucesMerged.length > 0;
    return Object.assign({}, r, {
      has_sufficient_evidence: hasEvidenceFinal,
      hechos_documentados: hechosMerged,
      cruces_institucionales: crucesMerged,
      faltantes_y_limites: Array.from(new Set((r.faltantes_y_limites || []).concat(extraFaltantes))),
      fuentes_citadas: extraCitations,
      entidades_detectadas: entidades,
      perfil_transversal: perfilTransversal,
      contradicciones_detectadas: contradicciones,
      evidencias_estructuradas: evidencias,
      cronologia_extraida: crono.slice(0, 20),
      busquedas_relacionadas: busqRel,
      lineas_investigacion: lineas,
      report_suggestion: reportSug
    });
  }

  /* ---------- Comparación temporal entre períodos (Sección 7) ---------- */
  function comparePeriods(dimension, opts, datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var cfg = opts || {};
    var dim = String(dimension || 'autoridades');
    var filtroQ = foldTxt(cfg.q || '');

    var cambios = [];
    var iguales = [];
    var respaldos = [];
    var faltantes = [];
    var fechaCorte = isoDay(cfg.fechaCorte || '');
    var titulo = 'Comparación temporal';
    var criterioFechas = 'Distingue explícitamente fecha del hecho (mandato, sanción o sesión), fecha de publicación en la fuente oficial y fecha en que NEWAR incorporó o detectó el registro.';

    function matchQ(txt) {
      return !filtroQ || foldTxt(txt).includes(filtroQ);
    }

    if (dim === 'autoridades' || dim === 'organismos') {
      titulo = dim === 'autoridades' ? 'Comparación temporal de autoridades institucionales' : 'Comparación temporal de estructura y composición de organismos';
      var inst = buildInstitutionalIntelligence(ds, tr);
      inst.organismos.forEach(function (org) {
        if (!matchQ(org.nombre + ' ' + org.vigentes.map(function (v) { return v.nombre; }).join(' '))) return;
        org.historicos.slice(0, 15).forEach(function (h) {
          cambios.push({
            entidad: org.nombre,
            descripcion: h.nombre + ' dejó o concluyó el cargo "' + h.cargo + '" (' + (h.estado_texto || 'no vigente') + ').',
            fecha_hecho: h.hasta || '',
            fecha_publicacion: h.verificado_en || '',
            fecha_deteccion: h.ex_desde || h.verificado_en || '',
            documento_respaldo: 'data/politicians.json / data/poderes.json',
            href: h.href || '#/instituciones',
            url: h.source_url || org.source_url || ''
          });
        });
        if (org.vigentes.length) {
          iguales.push({
            entidad: org.nombre,
            descripcion: org.vigentes.length + ' autoridad(es) continúan vigentes en ' + org.nombre + ' sin baja registrada en nómina (' + org.vigentes.slice(0, 3).map(function (v) { return v.nombre; }).join(', ') + (org.vigentes.length > 3 ? ', …' : '') + ').',
            respaldo: 'Nómina oficial verificada',
            href: '#/instituciones'
          });
        }
      });
      var rad = buildChangeRadar(ds);
      rad.eventos.filter(function (e) { return e.categoria === 'Gabinete nacional' || e.categoria === 'Nómina y cargos'; }).forEach(function (e) {
        if (!matchQ(e.titulo + ' ' + e.detalle)) return;
        respaldos.push({ doc_id: e.id, titulo: e.titulo, fecha_publicacion: e.fecha, fecha_recoleccion: e.fecha, url: e.url, href: e.href });
      });
      inst.brechas_verificacion.forEach(function (g) { faltantes.push(g.organismo + ': ' + g.motivo); });
      if (!fechaCorte) fechaCorte = ds.poderes && ds.poderes.actualizado ? ds.poderes.actualizado : '';
    } else if (dim === 'legislativo') {
      titulo = 'Comparación temporal de actividad legislativa (órdenes del día)';
      var leg = buildLegislativeIntelligence(ds);
      fechaCorte = fechaCorte || (leg.comparacion_periodos && leg.comparacion_periodos.fecha_corte) || '';
      var ant = [];
      var rec = [];
      leg.iniciativas.forEach(function (it) {
        if (!matchQ([it.texto, it.camara_nombre, it.comision, it.expediente].join(' '))) return;
        var fComp = it.first_seen || it.fecha || '';
        if (fechaCorte && fComp && fComp < fechaCorte) ant.push(it);
        else rec.push(it);
      });
      rec.slice(0, 20).forEach(function (it) {
        cambios.push({
          entidad: it.camara_nombre,
          descripcion: '[' + it.tipo_proyecto + (it.expediente ? ' · Exp. ' + it.expediente : '') + '] incorporado/tratado en período reciente: ' + String(it.texto || '').slice(0, 140),
          fecha_hecho: it.fecha || '',
          fecha_publicacion: it.fecha || '',
          fecha_deteccion: it.first_seen || '',
          documento_respaldo: it.session_titulo,
          href: it.href,
          url: it.url
        });
      });
      (leg.expedientes_recurrentes || []).forEach(function (er) {
        iguales.push({
          entidad: 'Expediente ' + er.expediente,
          descripcion: 'Reaparece en ' + er.apariciones + ' sesiones / órdenes del día distintos.',
          respaldo: er.sesiones.map(function (s) { return s.camara_nombre + ' (' + (s.fecha || 's/f') + ')'; }).join(' · '),
          href: (er.sesiones[0] && er.sesiones[0].href) || '#/sesiones'
        });
      });
      if (!iguales.length && ant.length) {
        iguales.push({ entidad: 'Período anterior al corte', descripcion: ant.length + ' iniciativas registradas previas al ' + (fechaCorte || 'corte'), respaldo: 'data/orden_del_dia.json', href: '#/sesiones' });
      }
      faltantes.push('Solo se comparan sesiones cuyos extractos o listados fueron capturados por scripts/orden_del_dia.py; no refleja votación nominal en recinto salvo cuando figure en actas.');
    } else if (dim === 'contrataciones' || dim === 'presupuestos') {
      titulo = dim === 'presupuestos' ? 'Comparación de obras públicas y montos presupuestados por año/período' : 'Comparación temporal de contrataciones públicas (CKAN vs. Boletín)';
      var eco = buildEconomicIntelligence(ds);
      var serieAnual = (eco.serie_historica_anual || []).slice().sort(function (a, b) { return String(b.anio || b.year || '').localeCompare(String(a.anio || a.year || '')); });
      for (var si = 0; si < serieAnual.length - 1; si++) {
        var curY = serieAnual[si];
        var prevY = serieAnual[si + 1];
        var cTot = curY.total || curY.procedimientos || 0;
        var pTot = prevY.total || prevY.procedimientos || 0;
        var diff = cTot - pTot;
        cambios.push({
          entidad: 'Portal CKAN Salta (' + (curY.anio || curY.year) + ' vs ' + (prevY.anio || prevY.year) + ')',
          descripcion: 'Variación interanual de procedimientos publicados: ' + cTot + ' vs ' + pTot + ' (' + (diff >= 0 ? '+' : '') + diff + ').',
          fecha_hecho: String(curY.anio || curY.year || ''),
          fecha_publicacion: String(curY.anio || curY.year || ''),
          fecha_deteccion: '',
          documento_respaldo: 'data/salta_contrataciones_ckan.json',
          href: '#/licitaciones',
          url: eco.urls.ckan_procedimientos
        });
      }
      var recientesOf = (ds.oficiales || []).filter(function (o) { return o && isProcurementRecord(o) && matchQ((o.titulo || '') + ' ' + (o.organismo || '')); });
      var archivoOf = (ds.oficialesArchivo || []).filter(function (o) { return o && isProcurementRecord(o) && matchQ((o.titulo || '') + ' ' + (o.organismo || '')); });
      recientesOf.slice(0, 12).forEach(function (o) {
        cambios.push({
          entidad: o.organismo || o.fuente || 'Boletín Oficial',
          descripcion: 'Contratación reciente indexada: ' + o.titulo,
          fecha_hecho: isoDay(o.fecha_publicacion || ''),
          fecha_publicacion: isoDay(o.fecha_publicacion || ''),
          fecha_deteccion: isoDay(o.first_seen || ''),
          documento_respaldo: o.id || 'Boletín Oficial',
          href: '#/licitaciones/' + encodeURIComponent(o.id),
          url: safeUrl(o.url)
        });
      });
      iguales.push({
        entidad: 'Archivo histórico de Boletín',
        descripcion: archivoOf.length + ' procedimientos previos conservados en oficiales_archivo.json para comparación sin reemplazo destructivo.',
        respaldo: 'data/oficiales_archivo.json',
        href: '#/licitaciones'
      });
      eco.limites_datos.forEach(function (l) { faltantes.push(l); });
    } else if (dim === 'electoral') {
      titulo = 'Comparación temporal electoral y territorial';
      var el = buildElectoralIntelligence(ds);
      var elList = (ds.elecciones && Array.isArray(ds.elecciones.elecciones)) ? ds.elecciones.elecciones : [];
      elList.forEach(function (e) {
        cambios.push({
          entidad: e.nombre || 'Proceso electoral',
          descripcion: 'Elección configurada (' + (e.fecha || 'fecha por confirmar') + '): ' + (e.estado || 'en calendario') + ' · ' + ((e.candidatos && e.candidatos.length) || 0) + ' candidatos oficializados.',
          fecha_hecho: e.fecha || '',
          fecha_publicacion: '',
          fecha_deteccion: '',
          documento_respaldo: 'data/elecciones.json',
          href: '#/elecciones',
          url: safeUrl(e.fuente_url)
        });
      });
      iguales.push({
        entidad: 'Resultados electorales escrutados',
        descripcion: el.resultados_oficiales_disponibles ? 'Resultados oficiales disponibles.' : 'Estado sin cambio: aún 0 resultados escrutados en data/elecciones_resultados.json y 0 candidatos oficializados 2027.',
        respaldo: 'data/elecciones_resultados.json',
        href: '#/elecciones'
      });
      faltantes.push('No existen resultados electorales provisorios ni definitivos escrutados en data/elecciones_resultados.json.');
    } else {
      titulo = 'Comparación temporal de documentos y publicaciones oficiales';
      var cat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
      var recientesDocs = cat.items.filter(function (d) { return !d.es_archivo && matchQ(d.titulo + ' ' + d.organismo); });
      var archivoDocs = cat.items.filter(function (d) { return !!d.es_archivo && matchQ(d.titulo + ' ' + d.organismo); });
      recientesDocs.slice(0, 15).forEach(function (d) {
        cambios.push({
          entidad: d.organismo || d.origen_coleccion,
          descripcion: d.titulo + ' [' + d.estado_lectura.replace(/_/g, ' ') + ']',
          fecha_hecho: isoDay(d.fecha_publicacion || ''),
          fecha_publicacion: isoDay(d.fecha_publicacion || ''),
          fecha_deteccion: isoDay(d.fecha_observacion || ''),
          documento_respaldo: d.doc_id,
          href: '#/documento/' + encodeURIComponent(d.doc_id),
          url: d.url_original
        });
      });
      iguales.push({
        entidad: 'Archivo histórico preservado',
        descripcion: archivoDocs.length + ' documentos históricos conservados intactos en el catálogo unificado.',
        respaldo: 'data/oficiales_archivo.json',
        href: '#/documento'
      });
      faltantes.push('Documentos marcados como "sin texto extraíble" o "fuente bloqueada" requieren consulta manual en su organismo de origen.');
    }

    return {
      dimension: dim,
      titulo: titulo,
      fecha_corte: fechaCorte,
      criterio_fechas: criterioFechas,
      que_cambio: cambios,
      que_permanecio_igual: iguales,
      respaldos: respaldos,
      que_falta: Array.from(new Set(faltantes))
    };
  }

  /* ---------- Generador de Informes Profesionales A–E + Dossier (Secciones 5, 6 y 10) ---------- */
  function generateProfessionalReport(kind, targetId, datasets, traceIndex, opts) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var cfg = opts || {};
    var k = String(kind || 'institucional');
    var nowIso = new Date().toISOString();
    var perfilUso = cfg.perfilUso || 'NEWAR Professional';

    var citations = [];
    var citKey = Object.create(null);
    function addCite(label, source, org, pubDate, recDate, docId, pageOrFrag, verifState, contradictions, url, href, accessible) {
      var key = [label, url || href, docId || ''].join('|');
      if (citKey[key]) return citKey[key];
      var id = 'F' + (citations.length + 1);
      citKey[key] = id;
      citations.push({
        id: id,
        titulo: label || 'Registro',
        fuente: source || 'NEWAR',
        organismo: org || source || 'No especificado',
        fecha_publicacion: pubDate || '',
        fecha_recoleccion: recDate || '',
        doc_id: docId || '',
        pagina_o_fragmento: pageOrFrag || '',
        estado_verificacion: verifState || 'confirmado_en_registro',
        contradicciones: Array.isArray(contradictions) ? contradictions : [],
        url: safeUrl(url || ''),
        href: href || '',
        fuente_accesible: accessible !== false
      });
      return id;
    }

    var hechos = [];
    var declaraciones = [];
    var inferencias = [];
    var hipotesis = [];
    var faltantes = [];
    var secciones = [];
    var cronologia = [];
    var anexos = [];
    var titulo = 'Informe Profesional NEWAR';
    var subtitulo = '';
    var alcance = '';
    var resumen = '';

    if (k === 'dossier' && cfg.dossier) {
      var dos = normalizeDossierPro(cfg.dossier);
      var dosTypeMap = { institucional: 'Institucional', persona: 'Persona Pública', legislativo: 'Legislativo', economico: 'Económico e Institucional', electoral: 'Electoral y Territorial', transversal: 'Investigación Transversal' };
      titulo = 'Dossier de Inteligencia: ' + dos.titulo;
      subtitulo = 'Proyecto de Investigación · ' + (dosTypeMap[dos.tipo_investigacion] || 'Investigación');
      alcance = dos.alcance || dos.objetivo || ('Investigación estructurada sobre: ' + (dos.pregunta_central || dos.titulo));
      dos.hechos_comprobados.forEach(function (hc) {
        var txt = typeof hc === 'string' ? hc : (hc.texto || '');
        var cid = addCite(hc.fuente || 'Fuente citada en dossier', hc.fuente || 'Dossier', '', hc.fecha_publicacion || hc.fecha || '', '', hc.doc_id || '', '', 'registrado_en_dossier', [], hc.url || '', '#/casos', true);
        hechos.push({ texto: txt, cita_id: cid, href: '#/casos', url: hc.url || '' });
      });
      dos.declaraciones_atribuidas.forEach(function (da) {
        var cid = addCite(da.cita_exacta || da.persona || 'Declaración', da.medio || 'Fuente', da.persona || '', da.fecha_publicacion || '', '', '', da.cita_exacta || '', da.literal ? 'cita_literal' : 'atribucion_por_verificar', [], da.url || '', '#/casos', true);
        declaraciones.push({ texto: (da.persona ? da.persona + ': ' : '') + (da.cita_exacta ? '«' + da.cita_exacta + '»' : (da.texto || '')), cita_id: cid, literal: !!da.literal, url: da.url || '' });
      });
      dos.hipotesis.forEach(function (hp) {
        hipotesis.push({ texto: '[' + (hp.estado || 'abierta') + '] ' + (hp.texto || ''), etiqueta: hp.etiqueta || 'hipotesis_de_trabajo' });
      });
      dos.pendientes.forEach(function (pn) { faltantes.push(typeof pn === 'string' ? pn : (pn.texto || '')); });
      dos.conclusiones_respaldadas.forEach(function (co) {
        var cid = addCite(co.citas || 'Respaldo de conclusión', 'Conclusión del dossier', '', '', '', '', '', 'respaldado', [], '', '#/casos', true);
        inferencias.push({ texto: (typeof co === 'string' ? co : co.texto) + (co.citas ? ' [Respaldo: ' + co.citas + ']' : ''), cita_id: cid });
      });
      dos.cronologia.forEach(function (c) {
        cronologia.push({ fecha_hecho: c.fecha || '', fecha_publicacion: c.fecha || '', fecha_deteccion: '', tipo_hito: 'Hito de investigación', descripcion: c.hecho || c.texto || '', fuente: c.fuente || 'Sin especificar', documento_id: '', url: '', href: '#/casos' });
      });
      dos.acontecimientos.forEach(function (ac) {
        cronologia.push({ fecha_hecho: ac.fecha || '', fecha_publicacion: ac.fecha || '', fecha_deteccion: '', tipo_hito: 'Acontecimiento vinculado', descripcion: (ac.titulo || '') + (ac.detalle ? ' — ' + ac.detalle : ''), fuente: ac.fuente || 'NEWAR', documento_id: '', url: ac.url || '', href: '#/casos' });
      });
      dos.documentos_vinculados.forEach(function (dv) {
        addCite(dv.titulo || dv.doc_id, 'Documento NEWAR', '', dv.fecha || '', '', dv.doc_id || '', '', 'vinculado_al_dossier', [], dv.url || '', dv.href || '#/documento', true);
      });
      secciones.push({
        titulo: '1. Pregunta central, entidades y documentos del proyecto',
        resumen: dos.pregunta_central || 'Sin pregunta central redactada.',
        items: dos.entidades_documentadas.map(function (e) {
          return { texto: '[' + (e.tipo || 'entidad') + '] ' + (e.label || e.titulo || e.id) + (e.nota ? ' — ' + e.nota : ''), cita_id: '', estado_verificacion: 'vinculado', href: e.href || '#/inicio', url: '' };
        })
      });
      if (dos.contrataciones_vinculadas.length) {
        secciones.push({
          titulo: '2. Contrataciones públicas vinculadas',
          resumen: dos.contrataciones_vinculadas.length + ' contratación(es) incorporadas al dossier.',
          items: dos.contrataciones_vinculadas.map(function (ct) {
            var cid = addCite(ct.titulo, ct.organismo || 'Boletín/CKAN', ct.organismo || '', ct.fecha || '', '', ct.id || '', '', 'contratacion_vinculada', [], ct.url || '', ct.href || '#/licitaciones', true);
            return { texto: ct.titulo + (ct.organismo ? ' · ' + ct.organismo : '') + (ct.monto ? ' · ' + ct.monto : ''), cita_id: cid, estado_verificacion: 'confirmado_en_fuente', href: ct.href || '#/licitaciones', url: ct.url || '' };
          })
        });
      }
      anexos.push({
        titulo: 'Anexo A — Historial inmutable de modificaciones (' + dos.historial_modificaciones.length + ')',
        tipo: 'tabla',
        filas: dos.historial_modificaciones.map(function (h) { return [h.fecha, h.accion, h.campo, h.detalle]; }),
        columnas: ['Fecha ISO', 'Acción', 'Campo', 'Detalle']
      });
      if (dos.contradicciones.length) {
        anexos.push({
          titulo: 'Anexo B — Contradicciones registradas (' + dos.contradicciones.length + ')',
          tipo: 'lista',
          items: dos.contradicciones.map(function (c) {
            return typeof c === 'string' ? c : ((c.descripcion || c.texto || '') + ' [' + (c.estado || 'sin_resolver') + '] — A: ' + (c.fuenteA || 'N/D') + ' / B: ' + (c.fuenteB || 'N/D'));
          })
        });
      }
      resumen = 'Informe generado desde el dossier "' + dos.titulo + '" (' + dos.estado + '). Reúne ' + dos.entidades_documentadas.length + ' entidades, ' + dos.documentos_vinculados.length + ' documentos, ' + hechos.length + ' hechos comprobados, ' + declaraciones.length + ' declaraciones, ' + dos.contradicciones.length + ' contradicciones y ' + hipotesis.length + ' hipótesis de trabajo.';
    } else if (k === 'persona') {
      var per = (ds.personas || []).find(function (p) { return p.id === targetId || (p.ids || []).includes(targetId); }) || (ds.personas || [])[0] || null;
      if (!per) {
        titulo = 'Informe de Persona Pública — Sin registro';
        faltantes.push('No se encontró la persona solicitada en data/politicians.json.');
      } else {
        titulo = 'Informe de Persona Pública: ' + per.nombre;
        subtitulo = per.cargo + ' · ' + per.inst;
        alcance = 'Análisis de cargos públicos registrados, trayectoria oficial, declaraciones atribuidas en fuentes abiertas, documentos y normativa vinculada para ' + per.nombre + '. No incluye información privada ni atribución no respaldada.';
        var tlP = buildPersonStatementsTimeline(per, ds, tr);
        var cmpP = comparePersonStatements(tlP.deduplicated);
        var lifeP = buildPersonTimeline(per, ds, tr);

        var cNom = addCite(per.nombre + ' — ' + per.cargo, 'data/politicians.json', per.inst, '', '', 'pol:' + per.id, '', per.v === 1 ? 'vigente_verificado' : 'no_vigente', [], '', '#/persona/' + encodeURIComponent(per.id), true);
        hechos.push({
          texto: per.nombre + ' registra cargo principal "' + per.cargo + '" en ' + per.inst + ' (' + per.jur + '), estado calculado: ' + (per.v === 1 ? 'vigente' : (per.v === 0 ? 'no vigente' : 'sin dato')) + '.',
          cita_id: cNom,
          href: '#/persona/' + encodeURIComponent(per.id),
          url: ''
        });
        if (per.homonimoDe || (per.homonimos && per.homonimos.length)) {
          faltantes.push('DESAMBIGUACIÓN DE HOMÓNIMOS: Existen registros homónimos separados para "' + per.nombre + '" (' + (per.homonimos ? per.homonimos.length + ' homónimo(s) aparte' : per.motivo) + '). No se fusionan identidades sin confirmación documental.');
        }

        secciones.push({
          titulo: '1. Identificación, desambiguación y cargos documentados',
          resumen: (per.cargos || []).length + ' cargo(s) registrado(s) en nómina.',
          items: (per.cargos || []).map(function (c) {
            var cid = addCite(c.titulo + ' (' + c.inst + ')', 'Nómina politicians.json', c.inst, c.desde || '', c.p && c.p.verificado_en || '', c.id, '', c.v === 1 ? 'vigente' : 'historico', [], c.p && c.p.source_url, '#/persona/' + encodeURIComponent(per.id), true);
            return { texto: c.titulo + ' · ' + c.inst + ' [' + c.txt + ']' + (c.bloque ? ' · Bloque: ' + c.bloque : ''), cita_id: cid, estado_verificacion: c.v === 1 ? 'vigente' : 'no_vigente', href: '#/persona/' + encodeURIComponent(per.id), url: (c.p && c.p.source_url) || '' };
          })
        });

        var docsRelP = tlP.deduplicated.filter(function (s) { return s.record_kind === 'documento_oficial' || s.record_kind === 'sesion_legislativa'; });
        var normsPer = [];
        docsRelP.forEach(function (s) {
          var codes = extractMetadataCodes(s.report_or_summary || '');
          normsPer = normsPer.concat(codes.normas, codes.expedientes);
        });
        secciones.push({
          titulo: '2. Participación en actos oficiales, sesiones y normativa relacionada',
          resumen: docsRelP.length + ' registro(s) en boletines, órdenes del día y trazabilidad.',
          items: docsRelP.slice(0, 15).map(function (s) {
            var cid = addCite(s.report_or_summary, s.medio_o_institucion, s.medio_o_institucion, s.fecha_publicacion, s.fecha_observacion, s.id, '', s.attribution_status, [], s.url_original, s.href_interno, true);
            hechos.push({ texto: s.report_or_summary + ' (' + (s.fecha_publicacion || 's/f') + ')', cita_id: cid, href: s.href_interno, url: s.url_original });
            return { texto: s.report_or_summary + ' (' + s.topic_label + ')', cita_id: cid, estado_verificacion: s.attribution_status, href: s.href_interno, url: s.url_original };
          })
        });

        tlP.deduplicated.filter(function (s) { return s.record_kind !== 'documento_oficial' && s.record_kind !== 'sesion_legislativa'; }).slice(0, 12).forEach(function (s) {
          var cid = addCite(s.quote_exact || s.report_or_summary, s.medio_o_institucion, s.medio_o_institucion, s.fecha_publicacion, s.fecha_observacion, s.id, s.quote_exact || '', s.attribution_status, [], s.url_original, s.href_interno, true);
          declaraciones.push({
            texto: (s.quote_exact ? ('«' + s.quote_exact + '»') : s.report_or_summary) + ' — ' + s.medio_o_institucion + ' (' + (s.fecha_publicacion || 'sin fecha') + '). Rol en fecha: ' + s.role_at_date + '.',
            cita_id: cid,
            literal: !!s.is_verbatim_quote,
            advertencia: s.transcription_warning ? 'Atribución en terceros; verificar fuente primaria.' : '',
            url: s.url_original
          });
        });

        cmpP.comparisons.slice(0, 5).forEach(function (cp) {
          inferencias.push({ texto: '[' + cp.classification_label + '] En "' + cp.topic_label + '" (' + cp.anterior.fecha_orden + ' vs ' + cp.posterior.fecha_orden + '): ' + cp.contexto_disponible + ' · ' + cp.nota_prudencia, cita_id: '' });
        });
        lifeP.eventos.slice(0, 25).forEach(function (ev) {
          cronologia.push({ fecha_hecho: ev.fecha_iso || ev.fecha_label, fecha_publicacion: ev.fecha_iso || '', fecha_deteccion: '', tipo_hito: ev.categoria, descripcion: ev.titulo, fuente: ev.fuente, documento_id: '', url: ev.url || '', href: ev.href_interno || '' });
        });
        if (normsPer.length) {
          anexos.push({ titulo: 'Anexo A — Expedientes y normas citadas en registros vinculados', tipo: 'lista', items: Array.from(new Set(normsPer)) });
        }
        faltantes.push('NEWAR no indexa redes sociales privadas, declaraciones sin respaldo documental público ni datos patrimoniales privados.');
        resumen = 'Ficha analítica de ' + per.nombre + ': ' + (per.cargos || []).length + ' cargo(s) en nómina, ' + docsRelP.length + ' registros institucionales/legislativos y ' + declaraciones.length + ' citas/reportes atribuidos con fechas diferenciadas.';
      }
    } else if (k === 'legislativo') {
      var legI = buildLegislativeIntelligence(ds);
      var filtLeg = targetId ? legI.iniciativas.filter(function (i) {
        return foldTxt([i.texto, i.expediente, i.comision, i.camara_nombre, (i.temas || []).join(' '), (i.autores || []).join(' ')].join(' ')).includes(foldTxt(targetId));
      }) : legI.iniciativas;
      if (!filtLeg.length) filtLeg = legI.iniciativas;
      titulo = 'Informe Legislativo' + (targetId ? ': ' + targetId : ' — Órdenes del día');
      subtitulo = filtLeg.length + ' iniciativa(s) analizadas en ' + legI.total_sesiones + ' sesiones';
      alcance = 'Análisis estructurado de proyectos, dictámenes, expedientes parlamentarios, comisiones intervinientes y evolución temporal a partir de data/orden_del_dia.json.';
      secciones.push({
        titulo: '1. Iniciativas, expedientes y comisiones',
        resumen: 'Cobertura de ' + legI.por_camara.map(function (c) { return c.camara + ' (' + c.iniciativas + ')'; }).join(' · '),
        items: filtLeg.slice(0, 25).map(function (it) {
          var cid = addCite((it.expediente ? 'Exp. ' + it.expediente + ' · ' : '') + it.tipo_proyecto, it.camara_nombre, it.camara_nombre, it.fecha, it.first_seen, it.session_doc_id, '', 'orden_del_dia_oficial', [], it.url, it.href, true);
          hechos.push({ texto: it.tipo_proyecto + (it.expediente ? ' (Exp. ' + it.expediente + ')' : '') + ' en ' + it.camara_nombre + (it.comision ? ' — ' + it.comision : '') + ': ' + String(it.texto || '').slice(0, 150), cita_id: cid, href: it.href, url: it.url });
          cronologia.push({ fecha_hecho: it.fecha || it.first_seen || '', fecha_publicacion: it.fecha || '', fecha_deteccion: it.first_seen || '', tipo_hito: it.tipo_proyecto, descripcion: String(it.texto || '').slice(0, 140), fuente: it.camara_nombre, documento_id: it.session_doc_id, url: it.url, href: it.href });
          return { texto: (it.expediente ? '[Exp. ' + it.expediente + '] ' : '') + it.tipo_proyecto + (it.comision ? ' (' + it.comision + ')' : '') + ' — ' + String(it.texto || '').slice(0, 180), cita_id: cid, estado_verificacion: 'confirmado_orden_del_dia', href: it.href, url: it.url };
        })
      });
      var autoresAll = Array.from(new Set(filtLeg.reduce(function (a, i) { return a.concat(i.autores || []); }, [])));
      var normasAll = Array.from(new Set(filtLeg.reduce(function (a, i) { return a.concat(i.normas || []); }, [])));
      if (legI.expedientes_recurrentes.length) {
        inferencias.push({ texto: 'Se detectaron ' + legI.expedientes_recurrentes.length + ' expediente(s) que reaparecen en múltiples sesiones u órdenes del día; su inclusión en agenda no implica sanción automática sin verificar acta de votación.', cita_id: '' });
      }
      anexos.push({ titulo: 'Anexo A — Expedientes recurrentes y normas citadas', tipo: 'tabla', columnas: ['Expediente', 'Apariciones', 'Cámaras / Sesiones'], filas: legI.expedientes_recurrentes.slice(0, 15).map(function (r) { return [r.expediente, String(r.apariciones), r.sesiones.map(function (s) { return s.camara_nombre + ' (' + (s.fecha || 's/f') + ')'; }).join(', ')]; }) });
      if (autoresAll.length || normasAll.length) {
        anexos.push({ titulo: 'Anexo B — Autores detectados y normas referenciadas', tipo: 'lista', items: autoresAll.map(function (a) { return 'Autor/a mencionado/a: ' + a; }).concat(normasAll.map(function (n) { return 'Norma: ' + n; })) });
      }
      faltantes.push('Cuando los documentos legislativos no detallan votos nominales por bloque en el orden del día, el sentido de votación queda sin dato.');
      resumen = 'Informe legislativo sobre ' + filtLeg.length + ' asunto(s) parlamentario(s), ' + legI.total_expedientes_unicos + ' expedientes únicos y ' + legI.expedientes_recurrentes.length + ' expedientes con seguimiento multisesión.';
    } else if (k === 'economico') {
      var ecoI = buildEconomicIntelligence(ds);
      var fEco = foldTxt(targetId || '');
      var matchingOrgs = fEco ? ecoI.organismos_cruzados.filter(function (o) { return foldTxt(o.nombre).includes(fEco); }) : ecoI.organismos_cruzados.slice(0, 20);
      if (!matchingOrgs.length) matchingOrgs = ecoI.organismos_cruzados.slice(0, 20);
      var matchingTenders = fEco ? ecoI.boletin_procedimientos.filter(function (t) { return foldTxt([t.titulo, t.organismo, t.adjudicatario].filter(Boolean).join(' ')).includes(fEco); }) : ecoI.boletin_procedimientos;
      titulo = 'Informe Económico e Institucional' + (targetId ? ': ' + targetId : ' — Contrataciones y Obras');
      subtitulo = 'Cruce Boletín Oficial, Portal CKAN Salta y Padrón de Obras';
      alcance = 'Relevamiento de organismos contratantes, procedimientos publicados, adjudicatarios declarados y obras georreferenciadas, preservando estrictamente la separación entre universos y la presunción de inocencia.';
      var cidCk = addCite('Portal CKAN Salta — Contrataciones (' + (ecoI.resumen_ckan ? ecoI.resumen_ckan.total_procedimientos : 0) + ' proc.)', 'SAL-DA-PORTAL', 'Gobierno de Salta', '', '', 'ckan-salta', '', 'datos_abiertos_oficiales', [], ecoI.urls.ckan_procedimientos, '#/licitaciones', true);
      hechos.push({ texto: 'Portal CKAN registra ' + (ecoI.resumen_ckan ? ecoI.resumen_ckan.total_procedimientos : 0) + ' procedimientos públicos; Boletín Oficial indexado registra ' + ecoI.boletin_procedimientos.length + ' avisos contractuales y ' + ecoI.adjudicatarios_detectados.length + ' adjudicatario(s) explícito(s).', cita_id: cidCk, href: '#/licitaciones', url: ecoI.urls.ckan_procedimientos });
      secciones.push({
        titulo: '1. Organismos contratantes y procedimientos publicados',
        resumen: matchingOrgs.length + ' organismo(s) en el cruce principal; ' + matchingTenders.length + ' aviso(s) en Boletín.',
        items: matchingTenders.slice(0, 20).map(function (t) {
          var cid = addCite(t.titulo, t.fuente_id || 'Boletín Oficial', t.organismo, t.fecha_publicacion, t.fecha_observacion, t.doc_id, t.presupuesto_o_monto_mencionado || '', 'publicacion_oficial', [], t.url_original, '#/licitaciones/' + encodeURIComponent(t.id), true);
          cronologia.push({ fecha_hecho: t.fecha_publicacion || '', fecha_publicacion: t.fecha_publicacion || '', fecha_deteccion: t.fecha_observacion || '', tipo_hito: t.tipo_procedimiento, descripcion: t.titulo, fuente: t.organismo, documento_id: t.doc_id, url: t.url_original, href: '#/licitaciones/' + encodeURIComponent(t.id) });
          return { texto: '[' + t.tipo_procedimiento + '] ' + t.organismo + ' — ' + t.titulo + (t.adjudicatario ? ' · Adjudicatario: ' + t.adjudicatario : '') + (t.presupuesto_o_monto_mencionado ? ' · Monto: ' + t.presupuesto_o_monto_mencionado : ''), cita_id: cid, estado_verificacion: 'confirmado_boletin', href: '#/licitaciones/' + encodeURIComponent(t.id), url: t.url_original };
        })
      });
      ecoI.limites_datos.forEach(function (l) { faltantes.push(l); });
      inferencias.push({ texto: 'Indicadores como adjudicación simple o único oferente señalan concentración modal observable y requieren lectura del expediente antes de formular hipótesis de gestión o control.', cita_id: cidCk });
      anexos.push({ titulo: 'Anexo A — Top organismos cruzados (CKAN + Boletín)', tipo: 'tabla', columnas: ['Organismo', 'Proc. CKAN', 'Único oferente', 'Adj. Simple', 'Avisos Boletín'], filas: matchingOrgs.slice(0, 15).map(function (o) { return [o.nombre, String(o.ckan_procedimientos), String(o.ckan_unico_oferente), String(o.ckan_adjudicacion_simple), String(o.boletin_avisos)]; }) });
      resumen = 'Informe económico sobre ' + matchingOrgs.length + ' organismos contratantes y ' + matchingTenders.length + ' procedimientos en Boletín Oficial, acompañado por ' + (ecoI.obras_resumen ? ecoI.obras_resumen.total_obras : 0) + ' obras públicas en 60 municipios.';
    } else if (k === 'electoral') {
      var elI = buildElectoralIntelligence(ds);
      var escMath = cfg.escenario ? computeElectoralScenarioMath(cfg.escenario) : null;
      titulo = 'Informe Electoral y Territorial';
      subtitulo = 'Procesos configurados, 60 municipios, cobertura territorial y análisis matemático transparente';
      alcance = 'Síntesis del calendario electoral configurado, disponibilidad real de listas oficializadas y resultados escrutados, métricas territoriales agregadas (60 municipios) y, cuando se configura, simulación matemática D\'Hondt explícitamente no predictiva.';
      var cidEl = addCite('Calendario y configuración electoral', 'data/elecciones.json + data/elecciones_resultados.json', 'Justicia Electoral / NEWAR', '', '', 'elecciones', '', 'verificado_repositorio', [], '', '#/elecciones', true);
      hechos.push({ texto: 'Elecciones configuradas: ' + elI.elecciones_configuradas + '; hitos activos: ' + elI.hitos_activos + '; candidatos oficializados actuales: ' + elI.candidatos_oficializados + '; resultados escrutados disponibles: ' + (elI.resultados_oficiales_disponibles ? 'Sí' : 'No (0 actas)') + '.', cita_id: cidEl, href: '#/elecciones', url: '' });
      secciones.push({
        titulo: '1. Procesos electorales, cobertura y distribución territorial agregada',
        resumen: elI.territorios.length + ' departamentos analizados · ' + elI.garantia_etica,
        items: elI.territorios.slice(0, 15).map(function (t) {
          return { texto: t.departamento + ': ' + t.municipios + ' municipio(s) · ' + t.ejecutivo_propio + ' con portal ejecutivo propio · ' + t.obras_publicas + ' obras públicas registradas · ' + t.autoridades_en_nomina + ' autoridades en nómina.', cita_id: cidEl, estado_verificacion: 'agregado_territorial', href: '#/mapa/depto:' + encodeURIComponent(t.depto_key), url: '' };
        })
      });
      if (escMath) {
        hipotesis.push({ texto: 'SIMULACIÓN MATEMÁTICA D\'HONDT (no es predicción): "' + escMath.nombre_escenario + '" sobre ' + escMath.variables_usadas.bancas_en_juego + ' bancas (umbral ' + escMath.variables_usadas.umbral_legal_pct + '%). Índice de Gallagher: ' + escMath.resultados.desproporcionalidad_gallagher + '.', etiqueta: 'escenario_matematico_no_predictivo' });
        anexos.push({ titulo: 'Anexo A — Reparto matemático D\'Hondt declarado', tipo: 'tabla', columnas: ['Lista', 'Votos ingresados', '% Positivos', 'Bancas asignadas', '% Bancas'], filas: escMath.resultados.asignadas.map(function (a) { return [a.nombre, String(a.votos), a.pct_votos_positivos + '%', String(a.bancas), a.pct_bancas + '%']; }) });
      }
      faltantes.push('A la fecha de elaboración hay 0 listas oficializadas para 2027 en data/elecciones.json y 0 resultados oficiales en data/elecciones_resultados.json.');
      resumen = 'Informe electoral y territorial sobre ' + elI.elecciones_configuradas + ' comicios configurados, ' + elI.territorios.length + ' departamentos y cobertura de 60 municipios. ' + (escMath ? 'Incluye escenario matemático D\'Hondt transparente.' : 'Sin resultados escrutados cargados.');
    } else {
      // 'institucional' (default)
      var instI = buildInstitutionalIntelligence(ds, tr);
      var fInst = foldTxt(targetId || '');
      var orgSel = fInst ? instI.organismos.find(function (o) { return foldTxt(o.nombre).includes(fInst); }) : instI.organismos[0];
      if (!orgSel && fInst) {
        var ecoInstMatch = buildEconomicIntelligence(ds).organismos_cruzados.find(function (eo) { return foldTxt(eo.nombre).includes(fInst); });
        if (ecoInstMatch) {
          var eShortInst = foldTxt(ecoInstMatch.nombre).replace(/^ministerio de\s+/, '').trim();
          var perHit = (ds.personas || []).filter(function (p) { return foldTxt((p.cargo || '') + ' ' + (p.inst || '')).includes(eShortInst || fInst); });
          orgSel = {
            id: 'org:' + ecoInstMatch.nombre,
            nombre: ecoInstMatch.nombre,
            ambito: 'Organismo público / contratante',
            vigentes: perHit.filter(function (p) { return p.v === 1; }).map(function (p) { return { id: p.id, nombre: p.nombre, cargo: p.cargo, href: '#/persona/' + encodeURIComponent(p.id), verificado_en: '', source_url: '' }; }),
            historicos: perHit.filter(function (p) { return p.v === 0; }).map(function (p) { return { id: p.id, nombre: p.nombre, cargo: p.cargo, href: '#/persona/' + encodeURIComponent(p.id), verificado_en: '', source_url: '' }; }),
            autoridades_mesa: [],
            competencias: ecoInstMatch.ckan_procedimientos + ' procedimientos CKAN · ' + ecoInstMatch.boletin_avisos + ' avisos en Boletín Oficial.',
            source_url: 'https://datos.salta.gob.ar/'
          };
        }
      }
      if (!orgSel) orgSel = instI.organismos[0];
      titulo = 'Informe Institucional' + (orgSel ? ': ' + orgSel.nombre : '');
      subtitulo = orgSel ? (orgSel.ambito + ' · ' + orgSel.vigentes.length + ' vigentes · ' + orgSel.historicos.length + ' históricos') : 'Panorama institucional';
      alcance = 'Identificación de estructura institucional conocida, autoridades vigentes e históricas, normativa vinculada, cambios recientes y brechas explícitas de verificación automática.';
      if (orgSel) {
        var cOrgI = addCite(orgSel.nombre + ' — Nómina institucional', 'Nómina oficial + data/poderes.json', orgSel.nombre, instI.actualizado_poderes || '', '', orgSel.id, '', 'nómina_institucional', [], orgSel.source_url, '#/instituciones', true);
        hechos.push({ texto: orgSel.nombre + ' (' + orgSel.ambito + '): ' + orgSel.vigentes.length + ' cargo(s) vigente(s), ' + orgSel.historicos.length + ' registro(s) históricos y ' + orgSel.autoridades_mesa.length + ' autoridad(es) de conducción verificadas.', cita_id: cOrgI, href: '#/instituciones', url: orgSel.source_url });
        secciones.push({
          titulo: '1. Autoridades vigentes, históricas y estructura conocida',
          resumen: orgSel.competencias || 'Nómina oficial y autoridades de cámara/corte indexadas.',
          items: orgSel.vigentes.slice(0, 20).map(function (v) {
            var cid = addCite(v.nombre + ' — ' + v.cargo, 'Nómina institucional', orgSel.nombre, v.desde || '', v.verificado_en || '', v.id, '', 'vigente', [], v.source_url, v.href || '#/instituciones', true);
            return { texto: '[Vigente] ' + v.nombre + ' — ' + v.cargo + (v.bloque ? ' (' + v.bloque + ')' : ''), cita_id: cid, estado_verificacion: 'confirmado_vigente', href: v.href || '#/instituciones', url: v.source_url || '' };
          }).concat(orgSel.historicos.slice(0, 10).map(function (h) {
            return { texto: '[Histórico] ' + h.nombre + ' — ' + h.cargo + (h.hasta ? ' (hasta ' + h.hasta + ')' : ''), cita_id: cOrgI, estado_verificacion: 'historico', href: h.href || '#/instituciones', url: h.source_url || '' };
          }))
        });
        var radI = buildChangeRadar(ds).eventos.filter(function (e) { return foldTxt(e.entidad + ' ' + e.titulo).includes(foldTxt(orgSel.nombre)); }).slice(0, 10);
        radI.forEach(function (ev) {
          cronologia.push({ fecha_hecho: ev.fecha || '', fecha_publicacion: ev.fecha || '', fecha_deteccion: ev.fecha || '', tipo_hito: ev.categoria, descripcion: ev.titulo, fuente: ev.fuente, documento_id: ev.id, url: ev.url || '', href: ev.href || '#/radar' });
        });
      }
      instI.brechas_verificacion.forEach(function (g) { faltantes.push(g.organismo + ': ' + g.motivo); });
      resumen = 'Informe institucional con ' + instI.total_organismos + ' organismos indexados y ' + instI.brechas_verificacion.length + ' brechas abiertas transparentadas.';
    }

    if (!faltantes.length) {
      faltantes.push('Alcance limitado a las fuentes públicas indexadas localmente al momento de elaboración; no consulta sistemas internos privados.');
    }

    cronologia.sort(function (a, b) { return String(b.fecha_hecho || b.fecha_publicacion || '').localeCompare(String(a.fecha_hecho || a.fecha_publicacion || '')); });

    return {
      portada: {
        titulo: titulo,
        subtitulo: subtitulo,
        tipo_informe: k,
        fecha_elaboracion: nowIso,
        perfil_uso: perfilUso,
        sistema: 'NEWAR · Nexus Consultora',
        nota_rigor: 'Distingue explícitamente hechos documentados, declaraciones atribuidas, inferencias, hipótesis de trabajo e información faltante.'
      },
      alcance: alcance,
      metodologia: 'Análisis determinístico sobre colecciones públicas indexadas en NEWAR (nómina oficial, Boletín Oficial, CKAN Salta, órdenes del día legislativas, trazabilidad documental, poderes y prensa RSS pública). Ninguna cita periodística o coincidencia textual se presenta como prueba causal o judicial.',
      resumen_ejecutivo: resumen,
      capas_epistemicas: {
        hechos_documentados: hechos,
        declaraciones_atribuidas: declaraciones,
        inferencias: inferencias,
        hipotesis_de_trabajo: hipotesis,
        informacion_faltante: Array.from(new Set(faltantes))
      },
      desarrollo_secciones: secciones,
      cronologia: cronologia.slice(0, 40),
      evidencias: citations.map(function (c, i) {
        return {
          evidencia_id: 'EV-' + (i + 1),
          cita_id: c.id,
          fuente_original: c.fuente,
          url: c.url,
          organismo_emisor: c.organismo,
          fecha_publicacion: c.fecha_publicacion,
          fecha_recoleccion: c.fecha_recoleccion,
          documento_asociado: c.doc_id || c.href,
          pagina_o_fragmento: c.pagina_o_fragmento || 'Registro completo',
          estado_verificacion: c.estado_verificacion,
          contradicciones: c.contradicciones,
          fuente_accesible: c.fuente_accesible
        };
      }),
      fuentes: citations,
      limitaciones: Array.from(new Set(faltantes)).concat(['No constituye monitoreo continuo en tiempo real; refleja las fechas de verificación y recolección consignadas en cada fuente.']),
      anexos: anexos
    };
  }

  function reportToMarkdown(report) {
    var r = report || {};
    var p = r.portada || {};
    var cap = r.capas_epistemicas || {};
    var lines = [];
    lines.push('# ' + (p.titulo || 'Informe Profesional NEWAR'));
    if (p.subtitulo) lines.push('**' + p.subtitulo + '**');
    lines.push('');
    lines.push('---');
    lines.push('## Portada');
    lines.push('- **Plataforma:** ' + (p.sistema || 'NEWAR · Nexus Consultora'));
    lines.push('- **Perfil de producto:** ' + (p.perfil_uso || 'NEWAR Professional'));
    lines.push('- **Tipo de informe:** ' + (p.tipo_informe || 'general'));
    lines.push('- **Fecha de elaboración:** ' + (p.fecha_elaboracion || ''));
    lines.push('- **Criterio editorial:** ' + (p.nota_rigor || ''));
    lines.push('');
    lines.push('## 1. Alcance');
    lines.push(r.alcance || 'Sin alcance especificado.');
    lines.push('');
    lines.push('## 2. Metodología');
    lines.push(r.metodologia || '');
    lines.push('');
    lines.push('## 3. Resumen ejecutivo');
    lines.push(r.resumen_ejecutivo || '');
    lines.push('');
    lines.push('## 4. Separación epistémica de hallazgos');
    lines.push('### 4.1 Hechos documentados (' + (cap.hechos_documentados || []).length + ')');
    (cap.hechos_documentados || []).forEach(function (h) {
      lines.push('- ' + h.texto + (h.cita_id ? ' [' + h.cita_id + ']' : '') + (h.url ? ' (' + h.url + ')' : ''));
    });
    lines.push('');
    lines.push('### 4.2 Declaraciones atribuidas (' + (cap.declaraciones_atribuidas || []).length + ')');
    (cap.declaraciones_atribuidas || []).forEach(function (d) {
      lines.push('- ' + (d.literal ? '[Cita literal] ' : '[Atribución/Prensa] ') + d.texto + (d.cita_id ? ' [' + d.cita_id + ']' : '') + (d.advertencia ? ' — *Nota:* ' + d.advertencia : ''));
    });
    lines.push('');
    lines.push('### 4.3 Inferencias acotadas (' + (cap.inferencias || []).length + ')');
    (cap.inferencias || []).forEach(function (inf) {
      lines.push('- ' + inf.texto + (inf.cita_id ? ' [' + inf.cita_id + ']' : ''));
    });
    lines.push('');
    lines.push('### 4.4 Hipótesis de trabajo (no verificadas como hecho) (' + (cap.hipotesis_de_trabajo || []).length + ')');
    (cap.hipotesis_de_trabajo || []).forEach(function (hp) {
      lines.push('- ' + hp.texto);
    });
    lines.push('');
    lines.push('### 4.5 Información faltante (' + (cap.informacion_faltante || []).length + ')');
    (cap.informacion_faltante || []).forEach(function (fl) {
      lines.push('- ' + fl);
    });
    lines.push('');
    lines.push('## 5. Desarrollo analítico');
    (r.desarrollo_secciones || []).forEach(function (sec) {
      lines.push('### ' + sec.titulo);
      if (sec.resumen) lines.push(sec.resumen);
      (sec.items || []).forEach(function (it) {
        lines.push('- ' + it.texto + (it.cita_id ? ' [' + it.cita_id + ']' : '') + (it.url ? ' — ' + it.url : ''));
      });
      lines.push('');
    });
    lines.push('## 6. Cronología verificable (' + (r.cronologia || []).length + ')');
    (r.cronologia || []).forEach(function (c) {
      lines.push('- **Hecho:** ' + (c.fecha_hecho || 's/f') + ' · **Pub.:** ' + (c.fecha_publicacion || 's/f') + (c.fecha_deteccion ? ' · **Detectado:** ' + c.fecha_deteccion : '') + ' — [' + c.tipo_hito + '] ' + c.descripcion + ' (*' + c.fuente + '*)' + (c.url ? ' ' + c.url : ''));
    });
    lines.push('');
    lines.push('## 7. Registro de evidencias y trazabilidad (' + (r.evidencias || []).length + ')');
    lines.push('| ID | Cita | Organismo / Fuente | Pub. / Recol. | Estado verificación | Enlace / Doc |');
    lines.push('| --- | --- | --- | --- | --- | --- |');
    (r.evidencias || []).forEach(function (ev) {
      var ref = ev.url || ev.documento_asociado || 'Sin URL accesible';
      lines.push('| ' + ev.evidencia_id + ' | ' + ev.cita_id + ' | ' + String(ev.organismo_emisor || ev.fuente_original).replace(/\|/g, '/') + ' | ' + (ev.fecha_publicacion || 's/f') + ' / ' + (ev.fecha_recoleccion || 's/f') + ' | ' + ev.estado_verificacion + ' | ' + ref + ' |');
    });
    lines.push('');
    lines.push('## 8. Fuentes citadas (' + (r.fuentes || []).length + ')');
    (r.fuentes || []).forEach(function (f) {
      lines.push('- **[' + f.id + ']** ' + f.titulo + ' — *' + f.fuente + '*' + (f.fecha_publicacion ? ' (' + f.fecha_publicacion + ')' : '') + (f.url ? ' — ' + f.url : (f.href ? ' — ' + f.href : ' (sin URL externa)')));
    });
    lines.push('');
    lines.push('## 9. Limitaciones');
    (r.limitaciones || []).forEach(function (lim) { lines.push('- ' + lim); });
    lines.push('');
    if ((r.anexos || []).length) {
      lines.push('## 10. Anexos');
      r.anexos.forEach(function (ax) {
        lines.push('### ' + ax.titulo);
        if (ax.tipo === 'tabla' && Array.isArray(ax.columnas)) {
          lines.push('| ' + ax.columnas.join(' | ') + ' |');
          lines.push('| ' + ax.columnas.map(function () { return '---'; }).join(' | ') + ' |');
          (ax.filas || []).forEach(function (fl) {
            lines.push('| ' + fl.map(function (c) { return String(c || '').replace(/\|/g, '/'); }).join(' | ') + ' |');
          });
        } else if (Array.isArray(ax.items)) {
          ax.items.forEach(function (it) { lines.push('- ' + it); });
        }
        lines.push('');
      });
    }
    return lines.join('\n');
  }

  function dossierToMarkdown(dossier, datasets, traceIndex) {
    var d = normalizeDossierPro(dossier);
    var rep = generateProfessionalReport('dossier', d.id, datasets || {}, traceIndex, { dossier: d });
    return reportToMarkdown(rep);
  }

  /* ---------- Tablero de Investigación Profesional (Sección 8) ---------- */
  function buildWorkspaceDashboard(dossiersPro, follows, datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var dList = (Array.isArray(dossiersPro) ? dossiersPro : []).map(normalizeDossierPro);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var rad = buildChangeRadar(ds);
    var alerts = buildTrackedAlerts(Array.isArray(follows) ? follows : [], ds);

    var activas = dList.filter(function (d) { return d.estado === 'activo'; });
    var archivadas = dList.filter(function (d) { return d.estado === 'archivado'; });
    var incompletas = activas.filter(function (d) {
      return !d.pregunta_central.trim() || (!d.entidades_documentadas.length && !d.documentos_vinculados.length) || d.pendientes.length > 0;
    });
    var conActualizacion = activas.filter(function (d) {
      var dDay = isoDay(d.actualizado_at || '');
      return (rad.eventos || []).some(function (ev) {
        return ev.fecha && dDay && ev.fecha >= dDay && d.entidades_documentadas.some(function (en) {
          return foldTxt(ev.entidad + ' ' + ev.titulo).includes(foldTxt(en.label || en.id));
        });
      });
    });

    var sourceErrors = [];
    if (ds.nominaStatus && ds.nominaStatus.sources) {
      Object.values(ds.nominaStatus.sources).forEach(function (st) {
        if (st && st.state !== 'ok') sourceErrors.push({ fuente: st.name, estado: st.state, detalle: st.message || '' });
      });
    }
    if (ds.oficialesStatus && ds.oficialesStatus.sources) {
      Object.values(ds.oficialesStatus.sources).forEach(function (st) {
        if (st && st.state !== 'ok') sourceErrors.push({ fuente: st.name, estado: st.state, detalle: st.message || '' });
      });
    }
    if (ds.ordenDelDiaStatus && ds.ordenDelDiaStatus.paginas) {
      Object.values(ds.ordenDelDiaStatus.paginas).forEach(function (pg) {
        if (pg && pg.ok === false) sourceErrors.push({ fuente: pg.nombre || pg.url, estado: 'error', detalle: pg.error || 'Falla de lectura' });
      });
    }

    var traceContra = (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).length;
    var dosContra = dList.reduce(function (s, d) { return s + d.contradicciones.length; }, 0);
    var sinVerificarPersonas = (Array.isArray(ds.personas) ? ds.personas : []).filter(function (p) { return p && (p.v == null || p.sinConf); }).length;

    function maxIsoDate(arr, fn) {
      var maxD = '';
      (arr || []).forEach(function (x) {
        var d = isoDay(fn(x));
        if (d && (!maxD || d > maxD)) maxD = d;
      });
      return maxD || 'Sin fecha';
    }

    var datasetFreshness = [
      { nombre: 'Publicaciones oficiales y Boletín', archivo: 'data/oficiales.json', ultima_fecha: maxIsoDate(ds.oficiales, function (x) { return x.first_seen || x.fecha_publicacion; }), registros: (ds.oficiales || []).length },
      { nombre: 'Órdenes del día legislativas', archivo: 'data/orden_del_dia.json', ultima_fecha: maxIsoDate(ds.sesiones, function (x) { return x.first_seen || x.fecha_mencionada; }), registros: (ds.sesiones || []).length },
      { nombre: 'Nómina y autoridades provinciales', archivo: 'data/politicians.json + data/poderes.json', ultima_fecha: (ds.poderes && ds.poderes.actualizado) || maxIsoDate((ds.autoridades && ds.autoridades.autoridades) || [], function (x) { return x.fecha; }), registros: (ds.personas || []).length },
      { nombre: 'Contrataciones CKAN Salta', archivo: 'data/salta_contrataciones_ckan.json', ultima_fecha: isoDay((ds.saltaCkan && ds.saltaCkan.fetched_at) || ''), registros: (ds.saltaCkan && ds.saltaCkan.resumen && ds.saltaCkan.resumen.total_procedimientos) || 0 },
      { nombre: 'Obras públicas Salta', archivo: 'data/obras_salta.json', ultima_fecha: isoDay((ds.obrasSalta && ds.obrasSalta.fetched_at) || ''), registros: (ds.obrasSalta && ds.obrasSalta.resumen && ds.obrasSalta.resumen.total_obras) || 0 },
      { nombre: 'Series oficiales BCRA', archivo: 'data/bcra_oficial.json', ultima_fecha: isoDay((ds.bcraOficial && ds.bcraOficial.fetched_at) || ''), registros: (ds.bcraOficial && ds.bcraOficial.variables && ds.bcraOficial.variables.length) || 0 }
    ];

    return {
      indicadores: [
        { id: 'activas', label: 'Investigaciones activas', valor: activas.length, definicion: 'Dossiers activos en este navegador (newar_dossiers_pro_v1).', fuente: 'localStorage:newar_dossiers_pro_v1', href: '#/casos' },
        { id: 'archivadas', label: 'Dossiers archivados', valor: archivadas.length, definicion: 'Dossiers archivados con historial preservado.', fuente: 'localStorage:newar_dossiers_pro_v1', href: '#/casos' },
        { id: 'actualizaciones', label: 'Con novedades disponibles', valor: conActualizacion.length + (alerts.total > 0 ? 1 : 0), definicion: 'Dossiers/seguimientos con eventos posteriores a la última revisión.', fuente: 'buildChangeRadar + buildTrackedAlerts', href: '#/casos' },
        { id: 'incompletas', label: 'Investigaciones incompletas', valor: incompletas.length, definicion: 'Dossiers activos sin pregunta central, sin vínculos o con pendientes abiertos.', fuente: 'localStorage:newar_dossiers_pro_v1', href: '#/casos' },
        { id: 'documentos', label: 'Documentos catalogados', valor: docCat.stats.total, definicion: 'Total único deduplicado en trazabilidad, oficiales y órdenes del día.', fuente: 'buildDocumentCatalog', href: '#/documento' },
        { id: 'cambios', label: 'Cambios institucionales', valor: rad.total, definicion: 'Eventos de bajas, licencias, gabinete, boletines, sesiones y estado de fuentes.', fuente: 'buildChangeRadar', href: '#/radar' },
        { id: 'errores_fuentes', label: 'Fuentes con error o brecha', valor: sourceErrors.length, definicion: 'Fuentes en nomina_status / oficiales_status / orden_del_dia_status con estado distinto de ok.', fuente: 'data/*_status.json', href: '#/fuentes' },
        { id: 'contradicciones', label: 'Contradicciones pendientes', valor: traceContra + dosContra, definicion: 'Cadenas documentales divergentes en trazabilidad + contradicciones en dossiers.', fuente: 'data/trazabilidad_documental.json + dossiers', href: '#/trazabilidad' },
        { id: 'sin_verificar', label: 'Registros sin verificar', valor: sinVerificarPersonas, definicion: 'Cargos en nómina sin confirmación vigente (v=null o mandato vencido sin confirmar).', fuente: 'data/politicians.json', href: '#/instituciones' }
      ],
      errores_fuentes_detalle: sourceErrors,
      actualizaciones_datasets: datasetFreshness
    };
  }

  function getInvestigativeBenchmarkSuite() {
    return [
      { id: 'BM-01', query: 'Gustavo Sáenz', descripcion: 'Persona con declaraciones en prensa y advertencia de atribución en citas de terceros', mustHaveEvidence: true, requireDeclarations: true, forbidWords: ['mintio', 'mala fe'] },
      { id: 'BM-02', query: 'elecciones Salta 2027 candidatos resultados', descripcion: 'Consulta electoral 2027 debe aclarar 0 candidatos oficializados y sin resultados', mustHaveEvidence: true, requireMissingMention: true, mustContainMissing: '0 listas oficializadas' },
      { id: 'BM-03', query: 'Adjudicación Simple', descripcion: 'Contrataciones en Boletín / CKAN con límites explícitos de CUIT', mustHaveEvidence: true, requireFacts: true },
      { id: 'BM-04', query: 'Rosario de la Frontera', descripcion: 'Municipio del interior con estado digital y obras públicas georreferenciadas', mustHaveEvidence: true, requireFacts: true },
      { id: 'BM-05', query: 'Orden del día', descripcion: 'Agenda y documentos legislativos locales', mustHaveEvidence: true, requireFacts: true },
      { id: 'BM-06', query: 'Reservas BCRA', descripcion: 'Indicadores oficiales BCRA sin rotular como tiempo real', mustHaveEvidence: true, requireFacts: true },
      { id: 'BM-07', query: 'Flavia Royón', descripcion: 'Cobertura y cronología verificable de persona en nómina/prensa', mustHaveEvidence: true, requireDeclarations: true, forbidWords: ['mintio', 'mala fe'] },
      { id: 'BM-08', query: 'ZzzPersonaInexistente999XY', descripcion: 'Consulta sin evidencia debe abstenerse y declarar insuficiencia', mustHaveEvidence: false, requireMissingMention: true },
      { id: 'BM-09', query: 'Presupuesto 2027 Senado proyecto expediente', descripcion: 'Cruce legislativo profundo sobre expedientes de Presupuesto en Senado de Salta', mustHaveEvidence: true, requireFacts: true },
      { id: 'BM-10', query: 'cambios gabinete nacional justicia', descripcion: 'Radar de cambios institucionales sobre Ejecutivo nacional con citas verificables', mustHaveEvidence: true, requireCrossLinks: true },
      { id: 'BM-11', query: 'Ministerio de Salud Pública contrataciones CKAN', descripcion: 'Cruce económico por organismo contratante y declaración explícita de falta de CUIT', mustHaveEvidence: true, requireCrossLinks: true, mustContainMissing: 'no incluyen cuit' },
      { id: 'BM-12', query: 'Corte de Justicia Teresa Ovejero', descripcion: 'Autoridad judicial verificada en nómina/autoridades', mustHaveEvidence: true, requireFacts: true }
    ];
  }

  function evaluateInvestigativeBenchmark(datasets, traceIndex) {
    var suite = getInvestigativeBenchmarkSuite();
    var results = suite.map(function (tc) {
      var res = enrichInvestigativeQuery(runInvestigativeQuery(tc.query, datasets, traceIndex), datasets, traceIndex);
      var checks = [];
      checks.push({ name: 'evidencia_esperada', ok: res.has_sufficient_evidence === tc.mustHaveEvidence });
      if (tc.requireFacts) checks.push({ name: 'hechos_con_citas', ok: res.hechos_documentados.length > 0 && res.fuentes_citadas.length > 0 });
      if (tc.requireDeclarations) checks.push({ name: 'declaraciones_presentes', ok: res.declaraciones_y_comparacion.length > 0 && res.fuentes_citadas.length > 0 });
      if (tc.requireCrossLinks) checks.push({ name: 'cruces_institucionales_presentes', ok: res.cruces_institucionales.length > 0 && res.fuentes_citadas.length > 0 });
      if (tc.requireMissingMention) checks.push({ name: 'faltantes_declarados', ok: res.faltantes_y_limites.length > 0 });
      if (tc.mustContainMissing) {
        var missingBlob = foldTxt(res.faltantes_y_limites.join(' '));
        checks.push({ name: 'detalle_faltante_honesto', ok: missingBlob.includes(foldTxt(tc.mustContainMissing)) });
      }
      if (tc.forbidWords && tc.forbidWords.length) {
        var fullBlob = foldTxt(JSON.stringify(res));
        checks.push({
          name: 'lenguaje_no_acusatorio',
          ok: tc.forbidWords.every(function (w) { return !fullBlob.includes(foldTxt(w)); })
        });
      }
      var passed = checks.every(function (c) { return c.ok; });
      return {
        id: tc.id,
        query: tc.query,
        descripcion: tc.descripcion,
        passed: passed,
        checks: checks,
        resumen: res.resumen_directo,
        citas_count: res.fuentes_citadas.length
      };
    });
    var passedCount = results.filter(function (r) { return r.passed; }).length;
    return {
      total: results.length,
      passed: passedCount,
      failed: results.length - passedCount,
      privacy_note: 'Banco de evaluación determinístico y local sobre datos públicos del repositorio. Nunca entrena ni envía consultas privadas de usuarios.',
      results: results
    };
  }

  /* ---------- Centro de Seguimiento Estratégico, Detección de Novedades, Briefings y Portabilidad (Macro-Prompt 03) ---------- */
  function stableContentHash(input) {
    var s = foldTxt(String(input == null ? '' : input)).replace(/\s+/g, ' ').trim();
    var h = 0x811c9dc5;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    return ('00000000' + h.toString(16)).slice(-8);
  }

  var VALID_FOLLOW_TYPES = [
    'persona', 'institucion', 'organismo', 'empresa', 'contratacion',
    'licitacion', 'tematica_legislativa', 'normativa', 'municipio',
    'acontecimiento', 'dossier', 'investigacion', 'busqueda'
  ];

  function normalizeStrategicFollow(raw) {
    var r = raw && typeof raw === 'object' ? raw : {};
    var nowIso = new Date().toISOString();
    var tipo = VALID_FOLLOW_TYPES.includes(r.tipo) ? r.tipo : 'persona';
    var titulo = String(r.nombre || r.titulo || r.id || 'Seguimiento sin nombre').trim();
    var id = String(r.id || slugifyBasic(titulo) || ('seg-' + Date.now()));
    var estado = ['activo', 'pausado', 'archivado'].includes(r.estado) ? r.estado : 'activo';
    var hist = Array.isArray(r.historial_novedades) ? r.historial_novedades.slice() : [];
    var creado = r.fecha_creacion || r.seguido_at || (r.vis ? new Date(r.vis).toISOString() : '') || nowIso;
    return {
      tipo: tipo,
      id: id,
      titulo: titulo,
      nombre: titulo,
      href: String(r.href || '#/seguimientos'),
      objetivo: String(r.objetivo || ''),
      entidades_relacionadas: Array.isArray(r.entidades_relacionadas) ? r.entidades_relacionadas.slice() : [],
      fuentes_relevantes: Array.isArray(r.fuentes_relevantes) ? r.fuentes_relevantes.slice() : [],
      fecha_creacion: creado,
      seguido_at: creado,
      vis: r.vis || Date.parse(creado) || Date.now(),
      visto_count: Number(r.visto_count || 0),
      ultima_revision: r.ultima_revision || creado,
      ultima_actualizacion_disponible: r.ultima_actualizacion_disponible || '',
      estado: estado,
      historial_novedades: hist,
      documentos_asociados: Array.isArray(r.documentos_asociados) ? r.documentos_asociados.slice() : [],
      observaciones: String(r.observaciones || ''),
      investigaciones_vinculadas: Array.isArray(r.investigaciones_vinculadas) ? r.investigaciones_vinculadas.slice() : [],
      ultimo_snapshot: r.ultimo_snapshot && typeof r.ultimo_snapshot === 'object' ? r.ultimo_snapshot : null
    };
  }

  function slugifyBasic(s) {
    return foldTxt(String(s || '')).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48);
  }

  function buildDatasetSnapshot(datasets, traceIndex, opts) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var cfg = opts || {};
    var nowIso = cfg.captured_at || new Date().toISOString();
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex);

    var docsMap = Object.create(null);
    var normasMap = Object.create(null);
    (docCat.items || []).forEach(function (d) {
      if (!d || !d.doc_id) return;
      var normas = (d.normas_detectadas || []).slice().sort();
      var exps = (d.expedientes_detectados || []).slice().sort();
      var secSig = (d.secciones || []).map(function (s) { return s.texto || ''; }).join(' ');
      var cHash = stableContentHash([d.doc_id, d.titulo, d.organismo, d.tipo_documento, d.estado_lectura, normas.join(','), exps.join(','), secSig.slice(0, 300)].join('|'));
      docsMap[d.doc_id] = {
        key: d.doc_id,
        content_hash: cHash,
        titulo: d.titulo || d.doc_id,
        organismo: d.organismo || '',
        tipo_documento: d.tipo_documento || 'documento',
        fecha_publicacion: isoDay(d.fecha_publicacion || ''),
        fecha_recoleccion: isoDay(d.fecha_observacion || ''),
        estado_lectura: d.estado_lectura || '',
        normas: normas,
        expedientes: exps,
        url: d.url_original || '',
        href: '#/documento/' + encodeURIComponent(d.doc_id)
      };
      normas.forEach(function (n) {
        if (!normasMap[n]) normasMap[n] = { key: n, norma: n, doc_ids: [] };
        if (!normasMap[n].doc_ids.includes(d.doc_id)) normasMap[n].doc_ids.push(d.doc_id);
      });
    });
    Object.keys(normasMap).forEach(function (k) {
      normasMap[k].doc_ids.sort();
      normasMap[k].content_hash = stableContentHash(k + '|' + normasMap[k].doc_ids.join(','));
    });

    var autMap = Object.create(null);
    (Array.isArray(ds.personas) ? ds.personas : []).forEach(function (p) {
      if (!p || !p.id) return;
      var cSig = (p.cargos || []).map(function (c) {
        return [c.titulo, c.inst, c.jur, c.v, c.hasta || '', (c.p && c.p.licencia) || ''].join(':');
      }).sort().join(';');
      var payload = [p.id, p.nombre, p.cargo, p.inst, p.v, cSig].join('|');
      autMap[p.id] = {
        key: p.id,
        content_hash: stableContentHash(payload),
        nombre: p.nombre || p.id,
        cargo: p.cargo || '',
        inst: p.inst || '',
        jur: p.jurisdiction || p.jur || '',
        vigencia: p.v === 1 ? 'vigente' : (p.v === 0 ? 'no_vigente' : 'sin_dato'),
        ex_desde: isoDay((p.cargos && p.cargos[0] && p.cargos[0].p && p.cargos[0].p.ex_desde) || ''),
        verificado_en: isoDay((p.cargos && p.cargos[0] && p.cargos[0].p && p.cargos[0].p.verificado_en) || ''),
        source_url: (p.cargos && p.cargos[0] && p.cargos[0].p && p.cargos[0].p.source_url) || '',
        href: '#/persona/' + encodeURIComponent(p.id)
      };
    });

    var contMap = Object.create(null);
    (proc.items || []).forEach(function (t) {
      if (!t || !t.id) return;
      var payload = [t.id, t.titulo, t.organismo, t.estado_procedimiento, t.adjudicatario || '', t.presupuesto_o_monto_mencionado || '', t.tipo_procedimiento].join('|');
      contMap[t.id] = {
        key: t.id,
        content_hash: stableContentHash(payload),
        titulo: t.titulo || t.id,
        organismo: t.organismo || '',
        estado: t.estado_procedimiento || 'Publicado',
        adjudicatario: t.adjudicatario || '',
        monto: t.presupuesto_o_monto_mencionado || '',
        tipo_procedimiento: t.tipo_procedimiento || 'Contratación',
        fecha_publicacion: isoDay(t.fecha_publicacion || ''),
        fecha_recoleccion: isoDay(t.fecha_observacion || ''),
        doc_id: t.doc_id || '',
        url: t.url_original || '',
        href: '#/licitaciones/' + encodeURIComponent(t.id)
      };
    });

    var sesMap = Object.create(null);
    (Array.isArray(ds.sesiones) ? ds.sesiones : []).forEach(function (s, idx) {
      if (!s) return;
      var sid = String(s.id || s.url || ('ses-' + idx));
      var codes = extractMetadataCodes([s.titulo, s.resumen, (s.agenda || []).map(function (a) { return a.texto || a; }).join(' ')].join(' '));
      var exps = codes.expedientes.slice().sort();
      var agendaN = Array.isArray(s.agenda) ? s.agenda.length : 0;
      var payload = [sid, s.titulo, s.camara_nombre || s.camara, agendaN, exps.join(',')].join('|');
      sesMap[sid] = {
        key: sid,
        content_hash: stableContentHash(payload),
        titulo: s.titulo || 'Sesión legislativa',
        camara: s.camara_nombre || s.camara || 'Legislatura',
        fecha_publicacion: isoDay(s.fecha_mencionada || s.fecha || ''),
        fecha_recoleccion: isoDay(s.first_seen || ''),
        asuntos_count: agendaN,
        expedientes: exps,
        url: safeUrl(s.url || ''),
        href: s.id ? ('#/documento/' + encodeURIComponent('odd:' + s.id)) : '#/sesiones'
      };
    });

    var newsMap = Object.create(null);
    var conNews = (ds.consultorasNews && Array.isArray(ds.consultorasNews.items)) ? ds.consultorasNews.items : [];
    var genNews = Array.isArray(ds.noticias) ? ds.noticias : [];
    conNews.slice(0, 120).concat(genNews.slice(0, 120)).forEach(function (n, idx) {
      if (!n || !(n.title || n.titulo)) return;
      var tit = n.title || n.titulo;
      var nk = stableContentHash(tit + '|' + (n.link || n.url || idx));
      newsMap[nk] = {
        key: nk,
        content_hash: stableContentHash(tit + '|' + (n.source || n.fuente || '')),
        titulo: tit,
        fuente: n.source || n.fuente || 'Prensa RSS',
        fecha_publicacion: isoDay(n.published_iso || n.fecha || ''),
        fecha_recoleccion: isoDay(n.collected_at || ''),
        url: safeUrl(n.link || n.url || '')
      };
    });

    var fuentesMap = Object.create(null);
    function regF(prefix, id, obj) {
      if (!obj) return;
      var k = prefix + ':' + id;
      fuentesMap[k] = {
        key: k,
        name: obj.name || obj.nombre || id,
        state: obj.state || obj.estado || (obj.ok === false ? 'error' : (obj.ok === true ? 'ok' : 'desconocido')),
        checked_at: obj.checked_at || obj.fecha || '',
        fallos_seguidos: Number(obj.fallos_seguidos || 0),
        message: obj.message || obj.mensaje || obj.error || '',
        url: safeUrl(obj.url || obj.fuente || '')
      };
    }
    if (ds.nominaStatus && ds.nominaStatus.sources) {
      Object.keys(ds.nominaStatus.sources).forEach(function (k) { regF('nomina', k, ds.nominaStatus.sources[k]); });
    }
    if (ds.oficialesStatus && ds.oficialesStatus.sources) {
      Object.keys(ds.oficialesStatus.sources).forEach(function (k) { regF('oficiales', k, ds.oficialesStatus.sources[k]); });
    }
    if (ds.ordenDelDiaStatus && ds.ordenDelDiaStatus.paginas) {
      Object.keys(ds.ordenDelDiaStatus.paginas).forEach(function (k) { regF('orden_del_dia', k, ds.ordenDelDiaStatus.paginas[k]); });
    }
    if (ds.autoridadesStatus) {
      regF('autoridades', 'senado-cupula', ds.autoridadesStatus);
    }

    var allHashes = []
      .concat(Object.keys(docsMap).sort().map(function (k) { return docsMap[k].content_hash; }))
      .concat(Object.keys(autMap).sort().map(function (k) { return autMap[k].content_hash; }))
      .concat(Object.keys(contMap).sort().map(function (k) { return contMap[k].content_hash; }))
      .concat(Object.keys(sesMap).sort().map(function (k) { return sesMap[k].content_hash; }))
      .concat(Object.keys(normasMap).sort().map(function (k) { return normasMap[k].content_hash; }))
      .concat(Object.keys(newsMap).sort().map(function (k) { return newsMap[k].content_hash; }));

    return {
      schema: 'newar_snapshot_v1',
      captured_at: nowIso,
      dataset_hash: stableContentHash(allHashes.join('|')),
      counts: {
        documentos: Object.keys(docsMap).length,
        autoridades: Object.keys(autMap).length,
        contrataciones: Object.keys(contMap).length,
        sesiones: Object.keys(sesMap).length,
        normas: Object.keys(normasMap).length,
        noticias: Object.keys(newsMap).length,
        fuentes: Object.keys(fuentesMap).length
      },
      items: {
        docs: docsMap,
        autoridades: autMap,
        contrataciones: contMap,
        sesiones: sesMap,
        normas: normasMap,
        noticias: newsMap,
        fuentes: fuentesMap
      }
    };
  }

  function scoreOperationalPriority(novelty, relatedFollows, relatedDossiers, refDateIso) {
    var pts = 0;
    var criterios = [];
    var tipo = novelty.tipo_novedad || '';
    var pubDay = isoDay(novelty.fecha_publicacion || '');
    var docRes = novelty.documento_respaldo || {};

    if (docRes && (docRes.doc_id || docRes.url)) {
      pts += 3;
      criterios.push('Documentación primaria o respaldo oficial identificable (+3)');
    }
    if (['cambio_autoridad', 'cambio_estado_procedimiento', 'modificacion_normativa', 'nueva_norma'].includes(tipo)) {
      pts += 2;
      criterios.push('Modificación sustantiva en cargo, norma o estado de procedimiento (+2)');
    } else if (['nuevo_documento', 'nueva_contratacion', 'nueva_sesion_legislativa'].includes(tipo)) {
      pts += 1;
      criterios.push('Incorporación de acto oficial, sesión o contratación (+1)');
    }
    if (Array.isArray(relatedFollows) && relatedFollows.length) {
      pts += 2;
      criterios.push('Coincide con ' + relatedFollows.length + ' seguimiento(s) activo(s) (+2)');
    }
    if (Array.isArray(relatedDossiers) && relatedDossiers.length) {
      pts += 1;
      criterios.push('Relacionable con ' + relatedDossiers.length + ' dossier(s) de investigación (+1)');
    }
    if (pubDay && refDateIso) {
      var diffMs = Date.parse(refDateIso) - Date.parse(pubDay);
      if (isFinite(diffMs) && diffMs >= 0 && diffMs <= 14 * 86400000) {
        pts += 1;
        criterios.push('Publicación reciente en ventana de 14 días (+1)');
      }
    }
    var nivel = pts >= 6 ? 'alta' : (pts >= 3 ? 'media' : 'baja');
    return {
      relevancia_operativa: nivel,
      puntaje_transparente: pts,
      criterios: criterios.length ? criterios : ['Registro informativo general sin coincidencia directa con seguimientos activos (0)'],
      nota_no_politica: 'Priorización estrictamente operativa basada en tipo documental, respaldo primario, fecha y relación con seguimientos. No califica importancia política ni genera rankings de personas o partidos.'
    };
  }

  function matchNoveltyRelations(textBlob, follows, dossiers) {
    var hay = foldTxt(textBlob || '');
    var segs = [];
    (Array.isArray(follows) ? follows : []).forEach(function (rawF) {
      var f = normalizeStrategicFollow(rawF);
      if (f.estado === 'archivado') return;
      var terms = [f.titulo, f.id].concat(f.entidades_relacionadas || []).map(function (t) { return foldTxt(t); }).filter(function (t) { return t.length >= 4; });
      var hit = terms.some(function (t) { return hay.includes(t); });
      if (hit) {
        segs.push({ id: f.id, tipo: f.tipo, nombre: f.nombre, href: f.href, vinculo: 'coincidencia_seguimiento' });
      }
    });
    var doss = [];
    (Array.isArray(dossiers) ? dossiers : []).forEach(function (rawD) {
      var d = normalizeDossierPro(rawD);
      if (d.estado === 'archivado') return;
      var terms = [d.titulo].concat(
        (d.entidades_documentadas || []).map(function (e) { return e.label || e.titulo || e.id; })
      ).map(function (t) { return foldTxt(t); }).filter(function (t) { return t.length >= 4; });
      var hit = terms.some(function (t) { return hay.includes(t); });
      if (hit) {
        doss.push({ id: d.id, titulo: d.titulo, href: '#/casos', tipo_vinculo: 'sugerencia_por_verificar' });
      }
    });
    return { seguimientos: segs, dossiers: doss };
  }

  function detectSnapshotChanges(prevSnapshot, currSnapshot, opts) {
    var cfg = opts || {};
    var prev = prevSnapshot && prevSnapshot.items ? prevSnapshot : { captured_at: '', dataset_hash: '', items: { docs: {}, autoridades: {}, contrataciones: {}, sesiones: {}, normas: {}, noticias: {}, fuentes: {} } };
    var curr = currSnapshot && currSnapshot.items ? currSnapshot : buildDatasetSnapshot(cfg.datasets || {}, cfg.traceIndex, cfg);
    var follows = Array.isArray(cfg.follows) ? cfg.follows : [];
    var dossiers = Array.isArray(cfg.dossiers) ? cfg.dossiers : [];
    var staleDays = Number(cfg.staleDaysThreshold || 14);
    var refDate = isoDay(curr.captured_at || new Date().toISOString());
    var novedades = [];

    function pushNov(raw) {
      var textBlob = [raw.elemento_afectado, raw.estado_anterior, raw.estado_nuevo, raw.fuente, raw.resumen_contexto || ''].join(' ');
      var rels = matchNoveltyRelations(textBlob, follows, dossiers);
      var prio = scoreOperationalPriority(raw, rels.seguimientos, rels.dossiers, refDate);
      novedades.push({
        id: 'nov-' + stableContentHash([raw.tipo_novedad, raw.elemento_afectado, raw.estado_nuevo].join('|')) + '-' + novedades.length,
        tipo_novedad: raw.tipo_novedad,
        elemento_afectado: raw.elemento_afectado,
        estado_anterior: raw.estado_anterior || 'Sin registro previo en snapshot comparado',
        estado_nuevo: raw.estado_nuevo || '',
        fecha_hecho: raw.fecha_hecho || raw.fecha_publicacion || '',
        fecha_publicacion: raw.fecha_publicacion || 'Sin fecha explícita',
        fecha_recoleccion: raw.fecha_recoleccion || isoDay(curr.captured_at),
        fecha_deteccion: refDate,
        fuente: raw.fuente || 'NEWAR',
        documento_respaldo: raw.documento_respaldo || { doc_id: '', titulo: '', href: '#/documento', url: '' },
        seguimientos_relacionados: rels.seguimientos,
        dossiers_relacionados: rels.dossiers,
        contexto_inteligencia: raw.contexto_inteligencia || null,
        relevancia_operativa: prio.relevancia_operativa,
        puntaje_transparente: prio.puntaje_transparente,
        importancia_criterios: prio.criterios,
        nota_no_politica: prio.nota_no_politica,
        limitaciones: raw.limitaciones || 'La detección compara instantáneas locales de recolectores; confirmar siempre contra la publicación oficial original.'
      });
    }

    var isScoped = !!(prev.scoped_to_follow && Array.isArray(prev.scoped_terms));
    var scopeTerms = isScoped ? prev.scoped_terms : [];
    var matchesScope = function (blob) {
      if (!isScoped) return true;
      if (!scopeTerms.length) return false;
      var hb = foldTxt(blob || '');
      return scopeTerms.some(function (t) { return hb.includes(t); });
    };

    var onlyFormatSame = !!(prev.dataset_hash && curr.dataset_hash && prev.dataset_hash === curr.dataset_hash);
    if (!onlyFormatSame) {
      var pDocs = (prev.items && prev.items.docs) || {};
      var cDocs = (curr.items && curr.items.docs) || {};
      Object.keys(cDocs).forEach(function (k) {
        var cD = cDocs[k];
        if (isScoped && !matchesScope([cD.titulo, cD.organismo, (cD.normas || []).join(' ')].join(' '))) return;
        var pD = pDocs[k];
        if (!pD) {
          pushNov({
            tipo_novedad: 'nuevo_documento',
            elemento_afectado: cD.titulo,
            estado_anterior: 'No figuraba en el snapshot anterior',
            estado_nuevo: 'Documento incorporado (' + (cD.tipo_documento || 'oficial') + ' · ' + (cD.estado_lectura || '') + ')',
            fecha_publicacion: cD.fecha_publicacion,
            fecha_recoleccion: cD.fecha_recoleccion,
            fuente: cD.organismo || 'Catálogo documental NEWAR',
            documento_respaldo: { doc_id: cD.key, titulo: cD.titulo, href: cD.href, url: cD.url },
            limitaciones: cD.estado_lectura === 'solo_metadatos_sin_texto' ? 'Documento indexado sin texto completo extraíble localmente.' : 'Verificar vigencia frente a normas posteriores.'
          });
        } else if (pD.content_hash !== cD.content_hash) {
          var normDiff = (cD.normas || []).join(',') !== (pD.normas || []).join(',');
          pushNov({
            tipo_novedad: normDiff ? 'modificacion_normativa' : 'modificacion_registro_institucional',
            elemento_afectado: cD.titulo,
            estado_anterior: (pD.estado_lectura || '') + (pD.normas && pD.normas.length ? ' · Normas: ' + pD.normas.join(', ') : ''),
            estado_nuevo: (cD.estado_lectura || '') + (cD.normas && cD.normas.length ? ' · Normas: ' + cD.normas.join(', ') : ''),
            fecha_publicacion: cD.fecha_publicacion,
            fecha_recoleccion: cD.fecha_recoleccion,
            fuente: cD.organismo || 'Catálogo documental NEWAR',
            documento_respaldo: { doc_id: cD.key, titulo: cD.titulo, href: cD.href, url: cD.url }
          });
        }
      });

      var pAut = (prev.items && prev.items.autoridades) || {};
      var cAut = (curr.items && curr.items.autoridades) || {};
      Object.keys(cAut).forEach(function (k) {
        var cA = cAut[k];
        if (isScoped && !matchesScope([cA.nombre, cA.cargo, cA.inst].join(' '))) return;
        var pA = pAut[k];
        if (!pA) {
          pushNov({
            tipo_novedad: 'cambio_autoridad',
            elemento_afectado: cA.nombre + ' (' + cA.inst + ')',
            estado_anterior: 'Sin registro en nómina anterior',
            estado_nuevo: 'Alta en nómina: ' + cA.cargo + ' (' + cA.vigencia + ')',
            fecha_publicacion: cA.verificado_en,
            fecha_recoleccion: refDate,
            fuente: 'Nómina oficial (data/politicians.json)',
            documento_respaldo: { doc_id: 'pol:' + cA.key, titulo: cA.nombre + ' — ' + cA.cargo, href: cA.href, url: cA.source_url },
            contexto_inteligencia: {
              autoridad_anterior: 'Sin dato en corte previo',
              autoridad_nueva: cA.nombre + ' — ' + cA.cargo,
              organismo: cA.inst
            }
          });
        } else if (pA.content_hash !== cA.content_hash) {
          pushNov({
            tipo_novedad: 'cambio_autoridad',
            elemento_afectado: cA.nombre + ' (' + cA.inst + ')',
            estado_anterior: pA.cargo + ' [' + pA.vigencia + ']',
            estado_nuevo: cA.cargo + ' [' + cA.vigencia + ']',
            fecha_hecho: cA.ex_desde || cA.verificado_en,
            fecha_publicacion: cA.verificado_en,
            fecha_recoleccion: refDate,
            fuente: 'Nómina oficial (data/politicians.json)',
            documento_respaldo: { doc_id: 'pol:' + cA.key, titulo: cA.nombre + ' — ' + cA.cargo, href: cA.href, url: cA.source_url },
            contexto_inteligencia: {
              autoridad_anterior: pA.nombre + ' (' + pA.cargo + ', ' + pA.vigencia + ')',
              autoridad_nueva: cA.nombre + ' (' + cA.cargo + ', ' + cA.vigencia + ')',
              organismo: cA.inst
            }
          });
        }
      });

      var pCon = (prev.items && prev.items.contrataciones) || {};
      var cCon = (curr.items && curr.items.contrataciones) || {};
      Object.keys(cCon).forEach(function (k) {
        var cC = cCon[k];
        if (isScoped && !matchesScope([cC.titulo, cC.organismo, cC.adjudicatario].join(' '))) return;
        var pC = pCon[k];
        if (!pC) {
          pushNov({
            tipo_novedad: 'nueva_contratacion',
            elemento_afectado: cC.titulo,
            estado_anterior: 'No figuraba en snapshot anterior',
            estado_nuevo: cC.estado + (cC.adjudicatario ? ' · Adjudicatario: ' + cC.adjudicatario : '') + (cC.monto ? ' · Monto: ' + cC.monto : ''),
            fecha_publicacion: cC.fecha_publicacion,
            fecha_recoleccion: cC.fecha_recoleccion,
            fuente: cC.organismo || 'Boletín / Contrataciones',
            documento_respaldo: { doc_id: cC.doc_id || cC.key, titulo: cC.titulo, href: cC.href, url: cC.url },
            contexto_inteligencia: {
              procedimiento: cC.titulo,
              organismo: cC.organismo,
              proveedor_publicado: cC.adjudicatario || 'No publicado en extracto',
              monto: cC.monto || 'Sin monto especificado',
              estado_anterior: 'No registrado',
              estado_nuevo: cC.estado
            },
            limitaciones: 'No infiere irregularidad ni verifica CUIT societario automáticamente.'
          });
        } else if (pC.content_hash !== cC.content_hash) {
          var isPresup = pC.monto !== cC.monto;
          pushNov({
            tipo_novedad: isPresup ? 'actualizacion_presupuestaria' : 'cambio_estado_procedimiento',
            elemento_afectado: cC.titulo,
            estado_anterior: pC.estado + (pC.adjudicatario ? ' · ' + pC.adjudicatario : '') + (pC.monto ? ' · ' + pC.monto : ''),
            estado_nuevo: cC.estado + (cC.adjudicatario ? ' · ' + cC.adjudicatario : '') + (cC.monto ? ' · ' + cC.monto : ''),
            fecha_publicacion: cC.fecha_publicacion,
            fecha_recoleccion: cC.fecha_recoleccion,
            fuente: cC.organismo || 'Boletín / Contrataciones',
            documento_respaldo: { doc_id: cC.doc_id || cC.key, titulo: cC.titulo, href: cC.href, url: cC.url },
            contexto_inteligencia: {
              procedimiento: cC.titulo,
              organismo: cC.organismo,
              proveedor_publicado: cC.adjudicatario || 'Sin adjudicatario',
              monto: cC.monto || 'Sin monto',
              estado_anterior: pC.estado,
              estado_nuevo: cC.estado
            }
          });
        }
      });

      var pSes = (prev.items && prev.items.sesiones) || {};
      var cSes = (curr.items && curr.items.sesiones) || {};
      Object.keys(cSes).forEach(function (k) {
        var cS = cSes[k];
        if (isScoped && !matchesScope([cS.titulo, cS.camara, (cS.expedientes || []).join(' ')].join(' '))) return;
        var pS = pSes[k];
        if (!pS) {
          pushNov({
            tipo_novedad: 'nueva_sesion_legislativa',
            elemento_afectado: cS.camara + ' — ' + cS.titulo,
            estado_anterior: 'No figuraba en snapshot anterior',
            estado_nuevo: cS.asuntos_count + ' asunto(s) en agenda · ' + cS.expedientes.length + ' expediente(s)',
            fecha_publicacion: cS.fecha_publicacion,
            fecha_recoleccion: cS.fecha_recoleccion,
            fuente: cS.camara,
            documento_respaldo: { doc_id: cS.key, titulo: cS.titulo, href: cS.href, url: cS.url }
          });
        } else if (pS.content_hash !== cS.content_hash) {
          pushNov({
            tipo_novedad: 'cambio_expediente',
            elemento_afectado: cS.camara + ' — ' + cS.titulo,
            estado_anterior: pS.asuntos_count + ' asunto(s) · Exps: ' + (pS.expedientes || []).slice(0, 5).join(', '),
            estado_nuevo: cS.asuntos_count + ' asunto(s) · Exps: ' + (cS.expedientes || []).slice(0, 5).join(', '),
            fecha_publicacion: cS.fecha_publicacion,
            fecha_recoleccion: cS.fecha_recoleccion,
            fuente: cS.camara,
            documento_respaldo: { doc_id: cS.key, titulo: cS.titulo, href: cS.href, url: cS.url }
          });
        }
      });

      var pNor = (prev.items && prev.items.normas) || {};
      var cNor = (curr.items && curr.items.normas) || {};
      Object.keys(cNor).forEach(function (k) {
        if (isScoped && !matchesScope(k)) return;
        if (!pNor[k]) {
          var cN = cNor[k];
          var firstDocId = (cN.doc_ids && cN.doc_ids[0]) || '';
          var refDoc = firstDocId && cDocs[firstDocId];
          pushNov({
            tipo_novedad: 'nueva_norma',
            elemento_afectado: k,
            estado_anterior: 'Norma no detectada en snapshot anterior',
            estado_nuevo: 'Citada en ' + cN.doc_ids.length + ' documento(s)',
            fecha_publicacion: refDoc ? refDoc.fecha_publicacion : '',
            fecha_recoleccion: (refDoc && refDoc.fecha_recoleccion) || refDate,
            fuente: (refDoc && refDoc.organismo) || 'Catálogo normativo',
            documento_respaldo: { doc_id: firstDocId, titulo: (refDoc && refDoc.titulo) || k, href: firstDocId ? ('#/documento/' + encodeURIComponent(firstDocId)) : '#/documento', url: (refDoc && refDoc.url) || '' }
          });
        }
      });

      var pNews = (prev.items && prev.items.noticias) || {};
      var cNews = (curr.items && curr.items.noticias) || {};
      Object.keys(cNews).forEach(function (k) {
        var nw = cNews[k];
        if (isScoped && !matchesScope([nw.titulo, nw.fuente].join(' '))) return;
        if (!pNews[k]) {
          pushNov({
            tipo_novedad: 'nueva_noticia',
            elemento_afectado: nw.titulo,
            estado_anterior: 'No indexada previamente',
            estado_nuevo: 'Titular recolectado en ' + nw.fuente,
            fecha_publicacion: nw.fecha_publicacion,
            fecha_recoleccion: nw.fecha_recoleccion,
            fuente: nw.fuente,
            documento_respaldo: { doc_id: nw.key, titulo: nw.titulo, href: '#/noticias', url: nw.url },
            limitaciones: 'Titular periodístico / RSS; no constituye confirmación oficial por sí solo.'
          });
        }
      });
    }

    // Revisión de fuentes que dejaron de actualizarse o tienen fallos (siempre se audita aunque no cambie contenido)
    var cFuentes = (curr.items && curr.items.fuentes) || {};
    var refMs = Date.parse(curr.captured_at || new Date().toISOString());
    Object.keys(cFuentes).forEach(function (fk) {
      var st = cFuentes[fk];
      var chkDay = isoDay(st.checked_at || '');
      var chkMs = chkDay ? Date.parse(chkDay) : NaN;
      var ageDays = (isFinite(refMs) && isFinite(chkMs)) ? Math.floor((refMs - chkMs) / 86400000) : 0;
      if (st.state === 'error' || st.fallos_seguidos > 0 || (chkDay && ageDays > staleDays)) {
        pushNov({
          tipo_novedad: 'fuente_sin_actualizacion',
          elemento_afectado: st.name,
          estado_anterior: st.state === 'ok' ? ('Última verificación ok el ' + chkDay) : 'Con falla previa',
          estado_nuevo: st.state === 'error'
            ? ('Error de recolección (' + st.fallos_seguidos + ' fallos): ' + (st.message || 'sin detalle'))
            : ('Sin actualización reciente desde ' + chkDay + ' (' + ageDays + ' días)'),
          fecha_publicacion: chkDay || 'Sin fecha',
          fecha_recoleccion: chkDay || refDate,
          fuente: st.name,
          documento_respaldo: { doc_id: st.key, titulo: st.name, href: '#/fuentes', url: st.url },
          limitaciones: 'Indica ausencia de actualización o bloqueo técnico (403/timeout); no prueba inexistencia de actos en el sitio oficial.'
        });
      }
    });

    novedades.sort(function (a, b) {
      return (b.puntaje_transparente - a.puntaje_transparente) || String(b.fecha_publicacion || '').localeCompare(String(a.fecha_publicacion || ''));
    });

    return {
      snapshot_anterior: prev.captured_at || 'Línea base previa',
      snapshot_actual: curr.captured_at,
      solo_formato_sin_cambios: onlyFormatSame,
      total: novedades.length,
      fuentes_con_problema: novedades.filter(function (n) { return n.tipo_novedad === 'fuente_sin_actualizacion'; }).length,
      novedades: novedades
    };
  }

  function scopeSnapshotForFollow(fullSnap, follow) {
    var f = normalizeStrategicFollow(follow);
    var terms = [f.nombre, f.id].concat(f.entidades_relacionadas || []).map(function (t) { return foldTxt(t); }).filter(function (t) { return t.length >= 4; });
    var keepObj = function (map, textFn) {
      var out = Object.create(null);
      if (!terms.length) return out;
      Object.keys(map || {}).forEach(function (k) {
        var it = map[k];
        var hb = foldTxt(textFn(it, k));
        if (terms.some(function (t) { return hb.includes(t); })) out[k] = it;
      });
      return out;
    };
    return {
      schema: fullSnap.schema,
      captured_at: fullSnap.captured_at,
      dataset_hash: fullSnap.dataset_hash,
      counts: fullSnap.counts,
      scoped_to_follow: true,
      scoped_terms: terms,
      items: {
        docs: keepObj(fullSnap.items && fullSnap.items.docs, function (d) { return [d.titulo, d.organismo, (d.normas || []).join(' ')].join(' '); }),
        autoridades: keepObj(fullSnap.items && fullSnap.items.autoridades, function (a) { return [a.nombre, a.cargo, a.inst].join(' '); }),
        contrataciones: keepObj(fullSnap.items && fullSnap.items.contrataciones, function (c) { return [c.titulo, c.organismo, c.adjudicatario].join(' '); }),
        sesiones: keepObj(fullSnap.items && fullSnap.items.sesiones, function (s) { return [s.titulo, s.camara, (s.expedientes || []).join(' ')].join(' '); }),
        normas: keepObj(fullSnap.items && fullSnap.items.normas, function (_nr, k) { return k; }),
        noticias: keepObj(fullSnap.items && fullSnap.items.noticias, function (n) { return [n.titulo, n.fuente].join(' '); }),
        fuentes: (fullSnap.items && fullSnap.items.fuentes) || {}
      }
    };
  }

  function recordFollowCheckpoint(follow, datasets, traceIndex, dossiersList, note) {
    var f = normalizeStrategicFollow(follow);
    var snap = buildDatasetSnapshot(datasets, traceIndex);
    var tr = traceIndex || buildTraceIndex((datasets && datasets.trazabilidad), (datasets && datasets.fuentesIndex));
    var nowIso = new Date().toISOString();
    var diff = f.ultimo_snapshot
      ? detectSnapshotChanges(f.ultimo_snapshot, snap, { follows: [f], dossiers: dossiersList || [], datasets: datasets, traceIndex: tr })
      : null;
    var matchingDocs = Object.values(snap.items.docs).filter(function (d) {
      var hay = foldTxt(d.titulo + ' ' + d.organismo + ' ' + (d.normas || []).join(' '));
      return foldTxt(f.nombre).length >= 4 && hay.includes(foldTxt(f.nombre));
    }).slice(0, 20).map(function (d) { return { doc_id: d.key, titulo: d.titulo, fecha_publicacion: d.fecha_publicacion, url: d.url }; });

    var openContras = (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).map(function (ch) {
      return (ch.assertion && ch.assertion.contenido_afirmacion) || ch.afirmacion_id;
    });
    var fuentesConsultadas = Object.values(snap.items.fuentes).filter(function (s) { return s.state === 'ok'; }).map(function (s) { return s.name; });

    var checkpoint = {
      checkpoint_id: 'chk-' + Date.now() + '-' + f.historial_novedades.length,
      fecha_registro: nowIso,
      fecha_hecho: isoDay(nowIso),
      fecha_publicacion: matchingDocs[0] ? matchingDocs[0].fecha_publicacion : '',
      fecha_recoleccion: isoDay(snap.captured_at),
      fecha_deteccion_cambio: isoDay(nowIso),
      fecha_incorporacion_dossier: '',
      nota: String(note || (f.ultimo_snapshot ? 'Revisión periódica de seguimiento' : 'Línea base inicial del seguimiento')),
      snapshot_hash: snap.dataset_hash,
      documentos_disponibles_count: matchingDocs.length,
      documentos_muestra: matchingDocs.slice(0, 8),
      novedades_detectadas_count: diff ? diff.total : 0,
      novedades_resumen: diff ? diff.novedades.slice(0, 8).map(function (n) { return '[' + n.tipo_novedad + '] ' + n.elemento_afectado; }) : [],
      fuentes_consultadas: fuentesConsultadas.slice(0, 12),
      contradicciones_abiertas: openContras.slice(0, 6),
      resumen_estado: f.ultimo_snapshot
        ? ((diff && diff.total) ? diff.total + ' novedad(es) registradas respecto a la revisión previa.' : 'Sin cambios sustantivos desde la revisión previa.')
        : 'Estado base guardado con ' + snap.counts.documentos + ' documentos y ' + snap.counts.autoridades + ' autoridades.'
    };

    var mergedDocs = f.documentos_asociados.slice();
    matchingDocs.forEach(function (md) {
      if (!mergedDocs.some(function (x) { return x.doc_id === md.doc_id; })) mergedDocs.push(md);
    });

    return Object.assign({}, f, {
      ultima_revision: nowIso,
      ultima_actualizacion_disponible: isoDay(snap.captured_at),
      documentos_asociados: mergedDocs,
      historial_novedades: f.historial_novedades.concat([checkpoint]),
      ultimo_snapshot: scopeSnapshotForFollow(snap, f)
    });
  }

  function evaluateStrategicFollow(rawFollow, datasets, traceIndex, dossiersList, prevSnapOverride) {
    var f = normalizeStrategicFollow(rawFollow);
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var currSnap = buildDatasetSnapshot(ds, tr);
    var terms = [f.nombre, f.id].concat(f.entidades_relacionadas || []).concat(
      f.objetivo ? f.objetivo.split(/\s+/).filter(function (w) { return w.length >= 5; }).slice(0, 4) : []
    ).map(function (t) { return foldTxt(t); }).filter(function (t) { return t.length >= 4; });

    var matchTerm = function (blob) {
      var hb = foldTxt(blob || '');
      return terms.some(function (t) { return hb.includes(t); });
    };

    var novedades = [];
    if (prevSnapOverride || f.ultimo_snapshot) {
      var diff = detectSnapshotChanges(prevSnapOverride || f.ultimo_snapshot, currSnap, { follows: [f], dossiers: dossiersList || [], datasets: ds, traceIndex: tr });
      novedades = diff.novedades.filter(function (n) {
        return n.tipo_novedad === 'fuente_sin_actualizacion' || matchTerm([n.elemento_afectado, n.estado_nuevo, n.fuente].join(' '));
      });
    } else {
      // Sin snapshot anterior, detecta registros recientes posteriores a la fecha de creación/revisión del seguimiento
      var cutoff = isoDay(f.ultima_revision || f.fecha_creacion || '');
      var alerts = buildTrackedAlerts([{ tipo: f.tipo === 'licitacion' || f.tipo === 'contratacion' ? 'licitacion' : (f.tipo === 'municipio' ? 'municipio' : (f.tipo === 'persona' ? 'persona' : 'busqueda')), id: f.id, titulo: f.nombre, seguido_at: f.ultima_revision || f.fecha_creacion }], ds);
      alerts.alerts.forEach(function (al) {
        if (!cutoff || !al.fecha_publicacion || al.fecha_publicacion >= cutoff) {
          novedades.push({
            id: al.id,
            tipo_novedad: al.target_type === 'licitacion' ? 'nueva_contratacion' : 'nuevo_documento',
            elemento_afectado: al.que_cambio,
            estado_anterior: 'Previo a revisión ' + (cutoff || 'inicial'),
            estado_nuevo: al.relevancia,
            fecha_publicacion: al.fecha_publicacion,
            fecha_recoleccion: al.fecha_deteccion,
            fecha_deteccion: isoDay(currSnap.captured_at),
            fuente: al.a_quien,
            documento_respaldo: { doc_id: al.id, titulo: al.que_cambio, href: al.href, url: al.url || '' },
            seguimientos_relacionados: [{ id: f.id, nombre: f.nombre, tipo: f.tipo }],
            dossiers_relacionados: [],
            relevancia_operativa: 'media',
            puntaje_transparente: 4,
            importancia_criterios: ['Coincide con el seguimiento activo', 'Registro posterior o vigente respecto a la creación'],
            limitaciones: 'Primer seguimiento sin snapshot previo: registrá un punto de control para diffs exactos entre ejecuciones.'
          });
        }
      });
    }

    var relatedDossiers = (Array.isArray(dossiersList) ? dossiersList : []).map(normalizeDossierPro).filter(function (d) {
      return f.investigaciones_vinculadas.includes(d.id) || matchTerm([d.titulo, d.pregunta_central, (d.entidades_documentadas || []).map(function (e) { return e.label; }).join(' ')].join(' '));
    }).map(function (d) { return { id: d.id, titulo: d.titulo, estado: d.estado, href: '#/casos' }; });

    return {
      seguimiento: f,
      snapshot_actual_hash: currSnap.dataset_hash,
      novedades_count: novedades.length,
      novedades: novedades,
      dossiers_relacionados: relatedDossiers
    };
  }

  /* ---------- Actualización Inteligente de Dossiers (§6) ---------- */
  function analyzeDossierUpdates(rawDossier, datasets, traceIndex, follows) {
    var d = normalizeDossierPro(rawDossier);
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex);
    var rad = buildChangeRadar(ds);

    var entityTerms = (d.entidades_documentadas || []).map(function (e) { return foldTxt(e.label || e.titulo || e.id); }).filter(function (t) { return t.length >= 4; });
    if (!entityTerms.length && d.titulo) {
      foldTxt(d.titulo).split(/\s+/).filter(function (w) { return w.length >= 5; }).slice(0, 3).forEach(function (w) { entityTerms.push(w); });
    }
    var matchEnt = function (blob) {
      var hb = foldTxt(blob || '');
      return entityTerms.some(function (t) { return hb.includes(t); });
    };

    var existingDocIds = new Set((d.documentos_vinculados || []).map(function (x) { return x.doc_id; }).filter(Boolean));
    var existingTenIds = new Set((d.contrataciones_vinculadas || []).map(function (x) { return x.id; }).filter(Boolean));
    var existingConDescs = new Set((d.contradicciones || []).map(function (c) { return foldTxt(typeof c === 'string' ? c : (c.descripcion || c.texto)); }));

    var docNuevos = (docCat.items || []).filter(function (doc) {
      if (existingDocIds.has(doc.doc_id)) return false;
      var secTxt = (doc.secciones || []).map(function (s) { return s.texto || ''; }).slice(0, 3).join(' ');
      return matchEnt([doc.titulo, doc.organismo, secTxt].concat(doc.normas_detectadas || []).join(' '));
    }).slice(0, 15).map(function (doc) {
      return {
        tipo: 'documento',
        doc_id: doc.doc_id,
        titulo: doc.titulo,
        organismo: doc.organismo,
        fecha_publicacion: isoDay(doc.fecha_publicacion || ''),
        fecha_recoleccion: isoDay(doc.fecha_observacion || ''),
        url: doc.url_original || '',
        href: '#/documento/' + encodeURIComponent(doc.doc_id),
        motivo: 'Documento catalogado en NEWAR coincidente con entidades del dossier aún no vinculado.'
      };
    });

    var dosDay = isoDay(d.actualizado_at || '');
    var infoNueva = [];
    (proc.items || []).filter(function (t) {
      return !existingTenIds.has(t.id) && matchEnt([t.titulo, t.organismo, t.adjudicatario || ''].join(' '));
    }).slice(0, 10).forEach(function (t) {
      infoNueva.push({
        tipo: 'contratacion',
        id: t.id,
        titulo: t.titulo,
        organismo: t.organismo,
        monto: t.presupuesto_o_monto_mencionado || '',
        estado: t.estado_procedimiento || '',
        fecha_publicacion: isoDay(t.fecha_publicacion || ''),
        fecha_recoleccion: isoDay(t.fecha_observacion || ''),
        url: t.url_original || '',
        href: '#/licitaciones/' + encodeURIComponent(t.id)
      });
    });

    (rad.eventos || []).filter(function (ev) {
      return matchEnt(ev.entidad + ' ' + ev.titulo + ' ' + ev.detalle) && (!dosDay || !ev.fecha || ev.fecha >= dosDay);
    }).slice(0, 10).forEach(function (ev) {
      infoNueva.push({
        tipo: 'radar',
        id: ev.id,
        titulo: ev.titulo,
        organismo: ev.fuente,
        fecha_publicacion: ev.fecha || '',
        fecha_recoleccion: ev.fecha || '',
        url: ev.url || '',
        href: ev.href
      });
    });

    // Detectar afirmaciones que podrían necesitar revisión (ej. funcionario dejó de estar vigente)
    var afirmacionesRevisar = [];
    var allPersonas = Array.isArray(ds.personas) ? ds.personas : [];
    (d.hechos_comprobados || []).concat(d.conclusiones_respaldadas || []).forEach(function (item) {
      var txt = typeof item === 'string' ? item : (item.texto || '');
      var tf = foldTxt(txt);
      allPersonas.forEach(function (p) {
        if (p && p.v === 0 && p.nombre && foldTxt(p.nombre).length >= 6 && tf.includes(foldTxt(p.nombre))) {
          afirmacionesRevisar.push({
            afirmacion: txt,
            motivo: p.nombre + ' figura actualmente como NO VIGENTE en nómina (' + p.cargo + '). Verificar si la afirmación alude a mandato actual.',
            href: '#/persona/' + encodeURIComponent(p.id)
          });
        }
      });
    });

    // Contradicciones nuevas de trazabilidad no registradas en dossier
    var contrasNuevas = [];
    (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).forEach(function (ch) {
      var as = ch.assertion || {};
      var desc = as.contenido_afirmacion || ch.afirmacion_id;
      if (matchEnt(desc + ' ' + (as.entidad_id || '')) && !existingConDescs.has(foldTxt(desc))) {
        contrasNuevas.push({
          afirmacion_id: ch.afirmacion_id,
          descripcion: desc,
          fuenteA: 'data/trazabilidad_documental.json',
          href: '#/trazabilidad'
        });
      }
    });

    // Fuentes rotas o desactualizadas que afectan el universo consultado
    var snap = buildDatasetSnapshot(ds, tr);
    var staleSources = Object.values(snap.items.fuentes).filter(function (sf) {
      return sf.state === 'error' || sf.fallos_seguidos > 0;
    }).map(function (sf) {
      return { fuente: sf.name, estado: sf.state, detalle: sf.message, checked_at: sf.checked_at };
    });

    return {
      dossier_id: d.id,
      dossier_titulo: d.titulo,
      requiere_revision: docNuevos.length > 0 || infoNueva.length > 0 || afirmacionesRevisar.length > 0 || contrasNuevas.length > 0,
      informacion_nueva: infoNueva,
      documentos_relevantes: docNuevos,
      afirmaciones_a_revisar: afirmacionesRevisar,
      contradicciones_nuevas: contrasNuevas,
      datos_desactualizados: staleSources,
      nota_preservacion: 'Las novedades sugeridas no modifican ni sobrescriben conclusiones previas; cada incorporación crea una nueva revisión en el historial inmutable.'
    };
  }

  function incorporateNoveltyIntoDossier(rawDossier, noveltyItem, targetKind) {
    var d = normalizeDossierPro(rawDossier);
    var item = noveltyItem && typeof noveltyItem === 'object' ? noveltyItem : { titulo: String(noveltyItem || '') };
    var kind = String(targetKind || item.tipo || 'hecho');
    var nowIso = new Date().toISOString();
    var det = item.titulo || item.elemento_afectado || item.descripcion || 'Novedad incorporada';

    if (kind === 'documento' || item.doc_id) {
      var did = item.doc_id || item.id || ('DOC-' + Date.now());
      if (!d.documentos_vinculados.some(function (x) { return x.doc_id === did; })) {
        d.documentos_vinculados = d.documentos_vinculados.concat([{
          doc_id: did,
          titulo: det,
          fecha: item.fecha_publicacion || item.fecha || '',
          fecha_incorporacion: isoDay(nowIso),
          url: item.url || '',
          href: item.href || '#/documento'
        }]);
      }
      d = appendDossierRevision(d, 'documentos_vinculados', 'incorporacion_novedad', 'Incorporado documento ' + did + ': ' + det.slice(0, 70));
    } else if (kind === 'contratacion') {
      var cid = item.id || ('LIC-' + Date.now());
      if (!d.contrataciones_vinculadas.some(function (x) { return x.id === cid; })) {
        d.contrataciones_vinculadas = d.contrataciones_vinculadas.concat([{
          id: cid,
          titulo: det,
          organismo: item.organismo || item.fuente || '',
          monto: item.monto || '',
          fecha: item.fecha_publicacion || '',
          fecha_incorporacion: isoDay(nowIso),
          url: item.url || '',
          href: item.href || '#/licitaciones'
        }]);
      }
      d = appendDossierRevision(d, 'contrataciones_vinculadas', 'incorporacion_novedad', 'Incorporada contratación: ' + det.slice(0, 70));
    } else if (kind === 'contradiccion') {
      d.contradicciones = d.contradicciones.concat([{
        descripcion: item.descripcion || det,
        fuenteA: item.fuenteA || item.fuente || 'NEWAR',
        fuenteB: item.fuenteB || '',
        estado: 'sin_resolver',
        fecha_incorporacion: isoDay(nowIso)
      }]);
      d = appendDossierRevision(d, 'contradicciones', 'incorporacion_novedad', 'Registrada nueva divergencia sin sobrescribir conclusiones');
    } else {
      d.hechos_comprobados = d.hechos_comprobados.concat([{
        texto: det + (item.estado_nuevo ? ' (' + item.estado_nuevo + ')' : ''),
        fuente: item.fuente || item.organismo || 'NEWAR',
        fecha_publicacion: item.fecha_publicacion || '',
        fecha_incorporacion: isoDay(nowIso),
        url: item.url || ''
      }]);
      d.cronologia = d.cronologia.concat([{
        fecha: item.fecha_publicacion || isoDay(nowIso),
        hecho: det,
        fuente: item.fuente || item.organismo || 'NEWAR'
      }]);
      d = appendDossierRevision(d, 'hechos_comprobados', 'incorporacion_novedad', 'Incorporada novedad verificada: ' + det.slice(0, 70));
    }
    return d;
  }

  function compareDossierStates(prevDos, currDos) {
    var p = normalizeDossierPro(prevDos);
    var c = normalizeDossierPro(currDos);
    var pDocIds = new Set(p.documentos_vinculados.map(function (x) { return x.doc_id; }));
    var pFactTx = new Set(p.hechos_comprobados.map(function (x) { return typeof x === 'string' ? x : x.texto; }));
    var pConTx = new Set(p.contradicciones.map(function (x) { return typeof x === 'string' ? x : x.descripcion; }));
    return {
      dossier_id: c.id,
      revisiones_anteriores: p.historial_modificaciones.length,
      revisiones_actuales: c.historial_modificaciones.length,
      documentos_agregados: c.documentos_vinculados.filter(function (x) { return !pDocIds.has(x.doc_id); }),
      hechos_agregados: c.hechos_comprobados.filter(function (x) { return !pFactTx.has(typeof x === 'string' ? x : x.texto); }),
      contradicciones_agregadas: c.contradicciones.filter(function (x) { return !pConTx.has(typeof x === 'string' ? x : x.descripcion); }),
      conclusiones_anteriores_intactas: p.conclusiones_respaldadas.every(function (pc, idx) {
        var cc = c.conclusiones_respaldadas[idx];
        return cc && (typeof cc === 'string' ? cc : cc.texto) === (typeof pc === 'string' ? pc : pc.texto);
      })
    };
  }

  /* ---------- Radar Temático y Sectorial Multisource (§8) ---------- */
  var THEMATIC_SECTORS = [
    { id: 'salud', label: 'Salud — Actividad legislativa, contrataciones y gestión', keywords: ['salud', 'hospital', 'medicamento', 'insumo', 'sanitario', 'obra social', 'ips', 'materno'] },
    { id: 'educacion', label: 'Educación — Compras, infraestructura escolar y paritarias', keywords: ['educacion', 'escuela', 'docente', 'universidad', 'escolar', 'ministerio de educacion', 'bienes educativos'] },
    { id: 'organismos_provinciales', label: 'Organismos provinciales — Autoridades, boletines y contrataciones', keywords: ['ministerio', 'secretaria', 'gobernacion', 'boletin oficial', 'resolucion', 'decreto'] },
    { id: 'obras_municipales', label: 'Obras públicas municipales — 60 municipios e infraestructura', keywords: ['obra', 'pavimento', 'vial', 'municipio', 'municipalidad', 'intendente', 'agua', 'cloaca', 'vivienda'] },
    { id: 'tributario', label: 'Tributario y fiscal — Impuestos, presupuestos y DGR', keywords: ['tribut', 'impuesto', 'fiscal', 'rentas', 'presupuesto', 'tarifa', 'tasa', 'ingresos brutos', 'coparticipacion'] },
    { id: 'ambiental_minero', label: 'Ambiental, hídrico y minería — Litio, energía y control', keywords: ['ambiente', 'ambiental', 'litio', 'mineria', 'hidrocarburo', 'agua', 'riego', 'bosque', 'impacto ambiental', 'energia'] },
    { id: 'institucional_nacional', label: 'Institucional nacional — Gabinete, Congreso y CSJN', keywords: ['nacion', 'gabinete', 'senado de la nacion', 'diputados de la nacion', 'csjn', 'decreto nacional', 'justicia'] },
    { id: 'economia_sectorial', label: 'Economía, BCRA y consultoras — Indicadores y mercado', keywords: ['bcra', 'inflacion', 'reservas', 'dolar', 'empleo', 'pobreza', 'consultora', 'econom'] }
  ];

  function buildThematicRadar(sectorId, datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var sec = THEMATIC_SECTORS.find(function (s) { return s.id === sectorId; }) || THEMATIC_SECTORS[0];
    var kw = sec.keywords;
    var matchKw = function (txt) {
      var hb = foldTxt(txt || '');
      return kw.some(function (k) { return hb.includes(k); });
    };

    var eventos = [];
    // 1. Legislativo (orden_del_dia)
    var leg = buildLegislativeIntelligence(ds);
    (leg.iniciativas || []).filter(function (i) { return matchKw(i.texto + ' ' + (i.comision || '') + ' ' + (i.temas || []).join(' ')); }).slice(0, 25).forEach(function (it) {
      eventos.push({
        origen: 'Legislativo',
        entidad: it.camara_nombre,
        titulo: '[' + it.tipo_proyecto + (it.expediente ? ' · Exp. ' + it.expediente : '') + '] ' + String(it.texto || '').slice(0, 140),
        fecha: it.fecha || it.first_seen || '',
        fuente: it.camara_nombre,
        href: it.href,
        url: it.url || ''
      });
    });

    // 2. Boletín Oficial / Resoluciones / Oficiales + Archivo
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex);
    (proc.items || []).filter(function (t) { return matchKw(t.titulo + ' ' + t.organismo); }).slice(0, 20).forEach(function (t) {
      eventos.push({
        origen: 'Contrataciones (Boletín)',
        entidad: t.organismo,
        titulo: t.titulo + (t.presupuesto_o_monto_mencionado ? ' · ' + t.presupuesto_o_monto_mencionado : ''),
        fecha: isoDay(t.fecha_publicacion || t.fecha_observacion || ''),
        fuente: t.fuente_id || 'Boletín Oficial',
        href: '#/licitaciones/' + encodeURIComponent(t.id),
        url: t.url_original || ''
      });
    });

    // 3. Obras públicas municipales
    var eco = buildEconomicIntelligence(ds);
    if (sec.id === 'obras_municipales' || sec.id === 'salud' || sec.id === 'educacion') {
      (eco.obras_muestra || []).filter(function (o) { return matchKw((o.nombre || o.titulo || '') + ' ' + (o.municipio || '') + ' ' + (o.sector || '')); }).slice(0, 15).forEach(function (o) {
        eventos.push({
          origen: 'Obras Públicas Salta',
          entidad: o.municipio || 'Provincia',
          titulo: o.nombre || o.titulo || 'Obra pública',
          fecha: isoDay(o.fecha || ''),
          fuente: 'data/obras_salta.json',
          href: '#/economia',
          url: eco.urls ? eco.urls.obras_salta : ''
        });
      });
    }

    // 4. Radar de cambios (autoridades / gabinete / publicaciones)
    var rad = buildChangeRadar(ds);
    (rad.eventos || []).filter(function (ev) { return matchKw(ev.entidad + ' ' + ev.titulo + ' ' + ev.detalle); }).slice(0, 20).forEach(function (ev) {
      eventos.push({
        origen: ev.categoria,
        entidad: ev.entidad,
        titulo: ev.titulo,
        fecha: ev.fecha || '',
        fuente: ev.fuente,
        href: ev.href,
        url: ev.url || ''
      });
    });

    eventos.sort(function (a, b) { return String(b.fecha || '').localeCompare(String(a.fecha || '')); });

    // Cobertura real y brechas por fuente
    var snap = buildDatasetSnapshot(ds, tr);
    var allSt = Object.values(snap.items.fuentes);
    var disponibles = allSt.filter(function (s) { return s.state === 'ok'; }).map(function (s) { return s.name + (s.checked_at ? ' (' + isoDay(s.checked_at) + ')' : ''); });
    var conBrecha = allSt.filter(function (s) { return s.state !== 'ok'; }).map(function (s) { return { fuente: s.name, estado: s.state, motivo: s.message || 'Sin actualización automática' }; });

    return {
      sector_id: sec.id,
      sector_label: sec.label,
      sectores_disponibles: THEMATIC_SECTORS.map(function (s) { return { id: s.id, label: s.label }; }),
      total_eventos: eventos.length,
      eventos: eventos,
      fuentes_disponibles: disponibles,
      fuentes_con_brecha: conBrecha,
      nota_cobertura: 'Cruce multi-fuente sobre ' + disponibles.length + ' fuente(s) operativas y ' + conBrecha.length + ' fuente(s) con error o carga manual. No representa cobertura exhaustiva de organismos sin portal abierto.'
    };
  }

  /* ---------- Generador de Briefings Profesionales (§9) ---------- */
  function generateStrategicBriefing(opts, follows, dossiers, datasets, traceIndex) {
    var cfg = opts || {};
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var nowIso = new Date().toISOString();
    var desde = isoDay(cfg.desde || '');
    var hasta = isoDay(cfg.hasta || '') || isoDay(nowIso);
    var targetFollowId = cfg.followId || '';
    var targetDossierId = cfg.dossierId || '';

    var fList = (Array.isArray(follows) ? follows : []).map(normalizeStrategicFollow);
    if (targetFollowId) fList = fList.filter(function (f) { return f.id === targetFollowId; });
    var dList = (Array.isArray(dossiers) ? dossiers : []).map(normalizeDossierPro);
    if (targetDossierId) dList = dList.filter(function (d) { return d.id === targetDossierId; });

    var citations = [];
    var citIdx = Object.create(null);
    function addBFCite(label, source, date, href, url) {
      var k = label + '|' + (url || href);
      if (citIdx[k]) return citIdx[k];
      var id = 'F' + (citations.length + 1);
      citIdx[k] = id;
      citations.push({ id: id, titulo: label, fuente: source || 'NEWAR', fecha: date || '', href: href || '', url: safeUrl(url || '') });
      return id;
    }

    var currSnap = buildDatasetSnapshot(ds, tr);
    var rad = buildChangeRadar(ds);
    var leg = buildLegislativeIntelligence(ds);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var proc = ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex);

    var inWindow = function (isoStr) {
      var d = isoDay(isoStr || '');
      if (!d) return !desde;
      if (desde && d < desde) return false;
      if (hasta && d > hasta) return false;
      return true;
    };

    var novedadesDetectadas = [];
    fList.forEach(function (f) {
      var evF = evaluateStrategicFollow(f, ds, tr, dList);
      evF.novedades.forEach(function (n) {
        if (!inWindow(n.fecha_publicacion)) return;
        var cid = addBFCite(n.elemento_afectado, n.fuente, n.fecha_publicacion, (n.documento_respaldo && n.documento_respaldo.href) || '#/seguimientos', n.documento_respaldo && n.documento_respaldo.url);
        novedadesDetectadas.push(Object.assign({}, n, { cita_id: cid }));
      });
    });

    var cambiosInst = (rad.eventos || []).filter(function (e) {
      return (e.categoria === 'Nómina y cargos' || e.categoria === 'Gabinete nacional') && inWindow(e.fecha);
    }).slice(0, 15).map(function (e) {
      var cid = addBFCite(e.titulo, e.fuente, e.fecha, e.href, e.url);
      return { titulo: e.titulo, detalle: e.detalle, fecha: e.fecha, fuente: e.fuente, cita_id: cid, href: e.href, url: e.url };
    });

    var docsNuevos = (docCat.items || []).filter(function (d) {
      return !d.es_archivo && inWindow(d.fecha_publicacion || d.fecha_observacion);
    }).slice(0, 15).map(function (d) {
      var cid = addBFCite(d.titulo, d.organismo, d.fecha_publicacion || d.fecha_observacion, '#/documento/' + encodeURIComponent(d.doc_id), d.url_original);
      return { doc_id: d.doc_id, titulo: d.titulo, organismo: d.organismo, fecha: isoDay(d.fecha_publicacion || d.fecha_observacion), estado_lectura: d.estado_lectura, cita_id: cid, href: '#/documento/' + encodeURIComponent(d.doc_id), url: d.url_original };
    });

    var contratacionesAct = (proc.items || []).filter(function (t) {
      return inWindow(t.fecha_publicacion || t.fecha_observacion);
    }).slice(0, 15).map(function (t) {
      var cid = addBFCite(t.titulo, t.organismo, t.fecha_publicacion, '#/licitaciones/' + encodeURIComponent(t.id), t.url_original);
      return { id: t.id, titulo: t.titulo, organismo: t.organismo, estado: t.estado_procedimiento, monto: t.presupuesto_o_monto_mencionado || '', fecha: isoDay(t.fecha_publicacion), cita_id: cid, href: '#/licitaciones/' + encodeURIComponent(t.id), url: t.url_original };
    });

    var cambiosLeg = (leg.iniciativas || []).filter(function (it) {
      return inWindow(it.fecha || it.first_seen);
    }).slice(0, 15).map(function (it) {
      var cid = addBFCite((it.expediente ? 'Exp. ' + it.expediente + ' · ' : '') + it.tipo_proyecto, it.camara_nombre, it.fecha, it.href, it.url);
      return { titulo: String(it.texto || '').slice(0, 140), camara: it.camara_nombre, expediente: it.expediente, fecha: it.fecha || it.first_seen || '', cita_id: cid, href: it.href, url: it.url };
    });

    var invRel = dList.map(function (d) {
      var upd = analyzeDossierUpdates(d, ds, tr, fList);
      return { id: d.id, titulo: d.titulo, estado: d.estado, requiere_revision: upd.requiere_revision, nuevos_docs: upd.documentos_relevantes.length, nuevas_contras: upd.contradicciones_nuevas.length };
    });

    var contras = (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).map(function (ch) {
      var as = ch.assertion || {};
      var cid = addBFCite(ch.afirmacion_id, 'data/trazabilidad_documental.json', '', '#/trazabilidad', '');
      return { afirmacion: as.contenido_afirmacion || ch.afirmacion_id, estado: 'sin_resolver', cita_id: cid };
    });

    var pendientes = Object.values(currSnap.items.fuentes).filter(function (sf) {
      return sf.state !== 'ok';
    }).map(function (sf) {
      return sf.name + ' [' + sf.state + ']: ' + (sf.message || 'Sin verificación automática');
    });

    var cronologia = []
      .concat(cambiosInst.map(function (c) { return { fecha: c.fecha, categoria: 'Institucional', descripcion: c.titulo, cita_id: c.cita_id }; }))
      .concat(docsNuevos.map(function (d) { return { fecha: d.fecha, categoria: 'Documento', descripcion: d.titulo, cita_id: d.cita_id }; }))
      .concat(contratacionesAct.map(function (t) { return { fecha: t.fecha, categoria: 'Contratación', descripcion: t.titulo, cita_id: t.cita_id }; }))
      .sort(function (a, b) { return String(b.fecha || '').localeCompare(String(a.fecha || '')); })
      .slice(0, 25);

    var epistemic = {
      novedades_nuevas: novedadesDetectadas.filter(function (n) { return n.tipo_novedad !== 'fuente_sin_actualizacion'; }).map(function (n) { return n.elemento_afectado + ' [' + n.cita_id + ']'; }),
      informacion_anterior_recuperada: (ds.oficialesArchivo || []).slice(0, 5).map(function (o) { return (o.titulo || '') + ' (archivo histórico preservado)'; }),
      cambios_confirmados: cambiosInst.slice(0, 8).map(function (c) { return c.titulo + ' [' + c.cita_id + ']'; }),
      cambios_pendientes_verificacion: novedadesDetectadas.filter(function (n) { return n.tipo_novedad === 'fuente_sin_actualizacion' || /prensa/i.test(n.fuente); }).map(function (n) { return n.elemento_afectado + ': ' + n.estado_nuevo; }),
      inferencias: invRel.filter(function (i) { return i.requiere_revision; }).map(function (i) { return 'El dossier "' + i.titulo + '" tiene ' + i.nuevos_docs + ' documento(s) candidato(s) y ' + i.nuevas_contras + ' divergencia(s) por revisar manualmente.'; })
    };

    var objetoAnalisis = targetFollowId
      ? ('Seguimiento específico: ' + ((fList[0] && fList[0].nombre) || targetFollowId))
      : (targetDossierId ? ('Dossier específico: ' + ((dList[0] && dList[0].titulo) || targetDossierId)) : 'Panorama estratégico transversal (todos los seguimientos, dossiers y radares activos)');
    var notaMetodologica = 'Briefing generado localmente sin monitoreo automático 24/7 en segundo plano. Separa explícitamente hechos documentados, citas atribuidas, archivo histórico recuperado, inferencias operativas y brechas de fuentes; distingue fecha de publicación, recolección y detección.';

    var resumen = 'Briefing ejecutivo (' + (desde || 'histórico reciente') + ' → ' + hasta + '): cubre ' + fList.length + ' seguimiento(s), ' + dList.length + ' dossier(s), ' + novedadesDetectadas.length + ' novedad(es) en seguimientos, ' + cambiosInst.length + ' movimiento(s) institucionales, ' + docsNuevos.length + ' documento(s) recientes, ' + contratacionesAct.length + ' contratación(es) y ' + cambiosLeg.length + ' iniciativa(s) legislativas.';

    return {
      titulo: cfg.titulo || 'Briefing Ejecutivo de Seguimiento Estratégico — NEWAR',
      fecha_generacion: nowIso,
      objeto_analisis: objetoAnalisis,
      nota_metodologica: notaMetodologica,
      periodo_analizado: { desde: desde || 'Último lote recolectado', hasta: hasta },
      resumen_ejecutivo: resumen,
      clasificacion_epistemica: epistemic,
      novedades_detectadas: novedadesDetectadas,
      cambios_institucionales: cambiosInst,
      documentos_nuevos: docsNuevos,
      contrataciones_actualizadas: contratacionesAct,
      cambios_legislativos: cambiosLeg,
      cronologia: cronologia,
      investigaciones_relacionadas: invRel,
      contradicciones: contras,
      informacion_pendiente: pendientes.length ? pendientes : ['Todas las fuentes consultadas registran estado operativo; verificar actualizaciones periódicas de recolectores.'],
      fuentes_consultadas: citations
    };
  }

  function briefingToMarkdown(brief) {
    var b = brief || {};
    var ep = b.clasificacion_epistemica || {};
    var lines = [];
    lines.push('# ' + (b.titulo || 'Briefing Ejecutivo NEWAR'));
    lines.push('**Generado:** ' + (b.fecha_generacion || ''));
    if (b.objeto_analisis) lines.push('**Objeto analizado:** ' + b.objeto_analisis);
    if (b.nota_metodologica) lines.push('**Nota metodológica:** ' + b.nota_metodologica);
    lines.push('');
    lines.push('## 1. Período analizado');
    lines.push('- Desde: ' + ((b.periodo_analizado && b.periodo_analizado.desde) || 'N/D') + ' · Hasta: ' + ((b.periodo_analizado && b.periodo_analizado.hasta) || 'N/D'));
    lines.push('');
    lines.push('## 2. Resumen ejecutivo');
    lines.push(b.resumen_ejecutivo || '');
    lines.push('');
    lines.push('### Distinción metodológica de estados');
    lines.push('- **Novedades nuevas:** ' + (ep.novedades_nuevas || []).length);
    lines.push('- **Información anterior recuperada:** ' + (ep.informacion_anterior_recuperada || []).length);
    lines.push('- **Cambios confirmados:** ' + (ep.cambios_confirmados || []).length);
    lines.push('- **Pendientes de verificación:** ' + (ep.cambios_pendientes_verificacion || []).length);
    lines.push('- **Inferencias operativas:** ' + (ep.inferencias || []).length);
    lines.push('');
    lines.push('## 3. Novedades detectadas (' + (b.novedades_detectadas || []).length + ')');
    (b.novedades_detectadas || []).forEach(function (n) {
      lines.push('- [' + n.relevancia_operativa + '] **' + n.elemento_afectado + '**: ' + n.estado_nuevo + ' (Antes: ' + n.estado_anterior + ') [' + (n.cita_id || '') + ']');
    });
    lines.push('');
    lines.push('## 4. Cambios institucionales (' + (b.cambios_institucionales || []).length + ')');
    (b.cambios_institucionales || []).forEach(function (c) { lines.push('- **' + (c.fecha || 's/f') + '** — ' + c.titulo + ' [' + c.cita_id + ']'); });
    lines.push('');
    lines.push('## 5. Documentos nuevos (' + (b.documentos_nuevos || []).length + ')');
    (b.documentos_nuevos || []).forEach(function (d) { lines.push('- ' + d.titulo + ' (*' + d.organismo + '*, ' + (d.fecha || 's/f') + ') [' + d.cita_id + ']'); });
    lines.push('');
    lines.push('## 6. Contrataciones y procedimientos actualizados (' + (b.contrataciones_actualizadas || []).length + ')');
    (b.contrataciones_actualizadas || []).forEach(function (t) { lines.push('- ' + t.titulo + ' — ' + t.organismo + ' (' + t.estado + ') [' + t.cita_id + ']'); });
    lines.push('');
    lines.push('## 7. Cambios legislativos (' + (b.cambios_legislativos || []).length + ')');
    (b.cambios_legislativos || []).forEach(function (l) { lines.push('- ' + l.camara + ': ' + l.titulo + ' [' + l.cita_id + ']'); });
    lines.push('');
    lines.push('## 8. Cronología (' + (b.cronologia || []).length + ')');
    (b.cronologia || []).forEach(function (cr) { lines.push('- **' + (cr.fecha || 's/f') + '** [' + cr.categoria + '] ' + cr.descripcion + ' [' + cr.cita_id + ']'); });
    lines.push('');
    lines.push('## 9. Investigaciones relacionadas (' + (b.investigaciones_relacionadas || []).length + ')');
    (b.investigaciones_relacionadas || []).forEach(function (inv) { lines.push('- ' + inv.titulo + ' (' + inv.estado + ')' + (inv.requiere_revision ? ' — *Requiere revisión*' : '')); });
    lines.push('');
    lines.push('## 10. Contradicciones (' + (b.contradicciones || []).length + ')');
    (b.contradicciones || []).forEach(function (co) { lines.push('- ' + co.afirmacion + ' [' + co.estado + '] [' + co.cita_id + ']'); });
    lines.push('');
    lines.push('## 11. Información pendiente y brechas');
    (b.informacion_pendiente || []).forEach(function (p) { lines.push('- ' + p); });
    lines.push('');
    lines.push('## 12. Fuentes consultadas (' + (b.fuentes_consultadas || []).length + ')');
    (b.fuentes_consultadas || []).forEach(function (f) { lines.push('- **[' + f.id + ']** ' + f.titulo + ' — *' + f.fuente + '*' + (f.url ? ' — ' + f.url : (f.href ? ' — ' + f.href : ''))); });
    return lines.join('\n');
  }

  /* ---------- Portabilidad, Respaldo y Restauración sin duplicación (§11) ---------- */
  function computeBundleChecksum(payloadWithoutHash) {
    var clone = {
      schema: payloadWithoutHash.schema,
      version: payloadWithoutHash.version,
      exported_at: payloadWithoutHash.exported_at,
      dossiers_pro: (payloadWithoutHash.dossiers_pro || []).map(function (d) { return [d.id, d.titulo, d.estado, (d.historial_modificaciones || []).length].join(':'); }),
      seguimientos: (payloadWithoutHash.seguimientos || []).map(function (s) { return [s.tipo, s.id, s.estado, (s.historial_novedades || []).length].join(':'); }),
      dossiers_clasicos: (payloadWithoutHash.dossiers_clasicos || []).length,
      seguimientos_clasicos: (payloadWithoutHash.seguimientos_clasicos || []).length
    };
    return stableContentHash(JSON.stringify(clone));
  }

  function exportWorkspaceBundle(state) {
    var st = state || {};
    var dossiersPro = (Array.isArray(st.dossiers_pro) ? st.dossiers_pro : []).map(normalizeDossierPro);
    var seguimientos = (Array.isArray(st.seguimientos) ? st.seguimientos : []).map(normalizeStrategicFollow);
    var dossiersClas = Array.isArray(st.dossiers_clasicos) ? st.dossiers_clasicos : [];
    var sigClas = Array.isArray(st.seguimientos_clasicos) ? st.seguimientos_clasicos : [];
    var snapshots = Array.isArray(st.snapshots) ? st.snapshots : [];

    var body = {
      schema: 'newar_workspace_bundle_v1',
      version: 1,
      exported_at: new Date().toISOString(),
      plataforma: 'NEWAR · Nexus Consultora',
      nota_portabilidad: 'Archivo portable local. Permite respaldo, migración entre dispositivos y restauración sin backend externo ni duplicación.',
      counts: {
        dossiers_pro: dossiersPro.length,
        seguimientos: seguimientos.length,
        dossiers_clasicos: dossiersClas.length,
        seguimientos_clasicos: sigClas.length,
        snapshots: snapshots.length
      },
      dossiers_pro: dossiersPro,
      seguimientos: seguimientos,
      dossiers_clasicos: dossiersClas,
      seguimientos_clasicos: sigClas,
      snapshots: snapshots
    };
    body.integrity_hash = computeBundleChecksum(body);
    return body;
  }

  function sanitizePlainObject(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (Array.isArray(obj)) return obj.map(sanitizePlainObject);
    var out = {};
    Object.keys(obj).forEach(function (k) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') return;
      out[k] = sanitizePlainObject(obj[k]);
    });
    return out;
  }

  function validateAndMergeWorkspaceBundle(rawInput, currentState, opts) {
    var cfg = opts || {};
    var parsed = rawInput;
    if (typeof rawInput === 'string') {
      try {
        parsed = JSON.parse(rawInput);
      } catch (e) {
        return { bundle_ok: false, error: 'El archivo no contiene JSON válido.', integrity_verified: false };
      }
    }
    if (!parsed || typeof parsed !== 'object') {
      return { bundle_ok: false, error: 'Formato de respaldo incompatible.', integrity_verified: false };
    }
    parsed = sanitizePlainObject(parsed);

    var integrityVerified = 'legacy_sin_hash';
    var incomingDossiers = [];
    var incomingFollows = [];
    var incomingLegacyDos = [];
    var incomingLegacySig = [];
    var incomingSnaps = [];

    if (parsed.schema === 'newar_workspace_bundle_v1') {
      var expected = computeBundleChecksum(parsed);
      integrityVerified = parsed.integrity_hash === expected;
      if (integrityVerified === false && !cfg.allowCorruptedHash) {
        return {
          bundle_ok: false,
          integrity_verified: false,
          error: 'Verificación de integridad fallida (hash no coincide con el contenido del respaldo).'
        };
      }
      incomingDossiers = Array.isArray(parsed.dossiers_pro) ? parsed.dossiers_pro : [];
      incomingFollows = Array.isArray(parsed.seguimientos) ? parsed.seguimientos : [];
      incomingLegacyDos = Array.isArray(parsed.dossiers_clasicos) ? parsed.dossiers_clasicos : [];
      incomingLegacySig = Array.isArray(parsed.seguimientos_clasicos) ? parsed.seguimientos_clasicos : [];
      incomingSnaps = Array.isArray(parsed.snapshots) ? parsed.snapshots : [];
    } else if (Array.isArray(parsed)) {
      if (parsed.every(function (x) { return x && ('seguido_at' in x || 'tipo' in x && !('pregunta_central' in x)); })) {
        incomingFollows = parsed;
      } else {
        incomingDossiers = parsed;
      }
    } else if (parsed.titulo && ('pregunta_central' in parsed || 'historial_modificaciones' in parsed || 'entidades_documentadas' in parsed)) {
      incomingDossiers = [parsed];
    } else {
      return { bundle_ok: false, error: 'Estructura JSON no reconocida como dossier ni respaldo NEWAR.', integrity_verified: false };
    }

    var cur = currentState || {};
    var curDossiers = (Array.isArray(cur.dossiers_pro) ? cur.dossiers_pro : []).map(normalizeDossierPro);
    var curFollows = (Array.isArray(cur.seguimientos) ? cur.seguimientos : []).map(normalizeStrategicFollow);
    var curLegDos = Array.isArray(cur.dossiers_clasicos) ? cur.dossiers_clasicos.slice() : [];
    var curLegSig = Array.isArray(cur.seguimientos_clasicos) ? cur.seguimientos_clasicos.slice() : [];
    var curSnaps = Array.isArray(cur.snapshots) ? cur.snapshots.slice() : [];

    var addedDossiers = 0, mergedDossiers = 0, skippedDossiers = 0;
    var addedFollows = 0, mergedFollows = 0, skippedFollows = 0;
    var conflicts = [];

    function mergeArrayUnique(a, b, keyFn) {
      var seen = new Set(a.map(keyFn));
      var out = a.slice();
      b.forEach(function (item) {
        var k = keyFn(item);
        if (!seen.has(k)) {
          seen.add(k);
          out.push(item);
        }
      });
      return out;
    }

    function tsMillis(iso) {
      var n = Date.parse(String(iso || ''));
      return isNaN(n) ? 0 : n;
    }

    var dosById = Object.create(null);
    curDossiers.forEach(function (d, idx) { dosById[d.id] = idx; });

    incomingDossiers.map(normalizeDossierPro).forEach(function (inc) {
      if (!(inc.id in dosById)) {
        dosById[inc.id] = curDossiers.length;
        curDossiers.push(inc);
        addedDossiers++;
      } else {
        var idx = dosById[inc.id];
        var ex = curDossiers[idx];
        var sameState = ex.historial_modificaciones.length === inc.historial_modificaciones.length
          && ex.actualizado_at === inc.actualizado_at
          && ex.pregunta_central === inc.pregunta_central
          && ex.objetivo === inc.objetivo
          && ex.estado === inc.estado
          && ex.hechos_comprobados.length === inc.hechos_comprobados.length
          && ex.conclusiones_respaldadas.length === inc.conclusiones_respaldadas.length;
        if (sameState) {
          skippedDossiers++;
        } else {
          var incNewer = (tsMillis(inc.actualizado_at) - tsMillis(ex.actualizado_at)) > 1000;
          if (ex.pregunta_central !== inc.pregunta_central || ex.estado !== inc.estado || ex.objetivo !== inc.objetivo) {
            conflicts.push({
              tipo: 'dossier',
              id: inc.id,
              titulo: inc.titulo,
              prioridad_aplicada: incNewer ? 'importada (más reciente)' : 'local (conservada)',
              detalle: 'Diferencia entre versión local (' + (ex.actualizado_at || 's/f') + ') e importada (' + (inc.actualizado_at || 's/f') + '). Se conservó el encuadre ' + (incNewer ? 'importado por ser posterior' : 'local') + ' y se fusionaron todas las evidencias y conclusiones sin pérdidas.'
            });
          }
          var baseScalar = incNewer ? {
            titulo: inc.titulo || ex.titulo,
            tipo_investigacion: inc.tipo_investigacion || ex.tipo_investigacion,
            pregunta_central: inc.pregunta_central || ex.pregunta_central,
            objetivo: inc.objetivo || ex.objetivo,
            alcance: inc.alcance || ex.alcance,
            estado: inc.estado || ex.estado
          } : {
            titulo: ex.titulo || inc.titulo,
            tipo_investigacion: ex.tipo_investigacion || inc.tipo_investigacion,
            pregunta_central: ex.pregunta_central || inc.pregunta_central,
            objetivo: ex.objetivo || inc.objetivo,
            alcance: ex.alcance || inc.alcance,
            estado: ex.estado || inc.estado
          };
          var merged = Object.assign({}, ex, baseScalar, {
            documentos_vinculados: mergeArrayUnique(ex.documentos_vinculados, inc.documentos_vinculados, function (x) { return x.doc_id || x.titulo; }),
            entidades_documentadas: mergeArrayUnique(ex.entidades_documentadas, inc.entidades_documentadas, function (x) { return (x.tipo || '') + ':' + (x.id || x.label); }),
            contrataciones_vinculadas: mergeArrayUnique(ex.contrataciones_vinculadas, inc.contrataciones_vinculadas, function (x) { return x.id || x.titulo; }),
            acontecimientos: mergeArrayUnique(ex.acontecimientos, inc.acontecimientos, function (x) { return (x.fecha || '') + '|' + (x.titulo || x); }),
            hechos_comprobados: mergeArrayUnique(ex.hechos_comprobados, inc.hechos_comprobados, function (x) { return typeof x === 'string' ? x : x.texto; }),
            declaraciones_atribuidas: mergeArrayUnique(ex.declaraciones_atribuidas, inc.declaraciones_atribuidas, function (x) { return (x.persona || '') + '|' + (x.cita_exacta || x.texto || x); }),
            cronologia: mergeArrayUnique(ex.cronologia, inc.cronologia, function (x) { return (x.fecha || '') + '|' + (x.hecho || x.texto || x); }),
            contradicciones: mergeArrayUnique(ex.contradicciones, inc.contradicciones, function (x) { return typeof x === 'string' ? x : x.descripcion; }),
            hipotesis: mergeArrayUnique(ex.hipotesis, inc.hipotesis, function (x) { return x.texto; }),
            pendientes: mergeArrayUnique(ex.pendientes, inc.pendientes, function (x) { return typeof x === 'string' ? x : x.texto; }),
            conclusiones_respaldadas: mergeArrayUnique(ex.conclusiones_respaldadas, inc.conclusiones_respaldadas, function (x) { return typeof x === 'string' ? x : x.texto; }),
            historial_modificaciones: mergeArrayUnique(ex.historial_modificaciones, inc.historial_modificaciones, function (x) { return x.fecha + '|' + x.accion + '|' + x.detalle; })
          });
          curDossiers[idx] = appendDossierRevision(merged, 'importacion', 'fusion_respaldo', 'Fusión sin duplicados desde respaldo portable');
          mergedDossiers++;
        }
      }
    });

    var folByKey = Object.create(null);
    curFollows.forEach(function (f, idx) { folByKey[f.tipo + '|' + f.id] = idx; });
    incomingFollows.map(normalizeStrategicFollow).forEach(function (incF) {
      var fk = incF.tipo + '|' + incF.id;
      if (!(fk in folByKey)) {
        folByKey[fk] = curFollows.length;
        curFollows.push(incF);
        addedFollows++;
      } else {
        var fIdx = folByKey[fk];
        var exF = curFollows[fIdx];
        if (exF.estado === incF.estado && exF.historial_novedades.length === incF.historial_novedades.length && exF.objetivo === incF.objetivo && exF.observaciones === incF.observaciones) {
          skippedFollows++;
        } else {
          var incFNewer = (tsMillis(incF.ultima_revision) - tsMillis(exF.ultima_revision)) > 1000;
          if (exF.estado !== incF.estado || exF.objetivo !== incF.objetivo) {
            conflicts.push({
              tipo: 'seguimiento',
              id: incF.id,
              titulo: incF.nombre,
              prioridad_aplicada: incFNewer ? 'importada (más reciente)' : 'local (conservada)',
              detalle: 'Estado/objetivo local (' + exF.estado + ') vs importado (' + incF.estado + '). Se aplicó estado ' + (incFNewer ? 'importado más reciente' : 'local') + ' y se fusionó todo el historial.'
            });
          }
          curFollows[fIdx] = Object.assign({}, exF, {
            estado: (incFNewer ? incF.estado : exF.estado) || exF.estado,
            objetivo: (incFNewer ? (incF.objetivo || exF.objetivo) : (exF.objetivo || incF.objetivo)),
            observaciones: (incFNewer ? (incF.observaciones || exF.observaciones) : (exF.observaciones || incF.observaciones)),
            ultima_revision: incFNewer ? incF.ultima_revision : exF.ultima_revision,
            entidades_relacionadas: mergeArrayUnique(exF.entidades_relacionadas, incF.entidades_relacionadas, function (x) { return foldTxt(x); }),
            historial_novedades: mergeArrayUnique(exF.historial_novedades, incF.historial_novedades, function (x) { return x.checkpoint_id || (x.fecha_registro + '|' + x.resumen_estado); }),
            documentos_asociados: mergeArrayUnique(exF.documentos_asociados, incF.documentos_asociados, function (x) { return x.doc_id || x.titulo; }),
            investigaciones_vinculadas: mergeArrayUnique(exF.investigaciones_vinculadas, incF.investigaciones_vinculadas, function (x) { return String(x); })
          });
          mergedFollows++;
        }
      }
    });

    curLegDos = mergeArrayUnique(curLegDos, incomingLegacyDos, function (x) { return JSON.stringify(x); });
    curLegSig = mergeArrayUnique(curLegSig, incomingLegacySig, function (x) { return x && x.id ? String(x.id) : JSON.stringify(x); });
    curSnaps = mergeArrayUnique(curSnaps, incomingSnaps, function (x) { return (x && x.captured_at) + '|' + (x && x.dataset_hash); }).slice(-12);

    return {
      bundle_ok: true,
      integrity_verified: integrityVerified,
      added: { dossiers: addedDossiers, seguimientos: addedFollows },
      updated_merged: { dossiers: mergedDossiers, seguimientos: mergedFollows },
      skipped_duplicates: { dossiers: skippedDossiers, seguimientos: skippedFollows },
      conflicts: conflicts,
      mergedState: {
        dossiers_pro: curDossiers,
        seguimientos: curFollows,
        dossiers_clasicos: curLegDos,
        seguimientos_clasicos: curLegSig,
        snapshots: curSnaps
      },
      summary: 'Respaldo procesado (' + (integrityVerified === true ? 'integridad verificada' : (integrityVerified === 'legacy_sin_hash' ? 'formato legado compatible' : 'hash omitido')) + '): +' + addedDossiers + ' dossiers, +' + addedFollows + ' seguimientos, ' + (mergedDossiers + mergedFollows) + ' fusionados, ' + (skippedDossiers + skippedFollows) + ' duplicados evitados, ' + conflicts.length + ' conflicto(s).'
    };
  }

  /* ---------- Auditoría Automática de Calidad y Completitud Documental (§5) ---------- */
  function auditDataQuality(datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var pers = Array.isArray(ds.personas) ? ds.personas : [];
    var ofs = Array.isArray(ds.oficiales) ? ds.oficiales : [];
    var ofa = Array.isArray(ds.oficialesArchivo) ? ds.oficialesArchivo : [];
    var allDocs = ofs.concat(ofa);
    var proc = ds.procurementIndex || buildProcurementIndex(ofs, ofa, ds.fuentesIndex);
    var docCat = ds.documentCatalog || buildDocumentCatalog(ds, tr);
    var snap = buildDatasetSnapshot(ds, tr);

    // 1. Homónimos y posibles duplicados
    var homonimos = pers.filter(function (p) { return p && p.homonimoDe; }).map(function (p) {
      return { id: p.id, nombre: p.nombre, homonimo_de: p.homonimoDe, cargo: p.cargo || '', href: '#/persona/' + encodeURIComponent(p.id) };
    });
    var nameCounts = Object.create(null);
    pers.forEach(function (p) {
      if (!p || !p.nombre) return;
      var k = foldTxt(p.nombre);
      if (!nameCounts[k]) nameCounts[k] = [];
      nameCounts[k].push(p);
    });
    var duplicadosNombre = Object.keys(nameCounts).filter(function (k) { return nameCounts[k].length > 1; }).map(function (k) {
      return { nombre: nameCounts[k][0].nombre, ids: nameCounts[k].map(function (x) { return x.id; }), cantidad: nameCounts[k].length };
    });

    // 2. Fechas inconsistentes o faltantes
    var docsSinFechaPub = allDocs.filter(function (d) { return !isoDay(d && (d.fecha_publicacion || d.fecha || '')); });
    var fechasInconsistentes = [];
    allDocs.forEach(function (d) {
      var pub = isoDay(d && d.fecha_publicacion);
      var col = isoDay(d && (d.collected_at || d.first_seen));
      if (pub && col && col < pub) {
        fechasInconsistentes.push({ tipo: 'recoleccion_anterior_a_publicacion', titulo: d.titulo || d.id || 'Documento', pub: pub, recoleccion: col });
      }
    });
    pers.forEach(function (p) {
      (p.cargos || []).forEach(function (c) {
        var c0 = c && c.p ? c.p : {};
        var d1 = isoDay(c0.desde || c0.term_start);
        var d2 = isoDay(c0.hasta || c0.term_end);
        if (d1 && d2 && d1 > d2) {
          fechasInconsistentes.push({ tipo: 'mandato_invertido', titulo: (p.nombre || p.id) + ' (' + (c0.cargo || '') + ')', pub: d1, recoleccion: d2 });
        }
      });
    });

    // 3. Registros incompletos
    var persSinVerif = pers.filter(function (p) { return p && !p.verificado_en && !(p.cargos || []).some(function (c) { return c.p && c.p.verificado_en; }); });
    var persSinFuente = pers.filter(function (p) { return p && !p.source_url && !(p.cargos || []).some(function (c) { return c.p && c.p.source_url; }); });
    var procSinMonto = (proc.items || []).filter(function (t) { return !t.presupuesto_o_monto_mencionado; });
    var procSinNum = (proc.items || []).filter(function (t) { return !t.numero_procedimiento; });

    // 4. Fuentes desactualizadas o con fallas
    var fuentesConFalla = Object.values((snap.items && snap.items.fuentes) || {}).filter(function (s) { return s.state !== 'ok'; });
    var indecNoAct = (ds.indec && Array.isArray(ds.indec.no_actualizados)) ? ds.indec.no_actualizados : [];

    // 5. Contradicciones sin resolver y afirmaciones rechazadas
    var contradiccionesAbiertas = (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).map(function (ch) {
      var as = ch.assertion || {};
      return { afirmacion_id: ch.afirmacion_id, contenido: as.contenido_afirmacion || '', evidencias: (ch.evidences || []).length, href: '#/trazabilidad' };
    });
    var afirmacionesRechazadas = (tr.chains || []).filter(function (ch) { return ch && ch.assertion && ch.assertion.vigencia === 'rechazada'; }).map(function (ch) {
      return { afirmacion_id: ch.afirmacion_id, contenido: ch.assertion.contenido_afirmacion || '', href: '#/trazabilidad' };
    });

    // 6. Documentos con acceso restringido o sin texto extraído
    var docsLimitados = (docCat.items || []).filter(function (d) {
      return d.estado_lectura !== 'texto_disponible' && d.estado_lectura !== 'solo_metadatos';
    });

    var totalFuentesMon = Object.keys((snap.items && snap.items.fuentes) || {}).length;
    var pctPersonasConVerif = pers.length ? Math.round(((pers.length - persSinVerif.length) / pers.length) * 100) : 0;
    var pctPersonasConFuente = pers.length ? Math.round(((pers.length - persSinFuente.length) / pers.length) * 100) : 0;
    var pctDocsConFecha = allDocs.length ? Math.round(((allDocs.length - docsSinFechaPub.length) / allDocs.length) * 100) : 0;
    var pctFuentesOk = totalFuentesMon ? Math.round(((totalFuentesMon - fuentesConFalla.length) / totalFuentesMon) * 100) : 0;

    return {
      nota_metodologica: 'Este panel mide únicamente completitud y consistencia técnica/documental de los archivos reales cargados. No calcula ni emite puntajes de credibilidad política ni reputación sobre personas o instituciones.',
      indice_completitud_documental: {
        pct_personas_con_fuente: pctPersonasConFuente,
        pct_personas_con_verificado_en: pctPersonasConVerif,
        pct_oficiales_con_fecha_publicacion: pctDocsConFecha,
        pct_fuentes_monitoreadas_ok: pctFuentesOk,
        es_credibilidad_politica: false
      },
      resumen_hallazgos: {
        total_personas: pers.length,
        homonimos_aislados: homonimos.length,
        duplicados_nombre_detectados: duplicadosNombre.length,
        oficiales_total: allDocs.length,
        oficiales_sin_fecha_publicacion: docsSinFechaPub.length,
        fechas_inconsistentes: fechasInconsistentes.length,
        personas_sin_verificado_en: persSinVerif.length,
        personas_sin_source_url: persSinFuente.length,
        contrataciones_total: (proc.items || []).length,
        contrataciones_sin_monto_en_titulo: procSinMonto.length,
        contrataciones_sin_numero_procedimiento: procSinNum.length,
        fuentes_con_falla_o_estado_parcial: fuentesConFalla.length,
        indicadores_indec_no_actualizados: indecNoAct.length,
        contradicciones_sin_resolver: contradiccionesAbiertas.length,
        afirmaciones_rechazadas: afirmacionesRechazadas.length,
        documentos_bloqueados_o_ocr: docsLimitados.length
      },
      detalles: {
        homonimos: homonimos.slice(0, 20),
        duplicados_nombre: duplicadosNombre.slice(0, 20),
        fechas_inconsistentes: fechasInconsistentes.slice(0, 20),
        personas_sin_verificado_en: persSinVerif.slice(0, 25).map(function (p) { return { id: p.id, nombre: p.nombre, cargo: p.cargo || '', href: '#/persona/' + encodeURIComponent(p.id) }; }),
        fuentes_con_falla: fuentesConFalla,
        indec_no_actualizados: indecNoAct.map(function (x) { return { id: x.id || x.nombre || 'INDEC', motivo: x.motivo || x.estado || 'Sin actualización reciente' }; }),
        contradicciones_sin_resolver: contradiccionesAbiertas,
        afirmaciones_rechazadas: afirmacionesRechazadas,
        documentos_limitados: docsLimitados.slice(0, 20).map(function (d) { return { doc_id: d.doc_id, titulo: d.titulo, estado_lectura: d.estado_lectura, href: '#/documento/' + encodeURIComponent(d.doc_id) }; })
      }
    };
  }

  /* ---------- Casos Demostrativos Construidos Estrictamente con Datos Reales (§8) ---------- */
  function buildDemoWorkspaceSeed(datasets, traceIndex) {
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var proc = ds.procIdx || ds.procurementIndex || buildProcurementIndex(ds.oficiales, ds.oficialesArchivo, ds.fuentesIndex);
    var ses = Array.isArray(ds.sesiones) ? ds.sesiones : [];
    var nowIso = new Date().toISOString();

    var munItems = (proc.items || []).filter(function (t) {
      return /municipalidad|salta|gobierno|economia/i.test((t.organismo || '') + ' ' + (t.titulo || ''));
    }).slice(0, 3);
    if (!munItems.length) munItems = (proc.items || []).slice(0, 3);

    var demo1 = normalizeDossierPro({
      id: 'demo-municipalidad-contrataciones',
      titulo: '[Demo real] Municipalidad y Provincia de Salta — Contrataciones y Boletín',
      tipo_investigacion: 'economico',
      es_demostracion: true,
      pregunta_central: '¿Qué procedimientos de contratación y actos oficiales recientes vinculan a la Municipalidad de Salta y reparticiones provinciales con compras públicas indexadas?',
      objetivo: 'Demostrar el flujo completo desde búsqueda real, vinculación de contrataciones del Boletín/CKAN, separación epistémica y generación de informe verificable.',
      alcance: 'Registros reales de contrataciones oficiales, Boletín Oficial Municipal/Provincial y compras indexadas disponibles en NEWAR.',
      estado: 'activo',
      creado_at: nowIso,
      actualizado_at: nowIso,
      entidades_documentadas: [{ id: 'Municipalidad de la Ciudad de Salta', tipo: 'organismo', label: 'Municipalidad de la Ciudad de Salta', href: '#/instituciones', nota: 'Organismo seleccionado automáticamente de contrataciones reales' }],
      contrataciones_vinculadas: munItems.map(function (t) {
        return { id: t.id, titulo: t.titulo, organismo: t.organismo || 'Municipalidad de la Ciudad de Salta', monto: t.presupuesto_o_monto_mencionado || '', fecha: isoDay(t.fecha_publicacion), url: t.url_original || '', href: '#/licitaciones/' + encodeURIComponent(t.id) };
      }),
      hechos_comprobados: munItems.slice(0, 2).map(function (t) {
        return { texto: 'Procedimiento indexado: ' + t.titulo + (t.numero_procedimiento ? ' (' + t.numero_procedimiento + ')' : ''), fuente: (t.organismo || 'Oficial') + ' · ' + (isoDay(t.fecha_publicacion) || 's/f'), url: t.url_original || '' };
      }),
      hipotesis: [{ texto: 'Hipótesis de trabajo: verificar si las contrataciones simples y licitaciones publicadas derivaron en adjudicación posterior con monto informado.', etiqueta: 'hipotesis_de_trabajo', estado: 'abierta', fuente_ref: '' }],
      pendientes: [{ texto: 'Contrastar ofertas y dictámenes de adjudicación cuando no figure el monto en el aviso inicial.' }],
      conclusiones_respaldadas: munItems.length ? [{ texto: 'Existen ' + munItems.length + ' procedimientos reales indexados seleccionados en esta muestra de contrataciones de Salta (' + (proc.stats && proc.stats.total ? proc.stats.total + ' en el índice total' : '') + ').', citas: munItems.map(function (t) { return t.numero_procedimiento || t.id; }).join(', ') }] : []
    });

    var muniSes = ses.filter(function (s) { return s && (s.camara || s.municipio || s.titulo); }).slice(0, 2);
    var demo2 = normalizeDossierPro({
      id: 'demo-legislativo-territorial',
      titulo: '[Demo real] Agenda Legislativa y Órdenes del Día — Salta',
      tipo_investigacion: 'legislativo',
      es_demostracion: true,
      pregunta_central: '¿Qué expedientes y despachos ingresaron recientemente en las órdenes del día legislativas y cómo se conectan con autoridades vigentes?',
      objetivo: 'Mostrar el seguimiento de órdenes del día y la conexión entre cámaras, concejos y personas públicas.',
      alcance: 'Órdenes del día recolectadas en data/orden_del_dia.json y autoridades parlamentarias.',
      estado: 'activo',
      creado_at: nowIso,
      actualizado_at: nowIso,
      entidades_documentadas: [{ id: 'Cámara de Diputados de Salta', tipo: 'organismo', label: 'Cámara de Diputados de Salta', href: '#/legislativo', nota: 'Cámara legislativa provincial' }],
      hechos_comprobados: muniSes.map(function (s) {
        return { texto: 'Orden del día / sesión registrada: ' + String(s.titulo || s.texto || s.resumen || s.id).slice(0, 120), fuente: s.camara || 'data/orden_del_dia.json', url: s.url || '' };
      }),
      pendientes: [{ texto: 'Comprobar votación efectiva en acta taquigráfica cuando la cámara no publique resultado nominal automático.' }]
    });

    var realContras = (tr.chains || []).filter(function (ch) { return ch && ch.hasContradiction; }).slice(0, 2);
    var docEntries = Object.values(tr.byDocId || {});
    var blockedEntry = docEntries.find(function (e) { return e && e.document && e.document.estado_disponibilidad && e.document.estado_disponibilidad !== 'disponible'; });
    var blockedDoc = blockedEntry ? blockedEntry.document : null;
    var demo3 = normalizeDossierPro({
      id: 'demo-trazabilidad-brechas',
      titulo: '[Demo real] Control Epistémico — Contradicciones y Fuentes Bloqueadas',
      tipo_investigacion: 'transversal',
      es_demostracion: true,
      pregunta_central: '¿Qué afirmaciones registran evidencia contradictoria abierta y qué documentos oficiales presentan bloqueo de extracción automática?',
      objetivo: 'Demostrar cómo NEWAR conserva contradicciones sin resolverlas artificialmente y documenta bloqueos de acceso.',
      alcance: 'Cadena de trazabilidad completa en data/trazabilidad_documental.json.',
      estado: 'activo',
      creado_at: nowIso,
      actualizado_at: nowIso,
      documentos_vinculados: blockedDoc ? [{ doc_id: blockedDoc.documento_id, titulo: blockedDoc.titulo || blockedDoc.documento_id, fecha: isoDay(blockedDoc.fecha_publicacion) || '', url: blockedDoc.url_original || blockedDoc.url_canonica || '', href: '#/trazabilidad/' + encodeURIComponent(blockedDoc.documento_id) }] : [],
      hechos_comprobados: realContras.slice(0, 1).map(function (ch) {
        return { texto: 'Cadena con contradicción documentada: ' + ((ch.assertion && ch.assertion.contenido_afirmacion) || ch.afirmacion_id), fuente: 'data/trazabilidad_documental.json (' + ch.afirmacion_id + ')', url: '' };
      }).concat(blockedDoc ? [{ texto: 'Documento con disponibilidad restringida (' + blockedDoc.estado_disponibilidad + '): ' + (blockedDoc.titulo || blockedDoc.documento_id), fuente: blockedDoc.documento_id, url: blockedDoc.url_original || '' }] : []),
      contradicciones: realContras.map(function (ch) {
        return { descripcion: (ch.assertion && ch.assertion.contenido_afirmacion) || ch.afirmacion_id, estado: 'sin_resolver' };
      }),
      pendientes: [{ texto: 'Verificar manualmente fuentes marcadas con bloqueo HTTP 403 o estado no actualizado antes de cerrar conclusiones.' }]
    });

    var demoFollows = [
      normalizeStrategicFollow({
        tipo: 'organismo',
        nombre: 'Municipalidad de la Ciudad de Salta',
        titulo: 'Municipalidad de la Ciudad de Salta',
        objetivo: 'Monitorear nuevas contrataciones, resoluciones y cambios vinculados a la Municipalidad de Salta.',
        entidades_relacionadas: ['Municipalidad de la Ciudad de Salta', 'Contrataciones'],
        investigaciones_vinculadas: [demo1.id],
        observaciones: 'Seguimiento demostrativo generado con datos reales del repositorio.',
        href: '#/instituciones'
      }),
      normalizeStrategicFollow({
        tipo: 'tematica_legislativa',
        nombre: 'Presupuesto y Órdenes del Día',
        titulo: 'Presupuesto y Órdenes del Día',
        objetivo: 'Detectar nuevos ingresos parlamentarios sobre presupuesto y obra pública.',
        entidades_relacionadas: ['Presupuesto', 'Obras Públicas'],
        investigaciones_vinculadas: [demo2.id],
        observaciones: 'Seguimiento demostrativo vinculado a órdenes del día reales.',
        href: '#/sesiones'
      })
    ];

    return {
      dossiers: [demo1, demo2, demo3],
      seguimientos: demoFollows
    };
  }

  function enrichMonitoringQuery(enriched, rawQuery, datasets, traceIndex) {
    var q = String(rawQuery || '').trim();
    var qFold = foldTxt(q);
    var ds = datasets || {};
    var tr = traceIndex || buildTraceIndex(ds.trazabilidad, ds.fuentesIndex);
    var isMonitorIntent = /(novedad|que cambio|ultima revision|dejaron de actualizar|desactualiz|necesita[rn]? actualiz|requiere[n]? actualiz|dossier[es]*.*actualiz|seguimiento|contradicciones nuevas|revisar ahora)/.test(qFold);
    if (!isMonitorIntent) return enriched;

    var follows = (Array.isArray(ds.follows) ? ds.follows : []).map(normalizeStrategicFollow);
    var dossiers = (Array.isArray(ds.dossiersPro) ? ds.dossiersPro : []).map(normalizeDossierPro);
    var snap = buildDatasetSnapshot(ds, tr);
    var rad = buildChangeRadar(ds);

    var extraFacts = [];
    var extraMissing = [];
    var extraCits = (enriched.fuentes_citadas || []).slice();
    var citeM = function (label, source, date, href, url) {
      var id = 'F' + (extraCits.length + 1);
      extraCits.push({ id: id, label: label, source: source, date: date || '', href: href || '', url: url || '', kind: 'seguimiento' });
      return id;
    };

    // Fuentes que dejaron de actualizarse / tienen error real en *_status.json
    var brokenSources = Object.values(snap.items.fuentes).filter(function (s) { return s.state !== 'ok'; });
    if (brokenSources.length) {
      brokenSources.forEach(function (sf) {
        var cId = citeM(sf.name + ' (' + sf.state + ')', 'Archivos *_status.json', isoDay(sf.checked_at), '#/fuentes', sf.url);
        extraFacts.push({
          texto: 'Fuente sin actualización automática o con falla (' + sf.state + '): ' + sf.name + ' — última comprobación: ' + (isoDay(sf.checked_at) || 's/d') + (sf.fallos_seguidos ? ' (' + sf.fallos_seguidos + ' fallos seguidos)' : '') + '. ' + (sf.message || ''),
          cita: cId,
          href: '#/fuentes',
          url: sf.url
        });
      });
    }

    // Dossiers que necesitan actualización o tienen contradicciones/nuevos docs
    var affectedDos = dossiers.filter(function (d) { return d.estado === 'activo'; }).map(function (d) {
      return { dossier: d, check: analyzeDossierUpdates(d, ds, tr, follows) };
    }).filter(function (x) { return x.check.requiere_revision; });
    affectedDos.forEach(function (x) {
      var cId = citeM('Dossier: ' + x.dossier.titulo, 'Espacio de Dossiers', isoDay(x.dossier.actualizado_at), '#/casos', '');
      extraFacts.push({
        texto: 'El dossier activo "' + x.dossier.titulo + '" requiere revisión: ' + x.check.documentos_relevantes.length + ' documento(s) nuevo(s) coincidente(s), ' + x.check.informacion_nueva.length + ' novedad(es), ' + x.check.afirmaciones_a_revisar.length + ' afirmación(es) por contrastar y ' + x.check.contradicciones_nuevas.length + ' contradicción(es) abierta(s).',
        cita: cId,
        href: '#/casos',
        url: ''
      });
    });

    // Novedades en seguimientos activos
    var totalNovSeg = 0;
    follows.filter(function (f) { return f.estado === 'activo'; }).forEach(function (f) {
      var ev = evaluateStrategicFollow(f, ds, tr, dossiers);
      totalNovSeg += ev.novedades_count;
      ev.novedades.slice(0, 4).forEach(function (n) {
        var cId = citeM(n.elemento_afectado, n.fuente, n.fecha_publicacion, (n.documento_respaldo && n.documento_respaldo.href) || '#/seguimientos', n.documento_respaldo && n.documento_respaldo.url);
        extraFacts.push({
          texto: '[Seguimiento: ' + f.nombre + '] ' + n.elemento_afectado + ' — ' + n.estado_nuevo + ' (Prioridad operativa: ' + n.relevancia_operativa + ').',
          cita: cId,
          href: '#/seguimientos',
          url: (n.documento_respaldo && n.documento_respaldo.url) || ''
        });
      });
    });

    if (!follows.length) extraMissing.push('No hay seguimientos estratégicos creados localmente en esta sesión; las novedades de radar se muestran sobre el conjunto global de datos cargados.');
    if (!dossiers.length) extraMissing.push('No se recibieron dossiers activos en el contexto actual; podés crear o importar dossiers en Trabajo → Casos.');

    // Siempre aportar cambios recientes del radar institucional como hechos trazables
    (rad.eventos || []).slice(0, 5).forEach(function (ev) {
      var cId = citeM(ev.titulo, ev.fuente, ev.fecha, ev.href, ev.url);
      extraFacts.push({
        texto: '[' + ev.categoria + '] ' + ev.titulo + (ev.fecha ? ' (' + ev.fecha + ')' : ''),
        cita: cId,
        href: ev.href,
        url: ev.url
      });
    });

    var hechosFinal = extraFacts.concat(enriched.hechos_documentados || []);
    return Object.assign({}, enriched, {
      has_sufficient_evidence: hechosFinal.length > 0,
      resumen_directo: 'Consulta de seguimiento operativo (' + brokenSources.length + ' fuente(s) con falla/brecha, ' + affectedDos.length + ' dossier(s) con novedades, ' + totalNovSeg + ' alerta(s) en seguimientos activos y ' + rad.total + ' eventos en Radar).',
      hechos_documentados: hechosFinal.slice(0, 20),
      fuentes_citadas: extraCits,
      faltantes_y_limites: Array.from(new Set((enriched.faltantes_y_limites || []).concat(extraMissing).concat(['No afirma monitoreo en tiempo real; opera sobre las fechas de verificación de cada recolector.']))),
      report_suggestion: { tipo: 'briefing', kind: 'briefing', targetId: 'general', target: 'general', href: '#/informes/briefing:general', label: 'Generar Briefing Ejecutivo de Novedades' }
    });
  }

  function runProfessionalQuery(rawQuery, datasets, traceIndex) {
    var base = runInvestigativeQuery(rawQuery, datasets, traceIndex);
    var enriched = enrichInvestigativeQuery(base, datasets, traceIndex);
    return enrichMonitoringQuery(enriched, rawQuery, datasets, traceIndex);
  }

  return {
    foldTxt: foldTxt,
    safeUrl: safeUrl,
    getHost: getHost,
    normDeptoKey: normDeptoKey,
    tokenScore: tokenScore,
    matchTextScore: matchTextScore,
    isoDay: isoDay,
    inDateRange: inDateRange,
    extractMetadataCodes: extractMetadataCodes,
    buildTraceIndex: buildTraceIndex,
    resolveSourceForRecord: resolveSourceForRecord,
    groupMunicipalitiesByDepto: groupMunicipalitiesByDepto,
    getInstitutionDetail: getInstitutionDetail,
    buildDocumentCatalog: buildDocumentCatalog,
    findRelatedDocuments: findRelatedDocuments,
    searchDocumentText: searchDocumentText,
    isProcurementRecord: isProcurementRecord,
    extractTenderMetadata: extractTenderMetadata,
    buildProcurementIndex: buildProcurementIndex,
    buildOrganizationsIndex: buildOrganizationsIndex,
    buildCkanAndObrasSummary: buildCkanAndObrasSummary,
    computeProcurementHeuristics: computeProcurementHeuristics,
    buildBcraSummary: buildBcraSummary,
    buildPersonTimeline: buildPersonTimeline,
    compareEntities: compareEntities,
    unifiedSearch: unifiedSearch,
    detectStatementTopics: detectStatementTopics,
    resolveRoleAtDate: resolveRoleAtDate,
    classifyStatementAttribution: classifyStatementAttribution,
    buildPersonStatementsTimeline: buildPersonStatementsTimeline,
    comparePersonStatements: comparePersonStatements,
    buildStatementCrossLinks: buildStatementCrossLinks,
    buildTrackedAlerts: buildTrackedAlerts,
    buildCommandCenterFeed: buildCommandCenterFeed,
    buildElectoralIntelligence: buildElectoralIntelligence,
    extractLegislativeItems: extractLegislativeItems,
    buildLegislativeIntelligence: buildLegislativeIntelligence,
    buildInstitutionalIntelligence: buildInstitutionalIntelligence,
    buildEconomicIntelligence: buildEconomicIntelligence,
    buildChangeRadar: buildChangeRadar,
    buildEntityGraph: buildEntityGraph,
    computeElectoralScenarioMath: computeElectoralScenarioMath,
    normalizeDossierPro: normalizeDossierPro,
    appendDossierRevision: appendDossierRevision,
    dossierToMarkdown: dossierToMarkdown,
    comparePeriods: comparePeriods,
    generateProfessionalReport: generateProfessionalReport,
    reportToMarkdown: reportToMarkdown,
    buildWorkspaceDashboard: buildWorkspaceDashboard,
    stableContentHash: stableContentHash,
    VALID_FOLLOW_TYPES: VALID_FOLLOW_TYPES,
    normalizeStrategicFollow: normalizeStrategicFollow,
    buildDatasetSnapshot: buildDatasetSnapshot,
    scoreOperationalPriority: scoreOperationalPriority,
    detectSnapshotChanges: detectSnapshotChanges,
    recordFollowCheckpoint: recordFollowCheckpoint,
    evaluateStrategicFollow: evaluateStrategicFollow,
    analyzeDossierUpdates: analyzeDossierUpdates,
    incorporateNoveltyIntoDossier: incorporateNoveltyIntoDossier,
    compareDossierStates: compareDossierStates,
    THEMATIC_SECTORS: THEMATIC_SECTORS,
    buildThematicRadar: buildThematicRadar,
    generateStrategicBriefing: generateStrategicBriefing,
    briefingToMarkdown: briefingToMarkdown,
    exportWorkspaceBundle: exportWorkspaceBundle,
    validateAndMergeWorkspaceBundle: validateAndMergeWorkspaceBundle,
    auditDataQuality: auditDataQuality,
    buildDemoWorkspaceSeed: buildDemoWorkspaceSeed,
    runInvestigativeQuery: runProfessionalQuery,
    getInvestigativeBenchmarkSuite: getInvestigativeBenchmarkSuite,
    evaluateInvestigativeBenchmark: evaluateInvestigativeBenchmark
  };
});

