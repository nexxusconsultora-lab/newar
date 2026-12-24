/* ===== NEWAR · Etapa 9/10 — Interfaz de consulta, trazabilidad documental y cobertura territorial =====
   Conecta las capacidades reales de las Etapas 1–8 (data/fuentes_index.json, data/trazabilidad_documental.json,
   nómina, publicaciones oficiales, sesiones, mapa departamental) con la UI de NEWAR sin alterar su identidad
   visual, modelo epistemológico ni regla de separación de homónimos. */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined' || typeof window.NewarConsultaCore === 'undefined') return;

  const CORE = window.NewarConsultaCore;
  const Q = s => document.querySelector(s);

  const hEsc = s => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const hUrl = u => {
    const su = CORE.safeUrl(u);
    return su ? hEsc(su) : '#';
  };

  const fmtFecha = v => {
    if (!v) return '';
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
      const [y, m, d] = s.split('-');
      return `${d}/${m}/${y}`;
    }
    const d = new Date(s);
    if (!isNaN(d)) {
      try {
        return d.toLocaleDateString('es-AR', { day: '2-digit', month: 'short', year: 'numeric' });
      } catch (_) {}
    }
    return s.slice(0, 10);
  };

  /* ---------- Estilos Etapa 9 (alineados al sistema de tokens de NEWAR) ---------- */
  const css = document.createElement('style');
  css.textContent = `
.traz-banner{background:var(--raised);border:1px solid var(--line);border-left:4px solid var(--indigo);padding:.85rem 1rem;margin:0 0 1rem;font-size:.86rem;border-radius:16px}
.traz-banner b{color:var(--ink)}
.traz-flow{display:flex;flex-wrap:wrap;gap:.35rem;align-items:center;margin:.45rem 0 0;font-size:.76rem;color:var(--soft)}
.traz-flow span{background:var(--paper);border:1px solid var(--line);padding:.12rem .55rem;border-radius:99px;color:var(--ink);font-weight:600}
.traz-card{background:var(--raised);border:1px solid var(--line);padding:1rem 1.15rem;margin:.8rem 0;border-radius:16px}
.traz-card.contra{border-left:4px solid var(--neg)}
.traz-card.ok{border-left:4px solid var(--pos)}
.traz-card.hist{border-left:4px solid var(--indigo)}
.traz-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.5rem;align-items:flex-start}
.traz-tags{display:flex;flex-wrap:wrap;gap:.3rem;align-items:center}
.traz-steps{display:grid;gap:.55rem;margin:.75rem 0 0;border-top:1px solid var(--line);padding-top:.7rem}
.traz-step{background:var(--paper);border:1px solid var(--line);padding:.6rem .75rem;border-radius:12px;font-size:.84rem;overflow-wrap:anywhere}
.traz-step h4{margin:0 0 .25rem;font-size:.74rem;text-transform:uppercase;letter-spacing:.05em;color:var(--soft)}
.traz-quote{border-left:3px solid var(--clay);padding:.25rem 0 .25rem .75rem;margin:.35rem 0;font:italic .95rem/1.4 Inter,system-ui,sans-serif}
.traz-quote.contra{border-left-color:var(--neg)}
.traz-ficha{background:var(--raised);border:1px solid var(--line);padding:1rem 1.15rem;margin:.75rem 0;border-radius:16px}
.traz-ficha-head{display:flex;justify-content:space-between;gap:.6rem;align-items:flex-start;flex-wrap:wrap}
.traz-kv{display:grid;grid-template-columns:repeat(auto-fit,minmax(13rem,1fr));gap:.45rem .9rem;margin:.6rem 0;font-size:.83rem}
.traz-kv div{border-bottom:1px dashed var(--line);padding-bottom:.25rem}
.traz-kv dt{font-size:.72rem;text-transform:uppercase;letter-spacing:.04em;color:var(--soft)}
.traz-kv dd{margin:0;font-weight:600;overflow-wrap:anywhere}
.traz-btn{font:inherit;font-size:.78rem;padding:.24rem .6rem;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:10px;white-space:nowrap}
.traz-btn:hover{background:var(--raised);border-color:var(--clay)}
.traz-btn.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay)}
.traz-pills{display:flex;flex-wrap:wrap;gap:.35rem;margin:.7rem 0}
.traz-tab{font:inherit;font-size:.82rem;padding:.3rem .7rem;border:1px solid var(--line);background:var(--raised);color:var(--ink);cursor:pointer;border-radius:10px}
.traz-tab.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay)}
.traz-muni{border-top:1px solid var(--line);margin-top:1rem;padding-top:.8rem}
.traz-mrow{border:1px solid var(--line);background:var(--paper);padding:.55rem .7rem;margin:.45rem 0;border-radius:12px;font-size:.84rem}
.traz-mrow .nm{font-size:.9rem}
.traz-sec{margin-top:1.25rem;padding-top:.85rem;border-top:1px solid var(--line)}
.traz-empty{background:var(--raised);border:1px dashed var(--line);padding:1rem;margin:.8rem 0;font-size:.88rem;border-radius:16px}
.traz-prov{margin-top:.3rem;font-size:.78rem;color:var(--soft)}
.tag.traz-rech{background:var(--neg);color:#fff}
.tag.traz-acep{background:var(--pos);color:#fff}
.tag.traz-conf{background:var(--clay);color:var(--onclay)}
.tag.traz-hist{background:var(--indigo);color:var(--onind)}
.tag.traz-bloq{background:var(--neg);color:#fff}
@media(max-width:640px){
  .traz-card,.traz-ficha{padding:.8rem .85rem}
  .traz-kv{grid-template-columns:1fr}
}
`;
  document.head.appendChild(css);

  /* ---------- Registro de datos Stage 9 (solo archivos reales verificados en disco) ---------- */
  if (typeof SRC !== 'undefined') {
    if (!SRC.fidx) SRC.fidx = ['fuentes_index', null, true];
    if (!SRC.tdoc) SRC.tdoc = ['trazabilidad_documental', null, true];
  }
  if (typeof NEEDS !== 'undefined') {
    NEEDS.trazabilidad = ['fidx', 'tdoc', 'of', 'odd', 'cur'];
    ['persona', 'fuentes', 'mapa', 'oficiales', 'calidad', 'sesiones', 'inicio'].forEach(k => {
      NEEDS[k] = Array.from(new Set((NEEDS[k] || []).concat(['fidx', 'tdoc'])));
    });
    NEEDS.buscar = Array.from(new Set((NEEDS.buscar || []).concat(['cur', 'fidx', 'tdoc', 'of', 'odd', 'ev'])));
  }

  let TRACE_CACHE = null;
  let TRACE_KEY = '';
  const getTrace = () => {
    const td = S.tdoc || null;
    const fi = S.fidx || null;
    const key = (td ? Object.keys(td.assertions || {}).length : 0) + ':' + (fi ? Object.keys(fi.fuentes || {}).length : 0);
    if (TRACE_CACHE && TRACE_KEY === key) return TRACE_CACHE;
    TRACE_KEY = key;
    TRACE_CACHE = CORE.buildTraceIndex(td, fi);
    return TRACE_CACHE;
  };

  let MUNI_CACHE = null;
  let MUNI_KEY = -1;
  const getMunis = () => {
    const fi = S.fidx || null;
    const len = fi && Array.isArray(fi.municipios_salta) ? fi.municipios_salta.length : 0;
    if (MUNI_CACHE && MUNI_KEY === len) return MUNI_CACHE;
    MUNI_KEY = len;
    MUNI_CACHE = CORE.groupMunicipalitiesByDepto(fi);
    return MUNI_CACHE;
  };

  const badgeEpistemico = st => {
    if (st === 'aceptada') return '<span class="tag traz-acep">Epistémico: aceptada</span>';
    if (st === 'rechazada') return '<span class="tag traz-rech">Epistémico: rechazada</span>';
    if (st === 'en_conflicto') return '<span class="tag traz-conf">Epistémico: en conflicto</span>';
    if (st === 'pendiente') return '<span class="tag warnc">Epistémico: pendiente</span>';
    return '<span class="tag">Epistémico: ' + hEsc(st || 'sin dato') + '</span>';
  };

  const badgeCanonico = st => {
    if (st === 'vigente') return '<span class="tag vigente">Canónico: vigente</span>';
    if (st === 'historica') return '<span class="tag traz-hist">Canónico: histórica</span>';
    if (st === 'ninguno') return '<span class="tag no-vigente">Canónico: ninguno</span>';
    return '<span class="tag">Canónico: ' + hEsc(st || 'sin dato') + '</span>';
  };

  const badgeMuniEstado = st => {
    if (st === 'portal_propio_verificado') return '<span class="tag vigente">Portal propio verificado</span>';
    if (st === 'portal_provincial_centralizado') return '<span class="tag warnc">Solo portal provincial centralizado</span>';
    if (st === 'sin_portal_verificado') return '<span class="tag no-vigente">Sin portal propio verificado</span>';
    return '<span class="tag">' + hEsc(st || 'sin dato') + '</span>';
  };

  const badgeDisp = d => {
    if (!d) return '';
    if (d === 'disponible') return '<span class="tag vigente">disponible</span>';
    return '<span class="tag traz-bloq">' + hEsc(d.replace(/_/g, ' ')) + '</span>';
  };

  const sujetoLink = s => {
    if (!s) return '<span>sin sujeto</span>';
    if (typeof byId !== 'undefined' && byId[s]) {
      return '<a href="#/persona/' + encodeURIComponent(s) + '"><b>' + hEsc(byId[s].nombre) + '</b></a> <code>' + hEsc(s) + '</code>';
    }
    if (s === 'provincia-salta') {
      return '<a href="#/mapa"><b>Provincia de Salta</b></a> <code>' + hEsc(s) + '</code>';
    }
    return '<code>' + hEsc(s) + '</code>';
  };

  /* ---------- Render de cadena documental completa ---------- */
  const renderChainCard = (ch, opts) => {
    const o = opts || {};
    const a = ch.assertion;
    const isRejected = a.estado_epistemico === 'rechazada' || ch.hasContradiction;
    const cls = isRejected ? 'contra' : (a.estado_canonico === 'historica' ? 'hist' : 'ok');
    const openAttr = o.open ? ' open' : '';

    const decHtml = ch.decisions.length
      ? ch.decisions.map(d => `<div class="ev"><b>#${hEsc(d.orden != null ? d.orden : '—')} · ${hEsc(d.decision_id)}</b> (${hEsc(fmtFecha(d.fecha_decision))})<br>Resultado: ${badgeEpistemico(d.estado_epistemico_resultante)} ${badgeCanonico(d.estado_canonico_resultante)}${d.vigente_desde ? ' · desde ' + hEsc(fmtFecha(d.vigente_desde)) : ''}${d.vigente_hasta ? ' · hasta ' + hEsc(fmtFecha(d.vigente_hasta)) : ''}<br>${hEsc(d.motivo || '')}${d.responsable_o_regla ? '<br><span class="meta">Regla/responsable: <code>' + hEsc(d.responsable_o_regla) + '</code></span>' : ''}${d.decision_anterior_id ? '<br><span class="meta">Sucede a decisión: <code>' + hEsc(d.decision_anterior_id) + '</code></span>' : ''}</div>`).join('')
      : '<p class="empty">Sin decisiones formales registradas.</p>';

    const evHtml = ch.evidences.length
      ? ch.evidences.map(ev => {
        const contra = ev.caracter === 'contradiccion';
        const ub = ev.ubicacion_precisa || {};
        const ubTxt = [
          ub.pagina != null ? 'pág. ' + ub.pagina : '',
          ub.seccion || '',
          ub.campo ? 'campo ' + ub.campo : ''
        ].filter(Boolean).join(' · ');
        return `<div class="traz-quote${contra ? ' contra' : ''}"><div><span class="tag ${contra ? 'traz-rech' : 'traz-acep'}">${contra ? 'Contradicción' : 'Respaldo'}</span> <code>${hEsc(ev.evidencia_id)}</code> · precisión: <b>${hEsc(ev.nivel_precision || '—')}</b>${ubTxt ? ' · ' + hEsc(ubTxt) : ''}</div><div style="margin-top:.25rem">“${hEsc(ev.cita_o_referencia_textual || 'Sin cita textual')}”</div></div>`;
      }).join('')
      : '<p class="empty">Sin evidencias asociadas.</p>';

    const infHtml = ch.inferences.length
      ? `<div class="traz-step"><h4>Inferencia derivada</h4>${ch.inferences.map(inf => `<div><code>${hEsc(inf.inferencia_id)}</code> · regla <code>${hEsc(inf.regla_o_criterio || '—')}</code> (${hEsc(fmtFecha(inf.fecha_inferencia))})<br>${hEsc(inf.descripcion || '')}</div>`).join('')}</div>`
      : '';

    const obsHtml = ch.observations.length
      ? ch.observations.map(ob => `<div class="ev"><code>${hEsc(ob.observacion_id)}</code> · <b>Qué se observó:</b> ${hEsc(ob.que_se_observo || '—')}<br><b>Origen:</b> ${hEsc(ob.de_donde_se_obtuvo || '—')}<br><span class="meta">Publicado en doc.: ${ob.fecha_publicacion_documento ? hEsc(fmtFecha(ob.fecha_publicacion_documento)) : 'sin fecha'} · Observado por NEWAR: ${ob.fecha_observacion ? hEsc(fmtFecha(ob.fecha_observacion)) : 'sin fecha'}${ob.procedimiento ? ' · proc.: ' + hEsc(ob.procedimiento) : ''}</span>${ob.limitaciones ? '<br><span class="meta"><b>Limitaciones:</b> ' + hEsc(ob.limitaciones) + '</span>' : ''}</div>`).join('')
      : '<p class="empty">Sin observaciones vinculadas.</p>';

    const repHtml = ch.representations.length
      ? ch.representations.map(rp => `<div class="ev"><code>${hEsc(rp.representacion_id)}</code> · ${hEsc(rp.tipo_representacion || '—')} (${hEsc(rp.formato || '—')}) · ${rp.es_original ? '<b>original</b>' : 'derivada'} · estado: <b>${hEsc(rp.estado_procesamiento || '—')}</b><br><span class="meta">Extracción: ${hEsc(rp.metodo_extraccion || '—')} · Ubicación: <code>${hEsc(rp.ubicacion_o_referencia || '—')}</code>${rp.fecha_generacion ? ' · generada ' + hEsc(fmtFecha(rp.fecha_generacion)) : ''}</span>${(rp.advertencias_extraccion && rp.advertencias_extraccion.length) ? '<br><span class="meta">Advertencias: ' + hEsc(rp.advertencias_extraccion.join('; ')) + '</span>' : ''}</div>`).join('')
      : '<p class="empty">Sin representaciones técnicas registradas.</p>';

    const docHtml = ch.documents.length
      ? ch.documents.map(doc => {
        const u = CORE.safeUrl(doc.url_original || doc.url_canonica);
        const f = doc.fuente_id && S.fidx && S.fidx.fuentes ? S.fidx.fuentes[doc.fuente_id] : null;
        return `<div class="ev"><code>${hEsc(doc.documento_id)}</code> · <b>${hEsc(doc.titulo || doc.documento_id)}</b> ${badgeDisp(doc.estado_disponibilidad)}<br><span class="meta">${hEsc(doc.organismo_emisor || '')} · tipo: ${hEsc(doc.tipo_documental || '—')} · formato: ${hEsc(doc.formato || '—')}${doc.fecha_publicacion ? ' · publicado: ' + hEsc(fmtFecha(doc.fecha_publicacion)) : ''}${doc.fecha_incorporacion ? ' · incorporado: ' + hEsc(fmtFecha(doc.fecha_incorporacion)) : ''}</span><br><a href="#/documento/${encodeURIComponent(doc.documento_id)}"><b>Abrir en visor NEWAR</b></a>${u ? ' · <a href="' + hEsc(u) + '" target="_blank" rel="noopener noreferrer">Abrir original ↗</a>' : ' · <span class="meta">Sin URL externa</span>'}${doc.fuente_id ? ' · Fuente: <a href="#/fuentes/' + encodeURIComponent(doc.fuente_id) + '"><code>' + hEsc(doc.fuente_id) + '</code>' + (f && f.confiabilidad_documental ? ' (conf. ' + hEsc(f.confiabilidad_documental) + ')' : '') + '</a>' : ''}</div>`;
      }).join('')
      : '<p class="empty">Sin documentos fuente vinculados.</p>';

    return `<article class="traz-card ${cls}" id="chain-${hEsc(a.afirmacion_id)}">
      <div class="traz-head">
        <div>
          <div class="meta"><code>${hEsc(a.afirmacion_id)}</code> · ${hEsc(a.tipo_afirmacion || 'afirmación')} · Sujeto: ${sujetoLink(a.entidad_o_sujeto)}</div>
          <p class="nm" style="margin:.25rem 0">${hEsc(a.contenido_afirmacion)}</p>
        </div>
        <div class="traz-tags">${badgeEpistemico(a.estado_epistemico)}${badgeCanonico(a.estado_canonico)}${ch.hasContradiction ? '<span class="tag traz-rech">Con contradicción</span>' : ''}${ch.hasBlockedDoc ? '<span class="tag traz-bloq">Doc. con bloqueo</span>' : ''}</div>
      </div>
      <div class="meta">Origen: <b>${hEsc(a.origen_tipo || '—')}</b>${a.vigente_desde ? ' · Vigente desde: ' + hEsc(fmtFecha(a.vigente_desde)) : ''}${a.vigente_hasta ? ' · Hasta: ' + hEsc(fmtFecha(a.vigente_hasta)) : ''} · ${ch.decisions.length} decisión(es) · ${ch.evidences.length} evidencia(s) · ${ch.documents.length} documento(s)</div>
      <details style="margin-top:.55rem"${openAttr}>
        <summary>Reconstruir recorrido completo (Evidencia → Observación → Representación → Documento → Fuente → Decisiones)</summary>
        <div class="traz-steps">
          <div class="traz-step"><h4>1. Evidencia textual / documental (${ch.evidences.length})</h4>${evHtml}</div>
          ${infHtml}
          <div class="traz-step"><h4>2. Observaciones registradas (${ch.observations.length})</h4>${obsHtml}</div>
          <div class="traz-step"><h4>3. Representaciones del documento (${ch.representations.length})</h4>${repHtml}</div>
          <div class="traz-step"><h4>4. Documentos y fuentes oficiales (${ch.documents.length})</h4>${docHtml}</div>
          <div class="traz-step"><h4>5. Historial de decisiones (append-only, ${ch.decisions.length})</h4>${decHtml}</div>
        </div>
      </details>
    </article>`;
  };

  /* ---------- Ficha institucional completa de una fuente ---------- */
  const renderInstitutionDossier = (fuenteId, allowClose) => {
    const fi = S.fidx;
    if (!fi) return '<p class="empty">Catálogo maestro (<code>data/fuentes_index.json</code>) no disponible.</p>';
    const det = CORE.getInstitutionDetail(fuenteId, fi, getTrace());
    if (!det) {
      return '<div class="traz-empty">No se encontró la fuente <code>' + hEsc(fuenteId) + '</code> en el catálogo maestro.</div>';
    }
    const f = det.fuente;
    const u = CORE.safeUrl(f.url_original || f.url_canonica);
    const recursosHtml = det.recursos.length
      ? det.recursos.map(r => {
        const ru = CORE.safeUrl(r.url || r.url_canonica);
        return `<div class="ev"><code>${hEsc(r.recurso_id)}</code> · <b>${hEsc(r.nombre || r.recurso_id)}</b><br><span class="meta">${hEsc(r.tipo_recurso || '—')} · acceso: ${hEsc(r.metodo_acceso || '—')} · ${r.tiene_api ? 'con API' : 'sin API declarada'} · ${r.es_descargable ? 'descargable' : 'web'} · actualización: ${hEsc(r.frecuencia_actualizacion || '—')} · verificación: ${hEsc(r.estado_verificacion || '—')}</span>${r.contenido ? '<br>' + hEsc(r.contenido) : ''}${ru ? '<br><a href="' + hEsc(ru) + '" target="_blank" rel="noopener noreferrer">' + hEsc(ru) + '</a>' : ''}${r.observaciones ? '<br><span class="meta">' + hEsc(r.observaciones) + '</span>' : ''}</div>`;
      }).join('')
      : '<p class="empty">Esta fuente no registra recursos específicos separados en <code>recursos</code>.</p>';

    const docsHtml = det.documents.length
      ? det.documents.map(d => `<div class="ev"><a href="#/trazabilidad/${encodeURIComponent(d.documento_id)}"><code>${hEsc(d.documento_id)}</code></a> · ${hEsc(d.document.titulo || '')} ${badgeDisp(d.document.estado_disponibilidad)} · ${d.observations.length} observación(es)</div>`).join('')
      : '<p class="meta">Sin documentos individuales trazados todavía en <code>trazabilidad_documental.json</code> para esta fuente.</p>';

    const munisHtml = det.municipios.length
      ? '<p class="meta"><b>Municipios cubiertos (' + det.municipios.length + '):</b> ' + det.municipios.map(m => hEsc(m.municipio + ' (' + m.departamento + ')')).join(' · ') + '</p>'
      : '';

    return `<section class="traz-ficha" aria-label="Ficha institucional de ${hEsc(f.nombre_oficial || f.fuente_id)}">
      <div class="traz-ficha-head">
        <div>
          <div class="meta"><code>${hEsc(f.fuente_id)}</code> · <span class="tag ind">${hEsc(f.ambito || '—')}</span> ${f.estado_verificacion === 'verificada' ? '<span class="tag vigente">verificada</span>' : '<span class="tag warnc">' + hEsc(f.estado_verificacion || 'sin estado') + '</span>'} ${badgeDisp(f.disponibilidad)}</div>
          <h3 style="margin:.25rem 0;font-size:1.25rem">${hEsc(f.nombre_oficial || f.fuente_id)}</h3>
        </div>
        ${allowClose ? '<button type="button" class="traz-btn" data-traz-close-ficha="1">Cerrar ficha</button>' : ''}
      </div>
      <dl class="traz-kv">
        <div><dt>Organismo responsable</dt><dd>${hEsc(f.organismo_responsable || 'Sin dato')}</dd></div>
        <div><dt>Tipo de organismo</dt><dd>${hEsc(f.tipo_organismo || 'Sin dato')}</dd></div>
        <div><dt>Jurisdicción / alcance</dt><dd>${hEsc([f.jurisdiccion, f.alcance_geografico].filter(Boolean).join(' · ') || 'Sin dato')}</dd></div>
        <div><dt>Tipo de fuente y categoría</dt><dd>${hEsc([f.tipo_fuente, f.categoria_tematica].filter(Boolean).join(' · ') || 'Sin dato')}</dd></div>
        <div><dt>Confiabilidad documental</dt><dd>${hEsc(f.confiabilidad_documental || 'Sin clasificar')}</dd></div>
        <div><dt>Última verificación</dt><dd>${hEsc(f.ultima_verificacion ? fmtFecha(f.ultima_verificacion) : 'Sin fecha')}${f.frecuencia_actualizacion ? ' · act. ' + hEsc(f.frecuencia_actualizacion) : ''}</dd></div>
        <div><dt>Módulo destino en NEWAR</dt><dd>${hEsc(f.modulo_destino || 'No asignado')}</dd></div>
        <div><dt>URL oficial</dt><dd>${u ? '<a href="' + hEsc(u) + '" target="_blank" rel="noopener noreferrer">' + hEsc(u) + '</a>' : 'No disponible'}</dd></div>
      </dl>
      ${f.observaciones_limitaciones ? '<p class="warn"><b>Observaciones y limitaciones:</b> ' + hEsc(f.observaciones_limitaciones) + '</p>' : ''}
      ${(f.campos_nulos && f.campos_nulos.length) ? '<p class="meta"><b>Campos sin dato registrado:</b> ' + f.campos_nulos.map(c => '<code>' + hEsc(c) + '</code>').join(' ') + '</p>' : ''}
      ${munisHtml}
      <h4 class="sh" style="margin-top:.8rem">Recursos y endpoints registrados (${det.recursos.length})</h4>
      ${recursosHtml}
      <h4 class="sh" style="margin-top:.8rem">Documentos trazados desde esta fuente (${det.documents.length})</h4>
      ${docsHtml}
    </section>`;
  };

  /* ---------- 1) NUEVA VISTA: #/trazabilidad ---------- */
  const TR_STATE = { q: '', ep: '', can: '', ev: '', disp: '', focus: '' };

  V.trazabilidad = arg => {
    TR_STATE.focus = arg || '';
    const tr = getTrace();
    const td = S.tdoc;
    if (!td) {
      return '<h2 class="sec">Trazabilidad documental</h2><p class="empty">El archivo <code>data/trazabilidad_documental.json</code> no pudo cargarse en esta sesión.</p>';
    }

    const st = tr.stats;
    const chainsAll = tr.chains.slice();

    // Si hay foco explícito (/trazabilidad/DOC-... o /trazabilidad/ASSERT-... o /trazabilidad/sujeto:...)
    let focoBanner = '';
    if (TR_STATE.focus) {
      const f = TR_STATE.focus;
      const byA = tr.chainsByAssertion[f];
      const byD = tr.byDocId[f];
      if (byA) {
        focoBanner = `<div class="traz-ficha"><div class="traz-ficha-head"><div><div class="meta">Afirmación enfocada</div><b>${hEsc(f)}</b></div><a class="traz-btn" href="#/trazabilidad">Ver todas las cadenas</a></div>${renderChainCard(byA, { open: true })}</div>`;
      } else if (byD) {
        const d = byD.document;
        const u = CORE.safeUrl(d.url_original || d.url_canonica);
        focoBanner = `<div class="traz-ficha"><div class="traz-ficha-head"><div><div class="meta">Documento enfocado · <code>${hEsc(d.documento_id)}</code> ${badgeDisp(d.estado_disponibilidad)}</div><h3 style="margin:.2rem 0">${hEsc(d.titulo || d.documento_id)}</h3></div><div class="traz-tags"><a class="traz-btn on" href="#/documento/${encodeURIComponent(d.documento_id)}">Abrir en visor NEWAR</a> <a class="traz-btn" href="#/trazabilidad">Ver todas</a></div></div><p class="meta">${hEsc(d.organismo_emisor || '—')} · ${hEsc(d.tipo_documental || '—')} · publicado: ${d.fecha_publicacion ? hEsc(fmtFecha(d.fecha_publicacion)) : 'sin fecha'} · incorporado: ${d.fecha_incorporacion ? hEsc(fmtFecha(d.fecha_incorporacion)) : 'sin fecha'}${u ? ' · <a href="' + hEsc(u) + '" target="_blank" rel="noopener noreferrer">abrir original ↗</a>' : ''}</p><p class="meta">${byD.representations.length} representación(es) · ${byD.observations.length} observación(es) · ${byD.evidences.length} evidencia(s) · ${byD.assertions.length} afirmación(es)</p>${byD.observations.map(o => '<div class="ev"><code>' + hEsc(o.observacion_id) + '</code>: ' + hEsc(o.que_se_observo || '') + ' <span class="meta">(' + hEsc(o.limitaciones || '') + ')</span></div>').join('')}${byD.assertions.map(c => renderChainCard(c, { open: true })).join('')}</div>`;
      }
    }

    const paint = () => {
      const box = Q('#traz-list');
      const cntEl = Q('#traz-cnt');
      if (!box) return;
      const fq = CORE.foldTxt(TR_STATE.q).trim();
      const filtered = chainsAll.filter(ch => {
        const a = ch.assertion;
        if (TR_STATE.ep && a.estado_epistemico !== TR_STATE.ep) return false;
        if (TR_STATE.can && a.estado_canonico !== TR_STATE.can) return false;
        if (TR_STATE.ev === 'contra' && !ch.hasContradiction) return false;
        if (TR_STATE.ev === 'resp' && !ch.hasSupport) return false;
        if (TR_STATE.disp === 'bloq' && !ch.hasBlockedDoc) return false;
        if (fq) {
          const hay = CORE.foldTxt([
            a.afirmacion_id,
            a.entidad_o_sujeto,
            a.contenido_afirmacion,
            a.tipo_afirmacion,
            ch.evidences.map(e => e.cita_o_referencia_textual).join(' '),
            ch.observations.map(o => o.que_se_observo + ' ' + o.fuente_id).join(' '),
            ch.documents.map(d => d.documento_id + ' ' + d.titulo).join(' ')
          ].join(' '));
          if (!hay.includes(fq)) return false;
        }
        return true;
      });
      if (cntEl) {
        cntEl.textContent = filtered.length + ' afirmación(es) trazadas coincidentes (de ' + chainsAll.length + ' totales).';
      }
      box.innerHTML = filtered.length
        ? filtered.map(c => renderChainCard(c, { open: filtered.length <= 2 })).join('')
        : '<div class="traz-empty">Ninguna cadena de trazabilidad coincide con esos filtros.</div>';
    };

    const standaloneDocs = Object.values(tr.byDocId).filter(d => !d.assertionIds.length || (d.document.estado_disponibilidad && d.document.estado_disponibilidad !== 'disponible'));

    setTimeout(() => {
      const qi = Q('#traz-q'), ep = Q('#traz-ep'), can = Q('#traz-can'), ev = Q('#traz-ev'), disp = Q('#traz-disp'), rst = Q('#traz-rst');
      if (qi) qi.addEventListener('input', e => { TR_STATE.q = e.target.value; paint(); });
      if (ep) ep.addEventListener('change', e => { TR_STATE.ep = e.target.value; paint(); });
      if (can) can.addEventListener('change', e => { TR_STATE.can = e.target.value; paint(); });
      if (ev) ev.addEventListener('change', e => { TR_STATE.ev = e.target.value; paint(); });
      if (disp) disp.addEventListener('change', e => { TR_STATE.disp = e.target.value; paint(); });
      if (rst) rst.addEventListener('click', () => {
        Object.assign(TR_STATE, { q: '', ep: '', can: '', ev: '', disp: '' });
        if (qi) qi.value = '';
        if (ep) ep.value = '';
        if (can) can.value = '';
        if (ev) ev.value = '';
        if (disp) disp.value = '';
        paint();
      });
      paint();
    }, 0);

    return `<h2 class="sec">Trazabilidad documental y decisiones epistemológicas</h2>
      <div class="traz-banner">
        <b>Cómo reconstruye NEWAR cada afirmación:</b> cada dato visible diferencia su estado epistémico (<i>aceptada, rechazada, en conflicto</i>) de su estado canónico (<i>vigente, histórica, ninguno</i>) y conserva las evidencias tanto de respaldo como de contradicción.
        <div class="traz-flow" aria-label="Modelo epistemológico">
          <span>Fuente</span> → <span>Documento</span> → <span>Representación</span> → <span>Observación</span> → <span>Evidencia</span> → <span>Afirmación</span> → <span>Decisión append-only</span> → <span>Proyección</span>
        </div>
      </div>
      <div class="boxes">
        <div class="box"><b>${st.documents}</b><span>Documentos trazados</span></div>
        <div class="box"><b>${st.representations}</b><span>Representaciones</span></div>
        <div class="box"><b>${st.observations}</b><span>Observaciones</span></div>
        <div class="box"><b>${st.evidences}</b><span>Evidencias (${st.contradicciones} contradicción)</span></div>
        <div class="box"><b>${st.assertions}</b><span>Afirmaciones (${st.assertionsRechazadas} rechazada)</span></div>
        <div class="box"><b>${st.decisions}</b><span>Decisiones append-only</span></div>
      </div>
      ${focoBanner}
      <div class="ctl" style="margin-top:1rem">
        <input type="search" id="traz-q" placeholder="Buscar sujeto, cita, documento o afirmación…" value="${hEsc(TR_STATE.q)}" aria-label="Buscar en trazabilidad" autocomplete="off">
        <select id="traz-ep" aria-label="Estado epistémico">
          <option value="">Todo estado epistémico</option>
          <option value="aceptada"${TR_STATE.ep === 'aceptada' ? ' selected' : ''}>Aceptada</option>
          <option value="rechazada"${TR_STATE.ep === 'rechazada' ? ' selected' : ''}>Rechazada</option>
          <option value="en_conflicto"${TR_STATE.ep === 'en_conflicto' ? ' selected' : ''}>En conflicto</option>
          <option value="pendiente"${TR_STATE.ep === 'pendiente' ? ' selected' : ''}>Pendiente</option>
        </select>
        <select id="traz-can" aria-label="Estado canónico">
          <option value="">Todo estado canónico</option>
          <option value="vigente"${TR_STATE.can === 'vigente' ? ' selected' : ''}>Vigente</option>
          <option value="historica"${TR_STATE.can === 'historica' ? ' selected' : ''}>Histórica</option>
          <option value="ninguno"${TR_STATE.can === 'ninguno' ? ' selected' : ''}>Ninguno</option>
        </select>
        <select id="traz-ev" aria-label="Tipo de evidencia">
          <option value="">Cualquier evidencia</option>
          <option value="contra"${TR_STATE.ev === 'contra' ? ' selected' : ''}>Con contradicción</option>
          <option value="resp"${TR_STATE.ev === 'resp' ? ' selected' : ''}>Con respaldo</option>
        </select>
        <select id="traz-disp" aria-label="Disponibilidad documental">
          <option value="">Cualquier disponibilidad</option>
          <option value="bloq"${TR_STATE.disp === 'bloq' ? ' selected' : ''}>Con documento bloqueado / inaccesible</option>
        </select>
        <button type="button" id="traz-rst">Limpiar</button>
      </div>
      <p class="note" id="traz-cnt" role="status"></p>
      <div id="traz-list"></div>
      ${standaloneDocs.length ? `<h3 class="sh">Documentos observados sin afirmación vinculada o con acceso bloqueado (${standaloneDocs.length})</h3>
        <p class="note">Incluye fuentes consultadas cuyos documentos quedaron observados directamente o resultaron inaccesibles durante la verificación.</p>
        ${standaloneDocs.map(d => {
          const doc = d.document;
          const u = CORE.safeUrl(doc.url_original || doc.url_canonica);
          return `<div class="row2"><div><div class="nm"><a href="#/trazabilidad/${encodeURIComponent(doc.documento_id)}">${hEsc(doc.titulo || doc.documento_id)}</a> ${badgeDisp(doc.estado_disponibilidad)}</div><div class="meta"><code>${hEsc(doc.documento_id)}</code> · ${hEsc(doc.organismo_emisor || '—')} · ${d.observations.length} obs. · ${d.representations.length} rep. · <a href="#/documento/${encodeURIComponent(doc.documento_id)}">Abrir en visor NEWAR</a>${u ? ' · <a href="' + hEsc(u) + '" target="_blank" rel="noopener noreferrer">original ↗</a>' : ''}</div></div></div>`;
        }).join('')}` : ''}`;
  };

  if (!TABS.some(t => t[0] === 'trazabilidad')) {
    const idx = TABS.findIndex(t => t[0] === 'fuentes');
    TABS.splice(idx >= 0 ? idx + 1 : TABS.length, 0, ['trazabilidad', 'Trazabilidad']);
  }
  try {
    const g = TGRP.find(x => x[0] === 'Trabajo');
    if (g && !g[1].includes('trazabilidad')) g[1].push('trazabilidad');
  } catch (_) {}

  /* ---------- 2) INTEGRACIÓN EN PERSONA (V.persona) ---------- */
  const origPersona = V.persona;
  V.persona = function (id, id2) {
    const html = origPersona.apply(this, arguments);
    const p = typeof byId !== 'undefined' ? byId[id] : null;
    if (!p) return html;

    const tr = getTrace();
    const fi = S.fidx;
    const chains = [];
    const seenA = new Set();
    (p.ids || [p.id]).forEach(pid => {
      (tr.bySubject[pid] || []).forEach(ch => {
        if (!seenA.has(ch.afirmacion_id)) {
          seenA.add(ch.afirmacion_id);
          chains.push(ch);
        }
      });
    });

    // Resolver fuentes institucionales reales de cada cargo de la persona
    const cargosProv = (p.cargos || []).map(c => {
      const res = CORE.resolveSourceForRecord({ url: c.p && c.p.source_url, verificado_en: c.p && c.p.verificado_en }, fi);
      return { cargo: c.titulo, res };
    }).filter(x => x.res && (x.res.fuente_id || x.res.fecha_observacion));

    const provHtml = cargosProv.length
      ? '<h4 class="sh">Fuentes institucionales de la nómina</h4>' + cargosProv.map(x => `<div class="ev"><b>${hEsc(x.cargo)}</b>: ${x.res.fuente_id ? '<a href="#/fuentes/' + encodeURIComponent(x.res.fuente_id) + '"><code>' + hEsc(x.res.fuente_id) + '</code></a>' : 'Fuente sin ID asignado'}${x.res.nombre_oficial ? ' · ' + hEsc(x.res.nombre_oficial) : ''}${x.res.confiabilidad_documental ? ' · confiabilidad <b>' + hEsc(x.res.confiabilidad_documental) + '</b>' : ''}${x.res.fecha_observacion ? ' · verificado/observado: ' + hEsc(fmtFecha(x.res.fecha_observacion)) : ''}</div>`).join('')
      : '';

    const trazHtml = `<section class="traz-sec" aria-label="Trazabilidad documental de la persona">
      <h3 class="sh">Trazabilidad documental y decisiones (${chains.length})</h3>
      ${chains.length
        ? `<p class="note">Cadena verificada en <code>data/trazabilidad_documental.json</code>. Las afirmaciones rechazadas por homonimia o contradicción se conservan explícitamente para evitar confusiones.</p>${chains.map(c => renderChainCard(c, { open: c.hasContradiction || chains.length === 1 })).join('')}`
        : '<p class="empty">Esta persona aún no tiene cadenas individuales registradas en <code>data/trazabilidad_documental.json</code>; su respaldo principal figura en la sección Evidencia y Fuentes institucionales.</p>'}
      ${provHtml}
    </section>`;

    const anchor = '<h3 class="sh">Evidencia</h3>';
    if (html.includes(anchor)) {
      return html.replace(anchor, trazHtml + anchor);
    }
    return html + trazHtml;
  };

  /* ---------- 3) INTEGRACIÓN EN FUENTES (V.fuentes + Ficha Institucional + Municipios) ---------- */
  let SELECTED_FUENTE = '';
  const origFuentes = V.fuentes;
  V.fuentes = function (arg) {
    if (S.fidx && typeof FIDX !== 'undefined' && !FIDX.data) {
      FIDX.data = S.fidx;
      FIDX.p = Promise.resolve(S.fidx);
    }
    SELECTED_FUENTE = arg || '';
    const html = origFuentes.apply(this, arguments);

    setTimeout(() => {
      if (S.fidx && typeof fidxPaint === 'function') {
        FIDX.data = S.fidx;
        fidxPaint();
      }
      decorateFuentesCatalog();
      const fcatEl = Q('#fcat');
      if (fcatEl && typeof MutationObserver !== 'undefined') {
        new MutationObserver(() => decorateFuentesCatalog()).observe(fcatEl, { childList: true, subtree: true });
      }
    }, 0);

    const topDossier = SELECTED_FUENTE
      ? `<div id="ficha-fuente-activa">${renderInstitutionDossier(SELECTED_FUENTE, true)}</div>`
      : '<div id="ficha-fuente-activa"></div>';

    const muniCov = getMunis();
    const ms = muniCov.stats;
    const muniBanner = ms.total
      ? `<div class="traz-banner" style="margin-top:.8rem">
          <b>Cobertura municipal de Salta (${ms.total} municipios relevados):</b>
          ${ms.ejecutivo_propio_verificado} con portal ejecutivo propio verificado ·
          ${ms.solo_hcd_propio} con portal propio únicamente de Concejo Deliberante (Rosario de la Frontera) ·
          ${ms.portal_provincial_centralizado} cubiertos únicamente por portal provincial centralizado (BO Salta / AGPS) ·
          ${ms.sin_portal_verificado} sin portal web propio verificado ·
          ${ms.con_hcd_propio} con fuente de Concejo Deliberante propio en total.
        </div>`
      : '';

    return html.replace('<div id="fcat">', topDossier + muniBanner + '<div id="fcat">');
  };

  const decorateFuentesCatalog = () => {
    const res = Q('#fcat-res');
    if (!res || !S.fidx) return;
    const fi = S.fidx;
    const tr = getTrace();

    res.querySelectorAll('.row2').forEach(row => {
      if (row.querySelector('.traz-ficha-trigger')) return;
      const codeEl = row.querySelector('.meta code');
      if (!codeEl) return;
      const fid = codeEl.textContent.trim();
      if (!fi.fuentes || !fi.fuentes[fid]) return;

      const trInfo = tr.byFuenteId[fid];
      if (trInfo && trInfo.docs.length) {
        const meta = row.querySelector('.meta');
        if (meta && !meta.querySelector('.traz-doc-tag')) {
          const span = document.createElement('span');
          span.className = 'traz-doc-tag';
          span.innerHTML = ' · <a href="#/trazabilidad/' + encodeURIComponent(trInfo.docs[0].documento_id) + '">' + trInfo.docs.length + ' doc. trazado(s)</a>';
          meta.appendChild(span);
        }
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'traz-btn traz-ficha-trigger';
      btn.dataset.fichaFuente = fid;
      btn.textContent = 'Ver ficha institucional';
      row.appendChild(btn);
    });
  };

  document.addEventListener('click', e => {
    const trig = e.target.closest && e.target.closest('[data-ficha-fuente]');
    if (trig) {
      const fid = trig.dataset.fichaFuente;
      SELECTED_FUENTE = fid;
      const box = Q('#ficha-fuente-activa');
      if (box) {
        box.innerHTML = renderInstitutionDossier(fid, true);
        box.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    const cls = e.target.closest && e.target.closest('[data-traz-close-ficha]');
    if (cls) {
      SELECTED_FUENTE = '';
      const box = Q('#ficha-fuente-activa');
      if (box) box.innerHTML = '';
    }
  });

  /* ---------- 4) INTEGRACIÓN EN MAPA TERRITORIAL (V.mapa + 60 municipios) ---------- */
  const origMapa = V.mapa;
  V.mapa = function (id, id2) {
    if (id && id.startsWith('depto:') && typeof MAPA !== 'undefined') {
      const k = CORE.normDeptoKey(id.slice(6));
      if (typeof MAPA_POS !== 'undefined' && MAPA_POS[k]) MAPA.sel = k;
    }
    const html = origMapa.apply(this, arguments);
    const muniCov = getMunis();
    if (!muniCov.stats.total) return html;

    let muniBlock = '';
    const sel = typeof MAPA !== 'undefined' ? MAPA.sel : '';
    if (sel) {
      const list = muniCov.byDepto[CORE.normDeptoKey(sel)] || [];
      const deptoLabel = (typeof MAPA_POS !== 'undefined' && MAPA_POS[sel]) ? MAPA_POS[sel][2] : sel;
      muniBlock = `<section class="traz-muni" aria-label="Municipios del departamento ${hEsc(deptoLabel)}">
        <h4 class="gh">Municipios del departamento (${list.length})</h4>
        <p class="note">Relevamiento individual de fuentes municipales oficiales (Etapa 6). Lo no verificado como sitio propio se declara explícitamente como cobertura provincial centralizada o sin portal.</p>
        ${list.length ? list.map(m => {
          const ejUrl = m.ejFuente ? CORE.safeUrl(m.ejFuente.url_original || m.ejFuente.url_canonica) : '';
          const hcdUrl = m.hcdFuente ? CORE.safeUrl(m.hcdFuente.url_original || m.hcdFuente.url_canonica) : '';
          return `<div class="traz-mrow">
            <div class="nm">${hEsc(m.municipio)} ${badgeMuniEstado(m.estado_digital)}</div>
            <div class="meta">
              ${m.fuente_id ? 'Ejecutivo: <a href="#/fuentes/' + encodeURIComponent(m.fuente_id) + '"><code>' + hEsc(m.fuente_id) + '</code></a>' : 'Sin fuente ejecutiva propia'}
              ${ejUrl ? ' (<a href="' + hEsc(ejUrl) + '" target="_blank" rel="noopener noreferrer">abrir portal ↗</a>)' : ''}
              ${m.hcd_fuente_id ? ' · HCD: <a href="#/fuentes/' + encodeURIComponent(m.hcd_fuente_id) + '"><code>' + hEsc(m.hcd_fuente_id) + '</code></a>' : ''}
              ${hcdUrl ? ' (<a href="' + hEsc(hcdUrl) + '" target="_blank" rel="noopener noreferrer">HCD ↗</a>)' : ''}
            </div>
            ${m.observaciones ? '<div class="meta">' + hEsc(m.observaciones) + '</div>' : ''}
          </div>`;
        }).join('') : '<p class="empty">No hay municipios cargados para este departamento.</p>'}
      </section>`;
    } else {
      const ms = muniCov.stats;
      muniBlock = `<section class="traz-muni" aria-label="Cobertura municipal de Salta">
        <h4 class="gh">Cobertura institucional municipal (${ms.total} municipios)</h4>
        <div class="boxes">
          <div class="box"><b>${ms.ejecutivo_propio_verificado}</b><span>Ejecutivo propio verificado</span></div>
          <div class="box"><b>${ms.solo_hcd_propio}</b><span>Solo HCD propio (Rosario de la Frontera)</span></div>
          <div class="box"><b>${ms.portal_provincial_centralizado}</b><span>Solo portal provincial</span></div>
          <div class="box"><b>${ms.sin_portal_verificado}</b><span>Sin portal propio</span></div>
          <div class="box"><b>${ms.con_hcd_propio}</b><span>Total con HCD propio</span></div>
        </div>
        <p class="note">Tocá cualquier departamento del mapa para ver sus municipios y enlaces oficiales verificados, o explorá el detalle en <a href="#/fuentes">Fuentes</a>.</p>
      </section>`;
    }

    const anchor = '<details class="fsrc">';
    if (html.includes(anchor)) {
      return html.replace(anchor, muniBlock + anchor);
    }
    return html.replace('</aside>', muniBlock + '</aside>');
  };

  /* ---------- 5) INTEGRACIÓN EN PUBLICACIONES OFICIALES (V.oficiales) ---------- */
  const decorateOficiales = () => {
    const listEl = Q('#ol');
    if (!listEl) return;
    const fi = S.fidx;
    const tr = getTrace();
    const itemsById = {};
    ((S.of && S.of.items) || []).forEach(it => { if (it && it.id) itemsById[it.id] = it; });

    listEl.querySelectorAll('.art').forEach(art => {
      if (art.querySelector('.traz-prov')) return;
      const star = art.querySelector('.star');
      let rawId = '';
      if (star && star.dataset.m) {
        try {
          const parsed = JSON.parse(decodeURIComponent(star.dataset.m));
          rawId = String(parsed.id || '').replace(/^oficial-/, '');
        } catch (_) {}
      }
      const it = itemsById[rawId];
      if (!it) return;
      const res = CORE.resolveSourceForRecord(it, fi);
      const trDoc = tr.byExtId[it.id] || (it.url ? tr.byUrl[it.url] : null);
      const parts = [];
      if (res && res.fuente_id) {
        parts.push('Fuente catalogada: <a href="#/fuentes/' + encodeURIComponent(res.fuente_id) + '"><code>' + hEsc(res.fuente_id) + '</code></a>' + (res.confiabilidad_documental ? ' (conf. ' + hEsc(res.confiabilidad_documental) + ')' : ''));
      }
      if (it.fecha_publicacion) {
        parts.push('Publicado: ' + hEsc(fmtFecha(it.fecha_publicacion)));
      } else {
        parts.push('Fecha de publicación no declarada');
      }
      if (it.first_seen) {
        parts.push('Observado: ' + hEsc(fmtFecha(it.first_seen)));
      }
      if (trDoc) {
        parts.push('<a href="#/trazabilidad/' + encodeURIComponent(trDoc.documento_id) + '"><b>Cadena documental (' + trDoc.observations.length + ' obs.) →</b></a>');
      }
      parts.push('<a href="#/documento/' + encodeURIComponent(trDoc ? trDoc.documento_id : ('of:' + it.id)) + '">Abrir en visor NEWAR</a>');
      if (!parts.length) return;
      const div = document.createElement('div');
      div.className = 'traz-prov';
      div.innerHTML = parts.join(' · ');
      const inner = art.querySelector('div');
      if (inner) inner.appendChild(div);
    });
  };

  const origOficiales = V.oficiales;
  V.oficiales = function () {
    const html = origOficiales.apply(this, arguments);
    setTimeout(() => {
      decorateOficiales();
      const ol = Q('#ol');
      if (ol && typeof MutationObserver !== 'undefined') {
        const obs = new MutationObserver(() => decorateOficiales());
        obs.observe(ol, { childList: true });
      }
    }, 0);
    return html;
  };

  /* ---------- 6) INTEGRACIÓN EN CALIDAD (V.calidad) ---------- */
  const origCalidad = V.calidad;
  V.calidad = function () {
    const html = origCalidad.apply(this, arguments);
    const tr = getTrace();
    const fi = S.fidx || {};
    const est = fi.estadisticas || {};
    const munis = getMunis().stats;
    const block = `<h3 class="sh">Trazabilidad documental y cobertura del catálogo maestro</h3>
      <div class="boxes">
        <div class="box"><b>${Number(est.total_fuentes || Object.keys(fi.fuentes || {}).length)}</b><span>Fuentes catalogadas</span></div>
        <div class="box"><b>${Number(est.total_recursos || Object.keys(fi.recursos || {}).length)}</b><span>Recursos específicos</span></div>
        <div class="box"><b>${munis.total || 0}</b><span>Municipios relevados</span></div>
        <div class="box"><b>${tr.stats.documents}</b><span>Documentos con trazabilidad</span></div>
        <div class="box"><b>${tr.stats.assertions}</b><span>Afirmaciones (${tr.stats.assertionsRechazadas} rechazada)</span></div>
        <div class="box"><b>${tr.stats.decisions}</b><span>Decisiones registradas</span></div>
      </div>
      <p class="note"><a href="#/trazabilidad">Explorar cadenas completas de trazabilidad →</a> · <a href="#/fuentes">Explorar catálogo maestro de fuentes →</a></p>`;
    return html + block;
  };

  /* ---------- 7) BUSCADOR UNIFICADO MULTI-ENTIDAD (V.buscar + #gs) ---------- */
  const BUS_STATE = { tab: 'todo', hist: true };
  const origBuscar = V.buscar;

  const matchTag = mk => {
    if (mk === 'exacta') return '<span class="tag vigente">Coincidencia exacta</span>';
    if (mk === 'aproximada') return '<span class="tag warnc">Aproximada</span>';
    if (mk === 'historica') return '<span class="tag traz-hist">Histórico (ex)</span>';
    if (mk === 'rechazada') return '<span class="tag traz-rech">Rechazada / contradicción</span>';
    return '<span class="tag ind">Relacionada</span>';
  };

  const renderUnifiedResults = (res, raw) => {
    const c = res.counts || {};
    const cats = [
      ['todo', 'Todo', res.total],
      ['personas', 'Personas', c.personas || 0],
      ['fuentes', 'Fuentes e instituciones', c.fuentes || 0],
      ['municipios', 'Municipios', c.municipios || 0],
      ['documentos', 'Documentos y sesiones', c.documentos || 0],
      ['afirmaciones', 'Trazabilidad', c.afirmaciones || 0],
      ['eventos', 'Eventos', c.eventos || 0]
    ];
    if (!cats.some(x => x[0] === BUS_STATE.tab)) BUS_STATE.tab = 'todo';

    const pills = `<div class="traz-pills" role="tablist" aria-label="Categorías de búsqueda unificada">${cats.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${BUS_STATE.tab === k}" class="traz-tab${BUS_STATE.tab === k ? ' on' : ''}" data-bus-tab="${hEsc(k)}">${hEsc(l)} (${Number(n)})</button>`).join('')}</div>`;

    if (res.total === 0) {
      return `${pills}<div class="traz-empty"><b>Sin coincidencias verificadas para «${hEsc(raw)}».</b><p class="meta" style="margin:.4rem 0 0">NEWAR no completa ni inventa resultados cuando no hay registro verificable en personas, fuentes, municipios, documentos o trazabilidad. Probá con otro término, menos filtros o revisá:</p><p style="margin:.5rem 0 0"><a class="pill" href="#/personas">Nómina completa</a> <a class="pill" href="#/fuentes">Catálogo de fuentes</a> <a class="pill" href="#/mapa">Mapa de Salta</a> <a class="pill" href="#/trazabilidad">Trazabilidad</a></p></div>`;
    }

    const show = k => BUS_STATE.tab === 'todo' || BUS_STATE.tab === k;
    let out = pills;

    if (show('fuentes') && res.fuentes.length) {
      out += `<h3 class="sh">Fuentes oficiales e instituciones (${c.fuentes})</h3>` + res.fuentes.slice(0, BUS_STATE.tab === 'fuentes' ? 30 : 6).map(x => `<a class="row2" href="${hEsc(x.href)}"><div><div class="nm">${hEsc(x.title)}</div><div class="meta"><code>${hEsc(x.id)}</code> · ${hEsc(x.subtitle)}${x.confiabilidad ? ' · conf. <b>' + hEsc(x.confiabilidad) + '</b>' : ''}${x.disponibilidad ? ' · ' + hEsc(x.disponibilidad) : ''}</div></div>${matchTag(x.matchKind)}</a>`).join('');
    }
    if (show('municipios') && res.municipios.length) {
      out += `<h3 class="sh">Municipios de Salta (${c.municipios})</h3>` + res.municipios.slice(0, BUS_STATE.tab === 'municipios' ? 30 : 6).map(x => `<a class="row2" href="${hEsc(x.href)}"><div><div class="nm">${hEsc(x.title)} <span class="meta">(${hEsc(x.subtitle)})</span></div><div class="meta">${badgeMuniEstado(x.estado_digital)}${x.fuente_id ? ' · <code>' + hEsc(x.fuente_id) + '</code>' : ''}${x.hcd_fuente_id ? ' · HCD <code>' + hEsc(x.hcd_fuente_id) + '</code>' : ''}</div></div>${matchTag(x.matchKind)}</a>`).join('');
    }
    if (show('afirmaciones') && res.afirmaciones.length) {
      out += `<h3 class="sh">Afirmaciones y evidencias documentales (${c.afirmaciones})</h3>` + res.afirmaciones.slice(0, BUS_STATE.tab === 'afirmaciones' ? 30 : 6).map(x => `<a class="row2" href="${hEsc(x.href)}"><div><div class="nm">${hEsc(x.title)}</div><div class="meta"><code>${hEsc(x.id)}</code> · ${badgeEpistemico(x.estado_epistemico)} ${badgeCanonico(x.estado_canonico)}</div></div>${matchTag(x.matchKind)}</a>`).join('');
    }
    if (show('documentos') && res.documentos.length) {
      out += `<h3 class="sh">Documentos oficiales y sesiones (${c.documentos})</h3>` + res.documentos.slice(0, BUS_STATE.tab === 'documentos' ? 30 : 8).map(x => `<div class="row2"><div><div class="nm">${x.hasTrace ? '<a href="' + hEsc(x.href) + '">' + hEsc(x.title) + '</a>' : (x.url ? '<a href="' + hEsc(x.url) + '" target="_blank" rel="noopener noreferrer">' + hEsc(x.title) + ' ↗</a>' : hEsc(x.title))}</div><div class="meta">${hEsc(x.subtitle)}${x.fuente_id ? ' · <code>' + hEsc(x.fuente_id) + '</code>' : ''}${x.hasTrace ? ' · <a href="' + hEsc(x.href) + '">ver cadena documental</a>' : ''}${x.disponibilidad && x.disponibilidad !== 'disponible' ? ' · ' + badgeDisp(x.disponibilidad) : ''}</div></div>${matchTag(x.matchKind)}</div>`).join('');
    }
    if (show('eventos') && res.eventos.length) {
      out += `<h3 class="sh">Eventos conectados (${c.eventos})</h3>` + res.eventos.slice(0, BUS_STATE.tab === 'eventos' ? 25 : 5).map(x => `<a class="row2" href="${hEsc(x.href)}"><div><div class="nm">${hEsc(x.title)}</div><div class="meta">${hEsc(x.subtitle)}</div></div>${matchTag(x.matchKind)}</a>`).join('');
    }
    if (show('personas') && res.personas.length && BUS_STATE.tab === 'personas') {
      out += `<h3 class="sh">Personas (vigentes, históricas y homónimos separados · ${c.personas})</h3>` + res.personas.slice(0, 40).map(x => `<a class="row2" href="${hEsc(x.href)}"><div><div class="nm">${hEsc(x.title)}${x.homonimo ? ' <span class="flag">Homónimo separado</span>' : ''}</div><div class="meta">${hEsc(x.subtitle)}${x.traceCount ? ' · ' + x.traceCount + ' afirmación(es) trazadas' : ''}</div></div>${matchTag(x.matchKind)}</a>`).join('');
    }
    if (!out.includes('<a class="row2"') && !out.includes('<div class="row2"')) {
      out += '<div class="traz-empty">No hay resultados en esta categoría para «' + hEsc(raw) + '». Probá seleccionar «Todo» o cambiar el término.</div>';
    }
    return out;
  };

  V.buscar = function (raw) {
    const baseHtml = origBuscar.apply(this, arguments);
    raw = (raw || '').trim();
    if (!raw) return baseHtml;

    const tr = getTrace();
    const unified = CORE.unifiedSearch(raw, {
      personas: typeof personas !== 'undefined' ? personas : [],
      fuentesIndex: S.fidx,
      trazabilidad: S.tdoc,
      traceIndex: tr,
      oficiales: (S.of && S.of.items) || [],
      sesiones: (S.odd && S.odd.items) || [],
      eventos: (S.ev && S.ev.events) || []
    }, { limit: 30, includeHistoric: BUS_STATE.hist });

    const wrapHtml = `<section class="traz-sec" id="traz-unified-search" aria-label="Búsqueda unificada en toda la infraestructura NEWAR">
      <div class="traz-ficha-head">
        <h3 class="sh" style="margin:0">Explorador unificado (personas, fuentes, municipios, documentos y trazabilidad)</h3>
        <label class="meta" style="display:flex;align-items:center;gap:.35rem"><input type="checkbox" id="traz-bus-hist"${BUS_STATE.hist ? ' checked' : ''}> Incluir históricos / no vigentes</label>
      </div>
      <div id="traz-unified-body">${renderUnifiedResults(unified, raw)}</div>
    </section>`;

    setTimeout(() => {
      const histCk = Q('#traz-bus-hist');
      if (histCk) {
        histCk.addEventListener('change', e => {
          BUS_STATE.hist = !!e.target.checked;
          if (typeof route === 'function') route();
        });
      }
      const box = Q('#traz-unified-body');
      if (box) {
        box.addEventListener('click', e => {
          const tab = e.target.closest && e.target.closest('[data-bus-tab]');
          if (!tab) return;
          BUS_STATE.tab = tab.dataset.busTab;
          box.innerHTML = renderUnifiedResults(unified, raw);
        });
      }
    }, 0);

    const anchor = '<h3 class="sh">Personas (';
    if (baseHtml.includes(anchor)) {
      return baseHtml.replace(anchor, wrapHtml + anchor);
    }
    return baseHtml + wrapHtml;
  };

  // Enriquecer el diálogo global Ctrl+K / #gs con resultados de fuentes, municipios y trazabilidad
  const gsInput = document.getElementById('gsq');
  const gsRes = document.getElementById('gsr');
  if (gsInput && gsRes) {
    let gsTimer = null;
    gsInput.addEventListener('input', () => {
      clearTimeout(gsTimer);
      const q = gsInput.value.trim();
      if (!q) return;
      gsTimer = setTimeout(async () => {
        if (!S.fidx || !S.tdoc) {
          try { await need('fidx', 'tdoc', 'of', 'odd', 'ev'); } catch (_) {}
        }
        if (gsInput.value.trim() !== q) return;
        const u = CORE.unifiedSearch(q, {
          personas: typeof personas !== 'undefined' ? personas : [],
          fuentesIndex: S.fidx,
          trazabilidad: S.tdoc,
          traceIndex: getTrace(),
          oficiales: (S.of && S.of.items) || [],
          sesiones: (S.odd && S.odd.items) || [],
          eventos: (S.ev && S.ev.events) || []
        }, { limit: 4, includeHistoric: true });
        const extraId = 'gs-unified-extra';
        const old = document.getElementById(extraId);
        if (old) old.remove();
        let h = '';
        if (u.fuentes.length) {
          h += '<h4>Fuentes oficiales</h4>' + u.fuentes.map(f => '<a href="' + hEsc(f.href) + '">' + hEsc(f.title) + '<small>' + hEsc(f.id) + ' · ' + hEsc(f.subtitle) + '</small></a>').join('');
        }
        if (u.municipios.length) {
          h += '<h4>Municipios de Salta</h4>' + u.municipios.map(m => '<a href="' + hEsc(m.href) + '">' + hEsc(m.title) + '<small>' + hEsc(m.subtitle) + ' · ' + hEsc(m.estado_digital) + '</small></a>').join('');
        }
        if (u.afirmaciones.length) {
          h += '<h4>Trazabilidad</h4>' + u.afirmaciones.map(a => '<a href="' + hEsc(a.href) + '">' + hEsc(String(a.title).slice(0, 90)) + '<small>' + hEsc(a.id) + ' · ' + hEsc(a.estado_epistemico) + '</small></a>').join('');
        }
        if (u.documentos.length) {
          h += '<h4>Documentos</h4>' + u.documentos.map(d => '<a href="' + hEsc(d.href) + '">' + hEsc(String(d.title).slice(0, 90)) + '<small>' + hEsc(d.subtitle) + '</small></a>').join('');
        }
        if (h) {
          const wrap = document.createElement('div');
          wrap.id = extraId;
          wrap.innerHTML = h;
          gsRes.appendChild(wrap);
        }
      }, 60);
    });
  }

  window.NewarTrazabilidad = {
    getTrace,
    getMunis,
    renderInstitutionDossier,
    renderChainCard
  };
})();
