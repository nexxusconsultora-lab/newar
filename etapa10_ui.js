/* ===== NEWAR · Etapa 10/10 — Integración total de datos, vistas operativas y cierre =====
   Conecta sobre consulta_core.js y trazabilidad_ui.js:
   - Buscador integral sobre colecciones reales + filtros combinados
   - Licitaciones, compras públicas y contrataciones (#/licitaciones y #/licitaciones/<id>)
   - Organizaciones, empresas y consultoras (#/organizaciones y #/organizaciones/<id>)
   - Cronologías verificables y vínculos electorales/judiciales en fichas de personas
   - Comparador multi-entidad y de cronologías (#/comparar)
   - Visor integrado de documentos y texto extraído de PDF (#/documento y #/documento/<id>)
   - Enriquecimiento territorial en #/mapa (60 municipios) y seguimientos unificados (#/casos y #/inicio)
   Respeta estrictamente las reglas epistemológicas, cero datos inventados y sin CSP/XSS inseguros. */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined' || typeof window.NewarConsultaCore === 'undefined') return;

  const CORE = window.NewarConsultaCore;
  const Q = s => document.querySelector(s);
  const QA = s => Array.from(document.querySelectorAll(s));

  const hEsc = s => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const hUrl = u => {
    const su = CORE.safeUrl(u);
    return su ? hEsc(su) : '#';
  };

  const fmtFecha = v => {
    if (!v) return '';
    const dOnly = CORE.isoDay(v);
    if (dOnly && /^\d{4}-\d{2}-\d{2}$/.test(dOnly)) {
      const [y, m, d] = dOnly.split('-');
      return `${d}/${m}/${y}`;
    }
    return String(v).slice(0, 16);
  };

  /* ---------- Estilos Etapa 10 ---------- */
  const css = document.createElement('style');
  css.id = 'etapa10-css';
  css.textContent = `
.e10-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:.75rem;margin:.8rem 0}
.e10-card{background:var(--raised);border:1px solid var(--line);padding:.9rem 1rem;border-radius:16px}
.e10-card h4,.e10-dos-card h4,.ws-head h2,.ws-flow-out h4{font-family:Inter,system-ui,sans-serif}
.e10-card h4{margin:.15rem 0 .4rem;font-size:1.04rem}
.e10-subnav{display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0 1rem}
.e10-badge{display:inline-block;font-size:.72rem;font-weight:600;padding:.12rem .55rem;border:1px solid var(--line);background:var(--paper);border-radius:99px;margin-right:.25rem}
.e10-badge.reg{border-color:var(--pos);color:var(--postx,var(--pos))}
.e10-badge.ctr{border-color:var(--indtx,var(--indigo));color:var(--indtx,var(--indigo))}
.e10-badge.ins{border-color:var(--clay);color:var(--claytx,var(--clay))}
.e10-badge.per{border-color:var(--soft);color:var(--soft)}
.e10-tl{border-left:2px solid var(--line);margin:.75rem 0;padding-left:1rem}
.e10-tl-it{position:relative;background:var(--raised);border:1px solid var(--line);padding:.65rem .85rem;margin-bottom:.6rem;border-radius:12px}
.e10-tl-it::before{content:'';position:absolute;left:-1.38rem;top:.85rem;width:.55rem;height:.55rem;border-radius:50%;background:var(--clay);border:2px solid var(--paper)}
.e10-cmp-wrap{overflow-x:auto;margin:.8rem 0}
.e10-cmp{width:100%;border-collapse:collapse;font-size:.86rem;background:var(--raised)}
.e10-cmp th,.e10-cmp td{border:1px solid var(--line);padding:.55rem .7rem;text-align:left;vertical-align:top;min-width:12rem}
.e10-cmp th{background:var(--paper);font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;color:var(--soft);min-width:9rem}
.e10-doc-box{background:var(--raised);border:1px solid var(--line);padding:1rem 1.15rem;margin:.8rem 0;border-radius:16px}
.e10-doc-tb{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;padding:.55rem .75rem;background:var(--paper);border:1px solid var(--line);border-radius:12px;margin:.6rem 0}
.e10-doc-sec{background:var(--paper);border:1px solid var(--line);padding:.8rem .95rem;margin:.55rem 0;border-radius:12px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
.e10-doc-sec mark{background:#f5d565;color:#111;padding:0 .12rem;border-radius:2px}
.e10-btn{font:inherit;font-size:.8rem;padding:.32rem .68rem;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:10px;display:inline-flex;align-items:center;gap:.3rem;text-decoration:none}
.e10-btn[hidden]{display:none!important}
.e10-btn:hover{border-color:var(--clay);background:var(--hov,var(--raised))}
.e10-btn.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay)}
.e10-chip-row{display:flex;flex-wrap:wrap;gap:.35rem;margin:.45rem 0}
.e10-snippet{font-size:.82rem;color:var(--soft);background:var(--paper);border-left:2px solid var(--clay);padding:.25rem .55rem;margin:.35rem 0 0;overflow-wrap:anywhere}
.e10-stmt{background:var(--raised);border:1px solid var(--line);padding:.75rem .9rem;margin:.55rem 0;border-radius:12px}
.e10-quote{margin:.4rem 0;padding:.45rem .75rem;border-left:2px solid var(--clay);background:var(--paper);font-style:italic;font-size:.96rem}
.e10-quote.warn{border-left-color:var(--neg)}
.e10-cmp-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.65rem;margin:.5rem 0}
.e10-cmp-col{background:var(--paper);border:1px solid var(--line);padding:.55rem .7rem;border-radius:12px}
.e10-ep-confirmado{border-color:var(--pos);color:var(--postx,var(--pos))}
.e10-ep-preliminar{border-color:var(--indtx,var(--indigo));color:var(--indtx,var(--indigo))}
.e10-ep-posible_relacion{border-color:var(--clay);color:var(--claytx,var(--clay))}
.e10-ep-pendiente_verificacion{border-color:var(--neg);color:var(--negtx)}
.e10-graph-wrap{background:var(--raised);border:1px solid var(--line);border-radius:16px;padding:.75rem;margin:.75rem 0;overflow:hidden}
.e10-graph-svg{width:100%;height:auto;max-height:520px;display:block;background:var(--paper);border:1px solid var(--line);border-radius:12px}
.e10-dos-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:.85rem;margin:.75rem 0}
.e10-dos-card{background:var(--raised);border:1px solid var(--line);padding:.85rem 1rem;border-radius:16px}
.e10-dos-card h4{margin:0 0 .45rem;font-size:1rem}
.e10-dos-list{max-height:18rem;overflow-y:auto;margin:.4rem 0}
.e10-est-hub{background:var(--raised);border:1px solid var(--line);border-top:3px solid var(--indigo);padding:1rem 1.15rem;margin:.65rem 0 1.25rem;border-radius:16px}
.e10-est-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,155px),1fr));gap:.6rem;margin:.65rem 0}
.e10-est-kpi{background:var(--paper);border:1px solid var(--line);padding:.6rem .75rem;border-radius:12px}
.e10-est-kpi b{display:block;font-size:1.3rem;font-variant-numeric:tabular-nums;line-height:1.2}
.e10-est-kpi span{font-size:.76rem;color:var(--soft)}
.e10-est-answer{background:var(--paper);border:1px solid var(--line);border-left:2px solid var(--indigo);padding:.8rem .95rem;margin:.7rem 0;border-radius:12px}
.e10-est-answer.gap{border-left-color:var(--clay)}
.e10-est-meta{font-size:.78rem;color:var(--soft);font-variant-numeric:tabular-nums;margin:.25rem 0}
.e10-est-num{font-variant-numeric:tabular-nums;font-weight:700}
.e10-est-bar-row{display:grid;grid-template-columns:minmax(7.5rem,14rem) 1fr auto;gap:.5rem;align-items:center;padding:.25rem 0;font-size:.82rem}
.e10-est-bar-track{height:.72rem;background:var(--paper);border:1px solid var(--line);border-radius:99px;overflow:hidden}
.e10-est-bar-fill{height:100%;background:var(--indigo);display:block}
.e10-est-card24{background:var(--paper);border:1px solid var(--line);padding:.85rem 1rem;margin:.65rem 0;border-radius:16px}
.e10-est-grid24{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:.45rem .8rem;margin:.55rem 0;font-size:.8rem}
.e10-est-legacy{margin-top:1.1rem;border-top:2px solid var(--line);padding-top:.85rem}
.ws-shell{display:block;margin:.5rem 0 1.4rem}
.ws-head{background:var(--raised);border:1px solid var(--line);border-top:3px solid var(--indigo);padding:1rem 1.15rem;border-radius:16px;margin-bottom:.85rem}
.ws-role-strip{display:flex;flex-wrap:wrap;gap:.4rem;margin:.6rem 0}
.ws-role-btn{font:inherit;font-size:.8rem;padding:.34rem .72rem;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:10px;white-space:nowrap}
.ws-role-btn:hover{border-color:var(--indigo)}
.ws-role-btn.on{background:var(--indigo);color:var(--onind);border-color:var(--indigo);font-weight:600}
.ws-kpi-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:.55rem;margin:.65rem 0}
.ws-kpi{background:var(--paper);border:1px solid var(--line);padding:.6rem .75rem;border-radius:12px}
.ws-kpi b{display:block;font-size:1.25rem;font-variant-numeric:tabular-nums;line-height:1.2}
.ws-kpi span{font-size:.75rem;color:var(--soft)}
.ws-workbench{background:var(--raised);border:1px solid var(--line);padding:1rem 1.1rem;border-radius:16px;margin:.75rem 0}
.ws-flow-out{background:var(--paper);border:1px solid var(--line);padding:.95rem 1.05rem;margin-top:.75rem;border-radius:16px}
.ws-meta-sep{font-size:.78rem;color:var(--soft);font-variant-numeric:tabular-nums}
.ws-table-num{font-variant-numeric:tabular-nums;white-space:nowrap}
@media(max-width:640px){
  .e10-doc-box,.e10-est-hub,.ws-head,.ws-workbench,.ws-flow-out{padding:.8rem .85rem}
  .e10-tl{padding-left:.75rem}
  .e10-tl-it::before{left:-1.12rem}
  .e10-est-bar-row{grid-template-columns:1fr;gap:.2rem}
}
@media print{
  .e10-btn,.e10-chip-row,.e10-subnav,.e10-doc-tb,#e10-onboarding,.ws-role-strip{display:none!important}
  .e10-doc-box,.e10-dos-card,.e10-est-hub,.ws-head,.ws-flow-out{border-color:#000!important;box-shadow:none!important}
  .e10-dos-list{max-height:none!important;overflow:visible!important}
}
`;
  document.head.appendChild(css);

  /* ---------- Registro seguro de fuentes opcionales en disco y NEEDS por vista ---------- */
  if (typeof SRC !== 'undefined') {
    if (!SRC.autst) SRC.autst = ['autoridades_status', null, true];
    if (!SRC.oddst) SRC.oddst = ['orden_del_dia_status', null, true];
    if (!SRC.conc26) SRC.conc26 = ['concejales_cdsalta_2026', null, true];
    if (!SRC.cnx) SRC.cnx = ['conexiones', null, true];
    if (!SRC.elres) SRC.elres = ['elecciones_resultados', null, true];
    if (!SRC.sckexp) SRC.sckexp = ['salta_expansion_ckan', null, true];
    if (!SRC.geoSal) SRC.geoSal = ['georef_salta', null, true];
    if (!SRC.serNac) SRC.serNac = ['series_nacionales', null, true];
    if (!SRC.fciclo) SRC.fciclo = ['fuentes_estado_ciclo', null, true];
    if (!SRC.atlasOs) SRC.atlasOs = ['atlas_osint', null, true];
    if (!SRC.mac) SRC.mac = ['macro_mundo', null, true];
    if (!SRC.osintCiclo) SRC.osintCiclo = ['osint_ciclo_actualizacion', null, true];
    if (!SRC.osintHist) SRC.osintHist = ['osint_snapshots_hist', null, true];
    if (!SRC.estInt) SRC.estInt = ['estadisticas_inteligencia', null, true];
    if (!SRC.estHist) SRC.estHist = ['estadisticas_snapshots_hist', null, true];
  }
  if (typeof NEEDS !== 'undefined') {
    NEEDS.licitaciones = ['fidx', 'tdoc', 'of', 'ofa', 'sck', 'sckexp', 'obr', 'con', 'conw', 'en'];
    NEEDS.licitacion = NEEDS.licitaciones;
    NEEDS.organizaciones = ['fidx', 'tdoc', 'of', 'ofa', 'con', 'conw', 'en', 'bcra', 'sck', 'sckexp', 'obr', 'atlasOs'];
    NEEDS.organizacion = NEEDS.organizaciones;
    NEEDS.atlas = ['atlasOs', 'osintCiclo', 'osintHist', 'mac', 'sckexp', 'fciclo', 'geoSal', 'serNac', 'estInt', 'estHist', 'cen', 'pais', 'obr', 'con', 'conw', 'of', 'ofa', 'odd', 'fidx', 'tdoc'];
    NEEDS.comparar = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elres', 'con', 'conw', 'en', 'pod', 'aut', 'sck', 'sckexp', 'serNac', 'estInt', 'cen', 'pais', 'geoSal', 'obr'];
    NEEDS.documento = ['fidx', 'tdoc', 'of', 'ofa', 'odd'];
    NEEDS.instituciones = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'jud', 'aut', 'pod', 'nomst', 'conc26', 'sckexp'];
    NEEDS.radar = ['of', 'ofa', 'odd', 'ev', 'elec', 'elnot', 'ofst', 'nomst', 'autst', 'pod', 'oddst', 'fciclo', 'atlasOs', 'osintCiclo', 'osintHist', 'estInt', 'estHist', 'sckexp', 'conw'];
    NEEDS.grafo = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elnot', 'jud', 'aut', 'sck', 'sckexp', 'geoSal', 'obr', 'con', 'conw', 'en', 'cnx', 'atlasOs'];
    NEEDS.sesiones = Array.from(new Set((NEEDS.sesiones || []).concat(['odd', 'oddst', 'fidx', 'tdoc'])));
    NEEDS.ejecutivo = Array.from(new Set((NEEDS.ejecutivo || []).concat(['cur', 'pod', 'nomst', 'fidx'])));
    NEEDS.legislativo = Array.from(new Set((NEEDS.legislativo || []).concat(['cur', 'aut', 'autst', 'pod', 'conc26', 'nomst', 'odd'])));
    NEEDS.judicial = Array.from(new Set((NEEDS.judicial || []).concat(['jud', 'aut', 'pod', 'nomst'])));
    NEEDS.elecciones = Array.from(new Set((NEEDS.elecciones || []).concat(['elec', 'elres', 'elnot', 'obr'])));
    NEEDS.buscar = Array.from(new Set((NEEDS.buscar || []).concat(['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'jud', 'aut', 'elec', 'elnot', 'con', 'conw', 'en', 'sck', 'sckexp', 'geoSal', 'obr', 'bcra', 'ind', 'news', 'atlasOs', 'estInt'])));
    NEEDS.persona = Array.from(new Set((NEEDS.persona || []).concat(['ofa', 'odd', 'ev', 'jud', 'aut', 'elec', 'elnot', 'fidx', 'tdoc', 'sck', 'obr', 'cnx'])));
    NEEDS.inicio = Array.from(new Set((NEEDS.inicio || []).concat(['dos', 'ofa', 'odd', 'elec', 'elres', 'elnot', 'tdoc', 'fidx', 'pod', 'nomst', 'ofst', 'autst', 'oddst', 'sck', 'sckexp', 'geoSal', 'serNac', 'estInt', 'fciclo', 'obr', 'bcra', 'atlasOs', 'osintCiclo', 'mac'])));
    NEEDS.mapa = Array.from(new Set((NEEDS.mapa || []).concat(['of', 'ofa', 'elec', 'jud', 'obr', 'sck', 'sckexp', 'geoSal', 'fidx', 'cen', 'estInt'])));
    NEEDS.trazabilidad = Array.from(new Set((NEEDS.trazabilidad || []).concat(['ofa'])));
    NEEDS.oficiales = Array.from(new Set((NEEDS.oficiales || []).concat(['ofa'])));
    NEEDS.calidad = Array.from(new Set((NEEDS.calidad || []).concat(['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'pod', 'aut', 'nomst', 'ofst', 'autst', 'oddst', 'ind', 'cen', 'pais', 'sckexp', 'geoSal', 'serNac', 'estInt', 'estHist', 'fciclo', 'atlasOs', 'osintCiclo', 'osintHist'])));
    NEEDS.casos = Array.from(new Set((NEEDS.casos || []).concat(['of', 'ofa', 'odd', 'ev', 'con', 'conw', 'elec', 'elres', 'fidx', 'tdoc', 'sck', 'sckexp', 'obr', 'pod', 'aut', 'jud', 'atlasOs', 'osintCiclo', 'osintHist', 'fciclo', 'mac', 'estInt'])));
    NEEDS.informes = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elres', 'elnot', 'jud', 'aut', 'pod', 'nomst', 'ofst', 'autst', 'oddst', 'conc26', 'sck', 'sckexp', 'geoSal', 'serNac', 'estInt', 'estHist', 'cen', 'pais', 'fciclo', 'obr', 'con', 'conw', 'en', 'news', 'bcra', 'ind', 'dos', 'atlasOs', 'osintCiclo', 'osintHist', 'mac'];
    NEEDS.estadisticas = Array.from(new Set((NEEDS.estadisticas || []).concat(['news', 'bcra', 'ind', 'estInt', 'estHist', 'cen', 'pais', 'serNac', 'mac', 'sckexp', 'geoSal', 'obr', 'atlasOs', 'fciclo'])));
    NEEDS.seguimientos = NEEDS.informes.slice();
    NEEDS.workspace = NEEDS.informes.slice();
  }

  /* ---------- Pestañas de navegación ---------- */
  const addTab = (id, label, groupName, afterId) => {
    if (!TABS.some(t => t[0] === id)) {
      const idx = afterId ? TABS.findIndex(t => t[0] === afterId) : -1;
      TABS.splice(idx >= 0 ? idx + 1 : TABS.length, 0, [id, label]);
    }
    try {
      const g = typeof TGRP !== 'undefined' && TGRP.find(x => x[0] === groupName);
      if (g && !g[1].includes(id)) g[1].push(id);
    } catch (_) {}
  };
  addTab('workspace', 'Espacio de trabajo', 'Panorama', 'inicio');
  addTab('radar', 'Radar cambios', 'Panorama', 'workspace');
  addTab('instituciones', 'Instituciones', 'Personas y poder', 'ejecutivo');
  addTab('grafo', 'Grafo relacional', 'Personas y poder', 'red');
  addTab('licitaciones', 'Licitaciones', 'Buscar y seguir', 'oficiales');
  addTab('organizaciones', 'Organizaciones', 'Buscar y seguir', 'licitaciones');
  addTab('atlas', 'Atlas OSINT', 'Buscar y seguir', 'organizaciones');
  addTab('comparar', 'Comparar', 'Personas y poder', 'verificar');
  addTab('documento', 'Documentos', 'Trabajo', 'oficiales');
  addTab('seguimientos', 'Seguimientos', 'Trabajo', 'casos');
  addTab('informes', 'Informes', 'Trabajo', 'seguimientos');

  /* ---------- Cachés en memoria (recalculadas solo si cambian los datos fuente) ---------- */
  const ONTO = () => (typeof window !== 'undefined' && window.NewarOntologia) ? window.NewarOntologia : null;
  const ATLAS = () => (typeof window !== 'undefined' && window.NewarAtlas) ? window.NewarAtlas : null;
  const ESTAT = () => (typeof window !== 'undefined' && window.NewarEstadisticasCore) ? window.NewarEstadisticasCore : null;
  const WORKSPACE = () => (typeof window !== 'undefined' && window.NewarWorkspaceCore) ? window.NewarWorkspaceCore : null;
  const CACHE = { proc: null, procK: '', org: null, orgK: '', doc: null, docK: '', onto: null, ontoK: '', atlas: null, atlasK: '', stat: null, statK: '' };
  const ER_KEY = 'newar_entity_res_v1';
  const OPS_KEY = 'newar_ops_log_v1';

  const loadEntityResolutions = () => {
    try {
      const r = JSON.parse(localStorage.getItem(ER_KEY) || '{}');
      return {
        approvedMerges: Array.isArray(r.approvedMerges) ? r.approvedMerges : [],
        rejectedPairs: Array.isArray(r.rejectedPairs) ? r.rejectedPairs : [],
        decisions: Array.isArray(r.decisions) ? r.decisions : []
      };
    } catch (_) {
      return { approvedMerges: [], rejectedPairs: [], decisions: [] };
    }
  };
  const saveEntityResolutions = st => {
    CACHE.onto = null;
    CACHE.ontoK = '';
    return safeSetStorage(ER_KEY, JSON.stringify(st || { approvedMerges: [], rejectedPairs: [], decisions: [] }));
  };
  const loadOpsLog = () => {
    try {
      const a = JSON.parse(localStorage.getItem(OPS_KEY) || '[]');
      return Array.isArray(a) ? a : [];
    } catch (_) { return []; }
  };
  const appendOpsLog = entry => {
    const arr = loadOpsLog();
    arr.unshift(Object.assign({ at: new Date().toISOString() }, entry || {}));
    return safeSetStorage(OPS_KEY, JSON.stringify(arr.slice(0, 40)));
  };

  const getTrace = () => (window.NewarTrazabilidad && typeof window.NewarTrazabilidad.getTrace === 'function')
    ? window.NewarTrazabilidad.getTrace()
    : CORE.buildTraceIndex(S.tdoc, S.fidx);

  const getProc = () => {
    const o1 = (S.of && S.of.items) || [];
    const o2 = (S.ofa && S.ofa.items) || [];
    const fk = S.fidx && S.fidx.fuentes ? Object.keys(S.fidx.fuentes).length : 0;
    const k = `${o1.length}:${o2.length}:${fk}`;
    if (CACHE.proc && CACHE.procK === k) return CACHE.proc;
    CACHE.procK = k;
    CACHE.proc = CORE.buildProcurementIndex(o1, o2, S.fidx);
    return CACHE.proc;
  };

  const getOrgs = () => {
    const cf = (S.con && S.con.fuentes) || [];
    const cn = (S.conw && S.conw.items) || [];
    const enr = (S.en && S.en.registros) || [];
    const proc = getProc();
    const k = `${cf.length}:${cn.length}:${proc.items.length}:${enr.length}`;
    if (CACHE.org && CACHE.orgK === k) return CACHE.org;
    CACHE.orgK = k;
    CACHE.org = CORE.buildOrganizationsIndex(S.con, S.conw, (S.of && S.of.items) || [], (S.ofa && S.ofa.items) || [], S.fidx, proc, S.en);
    return CACHE.org;
  };

  const getDocCat = () => {
    const tr = getTrace();
    const o1 = (S.of && S.of.items) || [];
    const o2 = (S.ofa && S.ofa.items) || [];
    const od = (S.odd && S.odd.items) || [];
    const k = `${tr.stats.documents}:${o1.length}:${o2.length}:${od.length}`;
    if (CACHE.doc && CACHE.docK === k) return CACHE.doc;
    CACHE.docK = k;
    CACHE.doc = CORE.buildDocumentCatalog({
      fuentesIndex: S.fidx,
      trazabilidad: S.tdoc,
      oficiales: o1,
      oficialesArchivo: o2,
      sesiones: od
    }, tr);
    return CACHE.doc;
  };

  /* ---------- Seguimientos estratégicos, snapshots y respaldo automático local ---------- */
  const SEG_KEY = 'newar_seguimientos_v2';
  const SNAP_KEY = 'newar_snapshots_v1';
  const BACKUP_KEY = 'newar_backup_auto_v1';
  const BACKUP_META_KEY = 'newar_backup_meta_v1';
  const STORAGE_ALERT = { corruptedKeys: new Set(), lastError: '' };

  const readBackupMeta = () => {
    try {
      const m = JSON.parse(localStorage.getItem(BACKUP_META_KEY) || '{}');
      return (m && typeof m === 'object') ? m : {};
    } catch (_) {
      return {};
    }
  };
  const writeBackupMeta = patch => {
    try {
      const next = Object.assign({ last_autobackup_at: '', last_exported_at: '', dirty_edits: 0, last_error: '' }, readBackupMeta(), patch || {});
      localStorage.setItem(BACKUP_META_KEY, JSON.stringify(next));
      return next;
    } catch (_) {
      return {};
    }
  };
  const markWorkspaceExported = () => {
    STORAGE_ALERT.lastError = '';
    return writeBackupMeta({ last_exported_at: new Date().toISOString(), dirty_edits: 0, last_error: '' });
  };

  const safeReadStoredArray = (key, backupField) => {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    try {
      const v = JSON.parse(raw);
      return Array.isArray(v) ? v : [];
    } catch (err) {
      STORAGE_ALERT.corruptedKeys.add(key);
      STORAGE_ALERT.lastError = 'Se detectó JSON dañado en ' + key + '; se intentó recuperación desde el respaldo automático local.';
      try {
        const bakRaw = localStorage.getItem(BACKUP_KEY);
        if (bakRaw) {
          const bak = JSON.parse(bakRaw);
          if (bak && Array.isArray(bak[backupField])) return bak[backupField];
        }
      } catch (_) {}
      return [];
    }
  };

  const safeSetStorage = (key, valStr) => {
    try {
      localStorage.setItem(key, valStr);
      STORAGE_ALERT.lastError = '';
      return true;
    } catch (err) {
      const msg = (err && (err.name === 'QuotaExceededError' || err.code === 22))
        ? 'Límite de almacenamiento del navegador alcanzado (QuotaExceededError). Exportá un respaldo .json para resguardar tu trabajo.'
        : 'No se pudo escribir en localStorage (' + (err && err.message ? err.message : 'error local') + ').';
      STORAGE_ALERT.lastError = msg;
      writeBackupMeta({ last_error: msg });
      return false;
    }
  };

  const getStorageHealth = () => {
    let totalChars = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i) || '';
        if (k.startsWith('newar_')) totalChars += k.length + (localStorage.getItem(k) || '').length;
      }
    } catch (_) {}
    const meta = readBackupMeta();
    const kbUsed = Math.round((totalChars * 2) / 1024);
    return {
      kb_used: kbUsed,
      has_autobackup: !!localStorage.getItem(BACKUP_KEY),
      last_autobackup_at: meta.last_autobackup_at || '',
      last_exported_at: meta.last_exported_at || '',
      dirty_edits: Number(meta.dirty_edits || 0),
      needs_export_reminder: Number(meta.dirty_edits || 0) >= 3 && (!meta.last_exported_at || meta.last_autobackup_at > meta.last_exported_at),
      corrupted_keys: Array.from(STORAGE_ALERT.corruptedKeys),
      last_error: STORAGE_ALERT.lastError || meta.last_error || ''
    };
  };

  const getSnapshots = () => safeReadStoredArray(SNAP_KEY, 'snapshots');
  const saveSnapshots = list => safeSetStorage(SNAP_KEY, JSON.stringify((Array.isArray(list) ? list : []).slice(-12)));

  const getFollows = () => safeReadStoredArray(SEG_KEY, 'seguimientos').map(x => CORE.normalizeStrategicFollow(x));

  const saveAutoBackup = (dossiersOverride, followsOverride) => {
    try {
      const dPro = dossiersOverride || safeReadStoredArray('newar_dossiers_pro_v1', 'dossiers_pro');
      const segs = followsOverride || safeReadStoredArray(SEG_KEY, 'seguimientos');
      const legDos = safeReadStoredArray('newar_casos_v1', 'dossiers_clasicos');
      const legSig = safeReadStoredArray('newar_sigue_v1', 'seguimientos_clasicos');
      const snaps = getSnapshots();
      const bundle = CORE.exportWorkspaceBundle({
        dossiers_pro: Array.isArray(dPro) ? dPro : [],
        seguimientos: Array.isArray(segs) ? segs : [],
        dossiers_clasicos: Array.isArray(legDos) ? legDos : [],
        seguimientos_clasicos: Array.isArray(legSig) ? legSig : [],
        snapshots: snaps
      });
      if (safeSetStorage(BACKUP_KEY, JSON.stringify(bundle))) {
        const curMeta = readBackupMeta();
        writeBackupMeta({ last_autobackup_at: bundle.exported_at, dirty_edits: Number(curMeta.dirty_edits || 0) + 1, last_error: '' });
      }
      return bundle;
    } catch (_) {
      return null;
    }
  };

  const setFollows = list => {
    const norm = (Array.isArray(list) ? list : []).map(x => CORE.normalizeStrategicFollow(x));
    if (!safeSetStorage(SEG_KEY, JSON.stringify(norm))) return false;
    saveAutoBackup(null, norm);
    return true;
  };
  const isFollowed = (tipo, id) => getFollows().some(x => x.tipo === tipo && x.id === id && x.estado !== 'archivado');

  const getAllFollows = () => {
    const out = getFollows().slice();
    try {
      const legacy = typeof esSig === 'function' ? esSig() : JSON.parse(localStorage.getItem('newar_sigue_v1') || '[]');
      if (Array.isArray(legacy)) {
        legacy.forEach(x => {
          if (!x || !x.id) return;
          if (!out.some(f => f.tipo === 'persona' && f.id === x.id)) {
            const p = typeof byId !== 'undefined' ? byId[x.id] : null;
            out.push(CORE.normalizeStrategicFollow({
              tipo: 'persona',
              id: x.id,
              titulo: p ? p.nombre : x.id,
              href: '#/persona/' + encodeURIComponent(x.id),
              seguido_at: x.vis ? new Date(x.vis).toISOString() : '',
              vis: x.vis || 0
            }));
          }
        });
      }
    } catch (_) {}
    return out;
  };

  const buildCoreDatasets = () => ({
    personas: typeof personas !== 'undefined' ? personas : [],
    fuentesIndex: S.fidx,
    trazabilidad: S.tdoc,
    traceIndex: getTrace(),
    curriculums: S.cur,
    elecciones: S.elec,
    eleccionesResultados: S.elres,
    eleccionesNoticias: S.elnot,
    oficiales: (S.of && S.of.items) || [],
    oficialesArchivo: (S.ofa && S.ofa.items) || [],
    sesiones: (S.odd && S.odd.items) || [],
    eventos: (S.ev && S.ev.events) || [],
    menciones: typeof MEN !== 'undefined' ? MEN : [],
    dossiers: S.dos || {},
    judicial: S.jud,
    autoridades: S.aut,
    poderes: S.pod,
    nominaStatus: S.nomst,
    oficialesStatus: S.ofst,
    autoridadesStatus: S.autst,
    ordenDelDiaStatus: S.oddst,
    concejales2026: S.conc26,
    conexiones: S.cnx,
    saltaCkan: S.sck,
    saltaExpansion: S.sckexp,
    georefSalta: S.geoSal,
    seriesNacionales: S.serNac,
    fuentesEstadoCiclo: S.fciclo,
    obrasSalta: S.obr,
    bcraOficial: S.bcra,
    indecSalta: S.ind,
    consultoras: S.con,
    consultorasNews: S.conw,
    encuestas: S.en,
    noticias: S.news || [],
    atlasOsint: S.atlasOs,
    osintCiclo: S.osintCiclo,
    osintHist: S.osintHist,
    estadisticasInteligencia: S.estInt,
    estadisticasHist: S.estHist,
    censoSalta: S.cen,
    provinciasAr: S.pais,
    macroMundo: S.mac,
    documentCatalog: getDocCat(),
    procurementIndex: getProc(),
    organizationsIndex: getOrgs()
  });

  const getOntology = () => {
    const oMod = ONTO();
    if (!oMod || typeof oMod.buildOntology !== 'function') return null;
    const res = loadEntityResolutions();
    const ds = buildCoreDatasets();
    const k = [
      (ds.personas || []).length,
      ds.saltaExpansion ? (ds.saltaExpansion.organismos_ue || []).length : 0,
      ds.georefSalta ? (ds.georefSalta.departamentos || []).length : 0,
      ds.atlasOsint && ds.atlasOsint.actores ? ds.atlasOsint.actores.length : 0,
      res.approvedMerges.length,
      res.decisions.length
    ].join(':');
    if (CACHE.onto && CACHE.ontoK === k) return CACHE.onto;
    CACHE.ontoK = k;
    CACHE.onto = oMod.buildOntology(ds, getTrace(), res);
    return CACHE.onto;
  };

  const ATLAS_DISC_KEY = 'newar_atlas_disc_rev_v1';
  const loadAtlasDiscRev = () => {
    try {
      const m = JSON.parse(localStorage.getItem(ATLAS_DISC_KEY) || '{}');
      return (m && typeof m === 'object' && !Array.isArray(m)) ? m : {};
    } catch (_) { return {}; }
  };
  const saveAtlasDiscRev = m => {
    CACHE.atlas = null;
    CACHE.atlasK = '';
    return safeSetStorage(ATLAS_DISC_KEY, JSON.stringify(m || {}));
  };

  const getAtlasBundle = () => {
    const aMod = ATLAS();
    if (!aMod) return null;
    const ds = buildCoreDatasets();
    const rev = loadAtlasDiscRev();
    const k = [
      ds.atlasOsint && ds.atlasOsint.actores ? ds.atlasOsint.actores.length : 0,
      ds.oficiales ? ds.oficiales.length : 0,
      ds.oficialesArchivo ? ds.oficialesArchivo.length : 0,
      ds.sesiones ? ds.sesiones.length : 0,
      ds.consultorasNews && ds.consultorasNews.items ? ds.consultorasNews.items.length : 0,
      ds.obrasSalta && ds.obrasSalta.obras ? ds.obrasSalta.obras.length : 0,
      ds.fuentesEstadoCiclo && ds.fuentesEstadoCiclo.fuentes ? ds.fuentesEstadoCiclo.fuentes.length : 0,
      ds.saltaExpansion && ds.saltaExpansion.empresas_parques ? ds.saltaExpansion.empresas_parques.length : 0,
      ds.macroMundo && ds.macroMundo.indicadores ? Object.keys(ds.macroMundo.indicadores).length : 0,
      ds.osintCiclo && ds.osintCiclo.ejecutado_at ? ds.osintCiclo.ejecutado_at : '',
      ds.osintHist && ds.osintHist.actualizado_at ? ds.osintHist.actualizado_at : '',
      Object.keys(rev).length
    ].join(':');
    if (CACHE.atlas && CACHE.atlasK === k) return CACHE.atlas;
    const actorsAtlas = aMod.buildGlobalActorsAtlas(ds);
    const financingAtlas = aMod.buildFinancingAtlas(ds);
    const oppRadar = aMod.buildOpportunitiesRadar(ds);
    const statsAtlas = aMod.buildGlobalStatisticsAtlas(ds);
    const unknownDiscovery = aMod.discoverUnknownActors(ds, actorsAtlas, rev);
    const sectoralIntel = aMod.buildSectoralIntelligence(ds, actorsAtlas, financingAtlas, oppRadar, statsAtlas);
    const emergingRadar = aMod.detectEmergingActorsRadar(ds, actorsAtlas, unknownDiscovery);
    const erAtlas = aMod.auditAtlasEntityResolution(actorsAtlas);
    const casesEval = aMod.runRequiredValidationCases({
      datasets: ds,
      actorsAtlas,
      unknownDiscovery,
      financingAtlas,
      oppRadar,
      statsAtlas,
      sectoralIntel
    });
    const coverageRadar = typeof aMod.buildCoverageAndGapsRadar === 'function'
      ? aMod.buildCoverageAndGapsRadar({ datasets: ds, actorsAtlas, financingAtlas, oppRadar, statsAtlas, sectoralIntel })
      : null;
    const finAudit = typeof aMod.auditFinancingTraceability === 'function'
      ? aMod.auditFinancingTraceability({ datasets: ds, financingAtlas })
      : null;
    const changeAlerts = typeof aMod.buildUnifiedChangeAlerts === 'function'
      ? aMod.buildUnifiedChangeAlerts({ datasets: ds, oppRadar })
      : null;
    const quality11 = typeof aMod.buildComprehensiveQualityAudit === 'function'
      ? aMod.buildComprehensiveQualityAudit({ datasets: ds, actorsAtlas, financingAtlas, oppRadar, resolutionAudit: erAtlas, finAudit, unknownDiscovery })
      : null;
    const nexusCases = typeof aMod.runNexusUtilityCases === 'function'
      ? aMod.runNexusUtilityCases({ datasets: ds, actorsAtlas, financingAtlas, oppRadar, statsAtlas, sectoralIntel })
      : null;
    CACHE.atlasK = k;
    CACHE.atlas = {
      datasets: ds,
      actorsAtlas,
      financingAtlas,
      oppRadar,
      statsAtlas,
      unknownDiscovery,
      sectoralIntel,
      emergingRadar,
      erAtlas,
      casesEval,
      coverageRadar,
      finAudit,
      changeAlerts,
      quality11,
      nexusCases
    };
    return CACHE.atlas;
  };

  const getStatIndex = () => {
    const sMod = ESTAT();
    if (!sMod || typeof sMod.buildStatisticalIndex !== 'function') return null;
    const ds = buildCoreDatasets();
    const k = [
      ds.estadisticasInteligencia && ds.estadisticasInteligencia.indicadores ? ds.estadisticasInteligencia.indicadores.length : 0,
      ds.estadisticasInteligencia && ds.estadisticasInteligencia.generado_at ? ds.estadisticasInteligencia.generado_at : '',
      ds.estadisticasHist && ds.estadisticasHist.actualizado_at ? ds.estadisticasHist.actualizado_at : '',
      ds.indecSalta && ds.indecSalta.indicadores ? ds.indecSalta.indicadores.length : 0,
      ds.seriesNacionales && ds.seriesNacionales.series ? Object.keys(ds.seriesNacionales.series).length : 0,
      ds.bcraOficial && ds.bcraOficial.variables ? ds.bcraOficial.variables.length : 0,
      ds.censoSalta && ds.censoSalta.deptos ? Object.keys(ds.censoSalta.deptos).length : 0,
      ds.provinciasAr && ds.provinciasAr.provincias ? Object.keys(ds.provinciasAr.provincias).length : 0,
      ds.saltaExpansion && ds.saltaExpansion.empresas_parques ? ds.saltaExpansion.empresas_parques.length : 0,
      ds.obrasSalta && ds.obrasSalta.obras ? ds.obrasSalta.obras.length : 0,
      ds.macroMundo && ds.macroMundo.indicadores ? Object.keys(ds.macroMundo.indicadores).length : 0
    ].join(':');
    if (CACHE.stat && CACHE.statK === k) return CACHE.stat;
    CACHE.statK = k;
    CACHE.stat = sMod.buildStatisticalIndex(ds);
    return CACHE.stat;
  };

  const addDosBtn = (kind, payloadObj, label) => {
    const raw = encodeURIComponent(JSON.stringify(payloadObj || {}));
    return `<button type="button" class="e10-btn" data-nw-add-dos="${hEsc(kind)}" data-dos-payload="${raw}">${hEsc(label || '📁 A dossier')}</button>`;
  };

  const followBtn = (tipo, id, titulo, href) => {
    const on = isFollowed(tipo, id);
    return `<button type="button" class="e10-btn${on ? ' on' : ''}" data-e10-follow="1" data-tipo="${hEsc(tipo)}" data-id="${hEsc(id)}" data-titulo="${hEsc(titulo)}" data-href="${hEsc(href)}" aria-pressed="${on}">${on ? '★ Siguiendo' : '☆ Seguir'}</button>`;
  };

  const countEntitySignals = (tipo, id) => {
    if (tipo === 'persona' && typeof PM !== 'undefined') {
      const m = PM[id] ? PM[id].length : 0;
      const o = ((S.of && S.of.items) || []).concat((S.ofa && S.ofa.items) || []).filter(i => (i.personas || []).includes(id)).length;
      return m + o;
    }
    if (tipo === 'licitacion') {
      return getProc().byId[id] ? 1 : 0;
    }
    if (tipo === 'organizacion') {
      const org = getOrgs().byId[id];
      return org ? (org.noticias_periodisticas.length + org.contrataciones_publicas.length) : 0;
    }
    if (tipo === 'municipio') {
      const munis = window.NewarTrazabilidad ? window.NewarTrazabilidad.getMunis().list : [];
      const mu = munis.find(m => m.municipio_norm === id);
      if (!mu) return 0;
      const nm = CORE.foldTxt(mu.municipio);
      return getProc().items.filter(t => CORE.foldTxt(t.titulo + ' ' + t.organismo).includes(nm)).length;
    }
    return 0;
  };

  document.addEventListener('click', e => {
    const fb = e.target.closest && e.target.closest('[data-e10-follow]');
    if (fb) {
      const tipo = fb.dataset.tipo || 'item';
      const id = fb.dataset.id || '';
      const titulo = fb.dataset.titulo || id;
      const href = fb.dataset.href || '#/inicio';
      const list = getFollows();
      const idx = list.findIndex(x => x.tipo === tipo && x.id === id);
      let on = false;
      if (idx >= 0) {
        list.splice(idx, 1);
      } else {
        list.unshift({
          tipo,
          id,
          titulo,
          href,
          seguido_at: new Date().toISOString(),
          visto_count: countEntitySignals(tipo, id)
        });
        on = true;
      }
      setFollows(list);
      fb.textContent = on ? '★ Siguiendo' : '☆ Seguir';
      fb.classList.toggle('on', on);
      fb.setAttribute('aria-pressed', String(on));
      return;
    }
    const delF = e.target.closest && e.target.closest('[data-e10-unfollow]');
    if (delF) {
      const idx = parseInt(delF.dataset.e10Unfollow, 10);
      const list = getFollows();
      if (!isNaN(idx) && idx >= 0 && idx < list.length) {
        list.splice(idx, 1);
        setFollows(list);
        if (typeof route === 'function') route();
      }
    }
  });

  /* ---------- Comparador selector helper ---------- */
  const CMP_CART_KEY = 'newar_cmp_sel_v1';
  const getCmpCart = () => {
    try {
      const v = JSON.parse(localStorage.getItem(CMP_CART_KEY) || '{}');
      return v && typeof v === 'object' ? v : {};
    } catch (_) {
      return {};
    }
  };
  const addCmpCart = (kind, id) => {
    const c = getCmpCart();
    const arr = Array.isArray(c[kind]) ? c[kind] : [];
    if (!arr.includes(id)) arr.push(id);
    c[kind] = arr.slice(-4);
    try { localStorage.setItem(CMP_CART_KEY, JSON.stringify(c)); } catch (_) {}
    return c[kind];
  };

  /* ---------- 1) LICITACIONES Y CONTRATACIONES (#/licitaciones y #/licitaciones/<id>) ---------- */
  const LIC_ST = { q: '', org: '', jur: '', tipo: '', desde: '', hasta: '', arch: true, selected: [] };
  const CKAN_ST = { q: '', org: '', tipo: '', est: '', uni: false };
  const fmtArs = v => (typeof v === 'number' && !isNaN(v)) ? ('AR$ ' + Number(v).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })) : 'Sin monto informado';

  const renderTenderDossier = id => {
    const proc = getProc();
    const t = proc.byId[id];
    if (!t) {
      return `<p><a href="#/licitaciones">← Volver a licitaciones</a></p><h2 class="sec">Licitación no encontrada</h2><div class="traz-empty">No existe un procedimiento registrado con identificador <code>${hEsc(id)}</code> en los datos cargados.</div>`;
    }
    const sameOrg = proc.items.filter(x => x.organismo === t.organismo && x.id !== t.id).slice(0, 6);
    const persLinks = (t.personas_refs || []).map(pid => (typeof byId !== 'undefined' && byId[pid])
      ? `<a class="pill pol" href="#/persona/${encodeURIComponent(pid)}">${hEsc(byId[pid].nombre)}</a>`
      : `<span class="pill">${hEsc(pid)}</span>`).join(' ');

    return `<p><a href="#/licitaciones">← Volver al buscador de licitaciones</a></p>
      <div class="traz-ficha">
        <div class="traz-ficha-head">
          <div>
            <div class="meta"><span class="tag ind">${hEsc(t.tipo_procedimiento)}</span> <span class="tag">${hEsc(t.jurisdiccion)}</span>${t.es_archivo ? ' <span class="tag traz-hist">Archivo histórico</span>' : ''}${t.llamado ? ' <span class="tag warnc">' + hEsc(t.llamado) + '</span>' : ''}</div>
            <h2 class="sec" style="margin:.35rem 0">${hEsc(t.titulo)}</h2>
          </div>
          <div class="e10-chip-row">
            ${followBtn('licitacion', t.id, t.titulo, '#/licitaciones/' + encodeURIComponent(t.id))}
            ${addDosBtn('contratacion', { id: t.id, titulo: t.titulo, organismo: t.organismo, monto: t.presupuesto_o_monto_mencionado, fecha: t.fecha_publicacion, url: t.url_original, href: '#/licitaciones/' + encodeURIComponent(t.id) }, '📁 A dossier')}
            <a class="e10-btn" href="#/informes/economico:${encodeURIComponent(t.organismo || '')}">📄 Informe organismo</a>
            <a class="e10-btn" href="#/grafo/licitacion:${encodeURIComponent(t.id)}">🕸️ Ver en grafo</a>
            <a class="e10-btn" href="#/documento/${encodeURIComponent(t.doc_id)}">Abrir en visor NEWAR</a>
            ${t.url_original ? `<a class="e10-btn" href="${hUrl(t.url_original)}" target="_blank" rel="noopener noreferrer">Fuente original ↗</a>` : ''}
          </div>
        </div>

        <dl class="traz-kv">
          <div><dt>N° de procedimiento</dt><dd>${hEsc(t.numero_procedimiento || 'No publicado en título/resumen')}</dd></div>
          <div><dt>Expediente</dt><dd>${hEsc(t.expediente || 'No publicado en la fuente')}</dd></div>
          <div><dt>Organismo contratante</dt><dd>${hEsc(t.organismo)}${t.unidad_operativa ? '<br><small>' + hEsc(t.unidad_operativa) + '</small>' : ''}</dd></div>
          <div><dt>Jurisdicción</dt><dd>${hEsc(t.jurisdiccion)}</dd></div>
          <div><dt>Estado del procedimiento</dt><dd>${hEsc(t.estado_procedimiento)}</dd></div>
          <div><dt>Presupuesto / monto informado</dt><dd>${hEsc(t.presupuesto_o_monto_mencionado || 'No disponible en la fuente')}</dd></div>
          <div><dt>Adjudicatario / proveedor</dt><dd>${hEsc(t.adjudicatario || 'No publicado en la fuente')}</dd></div>
          <div><dt>Oferentes</dt><dd>${hEsc(t.oferentes || 'No publicados en la fuente')}</dd></div>
          <div><dt>Fecha de publicación</dt><dd>${t.fecha_publicacion ? hEsc(fmtFecha(t.fecha_publicacion)) : 'No declarada en el registro'}</dd></div>
          <div><dt>Fecha de observación en NEWAR</dt><dd>${t.fecha_observacion ? hEsc(fmtFecha(t.fecha_observacion)) : 'Sin fecha'}</dd></div>
          <div><dt>Fuente catalogada</dt><dd>${t.fuente_id ? `<a href="#/fuentes/${encodeURIComponent(t.fuente_id)}"><code>${hEsc(t.fuente_id)}</code></a> (conf. ${hEsc(t.confiabilidad_documental || '—')})` : 'Sin catálogo asignado'}</dd></div>
        </dl>

        <h3 class="sh">Objeto y detalle observable</h3>
        <p>${hEsc(t.objeto || t.titulo)}</p>
        ${persLinks ? `<p><b>Personas mencionadas (coincidencia de texto):</b> ${persLinks}</p>` : ''}

        <p class="warn"><b>Datos no disponibles en esta fuente pública:</b> ${hEsc(t.campos_faltantes.join(' · '))}. NEWAR no estima presupuestos ni adjudicatarios faltantes; tampoco califica irregularidades sin evidencia documental.</p>
      </div>

      ${sameOrg.length ? `<h3 class="sh">Otras contrataciones del mismo organismo (${sameOrg.length})</h3>
        <p class="note"><a href="#/comparar/licitacion:${encodeURIComponent([t.id, sameOrg[0].id].join(','))}">Comparar con la contratación más reciente de este organismo →</a></p>
        ${sameOrg.map(x => `<a class="row2" href="#/licitaciones/${encodeURIComponent(x.id)}"><div><div class="nm">${hEsc(x.titulo)}</div><div class="meta">${hEsc(x.tipo_procedimiento)}${x.expediente ? ' · Exp. ' + hEsc(x.expediente) : ''}${x.fecha_publicacion ? ' · pub. ' + hEsc(fmtFecha(x.fecha_publicacion)) : ''}</div></div><span class="tag">Ver ficha</span></a>`).join('')}` : ''}`;
  };

  V.licitaciones = id => {
    if (id) return renderTenderDossier(id);
    const proc = getProc();
    const all = proc.items;
    const orgs = Object.keys(proc.stats.byOrganismo).sort((a, b) => a.localeCompare(b, 'es'));
    const jurs = Object.keys(proc.stats.byJurisdiccion).sort((a, b) => a.localeCompare(b, 'es'));
    const tipos = Object.keys(proc.stats.byTipo).sort((a, b) => a.localeCompare(b, 'es'));
    const ckOb = CORE.buildCkanAndObrasSummary(S.sck, S.obr, proc);
    const ck = ckOb.ckan;
    const ob = ckOb.obras;
    const hRes = ck ? CORE.computeProcurementHeuristics(S.sck, proc) : null;
    const ckMuestra = (ck && Array.isArray(ck.procedimientos_muestra)) ? ck.procedimientos_muestra : [];
    const ckOrgs = Array.from(new Set(ckMuestra.map(p => p.org).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
    const ckTipos = Array.from(new Set(ckMuestra.map(p => p.tipo).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
    const ckEsts = Array.from(new Set(ckMuestra.map(p => p.est).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
    let ckFiltered = ckMuestra.slice();

    const paintCkan = () => {
      const box = Q('#ckan-list');
      const cnt = Q('#ckan-cnt');
      if (!box) return;
      ckFiltered = ckMuestra.filter(p => {
        if (CKAN_ST.org && p.org !== CKAN_ST.org) return false;
        if (CKAN_ST.tipo && p.tipo !== CKAN_ST.tipo) return false;
        if (CKAN_ST.est && p.est !== CKAN_ST.est) return false;
        if (CKAN_ST.uni && p.of !== 1) return false;
        if (CKAN_ST.q) {
          const hay = [p.nro, p.exp, p.org, p.ue, p.tipo, p.est, p.obj].filter(Boolean).join(' ');
          if (!CORE.matchTextScore(CKAN_ST.q, hay).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${ckFiltered.length} procedimiento(s) de muestra CKAN (${ckMuestra.length} recientes cargados sobre ${ck ? (ck.resumen.total_procedimientos || 0).toLocaleString('es-AR') : 0} normalizados).`;
      if (!ckFiltered.length) {
        box.innerHTML = '<div class="traz-empty">Sin procedimientos de la muestra CKAN con esos filtros.</div>';
        return;
      }
      box.innerHTML = ckFiltered.slice(0, 60).map(p => `<article class="e10-card">
        <div class="meta"><span class="tag ind">${hEsc(p.tipo || 'Sin tipo')}</span> <span class="tag">${hEsc(p.est || 'Sin estado')}</span>${p.of === 1 ? ' <span class="tag warnc">1 oferente informado</span>' : (p.of === 0 ? ' <span class="tag">0 ofertas</span>' : '')}${p.exp ? ` · <code>Exp. ${hEsc(p.exp)}</code>` : ''}</div>
        <h4>${hEsc((p.nro || p.id || '') + ' — ' + (p.obj || 'Sin objeto declarado'))}</h4>
        <div class="meta"><b>${hEsc(p.org || 'Sin organismo')}</b>${p.ue && p.ue !== p.org ? ` · UE: ${hEsc(p.ue)}` : ''}</div>
        <div class="meta">Pub.: ${hEsc(p.fpub ? fmtFecha(p.fpub) : 's/d')} · Apertura: ${hEsc(p.fape ? fmtFecha(p.fape) : 's/d')} · Ofertas: ${typeof p.of === 'number' ? p.of : 'sin dato'} · Monto preadj.: <b>${hEsc(fmtArs(p.monto))}</b> · <i>CUIT proveedor: no disponible en origen CKAN</i></div>
      </article>`).join('') + (ckFiltered.length > 60 ? `<p class="note">Mostrando 60 de ${ckFiltered.length} resultados filtrados de la muestra CKAN.</p>` : '');
    };

    const paint = () => {
      const box = Q('#lic-list');
      const cnt = Q('#lic-cnt');
      const cmpLink = Q('#lic-cmp-go');
      if (!box) return;
      const filtered = all.filter(t => {
        if (!LIC_ST.arch && t.es_archivo) return false;
        if (LIC_ST.org && t.organismo !== LIC_ST.org) return false;
        if (LIC_ST.jur && t.jurisdiccion !== LIC_ST.jur) return false;
        if (LIC_ST.tipo && t.tipo_procedimiento !== LIC_ST.tipo) return false;
        if (!CORE.inDateRange(t.fecha_publicacion || t.fecha_observacion, LIC_ST.desde, LIC_ST.hasta)) return false;
        if (LIC_ST.q) {
          const hay = [t.numero_procedimiento, t.expediente, t.organismo, t.unidad_operativa, t.titulo, t.objeto, t.adjudicatario].filter(Boolean).join(' ');
          if (!CORE.matchTextScore(LIC_ST.q, hay).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${filtered.length} procedimiento(s) coincidente(s) de ${all.length} relevados en Boletín Oficial.`;
      if (cmpLink) {
        if (LIC_ST.selected.length >= 2) {
          cmpLink.href = '#/comparar/licitacion:' + encodeURIComponent(LIC_ST.selected.join(','));
          cmpLink.textContent = `Comparar ${LIC_ST.selected.length} seleccionadas →`;
          cmpLink.hidden = false;
        } else {
          cmpLink.hidden = true;
        }
      }

      if (!filtered.length) {
        box.innerHTML = '<div class="traz-empty">Ninguna licitación o contratación del Boletín coincide con esos filtros. Probá ampliar el rango de fechas o incluir el archivo histórico.</div>';
        return;
      }

      box.innerHTML = filtered.slice(0, 80).map(t => {
        const chk = LIC_ST.selected.includes(t.id);
        return `<article class="e10-card">
          <div class="traz-head">
            <div>
              <div class="meta"><span class="tag ind">${hEsc(t.tipo_procedimiento)}</span> <span class="tag">${hEsc(t.jurisdiccion)}</span>${t.es_archivo ? ' <span class="tag traz-hist">Archivo</span>' : ''}${t.expediente ? ' · <code>Exp. ' + hEsc(t.expediente) + '</code>' : ''}</div>
              <h4><a href="#/licitaciones/${encodeURIComponent(t.id)}">${hEsc(t.titulo)}</a></h4>
            </div>
            <label class="meta" style="display:flex;align-items:center;gap:.3rem;white-space:nowrap"><input type="checkbox" data-lic-sel="${hEsc(t.id)}"${chk ? ' checked' : ''}> Comparar</label>
          </div>
          <div class="meta"><b>${hEsc(t.organismo)}</b> · ${t.fecha_publicacion ? 'Publicado: ' + hEsc(fmtFecha(t.fecha_publicacion)) : 'Sin fecha de publicación'}${t.fecha_observacion ? ' · Observado: ' + hEsc(fmtFecha(t.fecha_observacion)) : ''}${t.presupuesto_o_monto_mencionado ? ' · Monto en texto: <b>' + hEsc(t.presupuesto_o_monto_mencionado) + '</b>' : ''}</div>
          <div class="e10-chip-row" style="margin-top:.45rem">
            <a class="e10-btn" href="#/licitaciones/${encodeURIComponent(t.id)}">Ver ficha completa</a>
            <a class="e10-btn" href="#/documento/${encodeURIComponent(t.doc_id)}">Abrir en visor</a>
            ${t.url_original ? `<a class="e10-btn" href="${hUrl(t.url_original)}" target="_blank" rel="noopener noreferrer">Original ↗</a>` : ''}
          </div>
        </article>`;
      }).join('') + (filtered.length > 80 ? `<p class="note">Mostrando los primeros 80 de ${filtered.length} resultados. Usá el buscador o los filtros para acotar.</p>` : '');
    };

    setTimeout(() => {
      const bind = (id, key, prop) => {
        const el = Q(id);
        if (!el) return;
        el.addEventListener(prop === 'checked' ? 'change' : 'input', () => {
          LIC_ST[key] = el[prop];
          paint();
        });
      };
      bind('#lic-q', 'q', 'value');
      bind('#lic-org', 'org', 'value');
      bind('#lic-jur', 'jur', 'value');
      bind('#lic-tipo', 'tipo', 'value');
      bind('#lic-desde', 'desde', 'value');
      bind('#lic-hasta', 'hasta', 'value');
      bind('#lic-arch', 'arch', 'checked');
      const box = Q('#lic-list');
      if (box) {
        box.addEventListener('change', e => {
          const cb = e.target.closest && e.target.closest('[data-lic-sel]');
          if (!cb) return;
          const sid = cb.dataset.licSel;
          if (cb.checked) {
            if (!LIC_ST.selected.includes(sid)) LIC_ST.selected = LIC_ST.selected.concat([sid]).slice(-4);
          } else {
            LIC_ST.selected = LIC_ST.selected.filter(x => x !== sid);
          }
          paint();
        });
      }

      const bindCk = (id, key, prop) => {
        const el = Q(id);
        if (!el) return;
        el.addEventListener(prop === 'checked' ? 'change' : 'input', () => {
          CKAN_ST[key] = el[prop];
          paintCkan();
        });
      };
      bindCk('#ckan-q', 'q', 'value');
      bindCk('#ckan-org', 'org', 'value');
      bindCk('#ckan-tipo', 'tipo', 'value');
      bindCk('#ckan-est', 'est', 'value');
      bindCk('#ckan-uni', 'uni', 'checked');
      const csvBtn = Q('#ckan-csv');
      if (csvBtn && typeof bajarCSV === 'function') {
        csvBtn.addEventListener('click', () => {
          const rows = [['ID', 'Numero', 'Expediente', 'Organismo', 'Unidad Ejecutora', 'Tipo', 'Estado', 'Publicado', 'Apertura', 'Ofertas', 'Monto Preadjudicado ARS', 'Objeto', 'CUIT Proveedor']].concat(
            ckFiltered.map(p => [p.id || '', p.nro || '', p.exp || '', p.org || '', p.ue || '', p.tipo || '', p.est || '', p.fpub || '', p.fape || '', p.of == null ? 'sin dato' : p.of, p.monto == null ? 'sin dato' : p.monto, p.obj || '', 'No disponible en origen CKAN'])
          );
          bajarCSV('salta-ckan-contrataciones.csv', rows);
        });
      }
      paint();
      paintCkan();
    }, 0);

    const topOrgs = Object.entries(proc.stats.byOrganismo).sort((a, b) => b[1] - a[1]).slice(0, 6);

    const ckanHtml = ck ? (() => {
      const r = ck.resumen || {};
      const cov = ck.cobertura_vs_boletin || {};
      const cruces = (ob && ob.cruces_municipio_contratacion) || [];
      return `<section class="traz-sec" id="lic-ckan" aria-label="Portal de Datos Públicos CKAN de Salta">
        <h3 class="sh">Contrataciones Públicas Salta — Portal Abierto CKAN (<code>${hEsc(ck.fuente_id)}</code>)</h3>
        <p class="warn" role="note"><b>Separación de fuentes (no sumar linealmente):</b> ${hEsc(cov.explicacion || 'Los CSV CKAN y el Boletín Oficial tienen coberturas distintas y no deben sumarse como conjuntos idénticos.')}</p>
        <div class="boxes">
          <div class="box"><b>${Number(r.total_procedimientos || 0).toLocaleString('es-AR')}</b><span>Procedimientos normalizados (${hEsc(cov.ckan_rango_fechas || '2023–2026')})</span></div>
          <div class="box"><b>${Number(r.con_monto_preadjudicado || 0).toLocaleString('es-AR')}</b><span>Con monto preadj. (${Number(r.sin_monto_preadjudicado || 0).toLocaleString('es-AR')} sin monto)</span></div>
          <div class="box"><b>${Number(r.unico_oferente_count || 0).toLocaleString('es-AR')}</b><span>Con 1 oferente (${Number(r.sin_ofertas_informadas || 0).toLocaleString('es-AR')} sin dato)</span></div>
          <div class="box"><b>${Number(cov.ckan_serie_historica_publicaciones || 0).toLocaleString('es-AR')}</b><span>Publicaciones históricas (${hEsc(cov.ckan_serie_historica_anios || '2014–2026')})</span></div>
        </div>
        <p class="note"><b>Nota sobre estados y campos ausentes:</b> ${hEsc(ck.nota_estado_disponible)} ${(ck.faltantes || []).map(hEsc).join(' · ')} · Licencia: ${hEsc(ck.licencia)}. ${CORE.safeUrl(ck.urls && ck.urls.procedimientos) ? `<a href="${hUrl(ck.urls.procedimientos)}" target="_blank" rel="noopener noreferrer">Dataset CKAN oficial ↗</a>` : ''}</p>
        <details style="margin:.6rem 0">
          <summary><b>Desglose anual (2014–2026), organismos contratantes y cruces con Obras Públicas (${cruces.length} municipios)</b></summary>
          <div class="e10-grid">
            <div class="e10-card">
              <h4>Por año (procedimientos normalizados)</h4>
              ${(ck.por_anio || []).map(a => `<div class="row2"><span><b>${hEsc(a.anio)}</b> · ${Number(a.procedimientos || 0).toLocaleString('es-AR')} proc.</span><span class="meta">${Number(a.con_monto || 0).toLocaleString('es-AR')} c/monto · ${hEsc(fmtArs(a.monto_preadjudicado))}</span></div>`).join('')}
            </div>
            <div class="e10-card">
              <h4>Principales organismos en CKAN</h4>
              ${(ck.top_organismos || []).slice(0, 8).map(o => `<div class="row2"><span><b>${hEsc(o.nombre)}</b></span><span class="meta">${Number(o.total || 0).toLocaleString('es-AR')} proc. · ${Number(o.unico_oferente || 0).toLocaleString('es-AR')} (1 of.)</span></div>`).join('')}
            </div>
          </div>
          ${(ck.serie_historica_anual || []).length ? `<p class="meta"><b>Serie histórica de publicaciones mensuales (2014–2026):</b> ${ck.serie_historica_anual.map(s => `${hEsc(s.anio)}: ${Number(s.publicaciones || 0).toLocaleString('es-AR')}`).join(' · ')}</p>` : ''}
          ${cruces.length ? `<h4 class="sh">Cruces documentados entre Obras Públicas (2.947) y Contrataciones CKAN</h4>
            <div class="e10-grid">${cruces.map(c => `<div class="e10-card"><div class="meta"><a href="#/mapa/depto:${encodeURIComponent(c.departamento_key || '')}"><b>${hEsc(c.municipio)}</b> → ver mapa</a></div><p class="meta">${Number(c.obras_en_municipio || 0).toLocaleString('es-AR')} obras públicas en padrón · proc. muestra: <code>${hEsc((c.procedimientos_ckan_relacionados || []).join(', '))}</code></p><p class="note">${hEsc(c.criterio || '')}</p></div>`).join('')}</div>` : ''}
        </details>
        <h4 class="sh">Explorador de muestra reciente CKAN (${ckMuestra.length} procedimientos)</h4>
        <div class="ctl">
          <input type="search" id="ckan-q" value="${hEsc(CKAN_ST.q)}" placeholder="Buscar N°, expediente, organismo u objeto en CKAN…" aria-label="Buscar en muestra CKAN" autocomplete="off">
          <select id="ckan-org" aria-label="Organismo CKAN"><option value="">Todos los organismos</option>${ckOrgs.map(o => `<option value="${hEsc(o)}"${CKAN_ST.org === o ? ' selected' : ''}>${hEsc(o)}</option>`).join('')}</select>
          <select id="ckan-tipo" aria-label="Tipo CKAN"><option value="">Todos los tipos</option>${ckTipos.map(tp => `<option value="${hEsc(tp)}"${CKAN_ST.tipo === tp ? ' selected' : ''}>${hEsc(tp)}</option>`).join('')}</select>
          <select id="ckan-est" aria-label="Estado CKAN"><option value="">Todos los estados</option>${ckEsts.map(es => `<option value="${hEsc(es)}"${CKAN_ST.est === es ? ' selected' : ''}>${hEsc(es)}</option>`).join('')}</select>
        </div>
        <div class="ctl">
          <label class="chk"><input type="checkbox" id="ckan-uni"${CKAN_ST.uni ? ' checked' : ''}> Solo 1 oferente informado</label>
          <button type="button" class="e10-btn" id="ckan-csv">⭳ Exportar muestra filtrada (CSV)</button>
        </div>
        <p class="note" id="ckan-cnt" role="status"></p>
        <div id="ckan-list"></div>
      </section>`;
    })() : '';

    const heurHtml = hRes ? `<section class="traz-sec" id="lic-senales" aria-label="Señales observables en contrataciones">
      <h3 class="sh">Señales observables e indicadores descriptivos de contratación</h3>
      <p class="warn" role="note"><b>Lectura no acusatoria:</b> ${hEsc(hRes.advertencia_global)} (${hEsc(hRes.resumen_general.separacion_metodologica)})</p>
      <div class="e10-grid">
        ${(hRes.senales || []).map((sn, idx) => {
          const mp = sn.metrica_principal || {};
          const kv = Object.entries(mp).map(([k, v]) => `<div><dt>${hEsc(k.replace(/_/g, ' '))}</dt><dd><b>${v == null ? 'Sin dato calculable' : (typeof v === 'number' ? Number(v).toLocaleString('es-AR') : hEsc(String(v)))}</b></dd></div>`).join('');
          const exList = (sn.detalle && sn.detalle.ejemplos_mayor_monto) ? sn.detalle.ejemplos_mayor_monto.slice(0, 6) : [];
          return `<details class="e10-card"${idx === 0 ? ' open' : ''}>
            <summary><b>${hEsc(sn.titulo)}</b></summary>
            <dl class="traz-kv" style="margin-top:.55rem">${kv}</dl>
            <p class="meta"><b>Fórmula:</b> ${hEsc(sn.formula)}</p>
            <p class="meta"><b>Fuente:</b> ${hEsc(sn.fuente)}</p>
            <p class="meta"><b>Campos faltantes / límites:</b> ${hEsc(sn.limitaciones)}</p>
            <div class="meta"><b>Explicaciones administrativas benignas posibles:</b><ul>${(sn.explicaciones_administrativas_benignas || []).map(x => `<li>${hEsc(x)}</li>`).join('')}</ul></div>
            ${exList.length ? `<div class="meta"><b>Ejemplos CKAN de mayor monto preadjudicado con 1 oferta informada (sin CUIT en origen):</b>${exList.map(x => `<div class="row2"><span><code>${hEsc(x.nro)}</code> · ${hEsc(x.obj)} (${hEsc(x.org)})</span><span class="meta">${hEsc(fmtArs(x.monto))} · ${hEsc(x.est)}</span></div>`).join('')}</div>` : ''}
            <p class="note">${hEsc(sn.advertencia_no_acusatoria)}</p>
          </details>`;
        }).join('')}
      </div>
    </section>` : '';

    return `<h2 class="sec">Licitaciones, compras públicas y contrataciones</h2>
      <p class="lede">Integra procedimientos relevados en publicaciones oficiales (<code>oficiales.json</code> y <code>oficiales_archivo.json</code>) junto con los conjuntos abiertos del Portal de Datos Públicos de Salta (CKAN) y los cruces territoriales de Obras Públicas, manteniendo sus universos separados.</p>
      <div class="boxes">
        <div class="box"><b>${proc.stats.total}</b><span>Boletín Oficial (${proc.stats.actuales} recientes + ${proc.stats.archivo_historico} archivo)</span></div>
        <div class="box"><b>${proc.stats.solo_numero}</b><span>Solo con N° de proc.</span></div>
        <div class="box"><b>${proc.stats.con_ambos}</b><span>Con N° y expediente</span></div>
        <div class="box"><b>${proc.stats.sin_numero_ni_expediente}</b><span>Sin N° ni expediente</span></div>
      </div>
      <p class="note"><b>Reconciliación exacta Boletín Oficial:</b> ${proc.stats.total} procedimientos únicos = ${proc.stats.solo_numero} solo N° + ${proc.stats.con_ambos} con ambos + ${proc.stats.solo_expediente} solo expediente + ${proc.stats.sin_numero_ni_expediente} sin N° ni expediente (total con N°: ${proc.stats.con_numero}; total con expediente: ${proc.stats.con_expediente}; sin expediente: ${proc.stats.sin_expediente}).</p>

      <h3 class="sh">Distribución por organismo emisor (Boletín Oficial)</h3>
      <div class="e10-grid">
        ${topOrgs.map(([orgName, n]) => `<div class="e10-card"><b>${n}</b> procedimiento(s)<div class="meta">${hEsc(orgName)}</div></div>`).join('')}
      </div>

      <details style="margin:.7rem 0">
        <summary><b>Portales de compras catalogados y alcance real de acceso (${proc.portalesCatalogados.length})</b></summary>
        <div class="e10-grid">
          ${proc.portalesCatalogados.map(f => `<div class="e10-card">
            <div class="meta"><code>${hEsc(f.fuente_id)}</code> · <span class="tag">${hEsc(f.ambito)}</span></div>
            <h4><a href="#/fuentes/${encodeURIComponent(f.fuente_id)}">${hEsc(f.nombre_oficial)}</a></h4>
            <p class="meta">${hEsc(f.observaciones_limitaciones || 'Consulta manual / HTML.')}</p>
            ${CORE.safeUrl(f.url_original) ? `<a href="${hUrl(f.url_original)}" target="_blank" rel="noopener noreferrer">Abrir portal ↗</a>` : ''}
          </div>`).join('')}
        </div>
        <p class="note">Aviso metodológico: COMPR.AR, CONTRAT.AR y SaltaCompra carecen de API pública abierta documentada o presentan restricciones de acceso automatizado (<code>verificado_restringido</code>); NEWAR los referencia en el catálogo sin simular recolección automática inexistente.</p>
      </details>

      <h3 class="sh">Buscador en Boletín Oficial</h3>
      <div class="ctl">
        <input type="search" id="lic-q" value="${hEsc(LIC_ST.q)}" placeholder="Número, expediente, organismo, objeto… (ej. 276/26 o muebles)" aria-label="Buscar licitaciones" autocomplete="off">
        <select id="lic-org" aria-label="Organismo"><option value="">Todos los organismos</option>${orgs.map(o => `<option value="${hEsc(o)}"${LIC_ST.org === o ? ' selected' : ''}>${hEsc(o)}</option>`).join('')}</select>
        <select id="lic-jur" aria-label="Jurisdicción"><option value="">Todas las jurisdicciones</option>${jurs.map(j => `<option value="${hEsc(j)}"${LIC_ST.jur === j ? ' selected' : ''}>${hEsc(j)}</option>`).join('')}</select>
        <select id="lic-tipo" aria-label="Tipo de procedimiento"><option value="">Todos los tipos</option>${tipos.map(tp => `<option value="${hEsc(tp)}"${LIC_ST.tipo === tp ? ' selected' : ''}>${hEsc(tp)}</option>`).join('')}</select>
      </div>
      <div class="ctl">
        <label class="meta">Desde <input type="date" id="lic-desde" value="${hEsc(LIC_ST.desde)}"></label>
        <label class="meta">Hasta <input type="date" id="lic-hasta" value="${hEsc(LIC_ST.hasta)}"></label>
        <label class="chk"><input type="checkbox" id="lic-arch"${LIC_ST.arch ? ' checked' : ''}> Incluir archivo histórico</label>
        <a id="lic-cmp-go" class="e10-btn on" href="#/comparar" hidden>Comparar seleccionadas →</a>
      </div>
      <p class="note" id="lic-cnt" role="status"></p>
      <div id="lic-list"></div>
      ${ckanHtml}
      ${heurHtml}
      ${(() => {
        if (typeof CORE.buildEconomicIntelligence !== 'function') return '';
        const ec = CORE.buildEconomicIntelligence(buildCoreDatasets());
        const topCross = (ec.organismos_cruzados || []).slice(0, 12);
        const topAdj = (ec.adjudicatarios_detectados || []).slice(0, 12);
        const topMun = (ec.municipios_obras || []).slice(0, 10);
        return `<section class="traz-sec" id="lic-econ-cruce" aria-label="Cruce económico de organismos, adjudicatarios y municipios">
          <h3 class="sh">Cruce económico e institucional: Organismos, Adjudicatarios y Obras (${ec.organismos_cruzados.length} organismos)</h3>
          <p class="note">${(ec.limites_datos || []).map(hEsc).join(' · ')}</p>
          <div class="e10-grid">
            <div class="e10-card">
              <h4>Organismos contratantes (CKAN + Boletín)</h4>
              ${topCross.map(o => `<div class="row2"><span><a href="#/grafo/organismo:${encodeURIComponent(o.nombre)}"><b>${hEsc(o.nombre)}</b></a></span><span class="meta">${o.ckan_procedimientos ? o.ckan_procedimientos.toLocaleString('es-AR') + ' CKAN' : '0 CKAN'} · ${o.boletin_avisos} Boletín</span></div>`).join('') || '<p class="empty">Sin organismos cruzados.</p>'}
            </div>
            <div class="e10-card">
              <h4>Adjudicatarios detectados en Boletín (${ec.adjudicatarios_detectados.length})</h4>
              ${topAdj.length ? topAdj.map(a => `<div class="row2"><span><a href="${hEsc(a.href)}"><b>${hEsc(a.adjudicatario)}</b></a><br><small class="meta">${hEsc(a.organismo)}</small></span><span class="meta">${hEsc(a.monto_texto || fmtFecha(a.fecha) || 'Ver ficha')}</span></div>`).join('') : '<p class="empty">Los textos publicados no declaran adjudicatario explícito.</p>'}
            </div>
            <div class="e10-card">
              <h4>Top municipios por inversión de Obras Públicas</h4>
              ${topMun.length ? topMun.map(m => `<div class="row2"><span><a href="#/grafo/municipio:${encodeURIComponent(m.municipio || m.nombre || '')}"><b>${hEsc(m.municipio || m.nombre || 'Municipio')}</b></a></span><span class="meta">${Number(m.obras || m.total || 0).toLocaleString('es-AR')} obras · ${hEsc(fmtArs(m.monto_total))}</span></div>`).join('') : '<p class="empty">Sin resumen municipal de obras.</p>'}
            </div>
          </div>
        </section>`;
      })()}`;
  };
  V.licitacion = V.licitaciones;

  /* ---------- 2) ORGANIZACIONES, EMPRESAS Y CONSULTORAS (#/organizaciones y #/organizaciones/<id>) ---------- */
  const ORG_ST = { q: '', tipo: '', cat: '', rol: '', conLic: false, conNews: false, selected: [] };

  const ROL_LABELS = {
    encuestadora: 'Encuestadora',
    consultora_contratada: 'Consultora con contratación',
    proveedor: 'Proveedor observado',
    organismo_publico_contratante: 'Organismo público contratante',
    entidad_analisis: 'Entidad de análisis / organismo',
    mencion_periodistica: 'Mención periodística'
  };

  const badgeOrigen = t => {
    if (t === 'registral') return '<span class="e10-badge reg">Registral</span>';
    if (t === 'contractual') return '<span class="e10-badge ctr">Contractual</span>';
    if (t === 'institucional') return '<span class="e10-badge ins">Institucional</span>';
    return '<span class="e10-badge per">Periodística</span>';
  };

  const renderOrgDossier = id => {
    const orgIdx = getOrgs();
    const o = orgIdx.byId[id] || orgIdx.byId['org:' + id];
    if (!o) {
      return `<p><a href="#/organizaciones">← Volver a organizaciones</a></p><h2 class="sec">Organización no encontrada</h2><div class="traz-empty">No hay registro verificado para <code>${hEsc(id)}</code> en <code>consultoras.json</code> ni en organismos contratantes.</div>`;
    }
    const others = orgIdx.items.filter(x => x.id !== o.id && x.categoria_org === o.categoria_org).slice(0, 3);
    const encList = Array.isArray(o.encuestas_prensa) ? o.encuestas_prensa : [];
    const rolLabel = ROL_LABELS[o.epistemic_role] || o.tipo;
    return `<p><a href="#/organizaciones">← Volver al directorio de organizaciones</a> · <a href="#/consultoras">Panel histórico en Consultoras →</a></p>
      <div class="traz-ficha">
        <div class="traz-ficha-head">
          <div>
            <div class="meta"><span class="tag ind">${hEsc(o.tipo)}</span> <span class="tag">${hEsc(rolLabel)}</span> <span class="tag">${hEsc(o.pais || 'Sin país')}</span> ${o.tipos_respaldo.map(badgeOrigen).join('')}</div>
            <h2 class="sec" style="margin:.35rem 0">${hEsc(o.nombre)}</h2>
          </div>
          <div class="e10-chip-row">
            ${followBtn('organizacion', o.id, o.nombre, '#/organizaciones/' + encodeURIComponent(o.id))}
            ${addDosBtn('entidad', { id: o.id, tipo: 'organizacion', label: o.nombre, href: '#/organizaciones/' + encodeURIComponent(o.id), nota: ROL_LABELS[o.epistemic_role] || o.tipo }, '📁 A dossier')}
            <a class="e10-btn" href="#/informes/economico:${encodeURIComponent(o.nombre)}">📄 Informe económico</a>
            <a class="e10-btn" href="#/grafo/organismo:${encodeURIComponent(o.nombre)}">🕸️ Ver en grafo</a>
            ${others.length ? `<a class="e10-btn" href="#/comparar/organizacion:${encodeURIComponent([o.id, others[0].id].join(','))}">Comparar organización</a>` : ''}
            ${o.url_institucional ? `<a class="e10-btn" href="${hUrl(o.url_institucional)}" target="_blank" rel="noopener noreferrer">Sitio web ↗</a>` : ''}
          </div>
        </div>
        <dl class="traz-kv">
          <div><dt>Rol epistémico</dt><dd>${hEsc(rolLabel)}${Array.isArray(o.epistemic_roles) && o.epistemic_roles.length > 1 ? '<br><small>Señales: ' + hEsc(o.epistemic_roles.map(r => ROL_LABELS[r] || r).join(' · ')) + '</small>' : ''}</dd></div>
          <div><dt>Categoría</dt><dd>${o.categoria_org === 'organismo_publico_contratante' ? 'Organismo público contratante' : 'Consultora, encuestadora o entidad técnica'}</dd></div>
          <div><dt>Actividad declarada</dt><dd>${hEsc(o.actividad || 'Sin descripción registrada')}</dd></div>
          <div><dt>Región / jurisdicción</dt><dd>${hEsc(o.region || o.pais || 'Sin dato')}</dd></div>
          <div><dt>Aliases conocidos</dt><dd>${o.aliases && o.aliases.length ? hEsc(o.aliases.join(', ')) : 'Sin aliases declarados'}</dd></div>
          ${o.es_encuestadora ? `<div><dt>Registro CNE (<code>${hEsc(o.cne_fuente_id || 'NAC-ELEC-CNE')}</code>)</dt><dd>Acreditación en vivo: <b>no verificada en línea</b>. Consultar <a href="${hUrl(o.cne_registro_url)}" target="_blank" rel="noopener noreferrer">Registro CNE de empresas ↗</a> y <a href="${hUrl(o.cne_formularios_url)}" target="_blank" rel="noopener noreferrer">Registro de encuestas CNE ↗</a>.</dd></div>` : ''}
        </dl>
        <p class="warn" role="note"><b>Separación epistémica obligatoria:</b> ${hEsc(o.advertencia_epistemica || 'NEWAR separa información registral, contractual, institucional y periodística. Las menciones en prensa no prueban inscripción en CNE ni contratos no publicados.')}</p>
      </div>

      ${(o.es_encuestadora || encList.length) ? `<h3 class="sh">Mediciones y encuestas citadas en prensa (${encList.length})</h3>
        <p class="note">Registro capturado desde notas periodísticas (<code>data/encuestas.json</code>). No equivale a registro oficial en CNE ni informa comitentes o contratos privados no declarados.</p>
        ${encList.length ? encList.slice(0, 30).map(g => `<div class="row2"><div><div class="nm">${badgeOrigen('periodistica')} <b>${hEsc(g.sujeto || '—')}</b> · ${hEsc(g.medida || '—')}: <b>${hEsc(String(g.valor != null ? g.valor : 's/d'))}%</b></div><div class="meta">${hEsc(g.ambito || 'Nacional')} · confianza ${hEsc(g.confianza || 's/d')} · nota del ${hEsc(fmtFecha(g.fecha))}</div></div></div>`).join('') : '<p class="empty">Sin mediciones individuales extraídas en <code>data/encuestas.json</code> para esta encuestadora.</p>'}` : ''}

      <h3 class="sh">Contrataciones públicas documentadas (${o.contrataciones_publicas.length})</h3>
      ${o.contrataciones_publicas.length
        ? o.contrataciones_publicas.slice(0, 30).map(t => `<div class="row2"><div><div class="nm">${badgeOrigen('contractual')} <a href="#/licitaciones/${encodeURIComponent(t.id)}">${hEsc(t.titulo)}</a></div><div class="meta">${hEsc(t.tipo_procedimiento)}${t.expediente ? ' · Exp. ' + hEsc(t.expediente) : ''}${t.fecha_publicacion ? ' · pub. ' + hEsc(fmtFecha(t.fecha_publicacion)) : ''}</div></div></div>`).join('')
        : '<p class="empty">Sin contrataciones públicas asociadas en las publicaciones oficiales cargadas.</p>'}

      <h3 class="sh">Cifras / reportes institucionales publicados (${o.cifras_institucionales.length})</h3>
      ${o.cifras_institucionales.length
        ? o.cifras_institucionales.map(c => `<div class="row2"><div><div class="nm">${badgeOrigen('institucional')} ${hEsc(c.ind)}: <b>${hEsc(c.valor)}</b></div><div class="meta">${hEsc(c.detalle || '')} · ${hEsc(c.fecha || '')}${CORE.safeUrl(c.url) ? ` · <a href="${hUrl(c.url)}" target="_blank" rel="noopener noreferrer">fuente ↗</a>` : ''}</div></div></div>`).join('')
        : '<p class="empty">Sin cifras institucionales individuales cargadas en <code>data/consultoras.json</code>.</p>'}

      <h3 class="sh">Cobertura periodística observada (${o.noticias_periodisticas.length})</h3>
      ${o.noticias_periodisticas.length
        ? o.noticias_periodisticas.slice(0, 40).map(n => `<div class="art"><div><div class="meta">${badgeOrigen('periodistica')} ${hEsc(n.source || 'Prensa')} · ${hEsc(fmtFecha(n.published_iso || n.collected_at))}</div><p class="t"><a href="${hUrl(n.link)}" target="_blank" rel="noopener noreferrer">${hEsc(n.title)}</a></p></div></div>`).join('')
        : '<p class="empty">Sin artículos periodísticos capturados en <code>data/consultoras_news.json</code> para esta entidad.</p>'}`;
  };

  V.organizaciones = id => {
    if (id) return renderOrgDossier(id);
    const orgIdx = getOrgs();
    const tipos = Array.from(new Set(orgIdx.items.map(o => o.tipo))).sort((a, b) => a.localeCompare(b, 'es'));

    const paint = () => {
      const box = Q('#org-list');
      const cnt = Q('#org-cnt');
      const cmp = Q('#org-cmp-go');
      if (!box) return;
      const filtered = orgIdx.items.filter(o => {
        if (ORG_ST.cat && o.categoria_org !== ORG_ST.cat) return false;
        if (ORG_ST.tipo && o.tipo !== ORG_ST.tipo) return false;
        if (ORG_ST.rol && o.epistemic_role !== ORG_ST.rol && !(o.epistemic_roles || []).includes(ORG_ST.rol)) return false;
        if (ORG_ST.conLic && !o.contrataciones_publicas.length) return false;
        if (ORG_ST.conNews && !o.noticias_periodisticas.length) return false;
        if (ORG_ST.q) {
          const hay = [o.nombre, o.tipo, o.epistemic_role, o.actividad, o.pais, o.region, (o.aliases || []).join(' ')].join(' ');
          if (!CORE.matchTextScore(ORG_ST.q, hay).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${filtered.length} organización(es) encontrada(s) de ${orgIdx.items.length} indexadas.`;
      if (cmp) {
        if (ORG_ST.selected.length >= 2) {
          cmp.href = '#/comparar/organizacion:' + encodeURIComponent(ORG_ST.selected.join(','));
          cmp.textContent = `Comparar ${ORG_ST.selected.length} seleccionadas →`;
          cmp.hidden = false;
        } else {
          cmp.hidden = true;
        }
      }
      if (!filtered.length) {
        box.innerHTML = '<div class="traz-empty">Sin organizaciones que coincidan con esos criterios.</div>';
        return;
      }
      box.innerHTML = filtered.slice(0, 80).map(o => {
        const chk = ORG_ST.selected.includes(o.id);
        const encN = (o.encuestas_prensa || []).length;
        const rolTxt = ROL_LABELS[o.epistemic_role] || o.tipo;
        return `<article class="e10-card">
          <div class="traz-head">
            <div>
              <div class="meta"><span class="tag">${hEsc(o.tipo)}</span> <span class="tag ind">${hEsc(rolTxt)}</span> ${o.tipos_respaldo.map(badgeOrigen).join('')}</div>
              <h4><a href="#/organizaciones/${encodeURIComponent(o.id)}">${hEsc(o.nombre)}</a></h4>
            </div>
            <label class="meta" style="display:flex;align-items:center;gap:.3rem"><input type="checkbox" data-org-sel="${hEsc(o.id)}"${chk ? ' checked' : ''}> Comparar</label>
          </div>
          <p class="meta">${hEsc(o.actividad || 'Sin descripción')}</p>
          <div class="meta">${o.contrataciones_publicas.length} contrataciones · ${o.cifras_institucionales.length} cifras · ${o.noticias_periodisticas.length} notas${encN ? ` · ${encN} encuesta(s) en prensa` : ''}</div>
        </article>`;
      }).join('') + (filtered.length > 80 ? `<p class="note">Mostrando 80 de ${filtered.length}. Usá los filtros o el buscador.</p>` : '');
    };

    setTimeout(() => {
      const qEl = Q('#org-q'), tpEl = Q('#org-tipo'), catEl = Q('#org-cat'), rolEl = Q('#org-rol'), lEl = Q('#org-lic'), nEl = Q('#org-news');
      if (qEl) qEl.addEventListener('input', () => { ORG_ST.q = qEl.value; paint(); });
      if (tpEl) tpEl.addEventListener('change', () => { ORG_ST.tipo = tpEl.value; paint(); });
      if (catEl) catEl.addEventListener('change', () => { ORG_ST.cat = catEl.value; paint(); });
      if (rolEl) rolEl.addEventListener('change', () => { ORG_ST.rol = rolEl.value; paint(); });
      if (lEl) lEl.addEventListener('change', () => { ORG_ST.conLic = lEl.checked; paint(); });
      if (nEl) nEl.addEventListener('change', () => { ORG_ST.conNews = nEl.checked; paint(); });
      const box = Q('#org-list');
      if (box) {
        box.addEventListener('change', e => {
          const cb = e.target.closest && e.target.closest('[data-org-sel]');
          if (!cb) return;
          const sid = cb.dataset.orgSel;
          if (cb.checked) {
            if (!ORG_ST.selected.includes(sid)) ORG_ST.selected = ORG_ST.selected.concat([sid]).slice(-4);
          } else {
            ORG_ST.selected = ORG_ST.selected.filter(x => x !== sid);
          }
          paint();
        });
      }
      paint();
    }, 0);

    return `<h2 class="sec">Empresas, consultoras y organismos públicos</h2>
      <p class="lede">Directorio unificado con trazabilidad por rol epistémico, contrataciones públicas observadas, cifras institucionales y comparador multi-entidad.</p>
      <div class="e10-card" style="margin-bottom:.75rem">
        <b>Consolidación de vistas Consultoras ↔ Organizaciones:</b> esta pantalla concentra el directorio unificado, los contratos públicos observados, la verificación registral y el comparador. El panel histórico de cifras con fuente, el comparador de proyecciones, la carga local del navegador y la tabla agregada de encuestas en prensa permanecen en <a href="#/consultoras">Consultoras →</a> · Datos macro oficiales en <a href="#/estadisticas">BCRA e INDEC →</a>
      </div>
      <p class="warn" role="note"><b>Separación epistémica obligatoria (Encuestadoras vs. Proveedores vs. Contratantes):</b> NEWAR distingue <i>encuestadora</i>, <i>consultora contratada / proveedor</i>, <i>organismo público contratante</i> y <i>mención periodística</i>. Las menciones en <code>encuestas.json</code> o notas de prensa <b>no acreditan inscripción vigente en el Registro de la CNE</b> (<a href="https://www.electoral.gob.ar/empresas.php" target="_blank" rel="noopener noreferrer"><code>NAC-ELEC-CNE</code> empresas ↗</a> · <a href="https://formularios.electoral.gob.ar/registro-encuestas/" target="_blank" rel="noopener noreferrer">registro de encuestas ↗</a>) ni prueban contratos públicos o privados no publicados.</p>
      <div class="boxes">
        <div class="box"><b>${orgIdx.stats.total}</b><span>Organizaciones indexadas</span></div>
        <div class="box"><b>${orgIdx.stats.consultoras_y_entidades}</b><span>Consultoras y entidades</span></div>
        <div class="box"><b>${orgIdx.stats.encuestadoras || 0}</b><span>Encuestadoras (${orgIdx.stats.encuestadoras_en_prensa || 0} en prensa)</span></div>
        <div class="box"><b>${orgIdx.stats.organismos_contratantes}</b><span>Organismos contratantes</span></div>
      </div>
      <div class="ctl">
        <input type="search" id="org-q" value="${hEsc(ORG_ST.q)}" placeholder="Nombre, sigla, actividad o país…" aria-label="Buscar organizaciones" autocomplete="off">
        <select id="org-rol" aria-label="Rol epistémico">
          <option value="">Todos los roles epistémicos</option>
          <option value="encuestadora"${ORG_ST.rol === 'encuestadora' ? ' selected' : ''}>Encuestadora</option>
          <option value="consultora_contratada"${ORG_ST.rol === 'consultora_contratada' ? ' selected' : ''}>Consultora con contratación</option>
          <option value="proveedor"${ORG_ST.rol === 'proveedor' ? ' selected' : ''}>Proveedor observado</option>
          <option value="organismo_publico_contratante"${ORG_ST.rol === 'organismo_publico_contratante' ? ' selected' : ''}>Organismo público contratante</option>
          <option value="entidad_analisis"${ORG_ST.rol === 'entidad_analisis' ? ' selected' : ''}>Entidad de análisis / organismo</option>
        </select>
        <select id="org-cat" aria-label="Categoría"><option value="">Todas las categorías</option><option value="consultora_o_entidad"${ORG_ST.cat === 'consultora_o_entidad' ? ' selected' : ''}>Consultoras, cámaras y entidades</option><option value="organismo_publico_contratante"${ORG_ST.cat === 'organismo_publico_contratante' ? ' selected' : ''}>Organismos públicos contratantes</option></select>
        <select id="org-tipo" aria-label="Tipo"><option value="">Todos los tipos</option>${tipos.map(t => `<option value="${hEsc(t)}"${ORG_ST.tipo === t ? ' selected' : ''}>${hEsc(t)}</option>`).join('')}</select>
      </div>
      <div class="ctl">
        <label class="chk"><input type="checkbox" id="org-lic"${ORG_ST.conLic ? ' checked' : ''}> Con contrataciones públicas</label>
        <label class="chk"><input type="checkbox" id="org-news"${ORG_ST.conNews ? ' checked' : ''}> Con notas periodísticas</label>
        <a id="org-cmp-go" class="e10-btn on" href="#/comparar" hidden>Comparar seleccionadas →</a>
      </div>
      <p class="note" id="org-cnt" role="status"></p>
      <div id="org-list"></div>`;
  };
  V.organizacion = V.organizaciones;

  /* ---------- 3) PERSONAS: DECLARACIONES, COMPARACIÓN TEMPORAL, CRUCES, CRONOLOGÍA Y RIGOR ---------- */
  const origPersona = V.persona;
  const TL_ST = { cat: '', asc: false };
  const STMT_ST = { topic: '', kind: '', dedup: true, cmpTopic: '' };

  V.persona = function (id, id2) {
    let html = origPersona.apply(this, arguments);
    const p = typeof byId !== 'undefined' ? byId[id] : null;
    if (!p) return html;

    const tr = getTrace();
    const ds = buildCoreDatasets();
    const tl = CORE.buildPersonTimeline(p, ds, tr);
    const stmtTl = CORE.buildPersonStatementsTimeline(p, ds, tr);

    // Vínculo electoral real + aclaración honesta sobre candidaturas 2027 sin oficializar
    const pids = p.ids || [p.id];
    const foldNombre = CORE.foldTxt(p.nombre);
    const elecList = (S.elec && S.elec.elecciones) || [];
    const candidaturas = [];
    elecList.forEach(el => {
      (el.candidatos || []).forEach(c => {
        if (c && ((c.id && pids.includes(c.id)) || CORE.foldTxt(c.nombre) === foldNombre)) {
          candidaturas.push({ eleccion: el, cand: c });
        }
      });
    });
    const elecNoticias = ([]).concat(
      (S.elnot && S.elnot.oficiales) || [],
      (S.elnot && S.elnot.noticias) || []
    ).filter(n => n && CORE.foldTxt(n.titulo || '').includes(foldNombre)).slice(0, 8);

    const elecHtml = `<section class="traz-sec" aria-label="Participación electoral">
      <h3 class="sh">Participación electoral y candidaturas (${candidaturas.length})</h3>
      ${candidaturas.length
        ? candidaturas.map(x => `<div class="row2"><div><div class="nm">${hEsc(x.eleccion.nombre)} · ${hEsc(x.cand.cargo || 'Cargo sin especificar')}</div><div class="meta">${hEsc([x.cand.alianza || x.cand.partido, x.cand.numero_lista ? 'Lista ' + x.cand.numero_lista : '', x.cand.resultado || x.cand.estado || 'Sin resultado'].filter(Boolean).join(' · '))}</div></div></div>`).join('')
        : `<p class="empty">Sin candidaturas oficializadas registradas en <code>data/elecciones.json</code> (los comicios configurados para 2027 aún tienen 0 listas oficializadas). Una candidatura no equivale a ejercicio efectivo de cargo. <a href="#/elecciones">Ver calendario y fuentes electorales →</a></p>`}
      ${elecNoticias.length ? `<h4 class="sh">Cobertura electoral vinculada al nombre (${elecNoticias.length})</h4>` + elecNoticias.map(n => `<div class="row2"><div><div class="nm"><a href="${hUrl(n.url)}" target="_blank" rel="noopener noreferrer">${hEsc(n.titulo)}</a></div><div class="meta">${hEsc(n.fuente || '')}${n.fecha ? ' · ' + hEsc(fmtFecha(n.fecha)) : ''}</div></div></div>`).join('') : ''}
    </section>`;

    // Bloque prioritario: Seguimiento público de declaraciones, atribución y comparación temporal
    const stmtById = Object.create(null);
    stmtTl.deduplicated.forEach(s => { stmtById[s.id] = s; });
    stmtTl.items.forEach(s => { stmtById[s.id] = s; });

    const stTopics = stmtTl.topicsSummary || [];
    const stmtHtml = `<section class="traz-sec" id="e10-stmt-sec" aria-label="Seguimiento público de declaraciones y comparación temporal">
      <div class="traz-ficha-head">
        <h3 class="sh" style="margin:0">Seguimiento de declaraciones públicas (${stmtTl.stats.unicos} únicos / ${stmtTl.stats.total_bruto} registros)</h3>
        <span class="meta">${stmtTl.update_disclosure.ultima_consulta ? 'Última consulta de datos: ' + hEsc(fmtFecha(stmtTl.update_disclosure.ultima_consulta)) : 'Sin fecha de corte'}</span>
      </div>
      <p class="note">${hEsc(stmtTl.update_disclosure.frecuencia)} Distingue citas directas atribuidas, citas en titulares que requieren verificar al orador y reportes periodísticos o actos oficiales.</p>
      <div class="boxes">
        <div class="box"><b>${stmtTl.stats.citas_textuales_directas}</b><span>Citas atribuidas directas</span></div>
        <div class="box"><b>${stmtTl.stats.citas_atribucion_dudosa}</b><span>Citas por verificar orador</span></div>
        <div class="box"><b>${stmtTl.stats.reportes_periodisticos}</b><span>Reportes periodísticos</span></div>
        <div class="box"><b>${stmtTl.stats.documentos_oficiales_o_sesiones}</b><span>Oficiales y sesiones</span></div>
        <div class="box"><b>${stmtTl.stats.duplicados_agrupados}</b><span>Republicaciones agrupadas</span></div>
      </div>
      <div class="ctl">
        <select id="e10-st-top" aria-label="Tema de declaraciones">
          <option value="">Todos los temas (${stmtTl.deduplicated.length})</option>
          ${stTopics.map(t => `<option value="${hEsc(t.topic_id)}"${STMT_ST.topic === t.topic_id ? ' selected' : ''}>${hEsc(t.topic_label)} (${t.count})</option>`).join('')}
        </select>
        <select id="e10-st-knd" aria-label="Tipo de registro">
          <option value="">Todos los tipos de registro</option>
          <option value="cita_textual_prensa"${STMT_ST.kind === 'cita_textual_prensa' ? ' selected' : ''}>Solo citas atribuidas directas</option>
          <option value="cita_atribucion_dudosa"${STMT_ST.kind === 'cita_atribucion_dudosa' ? ' selected' : ''}>Citas con atribución dudosa</option>
          <option value="reporte_periodistico"${STMT_ST.kind === 'reporte_periodistico' ? ' selected' : ''}>Solo reportes periodísticos</option>
          <option value="documento_oficial"${STMT_ST.kind === 'documento_oficial' ? ' selected' : ''}>Documentos oficiales y sesiones</option>
        </select>
        <label class="chk"><input type="checkbox" id="e10-st-dedup"${STMT_ST.dedup ? ' checked' : ''}> Agrupar republicaciones</label>
      </div>
      <div id="e10-stmt-list"></div>
      <h4 class="sh" style="margin-top:1rem">Comparación temporal de declaraciones sobre el mismo tema</h4>
      <div class="ctl">
        <select id="e10-cmp-top" aria-label="Comparar tema en el tiempo">
          <option value="">Todos los temas comparables</option>
          ${stTopics.map(t => `<option value="${hEsc(t.topic_id)}"${STMT_ST.cmpTopic === t.topic_id ? ' selected' : ''}>${hEsc(t.topic_label)} (${t.count})</option>`).join('')}
        </select>
      </div>
      <div id="e10-stmt-cmp"></div>
    </section>`;

    const drawStmts = () => {
      const box = Q('#e10-stmt-list');
      const cmpBox = Q('#e10-stmt-cmp');
      if (!box) return;
      const baseList = STMT_ST.dedup ? stmtTl.deduplicated : stmtTl.items;
      const filtered = baseList.filter(s => {
        if (STMT_ST.topic && s.topic_id !== STMT_ST.topic) return false;
        if (STMT_ST.kind) {
          if (STMT_ST.kind === 'documento_oficial') {
            if (s.record_kind !== 'documento_oficial' && s.record_kind !== 'sesion_legislativa') return false;
          } else if (s.record_kind !== STMT_ST.kind) {
            return false;
          }
        }
        return true;
      });

      if (!filtered.length) {
        box.innerHTML = '<p class="empty">Sin declaraciones, citas ni documentos para los filtros elegidos.</p>';
      } else {
        box.innerHTML = filtered.slice(0, 35).map(s => {
          const badgeKind = s.is_verbatim_quote
            ? '<span class="tag vigente">Cita textual atribuida</span>'
            : (s.transcription_warning
              ? '<span class="tag warnc">Atribución requiere verificación</span>'
              : (s.record_kind === 'documento_oficial' || s.record_kind === 'sesion_legislativa'
                ? '<span class="tag ind">Documento / sesión oficial</span>'
                : '<span class="tag">Reporte periodístico (paráfrasis / titular)</span>'));
          const reps = Array.isArray(s.republications) && s.republications.length
            ? `<details style="margin-top:.35rem"><summary class="meta">+${s.republications.length} republicación(es) agrupada(s) en otros medios</summary>${s.republications.map(r => `<div class="meta">· ${hEsc(r.medio)}${r.fecha ? ' (' + hEsc(fmtFecha(r.fecha)) + ')' : ''}${r.url ? ` — <a href="${hUrl(r.url)}" target="_blank" rel="noopener noreferrer">ver copia ↗</a>` : ''}</div>`).join('')}</details>`
            : '';
          return `<article class="e10-stmt">
            <div class="meta">${badgeKind} <span class="tag">${hEsc(s.topic_label)}</span> · <b>Rol en fecha:</b> ${hEsc(s.role_at_date)} <span class="meta">(${hEsc(s.role_detalle)})</span></div>
            ${s.quote_exact ? `<blockquote class="e10-quote${s.transcription_warning ? ' warn' : ''}">«${hEsc(s.quote_exact)}»</blockquote>` : ''}
            ${s.transcription_warning ? `<p class="warn" style="margin:.25rem 0;padding:.35rem .55rem;font-size:.82rem"><b>Advertencia de atribución:</b> ${hEsc(s.attribution_reason)} No debe presentarse como cita literal verificada sin abrir la nota.</p>` : ''}
            <div class="nm" style="margin:.25rem 0">${s.quote_exact ? '<span class="meta">Contexto / titular:</span> ' : ''}${hEsc(s.report_or_summary)}</div>
            <div class="meta">
              <b>Fecha del hecho:</b> ${s.fecha_hecho ? hEsc(fmtFecha(s.fecha_hecho)) : hEsc(s.fecha_hecho_nota)} ·
              <b>Publicación:</b> ${s.fecha_publicacion ? hEsc(fmtFecha(s.fecha_publicacion)) : 'sin fecha'} ·
              <b>Consultado por NEWAR:</b> ${s.fecha_observacion ? hEsc(fmtFecha(s.fecha_observacion)) : 'lote cargado'}
            </div>
            <div class="meta">
              <b>Medio / Institución:</b> ${hEsc(s.medio_o_institucion)} ·
              <b>Ubicación:</b> ${hEsc(s.location_ref)} ·
              <b>Método:</b> ${hEsc(s.extraction_method)}
            </div>
            <div class="meta">
              <b>Tema y criterio:</b> ${hEsc(s.topic_criterion)} ·
              ${s.url_original ? `<a href="${hUrl(s.url_original)}" target="_blank" rel="noopener noreferrer">Abrir fuente original ↗</a>` : 'Sin enlace externo'}
              ${s.href_interno && s.href_interno !== '#/persona/' + encodeURIComponent(p.id) ? ` · <a href="${hEsc(s.href_interno)}">Abrir en visor NEWAR →</a>` : ''}
            </div>
            ${reps}
            <details class="e10-cl-det" data-e10-cl-id="${hEsc(s.id)}" style="margin-top:.35rem">
              <summary class="meta">Cruces institucionales y documentales vinculados a este registro</summary>
              <div class="e10-cl-body"><p class="note">Cargando cruces al abrir…</p></div>
            </details>
          </article>`;
        }).join('') + (filtered.length > 35 ? `<p class="note">Mostrando 35 de ${filtered.length} registros. Usá los filtros por tema o tipo.</p>` : '');
      }

      if (cmpBox) {
        const cmpRes = CORE.comparePersonStatements(stmtTl.deduplicated, { topicId: STMT_ST.cmpTopic });
        if (!cmpRes.comparisons.length) {
          cmpBox.innerHTML = '<p class="empty">No hay al menos dos registros fechados sobre el mismo tema para comparar temporalmente en esta persona.</p>';
        } else {
          cmpBox.innerHTML = cmpRes.comparisons.map(cp => `<article class="e10-stmt">
            <div class="meta"><span class="tag ind">${hEsc(cp.classification_label)}</span> <span class="tag">${hEsc(cp.topic_label)}</span></div>
            <p class="meta" style="margin:.35rem 0"><b>Criterio de relación:</b> ${hEsc(cp.criterio_relacion)} · <b>Lectura prudente:</b> ${hEsc(cp.contexto_disponible)}</p>
            <div class="e10-cmp-pair">
              <div class="e10-cmp-col">
                <div class="meta"><b>Anterior · ${hEsc(fmtFecha(cp.anterior.fecha_orden))}</b> · ${hEsc(cp.anterior.medio_o_institucion)}</div>
                <div class="meta">Rol: ${hEsc(cp.anterior.role_at_date)}</div>
                ${cp.anterior.quote_exact ? `<blockquote class="e10-quote">«${hEsc(cp.anterior.quote_exact)}»</blockquote>` : ''}
                <div class="meta">${hEsc(cp.anterior.report_or_summary)}</div>
                ${cp.anterior.url_original ? `<div class="meta"><a href="${hUrl(cp.anterior.url_original)}" target="_blank" rel="noopener noreferrer">Fuente original ↗</a></div>` : ''}
              </div>
              <div class="e10-cmp-col">
                <div class="meta"><b>Posterior · ${hEsc(fmtFecha(cp.posterior.fecha_orden))}</b> · ${hEsc(cp.posterior.medio_o_institucion)}</div>
                <div class="meta">Rol: ${hEsc(cp.posterior.role_at_date)}</div>
                ${cp.posterior.quote_exact ? `<blockquote class="e10-quote">«${hEsc(cp.posterior.quote_exact)}»</blockquote>` : ''}
                <div class="meta">${hEsc(cp.posterior.report_or_summary)}</div>
                ${cp.posterior.url_original ? `<div class="meta"><a href="${hUrl(cp.posterior.url_original)}" target="_blank" rel="noopener noreferrer">Fuente original ↗</a></div>` : ''}
              </div>
            </div>
            <p class="note" style="margin:.2rem 0 0">${hEsc(cp.nota_prudencia)}</p>
          </article>`).join('');
        }
      }
    };

    // Bloque de línea de tiempo interactiva
    const tlHtml = `<section class="traz-sec" id="e10-person-tl" aria-label="Línea de tiempo documental de la persona">
      <div class="traz-ficha-head">
        <h3 class="sh" style="margin:0">Línea de tiempo verificable (${tl.resumen.total} eventos)</h3>
        <div class="e10-chip-row">
          <select id="e10-tl-cat" aria-label="Filtrar eventos por categoría">
            <option value="">Todas las categorías</option>
            <option value="cargo">Cargos y trayectoria</option>
            <option value="oficial">Publicaciones oficiales</option>
            <option value="legislativo">Sesiones legislativas</option>
            <option value="trazabilidad">Trazabilidad</option>
            <option value="electoral">Electoral</option>
            <option value="evento">Eventos conectados</option>
            <option value="prensa">Prensa</option>
          </select>
          <button type="button" class="e10-btn" id="e10-tl-ord">${TL_ST.asc ? '↑ Antiguos primero' : '↓ Recientes primero'}</button>
        </div>
      </div>
      <p class="note">Cada hito distingue si la fecha corresponde a un hecho documentado, a su publicación, a una observación del recolector o a un año aproximado.</p>
      <div id="e10-tl-body"></div>
    </section>`;

    const drawTl = () => {
      const box = Q('#e10-tl-body');
      if (!box) return;
      let evs = tl.eventos.filter(e => !TL_ST.cat || e.categoria === TL_ST.cat);
      if (TL_ST.asc) evs = evs.slice().reverse();
      const sinF = tl.sinFecha.filter(e => !TL_ST.cat || e.categoria === TL_ST.cat);

      if (!evs.length && !sinF.length) {
        box.innerHTML = '<p class="empty">Sin hitos cronológicos en esa categoría.</p>';
        return;
      }

      const renderEv = ev => `<div class="e10-tl-it">
        <div class="meta"><b>${hEsc(ev.fecha_label || 'Sin fecha')}</b> · <span class="tag">${hEsc(ev.categoria)}</span> <span class="tag ind">fecha: ${hEsc(ev.clase_fecha)}</span></div>
        <div class="nm" style="margin:.2rem 0">${ev.href_interno && ev.href_interno !== '#/persona/' + encodeURIComponent(p.id) ? `<a href="${hEsc(ev.href_interno)}">${hEsc(ev.titulo)}</a>` : hEsc(ev.titulo)}</div>
        ${ev.detalle ? `<div class="meta">${hEsc(ev.detalle)}</div>` : ''}
        <div class="meta">Fuente: ${hEsc(ev.fuente)}${ev.url ? ` · <a href="${hUrl(ev.url)}" target="_blank" rel="noopener noreferrer">abrir respaldo ↗</a>` : ''}</div>
      </div>`;

      box.innerHTML = `<div class="e10-tl">${evs.slice(0, 60).map(renderEv).join('')}</div>`
        + (evs.length > 60 ? `<p class="note">Mostrando 60 de ${evs.length} hitos fechados.</p>` : '')
        + (sinF.length ? `<details><summary class="meta">Registros sin fecha verificable (${sinF.length})</summary><div class="e10-tl">${sinF.slice(0, 20).map(renderEv).join('')}</div></details>` : '');
    };

    setTimeout(() => {
      const catEl = Q('#e10-tl-cat');
      const ordEl = Q('#e10-tl-ord');
      if (catEl) {
        catEl.value = TL_ST.cat;
        catEl.addEventListener('change', () => { TL_ST.cat = catEl.value; drawTl(); });
      }
      if (ordEl) {
        ordEl.addEventListener('click', () => {
          TL_ST.asc = !TL_ST.asc;
          ordEl.textContent = TL_ST.asc ? '↑ Antiguos primero' : '↓ Recientes primero';
          drawTl();
        });
      }
      const stTop = Q('#e10-st-top'), stKnd = Q('#e10-st-knd'), stDed = Q('#e10-st-dedup'), cmpTop = Q('#e10-cmp-top');
      if (stTop) stTop.addEventListener('change', () => { STMT_ST.topic = stTop.value; drawStmts(); });
      if (stKnd) stKnd.addEventListener('change', () => { STMT_ST.kind = stKnd.value; drawStmts(); });
      if (stDed) stDed.addEventListener('change', () => { STMT_ST.dedup = stDed.checked; drawStmts(); });
      if (cmpTop) cmpTop.addEventListener('change', () => { STMT_ST.cmpTopic = cmpTop.value; drawStmts(); });

      const stmtListBox = Q('#e10-stmt-list');
      if (stmtListBox) {
        stmtListBox.addEventListener('toggle', e => {
          const det = e.target;
          if (!det || !det.matches || !det.matches('.e10-cl-det') || !det.open) return;
          const sid = det.dataset.e10ClId;
          const body = det.querySelector('.e10-cl-body');
          const stObj = stmtById[sid];
          if (!body || !stObj) return;
          const cl = CORE.buildStatementCrossLinks(stObj, p, ds, tr);
          if (!cl.links.length) {
            body.innerHTML = '<p class="empty">Sin cruces institucionales o documentales en los índices cargados.</p>';
            return;
          }
          body.innerHTML = cl.links.map(lk => `<div class="meta" style="margin:.25rem 0"><span class="tag">${hEsc(lk.kind)}</span> <a href="${hEsc(lk.href)}"><b>${hEsc(lk.title)}</b></a> (${hEsc(lk.date)}) — ${hEsc(lk.motivo_vinculo)}${lk.url ? ` · <a href="${hUrl(lk.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>`).join('')
            + `<p class="note">${hEsc(cl.disclaimer)}</p>`;
        }, true);
      }

      drawStmts();
      drawTl();
      // Añadir enlace al visor NEWAR en cada publicación oficial de la ficha de persona
      document.querySelectorAll('.person .art').forEach(art => {
        if (art.querySelector('.e10-p-doc')) return;
        const st = art.querySelector('.star');
        if (!st || !st.dataset.m) return;
        try {
          const parsed = JSON.parse(decodeURIComponent(st.dataset.m));
          if (parsed && parsed.type === 'oficial' && parsed.id) {
            const rawId = String(parsed.id).replace(/^oficial-/, '');
            const trDoc = tr.byExtId[rawId];
            const did = trDoc ? trDoc.documento_id : ('of:' + rawId);
            const pEl = document.createElement('p');
            pEl.className = 'meta e10-p-doc';
            pEl.innerHTML = `<a href="#/documento/${encodeURIComponent(did)}">Abrir en visor NEWAR →</a>`;
            const inner = art.querySelector('div');
            if (inner) inner.appendChild(pEl);
          }
        } catch (_) {}
      });
    }, 0);

    // Cruce explícito con registros judiciales oficiales si hay coincidencia exacta de nombre
    const judMatches = []
      .concat(((S.jud && S.jud.nacional && S.jud.nacional.autoridades) || []))
      .concat(((S.aut && S.aut.autoridades) || []))
      .filter(a => a && CORE.foldTxt(a.nombre || a.name) === foldNombre);
    const judHtml = judMatches.length
      ? `<section class="traz-sec" aria-label="Registro judicial vinculado"><h3 class="sh">Registro institucional judicial (${judMatches.length})</h3>${judMatches.map(a => `<div class="ev"><b>${hEsc(a.cargo || 'Autoridad')}</b> · ${hEsc(a.organismo || a.camara || 'Poder Judicial')} · <a href="#/judicial">Ver sección Judicial →</a></div>`).join('')}</section>`
      : '';

    // Botones de acción al lado de Agregar al caso
    const pinMarker = '</button>';
    const pinPos = html.indexOf(pinMarker);
    if (pinPos >= 0 && html.includes('class="pinb"')) {
      const actionExtra = ` ${followBtn('persona', p.id, p.nombre, '#/persona/' + encodeURIComponent(p.id))} ${addDosBtn('entidad', { id: p.id, tipo: 'persona', label: p.nombre, href: '#/persona/' + encodeURIComponent(p.id), nota: p.cargo + ' · ' + p.inst }, '📁 A dossier Pro')} <a class="e10-btn" href="#/informes/persona:${encodeURIComponent(p.id)}">📄 Informe Persona</a> <a class="e10-btn" href="#/comparar/persona:${encodeURIComponent(p.id)}">⚖️ Comparar persona</a> <a class="e10-btn" href="#/grafo/persona:${encodeURIComponent(p.id)}">🕸️ Ver en grafo verificable</a>`;
      html = html.slice(0, pinPos + pinMarker.length) + actionExtra + html.slice(pinPos + pinMarker.length);
    }

    const evAnchor = '<section class="traz-sec" aria-label="Trazabilidad documental de la persona">';
    if (html.includes(evAnchor)) {
      return html.replace(evAnchor, elecHtml + judHtml + stmtHtml + tlHtml + evAnchor);
    }
    return html + elecHtml + judHtml + stmtHtml + tlHtml;
  };

  /* ---------- 4) COMPARADOR MULTI-ENTIDAD Y TEMPORAL ENTRE PERÍODOS (#/comparar) ---------- */
  const CMP_ST = { kind: 'persona', ids: [], desde: '', hasta: '', tDim: 'autoridades', tQ: '', tCorte: '' };

  V.comparar = spec => {
    if (spec && spec.includes(':')) {
      const colon = spec.indexOf(':');
      const k = spec.slice(0, colon);
      const rest = spec.slice(colon + 1);
      if (k === 'temporal') {
        CMP_ST.kind = 'temporal';
        CMP_ST.tDim = rest || 'autoridades';
      } else {
        const list = rest.split(',').map(x => x.trim()).filter(Boolean).slice(0, 4);
        if (['persona', 'licitacion', 'organizacion', 'cronologia'].includes(k)) {
          CMP_ST.kind = k;
          CMP_ST.ids = list;
        }
      }
    } else if (!CMP_ST.ids.length && CMP_ST.kind !== 'temporal') {
      const cart = getCmpCart();
      if (Array.isArray(cart[CMP_ST.kind]) && cart[CMP_ST.kind].length) {
        CMP_ST.ids = cart[CMP_ST.kind].slice(0, 4);
      } else if (typeof personas !== 'undefined' && personas.length >= 2) {
        CMP_ST.ids = [personas[0].id, personas[1].id];
      }
    }

    const proc = getProc();
    const orgIdx = getOrgs();
    const tr = getTrace();
    const ds = buildCoreDatasets();

    const optionsForKind = k => {
      if (k === 'persona' || k === 'cronologia') {
        return (typeof personas !== 'undefined' ? personas : []).slice(0, 300).map(p => ({ id: p.id, label: `${p.nombre} — ${p.cargo}` }));
      }
      if (k === 'licitacion') {
        return proc.items.slice(0, 200).map(t => ({ id: t.id, label: `${t.numero_procedimiento || t.id} · ${t.titulo.slice(0, 80)}` }));
      }
      if (k === 'organizacion') {
        return orgIdx.items.slice(0, 250).map(o => ({ id: o.id, label: `${o.nombre} (${o.tipo})` }));
      }
      return [];
    };

    const opts = optionsForKind(CMP_ST.kind);
    if (CMP_ST.kind !== 'temporal' && CMP_ST.ids.length < 2 && opts.length >= 2) {
      CMP_ST.ids = [opts[0].id, opts[1].id];
    }

    let tableHtml = '';
    if (CMP_ST.kind === 'temporal') {
      const cmpPer = CORE.comparePeriods(CMP_ST.tDim, { q: CMP_ST.tQ, fechaCorte: CMP_ST.tCorte }, ds, tr);
      const oMod = ONTO();
      const ontoG = getOntology();
      const p1a = CMP_ST.p1a || '2026-01-01';
      const p1b = CMP_ST.p1b || '2026-11-30';
      const p2a = CMP_ST.p2a || '2026-12-01';
      const p2b = CMP_ST.p2b || '2026-12-31';
      const ontoTemp = (oMod && ontoG && typeof oMod.compareTemporalDimension === 'function')
        ? oMod.compareTemporalDimension(ontoG, ds, { modo: 'dos_periodos', desdeA: p1a, hastaA: p1b, desdeB: p2a, hastaB: p2b })
        : null;
      const nacSeries = (ds.seriesNacionales && Array.isArray(ds.seriesNacionales.series)) ? ds.seriesNacionales.series : [];
      tableHtml = `<div class="e10-card" style="margin:.75rem 0">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">${hEsc(cmpPer.titulo)}</h3>
          <span class="meta">Corte: ${hEsc(cmpPer.fecha_corte ? fmtFecha(cmpPer.fecha_corte) : 'Histórico / Serie completa')}</span>
        </div>
        <p class="note"><b>Criterio de fechas:</b> ${hEsc(cmpPer.criterio_fechas)}</p>
        <div class="boxes">
          <div class="box"><b>${cmpPer.que_cambio.length}</b><span>Cambios / novedades detectadas</span></div>
          <div class="box"><b>${cmpPer.que_permanecio_igual.length}</b><span>Elementos estables o preservados</span></div>
          <div class="box"><b>${cmpPer.que_falta.length}</b><span>Brechas o datos faltantes</span></div>
        </div>
        ${ontoTemp ? `<div class="e10-card" style="margin:.6rem 0;border-color:var(--indigo)">
          <h4 style="margin:0 0 .4rem">Comparación temporal entre dos ventanas (Publicación vs. Detección NEWAR)</h4>
          <div class="ctl" style="margin-bottom:.4rem">
            <label class="meta">Período A <input type="date" id="cmp-p1a" value="${hEsc(p1a)}"> → <input type="date" id="cmp-p1b" value="${hEsc(p1b)}"></label>
            <label class="meta">Período B <input type="date" id="cmp-p2a" value="${hEsc(p2a)}"> → <input type="date" id="cmp-p2b" value="${hEsc(p2b)}"></label>
            <button type="button" id="cmp-win-go" class="e10-btn on">Comparar ventanas</button>
          </div>
          <div class="boxes">
            <div class="box"><b>${ontoTemp.comparacion.periodoA.actos_oficiales} vs ${ontoTemp.comparacion.periodoB.actos_oficiales}</b><span>Actos por fecha publicación (Δ ${ontoTemp.comparacion.delta_actos})</span></div>
            <div class="box"><b>${ontoTemp.comparacion.periodoA.actos_detectados} vs ${ontoTemp.comparacion.periodoB.actos_detectados}</b><span>Actos por fecha detección (Δ ${ontoTemp.comparacion.delta_detectados})</span></div>
            <div class="box"><b>${ontoTemp.comparacion.periodoA.contrataciones_boletin} vs ${ontoTemp.comparacion.periodoB.contrataciones_boletin}</b><span>Contrataciones Boletín (Δ ${ontoTemp.comparacion.delta_contrataciones})</span></div>
          </div>
          ${ontoTemp.cambios_reales_documentados.map(c => `<div class="meta">• ${hEsc(c)}</div>`).join('')}
          ${ontoTemp.diferencias_cobertura_o_formato.map(f => `<div class="meta"><i>⚠ ${hEsc(f)}</i></div>`).join('')}
        </div>` : ''}
        ${nacSeries.length ? `<div class="e10-card" style="margin:.55rem 0">
          <h4 style="margin:0 0 .35rem">Series oficiales INDEC / BCRA (API Series de Tiempo AR)</h4>
          <div class="e10-dos-grid">${nacSeries.map(s => `<div class="row2"><div><b>${hEsc(s.titulo || s.label || s.id)}</b><div class="meta">Último punto: ${hEsc(fmtFecha(s.ultima_fecha))} · Valor: <b>${hEsc(String(s.ultimo_valor))}</b> · ${(s.observaciones || s.observaciones_recientes || []).length} obs.</div></div><span class="tag">${hEsc(s.id)}</span></div>`).join('')}</div>
        </div>` : ''}
        <h4 class="sh">¿Qué cambió y cuándo se produjo? (${cmpPer.que_cambio.length})</h4>
        ${cmpPer.que_cambio.length ? cmpPer.que_cambio.slice(0, 35).map(c => `<div class="row2"><div>
          <div class="nm"><a href="${hEsc(c.href || '#/comparar')}">${hEsc(c.entidad)}</a></div>
          <div class="meta">${hEsc(c.descripcion)}</div>
          <div class="meta"><b>Hecho:</b> ${hEsc(c.fecha_hecho ? fmtFecha(c.fecha_hecho) : 's/f')} · <b>Publicación:</b> ${hEsc(c.fecha_publicacion ? fmtFecha(c.fecha_publicacion) : 's/f')}${c.fecha_deteccion ? ' · <b>Detección NEWAR:</b> ' + hEsc(fmtFecha(c.fecha_deteccion)) : ''} · <b>Respaldo:</b> <code>${hEsc(c.documento_respaldo || 'NEWAR')}</code>${c.url ? ` · <a href="${hUrl(c.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>
        </div></div>`).join('') : '<p class="empty">Sin cambios detectados para ese filtro en las colecciones cargadas.</p>'}
        <h4 class="sh">¿Qué permaneció igual / histórico preservado? (${cmpPer.que_permanecio_igual.length})</h4>
        ${cmpPer.que_permanecio_igual.slice(0, 20).map(ig => `<div class="row2"><div><div class="nm"><a href="${hEsc(ig.href || '#/comparar')}">${hEsc(ig.entidad)}</a></div><div class="meta">${hEsc(ig.descripcion)} · Respaldo: <code>${hEsc(ig.respaldo || 'NEWAR')}</code></div></div></div>`).join('') || '<p class="note">Sin registros estables comparables adicionales.</p>'}
        <h4 class="sh">¿Qué información falta para completar la comparación?</h4>
        <ul>${cmpPer.que_falta.map(f => `<li class="meta">${hEsc(f)}</li>`).join('')}</ul>
      </div>`;
    } else {
      const cmpRes = CORE.compareEntities(CMP_ST.kind, CMP_ST.ids, ds, tr);
      if (CMP_ST.kind === 'persona' && cmpRes.items.length) {
        const it = cmpRes.items;
        const row = (lbl, fn) => `<tr><th>${hEsc(lbl)}</th>${it.map(x => `<td>${fn(x)}</td>`).join('')}</tr>`;
        tableHtml = `<div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Dimensión comparada</th>${it.map(x => `<th><a href="#/persona/${encodeURIComponent(x.id)}">${hEsc(x.nombre)}</a></th>`).join('')}</tr></thead>
          <tbody>
            ${row('Vigencia calculada', x => hEsc(x.vigencia))}
            ${row('Cargos vigentes', x => x.cargos_actuales.length ? x.cargos_actuales.map(hEsc).join('<br>') : '<i>Ninguno vigente</i>')}
            ${row('Cargos históricos', x => x.cargos_historicos.length ? x.cargos_historicos.map(hEsc).join('<br>') : '<i>Sin cargos históricos en nómina</i>')}
            ${row('Instituciones', x => hEsc(x.instituciones.join(' · ') || '—'))}
            ${row('Currículum público', x => x.curriculum_disponible ? 'Cargado en data/curriculums.json' : 'No disponible')}
            ${row('Candidaturas electorales', x => String(x.elecciones_count))}
            ${row('Publicaciones oficiales', x => String(x.documentos_oficiales))}
            ${row('Sesiones legislativas', x => String(x.sesiones_legislativas))}
            ${row('Menciones en prensa', x => String(x.menciones_prensa))}
            ${row('Cadenas de trazabilidad', x => String(x.trazabilidad_cadenas))}
            ${row('Homónimos pendientes', x => x.homonimo ? '<b>Sí: requiere verificación individual</b>' : 'No detectados')}
            ${row('Información faltante', x => x.datos_faltantes.length ? hEsc(x.datos_faltantes.join(' · ')) : 'Completa según colecciones actuales')}
          </tbody>
        </table></div>`;
      } else if (CMP_ST.kind === 'cronologia' && cmpRes.items.length) {
        const evs = cmpRes.mergedTimeline.filter(e => CORE.inDateRange(e.fecha_iso, CMP_ST.desde, CMP_ST.hasta));
        tableHtml = `<p class="note">Comparando <b>${cmpRes.items.map(x => x.nombre).join(' vs. ')}</b> (${evs.length} hitos cronológicos fechados).</p>
          <div class="e10-tl">${evs.slice(0, 80).map(ev => `<div class="e10-tl-it">
            <div class="meta"><b>${hEsc(ev.fecha_label)}</b> · <span class="tag ind">${hEsc(ev.sujeto_nombre)}</span> <span class="tag">${hEsc(ev.categoria)}</span></div>
            <div class="nm">${hEsc(ev.titulo)}</div>
            <div class="meta">${hEsc(ev.fuente)}${ev.url ? ` · <a href="${hUrl(ev.url)}" target="_blank" rel="noopener noreferrer">respaldo ↗</a>` : ''}</div>
          </div>`).join('') || '<p class="empty">No hay hitos en ese período.</p>'}</div>`;
      } else if (CMP_ST.kind === 'licitacion' && cmpRes.items.length) {
        const it = cmpRes.items;
        const row = (lbl, fn) => `<tr><th>${hEsc(lbl)}</th>${it.map(x => `<td>${fn(x)}</td>`).join('')}</tr>`;
        tableHtml = `<div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Campo</th>${it.map(x => `<th><a href="#/licitaciones/${encodeURIComponent(x.id)}">${hEsc(x.numero_procedimiento || x.id)}</a></th>`).join('')}</tr></thead>
          <tbody>
            ${row('Título / objeto', x => hEsc(x.titulo))}
            ${row('Organismo', x => hEsc(x.organismo))}
            ${row('Jurisdicción', x => hEsc(x.jurisdiccion))}
            ${row('Tipo de procedimiento', x => hEsc(x.tipo_procedimiento))}
            ${row('Expediente', x => hEsc(x.expediente || 'No publicado en la fuente'))}
            ${row('Fecha publicación', x => hEsc(fmtFecha(x.fecha_publicacion) || 'No declarada'))}
            ${row('Presupuesto / monto', x => hEsc(x.presupuesto_o_monto_mencionado || 'No disponible en la fuente'))}
            ${row('Adjudicatario', x => hEsc(x.adjudicatario || 'No publicado en la fuente'))}
            ${row('Estado', x => hEsc(x.estado_procedimiento))}
            ${row('Datos faltantes', x => hEsc(x.campos_faltantes.join(' · ')))}
          </tbody>
        </table></div>`;
      } else if (CMP_ST.kind === 'organizacion' && cmpRes.items.length) {
        const it = cmpRes.items;
        const row = (lbl, fn) => `<tr><th>${hEsc(lbl)}</th>${it.map(x => `<td>${fn(x)}</td>`).join('')}</tr>`;
        tableHtml = `<div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Dimensión</th>${it.map(x => `<th><a href="#/organizaciones/${encodeURIComponent(x.id)}">${hEsc(x.nombre)}</a></th>`).join('')}</tr></thead>
          <tbody>
            ${row('Tipo', x => hEsc(x.tipo))}
            ${row('Rol epistémico', x => hEsc(ROL_LABELS[x.epistemic_role] || x.epistemic_role || '—'))}
            ${row('País / jurisdicción', x => hEsc(x.region || x.pais || 'Sin dato'))}
            ${row('Actividad declarada', x => hEsc(x.actividad || 'Sin descripción'))}
            ${row('Contrataciones públicas', x => String(x.contrataciones_publicas.length))}
            ${row('Encuestas citadas en prensa', x => String((x.encuestas_prensa || []).length))}
            ${row('Cifras institucionales', x => String(x.cifras_institucionales.length))}
            ${row('Noticias periodísticas', x => String(x.noticias_periodisticas.length))}
            ${row('Tipos de respaldo', x => x.tipos_respaldo.map(badgeOrigen).join(' ') || 'Sin respaldo asignado')}
          </tbody>
        </table></div>`;
      }
    }

    setTimeout(() => {
      const kSel = Q('#cmp-kind');
      const goBtn = Q('#cmp-apply');
      if (kSel) {
        kSel.addEventListener('change', () => {
          CMP_ST.kind = kSel.value;
          CMP_ST.ids = [];
          route();
        });
      }
      const tdSel = Q('#cmp-tdim');
      if (tdSel) tdSel.addEventListener('change', () => { CMP_ST.tDim = tdSel.value; route(); });
      const winGo = Q('#cmp-win-go');
      if (winGo) {
        winGo.addEventListener('click', () => {
          const x1 = Q('#cmp-p1a'), x2 = Q('#cmp-p1b'), x3 = Q('#cmp-p2a'), x4 = Q('#cmp-p2b');
          if (x1) CMP_ST.p1a = x1.value;
          if (x2) CMP_ST.p1b = x2.value;
          if (x3) CMP_ST.p2a = x3.value;
          if (x4) CMP_ST.p2b = x4.value;
          route();
        });
      }
      if (goBtn) {
        goBtn.addEventListener('click', () => {
          if (CMP_ST.kind === 'temporal') {
            const tq = Q('#cmp-tq'), tc = Q('#cmp-tcorte');
            if (tq) CMP_ST.tQ = tq.value;
            if (tc) CMP_ST.tCorte = tc.value;
            location.hash = '#/comparar/temporal:' + encodeURIComponent(CMP_ST.tDim);
            route();
            return;
          }
          const picked = QA('.cmp-slot').map(s => s.value).filter(Boolean);
          const d1 = Q('#cmp-d1'), d2 = Q('#cmp-d2');
          if (d1) CMP_ST.desde = d1.value;
          if (d2) CMP_ST.hasta = d2.value;
          CMP_ST.ids = Array.from(new Set(picked));
          location.hash = '#/comparar/' + CMP_ST.kind + ':' + encodeURIComponent(CMP_ST.ids.join(','));
        });
      }
    }, 0);

    const slots = CMP_ST.kind === 'temporal'
      ? `<select id="cmp-tdim" aria-label="Dimensión temporal">
          <option value="autoridades"${CMP_ST.tDim === 'autoridades' ? ' selected' : ''}>Autoridades y gabinete</option>
          <option value="organismos"${CMP_ST.tDim === 'organismos' ? ' selected' : ''}>Organismos e instituciones</option>
          <option value="legislativo"${CMP_ST.tDim === 'legislativo' ? ' selected' : ''}>Actividad legislativa y proyectos</option>
          <option value="contrataciones"${CMP_ST.tDim === 'contrataciones' ? ' selected' : ''}>Contrataciones (CKAN y Boletín)</option>
          <option value="presupuestos"${CMP_ST.tDim === 'presupuestos' ? ' selected' : ''}>Obras y presupuestos por período</option>
          <option value="documentos"${CMP_ST.tDim === 'documentos' ? ' selected' : ''}>Documentos y publicaciones oficiales</option>
          <option value="electoral"${CMP_ST.tDim === 'electoral' ? ' selected' : ''}>Escenario electoral y resultados</option>
        </select>
        <input type="search" id="cmp-tq" value="${hEsc(CMP_ST.tQ)}" placeholder="Filtrar organismo, tema o palabra…" aria-label="Filtro temporal">
        <label class="meta">Corte <input type="date" id="cmp-tcorte" value="${hEsc(CMP_ST.tCorte)}"></label>`
      : [0, 1, 2].map(i => `<select class="cmp-slot" aria-label="Elemento ${i + 1}"><option value="">${i < 2 ? '(Elegir elemento)' : '(Opcional 3°)'}</option>${opts.map(o => `<option value="${hEsc(o.id)}"${CMP_ST.ids[i] === o.id ? ' selected' : ''}>${hEsc(o.label.slice(0, 95))}</option>`).join('')}</select>`).join('');

    return `<h2 class="sec">Comparador comparativo de trayectorias, entidades y períodos</h2>
      <p class="lede">Compará lado a lado personas, cronologías, licitaciones, organizaciones o variaciones temporales entre períodos usando únicamente datos verificables de NEWAR. Distingue fecha del hecho, publicación y detección, señala lo que falta y nunca asigna rankings ni puntajes arbitrarios.</p>
      <div class="ctl">
        <select id="cmp-kind" aria-label="Tipo de comparación">
          <option value="persona"${CMP_ST.kind === 'persona' ? ' selected' : ''}>Personas (trayectorias y datos)</option>
          <option value="cronologia"${CMP_ST.kind === 'cronologia' ? ' selected' : ''}>Líneas de tiempo comparativas</option>
          <option value="licitacion"${CMP_ST.kind === 'licitacion' ? ' selected' : ''}>Licitaciones y contrataciones</option>
          <option value="organizacion"${CMP_ST.kind === 'organizacion' ? ' selected' : ''}>Organizaciones y consultoras</option>
          <option value="temporal"${CMP_ST.kind === 'temporal' ? ' selected' : ''}>Comparación temporal entre períodos</option>
        </select>
        ${slots}
      </div>
      ${CMP_ST.kind === 'cronologia' ? `<div class="ctl"><label class="meta">Desde <input type="date" id="cmp-d1" value="${hEsc(CMP_ST.desde)}"></label><label class="meta">Hasta <input type="date" id="cmp-d2" value="${hEsc(CMP_ST.hasta)}"></label><button type="button" id="cmp-apply" class="on">Comparar</button></div>` : `<div class="ctl"><button type="button" id="cmp-apply" class="on">Comparar</button></div>`}
      ${tableHtml || '<div class="traz-empty">Seleccioná al menos dos entidades para comparar.</div>'}`;
  };

  /* ---------- 5) VISOR INTEGRADO DE DOCUMENTOS Y PDF (#/documento y #/documento/<id>) ---------- */
  const DOC_ST = { q: '', tipo: '', estado: '', inDocQ: '', zoom: 100 };

  const highlightEsc = (text, q) => {
    const raw = String(text || '');
    const fq = CORE.foldTxt(q).trim();
    if (!fq) return hEsc(raw);
    const fraw = CORE.foldTxt(raw);
    let out = '';
    let idx = 0;
    let pos = fraw.indexOf(fq, idx);
    while (pos >= 0 && pos < raw.length) {
      out += hEsc(raw.slice(idx, pos)) + '<mark>' + hEsc(raw.slice(pos, pos + fq.length)) + '</mark>';
      idx = pos + fq.length;
      pos = fraw.indexOf(fq, idx);
    }
    out += hEsc(raw.slice(idx));
    return out;
  };

  const renderDocViewer = docId => {
    const cat = getDocCat();
    const doc = cat.byId[docId] || cat.byId['of:' + docId] || cat.byId['odd:' + docId];
    if (!doc) {
      return `<p><a href="#/documento">← Volver al catálogo documental</a></p><h2 class="sec">Documento no encontrado</h2><div class="traz-empty">No se encontró el documento <code>${hEsc(docId)}</code> en las colecciones cargadas.</div>`;
    }

    const searchRes = DOC_ST.inDocQ ? CORE.searchDocumentText(doc, DOC_ST.inDocQ) : null;
    const persLinks = (doc.personas_refs || []).map(pid => (typeof byId !== 'undefined' && byId[pid])
      ? `<a class="pill pol" href="#/persona/${encodeURIComponent(pid)}">${hEsc(byId[pid].nombre)}</a>`
      : `<span class="pill">${hEsc(pid)}</span>`).join(' ');
    const isProc = doc.raw && CORE.isProcurementRecord(doc.raw);

    const estadoBadge = doc.estado_lectura === 'texto_extraido'
      ? '<span class="tag vigente">Texto extraído disponible</span>'
      : (doc.estado_lectura === 'bloqueado_o_inaccesible'
        ? '<span class="tag traz-bloq">Fuente bloqueada / inaccesible</span>'
        : (doc.estado_lectura === 'sin_texto_extraible'
          ? '<span class="tag warnc">PDF sin texto extraíble / requiere OCR</span>'
          : '<span class="tag">Metadatos indexados</span>'));

    setTimeout(() => {
      const iq = Q('#e10-doc-q');
      const zMinus = Q('#e10-doc-zm');
      const zPlus = Q('#e10-doc-zp');
      const zReset = Q('#e10-doc-zr');
      const cpBtn = Q('#e10-doc-copy');
      const bodyEl = Q('#e10-doc-sections');
      const hitEl = Q('#e10-doc-hits');

      const paintSections = () => {
        if (!bodyEl) return;
        const sr = DOC_ST.inDocQ ? CORE.searchDocumentText(doc, DOC_ST.inDocQ) : null;
        if (hitEl) {
          hitEl.textContent = DOC_ST.inDocQ
            ? `${sr.totalMatches} coincidencia(s) dentro del texto disponible.`
            : `${doc.secciones.length} sección(es) indexada(s).`;
        }
        bodyEl.style.fontSize = DOC_ST.zoom + '%';
        if (!doc.secciones.length) {
          bodyEl.innerHTML = `<div class="traz-empty"><b>Este documento no cuenta con texto extraído almacenado en el navegador.</b><br>${doc.pdf_leido === false ? `Motivo registrado: <code>${hEsc(doc.pdf_motivo || 'PDF escaneado o inaccesible')}</code>. ` : ''}${doc.estado_disponibilidad !== 'disponible' ? 'El sitio de origen presentó restricción o bloqueo de acceso automático. ' : ''}Podés consultar los metadatos y abrir la fuente oficial original desde el enlace superior sin generar errores de consola.</div>`;
          return;
        }
        bodyEl.innerHTML = doc.secciones.map((sec, idx) => `<div class="e10-doc-sec" id="doc-sec-${idx}">
          <div class="meta"><b>${hEsc(sec.etiqueta)}</b>${sec.pagina ? ` · Pág. ${sec.pagina}` : ''}</div>
          <div style="margin-top:.35rem">${highlightEsc(sec.texto, DOC_ST.inDocQ)}</div>
        </div>`).join('');
      };

      if (iq) iq.addEventListener('input', () => { DOC_ST.inDocQ = iq.value; paintSections(); });
      if (zMinus) zMinus.addEventListener('click', () => { DOC_ST.zoom = Math.max(80, DOC_ST.zoom - 10); paintSections(); });
      if (zPlus) zPlus.addEventListener('click', () => { DOC_ST.zoom = Math.min(160, DOC_ST.zoom + 10); paintSections(); });
      if (zReset) zReset.addEventListener('click', () => { DOC_ST.zoom = 100; paintSections(); });
      if (cpBtn) {
        cpBtn.addEventListener('click', async () => {
          const fullTxt = doc.titulo + '\n\n' + doc.secciones.map(s => s.etiqueta + ':\n' + s.texto).join('\n\n');
          try {
            await navigator.clipboard.writeText(fullTxt);
            cpBtn.textContent = '✓ Copiado';
          } catch (_) {
            cpBtn.textContent = 'No disponible';
          }
        });
      }
      paintSections();
    }, 0);

    const trIdx = getTrace();
    const trDocInfo = doc.trace_doc_id && trIdx && trIdx.docById ? trIdx.docById[doc.trace_doc_id] : null;
    const trChainInfo = doc.trace_doc_id && trIdx && trIdx.chainByDocId ? trIdx.chainByDocId[doc.trace_doc_id] : null;
    const relDocs = typeof CORE.findRelatedDocuments === 'function'
      ? CORE.findRelatedDocuments(doc, cat, trIdx)
      : [];
    const expChips = (doc.expedientes_detectados || []).slice(0, 8).map(e => `<code>Exp. ${hEsc(e)}</code>`).join(' · ');
    const normChips = (doc.normas_detectadas || []).slice(0, 8).map(n => `<code>${hEsc(n)}</code>`).join(' · ');

    return `<p><a href="#/documento">← Volver al visor y catálogo documental</a></p>
      <div class="e10-doc-box">
        <div class="traz-ficha-head">
          <div>
            <div class="meta"><span class="tag ind">${hEsc(doc.formato)}</span> ${estadoBadge}${doc.paginas_leidas ? ` <span class="tag">${doc.paginas_leidas} pág(s).</span>` : ''}${doc.es_archivo ? ' <span class="tag traz-hist">Archivo histórico</span>' : ''}</div>
            <h2 class="sec" style="margin:.35rem 0">${hEsc(doc.titulo)}</h2>
          </div>
          <div class="e10-chip-row">
            ${addDosBtn('documento', { doc_id: doc.doc_id, titulo: doc.titulo, fecha: doc.fecha_publicacion || doc.fecha_observacion || '', url: doc.url_original || '', href: '#/documento/' + encodeURIComponent(doc.doc_id) }, '📁 A dossier')}
            ${doc.trace_doc_id ? `<a class="e10-btn" href="#/trazabilidad/${encodeURIComponent(doc.trace_doc_id)}">Cadena de trazabilidad</a>` : ''}
            ${isProc && doc.raw && doc.raw.id ? `<a class="e10-btn" href="#/licitaciones/${encodeURIComponent(doc.raw.id)}">Ver ficha licitación</a>` : ''}
            ${doc.url_original ? `<a class="e10-btn on" href="${hUrl(doc.url_original)}" target="_blank" rel="noopener noreferrer">Abrir original ↗</a>` : ''}
          </div>
        </div>

        <dl class="traz-kv">
          <div><dt>Identificador</dt><dd><code>${hEsc(doc.doc_id)}</code></dd></div>
          <div><dt>Organismo emisor</dt><dd>${hEsc(doc.organismo || 'Sin dato')}</dd></div>
          <div><dt>Jurisdicción / Tipo</dt><dd>${hEsc([doc.jurisdiccion, doc.tipo_documental].filter(Boolean).join(' · '))}</dd></div>
          <div><dt>Fuente catalogada</dt><dd>${doc.fuente_id ? `<a href="#/fuentes/${encodeURIComponent(doc.fuente_id)}"><code>${hEsc(doc.fuente_id)}</code></a>` : 'Sin fuente catalogada'}${doc.confiabilidad_documental ? ' (conf. ' + hEsc(doc.confiabilidad_documental) + ')' : ''}</dd></div>
          <div><dt>Fecha de publicación</dt><dd>${doc.fecha_publicacion ? hEsc(fmtFecha(doc.fecha_publicacion)) : 'No declarada'}</dd></div>
          <div><dt>Recolección / obs. NEWAR</dt><dd>${doc.fecha_observacion ? hEsc(fmtFecha(doc.fecha_observacion)) : 'Sin dato'}</dd></div>
          <div><dt>Estado de verificación</dt><dd>${hEsc((trDocInfo && trDocInfo.estado_verificacion) || doc.estado_disponibilidad || doc.estado_lectura.replace(/_/g, ' '))}</dd></div>
          <div><dt>Páginas / fragmentos</dt><dd>${doc.paginas_leidas ? `${doc.paginas_leidas} pág. (${doc.secciones.length} bloque(s))` : `${doc.secciones.length} bloque(s) de metadatos`}</dd></div>
        </dl>
        ${trChainInfo && trChainInfo.hasContradiction ? `<p class="warn" role="note"><b>Contradicción registrada en trazabilidad:</b> Existen versiones o fuentes divergentes sobre este registro. <a href="#/trazabilidad/${encodeURIComponent(doc.trace_doc_id)}">Revisar cadena completa →</a></p>` : ''}
        ${doc.estado_lectura !== 'texto_extraido' ? `<p class="warn" role="note"><b>Accesibilidad de fuente:</b> Estado «${hEsc(doc.estado_lectura.replace(/_/g, ' '))}»${doc.pdf_motivo ? ' (' + hEsc(doc.pdf_motivo) + ')' : ''}. Verificá el documento original desde el organismo emisor.</p>` : ''}

        ${expChips ? `<p class="meta"><b>Expedientes detectados en el texto:</b> ${expChips}</p>` : ''}
        ${normChips ? `<p class="meta"><b>Normas citadas detectadas:</b> ${normChips}</p>` : ''}
        ${persLinks ? `<p><b>Personas vinculadas:</b> ${persLinks}</p>` : ''}

        <p class="note"><b>Consulta integrada sin descarga obligatoria:</b> NEWAR muestra aquí el texto y páginas extraídas disponibles en sus índices locales y ofrece acceso directo al documento oficial sin incrustar portales externos que bloquean <code>iframe</code>.</p>

        <div class="e10-doc-tb">
          <input type="search" id="e10-doc-q" value="${hEsc(DOC_ST.inDocQ)}" placeholder="Buscar texto dentro de este documento…" aria-label="Buscar dentro del documento" style="flex:1;min-width:12rem">
          <button type="button" class="e10-btn" id="e10-doc-zm" aria-label="Reducir texto">A-</button>
          <button type="button" class="e10-btn" id="e10-doc-zr" aria-label="Restablecer tamaño">A</button>
          <button type="button" class="e10-btn" id="e10-doc-zp" aria-label="Ampliar texto">A+</button>
          <button type="button" class="e10-btn" id="e10-doc-copy">Copiar extracto</button>
        </div>
        <p class="meta" id="e10-doc-hits" role="status">${searchRes ? `${searchRes.totalMatches} coincidencia(s).` : ''}</p>
        <div id="e10-doc-sections"></div>
      </div>

      <section class="traz-sec" id="e10-doc-related" aria-label="Documentos y expedientes relacionados">
        <h3 class="sh">Documentos, expedientes y normas relacionados (${relDocs.length})</h3>
        <p class="note">Cruce calculado por expedientes compartidos, normas citadas, actores en común, organismo en ventana de ±45 días y cadenas de trazabilidad documental.</p>
        ${relDocs.length ? relDocs.map(rd => `<div class="row2"><div>
          <div class="nm"><a href="${hEsc(rd.href)}">${hEsc(rd.titulo)}</a></div>
          <div class="meta"><span class="tag ind">${hEsc(rd.nivel_respaldo.replace(/_/g, ' '))}</span> ${hEsc(rd.organismo || '—')}${rd.fecha_publicacion ? ' · ' + hEsc(fmtFecha(rd.fecha_publicacion)) : ''} · <i>${hEsc(rd.motivos.join(' · '))}</i>${rd.url ? ` · <a href="${hUrl(rd.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>
        </div><span class="tag">afin. ${rd.score}</span></div>`).join('') : '<p class="empty">No se detectaron otros documentos con expedientes, normas o actores compartidos en los índices cargados.</p>'}
      </section>`;
  };

  V.documento = docId => {
    if (docId) return renderDocViewer(docId);
    const cat = getDocCat();
    const paint = () => {
      const box = Q('#doc-cat-list');
      const cnt = Q('#doc-cat-cnt');
      if (!box) return;
      const filtered = cat.items.filter(d => {
        if (DOC_ST.estado && d.estado_lectura !== DOC_ST.estado) return false;
        if (DOC_ST.tipo && d.origen_coleccion !== DOC_ST.tipo) return false;
        if (DOC_ST.q) {
          const hay = [d.doc_id, d.titulo, d.organismo, d.secciones.map(s => s.texto).join(' ')].join(' ');
          if (!CORE.matchTextScore(DOC_ST.q, hay).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${filtered.length} documento(s) encontrado(s) de ${cat.stats.total} catalogados.`;
      box.innerHTML = filtered.slice(0, 60).map(d => `<div class="row2"><div>
        <div class="nm"><a href="#/documento/${encodeURIComponent(d.doc_id)}">${hEsc(d.titulo)}</a></div>
        <div class="meta"><code>${hEsc(d.doc_id)}</code> · ${hEsc(d.organismo || '—')} · ${hEsc(d.estado_lectura.replace(/_/g, ' '))}${d.paginas_leidas ? ` · ${d.paginas_leidas} pág.` : ''}</div>
      </div><a class="e10-btn" href="#/documento/${encodeURIComponent(d.doc_id)}">Abrir visor</a></div>`).join('') || '<div class="traz-empty">Ningún documento coincide con los filtros.</div>';
    };

    setTimeout(() => {
      const q = Q('#doc-cat-q'), t = Q('#doc-cat-tipo'), s = Q('#doc-cat-est');
      if (q) q.addEventListener('input', () => { DOC_ST.q = q.value; paint(); });
      if (t) t.addEventListener('change', () => { DOC_ST.tipo = t.value; paint(); });
      if (s) s.addEventListener('change', () => { DOC_ST.estado = s.value; paint(); });
      paint();
    }, 0);

    return `<h2 class="sec">Visor integrado y catálogo documental</h2>
      <p class="lede">Accedé a boletines oficiales, resoluciones, contrataciones y órdenes del día legislativas dentro de NEWAR. Indica honestamente cuando un PDF tiene texto extraído, requiere OCR o su fuente externa está bloqueada.</p>
      <div class="boxes">
        <div class="box"><b>${cat.stats.total}</b><span>Documentos únicos indexados</span></div>
        <div class="box"><b>${cat.stats.con_texto}</b><span>Con texto extraído</span></div>
        <div class="box"><b>${cat.stats.metadatos_parciales}</b><span>Metadatos indexados (sin extracto)</span></div>
        <div class="box"><b>${cat.stats.sin_texto_o_escaneados}</b><span>Sin texto extraíble / OCR</span></div>
        <div class="box"><b>${cat.stats.bloqueados}</b><span>Fuente bloqueada (${cat.stats.bloqueados})</span></div>
      </div>
      <p class="note"><b>Reconciliación exacta del catálogo:</b> ${cat.stats.entrada_bruta_total} registros brutos (${cat.stats.entrada_por_fuente.trazabilidad_documental} trazabilidad + ${cat.stats.entrada_por_fuente.oficiales} oficiales + ${cat.stats.entrada_por_fuente.oficiales_archivo} archivo + ${cat.stats.entrada_por_fuente.orden_del_dia} orden del día) − ${cat.stats.deduplicados_entrada} duplicados por ID/URL = <b>${cat.stats.total}</b> únicos (${cat.stats.byOrigen.trazabilidad_documental} trazabilidad + ${cat.stats.byOrigen.oficiales} oficiales + ${cat.stats.byOrigen.oficiales_archivo} archivo + ${cat.stats.byOrigen.orden_del_dia} orden del día). Estados de lectura: ${cat.stats.con_texto} + ${cat.stats.metadatos_parciales} + ${cat.stats.sin_texto_o_escaneados} + ${cat.stats.bloqueados} = ${cat.stats.con_texto + cat.stats.metadatos_parciales + cat.stats.sin_texto_o_escaneados + cat.stats.bloqueados}.</p>
      <div class="ctl">
        <input type="search" id="doc-cat-q" value="${hEsc(DOC_ST.q)}" placeholder="Buscar por título, organismo o texto interno del PDF…" aria-label="Buscar documentos">
        <select id="doc-cat-tipo" aria-label="Colección">
          <option value="">Todas las colecciones</option>
          <option value="trazabilidad_documental"${DOC_ST.tipo === 'trazabilidad_documental' ? ' selected' : ''}>Trazabilidad documental (${cat.stats.byOrigen.trazabilidad_documental})</option>
          <option value="oficiales"${DOC_ST.tipo === 'oficiales' ? ' selected' : ''}>Oficiales recientes (${cat.stats.byOrigen.oficiales})</option>
          <option value="oficiales_archivo"${DOC_ST.tipo === 'oficiales_archivo' ? ' selected' : ''}>Oficiales archivo histórico (${cat.stats.byOrigen.oficiales_archivo})</option>
          <option value="orden_del_dia"${DOC_ST.tipo === 'orden_del_dia' ? ' selected' : ''}>Órdenes del día legislativas (${cat.stats.byOrigen.orden_del_dia})</option>
        </select>
        <select id="doc-cat-est" aria-label="Estado de lectura">
          <option value="">Cualquier estado de lectura</option>
          <option value="texto_extraido"${DOC_ST.estado === 'texto_extraido' ? ' selected' : ''}>Con texto extraído (${cat.stats.con_texto})</option>
          <option value="metadatos_parciales"${DOC_ST.estado === 'metadatos_parciales' ? ' selected' : ''}>Metadatos indexados (${cat.stats.metadatos_parciales})</option>
          <option value="sin_texto_extraible"${DOC_ST.estado === 'sin_texto_extraible' ? ' selected' : ''}>Sin texto extraíble / OCR (${cat.stats.sin_texto_o_escaneados})</option>
          <option value="bloqueado_o_inaccesible"${DOC_ST.estado === 'bloqueado_o_inaccesible' ? ' selected' : ''}>Fuente bloqueada (${cat.stats.bloqueados})</option>
        </select>
      </div>
      <p class="note" id="doc-cat-cnt" role="status"></p>
      <div id="doc-cat-list"></div>`;
  };

  /* ---------- 6) BUSCADOR INTEGRAL EXPANDIDO (V.buscar + #gs) ---------- */
  const BUS10 = { tab: 'todo', hist: true, exact: false, ambito: '', desde: '', hasta: '' };
  const origBuscar2 = V.buscar;

  V.buscar = function (raw) {
    const html = origBuscar2.apply(this, arguments);
    raw = (raw || '').trim();
    if (!raw) {
      const ejExtra = ['Adjudicación Simple', 'Municipalidad de la Ciudad de Salta', 'Obras públicas', 'Reservas', 'Zuban', 'Corte Suprema', '2027', 'DOC-OF-BO-SALTA-22322', 'Rosario de la Frontera'];
      const extraBlock = `<p class="note"><b>Explorador integral NEWAR (16 colecciones):</b> también podés buscar contrataciones CKAN, obras públicas de Salta, series BCRA, licitaciones, consultoras, PDFs indexados, elecciones y registros judiciales: ${ejExtra.map(x => `<a class="pill" href="#/buscar/${encodeURIComponent(x)}">${hEsc(x)}</a>`).join(' ')}</p>`;
      return html + extraBlock;
    }

    const tr = getTrace();
    const res = CORE.unifiedSearch(raw, {
      personas: typeof personas !== 'undefined' ? personas : [],
      fuentesIndex: S.fidx,
      trazabilidad: S.tdoc,
      traceIndex: tr,
      oficiales: (S.of && S.of.items) || [],
      oficialesArchivo: (S.ofa && S.ofa.items) || [],
      sesiones: (S.odd && S.odd.items) || [],
      eventos: (S.ev && S.ev.events) || [],
      menciones: typeof MEN !== 'undefined' ? MEN : [],
      curriculums: S.cur,
      elecciones: S.elec,
      eleccionesNoticias: S.elnot,
      judicial: S.jud,
      autoridades: S.aut,
      noticias: S.news || [],
      consultoras: S.con,
      consultorasNews: S.conw,
      encuestas: S.en,
      saltaCkan: S.sck,
      obrasSalta: S.obr,
      bcraOficial: S.bcra,
      indecSalta: S.ind,
      documentCatalog: getDocCat(),
      procurementIndex: getProc(),
      organizationsIndex: getOrgs()
    }, {
      limit: 30,
      includeHistoric: BUS10.hist,
      exactOnly: BUS10.exact,
      ambito: BUS10.ambito,
      desde: BUS10.desde,
      hasta: BUS10.hasta
    });

    const cats = [
      ['todo', 'Todo', res.total],
      ['personas', 'Personas', res.counts.personas || 0],
      ['licitaciones', 'Boletín Licitaciones', res.counts.licitaciones || 0],
      ['ckanContrataciones', 'CKAN Contrataciones', res.counts.ckanContrataciones || 0],
      ['obras', 'Obras públicas', res.counts.obras || 0],
      ['bcra', 'BCRA y FX', res.counts.bcra || 0],
      ['organizaciones', 'Organizaciones', res.counts.organizaciones || 0],
      ['documentos', 'Documentos y PDF', res.counts.documentos || 0],
      ['elecciones', 'Elecciones', res.counts.elecciones || 0],
      ['judicial', 'Judicial', res.counts.judicial || 0],
      ['municipios', 'Municipios', res.counts.municipios || 0],
      ['fuentes', 'Fuentes', res.counts.fuentes || 0],
      ['noticias', 'Noticias', res.counts.noticias || 0],
      ['afirmaciones', 'Trazabilidad', res.counts.afirmaciones || 0],
      ['eventos', 'Eventos', res.counts.eventos || 0],
      ['indicadores', 'Indicadores', res.counts.indicadores || 0]
    ];
    if (!cats.some(c => c[0] === BUS10.tab)) BUS10.tab = 'todo';

    const renderRes = () => {
      const box = Q('#e10-bus-body');
      if (!box) return;
      const show = k => BUS10.tab === 'todo' || BUS10.tab === k;
      const pills = `<div class="traz-pills" role="tablist">${cats.map(([k, l, n]) => `<button type="button" role="tab" class="traz-tab${BUS10.tab === k ? ' on' : ''}" data-e10-btab="${hEsc(k)}">${hEsc(l)} (${n})</button>`).join('')}</div>`;
      if (res.total === 0) {
        box.innerHTML = `${pills}<div class="traz-empty"><b>Sin resultados verificados para «${hEsc(raw)}».</b> NEWAR no inventa coincidencias ni completa información faltante.</div>`;
        return;
      }

      const row = (x, badgeHtml) => `<div class="row2"><div><div class="nm"><a href="${hEsc(x.href)}">${hEsc(x.title)}</a>${badgeHtml || ''}</div><div class="meta">${hEsc(x.subtitle || '')}${x.matchReason ? ' · <i>' + hEsc(x.matchReason) + '</i>' : ''}${x.fuente_id ? ' · <code>' + hEsc(x.fuente_id) + '</code>' : ''}${x.url ? ` · <a href="${hUrl(x.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>${x.matchSnippet ? `<div class="e10-snippet">${hEsc(x.matchSnippet)}</div>` : ''}</div><span class="tag">${hEsc(x.matchKind)}</span></div>`;

      let sHtml = pills;
      const sec = (k, title, list, limitTodo, badgeFn) => {
        if (!show(k) || !list.length) return;
        const lim = BUS10.tab === k ? 30 : limitTodo;
        sHtml += `<h3 class="sh">${hEsc(title)} (${res.counts[k] || list.length})</h3>` + list.slice(0, lim).map(x => row(x, badgeFn ? badgeFn(x) : '')).join('');
      };

      sec('personas', 'Personas', res.personas, 5, x => x.homonimo ? ' <span class="flag">Homónimo separado</span>' : '');
      sec('licitaciones', 'Licitaciones y contrataciones (Boletín Oficial)', res.licitaciones, 5);
      sec('ckanContrataciones', 'Contrataciones públicas CKAN de Salta', res.ckanContrataciones, 5);
      sec('obras', 'Obras públicas georreferenciadas (CKAN Salta)', res.obras, 5);
      sec('bcra', 'BCRA: variables monetarias y cotizaciones oficiales', res.bcra, 5);
      sec('organizaciones', 'Empresas, consultoras y organismos', res.organizaciones, 5);
      sec('documentos', 'Documentos y PDF indexados', res.documentos, 6, x => x.texto_extraible ? ' <span class="tag vigente">Texto extraído</span>' : '');
      sec('elecciones', 'Elecciones y cobertura electoral', res.elecciones, 5);
      sec('judicial', 'Información judicial y autoridades', res.judicial, 5);
      sec('municipios', 'Municipios de Salta', res.municipios, 5);
      sec('fuentes', 'Fuentes oficiales catalogadas', res.fuentes, 5);
      sec('noticias', 'Noticias periodísticas (no equivalen a documento oficial)', res.noticias, 6);
      sec('afirmaciones', 'Afirmaciones y trazabilidad', res.afirmaciones, 4);
      sec('eventos', 'Eventos conectados', res.eventos, 4);
      sec('indicadores', 'Indicadores estadísticos', res.indicadores, 4);

      if (!sHtml.includes('class="row2"')) {
        sHtml += '<div class="traz-empty">No hay resultados en esta pestaña. Seleccioná «Todo».</div>';
      }
      box.innerHTML = sHtml;
    };

    const panel = `<section class="traz-sec" id="e10-bus-panel" aria-label="Búsqueda integral en todas las colecciones de NEWAR">
      <div class="traz-ficha-head">
        <h3 class="sh" style="margin:0">Buscador integral multi-colección (${res.total} resultados)</h3>
        <div class="e10-chip-row">${followBtn('busqueda', raw, 'Búsqueda: ' + raw, '#/buscar/' + encodeURIComponent(raw))}</div>
      </div>
      <div class="ctl" style="margin-top:.5rem">
        <select id="e10-b-amb" aria-label="Ámbito">
          <option value="">Todo ámbito</option>
          <option value="salta"${BUS10.ambito === 'salta' ? ' selected' : ''}>Salta</option>
          <option value="nacional"${BUS10.ambito === 'nacional' ? ' selected' : ''}>Nacional</option>
        </select>
        <label class="meta">Desde <input type="date" id="e10-b-d1" value="${hEsc(BUS10.desde)}"></label>
        <label class="meta">Hasta <input type="date" id="e10-b-d2" value="${hEsc(BUS10.hasta)}"></label>
        <label class="chk"><input type="checkbox" id="e10-b-ex"${BUS10.exact ? ' checked' : ''}> Solo coincidencia exacta</label>
        <label class="chk"><input type="checkbox" id="e10-b-hist"${BUS10.hist ? ' checked' : ''}> Incluir históricos</label>
      </div>
      <div id="e10-bus-body"></div>
    </section>`;

    setTimeout(() => {
      const box = Q('#e10-bus-body');
      if (box) {
        box.addEventListener('click', e => {
          const tab = e.target.closest && e.target.closest('[data-e10-btab]');
          if (!tab) return;
          BUS10.tab = tab.dataset.e10Btab;
          renderRes();
        });
      }
      const wire = (sel, key, prop) => {
        const el = Q(sel);
        if (el) el.addEventListener('change', () => { BUS10[key] = el[prop]; route(); });
      };
      wire('#e10-b-amb', 'ambito', 'value');
      wire('#e10-b-d1', 'desde', 'value');
      wire('#e10-b-d2', 'hasta', 'value');
      wire('#e10-b-ex', 'exact', 'checked');
      wire('#e10-b-hist', 'hist', 'checked');
      renderRes();
    }, 0);

    // Reemplaza la sección anterior si existe para evitar duplicar paneles en pantalla
    const oldMarker = '<section class="traz-sec" id="traz-unified-search"';
    if (html.includes(oldMarker)) {
      const start = html.indexOf(oldMarker);
      const endTag = '</section>';
      const end = html.indexOf(endTag, start);
      if (end > start) {
        return html.slice(0, start) + panel + html.slice(end + endTag.length);
      }
    }
    return panel + html;
  };

  /* ---------- 7) MAPA TERRITORIAL Y CAPAS GEOESPACIALES INTEGRADOS (#/mapa) ---------- */
  const MAP_LAYER_ST = { activeLayer: 'todas' };
  const origMapa2 = V.mapa;
  V.mapa = function (id, id2) {
    let html = origMapa2.apply(this, arguments);
    const sel = typeof MAPA !== 'undefined' ? MAPA.sel : '';

    const paintGeoLayers = () => {
      const box = Q('#e10-mapa-capas');
      if (!box) return;
      const oMod = ONTO();
      const ds = buildCoreDatasets();
      const geoL = (oMod && typeof oMod.buildGeospatialLayers === 'function') ? oMod.buildGeospatialLayers(ds) : null;
      if (!geoL) { box.innerHTML = ''; return; }
      const deptos = Object.values(geoL.departamentos || {});
      const actL = MAP_LAYER_ST.activeLayer || 'todas';

      // Proyección equirectangular simple de los 23 centroides Georef de Salta
      const validPts = deptos.filter(d => d.lat != null && d.lon != null);
      let svgMap = '';
      if (validPts.length) {
        const lons = validPts.map(d => d.lon), lats = validPts.map(d => d.lat);
        const minLo = Math.min.apply(null, lons) - 0.3, maxLo = Math.max.apply(null, lons) + 0.3;
        const minLa = Math.min.apply(null, lats) - 0.3, maxLa = Math.max.apply(null, lats) + 0.3;
        const w = 520, h = 280;
        const px = lo => ((lo - minLo) / ((maxLo - minLo) || 1)) * (w - 40) + 20;
        const py = la => h - (((la - minLa) / ((maxLa - minLa) || 1)) * (h - 40) + 20);
        const selFold = sel ? CORE.foldTxt((typeof MAPA_POS !== 'undefined' && MAPA_POS[sel]) ? MAPA_POS[sel][2] : sel) : '';
        const circles = validPts.map(d => {
          const cx = px(d.lon), cy = py(d.lat);
          const isSel = selFold && CORE.foldTxt(d.nombre).includes(selFold);
          const obN = d.obras ? Number(d.obras.total_obras || 0) : 0;
          const r = Math.min(18, Math.max(5, actL === 'obras' ? (4 + Math.sqrt(obN) * 0.5) : (actL === 'prestamos' && d.prestamos_bcra ? 11 : 7)));
          const col = isSel ? 'var(--clay)' : (actL === 'prestamos' && d.prestamos_bcra ? 'var(--pos)' : (d.agua_localidades.length ? 'var(--indigo)' : 'var(--soft)'));
          return `<g data-geo-depto="${hEsc(d.nombre)}">
            <circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${col}" stroke="var(--ink)" stroke-width="${isSel ? 2.2 : 1}" opacity="0.86"><title>${hEsc(d.nombre)}: ${d.municipios.length} munis · ${obN} obras · ${d.agua_localidades.length} loc. agua/cloacas</title></circle>
            <text x="${cx.toFixed(1)}" y="${(cy - r - 3).toFixed(1)}" text-anchor="middle" font-size="9.5" fill="var(--ink)">${hEsc(d.nombre.slice(0, 14))}</text>
          </g>`;
        }).join('');
        svgMap = `<div class="e10-graph-wrap" style="margin:.55rem 0"><svg viewBox="0 0 ${w} ${h}" class="e10-graph-svg" style="max-height:290px" role="img" aria-label="Centroides Georef AR de los 23 departamentos de Salta">${circles}</svg></div>`;
      }

      const selFold = sel ? CORE.foldTxt((typeof MAPA_POS !== 'undefined' && MAPA_POS[sel]) ? MAPA_POS[sel][2] : sel) : '';
      const selDep = selFold ? deptos.find(d => CORE.foldTxt(d.nombre) === selFold || CORE.foldTxt(d.nombre).includes(selFold)) : null;

      const sMod = ESTAT();
      const statIdx = sMod ? getStatIndex() : null;
      const statLayers = (sMod && statIdx) ? sMod.buildStatisticalMapLayers(statIdx, MAP_LAYER_ST.statLayer || 'poblacion') : null;
      const isStatLayer = MAP_LAYER_ST.activeLayer === 'estadistica';

      box.innerHTML = `<section class="e10-card" style="margin:.8rem 0" aria-label="Capas geoespaciales verificadas de Salta">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">Inteligencia Geoespacial por Capas (${deptos.length} departamentos · ${geoL.municipios.length} municipios · ${geoL.localidades.length} localidades Georef)</h3>
          <div class="e10-chip-row">
            <button type="button" class="e10-btn${actL === 'todas' ? ' on' : ''}" data-geo-layer="todas">Todas las capas</button>
            <button type="button" class="e10-btn${actL === 'georef' ? ' on' : ''}" data-geo-layer="georef">Georef IGN</button>
            <button type="button" class="e10-btn${actL === 'obras' ? ' on' : ''}" data-geo-layer="obras">Obras públicas</button>
            <button type="button" class="e10-btn${actL === 'prestamos' ? ' on' : ''}" data-geo-layer="prestamos">Préstamos BCRA</button>
            <button type="button" class="e10-btn${actL === 'agua' ? ' on' : ''}" data-geo-layer="agua">Agua y cloacas</button>
            ${statLayers ? `<button type="button" class="e10-btn${isStatLayer ? ' on' : ''}" data-geo-layer="estadistica">Capas estadísticas (7)</button>` : ''}
          </div>
        </div>
        <div class="e10-est-meta">${geoL.fuentes_capas.map(fc => `<b>${hEsc(fc.label)}:</b> ${fc.registros} reg. (${hEsc(fc.fuente)}${fc.fecha ? ' · ' + hEsc(fmtFecha(fc.fecha)) : ''})`).join(' · ')}</div>
        ${svgMap}
        ${(isStatLayer && statLayers) ? `<div class="e10-card" style="margin:.6rem 0;border-color:var(--indigo)">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Capas Estadísticas Departamentales — ${hEsc(statLayers.capa.label)} (${hEsc(statLayers.capa.unidad)})</h4>
            <select id="e10-mapa-stat-sel" aria-label="Capa estadística territorial">
              ${statLayers.catalogo_capas.map(c => `<option value="${hEsc(c.id)}"${c.id === statLayers.capa.id ? ' selected' : ''}>${hEsc(c.label)} (${hEsc(c.unidad)})</option>`).join('')}
            </select>
          </div>
          <p class="note">${hEsc(statLayers.aviso_coordenadas)} · <a href="#/estadisticas">Abrir comparador completo en #/estadisticas →</a></p>
          <div class="e10-dos-grid">${statLayers.departamentos.slice(0, 12).map((dp, idxR) => `<div class="row2"><span><b>#${idxR + 1} ${hEsc(dp.nombre)}</b></span><span class="e10-est-num">${dp.valor_capa != null ? hEsc(sMod.fmtNum(dp.valor_capa)) + ' ' + hEsc(statLayers.capa.unidad) : 'Sin desglose'}</span></div>`).join('')}</div>
        </div>` : ''}
        ${selDep ? `<div class="e10-card" style="margin:.5rem 0">
          <h4>Capa departamental: ${hEsc(selDep.nombre)} <span class="meta">(ID INDEC ${hEsc(selDep.id)} · ${selDep.superficie_km2 ? selDep.superficie_km2.toLocaleString('es-AR') + ' km²' : 'sup. s/d'})</span></h4>
          <p class="meta"><b>Coordenadas Georef:</b> ${selDep.lat}, ${selDep.lon} · <b>Municipios con normativa (${selDep.normativa_municipios.length}):</b> ${selDep.normativa_municipios.map(n => hEsc(n.municipio) + ' (' + hEsc(n.norma) + ')').join(' · ') || 'Sin registro'}</p>
          ${selDep.prestamos_bcra ? `<p class="meta"><b>Préstamos BCRA (${hEsc(fmtFecha(selDep.prestamos_bcra.fecha_corte))}):</b> Total $${Number(selDep.prestamos_bcra.total_miles_ars || 0).toLocaleString('es-AR')} mil ARS (Sector privado MN $${Number(selDep.prestamos_bcra.privado_mn_miles_ars || 0).toLocaleString('es-AR')} mil).</p>` : '<p class="meta">Sin desglose departamental específico en corte BCRA resumido (agrupado en Resto o pendiente de desagregación).</p>'}
          ${selDep.agua_localidades.length ? `<div class="meta"><b>Agua corriente y cloacas (${selDep.agua_localidades.length} loc., Dic 2025):</b> ${selDep.agua_localidades.slice(0, 6).map(a => `${hEsc(a.localidad)}: ${a.total_agua ?? 's/d'} agua / ${a.total_cloaca ?? 's/d'} cloacas`).join(' · ')}</div>` : ''}
        </div>` : `<div class="e10-dos-grid">${deptos.filter(d => d.prestamos_bcra || d.agua_localidades.length || d.superficie_km2).slice(0, 9).map(d => `<div class="row2"><div><b>${hEsc(d.nombre)}</b><div class="meta">${d.superficie_km2 ? d.superficie_km2.toLocaleString('es-AR') + ' km² · ' : ''}${d.municipios.length} munis · ${d.agua_localidades.length} loc. agua${d.prestamos_bcra ? ' · BCRA $' + Number(d.prestamos_bcra.total_miles_ars || 0).toLocaleString('es-AR') + ' mil' : ''}</div></div></div>`).join('')}</div>`}
      </section>`;

      QA('[data-geo-layer]').forEach(btn => btn.addEventListener('click', () => {
        MAP_LAYER_ST.activeLayer = btn.dataset.geoLayer;
        paintGeoLayers();
      }));
      const stSel = Q('#e10-mapa-stat-sel');
      if (stSel) stSel.addEventListener('change', () => {
        MAP_LAYER_ST.statLayer = stSel.value;
        MAP_LAYER_ST.activeLayer = 'estadistica';
        paintGeoLayers();
      });
    };

    setTimeout(() => {
      need('sckexp', 'geoSal', 'obr', 'cen', 'estInt').then(paintGeoLayers).catch(paintGeoLayers);
    }, 0);

    const geoMount = '<div id="e10-mapa-capas"><p class="note" role="status">Cargando capas geoespaciales Georef, obras, BCRA y servicios…</p></div>';

    if (!sel) {
      const anchor = '<details class="fsrc">';
      return html.includes(anchor) ? html.replace(anchor, geoMount + anchor) : (html + geoMount);
    }

    const munis = window.NewarTrazabilidad ? window.NewarTrazabilidad.getMunis() : CORE.groupMunicipalitiesByDepto(S.fidx);
    const list = munis.byDepto[CORE.normDeptoKey(sel)] || [];
    if (!list.length) {
      const anchor = '<details class="fsrc">';
      return html.includes(anchor) ? html.replace(anchor, geoMount + anchor) : (html + geoMount);
    }

    const proc = getProc();
    const deptoFold = CORE.foldTxt((typeof MAPA_POS !== 'undefined' && MAPA_POS[sel]) ? MAPA_POS[sel][2] : sel);
    const matchedPers = (typeof personas !== 'undefined' ? personas : []).filter(p =>
      (p.cargos || []).some(c => CORE.foldTxt(c.lugar || '').includes(deptoFold))
    ).slice(0, 12);

    const obCruces = (S.obr && Array.isArray(S.obr.cruces_municipio_contratacion)) ? S.obr.cruces_municipio_contratacion : [];
    const extraMuniBlocks = list.map(m => {
      const mf = CORE.foldTxt(m.municipio);
      const mTenders = proc.items.filter(t => CORE.foldTxt(t.titulo + ' ' + t.organismo).includes(mf)).slice(0, 5);
      const mCruce = obCruces.find(c => CORE.foldTxt(c.municipio) === mf);
      const coverageMsg = m.hasEjecutivoPropio
        ? 'Cobertura ejecutiva propia verificada'
        : (m.soloHcdPropio
          ? 'Portal propio únicamente de Concejo Deliberante; ejecutivo cubierto por portal provincial centralizado'
          : (m.estado_digital === 'portal_provincial_centralizado'
            ? 'Cubierto únicamente por portal provincial centralizado (sin portal municipal propio)'
            : 'Sin portal web municipal propio verificado'));
      return `<div class="traz-mrow">
        <div class="traz-head">
          <b>${hEsc(m.municipio)}</b>
          ${followBtn('municipio', m.municipio_norm, m.municipio + ' (' + m.departamento + ')', '#/mapa/depto:' + encodeURIComponent(m.depto_key))}
        </div>
        <div class="meta">${hEsc(coverageMsg)}</div>
        ${mTenders.length ? `<div class="meta">Contrataciones en Boletín: ${mTenders.map(t => `<a href="#/licitaciones/${encodeURIComponent(t.id)}">${hEsc(t.numero_procedimiento || 'Ver licitación')}</a>`).join(' · ')}</div>` : '<div class="meta">Sin contrataciones municipales publicadas en Boletín Oficial actual.</div>'}
        ${mCruce ? `<div class="meta">Cruce Obras ↔ CKAN: <a href="#/licitaciones#lic-ckan">${mCruce.obras_en_municipio} obras · proc. muestra ${hEsc((mCruce.procedimientos_ckan_relacionados || []).join(', '))} →</a></div>` : ''}
      </div>`;
    }).join('');

    const deptQuotes = [];
    matchedPers.slice(0, 6).forEach(mp => {
      const pMens = (typeof PM !== 'undefined' && PM[mp.id]) ? PM[mp.id] : [];
      pMens.slice(0, 2).forEach(m => {
        if (m && m.title) deptQuotes.push({ nombre: mp.nombre, id: mp.id, titulo: m.title, quote: m.quote, link: m.link, fecha: m.published_iso });
      });
    });

    const extra = `<section class="traz-muni" aria-label="Cruce institucional y licitaciones del departamento">
      <h4 class="gh">Representantes, declaraciones, contrataciones y seguimiento territorial</h4>
      ${matchedPers.length ? `<p class="meta"><b>Autoridades vinculadas al departamento (${matchedPers.length}):</b> ${matchedPers.map(p => `<a href="#/persona/${encodeURIComponent(p.id)}">${hEsc(p.nombre)}</a> (${hEsc(p.cargo)})`).join(' · ')}</p>` : '<p class="meta">Sin autoridades departamentales asociadas en la nómina cargada.</p>'}
      ${deptQuotes.length ? `<div class="meta" style="margin:.4rem 0"><b>Actividad reciente de representantes del departamento:</b>${deptQuotes.slice(0, 4).map(dq => `<div class="meta">· <a href="#/persona/${encodeURIComponent(dq.id)}">${hEsc(dq.nombre)}</a>: ${dq.quote ? `«${hEsc(dq.quote)}» (` + hEsc(dq.titulo) + ')' : hEsc(dq.titulo)} ${dq.fecha ? '· ' + hEsc(fmtFecha(dq.fecha)) : ''}</div>`).join('')}</div>` : ''}
      ${extraMuniBlocks}
    </section>` + geoMount;

    const anchor = '<details class="fsrc">';
    if (html.includes(anchor)) return html.replace(anchor, extra + anchor);
    return html + extra;
  };

  /* ---------- 8) DOSSIERS PROFESIONALES, PERFIL CONCEPTUAL, INFORMES Y SEGUIMIENTOS ---------- */
  const DOS_PRO_KEY = 'newar_dossiers_pro_v1';
  const DOS_PROFILE_KEY = 'newar_perfil_uso_v1';
  const DOS_ST = { filterEstado: 'activo', activeId: '', pickQ: '', relResults: null, relSeedLabel: '', preUpdateById: {} };
  const INFORMES_ST = {
    kind: 'institucional',
    target: '',
    desde: '',
    hasta: '',
    atlasSector: 'Minería y Recursos Críticos',
    atlasTerr: 'Salta',
    atlasQ: '',
    statQ: '',
    escenarioRaw: JSON.stringify({
      nombre: 'Escenario ejemplo (no predictivo)',
      bancas: 30,
      umbralPct: 3,
      votosEnBlanco: 0,
      incluirBlancoEnBase: false,
      listas: [
        { nombre: 'Lista A', votos: 120000 },
        { nombre: 'Lista B', votos: 90000 },
        { nombre: 'Lista C', votos: 60000 }
      ]
    }, null, 2)
  };

  const VALID_PERFILES_USO = ['NEWAR Ciudadano', 'NEWAR Professional', 'NEWAR Institutional', 'NEWAR Enterprise'];
  const getPerfilUso = () => {
    try {
      const v = localStorage.getItem(DOS_PROFILE_KEY);
      return VALID_PERFILES_USO.includes(v) ? v : 'NEWAR Professional';
    } catch (_) { return 'NEWAR Professional'; }
  };
  const setPerfilUso = val => {
    if (!VALID_PERFILES_USO.includes(val)) return getPerfilUso();
    try { localStorage.setItem(DOS_PROFILE_KEY, val); } catch (_) {}
    return val;
  };

  const loadDossiersPro = () => safeReadStoredArray(DOS_PRO_KEY, 'dossiers_pro').map(x => CORE.normalizeDossierPro(x));
  const saveDossiersPro = list => {
    if (!safeSetStorage(DOS_PRO_KEY, JSON.stringify(list))) return false;
    saveAutoBackup(list, null);
    return true;
  };

  const upsertDossierFromSeed = seed => {
    const list = loadDossiersPro();
    const norm = CORE.normalizeDossierPro(seed);
    const idx = list.findIndex(d => d.id === norm.id);
    if (idx >= 0) {
      list[idx] = norm;
    } else {
      list.unshift(norm);
    }
    DOS_ST.activeId = norm.id;
    DOS_ST.filterEstado = norm.estado || 'activo';
    saveDossiersPro(list);
    return norm;
  };

  const appendItemToDossier = (dossierId, kind, payload) => {
    let list = loadDossiersPro();
    let idx = dossierId ? list.findIndex(d => d.id === dossierId) : list.findIndex(d => d.estado === 'activo');
    if (idx < 0) {
      const fresh = CORE.normalizeDossierPro({
        titulo: (payload && (payload.label || payload.titulo)) ? ('Investigación: ' + String(payload.label || payload.titulo).slice(0, 60)) : 'Investigación en curso',
        estado: 'activo'
      });
      list.unshift(fresh);
      idx = 0;
    }
    let d = list[idx];
    const p = payload || {};
    if (kind === 'documento') {
      if (!d.documentos_vinculados.some(x => x.doc_id === p.doc_id)) {
        d.documentos_vinculados.push({ doc_id: p.doc_id || '', titulo: p.titulo || p.doc_id || 'Documento', fecha: p.fecha || '', url: p.url || '', href: p.href || '#/documento' });
        d = CORE.appendDossierRevision(d, 'documentos_vinculados', 'vinculacion_documento', p.titulo || p.doc_id || 'Documento');
      }
    } else if (kind === 'contratacion') {
      if (!d.contrataciones_vinculadas.some(x => x.id === p.id && x.titulo === p.titulo)) {
        d.contrataciones_vinculadas.push({ id: p.id || '', titulo: p.titulo || 'Contratación', organismo: p.organismo || '', monto: p.monto || '', fecha: p.fecha || '', url: p.url || '', href: p.href || '#/licitaciones' });
        d = CORE.appendDossierRevision(d, 'contrataciones_vinculadas', 'vinculacion_contratacion', p.titulo || p.id || 'Contratación');
      }
    } else if (kind === 'hecho') {
      d.hechos_comprobados.push({ texto: p.texto || '', fuente: p.fuente || 'NEWAR', fecha_publicacion: p.fecha_publicacion || '', url: p.url || '' });
      d = CORE.appendDossierRevision(d, 'hechos_comprobados', 'alta_hecho', String(p.texto || '').slice(0, 75));
    } else if (kind === 'declaracion') {
      d.declaraciones_atribuidas.push({ persona: p.persona || '', cita_exacta: p.cita_exacta || p.texto || '', medio: p.medio || '', fecha_publicacion: p.fecha_publicacion || '', literal: !!p.literal, url: p.url || '' });
      d = CORE.appendDossierRevision(d, 'declaraciones_atribuidas', 'alta_declaracion', String(p.cita_exacta || p.texto || '').slice(0, 75));
    } else if (kind === 'acontecimiento') {
      d.acontecimientos.push({ titulo: p.titulo || '', detalle: p.detalle || '', fecha: p.fecha || '', fuente: p.fuente || 'NEWAR', url: p.url || '' });
      d = CORE.appendDossierRevision(d, 'acontecimientos', 'alta_acontecimiento', String(p.titulo || '').slice(0, 75));
    } else {
      if (!d.entidades_documentadas.some(x => x.href === p.href && x.label === p.label)) {
        d.entidades_documentadas.push({ id: p.id || p.label || '', tipo: p.tipo || 'entidad', label: p.label || p.titulo || p.id || 'Entidad', href: p.href || '#/inicio', nota: p.nota || '' });
        d = CORE.appendDossierRevision(d, 'entidades_documentadas', 'vinculacion_entidad', p.label || p.titulo || 'Entidad');
      }
    }
    DOS_ST.activeId = d.id;
    list[idx] = d;
    saveDossiersPro(list);
    return d;
  };

  const saveDossiersProWithBackup = list => {
    const ok = saveDossiersPro(list);
    if (ok) saveAutoBackup(list, null);
    return ok;
  };

  const getLegacyWorkspaceState = () => ({
    dossiers_pro: loadDossiersPro(),
    seguimientos: getFollows(),
    dossiers_clasicos: safeReadStoredArray('newar_casos_v1', 'dossiers_clasicos'),
    seguimientos_clasicos: safeReadStoredArray('newar_sigue_v1', 'seguimientos_clasicos'),
    snapshots: getSnapshots()
  });

  const exportBundle = () => CORE.exportWorkspaceBundle(getLegacyWorkspaceState());

  const importBundle = (rawInput, opts) => {
    const res = CORE.validateAndMergeWorkspaceBundle(rawInput, getLegacyWorkspaceState(), opts);
    if (res && res.bundle_ok && res.mergedState) {
      safeSetStorage(DOS_PRO_KEY, JSON.stringify(res.mergedState.dossiers_pro));
      safeSetStorage(SEG_KEY, JSON.stringify(res.mergedState.seguimientos));
      safeSetStorage('newar_casos_v1', JSON.stringify(res.mergedState.dossiers_clasicos));
      safeSetStorage('newar_sigue_v1', JSON.stringify(res.mergedState.seguimientos_clasicos));
      saveSnapshots(res.mergedState.snapshots);
      STORAGE_ALERT.corruptedKeys.clear();
      STORAGE_ALERT.lastError = '';
      saveAutoBackup(res.mergedState.dossiers_pro, res.mergedState.seguimientos);
    }
    return res;
  };

  const restoreAutoBackup = () => {
    try {
      const raw = localStorage.getItem(BACKUP_KEY);
      if (!raw) return { bundle_ok: false, error: 'No existe respaldo automático previo en este navegador.' };
      return importBundle(raw);
    } catch (_) {
      return { bundle_ok: false, error: 'No se pudo leer el respaldo automático local.' };
    }
  };

  const loadDemoWorkspace = () => {
    if (typeof CORE.buildDemoWorkspaceSeed !== 'function') return { dossiers: 0, seguimientos: 0 };
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const seed = CORE.buildDemoWorkspaceSeed(ds, tr);
    const curDos = loadDossiersPro();
    let addD = 0;
    (seed.dossiers || []).forEach(dm => {
      if (!curDos.some(x => x.id === dm.id)) {
        curDos.unshift(dm);
        addD++;
      }
      DOS_ST.activeId = dm.id;
    });
    if (addD > 0) saveDossiersPro(curDos);
    else if ((seed.dossiers || []).length) DOS_ST.activeId = seed.dossiers[0].id;
    DOS_ST.filterEstado = 'activo';

    const curFol = getFollows();
    let addF = 0;
    (seed.seguimientos || []).forEach(sf => {
      if (!curFol.some(x => x.tipo === sf.tipo && CORE.foldTxt(x.nombre) === CORE.foldTxt(sf.nombre))) {
        const withChk = CORE.recordFollowCheckpoint(sf, ds, tr, curDos, 'Línea base de caso demostrativo real');
        curFol.unshift(withChk);
        addF++;
      }
    });
    if (addF > 0) setFollows(curFol);
    return { dossiers: addD, seguimientos: addF, totalDemo: (seed.dossiers || []).length };
  };

  const ONBOARDING_HTML = `<details id="e10-onboarding" class="e10-card" style="margin:.6rem 0;border-color:var(--indigo)">
    <summary><b>Primeros pasos en NEWAR (guía rápida en 8 puntos) y casos demostrativos con datos reales</b></summary>
    <p class="meta" style="margin:.4rem 0">Guía práctica para operar NEWAR sin perder contexto ni mezclar hechos con hipótesis:</p>
    <ol style="margin:.35rem 0 .6rem 1.2rem;font-size:.86rem;line-height:1.45">
      <li><b>Investigá con fuentes:</b> consultá personas, organismos o contratos en <a href="#/inteligencia/investigar">Investigar con fuentes</a> o con el buscador global <code>Ctrl+K</code>.</li>
      <li><b>Creá o abrí un dossier:</b> estructurá la pregunta central en <a href="#/casos">Trabajo › Dossiers</a>.</li>
      <li><b>Separación epistémica:</b> separá siempre hechos documentados, citas literales, inferencias e hipótesis de trabajo.</li>
      <li><b>Explorá cruces y grafos:</b> verificá vínculos formales en <a href="#/instituciones">Instituciones</a> y <a href="#/grafo">Grafo verificable</a>.</li>
      <li><b>Activá seguimientos estratégicos:</b> monitoreá personas, organismos, licitaciones o normas en <a href="#/seguimientos">Seguimientos</a>.</li>
      <li><b>Revisá brechas y calidad:</b> auditá cobertura, homónimos y fuentes con falla en <a href="#/calidad">Calidad de datos</a> y <a href="#/radar">Radar</a>.</li>
      <li><b>Exportá entregables:</b> generá informes o briefings ejecutivos verificables en <a href="#/informes">Informes profesionales</a>.</li>
      <li><b>Resguardá tu trabajo:</b> exportá regularmente tu respaldo <code>.json</code> portable para migrar o recuperar sin pérdida.</li>
    </ol>
    <div class="e10-chip-row">
      <button type="button" class="e10-btn on" data-load-demo="all">✨ Cargar 3 casos demostrativos con datos reales</button>
      <a class="e10-btn" href="#/casos">Abrir Espacio de Dossiers →</a>
      <a class="e10-btn" href="#/calidad">Ver auditoría de calidad →</a>
    </div>
  </details>`;

  window.NewarWorkspace = {
    loadDossiersPro,
    saveDossiersPro: saveDossiersProWithBackup,
    upsertDossierFromSeed,
    appendItemToDossier,
    getPerfilUso,
    setPerfilUso,
    setActiveDossierId: id => { DOS_ST.activeId = id || ''; },
    getFollows,
    saveFollows: setFollows,
    getAllFollows,
    getSnapshots,
    saveSnapshots,
    getStorageHealth,
    markWorkspaceExported,
    loadDemoWorkspace,
    exportBundle,
    importBundle,
    restoreAutoBackup
  };

  document.addEventListener('click', e => {
    const ab = e.target.closest && e.target.closest('[data-nw-add-dos]');
    if (!ab) return;
    const kind = ab.dataset.nwAddDos;
    let payload = {};
    try { payload = JSON.parse(decodeURIComponent(ab.dataset.dosPayload || '%7B%7D')); } catch (_) {}
    const d = appendItemToDossier(DOS_ST.activeId, kind, payload);
    ab.textContent = '✓ Guardado en: ' + String(d.titulo || 'dossier').slice(0, 22);
    ab.classList.add('on');
  });

  const dlBlob = (filename, content, mime) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type: mime || 'text/plain;charset=utf-8' }));
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  };

  const renderAlertsBlock = (follows, ds) => {
    const res = CORE.buildTrackedAlerts(follows, ds);
    return `<div class="e10-card" style="margin:.75rem 0">
      <div class="traz-ficha-head">
        <h4 style="margin:0">Alertas de seguimientos deduplicadas (${res.total})</h4>
        <span class="meta">${res.ultima_consulta_datos ? 'Última consulta de datos: ' + hEsc(fmtFecha(res.ultima_consulta_datos)) : 'Sin fecha de corte'} · ${res.deduplicated_duplicates} republicación(es) agrupada(s)</span>
      </div>
      <p class="note">${hEsc(res.limite_actualizacion)}</p>
      ${res.alerts.length ? res.alerts.slice(0, 20).map(a => `<div class="row2">
        <div>
          <div class="nm"><span class="tag ind">${hEsc(a.target_type)}</span> <a href="${hEsc(a.href)}">${hEsc(a.que_cambio)}</a></div>
          <div class="meta"><b>Sujeto:</b> ${hEsc(a.a_quien)} · <b>Tema:</b> ${hEsc(a.tema)} · <b>Pub.:</b> ${hEsc(fmtFecha(a.fecha_publicacion))} · <b>Detectado:</b> ${hEsc(fmtFecha(a.fecha_deteccion))}</div>
          <div class="meta">${hEsc(a.relevancia)}${a.republications_count ? ' · +' + a.republications_count + ' republicaciones agrupadas' : ''}${a.url ? ` · <a href="${hUrl(a.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>
        </div>
      </div>`).join('') : '<p class="empty">Sin novedades para tus seguimientos actuales. Seguí personas, municipios, licitaciones o búsquedas con «☆ Seguir».</p>'}
    </div>`;
  };

  const origCasos = V.casos;
  V.casos = function () {
    const legacyHtml = origCasos.apply(this, arguments);
    const follows = getFollows();
    const allFollows = getAllFollows();
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const alertsHtml = renderAlertsBlock(allFollows, ds);

    setTimeout(() => {
      const root = Q('#e10-dossiers-pro');
      if (!root) return;

      const draw = () => {
        const list = loadDossiersPro();
        const visible = list.filter(d => DOS_ST.filterEstado === 'todos' ? true : d.estado === DOS_ST.filterEstado);
        let cur = list.find(d => d.id === DOS_ST.activeId) || visible[0] || list[0] || null;
        if (cur) DOS_ST.activeId = cur.id;

        const getPickMatches = () => {
          const q = DOS_ST.pickQ.trim();
          if (q.length < 2) return [];
          const u = CORE.unifiedSearch(q, ds, { limit: 6, includeHistoric: true });
          return [].concat(u.personas, u.documentos, u.licitaciones, u.organizaciones).slice(0, 14);
        };
        const renderPickHtml = (items) => items.length
          ? `<div class="e10-dos-list">${items.map((m, idx) => `<div class="row2"><span><span class="tag">${hEsc(m.matchKind)}</span> <a href="${hEsc(m.href)}">${hEsc(m.title)}</a><br><small class="meta">${hEsc(m.subtitle || '')}</small></span><button type="button" class="e10-btn" data-dos-add-item="${idx}">+ Vincular</button></div>`).join('')}</div>`
          : (DOS_ST.pickQ.trim().length >= 2 ? '<p class="empty">Sin coincidencias verificadas en NEWAR.</p>' : '<p class="note">Escribí al menos 2 letras para buscar en las colecciones cargadas (personas, organismos, licitaciones o documentos).</p>');
        const pickMatches = getPickMatches();

        const dosUpd = cur && typeof CORE.analyzeDossierUpdates === 'function'
          ? CORE.analyzeDossierUpdates(cur, ds, tr, allFollows)
          : null;
        const preSnapDos = cur && DOS_ST.preUpdateById[cur.id];
        const dosCmp = (cur && preSnapDos && typeof CORE.compareDossierStates === 'function')
          ? CORE.compareDossierStates(preSnapDos, cur)
          : null;

        const sh = getStorageHealth();
        const workspaceHtml = cur ? `<div class="e10-dos-card" style="margin-top:.75rem">
          <div class="traz-ficha-head">
            <div>
              <div class="meta"><span class="tag ${cur.estado === 'archivado' ? 'warnc' : 'vigente'}">${cur.estado === 'archivado' ? 'Archivado (historial preservado)' : 'Activo'}</span> <span class="tag ind">${hEsc(cur.tipo_investigacion || 'transversal')}</span>${cur.es_demostracion ? ' <span class="tag warnc">Caso demostrativo (datos reales)</span>' : ''} <code>${hEsc(cur.id)}</code> · Actualizado: ${hEsc(fmtFecha(cur.actualizado_at))}</div>
              <h3 class="sh" style="margin:.3rem 0">${hEsc(cur.titulo)}</h3>
            </div>
            <div class="e10-chip-row">
              <a class="e10-btn on" href="#/informes/dossier:${encodeURIComponent(cur.id)}">📄 Informe Profesional (§10)</a>
              <a class="e10-btn" href="#/informes/briefing:${encodeURIComponent('dossier:' + cur.id)}">🧭 Briefing novedades</a>
              <button type="button" class="e10-btn" data-dos-act="toggle-arch">${cur.estado === 'archivado' ? '↺ Reactivar dossier' : '🗄 Archivar dossier'}</button>
              <button type="button" class="e10-btn" data-dos-act="import-legacy">⭳ Importar Caso clásico y Seguimientos</button>
              <button type="button" class="e10-btn" data-dos-act="exp-bundle">⭳ Respaldo portable (.json)</button>
              <button type="button" class="e10-btn" data-dos-act="exp-md">⭳ Markdown (.md)</button>
              <button type="button" class="e10-btn" data-dos-act="exp-json">⭳ JSON</button>
              <button type="button" class="e10-btn" data-dos-act="print">🖨 Imprimir / PDF</button>
            </div>
          </div>

          ${dosUpd ? `<div class="e10-dos-card" style="margin:.55rem 0;background:var(--paper);border-color:${dosUpd.requiere_revision ? 'var(--clay)' : 'var(--line)'}">
            <div class="traz-ficha-head">
              <div>
                <h4 style="margin:0">Actualización inteligente del dossier ${dosUpd.requiere_revision ? '<span class="tag warnc">Requiere revisión</span>' : '<span class="tag vigente">Al día con fuentes cargadas</span>'}</h4>
                <small class="meta">${hEsc(dosUpd.nota_preservacion)}</small>
              </div>
              <a class="e10-btn" href="#/seguimientos">Abrir Centro de Seguimientos →</a>
            </div>
            <div class="boxes" style="margin:.45rem 0">
              <div class="box"><b>${dosUpd.documentos_relevantes.length}</b><span>Docs nuevos relevantes</span></div>
              <div class="box"><b>${dosUpd.informacion_nueva.length}</b><span>Novedades / contrataciones</span></div>
              <div class="box"><b>${dosUpd.afirmaciones_a_revisar.length}</b><span>Afirmaciones a revisar</span></div>
              <div class="box"><b>${dosUpd.contradicciones_nuevas.length}</b><span>Contradicciones nuevas</span></div>
              <div class="box"><b>${dosUpd.datos_desactualizados.length}</b><span>Fuentes con falla/brecha</span></div>
            </div>
            ${dosUpd.documentos_relevantes.slice(0, 5).map((dc, uIdx) => `<div class="row2"><span><span class="tag ind">Doc. nuevo</span> <a href="${hEsc(dc.href)}">${hEsc(dc.titulo)}</a><br><small class="meta">${hEsc(dc.organismo)} · Pub.: ${hEsc(dc.fecha_publicacion || 's/f')} · ${hEsc(dc.motivo)}</small></span><button type="button" class="e10-btn" data-dos-inc-upd="doc:${uIdx}">+ Incorporar al dossier</button></div>`).join('')}
            ${dosUpd.informacion_nueva.slice(0, 5).map((inf, uIdx) => `<div class="row2"><span><span class="tag">${hEsc(inf.tipo)}</span> <a href="${hEsc(inf.href)}">${hEsc(inf.titulo)}</a><br><small class="meta">${hEsc(inf.organismo)}${inf.monto ? ' · ' + hEsc(inf.monto) : ''} · ${hEsc(inf.fecha_publicacion || 's/f')}</small></span><button type="button" class="e10-btn" data-dos-inc-upd="info:${uIdx}">+ Incorporar al dossier</button></div>`).join('')}
            ${dosUpd.contradicciones_nuevas.slice(0, 3).map((cn, uIdx) => `<div class="row2"><span><span class="tag negativo">Divergencia abierta</span> ${hEsc(cn.descripcion)}</span><button type="button" class="e10-btn" data-dos-inc-upd="contra:${uIdx}">+ Registrar contradicción</button></div>`).join('')}
            ${dosUpd.afirmaciones_a_revisar.length ? `<div class="warn" role="note" style="margin-top:.4rem"><b>Afirmaciones que requieren revisión manual:</b><ul>${dosUpd.afirmaciones_a_revisar.map(af => `<li>${hEsc(af.afirmacion)} — <i>${hEsc(af.motivo)}</i> <a href="${hEsc(af.href)}">ver ficha →</a></li>`).join('')}</ul></div>` : ''}
            ${dosCmp ? `<div class="meta" style="margin-top:.45rem;padding:.45rem .6rem;background:var(--raised);border:1px solid var(--line)"><b>Comparación tras última incorporación:</b> Revisiones ${dosCmp.revisiones_anteriores} → ${dosCmp.revisiones_actuales} · +${dosCmp.documentos_agregados.length} doc(s), +${dosCmp.hechos_agregados.length} hecho(s), +${dosCmp.contradicciones_agregadas.length} contradicción(es) · Conclusiones previas intactas: <b>${dosCmp.conclusiones_anteriores_intactas ? 'Sí (preservadas)' : 'Editadas'}</b></div>` : ''}
          </div>` : ''}

          <div class="e10-dos-grid">
            <label class="meta"><b>Tipo de investigación</b>
              <select id="dos-f-tipo" style="width:100%;margin-top:.25rem">
                <option value="transversal"${cur.tipo_investigacion === 'transversal' ? ' selected' : ''}>Transversal integrada</option>
                <option value="institucional"${cur.tipo_investigacion === 'institucional' ? ' selected' : ''}>Institucional</option>
                <option value="persona"${cur.tipo_investigacion === 'persona' ? ' selected' : ''}>Persona pública</option>
                <option value="legislativo"${cur.tipo_investigacion === 'legislativo' ? ' selected' : ''}>Legislativa</option>
                <option value="economico"${cur.tipo_investigacion === 'economico' ? ' selected' : ''}>Económica y contrataciones</option>
                <option value="electoral"${cur.tipo_investigacion === 'electoral' ? ' selected' : ''}>Electoral y territorial</option>
              </select>
            </label>
            <label class="meta"><b>Alcance temporal / geográfico / fuente</b>
              <input type="text" id="dos-f-alc" value="${hEsc(cur.alcance || '')}" placeholder="Ej. Salta 2024–2026 · Boletín + CKAN" style="width:100%;margin-top:.25rem">
            </label>
          </div>

          <div class="e10-dos-grid">
            <label class="meta"><b>Pregunta central de investigación</b>
              <textarea id="dos-f-preg" rows="2" style="width:100%;margin-top:.25rem">${hEsc(cur.pregunta_central)}</textarea>
            </label>
            <label class="meta"><b>Objetivos específicos</b>
              <textarea id="dos-f-obj" rows="2" style="width:100%;margin-top:.25rem">${hEsc(cur.objetivo)}</textarea>
            </label>
          </div>
          <div class="ctl"><button type="button" class="e10-btn on" data-dos-act="save-meta">Guardar encuadre e historial</button></div>

          <div class="e10-dos-card" style="margin:.6rem 0;background:var(--paper)">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Vincular entidades, contrataciones y documentos reales de NEWAR</h4>
              ${cur.entidades_documentadas.length ? `<button type="button" class="e10-btn" data-dos-act="rel-lookup">🔍 Consultar relaciones existentes en NEWAR</button>` : ''}
            </div>
            <div class="ctl" style="margin-top:.45rem"><input type="search" id="dos-pick-q" value="${hEsc(DOS_ST.pickQ)}" placeholder="Buscar persona, organismo, licitación o documento para vincular…" autocomplete="off" style="flex:1;min-width:16rem"></div>
            <div id="dos-pick-res">${renderPickHtml(pickMatches)}</div>
            ${DOS_ST.relResults ? `<div class="e10-dos-card" style="margin-top:.55rem">
              <div class="traz-ficha-head"><span class="meta"><b>Relaciones verificables detectadas en torno a:</b> ${hEsc(DOS_ST.relSeedLabel)} (${DOS_ST.relResults.length})</span><button type="button" class="e10-btn" data-dos-act="rel-clear">Cerrar ✕</button></div>
              <div class="e10-dos-list">${DOS_ST.relResults.map((rl, rIdx) => `<div class="row2"><span><span class="tag ind">${hEsc(rl.categoria || 'vínculo')}</span> <a href="${hEsc(rl.href || '#/grafo')}">${hEsc(rl.label)}</a><br><small class="meta">${hEsc(rl.detalle || rl.fuente || '')}</small></span><button type="button" class="e10-btn" data-dos-rel-add="${rIdx}">+ Incorporar</button></div>`).join('') || '<p class="note">Sin vínculos adicionales.</p>'}</div>
            </div>` : ''}
          </div>

          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>1. Entidades e instituciones (${cur.entidades_documentadas.length})</h4>
              ${cur.entidades_documentadas.length ? cur.entidades_documentadas.map((e, i) => `<div class="row2"><span><span class="tag">${hEsc(e.tipo)}</span> <a href="${hEsc(e.href || '#/inicio')}">${hEsc(e.label || e.titulo || e.id)}</a>${e.nota ? '<br><small class="meta">' + hEsc(e.nota) + '</small>' : ''}</span><button type="button" class="e10-btn" data-dos-rm="entidades_documentadas:${i}">✕</button></div>`).join('') : '<p class="note">Ninguna vinculada aún.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>2. Documentos y fuentes vinculados (${cur.documentos_vinculados.length})</h4>
              ${cur.documentos_vinculados.length ? cur.documentos_vinculados.map((d, i) => `<div class="row2"><span><a href="${hEsc(d.href || '#/documento')}">${hEsc(d.titulo || d.doc_id)}</a>${d.fecha ? ' · ' + hEsc(d.fecha) : ''}${d.url ? ` · <a href="${hUrl(d.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</span><button type="button" class="e10-btn" data-dos-rm="documentos_vinculados:${i}">✕</button></div>`).join('') : '<p class="note">Ningún documento vinculado aún.</p>'}
            </div>
          </div>

          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>3. Contrataciones vinculadas (${cur.contrataciones_vinculadas.length})</h4>
              ${cur.contrataciones_vinculadas.length ? cur.contrataciones_vinculadas.map((c, i) => `<div class="row2"><span><a href="${hEsc(c.href || '#/licitaciones')}">${hEsc(c.titulo)}</a><br><small class="meta">${hEsc(c.organismo || 'Organismo s/d')}${c.monto ? ' · ' + hEsc(c.monto) : ''}${c.fecha ? ' · ' + hEsc(c.fecha) : ''}</small></span><button type="button" class="e10-btn" data-dos-rm="contrataciones_vinculadas:${i}">✕</button></div>`).join('') : '<p class="note">Usá el buscador de arriba o el botón «📁 A dossier» en Licitaciones.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>4. Acontecimientos (${cur.acontecimientos.length})</h4>
              <div class="ctl" style="flex-direction:column;align-items:stretch;gap:.3rem">
                <input type="date" id="dos-ac-f" aria-label="Fecha del acontecimiento">
                <input type="text" id="dos-ac-t" placeholder="Acontecimiento o resolución…">
                <input type="text" id="dos-ac-src" placeholder="Fuente o enlace">
                <button type="button" class="e10-btn" data-dos-act="add-acont">+ Agregar acontecimiento</button>
              </div>
              ${cur.acontecimientos.map((a, i) => `<div class="row2"><span><b>[${hEsc(a.fecha || 's/f')}]</b> ${hEsc(a.titulo)}<br><small class="meta">${hEsc(a.fuente || '')}</small></span><button type="button" class="e10-btn" data-dos-rm="acontecimientos:${i}">✕</button></div>`).join('')}
            </div>
          </div>

          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>5. Hechos comprobados (${cur.hechos_comprobados.length})</h4>
              <div class="ctl" style="flex-direction:column;align-items:stretch;gap:.3rem">
                <input type="text" id="dos-hc-t" placeholder="Hecho documentado verificable…">
                <input type="text" id="dos-hc-src" placeholder="Fuente / Doc ID obligatoria">
                <button type="button" class="e10-btn" data-dos-act="add-hecho">+ Registrar hecho comprobado</button>
              </div>
              ${cur.hechos_comprobados.map((hc, i) => `<div class="row2"><span><span class="tag vigente">Hecho</span> ${hEsc(hc.texto || '')}<br><small class="meta">Fuente: ${hEsc(hc.fuente || 'N/D')}</small></span><button type="button" class="e10-btn" data-dos-rm="hechos_comprobados:${i}">✕</button></div>`).join('') || '<p class="note">Registrá solo hechos con fuente documental.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>6. Declaraciones atribuidas (${cur.declaraciones_atribuidas.length})</h4>
              <div class="ctl" style="flex-direction:column;align-items:stretch;gap:.3rem">
                <input type="text" id="dos-da-p" placeholder="Orador / persona atribuida">
                <input type="text" id="dos-da-t" placeholder="Cita textual o paráfrasis atribuida…">
                <input type="text" id="dos-da-m" placeholder="Medio / publicación y fecha">
                <label class="chk"><input type="checkbox" id="dos-da-lit"> Cita textual verificada palabra por palabra</label>
                <button type="button" class="e10-btn" data-dos-act="add-decl">+ Registrar declaración</button>
              </div>
              ${cur.declaraciones_atribuidas.map((da, i) => `<div class="row2"><span><span class="tag ${da.literal ? 'vigente' : 'warnc'}">${da.literal ? 'Literal' : 'Atribución a verificar'}</span> <b>${hEsc(da.persona || '')}</b>: ${hEsc(da.cita_exacta || '')}<br><small class="meta">${hEsc(da.medio || '')}</small></span><button type="button" class="e10-btn" data-dos-rm="declaraciones_atribuidas:${i}">✕</button></div>`).join('') || '<p class="note">Diferenciá citas literales de paráfrasis periodísticas.</p>'}
            </div>
          </div>

          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>7. Cronología de investigación (${cur.cronologia.length})</h4>
              <div class="ctl" style="flex-direction:column;align-items:stretch;gap:.35rem">
                <input type="date" id="dos-cron-f" aria-label="Fecha del hecho">
                <input type="text" id="dos-cron-t" placeholder="Hito o evidencia documentada…">
                <input type="text" id="dos-cron-src" placeholder="Fuente o documento de respaldo (ej. BO 22322)">
                <button type="button" class="e10-btn" data-dos-act="add-cron">+ Agregar hito con fuente</button>
              </div>
              ${cur.cronologia.map((c, i) => `<div class="row2"><span><b>[${hEsc(c.fecha || 's/f')}]</b> ${hEsc(c.hecho)}<br><small class="meta">Fuente: ${hEsc(c.fuente || 'sin citar')}</small></span><button type="button" class="e10-btn" data-dos-rm="cronologia:${i}">✕</button></div>`).join('')}
            </div>

            <div class="e10-dos-card">
              <h4>8. Contradicciones e hipótesis de trabajo (${cur.contradicciones.length} / ${cur.hipotesis.length})</h4>
              <div class="ctl"><input type="text" id="dos-contra-t" placeholder="Describí contradicción sin resolver artificialmente…" style="flex:1"><button type="button" class="e10-btn" data-dos-act="add-contra">+ Contradicción</button></div>
              ${cur.contradicciones.map((c, i) => `<div class="row2"><span><span class="tag negativo">Contradicción</span> ${hEsc(typeof c === 'string' ? c : (c.descripcion || c.texto))}</span><button type="button" class="e10-btn" data-dos-rm="contradicciones:${i}">✕</button></div>`).join('') || '<p class="note">Sin contradicciones registradas.</p>'}

              <div class="ctl" style="flex-wrap:wrap;margin-top:.75rem">
                <input type="text" id="dos-hip-t" placeholder="Hipótesis de trabajo (no verificada)…" style="flex:1;min-width:10rem">
                <select id="dos-hip-st" aria-label="Estado de hipótesis">
                  <option value="abierta">Abierta</option>
                  <option value="en_contraste">En contraste</option>
                  <option value="respaldada">Respaldada</option>
                  <option value="descartada">Descartada</option>
                </select>
                <button type="button" class="e10-btn" data-dos-act="add-hip">+ Hipótesis</button>
              </div>
              ${cur.hipotesis.map((h, i) => `<div class="row2"><span><span class="tag warnc">${hEsc(h.etiqueta)} · ${hEsc(h.estado)}</span> ${hEsc(h.texto)}</span><button type="button" class="e10-btn" data-dos-rm="hipotesis:${i}">✕</button></div>`).join('')}
            </div>
          </div>

          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>9. Pendientes y brechas de verificación (${cur.pendientes.length})</h4>
              <div class="ctl"><input type="text" id="dos-pend-t" placeholder="Qué falta verificar o qué documento pedir…" style="flex:1"><button type="button" class="e10-btn" data-dos-act="add-pend">+ Agregar</button></div>
              ${cur.pendientes.map((p, i) => `<div class="row2"><span>${hEsc(typeof p === 'string' ? p : p.texto)}</span><button type="button" class="e10-btn" data-dos-rm="pendientes:${i}">✕</button></div>`).join('')}
            </div>

            <div class="e10-dos-card">
              <h4>10. Conclusiones respaldadas por evidencia (${cur.conclusiones_respaldadas.length})</h4>
              <div class="ctl" style="flex-direction:column;align-items:stretch;gap:.35rem">
                <input type="text" id="dos-conc-t" placeholder="Conclusión verificable…">
                <input type="text" id="dos-conc-cit" placeholder="Citas / fuentes obligatorias que la sostienen">
                <button type="button" class="e10-btn" data-dos-act="add-conc">+ Agregar conclusión</button>
              </div>
              ${cur.conclusiones_respaldadas.map((c, i) => `<div class="row2"><span>${hEsc(typeof c === 'string' ? c : c.texto)}${c.citas ? `<br><small class="meta">Fuentes: ${hEsc(c.citas)}</small>` : ''}</span><button type="button" class="e10-btn" data-dos-rm="conclusiones_respaldadas:${i}">✕</button></div>`).join('')}
            </div>
          </div>

          <details style="margin-top:.6rem">
            <summary><b>Historial inmutable de modificaciones (${cur.historial_modificaciones.length})</b></summary>
            <div class="e10-dos-list">
              ${cur.historial_modificaciones.slice().reverse().map(h => `<div class="meta" style="padding:.25rem 0;border-bottom:1px solid var(--line)"><code>${hEsc(fmtFecha(h.fecha))}</code> · <b>${hEsc(h.accion)}</b> (${hEsc(h.campo)}): ${hEsc(h.detalle)}</div>`).join('')}
            </div>
          </details>
        </div>` : '<p class="empty">Todavía no creaste ningún dossier profesional. Creá uno arriba para estructurar tu investigación.</p>';

        root.innerHTML = `${sh.last_error ? `<p class="warn">${hEsc(sh.last_error)} <a href="#/seguimientos#seg-portabilidad">Gestionar respaldo →</a></p>` : ''}${sh.needs_export_reminder ? `<p class="note">Recordatorio de resguardo: realizaste <b>${sh.dirty_edits}</b> edición(es) desde tu última exportación portable. Exportá un respaldo <code>.json</code> antes de limpiar el navegador.</p>` : ''}<div class="e10-dos-card">
          <div class="traz-ficha-head">
            <h3 class="sh" style="margin:0">Espacio de Trabajo: Dossiers de Investigación (${list.filter(d => d.estado === 'activo').length} activos · ${list.filter(d => d.estado === 'archivado').length} archivados)</h3>
            <div class="e10-chip-row">
              <button type="button" class="e10-btn${DOS_ST.filterEstado === 'activo' ? ' on' : ''}" data-dos-fil="activo">Activos</button>
              <button type="button" class="e10-btn${DOS_ST.filterEstado === 'archivado' ? ' on' : ''}" data-dos-fil="archivado">Archivados</button>
              <button type="button" class="e10-btn${DOS_ST.filterEstado === 'todos' ? ' on' : ''}" data-dos-fil="todos">Todos (${list.length})</button>
              <button type="button" class="e10-btn" data-load-demo="all">✨ Cargar demos reales</button>
              <a class="e10-btn" href="#/informes">📄 Ir al Generador de Informes</a>
            </div>
          </div>
          <p class="note">Almacenados localmente (<code>newar_dossiers_pro_v1</code> · uso: ${sh.kb_used} KB) con respaldo automático local, compatibilidad completa para casos previos (<code>newar_casos_v1</code>), separación epistémica en 5 capas, historial inmutable y exportación a entregables profesionales.</p>
          <div class="ctl">
            <input type="text" id="dos-new-tit" placeholder="Título del proyecto (ej. Compras Salud Pública 2026)" style="flex:1;min-width:14rem">
            <button type="button" class="e10-btn on" data-dos-act="create">+ Crear investigación</button>
          </div>
          ${visible.length ? `<div class="e10-chip-row">${visible.map(d => `<button type="button" class="e10-btn${cur && cur.id === d.id ? ' on' : ''}" data-dos-sel="${hEsc(d.id)}">${hEsc(d.titulo)} (${d.estado === 'archivado' ? 'arch.' : d.entidades_documentadas.length + ' ent. · ' + d.documentos_vinculados.length + ' doc.'})</button>`).join('')}</div>` : '<p class="note">No hay investigaciones en esta vista. Podés crear una arriba o cargar los casos demostrativos reales.</p>'}
        </div>${workspaceHtml}`;

        root._dosPickMatches = pickMatches;
        root._dosUpd = dosUpd;
      };

      if (!root._dosWired) {
        root._dosWired = true;
        const obEl = Q('#e10-onboarding');
        if (obEl && !obEl._wired) {
          obEl._wired = true;
          obEl.addEventListener('click', evOb => {
            const db = evOb.target.closest && evOb.target.closest('[data-load-demo]');
            if (!db) return;
            const rs = loadDemoWorkspace();
            db.textContent = '✓ Cargados (' + rs.totalDemo + ' casos reales)';
            draw();
          });
        }
        root.addEventListener('click', e => {
          const demoBtn = e.target.closest && e.target.closest('[data-load-demo]');
          if (demoBtn) {
            const rs = loadDemoWorkspace();
            demoBtn.textContent = '✓ Cargados (' + rs.totalDemo + ' casos reales)';
            draw();
            return;
          }
          const fil = e.target.closest && e.target.closest('[data-dos-fil]');
          if (fil) { DOS_ST.filterEstado = fil.dataset.dosFil; draw(); return; }
          const sel = e.target.closest && e.target.closest('[data-dos-sel]');
          if (sel) { DOS_ST.activeId = sel.dataset.dosSel; DOS_ST.relResults = null; draw(); return; }

          const incU = e.target.closest && e.target.closest('[data-dos-inc-upd]');
          if (incU && root._dosUpd && typeof CORE.incorporateNoveltyIntoDossier === 'function') {
            const [kind, idxStr] = incU.dataset.dosIncUpd.split(':');
            const idx = parseInt(idxStr, 10);
            const list = loadDossiersPro();
            const pos = list.findIndex(d => d.id === DOS_ST.activeId);
            if (pos >= 0 && !isNaN(idx)) {
              const prevSnapD = JSON.parse(JSON.stringify(list[pos]));
              DOS_ST.preUpdateById[list[pos].id] = prevSnapD;
              let item = null, tk = 'hecho';
              if (kind === 'doc') { item = root._dosUpd.documentos_relevantes[idx]; tk = 'documento'; }
              else if (kind === 'info') { item = root._dosUpd.informacion_nueva[idx]; tk = item && item.tipo === 'contratacion' ? 'contratacion' : 'hecho'; }
              else if (kind === 'contra') { item = root._dosUpd.contradicciones_nuevas[idx]; tk = 'contradiccion'; }
              if (item) {
                list[pos] = CORE.incorporateNoveltyIntoDossier(list[pos], item, tk);
                saveDossiersPro(list);
                draw();
              }
            }
            return;
          }

          const rm = e.target.closest && e.target.closest('[data-dos-rm]');
          if (rm) {
            const [field, idxStr] = rm.dataset.dosRm.split(':');
            const idx = parseInt(idxStr, 10);
            const list = loadDossiersPro();
            const pos = list.findIndex(d => d.id === DOS_ST.activeId);
            if (pos >= 0 && Array.isArray(list[pos][field]) && !isNaN(idx)) {
              list[pos][field].splice(idx, 1);
              list[pos] = CORE.appendDossierRevision(list[pos], field, 'eliminacion_item', 'Se quitó un registro de ' + field);
              saveDossiersPro(list);
              draw();
            }
            return;
          }

          const addRel = e.target.closest && e.target.closest('[data-dos-rel-add]');
          if (addRel && DOS_ST.relResults) {
            const rIdx = parseInt(addRel.dataset.dosRelAdd, 10);
            const item = DOS_ST.relResults[rIdx];
            if (item) {
              if (item.tipo === 'documento') {
                appendItemToDossier(DOS_ST.activeId, 'documento', { doc_id: item.id, titulo: item.label, url: item.url || '', href: item.href });
              } else {
                appendItemToDossier(DOS_ST.activeId, 'entidad', { id: item.id, tipo: item.tipo || 'relacion', label: item.label, href: item.href, nota: item.detalle || '' });
              }
              draw();
            }
            return;
          }

          const addPick = e.target.closest && e.target.closest('[data-dos-add-item]');
          if (addPick) {
            const idx = parseInt(addPick.dataset.dosAddItem, 10);
            const m = root._dosPickMatches && root._dosPickMatches[idx];
            if (!m) return;
            if (m.matchKind === 'documento') {
              appendItemToDossier(DOS_ST.activeId, 'documento', { doc_id: m.id, titulo: m.title, fecha: m.fecha || '', url: m.url || '', href: m.href });
            } else if (m.matchKind === 'licitacion' || m.matchKind === 'ckan_contratacion') {
              appendItemToDossier(DOS_ST.activeId, 'contratacion', { id: m.id, titulo: m.title, organismo: m.subtitle || '', fecha: m.fecha || '', url: m.url || '', href: m.href });
            } else {
              appendItemToDossier(DOS_ST.activeId, 'entidad', { id: m.id, tipo: m.matchKind, label: m.title, href: m.href, nota: m.subtitle || '' });
            }
            draw();
            return;
          }

          const act = e.target.closest && e.target.closest('[data-dos-act]');
          if (!act) return;
          const a = act.dataset.dosAct;
          const list = loadDossiersPro();

          if (a === 'create') {
            const titEl = Q('#dos-new-tit');
            const tit = titEl ? titEl.value.trim() : '';
            if (!tit) return;
            const nuevo = CORE.normalizeDossierPro({ titulo: tit, estado: 'activo' });
            list.unshift(nuevo);
            DOS_ST.activeId = nuevo.id;
            DOS_ST.filterEstado = 'activo';
            DOS_ST.relResults = null;
            saveDossiersPro(list);
            draw();
            return;
          }
          if (a === 'exp-bundle') {
            const bdl = exportBundle();
            dlBlob('newar-respaldo-espacio-' + CORE.isoDay(new Date().toISOString()) + '.json', JSON.stringify(bdl, null, 2), 'application/json;charset=utf-8');
            markWorkspaceExported();
            draw();
            return;
          }
          if (a === 'rel-clear') { DOS_ST.relResults = null; draw(); return; }

          const pos = list.findIndex(d => d.id === DOS_ST.activeId);
          if (pos < 0) return;
          let d = list[pos];

          if (a === 'toggle-arch') {
            d.estado = d.estado === 'archivado' ? 'activo' : 'archivado';
            d = CORE.appendDossierRevision(d, 'estado', d.estado === 'archivado' ? 'archivado' : 'reactivado', 'Cambio de estado a ' + d.estado);
          } else if (a === 'save-meta') {
            d.pregunta_central = (Q('#dos-f-preg') || {}).value || '';
            d.objetivo = (Q('#dos-f-obj') || {}).value || '';
            d.tipo_investigacion = (Q('#dos-f-tipo') || {}).value || 'transversal';
            d.alcance = (Q('#dos-f-alc') || {}).value || '';
            d = CORE.appendDossierRevision(d, 'encuadre', 'edicion', 'Actualizó pregunta, objetivos, tipo y alcance');
          } else if (a === 'rel-lookup') {
            const firstEnt = d.entidades_documentadas[0];
            if (firstEnt) {
              const sType = firstEnt.tipo === 'organizacion' ? 'organismo' : (['persona', 'licitacion', 'municipio'].includes(firstEnt.tipo) ? firstEnt.tipo : 'organismo');
              const seedKey = sType === 'organismo' ? firstEnt.label : (firstEnt.id || firstEnt.label);
              const grf = CORE.buildEntityGraph(sType, seedKey, ds, tr);
              DOS_ST.relSeedLabel = firstEnt.label;
              DOS_ST.relResults = (grf.nodes || []).filter(n => !n.center).slice(0, 18).map(n => {
                const ed = (grf.edges || []).find(e => e.target === n.id || e.source === n.id);
                return { id: n.id, tipo: n.tipo, label: n.label, href: n.href, categoria: ed ? ed.categoria : 'relacion', detalle: ed ? ed.etiqueta : n.detalle, fuente: ed ? ed.fuente : '', url: ed ? ed.url : '' };
              });
              draw();
              return;
            }
          } else if (a === 'import-legacy') {
            let added = 0;
            try {
              const leg = JSON.parse(localStorage.getItem('newar_casos_v1') || '[]');
              (Array.isArray(leg) ? leg : []).forEach(x => {
                if (!x || !x.t) return;
                if (!d.entidades_documentadas.some(e => e.label === x.t)) {
                  d.entidades_documentadas.push({ id: x.u || x.t, tipo: x.tipo || 'caso_clasico', label: x.t, href: x.u || '#/casos', nota: x.n || '' });
                  added++;
                }
              });
            } catch (_) {}
            getAllFollows().forEach(f => {
              if (!d.entidades_documentadas.some(e => e.href === f.href)) {
                d.entidades_documentadas.push({ id: f.id, tipo: f.tipo, label: f.titulo, href: f.href, nota: 'Importado desde seguimientos' });
                added++;
              }
            });
            d = CORE.appendDossierRevision(d, 'importacion', 'importacion_newar', `Se importaron ${added} ítem(s) de NEWAR`);
          } else if (a === 'add-acont') {
            const f = (Q('#dos-ac-f') || {}).value || '';
            const tx = ((Q('#dos-ac-t') || {}).value || '').trim();
            const src = ((Q('#dos-ac-src') || {}).value || '').trim();
            if (!tx) return;
            d.acontecimientos.push({ titulo: tx, detalle: '', fecha: f, fuente: src || 'NEWAR' });
            d = CORE.appendDossierRevision(d, 'acontecimientos', 'alta_acontecimiento', tx.slice(0, 80));
          } else if (a === 'add-hecho') {
            const tx = ((Q('#dos-hc-t') || {}).value || '').trim();
            const src = ((Q('#dos-hc-src') || {}).value || '').trim();
            if (!tx) return;
            d.hechos_comprobados.push({ texto: tx, fuente: src || 'Fuente por completar' });
            d = CORE.appendDossierRevision(d, 'hechos_comprobados', 'alta_hecho', tx.slice(0, 80));
          } else if (a === 'add-decl') {
            const per = ((Q('#dos-da-p') || {}).value || '').trim();
            const tx = ((Q('#dos-da-t') || {}).value || '').trim();
            const med = ((Q('#dos-da-m') || {}).value || '').trim();
            const lit = !!(Q('#dos-da-lit') || {}).checked;
            if (!tx) return;
            d.declaraciones_atribuidas.push({ persona: per || 'No especificado', cita_exacta: tx, medio: med || 'Sin medio citado', literal: lit });
            d = CORE.appendDossierRevision(d, 'declaraciones_atribuidas', 'alta_declaracion', tx.slice(0, 80));
          } else if (a === 'add-cron') {
            const f = (Q('#dos-cron-f') || {}).value || '';
            const tx = ((Q('#dos-cron-t') || {}).value || '').trim();
            const src = ((Q('#dos-cron-src') || {}).value || '').trim();
            if (!tx) return;
            d.cronologia.push({ fecha: f, hecho: tx, fuente: src || 'Sin especificar' });
            d = CORE.appendDossierRevision(d, 'cronologia', 'alta_evidencia', tx.slice(0, 80));
          } else if (a === 'add-contra') {
            const tx = ((Q('#dos-contra-t') || {}).value || '').trim();
            if (!tx) return;
            d.contradicciones.push({ descripcion: tx, estado: 'sin_resolver' });
            d = CORE.appendDossierRevision(d, 'contradicciones', 'alta_contradiccion', tx.slice(0, 80));
          } else if (a === 'add-hip') {
            const tx = ((Q('#dos-hip-t') || {}).value || '').trim();
            const st = (Q('#dos-hip-st') || {}).value || 'abierta';
            if (!tx) return;
            d.hipotesis.push({ texto: tx, etiqueta: 'hipotesis_de_trabajo', estado: st, fuente_ref: '' });
            d = CORE.appendDossierRevision(d, 'hipotesis', 'alta_hipotesis', '[' + st + '] ' + tx.slice(0, 80));
          } else if (a === 'add-pend') {
            const tx = ((Q('#dos-pend-t') || {}).value || '').trim();
            if (!tx) return;
            d.pendientes.push({ texto: tx });
            d = CORE.appendDossierRevision(d, 'pendientes', 'alta_pendiente', tx.slice(0, 80));
          } else if (a === 'add-conc') {
            const tx = ((Q('#dos-conc-t') || {}).value || '').trim();
            const cit = ((Q('#dos-conc-cit') || {}).value || '').trim();
            if (!tx) return;
            d.conclusiones_respaldadas.push({ texto: tx, citas: cit || 'Sin cita declarada (completar)' });
            d = CORE.appendDossierRevision(d, 'conclusiones_respaldadas', 'alta_conclusion', tx.slice(0, 80));
          } else if (a === 'exp-md') {
            dlBlob((d.id || 'dossier') + '.md', CORE.dossierToMarkdown(d, ds, tr), 'text/markdown;charset=utf-8');
            return;
          } else if (a === 'exp-json') {
            dlBlob((d.id || 'dossier') + '.json', JSON.stringify(d, null, 2), 'application/json;charset=utf-8');
            return;
          } else if (a === 'print') {
            window.print();
            return;
          }

          list[pos] = d;
          saveDossiersPro(list);
          draw();
        });

        root.addEventListener('input', e => {
          if (e.target && e.target.id === 'dos-pick-q') {
            DOS_ST.pickQ = e.target.value;
            const resBox = Q('#dos-pick-res');
            if (resBox) {
              const q = DOS_ST.pickQ.trim();
              let items = [];
              if (q.length >= 2) {
                const u = CORE.unifiedSearch(q, ds, { limit: 6, includeHistoric: true });
                items = [].concat(u.personas, u.documentos, u.licitaciones, u.organizaciones).slice(0, 14);
              }
              root._dosPickMatches = items;
              resBox.innerHTML = items.length
                ? `<div class="e10-dos-list">${items.map((m, idx) => `<div class="row2"><span><span class="tag">${hEsc(m.matchKind)}</span> <a href="${hEsc(m.href)}">${hEsc(m.title)}</a><br><small class="meta">${hEsc(m.subtitle || '')}</small></span><button type="button" class="e10-btn" data-dos-add-item="${idx}">+ Vincular</button></div>`).join('')}</div>`
                : (q.length >= 2 ? '<p class="empty">Sin coincidencias verificadas en NEWAR.</p>' : '<p class="note">Escribí al menos 2 letras para buscar en las colecciones cargadas.</p>');
            }
          }
        });
      }

      draw();

      // Panel de Investigación Reproducible Nexus (8 pasos: Pregunta -> Informe + Repetición tras OSINT)
      const nxRoot = Q('#e10-nexus-inv-panel');
      const NX_KEY = 'newar_nexus_inv_v1';
      if (nxRoot && ATLAS() && typeof ATLAS().createInvestigationCycle === 'function') {
        const loadNx = () => {
          try {
            const arr = JSON.parse(localStorage.getItem(NX_KEY) || '[]');
            return Array.isArray(arr) ? arr : [];
          } catch (_) { return []; }
        };
        const saveNx = arr => safeSetStorage(NX_KEY, JSON.stringify((arr || []).slice(0, 12)));
        let nxList = loadNx();
        const ab = getAtlasBundle();
        if (!nxList.length && ab) {
          nxList = [ATLAS().createInvestigationCycle({ titulo: 'Minería y recursos críticos en Salta', pregunta: 'Minería' }, ab)];
          saveNx(nxList);
        }
        const drawNx = () => {
          const curNx = nxList[0] || null;
          nxRoot.innerHTML = `<div class="e10-dos-card" style="margin:.75rem 0;border-color:var(--indigo)">
            <div class="traz-ficha-head">
              <div>
                <h3 class="sh" style="margin:0">Investigación Reproducible Nexus (8 Pasos: Pregunta → Fuentes → Análisis → Informe)</h3>
                <small class="meta">Conserva conclusiones previas en <code>newar_nexus_inv_v1</code> y compara deltas tras cada actualización OSINT.</small>
              </div>
              <div class="e10-chip-row">
                ${curNx ? '<button type="button" class="e10-btn" id="nx-inv-repeat">↻ Repetir y comparar novedades</button>' : ''}
                <a class="e10-btn" href="#/informes/atlas_aj:J">📄 Abrir Informes A–J →</a>
              </div>
            </div>
            <div class="ctl" style="margin-top:.45rem">
              <input type="text" id="nx-inv-q" placeholder="Ej: Minería, ProYungas, Energía, Agua, Salta…" value="${hEsc(curNx ? curNx.pregunta : 'Minería')}" style="flex:1;min-width:14rem">
              <button type="button" class="e10-btn on" id="nx-inv-run">+ Ejecutar ciclo de 8 pasos</button>
            </div>
            ${curNx ? `<div class="meta" style="margin:.35rem 0"><b>${hEsc(curNx.titulo)}</b> · Corridas preservadas: <b>${(curNx.conclusiones_previas || []).length}</b> · Última ejecución: ${hEsc(curNx.ultima_actualizacion)}${curNx.ultima_comparacion ? ` · <span class="tag ${curNx.ultima_comparacion.cambio_detectado ? 'warnc' : 'vigente'}">${curNx.ultima_comparacion.cambio_detectado ? 'Cambios detectados respecto a corrida previa' : 'Sin cambios desde corrida previa (conclusiones preservadas)'}</span>` : ''}</div>
            <div class="e10-grid" style="margin-top:.45rem">
              ${(curNx.pasos_8 || []).map(p => `<div class="e10-card"><div class="meta"><span class="tag ind">Paso ${p.paso}</span> <b>${hEsc(p.clave)}</b></div><h4 style="margin:.25rem 0">${hEsc(p.titulo)}</h4><p class="meta" style="margin:0">${hEsc(p.resumen)}</p></div>`).join('')}
            </div>` : ''}
          </div>`;
          const runBtn = Q('#nx-inv-run');
          const repBtn = Q('#nx-inv-repeat');
          if (runBtn) runBtn.addEventListener('click', () => {
            const qVal = (Q('#nx-inv-q') && Q('#nx-inv-q').value || 'Minería').trim();
            const inv = ATLAS().createInvestigationCycle({ titulo: 'Investigación Nexus: ' + qVal, pregunta: qVal }, getAtlasBundle());
            nxList.unshift(inv);
            nxList = nxList.slice(0, 10);
            saveNx(nxList);
            drawNx();
          });
          if (repBtn) repBtn.addEventListener('click', () => {
            if (!nxList.length) return;
            nxList[0] = ATLAS().repeatInvestigationCycle(nxList[0], getAtlasBundle());
            saveNx(nxList);
            drawNx();
          });
        };
        drawNx();
      }
    }, 0);

    const block = `<section id="e10-nexus-inv-panel" class="traz-sec" aria-label="Ciclo Reproducible Nexus de 8 pasos"></section>
      <section id="e10-dossiers-pro" class="traz-sec" aria-label="Dossiers de Investigación Profesional"></section>
      <div class="traz-ficha-head" style="margin-top:.75rem">
        <h3 class="sh" style="margin:0">Seguimientos estratégicos activos (${follows.filter(f => f.estado !== 'archivado').length})</h3>
        <div class="e10-chip-row"><a class="e10-btn on" href="#/seguimientos">Abrir Centro de Seguimiento Estratégico →</a><a class="e10-btn" href="#/seguimientos#seg-portabilidad">⭳ Respaldo y Portabilidad</a></div>
      </div>
      <p class="note">Se guardan en este navegador (<code>localStorage</code>) y pueden exportarse como respaldo JSON portable. NEWAR no simula monitoreo continuo en tiempo real sin ejecución de recolectores.</p>
      ${(() => {
        const activeFollows = follows.map((f, idx) => ({ f, idx })).filter(x => x.f.estado !== 'archivado');
        return activeFollows.length ? activeFollows.map(({ f, idx }) => {
          const nowCount = countEntitySignals(f.tipo, f.id);
          const diff = nowCount - (f.visto_count || 0);
          return `<div class="row2"><div><div class="nm"><span class="tag">${hEsc(f.tipo)}</span> <a href="${hEsc(f.href)}">${hEsc(f.titulo)}</a> <span class="tag">${hEsc(f.estado)}</span></div><div class="meta">Desde ${hEsc(fmtFecha(f.fecha_creacion))} · última revisión: ${hEsc(fmtFecha(f.ultima_revision))} · registros detectados: ${nowCount}${diff > 0 ? ` (<b style="color:var(--pos)">+${diff} nuevos</b>)` : ''}</div></div><button type="button" class="e10-btn" data-e10-unfollow="${idx}">Dejar de seguir</button></div>`;
        }).join('') : '<p class="empty">Todavía no tenés seguimientos estratégicos activos. Usá «☆ Seguir» en cualquier ficha o creá uno en <a href="#/seguimientos">Seguimientos →</a>.</p>';
      })()}
      ${alertsHtml}`;
    return ONBOARDING_HTML + `<div id="e10-casos-top"></div>` + block + `<details style="margin-top:1rem"><summary><b>Mesa clásica de casos y apuntes rápidos (<code>newar_casos_v1</code>)</b></summary>${legacyHtml}</details>`;
  };

  /* ---------- 8A-BIS) CENTRO DE SEGUIMIENTO ESTRATÉGICO Y PORTABILIDAD (#/seguimientos) ---------- */
  const SEG_PREFS_KEY = 'newar_seg_prefs_v1';
  const loadSegPrefs = () => {
    try {
      const o = JSON.parse(localStorage.getItem(SEG_PREFS_KEY) || '{}');
      return (o && typeof o === 'object') ? o : {};
    } catch (_) { return {}; }
  };
  const saveSegPref = (id, freq, srcFocus) => {
    const map = loadSegPrefs();
    map[id] = { frecuencia: freq || 'semanal', fuente_foco: srcFocus || 'todas' };
    safeSetStorage(SEG_PREFS_KEY, JSON.stringify(map));
  };
  const SEG_ST = { filterEstado: 'activo', filterTipo: '', activeId: '', portMsg: '', portErr: '' };
  const FOLLOW_TYPE_LABELS = {
    persona: 'Persona pública',
    institucion: 'Institución / Poder',
    organismo: 'Organismo público',
    empresa: 'Empresa / Proveedor',
    contratacion: 'Contratación puntual',
    licitacion: 'Licitación / Procedimiento',
    tematica_legislativa: 'Temática legislativa / Comisión',
    normativa: 'Normativa / Ley / Decreto',
    municipio: 'Municipio / Departamento',
    acontecimiento: 'Acontecimiento / Expediente',
    dossier: 'Dossier de investigación',
    investigacion: 'Línea de investigación',
    busqueda: 'Búsqueda / Palabra clave'
  };

  V.seguimientos = spec => {
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const dosList = loadDossiersPro();

    setTimeout(() => {
      const root = Q('#e10-seg-root');
      if (!root) return;

      const draw = () => {
        const list = getFollows();
        const legacyOnly = getAllFollows().filter(af => !list.some(f => f.tipo === af.tipo && f.id === af.id));
        const allSnaps = getSnapshots();
        const prevGlobalSnap = allSnaps.length ? allSnaps[allSnaps.length - 1] : null;
        const currGlobalSnap = CORE.buildDatasetSnapshot(ds, tr);
        const globalDiff = prevGlobalSnap
          ? CORE.detectSnapshotChanges(prevGlobalSnap, currGlobalSnap, { follows: list, dossiers: dosList, datasets: ds, traceIndex: tr })
          : CORE.detectSnapshotChanges(null, currGlobalSnap, { follows: list, dossiers: dosList, datasets: ds, traceIndex: tr });

        const visible = list.filter(f => {
          if (SEG_ST.filterEstado !== 'todos' && f.estado !== SEG_ST.filterEstado) return false;
          if (SEG_ST.filterTipo && f.tipo !== SEG_ST.filterTipo) return false;
          return true;
        });

        let cur = list.find(f => f.id === SEG_ST.activeId) || visible[0] || list[0] || null;
        if (cur) SEG_ST.activeId = cur.id;

        const evCur = cur ? CORE.evaluateStrategicFollow(cur, ds, tr, dosList, cur.ultimo_snapshot || prevGlobalSnap) : null;
        root._curEval = evCur;
        root._currGlobalSnap = currGlobalSnap;

        const segPrefs = loadSegPrefs();
        const curPref = cur ? (segPrefs[cur.id] || { frecuencia: 'semanal', fuente_foco: 'todas' }) : { frecuencia: 'semanal', fuente_foco: 'todas' };
        const detailHtml = cur ? `<div class="e10-dos-card" style="margin-top:.75rem">
          <div class="traz-ficha-head">
            <div>
              <div class="meta">
                <span class="tag ${cur.estado === 'activo' ? 'vigente' : (cur.estado === 'pausado' ? 'warnc' : 'negativo')}">${hEsc(cur.estado.toUpperCase())}</span>
                <span class="tag ind">${hEsc(FOLLOW_TYPE_LABELS[cur.tipo] || cur.tipo)}</span>
                <code>${hEsc(cur.id)}</code>
              </div>
              <h3 class="sh" style="margin:.3rem 0">${hEsc(cur.nombre)}</h3>
              <div class="meta"><b>Creado:</b> ${hEsc(fmtFecha(cur.fecha_creacion))} · <b>Última revisión:</b> ${hEsc(fmtFecha(cur.ultima_revision))} · <b>Última act. datos:</b> ${hEsc(fmtFecha(cur.ultima_actualizacion_disponible) || 'Al crear')} · <b>Revisión sugerida:</b> ${hEsc(curPref.frecuencia)} · <b>Fuente foco:</b> ${hEsc(curPref.fuente_foco)}</div>
            </div>
            <div class="e10-chip-row">
              <button type="button" class="e10-btn on" data-seg-act="checkpoint">✓ Registrar punto de control</button>
              <a class="e10-btn" href="#/informes/briefing:${encodeURIComponent('follow:' + cur.id)}">📄 Briefing de novedades</a>
              ${cur.estado === 'activo' ? `<button type="button" class="e10-btn" data-seg-act="pause">⏸ Pausar</button>` : ''}
              ${cur.estado === 'pausado' ? `<button type="button" class="e10-btn" data-seg-act="resume">▶ Reanudar</button>` : ''}
              ${cur.estado !== 'archivado' ? `<button type="button" class="e10-btn" data-seg-act="archive">🗄 Archivar</button>` : `<button type="button" class="e10-btn on" data-seg-act="recover">↺ Recuperar seguimiento</button>`}
            </div>
          </div>

          ${cur.objetivo ? `<p class="meta" style="margin:.45rem 0"><b>Objetivo:</b> ${hEsc(cur.objetivo)}</p>` : ''}
          ${cur.observaciones ? `<p class="meta" style="margin:.25rem 0"><b>Observaciones:</b> ${hEsc(cur.observaciones)}</p>` : ''}
          ${cur.entidades_relacionadas.length ? `<div class="meta"><b>Términos / entidades monitoreadas:</b> ${cur.entidades_relacionadas.map(x => `<span class="tag">${hEsc(x)}</span>`).join(' ')}</div>` : ''}
          ${evCur && evCur.dossiers_relacionados.length ? `<div class="meta" style="margin-top:.3rem"><b>Dossiers relacionados (${evCur.dossiers_relacionados.length}):</b> ${evCur.dossiers_relacionados.map(dr => `<a href="${hEsc(dr.href)}">${hEsc(dr.titulo)}</a>`).join(' · ')}</div>` : ''}

          <div class="e10-dos-card" style="margin:.65rem 0;background:var(--paper)">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Novedades detectadas (${evCur ? evCur.novedades_count : 0})</h4>
              <span class="meta">Prioridad operativa basada en documento primario, modificación sustantiva y ventana temporal (sin rankings políticos)</span>
            </div>
            ${evCur && evCur.novedades.length ? evCur.novedades.slice(0, 25).map((n, nIdx) => `<div class="e10-stmt">
              <div class="traz-ficha-head">
                <div class="meta">
                  <span class="tag ${n.relevancia_operativa === 'alta' ? 'negativo' : (n.relevancia_operativa === 'media' ? 'warnc' : '')}">Prioridad ${hEsc(n.relevancia_operativa)} (${n.puntaje_transparente} pts)</span>
                  <span class="tag ind">${hEsc(n.tipo_novedad.replace(/_/g, ' '))}</span>
                  · <b>Pub.:</b> ${hEsc(n.fecha_publicacion || 's/f')} · <b>Recol.:</b> ${hEsc(n.fecha_recoleccion || 's/f')} · <b>Detec.:</b> ${hEsc(n.fecha_deteccion || 's/f')}
                </div>
                ${dosList.length ? `<button type="button" class="e10-btn" data-seg-inc="${nIdx}">📁 Incorporar a dossier activo</button>` : ''}
              </div>
              <div class="nm" style="margin:.25rem 0">${hEsc(n.elemento_afectado)}</div>
              <div class="e10-cmp-pair">
                <div class="e10-cmp-col"><small class="meta"><b>Estado anterior:</b><br>${hEsc(n.estado_anterior)}</small></div>
                <div class="e10-cmp-col"><small class="meta"><b>Estado nuevo:</b><br>${hEsc(n.estado_nuevo)}</small></div>
              </div>
              <div class="meta"><b>Criterios de prioridad:</b> ${hEsc((n.importancia_criterios || []).join(' · '))}</div>
              <div class="meta"><b>Fuente:</b> ${hEsc(n.fuente)}${n.documento_respaldo && n.documento_respaldo.href ? ` · <a href="${hEsc(n.documento_respaldo.href)}">ver en NEWAR →</a>` : ''}${n.documento_respaldo && n.documento_respaldo.url ? ` · <a href="${hUrl(n.documento_respaldo.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>
              ${(n.dossiers_relacionados || []).length ? `<div class="meta"><b>Impacto sugerido en dossiers (por verificar):</b> ${n.dossiers_relacionados.map(dr => `<a href="${hEsc(dr.href)}">${hEsc(dr.titulo)}</a>`).join(' · ')}</div>` : ''}
            </div>`).join('') : '<p class="empty">Sin novedades pendientes respecto al último snapshot guardado para este seguimiento. Usá «✓ Registrar punto de control» para fijar la línea base o compará tras actualizar los recolectores.</p>'}
          </div>

          <details open style="margin-top:.6rem">
            <summary><b>Memoria operativa y puntos de control históricos (${cur.historial_novedades.length}) · Documentos asociados (${cur.documentos_asociados.length})</b></summary>
            <div class="e10-dos-list" style="margin-top:.45rem">
              ${cur.historial_novedades.slice().reverse().map(ch => `<div class="e10-tl-it">
                <div class="meta"><code>${hEsc(fmtFecha(ch.fecha_registro))}</code> · Hash <code>${hEsc(ch.snapshot_hash)}</code> · Docs: <b>${ch.documentos_disponibles_count || 0}</b> · Novedades: <b>${ch.novedades_detectadas_count || 0}</b></div>
                <div class="nm">${hEsc(ch.resumen_estado)}</div>
                <div class="meta">${hEsc(ch.nota || '')} · Fuentes ok: ${hEsc((ch.fuentes_consultadas || []).slice(0, 4).join(', '))}</div>
              </div>`).join('') || '<p class="note">Sin puntos de control históricos todavía. Pulsá «✓ Registrar punto de control» para congelar la foto actual de este seguimiento.</p>'}
            </div>
          </details>
        </div>` : '<div class="traz-empty">No hay seguimientos en esta vista. Creá un seguimiento estratégico arriba o ajustá los filtros.</div>';

        root.innerHTML = `<div class="e10-card">
            <div class="traz-ficha-head">
              <div>
                <h3 class="sh" style="margin:0">Comparación global de instantáneas y salud de recolectores</h3>
                <span class="meta">Snapshot previo: ${hEsc(prevGlobalSnap ? fmtFecha(prevGlobalSnap.captured_at) : 'Sin línea base guardada')} · Hash actual: <code>${hEsc(currGlobalSnap.dataset_hash)}</code> · ${globalDiff.solo_formato_sin_cambios ? 'Sin cambios de contenido respecto a la última línea base' : globalDiff.total + ' diferencia(s) detectada(s)'}</span>
              </div>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn on" data-seg-act="save-global-snap">💾 Guardar punto de control global (${allSnaps.length})</button>
                <a class="e10-btn" href="#/informes/briefing:general">📄 Generar Briefing Ejecutivo</a>
              </div>
            </div>
            <div class="boxes" style="margin-top:.55rem">
              <div class="box"><b>${list.filter(f => f.estado === 'activo').length}</b><span>Seguimientos activos</span></div>
              <div class="box"><b>${list.filter(f => f.estado === 'pausado').length}</b><span>Pausados</span></div>
              <div class="box"><b>${list.filter(f => f.estado === 'archivado').length}</b><span>Archivados (recuperables)</span></div>
              <div class="box"><b>${globalDiff.fuentes_con_problema}</b><span>Fuentes con falla/sin act.</span></div>
              <div class="box"><b>${currGlobalSnap.counts.documentos}</b><span>Documentos indexados</span></div>
            </div>
            <p class="note">Las comparaciones usan hashes normalizados de contenido (ignoran formato o reordenamiento de claves) y separan fecha de hecho, publicación, recolección y detección.</p>
          </div>

          <div class="e10-dos-card" style="margin:.75rem 0">
            <h4 style="margin:0 0 .45rem">Nuevo Seguimiento Estratégico (13 tipos de blancos)</h4>
            <div class="e10-dos-grid">
              <label class="meta"><b>Tipo de seguimiento</b>
                <select id="seg-new-tipo" style="width:100%;margin-top:.2rem">
                  ${CORE.VALID_FOLLOW_TYPES.map(tp => `<option value="${hEsc(tp)}">${hEsc(FOLLOW_TYPE_LABELS[tp] || tp)}</option>`).join('')}
                </select>
              </label>
              <label class="meta"><b>Nombre del blanco / tema / norma</b>
                <input type="text" id="seg-new-nom" placeholder="Ej. Ministerio de Salud Pública, Decreto 123, Salta Salud…" style="width:100%;margin-top:.2rem">
              </label>
            </div>
            <div class="e10-dos-grid">
              <label class="meta"><b>Objetivo estratégico</b>
                <input type="text" id="seg-new-obj" placeholder="Qué cambios querés monitorear…" style="width:100%;margin-top:.2rem">
              </label>
              <label class="meta"><b>Entidades relacionadas (separadas por coma)</b>
                <input type="text" id="seg-new-ents" placeholder="Ej. Salud Pública, IPS, Presupuesto 2027" style="width:100%;margin-top:.2rem">
              </label>
            </div>
            <div class="e10-dos-grid" style="margin-top:.4rem">
              <label class="meta"><b>Cadencia de revisión del analista (manual/post-corrida)</b>
                <select id="seg-new-freq" style="width:100%;margin-top:.2rem">
                  <option value="semanal">Semanal (al revisar snapshot)</option>
                  <option value="post_jornada">Tras actualización de recolectores</option>
                  <option value="manual">Bajo demanda (manual)</option>
                </select>
              </label>
              <label class="meta"><b>Fuentes prioritarias a vigilar</b>
                <select id="seg-new-src" style="width:100%;margin-top:.2rem">
                  <option value="todas">Todas las fuentes NEWAR</option>
                  <option value="boletin_y_compras">Boletín Oficial y Compras CKAN</option>
                  <option value="legislatura">Órdenes del Día y Legislatura</option>
                  <option value="estadisticas_y_atlas">Motor Estadístico y Atlas OSINT</option>
                </select>
              </label>
            </div>
            <div class="ctl" style="margin-top:.45rem">
              <select id="seg-new-dos" aria-label="Vincular a dossier"><option value="">(Opcional) Vincular a dossier existente…</option>${dosList.map(d => `<option value="${hEsc(d.id)}">${hEsc(d.titulo)}</option>`).join('')}</select>
              <input type="text" id="seg-new-obs" placeholder="Observaciones iniciales…" style="flex:1;min-width:12rem">
              <button type="button" class="e10-btn on" data-seg-act="create">+ Crear seguimiento con línea base</button>
            </div>
          </div>

          <div class="e10-dos-card">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Seguimientos guardados (${visible.length} de ${list.length})</h4>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn${SEG_ST.filterEstado === 'activo' ? ' on' : ''}" data-seg-fil="activo">Activos</button>
                <button type="button" class="e10-btn${SEG_ST.filterEstado === 'pausado' ? ' on' : ''}" data-seg-fil="pausado">Pausados</button>
                <button type="button" class="e10-btn${SEG_ST.filterEstado === 'archivado' ? ' on' : ''}" data-seg-fil="archivado">Archivados</button>
                <button type="button" class="e10-btn${SEG_ST.filterEstado === 'todos' ? ' on' : ''}" data-seg-fil="todos">Todos</button>
                <select id="seg-fil-tipo" aria-label="Filtrar por tipo">
                  <option value="">Todos los tipos</option>
                  ${CORE.VALID_FOLLOW_TYPES.map(tp => `<option value="${hEsc(tp)}"${SEG_ST.filterTipo === tp ? ' selected' : ''}>${hEsc(FOLLOW_TYPE_LABELS[tp] || tp)}</option>`).join('')}
                </select>
              </div>
            </div>
            ${visible.length ? `<div class="e10-chip-row" style="margin-top:.5rem">${visible.map(f => `<button type="button" class="e10-btn${cur && cur.id === f.id ? ' on' : ''}" data-seg-sel="${hEsc(f.id)}">${hEsc(f.nombre)} <small>(${hEsc(f.tipo)} · ${f.estado})</small></button>`).join('')}</div>` : ''}
            ${legacyOnly.length ? `<p class="meta" style="margin-top:.4rem">Además tenés ${legacyOnly.length} seguimiento(s) rápidos heredados de fichas clásicas (<code>newar_sigue_v1</code>). <button type="button" class="e10-btn" data-seg-act="import-sigue">Importar al Centro Estratégico</button></p>` : ''}
          </div>
          ${detailHtml}

          ${(() => {
            const shSeg = getStorageHealth();
            return `<section id="seg-portabilidad" class="e10-dos-card" style="margin-top:.9rem">
            <div class="traz-ficha-head">
              <div>
                <h3 class="sh" style="margin:0">Portabilidad, Respaldo y Continuidad entre Dispositivos</h3>
                <span class="meta">Exportá e importá todo tu espacio (dossiers, seguimientos, historial y snapshots) en formato JSON portable con verificación de hash, sin duplicación ni pérdida de conclusiones.</span>
              </div>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn on" data-seg-act="exp-bundle">⭳ Exportar respaldo completo (.json)</button>
                <button type="button" class="e10-btn" data-seg-act="restore-auto">↺ Recuperar respaldo automático local</button>
              </div>
            </div>
            <div class="boxes" style="margin:.55rem 0">
              <div class="box"><b>${shSeg.kb_used} KB</b><span>Uso local en navegador</span></div>
              <div class="box"><b>${shSeg.last_autobackup_at ? hEsc(fmtFecha(shSeg.last_autobackup_at)) : 'Sin datos'}</b><span>Último autorespaldo</span></div>
              <div class="box"><b>${shSeg.last_exported_at ? hEsc(fmtFecha(shSeg.last_exported_at)) : 'Pendiente'}</b><span>Última exportación .json</span></div>
              <div class="box"><b>${shSeg.dirty_edits}</b><span>Ediciones desde exportación</span></div>
            </div>
            ${shSeg.last_error ? `<p class="warn">${hEsc(shSeg.last_error)}</p>` : ''}
            ${shSeg.corrupted_keys.length ? `<p class="warn">Claves recuperadas tras error JSON: <code>${hEsc(shSeg.corrupted_keys.join(', '))}</code>.</p>` : ''}
            ${shSeg.needs_export_reminder ? `<p class="note">Tenés <b>${shSeg.dirty_edits}</b> cambios locales sin exportar en archivo <code>.json</code>.</p>` : ''}
            <div class="ctl" style="margin-top:.55rem">
              <label class="meta">Importar / restaurar respaldo JSON: <input type="file" id="seg-imp-file" accept=".json,application/json"></label>
              <button type="button" class="e10-btn" data-seg-act="imp-bundle">⬆ Importar y fusionar sin duplicar</button>
            </div>
            ${SEG_ST.portMsg ? `<p class="note" style="color:var(--pos);font-weight:600">${hEsc(SEG_ST.portMsg)}</p>` : ''}
            ${SEG_ST.portErr ? `<p class="warn">${hEsc(SEG_ST.portErr)}</p>` : ''}
          </section>`;
          })()}`;
      };

      if (!root._segWired) {
        root._segWired = true;
        root.addEventListener('change', e => {
          if (e.target && e.target.id === 'seg-fil-tipo') {
            SEG_ST.filterTipo = e.target.value;
            draw();
          }
        });
        root.addEventListener('click', e => {
          const fil = e.target.closest && e.target.closest('[data-seg-fil]');
          if (fil) { SEG_ST.filterEstado = fil.dataset.segFil; draw(); return; }
          const sel = e.target.closest && e.target.closest('[data-seg-sel]');
          if (sel) { SEG_ST.activeId = sel.dataset.segSel; draw(); return; }

          const incBtn = e.target.closest && e.target.closest('[data-seg-inc]');
          if (incBtn && root._curEval) {
            const nIdx = parseInt(incBtn.dataset.segInc, 10);
            const nov = root._curEval.novedades && root._curEval.novedades[nIdx];
            const dList = loadDossiersPro();
            const targetDos = dList.find(d => d.id === DOS_ST.activeId) || dList.find(d => d.estado === 'activo') || dList[0];
            if (nov && targetDos) {
              const updated = CORE.incorporateNoveltyIntoDossier(targetDos, {
                titulo: nov.elemento_afectado,
                estado_nuevo: nov.estado_nuevo,
                fecha_publicacion: nov.fecha_publicacion,
                fuente: nov.fuente,
                url: nov.documento_respaldo && nov.documento_respaldo.url,
                href: nov.documento_respaldo && nov.documento_respaldo.href,
                doc_id: (nov.tipo_novedad === 'nuevo_documento' && nov.documento_respaldo) ? nov.documento_respaldo.doc_id : ''
              }, nov.tipo_novedad === 'nuevo_documento' ? 'documento' : (nov.tipo_novedad === 'nueva_contratacion' ? 'contratacion' : 'hecho'));
              const pos = dList.findIndex(x => x.id === updated.id);
              if (pos >= 0) dList[pos] = updated;
              saveDossiersPro(dList);
              incBtn.textContent = '✓ Incorporado a: ' + updated.titulo.slice(0, 22);
              incBtn.classList.add('on');
            }
            return;
          }

          const actBtn = e.target.closest && e.target.closest('[data-seg-act]');
          if (!actBtn) return;
          const act = actBtn.dataset.segAct;
          const list = getFollows();

          if (act === 'create') {
            const nom = ((Q('#seg-new-nom') || {}).value || '').trim();
            if (!nom) return;
            const tipo = (Q('#seg-new-tipo') || {}).value || 'persona';
            const obj = ((Q('#seg-new-obj') || {}).value || '').trim();
            const ents = (((Q('#seg-new-ents') || {}).value || '').split(',').map(x => x.trim()).filter(Boolean));
            const dosId = (Q('#seg-new-dos') || {}).value || '';
            const obs = ((Q('#seg-new-obs') || {}).value || '').trim();
            const freq = (Q('#seg-new-freq') || {}).value || 'semanal';
            const srcF = (Q('#seg-new-src') || {}).value || 'todas';
            const rawF = CORE.normalizeStrategicFollow({
              tipo,
              nombre: nom,
              titulo: nom,
              objetivo: obj,
              entidades_relacionadas: ents,
              investigaciones_vinculadas: dosId ? [dosId] : [],
              observaciones: obs,
              href: '#/seguimientos'
            });
            const withChk = CORE.recordFollowCheckpoint(rawF, ds, tr, dosList, 'Creación y línea base inicial');
            saveSegPref(withChk.id, freq, srcF);
            list.unshift(withChk);
            SEG_ST.activeId = withChk.id;
            SEG_ST.filterEstado = 'activo';
            setFollows(list);
            draw();
            return;
          }

          if (act === 'save-global-snap') {
            const snaps = getSnapshots();
            snaps.push(root._currGlobalSnap || CORE.buildDatasetSnapshot(ds, tr));
            saveSnapshots(snaps);
            saveAutoBackup(null, list);
            SEG_ST.portMsg = 'Punto de control global guardado (' + snaps.length + ' snapshots acumulados).';
            SEG_ST.portErr = '';
            draw();
            return;
          }

          if (act === 'import-sigue') {
            const allF = getAllFollows();
            setFollows(allF);
            draw();
            return;
          }

          if (act === 'exp-bundle') {
            const bdl = exportBundle();
            dlBlob('newar-respaldo-espacio-' + CORE.isoDay(new Date().toISOString()) + '.json', JSON.stringify(bdl, null, 2), 'application/json;charset=utf-8');
            markWorkspaceExported();
            SEG_ST.portMsg = 'Respaldo exportado (' + bdl.counts.dossiers_pro + ' dossiers, ' + bdl.counts.seguimientos + ' seguimientos). Hash: ' + bdl.integrity_hash;
            SEG_ST.portErr = '';
            draw();
            return;
          }

          if (act === 'restore-auto') {
            const r = restoreAutoBackup();
            if (r.bundle_ok) {
              SEG_ST.portMsg = r.summary;
              SEG_ST.portErr = '';
            } else {
              SEG_ST.portErr = r.error || 'No se pudo restaurar el respaldo automático.';
              SEG_ST.portMsg = '';
            }
            draw();
            return;
          }

          if (act === 'imp-bundle') {
            const inp = Q('#seg-imp-file');
            const file = inp && inp.files && inp.files[0];
            if (!file) {
              SEG_ST.portErr = 'Seleccioná primero un archivo JSON exportado desde NEWAR.';
              SEG_ST.portMsg = '';
              draw();
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              const r = importBundle(String(reader.result || ''));
              if (r && r.bundle_ok) {
                SEG_ST.portMsg = r.summary + (r.conflicts && r.conflicts.length ? ' Conflictos detectados: ' + r.conflicts.map(c => c.detalle).join('; ') : '');
                SEG_ST.portErr = '';
              } else {
                SEG_ST.portErr = (r && r.error) || 'Archivo inválido o verificación de hash fallida.';
                SEG_ST.portMsg = '';
              }
              draw();
            };
            reader.readAsText(file, 'utf-8');
            return;
          }

          const pos = list.findIndex(f => f.id === SEG_ST.activeId);
          if (pos < 0) return;
          let f = list[pos];
          if (act === 'checkpoint') {
            f = CORE.recordFollowCheckpoint(f, ds, tr, dosList, 'Revisión manual desde Centro de Seguimiento');
          } else if (act === 'pause') {
            f.estado = 'pausado';
          } else if (act === 'resume') {
            f.estado = 'activo';
          } else if (act === 'archive') {
            f.estado = 'archivado';
          } else if (act === 'recover') {
            f.estado = 'activo';
          }
          list[pos] = f;
          setFollows(list);
          draw();
        });
      }

      draw();
    }, 0);

    return `<h2 class="sec">Centro de Seguimiento Estratégico y Continuidad</h2>
      <p class="lede">Creá y gestioná seguimientos de personas, instituciones, organismos, empresas, licitaciones, normas, temáticas legislativas, municipios o dossiers. Detectá cambios reales mediante snapshots comparables, evaluá su prioridad operativa transparente y exportá tu espacio de trabajo portátil.</p>
      <div id="e10-seg-root"><p class="note" role="status">Cargando centro de seguimiento estratégico…</p></div>`;
  };

  /* ---------- 8B) GENERADOR DE INFORMES PROFESIONALES A–E + A–J ATLAS + DOSSIER + BRIEFING (#/informes) ---------- */
  V.informes = spec => {
    if (spec && spec.includes(':')) {
      const col = spec.indexOf(':');
      const k = spec.slice(0, col);
      const t = decodeURIComponent(spec.slice(col + 1));
      if (['institucional', 'persona', 'legislativo', 'economico', 'electoral', 'dossier', 'briefing', 'atlas_aj', 'estadistico_aj'].includes(k)) {
        INFORMES_ST.kind = k;
        INFORMES_ST.target = t;
      }
    }

    const ds = buildCoreDatasets();
    const tr = getTrace();
    const dosList = loadDossiersPro();
    const allFollows = getAllFollows();
    const instList = CORE.buildInstitutionalIntelligence(ds, tr).organismos || [];
    const eco = CORE.buildEconomicIntelligence(ds);
    const aMod = ATLAS();
    const ab = aMod ? getAtlasBundle() : null;
    const sMod = ESTAT();
    const statIdx = sMod ? getStatIndex() : null;

    const targetChoices = () => {
      if (INFORMES_ST.kind === 'estadistico_aj') {
        return (sMod && Array.isArray(sMod.STATISTICAL_REPORT_MODELS_AJ) ? sMod.STATISTICAL_REPORT_MODELS_AJ : []).map(m => ({ id: m.codigo, label: 'Modelo ' + m.codigo + ' · ' + m.nombre }));
      }
      if (INFORMES_ST.kind === 'atlas_aj') {
        return (aMod && Array.isArray(aMod.REPORT_MODELS_AJ) ? aMod.REPORT_MODELS_AJ : []).map(m => ({ id: m.codigo, label: 'Modelo ' + m.codigo + ' · ' + m.nombre }));
      }
      if (INFORMES_ST.kind === 'briefing') {
        return [{ id: 'general', label: 'Briefing Ejecutivo General (todos los seguimientos y dossiers)' }]
          .concat(allFollows.map(f => ({ id: 'follow:' + f.id, label: 'Seguimiento: ' + f.nombre + ' (' + f.tipo + ')' })))
          .concat(dosList.map(d => ({ id: 'dossier:' + d.id, label: 'Dossier: ' + d.titulo })));
      }
      if (INFORMES_ST.kind === 'dossier') return dosList.map(d => ({ id: d.id, label: d.titulo + ' (' + d.estado + ')' }));
      if (INFORMES_ST.kind === 'persona') return (ds.personas || []).slice(0, 300).map(p => ({ id: p.id, label: p.nombre + ' — ' + p.cargo }));
      if (INFORMES_ST.kind === 'economico') return [{ id: '', label: 'Panorama económico general (CKAN + Boletín + Obras)' }].concat((eco.organismos_cruzados || []).slice(0, 40).map(o => ({ id: o.nombre, label: o.nombre + ' (' + o.ckan_procedimientos + ' CKAN / ' + o.boletin_avisos + ' Bol.)' })));
      if (INFORMES_ST.kind === 'legislativo') return [{ id: '', label: 'Todas las cámaras y órdenes del día' }, { id: 'Presupuesto', label: 'Materia: Presupuesto' }, { id: 'Senado', label: 'Cámara de Senadores de Salta' }, { id: 'Diputados', label: 'Cámara de Diputados de Salta' }, { id: 'Concejo', label: 'Concejo Deliberante de Salta' }];
      if (INFORMES_ST.kind === 'electoral') return [{ id: '', label: 'Escenario electoral y cobertura territorial (60 municipios)' }];
      return instList.map(o => ({ id: o.nombre, label: o.nombre + ' (' + o.ambito + ')' }));
    };

    const choices = targetChoices();
    if ((INFORMES_ST.kind === 'atlas_aj' || INFORMES_ST.kind === 'estadistico_aj') && !choices.some(c => c.id === INFORMES_ST.target) && choices.length) {
      INFORMES_ST.target = choices[0].id;
    } else if (INFORMES_ST.kind === 'dossier' && !dosList.some(d => d.id === INFORMES_ST.target) && dosList.length) {
      INFORMES_ST.target = dosList[0].id;
    } else if (INFORMES_ST.kind === 'briefing' && !choices.some(c => c.id === INFORMES_ST.target)) {
      INFORMES_ST.target = 'general';
    } else if (INFORMES_ST.kind === 'persona' && !INFORMES_ST.target && choices.length) {
      INFORMES_ST.target = choices[0].id;
    } else if (INFORMES_ST.kind === 'institucional' && !INFORMES_ST.target && choices.length) {
      INFORMES_ST.target = choices[0].id;
    }

    let escParsed = null;
    if (INFORMES_ST.kind === 'electoral') {
      try { escParsed = JSON.parse(INFORMES_ST.escenarioRaw); } catch (_) { escParsed = null; }
    }

    const selDossier = INFORMES_ST.kind === 'dossier' ? dosList.find(d => d.id === INFORMES_ST.target) : null;
    const perfilUso = getPerfilUso();
    let briefObj = null;
    let rep = null;
    let atlasRep = null;
    let estRep = null;

    if (INFORMES_ST.kind === 'estadistico_aj' && sMod && statIdx && typeof sMod.generateStatisticalReport === 'function') {
      estRep = sMod.generateStatisticalReport(INFORMES_ST.target || 'A', { query: INFORMES_ST.statQ }, statIdx, ds);
    } else if (INFORMES_ST.kind === 'atlas_aj' && aMod && ab && typeof aMod.generateStrategicAtlasReport === 'function') {
      atlasRep = aMod.generateStrategicAtlasReport(INFORMES_ST.target || 'J', {
        sector: INFORMES_ST.atlasSector,
        territorio: INFORMES_ST.atlasTerr,
        query: INFORMES_ST.atlasQ
      }, ab);
    } else if (INFORMES_ST.kind === 'briefing') {
      const tStr = String(INFORMES_ST.target || 'general');
      const fId = tStr.startsWith('follow:') ? tStr.slice(7) : '';
      const dId = tStr.startsWith('dossier:') ? tStr.slice(8) : '';
      briefObj = CORE.generateStrategicBriefing({ desde: INFORMES_ST.desde, hasta: INFORMES_ST.hasta, followId: fId, dossierId: dId }, allFollows, dosList, ds, tr);
    } else {
      rep = (INFORMES_ST.kind === 'dossier' && !selDossier)
        ? null
        : CORE.generateProfessionalReport(INFORMES_ST.kind, INFORMES_ST.target, ds, tr, { dossier: selDossier, perfilUso, escenario: escParsed });
    }

    const perfilNotes = {
      'NEWAR Ciudadano': 'Lectura pública transparente: acceso abierto a hechos verificados, fuentes y límites sin complejidad técnica innecesaria.',
      'NEWAR Professional': 'Investigación aplicada para consultores, periodistas, abogados y legisladores: incluye dossiers, trazabilidad y entregables A–E + A–J + briefings completos.',
      'NEWAR Institutional': 'Uso institucional conceptual para municipios, legislaturas y organismos públicos: diagnósticos territoriales, gestión y trazabilidad (sin multiusuario real en esta etapa).',
      'NEWAR Enterprise': 'Seguimiento sectorial e institucional ampliado: auditoría cruzada de carteras de organismos, radar temático y anexos metodológicos completos.'
    };
    const wsMod = WORKSPACE();

    setTimeout(() => {
      const kEl = Q('#inf-kind'), tEl = Q('#inf-target'), pEl = Q('#inf-perfil'), eEl = Q('#inf-esc-json');
      const d1El = Q('#inf-bf-d1'), d2El = Q('#inf-bf-d2'), atSecEl = Q('#inf-atlas-sec'), atQEl = Q('#inf-atlas-q'), stQEl = Q('#inf-stat-q');
      const mdBtn = Q('#inf-dl-md'), csvBtn = Q('#inf-dl-csv'), jsBtn = Q('#inf-dl-json'), prBtn = Q('#inf-print'), svBtn = Q('#inf-save-dos');
      if (kEl) kEl.addEventListener('change', () => { INFORMES_ST.kind = kEl.value; INFORMES_ST.target = ''; location.hash = '#/informes/' + encodeURIComponent(INFORMES_ST.kind) + ':'; route(); });
      if (tEl) tEl.addEventListener('change', () => { INFORMES_ST.target = tEl.value; location.hash = '#/informes/' + encodeURIComponent(INFORMES_ST.kind) + ':' + encodeURIComponent(INFORMES_ST.target); route(); });
      if (pEl) pEl.addEventListener('change', () => { setPerfilUso(pEl.value); route(); });
      if (eEl) eEl.addEventListener('change', () => { INFORMES_ST.escenarioRaw = eEl.value; route(); });
      if (d1El) d1El.addEventListener('change', () => { INFORMES_ST.desde = d1El.value; route(); });
      if (d2El) d2El.addEventListener('change', () => { INFORMES_ST.hasta = d2El.value; route(); });
      if (atSecEl) atSecEl.addEventListener('change', () => { INFORMES_ST.atlasSector = atSecEl.value; route(); });
      if (atQEl) atQEl.addEventListener('change', () => { INFORMES_ST.atlasQ = atQEl.value; route(); });
      if (stQEl) stQEl.addEventListener('change', () => { INFORMES_ST.statQ = stQEl.value; route(); });
      QA('[data-inf-model10]').forEach(b => b.addEventListener('click', () => {
        INFORMES_ST.kind = b.dataset.infModel10 || 'institucional';
        INFORMES_ST.target = b.dataset.infTarget10 || '';
        location.hash = '#/informes/' + encodeURIComponent(INFORMES_ST.kind) + ':' + encodeURIComponent(INFORMES_ST.target);
        route();
      }));
      if (mdBtn) {
        if (estRep && sMod && typeof sMod.statisticalReportToMarkdown === 'function') mdBtn.addEventListener('click', () => dlBlob(`informe-estadistico-modelo-${estRep.modelo}.md`, sMod.statisticalReportToMarkdown(estRep), 'text/markdown;charset=utf-8'));
        else if (atlasRep && aMod && typeof aMod.strategicReportToMarkdown === 'function') mdBtn.addEventListener('click', () => dlBlob(`informe-nexus-modelo-${atlasRep.modelo}.md`, aMod.strategicReportToMarkdown(atlasRep), 'text/markdown;charset=utf-8'));
        else if (briefObj) mdBtn.addEventListener('click', () => dlBlob('briefing-estrategico-newar.md', CORE.briefingToMarkdown(briefObj), 'text/markdown;charset=utf-8'));
        else if (rep) mdBtn.addEventListener('click', () => dlBlob(`informe-${INFORMES_ST.kind}.md`, CORE.reportToMarkdown(rep), 'text/markdown;charset=utf-8'));
      }
      if (csvBtn && wsMod && typeof wsMod.reportToCSV === 'function') {
        csvBtn.addEventListener('click', () => {
          const csvTxt = wsMod.reportToCSV(INFORMES_ST.kind, { rep, briefObj, atlasRep, estRep });
          const fname = estRep ? `informe-estadistico-${estRep.modelo}.csv` : (atlasRep ? `informe-nexus-${atlasRep.modelo}.csv` : `informe-${INFORMES_ST.kind}.csv`);
          dlBlob(fname, csvTxt, 'text/csv;charset=utf-8');
        });
      }
      if (jsBtn) {
        if (estRep) jsBtn.addEventListener('click', () => dlBlob(`informe-estadistico-modelo-${estRep.modelo}.json`, JSON.stringify(estRep, null, 2), 'application/json;charset=utf-8'));
        else if (atlasRep) jsBtn.addEventListener('click', () => dlBlob(`informe-nexus-modelo-${atlasRep.modelo}.json`, JSON.stringify(atlasRep, null, 2), 'application/json;charset=utf-8'));
        else if (briefObj) jsBtn.addEventListener('click', () => dlBlob('briefing-estrategico-newar.json', JSON.stringify(briefObj, null, 2), 'application/json;charset=utf-8'));
        else if (rep) jsBtn.addEventListener('click', () => dlBlob(`informe-${INFORMES_ST.kind}.json`, JSON.stringify(rep, null, 2), 'application/json;charset=utf-8'));
      }
      if (prBtn) prBtn.addEventListener('click', () => window.print());
      if (rep && svBtn) svBtn.addEventListener('click', () => {
        const created = upsertDossierFromSeed({
          titulo: rep.portada.titulo,
          tipo_investigacion: INFORMES_ST.kind === 'dossier' ? 'transversal' : INFORMES_ST.kind,
          pregunta_central: '¿Qué evidencia documentada, declaraciones y brechas respaldan el informe "' + rep.portada.titulo + '"?',
          alcance: rep.alcance,
          objetivo: rep.resumen_ejecutivo,
          hechos_comprobados: (rep.capas_epistemicas.hechos_documentados || []).slice(0, 10).map(h => ({ texto: h.texto, fuente: h.cita_id || 'NEWAR', url: h.url || '' })),
          declaraciones_atribuidas: (rep.capas_epistemicas.declaraciones_atribuidas || []).slice(0, 10).map(d => ({ persona: INFORMES_ST.target || '', cita_exacta: d.texto, literal: !!d.literal, url: d.url || '' })),
          hipotesis: (rep.capas_epistemicas.hipotesis_de_trabajo || []).map(hp => ({ texto: hp.texto, etiqueta: 'hipotesis_de_trabajo', estado: 'abierta' })),
          pendientes: (rep.capas_epistemicas.informacion_faltante || []).slice(0, 8),
          conclusiones_respaldadas: (rep.capas_epistemicas.inferencias || []).slice(0, 6).map(inf => ({ texto: inf.texto, citas: inf.cita_id || 'Ver informe' }))
        });
        svBtn.textContent = '✓ Guardado (' + created.titulo.slice(0, 22) + ')';
        svBtn.classList.add('on');
      });
    }, 0);

    let previewHtml = '';
    if (estRep) {
      previewHtml = `<article class="e10-doc-box" id="e10-informe-estadistico-aj">
        <div style="border-bottom:2px solid var(--ink);padding-bottom:.65rem;margin-bottom:.75rem">
          <div class="e10-est-meta">Informe Estadístico Nexus · Modelo ${hEsc(estRep.modelo)} · ${hEsc(perfilUso)} · Corte: ${hEsc(estRep.fecha_corte)} · ${hEsc(estRep.alcance)}</div>
          <h2 class="sec" style="margin:.35rem 0">${hEsc(estRep.titulo)}</h2>
          <p class="meta">${hEsc(estRep.resumen_ejecutivo)}</p>
        </div>
        <h3 class="sh">1. Hallazgos cuantitativos verificados (${(estRep.hallazgos_clave || []).length})</h3>
        <ul>${(estRep.hallazgos_clave || []).map(h => `<li class="meta">${hEsc(h)}</li>`).join('') || '<li class="note">Sin indicadores cuantitativos disponibles en este subconjunto.</li>'}</ul>
        <h3 class="sh">2. Cuadro estadístico trazable (${(estRep.indicadores_tabla || []).length} series)</h3>
        <div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Indicador</th><th>Valor</th><th>Período</th><th>Unidad</th><th>Cobertura</th><th>Naturaleza</th><th>Fuente</th></tr></thead>
          <tbody>${(estRep.indicadores_tabla || []).map(i => `<tr>
            <td><b>${hEsc(i.nombre)}</b></td>
            <td class="e10-est-num">${hEsc(sMod.fmtNum(i.ultimo_valor))}</td>
            <td>${hEsc(i.ultimo_periodo || 'N/D')}</td>
            <td>${hEsc(i.unidad)}</td>
            <td>${hEsc(i.cobertura_geografica)}</td>
            <td><code>${hEsc(i.naturaleza_valor)}</code></td>
            <td>${hEsc(i.fuente_oficial)}</td>
          </tr>`).join('')}</tbody>
        </table></div>
        ${estRep.comparacion_incluida && (estRep.comparacion_incluida.filas || []).length ? `<h3 class="sh">3. Cuadro comparativo incluido: ${hEsc(estRep.comparacion_incluida.titulo || '')}</h3>
        <p class="meta">${hEsc(estRep.comparacion_incluida.resumen || '')}</p>
        <div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Métrica / Período</th><th>Unidad</th><th>Entidad / Serie A</th><th>Valor A</th><th>Entidad / Serie B</th><th>Valor B</th><th>Diferencia</th></tr></thead>
          <tbody>${(estRep.comparacion_incluida.filas || []).map(r => `<tr><td>${hEsc(r.metrica)}</td><td>${hEsc(r.unidad)}</td><td>${hEsc(r.entidadA)}</td><td class="e10-est-num">${hEsc(sMod.fmtNum(r.valorA))}</td><td>${hEsc(r.entidadB)}</td><td class="e10-est-num">${hEsc(sMod.fmtNum(r.valorB))}</td><td class="e10-est-num">${r.diferencia != null ? hEsc(sMod.fmtNum(r.diferencia)) : 'N/A'}</td></tr>`).join('')}</tbody>
        </table></div>` : ''}
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>4. Brechas declaradas honestamente (${(estRep.brechas_declaradas || []).length})</h4>
            <ul>${(estRep.brechas_declaradas || []).map(b => `<li class="meta">${hEsc(b)}</li>`).join('') || '<li class="note">Sin brechas críticas en esta selección.</li>'}</ul>
          </div>
          <div class="e10-dos-card">
            <h4>5. Discrepancias interinstitucionales (${(estRep.discrepancias_y_cautelas || []).length})</h4>
            ${(estRep.discrepancias_y_cautelas || []).map(d => `<div class="meta" style="margin-bottom:.4rem"><b>${hEsc(d.tema)}:</b> ${hEsc(d.fuenteA)} vs ${hEsc(d.fuenteB)}. ${hEsc(d.explicacion)}</div>`).join('')}
          </div>
        </div>
        <h3 class="sh">6. Fuentes consultadas, licencias y uso comercial (${(estRep.fuentes_consultadas || []).length})</h3>
        <div class="e10-dos-list">${(estRep.fuentes_consultadas || []).map(f => `<div class="row2"><span><code>${hEsc(f.id)}</code> ${hEsc(f.nombre)}</span><span class="e10-est-meta">${hEsc(f.estado)} · ${hEsc(f.licencia)} · ${hEsc(f.uso_comercial)}</span></div>`).join('')}</div>
      </article>`;
    } else if (atlasRep && atlasRep.secciones_12) {
      const s12 = atlasRep.secciones_12;
      previewHtml = `<article class="e10-doc-box" id="e10-informe-atlas-aj">
        <div style="border-bottom:2px solid var(--ink);padding-bottom:.65rem;margin-bottom:.75rem">
          <div class="meta"><span class="tag ind">Informe Estratégico Nexus · Modelo ${hEsc(atlasRep.modelo)}</span> <span class="tag">${hEsc(perfilUso)}</span> · Fecha de corte: ${hEsc(atlasRep.fecha_corte)}</div>
          <h2 class="sec" style="margin:.35rem 0">${hEsc(atlasRep.titulo)}</h2>
          <p class="meta"><b>Objetivo:</b> ${hEsc(atlasRep.objetivo)} · <b>Alcance:</b> ${hEsc(atlasRep.alcance)}</p>
        </div>
        <h3 class="sh">2. Resumen ejecutivo y 3. Alcance / limitaciones</h3>
        <p>${hEsc(s12['2_resumen_ejecutivo'])}</p>
        <p class="note">${hEsc(s12['3_alcance_y_limitaciones'])}</p>
        <h3 class="sh">4. Hallazgos verificados (${(s12['4_hallazgos_verificados'] || []).length})</h3>
        <ul>${(s12['4_hallazgos_verificados'] || []).map(h => `<li class="meta">${hEsc(h)}</li>`).join('')}</ul>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>5. Actores clave (${(s12['5_actores_clave'] || []).length})</h4>
            ${(s12['5_actores_clave'] || []).slice(0, 12).map(a => `<div class="row2"><span><b>${hEsc(a.nombre)}</b><br><small class="meta">${hEsc(a.categoria)} · ${hEsc(a.territorio)}</small></span>${a.url ? `<a href="${hUrl(a.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</div>`).join('')}
          </div>
          <div class="e10-dos-card">
            <h4>6. Financiamiento (sin mezclar monedas) y convocatorias</h4>
            ${(s12['6_financiamiento_y_convocatorias'].subtotales_sin_mezcla || []).map(st => `<div class="meta">• ${hEsc(st)}</div>`).join('')}
            <h4 style="margin-top:.55rem">Convocatorias abiertas destacadas</h4>
            ${(s12['6_financiamiento_y_convocatorias'].convocatorias_abiertas_destacadas || []).slice(0, 6).map(o => `<div class="row2"><span>${hEsc(o.titulo)}<br><small class="meta">Cierre: ${hEsc(o.cierre)}</small></span>${o.url ? `<a href="${hUrl(o.url)}" target="_blank" rel="noopener noreferrer">bases ↗</a>` : ''}</div>`).join('') || '<p class="note">Sin convocatorias abiertas para ese criterio.</p>'}
          </div>
        </div>
        <h3 class="sh">7. Indicadores estadísticos y 8. Relaciones del ecosistema</h3>
        <p class="meta">${hEsc(s12['8_relaciones_y_ecosistema'])}</p>
        <div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Indicador</th><th>Valor / Año</th><th>Unidad</th><th>Naturaleza</th><th>Fuente</th></tr></thead>
          <tbody>${(s12['7_indicadores_y_comparacion'] || []).map(i => `<tr><td>${hEsc(i.nombre)}</td><td><b>${i.ultimo_valor != null ? hEsc(String(i.ultimo_valor)) : 'N/D'}</b> (${hEsc(i.ultimo_anio)})</td><td>${hEsc(i.unidad)}</td><td>${hEsc(i.naturaleza)}</td><td>${hEsc(i.fuente)}</td></tr>`).join('')}</tbody>
        </table></div>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>9. Brechas y fuentes no disponibles</h4>
            ${(s12['9_brechas_y_fuentes_no_disponibles'] || []).map(b => `<div class="meta">• <b>[${hEsc(b.prioridad)}]</b> ${hEsc(b.area)}: ${hEsc(b.detalle)}</div>`).join('')}
          </div>
          <div class="e10-dos-card">
            <h4>10. Riesgos metodológicos y 11. Recomendaciones</h4>
            <ul>${(s12['10_riesgos_metodologicos'] || []).concat(s12['11_recomendaciones_operativas'] || []).map(r => `<li class="meta">${hEsc(r)}</li>`).join('')}</ul>
          </div>
        </div>
        <h3 class="sh">12. Anexo de fuentes verificadas (${(s12['12_anexo_fuentes'] || []).length})</h3>
        <div class="e10-dos-list">${(s12['12_anexo_fuentes'] || []).map(f => `<div class="row2"><span><code>${hEsc(f.fuente_id)}</code> ${hEsc(f.nombre)}</span><span class="meta">${f.registros} reg. · ${hEsc(f.uso_comercial)} · ${hEsc(f.actualizacion)}</span></div>`).join('')}</div>
      </article>`;
    } else if (briefObj) {
      const ep = briefObj.clasificacion_epistemica || {};
      previewHtml = `<article class="e10-doc-box">
        <div style="border-bottom:2px solid var(--ink);padding-bottom:.65rem;margin-bottom:.75rem">
          <div class="meta"><span class="tag ind">Briefing Estratégico NEWAR</span> <span class="tag">${hEsc(perfilUso)}</span> · Generado: ${hEsc(fmtFecha(briefObj.fecha_generacion))} · Período: ${hEsc(briefObj.periodo_analizado.desde)} → ${hEsc(briefObj.periodo_analizado.hasta)}</div>
          <h2 class="sec" style="margin:.35rem 0">${hEsc(briefObj.titulo)}</h2>
          ${briefObj.objeto_analisis ? `<div class="meta"><b>Objeto analizado:</b> ${hEsc(briefObj.objeto_analisis)}</div>` : ''}
          <p>${hEsc(briefObj.resumen_ejecutivo)}</p>
          ${briefObj.nota_metodologica ? `<p class="note">${hEsc(briefObj.nota_metodologica)}</p>` : ''}
        </div>
        <h3 class="sh">Clasificación epistémica de novedades</h3>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>Novedades nuevas (${(ep.novedades_nuevas || []).length}) / Confirmados (${(ep.cambios_confirmados || []).length})</h4>
            <ul>${(ep.novedades_nuevas || []).concat(ep.cambios_confirmados || []).slice(0, 10).map(x => `<li class="meta">${hEsc(x)}</li>`).join('') || '<li class="note">Sin novedades confirmadas adicionales.</li>'}</ul>
          </div>
          <div class="e10-dos-card">
            <h4>Anterior recuperada (${(ep.informacion_anterior_recuperada || []).length}) / Pendientes (${(ep.cambios_pendientes_verificacion || []).length}) / Inferencias (${(ep.inferencias || []).length})</h4>
            <ul>${(ep.informacion_anterior_recuperada || []).slice(0, 4).map(x => `<li class="meta">[Archivo] ${hEsc(x)}</li>`).join('')}${(ep.cambios_pendientes_verificacion || []).slice(0, 4).map(x => `<li class="meta">[Pendiente] ${hEsc(x)}</li>`).join('')}${(ep.inferencias || []).slice(0, 4).map(x => `<li class="meta">[Inferencia] ${hEsc(x)}</li>`).join('')}</ul>
          </div>
        </div>
        <h3 class="sh">3. Novedades detectadas (${briefObj.novedades_detectadas.length})</h3>
        ${briefObj.novedades_detectadas.slice(0, 15).map(n => `<div class="row2"><span><span class="tag">${hEsc(n.relevancia_operativa)}</span> <b>${hEsc(n.elemento_afectado)}</b> — ${hEsc(n.estado_nuevo)} <span class="tag">[${hEsc(n.cita_id || '')}]</span></span><span class="meta">${hEsc(n.fecha_publicacion || '')}</span></div>`).join('') || '<p class="note">Sin novedades específicas en los seguimientos filtrados.</p>'}
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>4. Cambios institucionales (${briefObj.cambios_institucionales.length})</h4>
            ${briefObj.cambios_institucionales.slice(0, 8).map(c => `<div class="meta" style="padding:.2rem 0;border-bottom:1px solid var(--line)"><b>${hEsc(c.fecha || 's/f')}</b> · ${hEsc(c.titulo)} [${hEsc(c.cita_id)}]</div>`).join('') || '<p class="note">Sin cambios en período.</p>'}
            <h4 style="margin-top:.65rem">7. Cambios legislativos (${briefObj.cambios_legislativos.length})</h4>
            ${briefObj.cambios_legislativos.slice(0, 8).map(l => `<div class="meta" style="padding:.2rem 0;border-bottom:1px solid var(--line)"><b>${hEsc(l.camara)}</b>: ${hEsc(l.titulo)} [${hEsc(l.cita_id)}]</div>`).join('') || '<p class="note">Sin iniciativas en período.</p>'}
          </div>
          <div class="e10-dos-card">
            <h4>5. Documentos nuevos (${briefObj.documentos_nuevos.length}) y 6. Contrataciones (${briefObj.contrataciones_actualizadas.length})</h4>
            ${briefObj.documentos_nuevos.slice(0, 6).map(d => `<div class="meta" style="padding:.2rem 0;border-bottom:1px solid var(--line)"><a href="${hEsc(d.href)}">${hEsc(d.titulo)}</a> (${hEsc(d.fecha || 's/f')}) [${hEsc(d.cita_id)}]</div>`).join('')}
            ${briefObj.contrataciones_actualizadas.slice(0, 6).map(t => `<div class="meta" style="padding:.2rem 0;border-bottom:1px solid var(--line)"><a href="${hEsc(t.href)}">${hEsc(t.titulo)}</a> (${hEsc(t.organismo)}) [${hEsc(t.cita_id)}]</div>`).join('')}
          </div>
        </div>
        <h3 class="sh">8. Cronología (${briefObj.cronologia.length}) · 9. Investigaciones relacionadas (${briefObj.investigaciones_relacionadas.length})</h3>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">${briefObj.cronologia.slice(0, 10).map(cr => `<div class="meta"><b>${hEsc(cr.fecha || 's/f')}</b> [${hEsc(cr.categoria)}] ${hEsc(cr.descripcion)} [${hEsc(cr.cita_id)}]</div>`).join('') || '<p class="note">Sin hitos fechados.</p>'}</div>
          <div class="e10-dos-card">${briefObj.investigaciones_relacionadas.map(inv => `<div class="meta"><a href="#/casos">${hEsc(inv.titulo)}</a> (${hEsc(inv.estado)}) — ${inv.requiere_revision ? '<b style="color:var(--clay)">Requiere revisión (' + inv.nuevos_docs + ' docs)</b>' : 'Sin alertas'}</div>`).join('') || '<p class="note">Sin dossiers vinculados.</p>'}</div>
        </div>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>10. Contradicciones (${briefObj.contradicciones.length})</h4>
            ${briefObj.contradicciones.slice(0, 8).map(co => `<div class="meta">${hEsc(co.afirmacion)} [${hEsc(co.estado)}] [${hEsc(co.cita_id)}]</div>`).join('') || '<p class="note">Sin contradicciones abiertas.</p>'}
          </div>
          <div class="e10-dos-card">
            <h4>11. Información pendiente y brechas (${briefObj.informacion_pendiente.length})</h4>
            <ul>${briefObj.informacion_pendiente.map(p => `<li class="meta">${hEsc(p)}</li>`).join('')}</ul>
          </div>
        </div>
        <h3 class="sh">12. Fuentes consultadas (${briefObj.fuentes_consultadas.length})</h3>
        <div class="e10-dos-list">${briefObj.fuentes_consultadas.map(f => `<div class="meta"><b>[${hEsc(f.id)}]</b> ${hEsc(f.titulo)} — <i>${hEsc(f.fuente)}</i>${f.url ? ` · <a href="${hUrl(f.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div>`).join('')}</div>
      </article>`;
    } else if (!rep) {
      previewHtml = `<div class="traz-empty">No tenés dossiers creados aún para generar un informe de proyecto. <a href="#/casos">Creá uno en Dossiers →</a> o elegí otro modelo del selector.</div>`;
    } else {
      previewHtml = `<article class="e10-doc-box">
          <div style="border-bottom:2px solid var(--ink);padding-bottom:.65rem;margin-bottom:.75rem">
            <div class="meta"><span class="tag ind">${hEsc(rep.portada.sistema)}</span> <span class="tag">${hEsc(rep.portada.perfil_uso)}</span> <span class="tag">${hEsc(rep.portada.tipo_informe)}</span> · Elaborado: ${hEsc(fmtFecha(rep.portada.fecha_elaboracion))}</div>
            <h2 class="sec" style="margin:.35rem 0">${hEsc(rep.portada.titulo)}</h2>
            <div class="meta"><b>${hEsc(rep.portada.subtitulo)}</b></div>
            <p class="note" style="margin-top:.35rem">${hEsc(rep.portada.nota_rigor)}</p>
          </div>
          <div class="e10-dos-grid">
            <div><h3 class="sh">1. Alcance</h3><p class="meta">${hEsc(rep.alcance)}</p></div>
            <div><h3 class="sh">2. Metodología</h3><p class="meta">${hEsc(rep.metodologia)}</p></div>
          </div>
          <h3 class="sh">3. Resumen ejecutivo</h3>
          <p>${hEsc(rep.resumen_ejecutivo)}</p>

          <h3 class="sh">4. Separación epistémica de hallazgos (5 capas obligatorias)</h3>
          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>4.1 Hechos documentados (${rep.capas_epistemicas.hechos_documentados.length})</h4>
              ${rep.capas_epistemicas.hechos_documentados.slice(0, 15).map(h => `<div class="meta" style="padding:.25rem 0;border-bottom:1px solid var(--line)">${hEsc(h.texto)} ${h.cita_id ? `<span class="tag">[${hEsc(h.cita_id)}]</span>` : ''}${h.url ? ` <a href="${hUrl(h.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</div>`).join('') || '<p class="note">Sin hechos registrados.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>4.2 Declaraciones atribuidas (${rep.capas_epistemicas.declaraciones_atribuidas.length})</h4>
              ${rep.capas_epistemicas.declaraciones_atribuidas.slice(0, 12).map(d => `<div class="meta" style="padding:.25rem 0;border-bottom:1px solid var(--line)"><span class="tag ${d.literal ? 'vigente' : 'warnc'}">${d.literal ? 'Cita literal' : 'Atribución a verificar'}</span> ${hEsc(d.texto)} ${d.cita_id ? `<span class="tag">[${hEsc(d.cita_id)}]</span>` : ''}</div>`).join('') || '<p class="note">Sin declaraciones atribuidas en esta materia.</p>'}
            </div>
          </div>
          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>4.3 Inferencias acotadas (${rep.capas_epistemicas.inferencias.length})</h4>
              <ul>${rep.capas_epistemicas.inferencias.map(inf => `<li class="meta">${hEsc(inf.texto)}</li>`).join('') || '<li class="note">Sin inferencias adicionales.</li>'}</ul>
              <h4 style="margin-top:.7rem">4.4 Hipótesis de trabajo (no son hechos) (${rep.capas_epistemicas.hipotesis_de_trabajo.length})</h4>
              <ul>${rep.capas_epistemicas.hipotesis_de_trabajo.map(hp => `<li class="meta"><span class="tag warnc">Hipótesis</span> ${hEsc(hp.texto)}</li>`).join('') || '<li class="note">Sin hipótesis formuladas.</li>'}</ul>
            </div>
            <div class="e10-dos-card">
              <h4>4.5 Información faltante y límites (${rep.capas_epistemicas.informacion_faltante.length})</h4>
              <ul>${rep.capas_epistemicas.informacion_faltante.map(fl => `<li class="meta">${hEsc(fl)}</li>`).join('')}</ul>
            </div>
          </div>

          <h3 class="sh">5. Desarrollo analítico</h3>
          ${rep.desarrollo_secciones.map(s => `<div class="e10-card" style="margin:.5rem 0"><h4 style="margin-top:0">${hEsc(s.titulo)}</h4><p class="meta">${hEsc(s.resumen)}</p>${(s.items || []).slice(0, 18).map(it => `<div class="row2"><span>${hEsc(it.texto)}${it.cita_id ? ` <span class="tag">[${hEsc(it.cita_id)}]</span>` : ''}</span><span class="meta">${it.href ? `<a href="${hEsc(it.href)}">NEWAR →</a>` : ''}${it.url ? ` · <a href="${hUrl(it.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</span></div>`).join('')}</div>`).join('')}

          <h3 class="sh">6. Cronología verificable (${rep.cronologia.length})</h3>
          <div class="e10-tl">${rep.cronologia.slice(0, 20).map(c => `<div class="e10-tl-it"><div class="meta"><b>Hecho:</b> ${hEsc(c.fecha_hecho || 's/f')} · <b>Pub.:</b> ${hEsc(c.fecha_publicacion || 's/f')}${c.fecha_deteccion ? ' · <b>Obs.:</b> ' + hEsc(c.fecha_deteccion) : ''} · <span class="tag">${hEsc(c.tipo_hito)}</span></div><div class="nm">${hEsc(c.descripcion)}</div><div class="meta">${hEsc(c.fuente)}${c.url ? ` · <a href="${hUrl(c.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}</div></div>`).join('') || '<p class="note">Sin eventos fechados en esta selección.</p>'}</div>

          <h3 class="sh">7. Trazabilidad de evidencias y citas (${rep.evidencias.length})</h3>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Evidencia</th><th>Organismo / Fuente</th><th>Pub. / Recolección</th><th>Estado verificación</th><th>Documento / Enlace</th></tr></thead>
            <tbody>${rep.evidencias.slice(0, 30).map(ev => `<tr>
              <td><code>${hEsc(ev.evidencia_id)}</code> [${hEsc(ev.cita_id)}]</td>
              <td>${hEsc(ev.organismo_emisor)}<br><small class="meta">${hEsc(ev.fuente_original)}</small></td>
              <td>${hEsc(ev.fecha_publicacion || 's/f')} / ${hEsc(ev.fecha_recoleccion || 's/f')}</td>
              <td><span class="tag">${hEsc(ev.estado_verificacion)}</span>${ev.fuente_accesible ? '' : '<br><small class="warn">Sin acceso directo</small>'}</td>
              <td>${ev.url ? `<a href="${hUrl(ev.url)}" target="_blank" rel="noopener noreferrer">Fuente ↗</a>` : (ev.documento_asociado ? hEsc(ev.documento_asociado) : 'Sin URL')}</td>
            </tr>`).join('')}</tbody>
          </table></div>

          <h3 class="sh">8. Limitaciones metodológicas</h3>
          <ul>${rep.limitaciones.map(l => `<li class="meta">${hEsc(l)}</li>`).join('')}</ul>

          ${rep.anexos.length ? `<h3 class="sh">9. Anexos (${rep.anexos.length})</h3>` + rep.anexos.map(ax => `<details style="margin:.45rem 0" open><summary><b>${hEsc(ax.titulo)}</b></summary>${ax.tipo === 'tabla' ? `<div class="e10-cmp-wrap"><table class="e10-cmp"><thead><tr>${ax.columnas.map(c => `<th>${hEsc(c)}</th>`).join('')}</tr></thead><tbody>${ax.filas.map(f => `<tr>${f.map(c => `<td>${hEsc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : `<ul>${(ax.items || []).map(it => `<li class="meta">${hEsc(it)}</li>`).join('')}</ul>`}</details>`).join('') : ''}
        </article>`;
    }

    return `<h2 class="sec">Generador de Informes y Briefings Profesionales</h2>
      <p class="lede">Transformá las bases de NEWAR, tus dossiers o tus seguimientos estratégicos en entregables estructurados con portada, alcance, metodología, separación epistémica, cronología, evidencias trazables, fuentes y limitaciones.</p>
      <div class="ctl">
        <select id="inf-kind" aria-label="Modelo de informe">
          <option value="institucional"${INFORMES_ST.kind === 'institucional' ? ' selected' : ''}>A. Informe Institucional (organismo / autoridades)</option>
          <option value="persona"${INFORMES_ST.kind === 'persona' ? ' selected' : ''}>B. Informe de Persona Pública</option>
          <option value="legislativo"${INFORMES_ST.kind === 'legislativo' ? ' selected' : ''}>C. Informe Legislativo (órdenes del día / expedientes)</option>
          <option value="economico"${INFORMES_ST.kind === 'economico' ? ' selected' : ''}>D. Informe Económico e Institucional</option>
          <option value="electoral"${INFORMES_ST.kind === 'electoral' ? ' selected' : ''}>E. Informe Electoral y Territorial</option>
          <option value="dossier"${INFORMES_ST.kind === 'dossier' ? ' selected' : ''}>F. Informe completo desde Dossier guardado</option>
          <option value="briefing"${INFORMES_ST.kind === 'briefing' ? ' selected' : ''}>G. Briefing Ejecutivo de Seguimiento y Novedades</option>
          <option value="atlas_aj"${INFORMES_ST.kind === 'atlas_aj' ? ' selected' : ''}>H. Informes Estratégicos OSINT Nexus (10 Modelos A–J)</option>
          <option value="estadistico_aj"${INFORMES_ST.kind === 'estadistico_aj' ? ' selected' : ''}>I. Informes Estadísticos y Territoriales (10 Modelos A–J)</option>
        </select>
        <select id="inf-target" aria-label="Entidad o ámbito del informe" style="flex:1;min-width:14rem">
          ${choices.map(c => `<option value="${hEsc(c.id)}"${INFORMES_ST.target === c.id ? ' selected' : ''}>${hEsc(c.label)}</option>`).join('')}
        </select>
        <select id="inf-perfil" aria-label="Perfil de producto">
          <option value="NEWAR Ciudadano"${perfilUso === 'NEWAR Ciudadano' ? ' selected' : ''}>Perfil: NEWAR Ciudadano</option>
          <option value="NEWAR Professional"${perfilUso === 'NEWAR Professional' ? ' selected' : ''}>Perfil: NEWAR Professional</option>
          <option value="NEWAR Institutional"${perfilUso === 'NEWAR Institutional' ? ' selected' : ''}>Perfil: NEWAR Institutional</option>
          <option value="NEWAR Enterprise"${perfilUso === 'NEWAR Enterprise' ? ' selected' : ''}>Perfil: NEWAR Enterprise</option>
        </select>
      </div>
      ${wsMod && Array.isArray(wsMod.TEN_PRODUCT_REPORTS) ? `<div class="e10-chip-row" id="inf-models-10" aria-label="10 modelos de informes profesionales">
        <span class="meta"><b>10 Modelos:</b></span>
        ${wsMod.TEN_PRODUCT_REPORTS.map(m => `<button type="button" class="e10-btn${(INFORMES_ST.kind === m.mapKind && (!m.mapTarget || INFORMES_ST.target === m.mapTarget)) ? ' on' : ''}" data-inf-model10="${hEsc(m.mapKind)}" data-inf-target10="${hEsc(m.mapTarget)}" title="${hEsc(m.descripcion)}">${hEsc(m.nombre)}</button>`).join('')}
      </div>` : ''}
      ${INFORMES_ST.kind === 'estadistico_aj' ? `<div class="ctl"><input type="text" id="inf-stat-q" value="${hEsc(INFORMES_ST.statQ)}" placeholder="Filtro libre opcional (ej. litio, empleo, IPC, PBG, I+D)…" style="flex:1;min-width:14rem"></div>` : ''}
      ${INFORMES_ST.kind === 'atlas_aj' ? `<div class="ctl">
        <select id="inf-atlas-sec" aria-label="Sector objetivo">${(aMod && aMod.SECTOR_CATALOG ? aMod.SECTOR_CATALOG : []).map(sc => `<option value="${hEsc(sc)}"${INFORMES_ST.atlasSector === sc ? ' selected' : ''}>Sector: ${hEsc(sc)}</option>`).join('')}</select>
        <input type="text" id="inf-atlas-q" value="${hEsc(INFORMES_ST.atlasQ)}" placeholder="Filtro libre opcional (ej. Energía, ProYungas, Salta)…" style="flex:1;min-width:12rem">
      </div>` : ''}
      ${INFORMES_ST.kind === 'briefing' ? `<div class="ctl"><label class="meta">Desde <input type="date" id="inf-bf-d1" value="${hEsc(INFORMES_ST.desde)}"></label><label class="meta">Hasta <input type="date" id="inf-bf-d2" value="${hEsc(INFORMES_ST.hasta)}"></label></div>` : ''}
      <p class="note"><b>${hEsc(perfilUso)} (plataforma abierta integrada, sin suscripciones ni pagos):</b> ${hEsc(perfilNotes[perfilUso] || '')}</p>
      ${INFORMES_ST.kind === 'electoral' ? `<details style="margin:.5rem 0"><summary><b>Configurar escenario matemático D'Hondt opcional para Anexo (no es predicción)</b></summary><textarea id="inf-esc-json" rows="5" style="width:100%;font:.8rem monospace;margin-top:.35rem">${hEsc(INFORMES_ST.escenarioRaw)}</textarea></details>` : ''}
      <div class="e10-chip-row">
        <button type="button" class="e10-btn on" id="inf-dl-md">⭳ Descargar Markdown (.md)</button>
        <button type="button" class="e10-btn" id="inf-dl-csv">⭳ Descargar CSV (.csv)</button>
        <button type="button" class="e10-btn" id="inf-dl-json">⭳ Descargar JSON</button>
        <button type="button" class="e10-btn" id="inf-print">🖨 Imprimir / PDF</button>
        ${(INFORMES_ST.kind !== 'dossier' && INFORMES_ST.kind !== 'briefing') ? '<button type="button" class="e10-btn" id="inf-save-dos">📁 Guardar este informe como Dossier</button>' : ''}
      </div>
      ${previewHtml}`;
  };

  const CC_ST = { desde: '', hasta: '', personaId: '', institucion: '', municipio: '', tema: '', fuenteTipo: '', open: true };
  const origInicio10 = V.inicio;
  V.inicio = function () {
    let html = origInicio10.apply(this, arguments);
    const quickBar = `<a class="pill" href="#/workspace">Espacio profesional</a> <a class="pill" href="#/demo">Demo guiada</a> <a class="pill" href="#/casos">Dossiers</a> <a class="pill" href="#/atlas">Atlas OSINT</a> <a class="pill" href="#/informes">Informes</a> `;
    const heroAnchor = '<a class="pill" href="#/ejecutivo">Poder Ejecutivo</a>';
    if (html.includes(heroAnchor)) {
      html = html.replace(heroAnchor, quickBar + heroAnchor);
    }

    const cmdShell = `<section class="traz-sec" id="e10-cmd-center" aria-label="Centro de Comando Político y Tablero de Investigación">
      <div class="traz-ficha-head">
        <div>
          <h2 class="sec" style="margin:0">Centro de Comando Político y Seguimiento Estratégico</h2>
          <span class="meta">Novedades al ingresar, indicadores reales trazables, investigaciones activas y radar temático · Perfil: <b>${hEsc(getPerfilUso())}</b></span>
        </div>
        <div class="e10-chip-row">
          <a class="e10-btn on" href="#/workspace">Espacio profesional</a>
          <a class="e10-btn" href="#/demo">Demo guiada</a>
          <a class="e10-btn" href="#/seguimientos">Seguimientos</a>
          <a class="e10-btn" href="#/casos">+ Dossiers</a>
          <a class="e10-btn" href="#/informes/briefing:general">Briefing</a>
          <button type="button" class="e10-btn" id="cmd-dl-bundle">⭳ Respaldo JSON</button>
        </div>
      </div>
      ${ONBOARDING_HTML}
      <div id="e10-cmd-nov"></div>
      <div id="e10-cmd-dash"></div>
      <div id="e10-cmd-onto"></div>
      <div id="e10-cmd-radar"></div>
      <div id="e10-cmd-alerts"></div>
      <div id="e10-cmd-body"><p class="note" role="status">Cargando cruces del Centro de Comando…</p></div>
    </section>`;

    const cmdAnchor = '<h2 class="sec">Últimas 24 horas</h2>';
    if (html.includes(cmdAnchor)) {
      html = html.replace(cmdAnchor, cmdShell + cmdAnchor);
    } else {
      html += cmdShell;
    }

    const paintCommandCenter = () => {
      const novBox = Q('#e10-cmd-nov');
      const dashBox = Q('#e10-cmd-dash');
      const alBox = Q('#e10-cmd-alerts');
      const body = Q('#e10-cmd-body');
      const dlBundleBtn = Q('#cmd-dl-bundle');
      if (dlBundleBtn && !dlBundleBtn._wired) {
        dlBundleBtn._wired = true;
        dlBundleBtn.addEventListener('click', () => {
          const bdl = exportBundle();
          dlBlob('newar-respaldo-espacio-' + CORE.isoDay(new Date().toISOString()) + '.json', JSON.stringify(bdl, null, 2), 'application/json;charset=utf-8');
          markWorkspaceExported();
        });
      }
      const cmdCenter = Q('#e10-cmd-center');
      if (cmdCenter && !cmdCenter._demoWired) {
        cmdCenter._demoWired = true;
        cmdCenter.addEventListener('click', evClick => {
          const db = evClick.target.closest && evClick.target.closest('[data-load-demo]');
          if (!db) return;
          const rs = loadDemoWorkspace();
          db.textContent = '✓ Cargados (' + rs.totalDemo + ' casos reales)';
          db.classList.add('on');
          paintCommandCenter();
        });
      }
      if (!body) return;
      const ds = buildCoreDatasets();
      const tr = getTrace();
      const allDossiers = loadDossiersPro();
      const allFollows = getAllFollows();

      if (novBox && typeof CORE.analyzeDossierUpdates === 'function') {
        const dosRev = allDossiers.filter(d => d.estado === 'activo').map(d => CORE.analyzeDossierUpdates(d, ds, tr, allFollows)).filter(x => x.requiere_revision);
        const snaps = getSnapshots();
        const prevS = snaps.length ? snaps[snaps.length - 1] : null;
        const currS = CORE.buildDatasetSnapshot(ds, tr);
        const diffS = CORE.detectSnapshotChanges(prevS, currS, { follows: allFollows, dossiers: allDossiers, datasets: ds, traceIndex: tr });
        const brokenS = Object.values(currS.items.fuentes).filter(s => s.state !== 'ok');
        novBox.innerHTML = `<div class="e10-card" style="margin:.5rem 0;border-color:var(--indigo)">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Panel de Novedades Operativas al Ingresar</h4>
            <span class="meta">${prevS ? 'Comparado con punto de control del ' + hEsc(fmtFecha(prevS.captured_at)) : 'Sin punto de control global previo guardado'} · ${diffS.total} evento(s)</span>
          </div>
          <div class="boxes" style="margin:.45rem 0">
            <a class="box" href="#/seguimientos" style="text-decoration:none;color:inherit"><b>${allFollows.filter(f => f.estado !== 'archivado').length}</b><span>Seguimientos activos</span></a>
            <a class="box" href="#/casos" style="text-decoration:none;color:inherit"><b>${dosRev.length}</b><span>Dossiers con actualización</span></a>
            <a class="box" href="#/fuentes" style="text-decoration:none;color:inherit"><b>${brokenS.length}</b><span>Fuentes con falla/sin act.</span></a>
            <a class="box" href="#/informes/briefing:general" style="text-decoration:none;color:inherit"><b>${diffS.total}</b><span>Novedades para Briefing</span></a>
          </div>
          <p class="note" style="margin:0">${brokenS.length ? '<b>Fuentes sin actualización reciente o con error técnico:</b> ' + brokenS.map(s => hEsc(s.name + ' (' + s.state + ')')).join(', ') + '. ' : ''}Los cambios se detectan al comparar los archivos locales de cada recolector; no afirma monitoreo en tiempo real.</p>
        </div>`;
      }

      if (dashBox && typeof CORE.buildWorkspaceDashboard === 'function') {
        const dash = CORE.buildWorkspaceDashboard(allDossiers, allFollows, ds, tr);
        dashBox.innerHTML = `<div class="e10-card" style="margin:.55rem 0">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Tablero de Investigación Profesional (indicadores verificables, sin cifras decorativas)</h4>
            <span class="meta"><a href="#/casos">Gestionar dossiers →</a> · <a href="#/seguimientos">Seguimientos →</a> · <a href="#/informes">Abrir informes →</a></span>
          </div>
          <div class="boxes" style="margin-top:.55rem">
            ${dash.indicadores.map(ind => `<a class="box" href="${hEsc(ind.href)}" style="text-decoration:none;color:inherit" title="${hEsc(ind.definicion + ' (' + ind.fuente + ')')}"><b>${Number(ind.valor || 0).toLocaleString('es-AR')}</b><span>${hEsc(ind.label)}</span><small class="meta" style="display:block;margin-top:.2rem;font-size:.68rem">${hEsc(ind.definicion.slice(0, 62))}</small></a>`).join('')}
          </div>
          <details style="margin-top:.4rem">
            <summary class="meta"><b>Última actualización real de datasets (${dash.actualizaciones_datasets.length}) y detalle de brechas de fuentes (${dash.errores_fuentes_detalle.length})</b></summary>
            <div class="e10-dos-grid" style="margin-top:.45rem">
              <div>
                ${dash.actualizaciones_datasets.map(dt => `<div class="row2"><span><b>${hEsc(dt.nombre)}</b><br><small class="meta"><code>${hEsc(dt.archivo)}</code></small></span><span class="meta">${hEsc(dt.ultima_fecha)} · ${Number(dt.registros || 0).toLocaleString('es-AR')} reg.</span></div>`).join('')}
              </div>
              <div>
                ${dash.errores_fuentes_detalle.length ? dash.errores_fuentes_detalle.map(er => `<div class="row2"><span><span class="tag negativo">${hEsc(er.estado)}</span> <b>${hEsc(er.fuente)}</b></span><span class="meta">${hEsc(er.detalle)}</span></div>`).join('') : '<p class="note">Sin errores críticos reportados en los archivos *_status.json activos.</p>'}
              </div>
            </div>
          </details>
        </div>`;
      }
      const radBox = Q('#e10-cmd-radar');
      if (radBox && typeof CORE.buildChangeRadar === 'function') {
        const rad = CORE.buildChangeRadar(ds);
        const topRad = (rad.eventos || []).slice(0, 4);
        radBox.innerHTML = `<div class="e10-card" style="margin:.5rem 0">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Radar de cambios institucionales y fuentes (${rad.total} eventos registrados)</h4>
            <a class="e10-btn" href="#/radar">Abrir radar temático y completo →</a>
          </div>
          ${topRad.map(r => `<div class="row2"><span><span class="tag ind">${hEsc(r.categoria)}</span> <a href="${hEsc(r.href)}">${hEsc(r.titulo)}</a></span><span class="meta">${r.fecha ? hEsc(fmtFecha(r.fecha)) : 's/f'}</span></div>`).join('')}
        </div>`;
      }
      if (alBox) {
        alBox.innerHTML = renderAlertsBlock(allFollows, ds);
      }
      const cc = CORE.buildCommandCenterFeed(ds, CC_ST);
      const persOpts = (ds.personas || []).slice(0, 200).map(p => `<option value="${hEsc(p.id)}"${CC_ST.personaId === p.id ? ' selected' : ''}>${hEsc(p.nombre)}</option>`).join('');

      body.innerHTML = `<div class="boxes">
          <div class="box"><b>${cc.countsByStatus.confirmado || 0}</b><span>Hechos / fuentes confirmadas</span></div>
          <div class="box"><b>${cc.countsByStatus.preliminar || 0}</b><span>Datos preliminares / reportes</span></div>
          <div class="box"><b>${cc.countsByStatus.posible_relacion || 0}</b><span>Posibles relaciones</span></div>
          <div class="box"><b>${cc.countsByStatus.pendiente_verificacion || 0}</b><span>Pendientes de verificación</span></div>
        </div>
        <div class="ctl">
          <label class="meta">Desde <input type="date" id="cc-d1" value="${hEsc(CC_ST.desde)}"></label>
          <label class="meta">Hasta <input type="date" id="cc-d2" value="${hEsc(CC_ST.hasta)}"></label>
          <select id="cc-per" aria-label="Persona"><option value="">Todas las personas</option>${persOpts}</select>
          <select id="cc-inst" aria-label="Institución"><option value="">Todas las instituciones</option>${cc.facets.instituciones.map(i => `<option value="${hEsc(i)}"${CC_ST.institucion === i ? ' selected' : ''}>${hEsc(i)}</option>`).join('')}</select>
          <select id="cc-mun" aria-label="Municipio"><option value="">Todos los municipios</option>${cc.facets.municipios.map(m => `<option value="${hEsc(m)}"${CC_ST.municipio === m ? ' selected' : ''}>${hEsc(m)}</option>`).join('')}</select>
          <select id="cc-tem" aria-label="Tema"><option value="">Todos los temas</option>${cc.facets.temas.map(t => `<option value="${hEsc(t.id)}"${CC_ST.tema === t.id ? ' selected' : ''}>${hEsc(t.label)}</option>`).join('')}</select>
          <select id="cc-tip" aria-label="Tipo de fuente"><option value="">Todos los tipos de fuente</option>${cc.facets.fuenteTipos.map(f => `<option value="${hEsc(f.id)}"${CC_ST.fuenteTipo === f.id ? ' selected' : ''}>${hEsc(f.label)}</option>`).join('')}</select>
        </div>
        <p class="note">${cc.total} registro(s) con los filtros actuales.</p>
        ${cc.items.slice(0, 24).map(it => `<div class="e10-stmt">
          <div class="meta">
            <span class="e10-badge e10-ep-${hEsc(it.estado_epistemico)}">${hEsc(it.estado_label)}</span>
            <span class="tag">${hEsc(it.categoria)}</span>
            <span class="tag ind">${hEsc(it.topic_label)}</span>
            ${it.fecha ? ' · <b>Fecha:</b> ' + hEsc(fmtFecha(it.fecha)) : ''}
            ${it.fecha_deteccion ? ' · <b>Obs.:</b> ' + hEsc(fmtFecha(it.fecha_deteccion)) : ''}
          </div>
          <div class="nm" style="margin:.25rem 0"><a href="${hEsc(it.href)}">${hEsc(it.titulo)}</a></div>
          <div class="meta">${hEsc(it.subtitulo)} · <i>${hEsc(it.por_que_importa)}</i>${it.url ? ` · <a href="${hUrl(it.url)}" target="_blank" rel="noopener noreferrer">fuente original ↗</a>` : ''}</div>
        </div>`).join('') || '<p class="empty">Ningún registro coincide con esa combinación de filtros.</p>'}`;

      const ontoBox = Q('#e10-cmd-onto');
      const oMod = ONTO();
      if (ontoBox && oMod) {
        const ontoG = getOntology();
        const pb = oMod.buildOperationalPlaybooks(ontoG, ds, allFollows, allDossiers);
        const opsLog = loadOpsLog();
        ontoBox.innerHTML = `<div class="e10-card" style="margin:.55rem 0;border-color:var(--clay)">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Motor Ontológico Central, Agentes Especializados y Playbooks Operacionales</h4>
            <span class="meta"><a href="#/grafo">Grafo Multi-Salto →</a> · <a href="#/calidad">Linaje y Entidades →</a> · <a href="#/inteligencia/investigar">Agentes IA →</a></span>
          </div>
          <div class="boxes" style="margin:.45rem 0">
            <a class="box" href="#/grafo" style="text-decoration:none;color:inherit"><b>${ontoG.stats.total_entidades.toLocaleString('es-AR')}</b><span>Entidades en ontología</span></a>
            <a class="box" href="#/grafo" style="text-decoration:none;color:inherit"><b>${ontoG.stats.total_relaciones.toLocaleString('es-AR')}</b><span>Relaciones tipificadas</span></a>
            <a class="box" href="#/mapa" style="text-decoration:none;color:inherit"><b>${(ontoG.stats.por_tipo_entidad.territorio || 0)}</b><span>Capas territoriales Georef</span></a>
            <a class="box" href="#/calidad" style="text-decoration:none;color:inherit"><b>${pb.total}</b><span>Playbooks sugeridos</span></a>
          </div>
          <div class="e10-chip-row" style="margin-bottom:.5rem">
            <span class="meta"><b>Agentes especializados:</b></span>
            ${oMod.AGENT_PROFILES.slice(0, 5).map(ag => `<a class="e10-btn" href="#/inteligencia/investigar">${hEsc(ag.label.replace('Agente ', ''))}</a>`).join('')}
          </div>
          <p class="note" style="margin:.2rem 0 .45rem">${hEsc(pb.regla_gobernanza)}</p>
          ${pb.playbooks.map(p => `<div class="e10-dos-card" style="margin:.4rem 0;padding:.65rem .8rem">
            <div class="traz-ficha-head">
              <div><span class="tag ${p.prioridad === 'alta' ? 'negativo' : 'ind'}">${hEsc(p.prioridad.toUpperCase())}</span> <b>${hEsc(p.titulo)}</b></div>
              <div class="e10-chip-row">
                ${p.accion_sugerida && p.accion_sugerida.href ? `<a class="e10-btn" href="${hEsc(p.accion_sugerida.href)}">Abrir vista →</a>` : ''}
                ${p.accion_sugerida && p.accion_sugerida.tipo === 'abrir_dossier' ? `<button type="button" class="e10-btn on" data-op-dossier="${hEsc(p.id)}">📁 Crear dossier sugerido</button>` : ''}
                <button type="button" class="e10-btn" data-op-confirm="${hEsc(p.id)}">✓ Confirmar revisión</button>
              </div>
            </div>
            <ul style="margin:.35rem 0 .1rem;padding-left:1.15rem">${p.pasos.map(s => `<li class="meta">${hEsc(s)}</li>`).join('')}</ul>
          </div>`).join('')}
          ${opsLog.length ? `<div class="meta" style="margin-top:.35rem"><b>Bitácora de decisiones analistas (${opsLog.length}):</b> ${opsLog.slice(0, 3).map(l => hEsc(l.accion) + ' (' + hEsc(fmtFecha(l.at)) + ')').join(' · ')}</div>` : ''}
        </div>`;

        const ab = getAtlasBundle();
        if (ab) {
          ontoBox.innerHTML += `<div class="e10-card" style="margin:.55rem 0;border-color:var(--indigo)">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Atlas Global de Inteligencia OSINT: Actores, Financiamiento, Sectores y Estadísticas</h4>
              <span class="meta"><a href="#/atlas/actores">Explorar actores →</a> · <a href="#/atlas/financiamiento">Financiamiento →</a> · <a href="#/atlas/convocatorias">Convocatorias →</a> · <a href="#/atlas/descubrimiento">Descubrimiento inverso →</a></span>
            </div>
            <div class="boxes" style="margin:.45rem 0">
              <a class="box" href="#/atlas/actores" style="text-decoration:none;color:inherit"><b>${ab.actorsAtlas.stats.actores_nuevos_osint}</b><span>Actores OSINT nuevos (+${ab.actorsAtlas.stats.actores_preexistentes} prev.)</span></a>
              <a class="box" href="#/atlas/financiamiento" style="text-decoration:none;color:inherit"><b>${ab.financingAtlas.resumen.total_registros}</b><span>Instrumentos financieros trazables</span></a>
              <a class="box" href="#/atlas/convocatorias" style="text-decoration:none;color:inherit"><b>${ab.oppRadar.stats.abiertas}</b><span>Convocatorias abiertas verificadas</span></a>
              <a class="box" href="#/atlas/sectores" style="text-decoration:none;color:inherit"><b>${ab.sectoralIntel.total_sectores}</b><span>Sectores estratégicos cruzados</span></a>
            </div>
            <p class="note" style="margin:0">Separación epistémica activa: ${ab.actorsAtlas.stats.actores_nuevos_osint} registros OSINT nuevos diferenciados de ${ab.actorsAtlas.stats.actores_preexistentes} preexistentes · ${ab.unknownDiscovery.nuevos_no_catalogados} candidatos pendientes de validación humana · ${ab.casesEval.aprobados}/${ab.casesEval.total} casos obligatorios validados.</p>
          </div>`;
        }

        QA('[data-op-confirm]').forEach(btn => btn.addEventListener('click', () => {
          const pid = btn.dataset.opConfirm;
          const match = pb.playbooks.find(x => x.id === pid);
          appendOpsLog({ accion: 'Revisión humana confirmada: ' + (match ? match.titulo.slice(0, 60) : pid), playbook_id: pid });
          btn.textContent = '✓ Confirmada';
          btn.classList.add('on');
        }));
        QA('[data-op-dossier]').forEach(btn => btn.addEventListener('click', () => {
          const pid = btn.dataset.opDossier;
          const match = pb.playbooks.find(x => x.id === pid);
          if (match && match.accion_sugerida && match.accion_sugerida.payload) {
            const d = upsertDossierFromSeed(match.accion_sugerida.payload);
            appendOpsLog({ accion: 'Dossier creado desde playbook: ' + d.titulo, playbook_id: pid, dossier_id: d.id });
            btn.textContent = '✓ Dossier abierto';
            if (typeof toast === 'function') toast('Dossier «' + d.titulo + '» creado en Espacio de Dossiers.');
          }
        }));
      }

      const wire = (sel, key) => {
        const el = Q(sel);
        if (el) el.addEventListener('change', () => { CC_ST[key] = el.value; paintCommandCenter(); });
      };
      wire('#cc-d1', 'desde');
      wire('#cc-d2', 'hasta');
      wire('#cc-per', 'personaId');
      wire('#cc-inst', 'institucion');
      wire('#cc-mun', 'municipio');
      wire('#cc-tem', 'tema');
      wire('#cc-tip', 'fuenteTipo');
    };

    setTimeout(() => {
      need('dos', 'of', 'ofa', 'odd', 'elec', 'elres', 'elnot', 'tdoc', 'fidx', 'sck', 'sckexp', 'geoSal', 'serNac', 'fciclo', 'obr', 'bcra', 'ev', 'pod', 'ofst', 'nomst', 'autst', 'oddst', 'atlasOs', 'osintCiclo', 'osintHist', 'mac').then(paintCommandCenter).catch(paintCommandCenter);
    }, 0);

    return html;
  };

  /* ---------- 9) BUSCADOR GLOBAL Ctrl+K (#gs) ---------- */
  const gsInput = document.getElementById('gsq');
  const gsRes = document.getElementById('gsr');
  if (gsInput && gsRes) {
    let gsT10 = null;
    gsInput.addEventListener('input', () => {
      clearTimeout(gsT10);
      const q = gsInput.value.trim();
      if (!q) return;
      gsT10 = setTimeout(async () => {
        try { await need('fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'con', 'conw', 'en', 'elec', 'jud', 'sck', 'obr', 'bcra'); } catch (_) {}
        if (gsInput.value.trim() !== q) return;
        const u = CORE.unifiedSearch(q, {
          personas: typeof personas !== 'undefined' ? personas : [],
          fuentesIndex: S.fidx,
          trazabilidad: S.tdoc,
          traceIndex: getTrace(),
          oficiales: (S.of && S.of.items) || [],
          oficialesArchivo: (S.ofa && S.ofa.items) || [],
          sesiones: (S.odd && S.odd.items) || [],
          eventos: (S.ev && S.ev.events) || [],
          elecciones: S.elec,
          judicial: S.jud,
          consultoras: S.con,
          consultorasNews: S.conw,
          encuestas: S.en,
          saltaCkan: S.sck,
          obrasSalta: S.obr,
          bcraOficial: S.bcra,
          documentCatalog: getDocCat(),
          procurementIndex: getProc(),
          organizationsIndex: getOrgs()
        }, { limit: 3, includeHistoric: true });
        const boxId = 'e10-gs-extra';
        const old = document.getElementById(boxId);
        if (old) old.remove();
        let h = '';
        if (u.licitaciones.length) {
          h += '<h4>Licitaciones y contrataciones</h4>' + u.licitaciones.map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title.slice(0, 90))}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (u.ckanContrataciones.length) {
          h += '<h4>Contrataciones CKAN Salta</h4>' + u.ckanContrataciones.map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title.slice(0, 90))}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (u.obras.length) {
          h += '<h4>Obras públicas Salta</h4>' + u.obras.map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title.slice(0, 90))}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (u.bcra.length) {
          h += '<h4>BCRA y macroeconomía</h4>' + u.bcra.map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title.slice(0, 90))}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (u.organizaciones.length) {
          h += '<h4>Organizaciones y consultoras</h4>' + u.organizaciones.map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title)}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (u.elecciones.length || u.judicial.length) {
          h += '<h4>Elecciones y Justicia</h4>' + u.elecciones.concat(u.judicial).slice(0, 4).map(x => `<a href="${hEsc(x.href)}">${hEsc(x.title.slice(0, 90))}<small>${hEsc(x.subtitle)}</small></a>`).join('');
        }
        if (h) {
          const wrap = document.createElement('div');
          wrap.id = boxId;
          wrap.innerHTML = h;
          gsRes.appendChild(wrap);
        }
      }, 90);
    });
  }

  /* ---------- 10) INTELIGENCIA LEGISLATIVA EN #/sesiones Y ENRIQUECIMIENTO DE PODERES ---------- */
  const LEG_ST = { cam: '', tipo: '', com: '', q: '' };
  const decorateSesiones = () => {
    const items = (S.odd && S.odd.items) || [];
    if (!items.length) return;
    const byUrl = {};
    items.forEach(d => { if (d && d.url) byUrl[d.url] = d; });
    ['#sp', '#sr'].forEach(sel => {
      const root = Q(sel);
      if (!root) return;
      root.querySelectorAll('.art').forEach(art => {
        if (art.querySelector('.e10-ses-doc')) return;
        const a = art.querySelector('p.t a');
        if (!a) return;
        const rawHref = a.getAttribute('href') || '';
        const item = byUrl[rawHref];
        if (!item || !item.id) return;
        const p = document.createElement('p');
        p.className = 'meta e10-ses-doc';
        p.innerHTML = `<a href="#/documento/${encodeURIComponent('odd:' + item.id)}">Abrir documento en visor NEWAR (${item.texto_leido ? 'texto extraído' : 'metadatos'}) →</a>`;
        const inner = art.querySelector('div');
        if (inner) inner.appendChild(p);
      });
    });
  };
  if (typeof V.sesiones === 'function') {
    const origSes = V.sesiones;
    V.sesiones = function () {
      let h = origSes.apply(this, arguments);
      const leg = typeof CORE.buildLegislativeIntelligence === 'function'
        ? CORE.buildLegislativeIntelligence(buildCoreDatasets())
        : null;
      if (leg) {
        const cams = (leg.por_camara || []).map(c => c.camara);
        const tipos = (leg.por_tipo || []).map(t => t.tipo);
        const coms = (leg.top_comisiones || []).map(c => c.comision);
        const legPanel = `<section class="traz-sec" id="e10-leg-intel" aria-label="Inteligencia legislativa de expedientes y comisiones">
          <div class="traz-ficha-head">
            <h3 class="sh" style="margin:0">Inteligencia legislativa: proyectos, expedientes y comisiones (${leg.total_iniciativas} asuntos en ${leg.total_sesiones} documentos)</h3>
            <a class="e10-btn" href="#/instituciones">Ver estructura y autoridades →</a>
          </div>
          <div class="boxes">
            <div class="box"><b>${leg.total_iniciativas}</b><span>Asuntos / proyectos extraídos</span></div>
            <div class="box"><b>${leg.total_expedientes_unicos}</b><span>Expedientes únicos detectados</span></div>
            <div class="box"><b>${(leg.expedientes_recurrentes || []).length}</b><span>Expedientes en múltiples sesiones</span></div>
            <div class="box"><b>${leg.comparacion_periodos ? leg.comparacion_periodos.iniciativas_recientes : 0}</b><span>Recientes (corte ${hEsc(leg.comparacion_periodos && leg.comparacion_periodos.fecha_corte ? fmtFecha(leg.comparacion_periodos.fecha_corte) : 's/f')})</span></div>
          </div>
          <div class="ctl">
            <input type="search" id="leg-q" value="${hEsc(LEG_ST.q)}" placeholder="N° expediente, proyecto, autor o tema… (ej. 90-33.994 o Presupuesto)" aria-label="Buscar en asuntos legislativos" style="flex:1;min-width:14rem">
            <select id="leg-cam" aria-label="Cámara"><option value="">Todas las cámaras (${cams.length})</option>${cams.map(c => `<option value="${hEsc(c)}"${LEG_ST.cam === c ? ' selected' : ''}>${hEsc(c)}</option>`).join('')}</select>
            <select id="leg-tip" aria-label="Tipo de proyecto"><option value="">Todos los tipos</option>${tipos.map(t => `<option value="${hEsc(t)}"${LEG_ST.tipo === t ? ' selected' : ''}>${hEsc(t)}</option>`).join('')}</select>
            <select id="leg-com" aria-label="Comisión"><option value="">Todas las comisiones</option>${coms.map(c => `<option value="${hEsc(c)}"${LEG_ST.com === c ? ' selected' : ''}>${hEsc(c.slice(0, 48))}</option>`).join('')}</select>
          </div>
          <p class="note" id="leg-cnt" role="status"></p>
          <div id="leg-list"></div>
          ${(leg.expedientes_recurrentes || []).length ? `<details style="margin-top:.55rem"><summary><b>Expedientes que reaparecen en más de un orden del día (${leg.expedientes_recurrentes.length})</b></summary>${leg.expedientes_recurrentes.slice(0, 15).map(r => `<div class="row2"><span><code>Exp. ${hEsc(r.expediente)}</code> (${r.apariciones} apariciones)</span><span class="meta">${r.sesiones.map(s => `<a href="${hEsc(s.href)}">${hEsc(s.camara_nombre)} (${hEsc(fmtFecha(s.fecha) || 's/f')})</a>`).join(' · ')}</span></div>`).join('')}</details>` : ''}
        </section>`;
        const anchor = '<h3 class="sh">Próximas sesiones</h3>';
        h = h.includes(anchor) ? h.replace(anchor, legPanel + anchor) : (legPanel + h);
      }
      setTimeout(() => {
        decorateSesiones();
        ['#sp', '#sr'].forEach(sel => {
          const el = Q(sel);
          if (el && typeof MutationObserver !== 'undefined') {
            new MutationObserver(() => decorateSesiones()).observe(el, { childList: true });
          }
        });
        if (leg) {
          const drawLeg = () => {
            const box = Q('#leg-list'), cnt = Q('#leg-cnt');
            if (!box) return;
            const flt = (leg.iniciativas || []).filter(it => {
              if (LEG_ST.cam && it.camara_nombre !== LEG_ST.cam) return false;
              if (LEG_ST.tipo && it.tipo_proyecto !== LEG_ST.tipo) return false;
              if (LEG_ST.com && it.comision !== LEG_ST.com) return false;
              if (LEG_ST.q) {
                const hay = [it.expediente, it.texto, it.comision, it.camara_nombre, (it.autores || []).join(' '), (it.temas || []).join(' ')].join(' ');
                if (!CORE.matchTextScore(LEG_ST.q, hay).matched) return false;
              }
              return true;
            });
            if (cnt) cnt.textContent = `${flt.length} asunto(s) coincidente(s) de ${leg.total_iniciativas} analizados en órdenes del día.`;
            box.innerHTML = flt.slice(0, 40).map(it => `<div class="row2"><div>
              <div class="meta"><span class="tag ind">${hEsc(it.tipo_proyecto)}</span> <span class="tag">${hEsc(it.camara_nombre)}</span>${it.expediente ? ` · <code>Exp. ${hEsc(it.expediente)}</code>` : ''}${it.comision ? ` · <b>${hEsc(it.comision)}</b>` : ''}${it.fecha ? ' · ' + hEsc(fmtFecha(it.fecha)) : ''}</div>
              <div class="nm" style="margin:.2rem 0"><a href="${hEsc(it.href)}">${hEsc(it.texto.slice(0, 220))}${it.texto.length > 220 ? '…' : ''}</a></div>
              <div class="meta">${(it.autores || []).length ? 'Menciona a: ' + hEsc(it.autores.join(', ')) + ' · ' : ''}${it.url ? `<a href="${hUrl(it.url)}" target="_blank" rel="noopener noreferrer">Documento original ↗</a>` : ''}</div>
            </div></div>`).join('') || '<div class="traz-empty">Ningún proyecto o asunto legislativo coincide con esos filtros.</div>';
          };
          const wireL = (sel, key) => {
            const el = Q(sel);
            if (el) el.addEventListener(el.tagName === 'INPUT' ? 'input' : 'change', () => { LEG_ST[key] = el.value; drawLeg(); });
          };
          wireL('#leg-q', 'q');
          wireL('#leg-cam', 'cam');
          wireL('#leg-tip', 'tipo');
          wireL('#leg-com', 'com');
          drawLeg();
        }
      }, 0);
      return h;
    };
  }

  // Enriquecimiento discreto en #/ejecutivo, #/legislativo y #/judicial sin alterar listas existentes
  ['ejecutivo', 'legislativo', 'judicial'].forEach(vk => {
    if (typeof V[vk] !== 'function') return;
    const origFn = V[vk];
    V[vk] = function () {
      const h = origFn.apply(this, arguments);
      return h + `<div class="e10-card" style="margin-top:1rem">
        <b>Inteligencia institucional integrada:</b> consultá el directorio unificado de organismos, actuales vs. históricos, brechas de verificación y autoridades de cámara en <a href="#/instituciones">Instituciones →</a> · <a href="#/radar">Radar de cambios →</a> · <a href="#/grafo">Grafo verificable →</a>
      </div>`;
    };
  });

  /* ---------- 11) INSTITUCIONES (#/instituciones) ---------- */
  const INST_ST = { q: '', ambito: '' };
  V.instituciones = () => {
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const intel = CORE.buildInstitutionalIntelligence(ds, tr);
    const ambitos = Array.from(new Set(intel.organismos.map(o => o.ambito).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));

    const paint = () => {
      const box = Q('#e10-inst-list'), cnt = Q('#e10-inst-cnt');
      if (!box) return;
      const flt = intel.organismos.filter(o => {
        if (INST_ST.ambito && o.ambito !== INST_ST.ambito) return false;
        if (INST_ST.q) {
          const hay = [o.nombre, o.ambito, o.nivel, o.competencias].concat(o.vigentes.map(x => x.nombre + ' ' + x.cargo), o.historicos.map(x => x.nombre + ' ' + x.cargo)).join(' ');
          if (!CORE.matchTextScore(INST_ST.q, hay).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${flt.length} organismo(s) / institución(es) mostrados de ${intel.total_organismos} indexados.`;
      box.innerHTML = flt.map(o => `<details class="e10-card" style="margin-bottom:.65rem"${flt.length <= 4 ? ' open' : ''}>
        <summary><b>${hEsc(o.nombre)}</b> <span class="tag">${hEsc(o.ambito || 'Institucional')}</span> <span class="tag vigente">${o.vigentes.length} vigentes</span> <span class="tag">${o.historicos.length} históricos</span>${o.autoridades_mesa.length ? ` <span class="tag ind">${o.autoridades_mesa.length} autoridades mesa</span>` : ''}</summary>
        <div class="e10-chip-row" style="margin:.5rem 0">
          ${addDosBtn('entidad', { id: o.id || o.nombre, tipo: 'organismo', label: o.nombre, href: '#/instituciones', nota: o.ambito }, '📁 A dossier')}
          <a class="e10-btn" href="#/informes/institucional:${encodeURIComponent(o.nombre)}">📄 Informe Institucional</a>
          <a class="e10-btn" href="#/grafo/organismo:${encodeURIComponent(o.nombre)}">🕸️ Ver en grafo verificable</a>
          ${o.source_url ? `<a class="e10-btn" href="${hUrl(o.source_url)}" target="_blank" rel="noopener noreferrer">Fuente institucional ↗</a>` : ''}
        </div>
        ${o.competencias ? `<p class="note">${hEsc(o.competencias)}</p>` : ''}
        ${o.autoridades_mesa.length ? `<h4 class="sh">Autoridades de mesa / conducción</h4>` + o.autoridades_mesa.map(a => `<div class="row2"><span><b>${hEsc(a.cargo)}</b>: ${a.href ? `<a href="${hEsc(a.href)}">${hEsc(a.nombre)}</a>` : hEsc(a.nombre)}</span><span class="meta">${hEsc(a.fecha || '')}</span></div>`).join('') : ''}
        <div class="e10-dos-grid">
          <div>
            <h4>Cargos vigentes (${o.vigentes.length})</h4>
            <div class="e10-dos-list">${o.vigentes.slice(0, 60).map(v => `<div class="row2"><span>${v.href ? `<a href="${hEsc(v.href)}"><b>${hEsc(v.nombre)}</b></a>` : `<b>${hEsc(v.nombre)}</b>`}<br><small class="meta">${hEsc(v.cargo)}${v.bloque ? ' · ' + hEsc(v.bloque) : ''}</small></span><span class="meta">${v.verificado_en ? 'verif. ' + hEsc(fmtFecha(v.verificado_en)) : ''}</span></div>`).join('') || '<p class="note">Sin vigentes registrados.</p>'}</div>
          </div>
          <div>
            <h4>Históricos / anteriores (${o.historicos.length})</h4>
            <div class="e10-dos-list">${o.historicos.slice(0, 60).map(v => `<div class="row2"><span>${v.href ? `<a href="${hEsc(v.href)}"><b>${hEsc(v.nombre)}</b></a>` : `<b>${hEsc(v.nombre)}</b>`}<br><small class="meta">${hEsc(v.cargo)}${v.hasta ? ' · hasta ' + hEsc(v.hasta) : ''}</small></span><span class="meta">${hEsc(v.estado_texto || '')}</span></div>`).join('') || '<p class="note">Sin históricos separados.</p>'}</div>
          </div>
        </div>
        ${o.pendientes.length ? `<p class="warn"><b>Registros pendientes / sin verificación:</b> ${o.pendientes.slice(0, 8).map(p => `${hEsc(p.nombre)} (${hEsc(p.cargo)}: ${hEsc(p.estado_texto)})`).join(' · ')}</p>` : ''}
      </details>`).join('') || '<div class="traz-empty">Ningún organismo coincide con esos filtros.</div>';
    };

    setTimeout(() => {
      const qEl = Q('#e10-inst-q'), aEl = Q('#e10-inst-amb');
      if (qEl) qEl.addEventListener('input', () => { INST_ST.q = qEl.value; paint(); });
      if (aEl) aEl.addEventListener('change', () => { INST_ST.ambito = aEl.value; paint(); });
      paint();
    }, 0);

    return `<h2 class="sec">Inteligencia Institucional: Organismos, Vigentes, Históricos y Brechas</h2>
      <p class="lede">Vista integrada de los poderes Ejecutivo (Provincial y Nacional curado), Legislativo, Judicial y cobertura municipal de Salta. Separa cargos vigentes verificados, autoridades anteriores y brechas declaradas de verificación automática.</p>
      <div class="boxes">
        <div class="box"><b>${intel.total_organismos}</b><span>Organismos e instituciones</span></div>
        <div class="box"><b>${intel.concejales_archivo_2026.length}</b><span>Concejales archivo 2026</span></div>
        <div class="box"><b>${intel.municipios_stats ? intel.municipios_stats.total : 60}</b><span>Municipios cubiertos</span></div>
        <div class="box"><b>${intel.brechas_verificacion.length}</b><span>Brechas de verificación abiertas</span></div>
      </div>
      ${intel.brechas_verificacion.length ? `<div class="warn" role="note"><b>Brechas y límites de cobertura institucional:</b><ul>${intel.brechas_verificacion.map(g => `<li><b>${hEsc(g.organismo)}:</b> ${hEsc(g.motivo)}${g.fuente ? ` · <a href="${hUrl(g.fuente)}" target="_blank" rel="noopener noreferrer">fuente ↗</a>` : ''}</li>`).join('')}</ul></div>` : ''}
      <div class="ctl">
        <input type="search" id="e10-inst-q" value="${hEsc(INST_ST.q)}" placeholder="Organismo, funcionario o cargo…" aria-label="Buscar instituciones" style="flex:1;min-width:14rem">
        <select id="e10-inst-amb" aria-label="Ámbito"><option value="">Todos los ámbitos</option>${ambitos.map(a => `<option value="${hEsc(a)}"${INST_ST.ambito === a ? ' selected' : ''}>${hEsc(a)}</option>`).join('')}</select>
      </div>
      <p class="note" id="e10-inst-cnt" role="status"></p>
      <div id="e10-inst-list"></div>`;
  };

  /* ---------- 12) RADAR DE CAMBIOS INSTITUCIONALES, TEMÁTICO Y DE FUENTES (#/radar) ---------- */
  const RAD_ST = { cat: '', q: '', soloSeguidos: false, sector: 'salud' };
  V.radar = () => {
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const rad = CORE.buildChangeRadar(ds);
    const cats = Object.keys(rad.por_categoria || {});
    const followedSet = new Set(getAllFollows().map(f => CORE.foldTxt(f.titulo || f.id)));

    const paintSector = () => {
      const secBox = Q('#e10-rad-sector-out');
      if (!secBox || typeof CORE.buildThematicRadar !== 'function') return;
      const th = CORE.buildThematicRadar(RAD_ST.sector, ds, tr);
      secBox.innerHTML = `<p class="meta">${hEsc(th.nota_cobertura)} · <b>${th.total_eventos} evento(s)</b> en <b>${hEsc(th.sector_label)}</b></p>
        <div class="e10-dos-grid">
          <div>
            ${th.eventos.slice(0, 12).map(ev => `<div class="row2"><span><span class="tag ind">${hEsc(ev.origen)}</span> <a href="${hEsc(ev.href)}">${hEsc(ev.titulo)}</a><br><small class="meta">${hEsc(ev.entidad)} · ${hEsc(ev.fecha || 's/f')} · ${hEsc(ev.fuente)}</small></span>${ev.url ? `<a href="${hUrl(ev.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</div>`).join('') || '<p class="empty">Sin eventos sectoriales indexados en este rubro.</p>'}
          </div>
          <div class="e10-dos-card" style="background:var(--paper)">
            <h4>Cobertura y brechas por fuente (${th.fuentes_disponibles.length} ok · ${th.fuentes_con_brecha.length} con falla/manual)</h4>
            ${th.fuentes_con_brecha.length ? `<ul>${th.fuentes_con_brecha.map(b => `<li class="meta"><span class="tag negativo">${hEsc(b.estado)}</span> <b>${hEsc(b.fuente)}:</b> ${hEsc(b.motivo)}</li>`).join('')}</ul>` : '<p class="note">Sin brechas críticas.</p>'}
            <details style="margin-top:.4rem"><summary class="meta">Ver fuentes disponibles (${th.fuentes_disponibles.length})</summary><ul>${th.fuentes_disponibles.map(f => `<li class="meta">${hEsc(f)}</li>`).join('')}</ul></details>
          </div>
        </div>`;
    };

    const paint = () => {
      const box = Q('#e10-rad-list'), cnt = Q('#e10-rad-cnt');
      if (!box) return;
      const flt = (rad.eventos || []).filter(ev => {
        if (RAD_ST.cat && ev.categoria !== RAD_ST.cat) return false;
        if (RAD_ST.soloSeguidos && followedSet.size) {
          const hayF = CORE.foldTxt(ev.entidad + ' ' + ev.titulo);
          let hit = false;
          followedSet.forEach(ft => { if (ft.length >= 3 && hayF.includes(ft)) hit = true; });
          if (!hit) return false;
        } else if (RAD_ST.soloSeguidos && !followedSet.size) {
          return false;
        }
        if (RAD_ST.q) {
          if (!CORE.matchTextScore(RAD_ST.q, ev.entidad + ' ' + ev.titulo + ' ' + ev.detalle + ' ' + ev.fuente).matched) return false;
        }
        return true;
      });
      if (cnt) cnt.textContent = `${flt.length} evento(s) de cambio mostrados de ${rad.total} detectados.`;
      box.innerHTML = flt.slice(0, 80).map(ev => `<article class="e10-stmt">
        <div class="meta"><span class="tag ind">${hEsc(ev.categoria)}</span> <span class="tag">${hEsc(ev.severidad.replace(/_/g, ' '))}</span> · <b>${ev.fecha ? hEsc(fmtFecha(ev.fecha)) : 'Sin fecha'}</b> · ${hEsc(ev.fuente)}</div>
        <div class="nm" style="margin:.25rem 0"><a href="${hEsc(ev.href)}">${hEsc(ev.titulo)}</a></div>
        <div class="meta">${hEsc(ev.detalle || '')}${ev.url ? ` · <a href="${hUrl(ev.url)}" target="_blank" rel="noopener noreferrer">fuente original ↗</a>` : ''}</div>
      </article>`).join('') || '<div class="traz-empty">No hay eventos en el radar para esos filtros.</div>';
    };

    setTimeout(() => {
      const cEl = Q('#e10-rad-cat'), qEl = Q('#e10-rad-q'), sEl = Q('#e10-rad-seg'), secEl = Q('#e10-rad-sector');
      if (cEl) cEl.addEventListener('change', () => { RAD_ST.cat = cEl.value; paint(); });
      if (qEl) qEl.addEventListener('input', () => { RAD_ST.q = qEl.value; paint(); });
      if (sEl) sEl.addEventListener('change', () => { RAD_ST.soloSeguidos = sEl.checked; paint(); });
      if (secEl) secEl.addEventListener('change', () => { RAD_ST.sector = secEl.value; paintSector(); });
      paintSector();
      paint();
    }, 0);

    return `<h2 class="sec">Radar de Cambios Institucionales, Temáticos y de Fuentes</h2>
      <p class="lede">Consolida altas, bajas, licencias, movimientos de gabinete, nuevas publicaciones oficiales, órdenes del día, alertas electorales, fallos de recolectores y vistas multisource por sector estratégico.</p>
      <p class="note">${hEsc(rad.limite_monitoreo)}</p>
      <div class="e10-dos-card" style="margin:.75rem 0">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">Radar Temático y Sectorial Multi-Fuente</h3>
          <select id="e10-rad-sector" aria-label="Sector temático">
            ${(CORE.THEMATIC_SECTORS || []).map(sc => `<option value="${hEsc(sc.id)}"${RAD_ST.sector === sc.id ? ' selected' : ''}>${hEsc(sc.label)}</option>`).join('')}
          </select>
        </div>
        <div id="e10-rad-sector-out" style="margin-top:.5rem"></div>
      </div>
      <div class="boxes">${cats.map(c => `<div class="box"><b>${rad.por_categoria[c]}</b><span>${hEsc(c)}</span></div>`).join('')}</div>
      <div class="ctl">
        <input type="search" id="e10-rad-q" value="${hEsc(RAD_ST.q)}" placeholder="Persona, ministerio, orden del día o fuente…" aria-label="Filtrar radar" style="flex:1;min-width:14rem">
        <select id="e10-rad-cat" aria-label="Categoría"><option value="">Todas las categorías (${rad.total})</option>${cats.map(c => `<option value="${hEsc(c)}"${RAD_ST.cat === c ? ' selected' : ''}>${hEsc(c)} (${rad.por_categoria[c]})</option>`).join('')}</select>
        <label class="chk"><input type="checkbox" id="e10-rad-seg"${RAD_ST.soloSeguidos ? ' checked' : ''}> Solo mis entidades seguidas</label>
      </div>
      <p class="note" id="e10-rad-cnt" role="status"></p>
      <div id="e10-rad-list"></div>
      ${(() => {
        const ab = getAtlasBundle();
        if (!ab) return '';
        const em = ab.emergingRadar;
        const ca = ab.changeAlerts;
        const caHtml = ca ? `<section class="traz-sec" id="e10-rad-osint-ciclo" aria-label="Alertas verificables de cambios en fuentes OSINT">
          <div class="traz-ficha-head">
            <h3 class="sh" style="margin:0">Ciclo de Actualización OSINT y Cambios Verificables (${ca.total_alertas} alertas)</h3>
            <span class="tag ind">Recapturas sin cambio real: ${ca.recapturas_sin_cambio_real}</span>
          </div>
          <p class="note">${hEsc(ca.politica_monitoreo)} · Convocatorias abiertas vigentes: <b>${ca.convocatorias_abiertas_activas}</b>.</p>
          ${(ca.alertas || []).map(al => `<div class="row2"><span><span class="tag ${al.prioridad === 'alta' ? 'vigente' : 'warnc'}">${hEsc(al.tipo.replace(/_/g, ' '))}</span> <b>${hEsc(al.titulo)}</b><br><small class="meta">${hEsc(al.detalle)}</small></span><span class="meta">${hEsc(al.fecha || '')}</span></div>`).join('') || '<p class="note">Sin cambios de contenido respecto al snapshot anterior.</p>'}
        </section>` : '';
        const emHtml = (em && em.senales && em.senales.length) ? `<section class="traz-sec" id="e10-rad-emergentes" aria-label="Radar de actores emergentes y cooperación multilateral">
          <div class="traz-ficha-head">
            <h3 class="sh" style="margin:0">Radar de Actores Emergentes, Financiamiento Multilateral y Sociedad Civil (${em.total_senales})</h3>
            <a class="e10-btn" href="#/atlas/descubrimiento">Abrir cola de validación humana →</a>
          </div>
          <p class="note">${hEsc(em.regla_radar)}</p>
          <div class="e10-dos-grid">
            ${em.senales.slice(0, 12).map(s => `<div class="e10-card">
              <div class="meta"><span class="tag ind">${hEsc(s.tipo_senal.replace(/_/g, ' '))}</span> <span class="tag">${hEsc(s.territorio)}</span></div>
              <h4 style="margin:.25rem 0">${hEsc(s.actor)}</h4>
              <p class="meta" style="margin:.15rem 0">${hEsc(s.sector)} · ${hEsc(s.evidencia)}</p>
              <p class="note" style="margin:.2rem 0 0">${hEsc(s.advertencia_no_acusatoria)}${s.fuente_url ? ` · <a href="${hUrl(s.fuente_url)}" target="_blank" rel="noopener noreferrer">fuente ↗</a>` : ''}</p>
            </div>`).join('')}
          </div>
        </section>` : '';
        const stIdx = getStatIndex();
        const stAl = (stIdx && ESTAT()) ? ESTAT().buildStatisticalAlerts(stIdx) : null;
        const stAlHtml = stAl ? `<section class="traz-sec" id="e10-rad-estadistico" aria-label="Alertas estadísticas y de fuentes oficiales">
          <div class="traz-ficha-head">
            <h3 class="sh" style="margin:0">Alertas de Inteligencia Estadística y Revisión de Series (${stAl.total})</h3>
            <a class="e10-btn" href="#/estadisticas">Abrir motor estadístico →</a>
          </div>
          <p class="note">${hEsc(stAl.politica_monitoreo)}</p>
          ${(stAl.alertas || []).slice(0, 18).map(al => `<div class="row2"><span><span class="tag ${al.prioridad === 'alta' ? 'negativo' : 'warnc'}">${hEsc(al.tipo.replace(/_/g, ' '))}</span> <b>${hEsc(al.titulo)}</b><br><small class="meta">${hEsc(al.detalle)}</small></span><span class="meta">${hEsc(al.fecha || '')}</span></div>`).join('') || '<p class="note">Sin alertas estadísticas pendientes.</p>'}
        </section>` : '';
        return caHtml + emHtml + stAlHtml;
      })()}`;
  };

  /* ---------- 13) GRAFO VERIFICABLE DE ENTIDADES Y RELACIONES (#/grafo y #/grafo/<tipo>:<id>) ---------- */
  const GRF_ST = {
    seedType: 'persona',
    seedId: '',
    cats: { institucional_formal: true, documental: true, contractual: true, electoral: true, coaparicion_prensa: false },
    selectedNodeId: ''
  };
  const GRF_COLORS = {
    institucional_formal: 'var(--indigo)',
    documental: 'var(--pos)',
    contractual: 'var(--clay)',
    electoral: '#7C3AED',
    coaparicion_prensa: 'var(--soft)'
  };

  V.grafo = spec => {
    const ds = buildCoreDatasets();
    const tr = getTrace();
    const allPers = ds.personas || [];
    if (spec && spec.includes(':')) {
      const col = spec.indexOf(':');
      const st = spec.slice(0, col);
      const sid = decodeURIComponent(spec.slice(col + 1));
      if (['persona', 'organismo', 'licitacion', 'municipio'].includes(st) && sid) {
        GRF_ST.seedType = st;
        GRF_ST.seedId = sid;
        GRF_ST.selectedNodeId = '';
      }
    } else if (!GRF_ST.seedId && allPers.length) {
      GRF_ST.seedType = 'persona';
      GRF_ST.seedId = allPers[0].id;
    }

    const seedChoices = () => {
      if (GRF_ST.seedType === 'persona') return allPers.slice(0, 250).map(p => ({ id: p.id, label: p.nombre + ' — ' + p.cargo }));
      if (GRF_ST.seedType === 'licitacion') return getProc().items.slice(0, 150).map(t => ({ id: t.id, label: (t.numero_procedimiento || t.id) + ' · ' + t.titulo.slice(0, 70) }));
      if (GRF_ST.seedType === 'municipio') {
        const ms = window.NewarTrazabilidad ? window.NewarTrazabilidad.getMunis().list : [];
        return ms.map(m => ({ id: m.municipio, label: m.municipio + ' (' + m.departamento + ')' }));
      }
      const insts = CORE.buildInstitutionalIntelligence(ds, tr).organismos || [];
      return insts.map(o => ({ id: o.nombre, label: o.nombre + ' (' + o.vigentes.length + ' vig.)' }));
    };

    const choices = seedChoices();
    if (!choices.some(c => c.id === GRF_ST.seedId) && choices.length && (!spec || !spec.includes(':'))) {
      GRF_ST.seedId = choices[0].id;
    }

    const graph = CORE.buildEntityGraph(GRF_ST.seedType, GRF_ST.seedId, ds, tr);

    const paintGraph = () => {
      const svgEl = Q('#e10-grf-svg'), tblEl = Q('#e10-grf-edges'), detEl = Q('#e10-grf-det');
      if (!svgEl || !tblEl) return;
      const visEdges = graph.edges.filter(e => !!GRF_ST.cats[e.categoria]);
      const visIds = new Set(graph.center ? [graph.center.id] : []);
      visEdges.forEach(e => { visIds.add(e.source); visIds.add(e.target); });
      const visNodes = graph.nodes.filter(n => visIds.has(n.id)).slice(0, 32);
      const visSet = new Set(visNodes.map(n => n.id));
      const drawEdges = visEdges.filter(e => visSet.has(e.source) && visSet.has(e.target));

      const W = 760, H = 440, cx = W / 2, cy = H / 2;
      const pos = Object.create(null);
      const others = visNodes.filter(n => !n.center);
      if (graph.center) pos[graph.center.id] = { x: cx, y: cy };
      others.forEach((n, idx) => {
        const ang = (2 * Math.PI * idx) / Math.max(1, others.length) - Math.PI / 2;
        const r = idx % 2 === 0 ? 155 : 190;
        pos[n.id] = { x: cx + r * Math.cos(ang), y: cy + r * Math.sin(ang) };
      });

      const edgeLines = drawEdges.map(e => {
        const a = pos[e.source], b = pos[e.target];
        if (!a || !b) return '';
        const col = GRF_COLORS[e.categoria] || 'var(--soft)';
        const dash = e.categoria === 'coaparicion_prensa' ? ' stroke-dasharray="5 4"' : '';
        return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${col}" stroke-width="${e.categoria === 'institucional_formal' ? 2.4 : 1.7}"${dash} opacity="0.82"><title>${hEsc(e.etiqueta)} (${hEsc(e.fuente)})</title></line>`;
      }).join('');

      const nodeSvg = visNodes.map(n => {
        const p = pos[n.id];
        if (!p) return '';
        const rad = n.center ? 22 : 13;
        const fill = n.center ? 'var(--clay)' : (n.tipo === 'organismo' ? 'var(--indigo)' : (n.tipo === 'documento' ? 'var(--pos)' : 'var(--raised)'));
        const stroke = GRF_ST.selectedNodeId === n.id ? 'var(--ink)' : 'var(--line)';
        return `<g data-grf-node="${hEsc(n.id)}" style="cursor:pointer">
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${rad}" fill="${fill}" stroke="${stroke}" stroke-width="2"><title>${hEsc(n.label)} — ${hEsc(n.detalle || n.tipo)}</title></circle>
          <text x="${p.x.toFixed(1)}" y="${(p.y + rad + 13).toFixed(1)}" text-anchor="middle" font-size="10.5" fill="var(--ink)">${hEsc(String(n.label || '').slice(0, 22))}</text>
        </g>`;
      }).join('');

      svgEl.innerHTML = edgeLines + nodeSvg;

      if (detEl) {
        const selN = visNodes.find(n => n.id === GRF_ST.selectedNodeId) || graph.center;
        if (selN) {
          const canPivot = ['persona', 'organismo', 'licitacion', 'municipio'].includes(selN.tipo);
          const pivotId = selN.id.includes(':') ? selN.id.slice(selN.id.indexOf(':') + 1) : selN.label;
          detEl.innerHTML = `<div class="e10-card">
            <div class="traz-ficha-head">
              <div><span class="tag ind">${hEsc(selN.tipo)}</span> <b>${hEsc(selN.label)}</b><div class="meta">${hEsc(selN.detalle || '')}</div></div>
              <div class="e10-chip-row">
                ${selN.href ? `<a class="e10-btn" href="${hEsc(selN.href)}">Abrir ficha →</a>` : ''}
                ${canPivot && !selN.center ? `<a class="e10-btn on" href="#/grafo/${hEsc(selN.tipo)}:${encodeURIComponent(selN.tipo === 'organismo' || selN.tipo === 'municipio' ? selN.label : pivotId)}">Centrar grafo aquí</a>` : ''}
              </div>
            </div>
          </div>`;
        }
      }

      tblEl.innerHTML = drawEdges.length ? drawEdges.map(e => {
        const srcN = graph.nodes.find(n => n.id === e.source);
        const tgtN = graph.nodes.find(n => n.id === e.target);
        return `<div class="row2"><div>
          <div class="meta"><span class="tag ind">${hEsc(e.categoria.replace(/_/g, ' '))}</span> <span class="tag">${hEsc(e.tipo_relacion.replace(/_/g, ' '))}</span> <span class="tag">${hEsc(e.estado_verificacion.replace(/_/g, ' '))}</span>${e.no_implica_vinculo_formal ? ' <span class="tag warnc">Solo coaparición RSS (sin vínculo formal)</span>' : ''}</div>
          <div class="nm" style="margin:.2rem 0">${hEsc((srcN && srcN.label) || e.source)} ↔ <b>${hEsc((tgtN && tgtN.label) || e.target)}</b></div>
          <div class="meta"><b>Evidencia:</b> ${hEsc(e.etiqueta)} · <b>Fuente:</b> ${hEsc(e.fuente)}${e.fecha_inicio ? ' · ' + hEsc(fmtFecha(e.fecha_inicio)) : ''}${e.url ? ` · <a href="${hUrl(e.url)}" target="_blank" rel="noopener noreferrer">original ↗</a>` : ''}${e.href ? ` · <a href="${hEsc(e.href)}">ver en NEWAR →</a>` : ''}</div>
        </div></div>`;
      }).join('') : '<div class="traz-empty">No hay aristas activas con los filtros de categoría seleccionados.</div>';
    };

    const paintOntoGraphTools = () => {
      const box = Q('#e10-grf-onto');
      const oMod = ONTO();
      if (!box || !oMod) return;
      const ontoG = getOntology();
      const seedKey = (GRF_ST.seedType === 'persona' ? 'per:' : (GRF_ST.seedType === 'licitacion' ? 'con:' : (GRF_ST.seedType === 'organismo' ? 'org:' : ''))) + GRF_ST.seedId;
      const qRes = oMod.queryKnowledgeGraph(ontoG, {
        seedId: ontoG.entities[seedKey] ? seedKey : '',
        depth: GRF_ST.depth || 2,
        maxNodes: 40
      });
      const entOpts = Object.values(ontoG.entities).slice(0, 140).map(e => ({ id: e.id, label: `[${e.tipo}] ${e.label.slice(0, 65)}` }));
      const pathOrig = GRF_ST.pathSrc || (qRes.seed ? qRes.seed.id : (entOpts[0] && entOpts[0].id) || '');
      const pathDest = GRF_ST.pathDst || ((qRes.nodes && qRes.nodes[1] && qRes.nodes[1].id) || (entOpts[1] && entOpts[1].id) || '');
      const pathRes = (pathOrig && pathDest) ? oMod.findOntologyPaths(ontoG, pathOrig, pathDest, 4) : null;
      const mets = qRes.metrics || { total_nodos: 0, total_aristas: 0, componentes_conectados: 0, concentracion_hhi: 0, top_nodos: [], explicacion_limites: '' };

      box.innerHTML = `<section class="e10-card" style="margin:.9rem 0;border-color:var(--indigo)" aria-label="Inteligencia relacional multi-salto y métricas de red">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">Knowledge Graph Multi-Salto, Caminos Verificables y Métricas Estructurales</h3>
          <div class="e10-chip-row">
            <label class="meta">Profundidad: <select id="e10-grf-depth"><option value="1"${(GRF_ST.depth || 2) === 1 ? ' selected' : ''}>1 salto</option><option value="2"${(GRF_ST.depth || 2) === 2 ? ' selected' : ''}>2 saltos</option><option value="3"${(GRF_ST.depth || 2) === 3 ? ' selected' : ''}>3 saltos</option></select></label>
          </div>
        </div>
        <div class="boxes" style="margin:.45rem 0">
          <div class="box"><b>${mets.total_nodos}</b><span>Nodos en subgrafo activo</span></div>
          <div class="box"><b>${mets.total_aristas}</b><span>Relaciones ontológicas</span></div>
          <div class="box"><b>${mets.componentes_conectados}</b><span>Componentes conectados</span></div>
          <div class="box"><b>${mets.concentracion_hhi}</b><span>Índice HHI de grados</span></div>
        </div>
        <p class="note">${hEsc(mets.explicacion_limites)}</p>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>Centralidad estructural en el subgrafo (Brandes)</h4>
            ${mets.top_nodos.slice(0, 6).map(tn => {
              const en = ontoG.entities[tn.id];
              return `<div class="row2"><span><span class="tag">${hEsc(en ? en.tipo : '')}</span> <b>${hEsc(en ? en.label : tn.id)}</b></span><span class="meta">Grado ${tn.grado} · Interm. ${tn.intermediacion}</span></div>`;
            }).join('') || '<p class="note">Sin nodos conectados en el filtro actual.</p>'}
          </div>
          <div class="e10-dos-card">
            <h4>Buscador de caminos entre entidades (hasta 4 saltos)</h4>
            <div class="ctl" style="margin-bottom:.4rem">
              <select id="e10-path-src" aria-label="Origen">${entOpts.map(o => `<option value="${hEsc(o.id)}"${o.id === pathOrig ? ' selected' : ''}>${hEsc(o.label)}</option>`).join('')}</select>
              <select id="e10-path-dst" aria-label="Destino">${entOpts.map(o => `<option value="${hEsc(o.id)}"${o.id === pathDest ? ' selected' : ''}>${hEsc(o.label)}</option>`).join('')}</select>
              <button type="button" id="e10-path-go" class="e10-btn on">Buscar camino</button>
            </div>
            ${pathRes && pathRes.caminos && pathRes.caminos.length ? pathRes.caminos.slice(0, 3).map(cam => `<div class="row2" style="display:block">
              <div class="meta"><b>${cam.pasos} salto(s)</b> ${cam.tiene_solo_mencion ? '<span class="tag warnc">Incluye solo mención</span>' : '<span class="tag vigente">Relaciones documentadas/inferidas</span>'}</div>
              <div class="meta">${cam.nodos.map(n => hEsc(n.label)).join(' → ')}</div>
            </div>`).join('') : `<p class="meta">${hEsc((pathRes && pathRes.motivo) || 'Seleccioná origen y destino para calcular caminos verificables.')}</p>`}
          </div>
        </div>
      </section>`;

      const dSel = Q('#e10-grf-depth');
      if (dSel) dSel.addEventListener('change', () => { GRF_ST.depth = Number(dSel.value) || 2; paintOntoGraphTools(); });
      const pGo = Q('#e10-path-go');
      if (pGo) pGo.addEventListener('click', () => {
        const sEl = Q('#e10-path-src'), tEl = Q('#e10-path-dst');
        if (sEl) GRF_ST.pathSrc = sEl.value;
        if (tEl) GRF_ST.pathDst = tEl.value;
        paintOntoGraphTools();
      });
    };

    setTimeout(() => {
      const tEl = Q('#e10-grf-type'), iEl = Q('#e10-grf-id'), svgEl = Q('#e10-grf-svg');
      if (tEl) tEl.addEventListener('change', () => { GRF_ST.seedType = tEl.value; GRF_ST.seedId = ''; location.hash = '#/grafo'; route(); });
      if (iEl) iEl.addEventListener('change', () => { location.hash = '#/grafo/' + GRF_ST.seedType + ':' + encodeURIComponent(iEl.value); });
      QA('[data-grf-cat]').forEach(cb => cb.addEventListener('change', () => {
        GRF_ST.cats[cb.dataset.grfCat] = cb.checked;
        paintGraph();
      }));
      if (svgEl) {
        svgEl.addEventListener('click', e => {
          const g = e.target.closest && e.target.closest('[data-grf-node]');
          if (!g) return;
          GRF_ST.selectedNodeId = g.dataset.grfNode;
          paintGraph();
        });
      }
      paintGraph();
      paintOntoGraphTools();
    }, 0);

    return `<h2 class="sec">Grafo Verificable de Entidades y Relaciones</h2>
      <p class="lede">${hEsc(graph.nota_metodologica)}</p>
      <div class="ctl">
        <select id="e10-grf-type" aria-label="Tipo de nodo raíz">
          <option value="persona"${GRF_ST.seedType === 'persona' ? ' selected' : ''}>Persona</option>
          <option value="organismo"${GRF_ST.seedType === 'organismo' ? ' selected' : ''}>Organismo / Institución</option>
          <option value="licitacion"${GRF_ST.seedType === 'licitacion' ? ' selected' : ''}>Licitación / Contratación</option>
          <option value="municipio"${GRF_ST.seedType === 'municipio' ? ' selected' : ''}>Municipio</option>
        </select>
        <select id="e10-grf-id" aria-label="Entidad raíz" style="flex:1;min-width:14rem">
          ${choices.map(c => `<option value="${hEsc(c.id)}"${c.id === GRF_ST.seedId ? ' selected' : ''}>${hEsc(c.label)}</option>`).join('')}
        </select>
      </div>
      <div class="ctl">
        <label class="chk"><input type="checkbox" data-grf-cat="institucional_formal"${GRF_ST.cats.institucional_formal ? ' checked' : ''}> Institucional formal (${graph.counts_by_categoria.institucional_formal || 0})</label>
        <label class="chk"><input type="checkbox" data-grf-cat="documental"${GRF_ST.cats.documental ? ' checked' : ''}> Documental / sesiones (${graph.counts_by_categoria.documental || 0})</label>
        <label class="chk"><input type="checkbox" data-grf-cat="contractual"${GRF_ST.cats.contractual ? ' checked' : ''}> Contractual (${graph.counts_by_categoria.contractual || 0})</label>
        <label class="chk"><input type="checkbox" data-grf-cat="electoral"${GRF_ST.cats.electoral ? ' checked' : ''}> Electoral (${graph.counts_by_categoria.electoral || 0})</label>
        <label class="chk"><input type="checkbox" data-grf-cat="coaparicion_prensa"${GRF_ST.cats.coaparicion_prensa ? ' checked' : ''}> Coaparición RSS sin vínculo formal (${graph.counts_by_categoria.coaparicion_prensa || 0})</label>
      </div>
      ${(graph.contradicciones || []).length ? `<p class="warn"><b>Alertas / contradicciones detectadas en este grafo:</b> ${graph.contradicciones.map(hEsc).join(' · ')}</p>` : ''}
      <div class="e10-graph-wrap">
        <svg id="e10-grf-svg" class="e10-graph-svg" viewBox="0 0 760 440" role="img" aria-label="Diagrama relacional verificable"></svg>
      </div>
      <div id="e10-grf-det"></div>
      <div id="e10-grf-onto"></div>
      <h3 class="sh">Aristas verificables registradas (${graph.edges.length})</h3>
      <div id="e10-grf-edges"></div>`;
  };

  /* ---------- 14) AUDITORÍA DE CALIDAD, LINAJE Y RESOLUCIÓN DE ENTIDADES EN V.calidad ---------- */
  const origCalidad10 = V.calidad;
  V.calidad = function () {
    const html = origCalidad10.apply(this, arguments);
    const paintCalidadAudit = () => {
      const el = Q('#e10-calidad-audit');
      if (!el || typeof CORE.auditDataQuality !== 'function') return;
      const ds = buildCoreDatasets();
      const tr = getTrace();
      const au = CORE.auditDataQuality(ds, tr);
      const rh = au.resumen_hallazgos || {};
      const ic = au.indice_completitud_documental || {};
      const det = au.detalles || {};

      const oMod = ONTO();
      const ontoG = getOntology();
      const pipe = (oMod && typeof oMod.runIntegrationPipeline === 'function') ? oMod.runIntegrationPipeline(ds, tr) : null;
      const erRes = loadEntityResolutions();
      const erQueue = (oMod && ontoG && typeof oMod.detectEntityResolutionCandidates === 'function')
        ? oMod.detectEntityResolutionCandidates(ontoG, erRes.decisions)
        : null;
      const ciclo = (ds.fuentesEstadoCiclo && Array.isArray(ds.fuentesEstadoCiclo.fuentes)) ? ds.fuentesEstadoCiclo.fuentes : [];

      const abCal = ATLAS() ? getAtlasBundle() : null;
      const erAtlas = abCal ? abCal.erAtlas : null;
      const q11 = abCal ? abCal.quality11 : null;

      el.innerHTML = `<section class="traz-sec" aria-label="Auditoría automática de calidad y brechas documentales">
        <h3 class="sh">Auditoría técnica de calidad, brechas y completitud documental</h3>
        <p class="note">${hEsc(au.nota_metodologica)}</p>
        <div class="boxes">
          <div class="box"><b>${ic.pct_personas_con_fuente || 0}%</b><span>Personas con URL fuente</span></div>
          <div class="box"><b>${ic.pct_personas_con_verificado_en || 0}%</b><span>Personas con verificado_en</span></div>
          <div class="box"><b>${ic.pct_oficiales_con_fecha_publicacion || 0}%</b><span>Oficiales con fecha pub.</span></div>
          <div class="box"><b>${ic.pct_fuentes_monitoreadas_ok || 0}%</b><span>Fuentes de estado OK</span></div>
        </div>
        <div class="boxes">
          <div class="box"><b>${rh.homonimos_aislados || 0} / ${rh.duplicados_nombre_detectados || 0}</b><span>Homónimos / nombres repetidos</span></div>
          <div class="box"><b>${rh.oficiales_sin_fecha_publicacion || 0} / ${rh.fechas_inconsistentes || 0}</b><span>Docs sin fecha / inconsist.</span></div>
          <div class="box"><b>${rh.personas_sin_verificado_en || 0}</b><span>Personas sin fecha verif.</span></div>
          <div class="box"><b>${rh.fuentes_con_falla_o_estado_parcial || 0} + ${rh.indicadores_indec_no_actualizados || 0}</b><span>Fuentes c/ falla + INDEC desact.</span></div>
          <div class="box"><b>${rh.contradicciones_sin_resolver || 0} / ${rh.afirmaciones_rechazadas || 0}</b><span>Contradicciones / rechazadas</span></div>
          <div class="box"><b>${rh.documentos_bloqueados_o_ocr || 0}</b><span>Docs acceso bloqueado/OCR</span></div>
        </div>
        ${pipe ? `<div class="e10-card" style="margin:.75rem 0;border-color:var(--indigo)">
          <h4 style="margin:0 0 .4rem">Linaje de Datos e Integración (8 etapas · Data Lineage)</h4>
          <p class="meta"><b>Cadena epistémica:</b> <code>${hEsc(pipe.epistemic_chain_spec)}</code> · <b>Documental:</b> <code>${hEsc(pipe.document_chain_spec)}</code></p>
          <div class="boxes">${pipe.pipeline.map(st => `<div class="box"><b>${Number(st.count || 0).toLocaleString('es-AR')}</b><span>${hEsc(st.label)}</span></div>`).join('')}</div>
          ${ciclo.length ? `<details style="margin-top:.45rem"><summary><b>Ciclo de vida de fuentes expandidas (${ciclo.filter(f => f.estado_ciclo === 'actualizacion_verificada').length}/${ciclo.length} con actualización verificada)</b></summary><div class="e10-dos-grid" style="margin-top:.4rem">${ciclo.map(f => `<div class="row2"><span><span class="tag ${f.estado_ciclo === 'actualizacion_verificada' ? 'vigente' : 'negativo'}">${hEsc(f.estado_ciclo)}</span> <b>${hEsc(f.fuente_id)}</b></span><span class="meta">${hEsc(f.error || f.tipo || '')}</span></div>`).join('')}</div></details>` : ''}
        </div>` : ''}
        ${erQueue ? `<div class="e10-card" style="margin:.75rem 0;border-color:var(--clay)">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Resolución de Entidades y Protección de Homónimos (${erQueue.total_candidatos} candidatos · ${erQueue.homonimos_protegidos} homónimos protegidos)</h4>
            <span class="meta">Fusiones activas: <b>${erRes.approvedMerges.length}</b></span>
          </div>
          <p class="note">${hEsc(erQueue.regla_seguridad)}</p>
          ${erQueue.candidatos.slice(0, 12).map(c => `<div class="row2">
            <div>
              <span class="tag ind">${hEsc(c.categoria)}</span> <span class="tag">${Math.round(c.score * 100)}% similitud</span>
              <span class="tag ${c.recomendacion === 'homonimo_no_fusionar' ? 'negativo' : 'warnc'}">${hEsc(c.recomendacion.replace(/_/g, ' '))}</span>
              <div><b>${hEsc(c.labelA)}</b> <span class="meta">(${hEsc(c.contextoA)})</span> ↔ <b>${hEsc(c.labelB)}</b> <span class="meta">(${hEsc(c.contextoB)})</span></div>
              <div class="meta">Señales: ${hEsc(c.senales.join(', '))}${c.decision_analista ? ' · <b>Decisión actual:</b> ' + hEsc(c.decision_analista.estado) : ''}</div>
            </div>
            <div class="e10-chip-row">
              ${c.recomendacion !== 'homonimo_no_fusionar' ? `<button type="button" class="e10-btn" data-er-merge="${hEsc(c.idA)}||${hEsc(c.idB)}">Unificar (reversible)</button>` : '<span class="tag negativo">Bloqueado: Homónimo</span>'}
              <button type="button" class="e10-btn" data-er-reject="${hEsc(c.idA)}||${hEsc(c.idB)}">Son distintas</button>
            </div>
          </div>`).join('') || '<p class="note">Sin candidatos pendientes de revisión.</p>'}
          ${erRes.approvedMerges.length ? `<div style="margin-top:.5rem"><b>Fusiones aplicadas (reversibles 100%):</b> ${erRes.approvedMerges.map(m => `<div class="row2"><span><code>${hEsc(m.canonicalId)}</code> ← <code>${hEsc(m.aliasId)}</code> (${hEsc(m.motivo)})</span><button type="button" class="e10-btn" data-er-revert="${hEsc(m.aliasId)}">↺ Revertir</button></div>`).join('')}</div>` : ''}
        </div>` : ''}
        ${erAtlas ? `<details class="e10-card" style="margin:.75rem 0">
          <summary><b>Cruces Internacionales Bilingües y Filiales Atlas OSINT (${erAtlas.total_pares} pares candidatos · fusión automática prohibida)</b></summary>
          <p class="note" style="margin:.4rem 0">${hEsc(erAtlas.regla)}</p>
          ${(erAtlas.pares || []).slice(0, 12).map(p => `<div class="row2">
            <div><span class="tag">${Math.round(p.similitud * 100)}%</span> <span class="tag negativo">Solo revisión humana</span><br><b>${hEsc(p.nombreA)}</b> <span class="meta">(${hEsc(p.fuenteA)} · ${hEsc(p.paisA)})</span> ↔ <b>${hEsc(p.nombreB)}</b> <span class="meta">(${hEsc(p.fuenteB)} · ${hEsc(p.paisB)})</span></div>
            <span class="meta">${hEsc(p.recomendacion.replace(/_/g, ' '))}</span>
          </div>`).join('') || '<p class="note">Sin pares bilingües detectados con similitud >= 55%.</p>'}
        </details>` : ''}
        ${q11 ? `<section class="e10-card" id="e10-calidad-11cat" style="margin:.75rem 0" aria-label="Panel priorizado de calidad en 11 categorías">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Panel Priorizado de Calidad y Confiabilidad (${q11.total_categorias} categorías · ${q11.prioridad_alta} prioridad alta)</h4>
            <span class="tag vigente">Sin borrado de evidencia</span>
          </div>
          <p class="note">${hEsc(q11.regla_preservacion)}</p>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Prioridad</th><th>Categoría evaluada</th><th>Registros</th><th>Estado</th><th>Acción recomendada</th></tr></thead>
            <tbody>${(q11.categorias || []).map(c => `<tr>
              <td><span class="tag ${c.prioridad === 'alta' ? 'negativo' : (c.prioridad === 'media' ? 'warnc' : '')}">${hEsc(c.prioridad)}</span></td>
              <td><b>${hEsc(c.categoria)}</b></td>
              <td>${Number(c.afectados || 0).toLocaleString('es-AR')}</td>
              <td><code>${hEsc(c.estado)}</code></td>
              <td class="meta">${hEsc(c.accion)}</td>
            </tr>`).join('')}</tbody>
          </table></div>
        </section>` : ''}
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>Fuentes con falla o sin actualización (${(det.fuentes_con_falla || []).length + (det.indec_no_actualizados || []).length})</h4>
            ${(det.fuentes_con_falla || []).map(f => `<div class="row2"><span><span class="tag negativo">${hEsc(f.state)}</span> <b>${hEsc(f.name)}</b></span><span class="meta">${hEsc(f.message || f.checked_at || '')}</span></div>`).join('')}
            ${(det.indec_no_actualizados || []).map(x => `<div class="row2"><span><span class="tag warnc">INDEC</span> ${hEsc(x.id)}</span><span class="meta">${hEsc(x.motivo)}</span></div>`).join('')}
            ${!(det.fuentes_con_falla || []).length && !(det.indec_no_actualizados || []).length ? '<p class="note">Sin fallas declaradas en el lote actual.</p>' : ''}
          </div>
          <div class="e10-dos-card">
            <h4>Contradicciones abiertas, rechazadas y docs bloqueados</h4>
            ${(det.contradicciones_sin_resolver || []).map(c => `<div class="row2"><span><span class="tag negativo">Contradicción</span> <a href="${hEsc(c.href)}">${hEsc(c.contenido || c.afirmacion_id)}</a></span><span class="meta">${c.evidencias} evid.</span></div>`).join('')}
            ${(det.afirmaciones_rechazadas || []).map(a => `<div class="row2"><span><span class="tag traz-rech">Rechazada</span> <a href="${hEsc(a.href)}">${hEsc(a.contenido || a.afirmacion_id)}</a></span></div>`).join('')}
            ${(det.documentos_limitados || []).map(d => `<div class="row2"><span><span class="tag warnc">${hEsc(d.estado_lectura)}</span> <a href="${hEsc(d.href)}">${hEsc(d.titulo)}</a></span></div>`).join('')}
          </div>
        </div>
        <details style="margin-top:.55rem">
          <summary><b>Ver registros con brecha documental (${(det.personas_sin_verificado_en || []).length} sin verificado_en · ${(det.homonimos || []).length} homónimos · ${(det.duplicados_nombre || []).length} nombres repetidos)</b></summary>
          <div class="e10-dos-grid" style="margin-top:.45rem">
            <div>
              ${(det.personas_sin_verificado_en || []).map(p => `<div class="row2"><a href="${hEsc(p.href)}">${hEsc(p.nombre)}</a><span class="meta">${hEsc(p.cargo || 'sin fecha verif.')}</span></div>`).join('') || '<p class="note">Todas las personas cuentan con verificado_en.</p>'}
            </div>
            <div>
              ${(det.homonimos || []).map(h => `<div class="row2"><span><span class="tag ind">Homónimo</span> <a href="${hEsc(h.href)}">${hEsc(h.nombre)}</a></span><span class="meta">Separado de ${hEsc(h.homonimo_de)}</span></div>`).join('')}
              ${(det.duplicados_nombre || []).map(dp => `<div class="row2"><span><span class="tag warnc">Nombre repetido (${dp.cantidad})</span> ${hEsc(dp.nombre)}</span><span class="meta"><code>${hEsc(dp.ids.join(', '))}</code></span></div>`).join('')}
            </div>
          </div>
        </details>
        ${(() => {
          const sMod = ESTAT();
          const stIdx = sMod ? getStatIndex() : null;
          if (!sMod || !stIdx) return '';
          const sq = sMod.auditStatisticalQuality(stIdx);
          return `<div class="e10-card" id="e10-calidad-estadistica" style="margin:.75rem 0;border-color:var(--indigo)">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Auditoría Estadística, Cobertura y Discrepancias (${sq.disponibles}/${sq.total_indicadores} series activas · ${sq.brechas_declaradas} brechas)</h4>
              <a class="e10-btn" href="#/estadisticas">Ir a Calidad Estadística →</a>
            </div>
            <p class="note">${hEsc(sq.politica_unidades)}</p>
            <div class="e10-est-meta"><b>Series nominales sin deflactar:</b> ${sq.series_nominales_count} · <b>Aglomerado urbano (EPH):</b> ${sq.aglomerado_urbano_count} · <b>Fuentes bloqueadas (404/403):</b> ${sq.fuentes_bloqueadas.length}</div>
            ${sq.discrepancias.map(d => `<div class="row2"><span><b>${hEsc(d.tema)}</b><br><small class="meta">${hEsc(d.fuenteA)} vs ${hEsc(d.fuenteB)}${d.fuenteC ? ' · ' + hEsc(d.fuenteC) : ''} — ${hEsc(d.explicacion)}</small></span></div>`).join('')}
          </div>`;
        })()}
      </section>`;

      QA('[data-er-merge]').forEach(btn => btn.addEventListener('click', () => {
        const [idA, idB] = btn.dataset.erMerge.split('||');
        const st = loadEntityResolutions();
        if (!st.approvedMerges.some(m => m.aliasId === idB)) {
          st.approvedMerges.push({ canonicalId: idA, aliasId: idB, motivo: 'Unificación manual verificada', fecha: new Date().toISOString() });
        }
        st.decisions.push({ idA, idB, estado: 'unificadas_manual', fecha: new Date().toISOString() });
        saveEntityResolutions(st);
        paintCalidadAudit();
      }));
      QA('[data-er-reject]').forEach(btn => btn.addEventListener('click', () => {
        const [idA, idB] = btn.dataset.erReject.split('||');
        const st = loadEntityResolutions();
        st.rejectedPairs.push([idA, idB]);
        st.decisions.push({ idA, idB, estado: 'distintas_confirmado', fecha: new Date().toISOString() });
        saveEntityResolutions(st);
        paintCalidadAudit();
      }));
      QA('[data-er-revert]').forEach(btn => btn.addEventListener('click', () => {
        const alId = btn.dataset.erRevert;
        const st = loadEntityResolutions();
        st.approvedMerges = st.approvedMerges.filter(m => m.aliasId !== alId);
        saveEntityResolutions(st);
        paintCalidadAudit();
      }));
    };
    setTimeout(() => {
      need('cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'pod', 'aut', 'nomst', 'ofst', 'autst', 'oddst', 'ind', 'sckexp', 'geoSal', 'serNac', 'fciclo', 'atlasOs', 'osintCiclo', 'osintHist').then(paintCalidadAudit).catch(paintCalidadAudit);
    }, 0);
    return html + '<div id="e10-calidad-audit"><p class="note" role="status">Ejecutando auditoría técnica de calidad y brechas…</p></div>';
  };

  /* ---------- 15) ATLAS GLOBAL DE INTELIGENCIA OSINT (#/atlas y #/atlas/<subvista>) ---------- */
  const ATLAS_ST = {
    tab: 'panoramica',
    actQ: '',
    actMacro: '',
    actAlcance: '',
    actSector: '',
    actOrigen: '',
    actUso: '',
    selectedActorId: '',
    revQ: 'Minería',
    discSoloNuevos: true,
    discRel: '',
    finQ: '',
    finEstado: '',
    finFinanciador: '',
    finSoloSalta: false,
    oppQ: '',
    oppSector: '',
    oppMostrarCerradas: true,
    secName: 'Minería y Recursos Críticos',
    statQ: '',
    statNivel: '',
    fntEstado: ''
  };
  const ATLAS_TABS = [
    ['panoramica', 'Panorámica y 8 casos'],
    ['actores', 'Actores globales'],
    ['descubrimiento', 'Descubrimiento e inversa'],
    ['financiamiento', 'Financiamiento'],
    ['convocatorias', 'Convocatorias'],
    ['sectores', 'Sectores estratégicos'],
    ['estadisticas', 'Estadísticas globales'],
    ['fuentes', 'Fuentes y licencias']
  ];

  const usoTag = u => {
    if (u === 'permitido') return '<span class="tag vigente">uso comercial: permitido</span>';
    if (u === 'prohibido') return '<span class="tag negativo">uso comercial: prohibido</span>';
    return '<span class="tag warnc">uso comercial: ' + hEsc(String(u || 'no_determinado').replace(/_/g, ' ')) + '</span>';
  };

  const renderAtlasView = (subSpec) => {
    const ab = getAtlasBundle();
    const aMod = ATLAS();
    if (!ab || !aMod) {
      return '<div class="traz-empty">No pudo inicializarse el motor <code>atlas_core.js</code> o faltan datasets OSINT.</div>';
    }
    const subParts = String(subSpec || '').split('?');
    const cleanTab = subParts[0] || '';
    if (cleanTab && ATLAS_TABS.some(t => t[0] === cleanTab)) ATLAS_ST.tab = cleanTab;
    else ATLAS_ST.tab = 'panoramica';
    if (subParts[1] && subParts[1].includes('q=')) {
      try {
        const qp = new URLSearchParams(subParts[1]).get('q');
        if (qp) ATLAS_ST.revQ = qp;
      } catch (_) {}
    }

    const { actorsAtlas, financingAtlas, oppRadar, statsAtlas, unknownDiscovery, sectoralIntel, casesEval, coverageRadar, finAudit, nexusCases } = ab;
    const revMap = loadAtlasDiscRev();

    let bodyHtml = '';
    if (ATLAS_ST.tab === 'panoramica') {
      const mCounts = actorsAtlas.stats.por_macro_categoria || {};
      const osCic = (ab.datasets && ab.datasets.osintCiclo) || null;
      const osRes = (osCic && osCic.resumen) || {};
      const cvQ = (coverageRadar && coverageRadar.cantidad_vs_calidad) || {};
      const cvMap = (coverageRadar && coverageRadar.mapas_7_dimensiones) || {};
      const fres = cvMap.fecha_actualizacion || {};
      bodyHtml = `<div class="boxes">
          <div class="box"><b>${actorsAtlas.stats.total_integrado.toLocaleString('es-AR')}</b><span>Actores totales integrados</span></div>
          <div class="box"><b>${actorsAtlas.stats.actores_nuevos_osint} / ${actorsAtlas.stats.actores_preexistentes}</b><span>Nuevos OSINT / preexistentes</span></div>
          <div class="box"><b>${financingAtlas.resumen.total_registros}</b><span>Instrumentos financiamiento</span></div>
          <div class="box"><b>${oppRadar.stats.abiertas} / ${oppRadar.stats.cerradas_o_vencidas}</b><span>Convocatorias abiertas / cerradas</span></div>
          <div class="box"><b>${statsAtlas.total}</b><span>Series estadísticas globales + Salta</span></div>
          <div class="box"><b>${unknownDiscovery.nuevos_no_catalogados}</b><span>Candidatos nuevos para revisar</span></div>
        </div>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>Distribución de actores por macro-categoría (${actorsAtlas.stats.total_integrado})</h4>
            ${Object.entries(mCounts).map(([k, v]) => `<div class="row2"><span><b>${hEsc((aMod.MACRO_LABELS && aMod.MACRO_LABELS[k]) || k)}</b></span><span class="meta">${Number(v).toLocaleString('es-AR')}</span></div>`).join('')}
            <p class="note" style="margin-top:.45rem"><b>Regla de procedencia:</b> los ${actorsAtlas.stats.actores_nuevos_osint} actores incorporados por recolectores OSINT globales (ROR, GLEIF, IATI, BID, Banco Mundial, GlobalGiving, Datos Argentina, Crossref, Wikidata) se mantienen diferenciados de los ${actorsAtlas.stats.actores_preexistentes} ya catalogados previamente en Salta.</p>
          </div>
          <div class="e10-dos-card">
            <h4>Reglas metodológicas, epistémicas y de costo cero ($0)</h4>
            <ul style="margin:.25rem 0;padding-left:1.15rem">
              <li class="meta"><b>Cadena epistémica obligatoria:</b> <code>Fuente → Observación → Evidencia → [Inferencia →] Afirmación → Decisión</code>.</li>
              <li class="meta"><b>Financiamiento sin mezclas:</b> ${hEsc(financingAtlas.regla_financiera)}</li>
              <li class="meta"><b>Convocatorias:</b> ${hEsc(oppRadar.regla_vigencia)}</li>
              <li class="meta"><b>Licencias comerciales:</b> gratuidad de consulta ≠ permiso de uso comercial; cada fuente declara <code>uso_comercial</code>.</li>
              <li class="meta"><b>Sin APIs pagas ni pagos:</b> arquitectura 100% abierta y verificable en disco local.</li>
            </ul>
          </div>
        </div>
        ${coverageRadar ? `<section class="e10-card" id="e10-at-coverage" aria-label="Radar de cobertura y brechas reales en 7 dimensiones">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Radar de Cobertura y Brechas en 7 Dimensiones (Cantidad vs Calidad)</h4>
            <span class="tag ind">Completitud estructural: ${Number(cvQ.indice_completitud_actores_pct || 0)}%</span>
          </div>
          <p class="warn" style="margin:.45rem 0">${hEsc(cvQ.advertencia || '')}</p>
          <div class="boxes">
            <div class="box"><b>${Number(cvQ.fuentes_operativas || 0)} / ${Number((cvMap.fuente || []).length)}</b><span>Fuentes activas / mapeadas</span></div>
            <div class="box"><b>${Number(cvQ.fuentes_bloqueadas_o_pendientes || 0)}</b><span>Fuentes bloqueadas / sin API</span></div>
            <div class="box"><b>${Number(osRes.fuentes_con_cambio_contenido || 0)} / ${Number(osRes.fuentes_sin_cambio_recaptura || 0)}</b><span>Diffs SHA-256 / recapturas</span></div>
            <div class="box"><b>${Number(fres.reciente_7d || 0)} / ${Number(fres.vigente_30d || 0)}</b><span>Actores ≤7d / ≤30d</span></div>
          </div>
          <div class="e10-dos-grid" style="margin-top:.55rem">
            <div class="e10-dos-card">
              <h4>1. Territorio · 2. Sector</h4>
              ${(cvMap.territorio || []).map(t => `<div class="row2"><span><b>${hEsc(t.territorio)}</b> <span class="tag">${hEsc(t.calidad_cobertura)}</span></span><span class="meta">${Number(t.actores)} act. · ${Number(t.financiamientos)} fin. · ${Number(t.fuentes_distintas)} ftes.</span></div>`).join('')}
              <details style="margin-top:.4rem"><summary class="meta">Ver mapa de 8 sectores (${(cvMap.sector || []).length})</summary>
                ${(cvMap.sector || []).map(s => `<div class="row2"><span>${hEsc(s.sector)} <span class="tag">${hEsc(s.calidad_cobertura)}</span></span><span class="meta">${Number(s.actores)} act. · ${Number(s.convocatorias_abiertas)} abiertas</span></div>`).join('')}
              </details>
            </div>
            <div class="e10-dos-card">
              <h4>3. Categorías de actores · Brechas prioritarias</h4>
              ${(cvMap.categoria_actor || []).map(mc => `<div class="row2"><span><b>${hEsc(mc.etiqueta)}</b> (${Number(mc.cantidad)})</span><span class="meta">web ${Number(mc.con_web_oficial_pct)}% · id ${Number(mc.con_identificador_ext_pct)}%</span></div>`).join('')}
              ${(coverageRadar.brechas_prioritarias || []).slice(0, 3).map(b => `<div class="meta" style="margin-top:.3rem"><span class="tag ${b.prioridad === 'alta' ? 'negativo' : 'warnc'}">${hEsc(b.prioridad)}</span> <b>${hEsc(b.area)}:</b> ${hEsc(b.detalle)}</div>`).join('')}
            </div>
          </div>
          ${osCic ? `<p class="note" style="margin:.45rem 0 0"><b>Último ciclo OSINT:</b> ${hEsc(String(osCic.ejecutado_at || '').slice(0, 19).replace('T', ' '))} · ${hEsc(osCic.cadencia_automatizada || 'Semanal ($0)')}.</p>` : ''}
        </section>` : ''}
        <section class="e10-card" aria-label="Evaluación real de los 8 casos obligatorios">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Validación de los 8 Casos Operativos Obligatorios (${casesEval.aprobados}/${casesEval.total} verificados)</h4>
            <span class="tag ${casesEval.aprobados === casesEval.total ? 'vigente' : 'warnc'}">${casesEval.aprobados}/${casesEval.total} aprobados</span>
          </div>
          <div class="e10-dos-grid" style="margin-top:.55rem">
            ${(casesEval.casos || []).map(cs => `<div class="row2">
              <span><span class="tag ${cs.ok ? 'vigente' : 'negativo'}">${cs.ok ? 'OK' : 'FALLO'}</span> <b>${hEsc(cs.titulo)}</b><br><small class="meta">${hEsc(cs.evidencia)}</small></span>
            </div>`).join('')}
          </div>
        </section>
        ${nexusCases ? `<section class="e10-card" id="e10-at-nexus-cases" aria-label="Evaluación de los 8 casos reales de utilidad Nexus">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Validación de los 8 Casos de Utilidad Real Nexus (${nexusCases.aprobados}/${nexusCases.total} verificados)</h4>
            <span class="tag ${nexusCases.aprobados === nexusCases.total ? 'vigente' : 'warnc'}">${nexusCases.aprobados}/${nexusCases.total} aprobados</span>
          </div>
          <div class="e10-dos-grid" style="margin-top:.55rem">
            ${(nexusCases.casos || []).map(cs => `<div class="row2">
              <span><span class="tag ${cs.ok ? 'vigente' : 'negativo'}">${cs.ok ? 'OK' : 'FALLO'}</span> <b>${hEsc(cs.titulo)}</b><br><small class="meta">${hEsc(cs.evidencia)}</small></span>
            </div>`).join('')}
          </div>
        </section>` : ''}`;
    } else if (ATLAS_ST.tab === 'actores') {
      const flt = aMod.filterActors(actorsAtlas, {
        texto: ATLAS_ST.actQ,
        macro_categoria: ATLAS_ST.actMacro,
        alcance: ATLAS_ST.actAlcance,
        sector: ATLAS_ST.actSector,
        origen_coleccion: ATLAS_ST.actOrigen,
        uso_comercial: ATLAS_ST.actUso
      });
      const macros = Object.keys(actorsAtlas.stats.por_macro_categoria || {});
      const alcances = Object.keys(actorsAtlas.stats.por_alcance || {});
      const sectors = aMod.SECTOR_CATALOG || Object.keys(actorsAtlas.stats.por_sector || {});
      const selActor = (ATLAS_ST.selectedActorId ? actorsAtlas.items.find(a => a.id === ATLAS_ST.selectedActorId) : null) || flt[0] || null;
      const deep = selActor && typeof aMod.buildActorDeepProfile === 'function'
        ? aMod.buildActorDeepProfile(selActor, Object.assign({}, ab, { ontology: getOntology() }))
        : null;

      bodyHtml = `<div class="ctl">
          <input type="search" id="at-act-q" value="${hEsc(ATLAS_ST.actQ)}" placeholder="Nombre, sigla, ciudad, LEI, ROR, actividad…" aria-label="Buscar actor en el Atlas" style="flex:1;min-width:14rem">
          <select id="at-act-mac" aria-label="Macro-categoría"><option value="">Todas las categorías</option>${macros.map(m => `<option value="${hEsc(m)}"${ATLAS_ST.actMacro === m ? ' selected' : ''}>${hEsc((aMod.MACRO_LABELS && aMod.MACRO_LABELS[m]) || m)}</option>`).join('')}</select>
          <select id="at-act-alc" aria-label="Alcance"><option value="">Todos los alcances</option>${alcances.map(al => `<option value="${hEsc(al)}"${ATLAS_ST.actAlcance === al ? ' selected' : ''}>${hEsc(al)}</option>`).join('')}</select>
          <select id="at-act-sec" aria-label="Sector"><option value="">Todos los sectores</option>${sectors.map(sc => `<option value="${hEsc(sc)}"${ATLAS_ST.actSector === sc ? ' selected' : ''}>${hEsc(sc)}</option>`).join('')}</select>
          <select id="at-act-ori" aria-label="Procedencia de registro"><option value="">Nuevos + Preexistentes</option><option value="nuevo_atlas_m6"${ATLAS_ST.actOrigen === 'nuevo_atlas_m6' ? ' selected' : ''}>Solo nuevos OSINT (${actorsAtlas.stats.actores_nuevos_osint})</option><option value="preexistente"${ATLAS_ST.actOrigen === 'preexistente' ? ' selected' : ''}>Solo preexistentes (${actorsAtlas.stats.actores_preexistentes})</option></select>
          <select id="at-act-uso" aria-label="Uso comercial"><option value="">Cualquier licencia</option><option value="permitido"${ATLAS_ST.actUso === 'permitido' ? ' selected' : ''}>Uso comercial permitido</option><option value="no_determinado"${ATLAS_ST.actUso === 'no_determinado' ? ' selected' : ''}>Uso comercial no determinado</option></select>
        </div>
        <p class="note" role="status"><b>${flt.length}</b> actor(es) coinciden de <b>${actorsAtlas.stats.total_integrado}</b> integrados (${actorsAtlas.stats.actores_nuevos_osint} nuevos OSINT + ${actorsAtlas.stats.actores_preexistentes} preexistentes).</p>
        <div class="e10-dos-grid">
          <div class="e10-dos-list" style="max-height:36rem">
            ${flt.slice(0, 90).map(a => `<article class="e10-card" style="margin-bottom:.5rem${selActor && selActor.id === a.id ? ';border-color:var(--clay)' : ''}">
              <div class="meta">
                <span class="tag ${a.origen_coleccion === 'nuevo_atlas_m6' ? 'vigente' : ''}">${a.origen_coleccion === 'nuevo_atlas_m6' ? 'Nuevo OSINT' : 'Preexistente'}</span>
                <span class="tag ind">${hEsc(a.alcance)}</span> ${usoTag(a.uso_comercial)}
              </div>
              <h4 style="margin:.3rem 0 .2rem">${hEsc(a.nombre)}</h4>
              <div class="meta">${hEsc(a.tipo_actor)} · ${hEsc(a.sector)} · ${hEsc(a.provincia_region || a.pais)}</div>
              <div class="e10-chip-row" style="margin-top:.35rem">
                <button type="button" class="e10-btn${selActor && selActor.id === a.id ? ' on' : ''}" data-at-act-sel="${hEsc(a.id)}">Ver ficha completa</button>
              </div>
            </article>`).join('') || '<div class="traz-empty">Ningún actor coincide con esos filtros.</div>'}
          </div>
          <div>
            ${selActor ? `<div class="traz-ficha" id="at-act-detail">
              <div class="traz-ficha-head">
                <div>
                  <div class="meta">
                    <span class="tag ${selActor.origen_coleccion === 'nuevo_atlas_m6' ? 'vigente' : ''}">${selActor.origen_coleccion === 'nuevo_atlas_m6' ? 'Nuevo registro OSINT' : 'Registro preexistente'}</span>
                    ${usoTag(selActor.uso_comercial)}
                    ${deep && deep.ok ? `<span class="tag ind">Completitud de ficha: ${Number(deep.calidad_ficha_pct)}%</span>` : ''}
                  </div>
                  <h3 style="margin:.3rem 0">${hEsc(selActor.nombre)}</h3>
                </div>
                <div class="e10-chip-row">
                  ${followBtn('organizacion', selActor.id, selActor.nombre, '#/atlas/actores')}
                  ${addDosBtn('entidad', { id: selActor.id, tipo: 'organizacion', label: selActor.nombre, href: '#/atlas/actores', nota: selActor.tipo_actor + ' · ' + selActor.fuente_nombre }, '📁 A dossier')}
                  <a class="e10-btn" href="#/grafo/organismo:${encodeURIComponent(selActor.nombre)}">🕸️ Ver en grafo</a>
                </div>
              </div>
              <dl class="traz-kv">
                <div><dt>Macro-categoría / Tipo</dt><dd>${hEsc(selActor.macro_label || selActor.macro_categoria)} · ${hEsc(selActor.tipo_actor || 'No disponible')}</dd></div>
                <div><dt>Sector y Presencia Territorial</dt><dd>${hEsc(selActor.sector || 'No disponible')} · ${hEsc((selActor.ciudad && selActor.ciudad !== 'No disponible' ? selActor.ciudad + ' · ' : '') + (selActor.provincia_region || '') + ' (' + (selActor.pais || 'No disponible') + ')')} · alcance ${hEsc(selActor.alcance || 'N/D')}</dd></div>
                <div><dt>Identificador externo / CUIT</dt><dd>${selActor.identificador_externo ? hEsc((selActor.identificador_externo.sistema || '') + ': ' + (selActor.identificador_externo.codigo || 'No disponible')) : 'No disponible'} · Registro fiscal: ${hEsc(deep && deep.ok ? deep.identidad_completa.cuit_o_registro_fiscal : 'No disponible')}</dd></div>
                <div><dt>Estado actividad y verificación</dt><dd>${hEsc(selActor.estado_actividad || 'No disponible')} · verificado ${hEsc(selActor.verificado_en || 's/f')}</dd></div>
                <div><dt>Fuente primaria y licencia</dt><dd>${hEsc(selActor.fuente_nombre)} · <code>${hEsc(selActor.licencia || 'No determinada')}</code>${selActor.fuente_url ? ` · <a href="${hUrl(selActor.fuente_url)}" target="_blank" rel="noopener noreferrer">fuente ↗</a>` : ''}</dd></div>
                <div><dt>Web oficial declarada</dt><dd>${CORE.safeUrl(selActor.web_oficial) ? `<a href="${hUrl(selActor.web_oficial)}" target="_blank" rel="noopener noreferrer">${hEsc(selActor.web_oficial)} ↗</a>` : 'No disponible en la fuente'}</dd></div>
                <div><dt>Información faltante (declarada)</dt><dd>${deep && deep.ok && deep.informacion_faltante.length ? hEsc(deep.informacion_faltante.join(', ')) : (Array.isArray(selActor.campos_faltantes) && selActor.campos_faltantes.length ? hEsc(selActor.campos_faltantes.join(', ')) : 'Campos base completos')}</dd></div>
              </dl>
              ${deep && deep.ok ? `<div style="margin-top:.6rem">
                <div class="row2"><span><b>Documentos y actos vinculados</b></span><span class="meta">${deep.actos_y_documentos.length}</span></div>
                ${deep.actos_y_documentos.slice(0, 4).map(d => `<div class="meta">· ${hEsc(d.fecha)} — ${hEsc(d.titulo)} (${hEsc(d.fuente)})${d.url ? ` <a href="${hUrl(d.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</div>`).join('')}
                <div class="row2" style="margin-top:.35rem"><span><b>Financiamiento y programas (${deep.programas_y_financiamiento.length})</b> · <b>Contrataciones (${deep.contrataciones_o_adjudicaciones.length})</b></span><span class="meta">Relaciones ontológicas: ${deep.relaciones_ontologicas.length}</span></div>
                ${deep.programas_y_financiamiento.slice(0, 4).map(f => `<div class="meta">· [${hEsc(f.rol_actor)}] ${hEsc(f.programa)} (${hEsc(f.estado_fondo)} · ${hEsc(f.moneda)})</div>`).join('')}
                ${deep.contrataciones_o_adjudicaciones.slice(0, 3).map(ct => `<div class="meta">· [Contrato] ${hEsc(ct.detalle)} — ${hEsc(ct.monto)} (${hEsc(ct.origen)})</div>`).join('')}
                <div class="row2" style="margin-top:.35rem"><span><b>Convocatorias relacionadas (${deep.convocatorias_relacionadas.length})</b></span><span class="meta">Directas vs referenciales</span></div>
                ${deep.convocatorias_relacionadas.slice(0, 3).map(cv => `<div class="meta">· <span class="tag ${cv.vinculo === 'organismo_convocante_directo' ? 'vigente' : ''}">${hEsc(cv.vinculo.replace(/_/g, ' '))}</span> ${hEsc(cv.titulo)} (cierre: ${hEsc(cv.fecha_cierre || 's/d')})</div>`).join('')}
                <div class="row2" style="margin-top:.35rem"><span><b>Homónimos / filiales NO fusionados</b></span><span class="meta">${deep.homonimos_y_filiales_no_fusionados.length}</span></div>
                ${deep.homonimos_y_filiales_no_fusionados.slice(0, 3).map(hm => `<div class="meta">· ${hEsc(hm.nombre)} (${hEsc(hm.fuente)} · sim. ${Number(hm.similitud)}) — <em>fusión automática prohibida</em></div>`).join('')}
                <div class="row2" style="margin-top:.35rem"><span><b>Historial de cambios detectados</b></span><span class="meta">${deep.historial_cambios_detectados.length} evento(s)</span></div>
                ${deep.historial_cambios_detectados.slice(0, 3).map(h => `<div class="meta">· ${hEsc(String(h.fecha || '').slice(0, 10))} · campo <code>${hEsc(h.campo || 'cambio')}</code>: ${hEsc(String(h.anterior || ''))} → ${hEsc(String(h.nuevo || ''))}</div>`).join('') || '<div class="meta">Sin modificaciones registradas desde la captura base.</div>'}
                <p class="warn" style="margin:.45rem 0 0">${hEsc(deep.advertencia_epistemica)}</p>
              </div>` : ''}
            </div>` : '<div class="traz-empty">Seleccioná un actor para inspeccionar su ficha verificable.</div>'}
          </div>
        </div>`;
    } else if (ATLAS_ST.tab === 'descubrimiento') {
      const revRes = aMod.runReverseDiscovery(ATLAS_ST.revQ, {
        datasets: ab.datasets,
        actorsAtlas,
        financingAtlas,
        oppRadar,
        statsAtlas,
        sectoralIntel
      });
      const cands = (unknownDiscovery.candidatos || []).filter(c => {
        if (ATLAS_ST.discSoloNuevos && c.ya_existe_en_newar) return false;
        if (ATLAS_ST.discRel && c.relacion_observada !== ATLAS_ST.discRel) return false;
        return true;
      });
      bodyHtml = `<section class="e10-card" aria-label="Motor de Descubrimiento Inverso Multi-Dimensión">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Descubrimiento Inverso: Sector ↔ Organización ↔ Financiamiento ↔ Convocatoria ↔ Estadísticas</h4>
            <span class="meta"><b>${revRes.total_conexiones}</b> conexiones verificables</span>
          </div>
          <div class="ctl">
            <input type="search" id="at-rev-q" value="${hEsc(ATLAS_ST.revQ)}" placeholder="Ej: Minería, Litio, ProYungas, Salta, Salud, Agua…" aria-label="Consulta inversa" style="flex:1;min-width:14rem">
            <button type="button" class="e10-btn" data-at-rev-pre="Minería">Minería</button>
            <button type="button" class="e10-btn" data-at-rev-pre="ProYungas">ProYungas</button>
            <button type="button" class="e10-btn" data-at-rev-pre="Energía">Energía</button>
            <button type="button" class="e10-btn" data-at-rev-pre="Salta">Salta</button>
          </div>
          <p class="meta"><b>Dimensiones conectadas:</b> Sectores (${hEsc(revRes.dimensiones_conectadas.sectores.join(', ') || 'ninguno')}) · Financiadores (${hEsc(revRes.dimensiones_conectadas.financiadores.slice(0, 4).join(', ') || 'ninguno')}) · Territorios (${hEsc(revRes.dimensiones_conectadas.territorios.slice(0, 5).join(', ') || 'ninguno')})</p>
          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>Organizaciones (${revRes.organizaciones.length})</h4>
              ${revRes.organizaciones.slice(0, 8).map(o => `<div class="row2"><span><b>${hEsc(o.nombre)}</b><br><small class="meta">${hEsc(o.tipo_actor)} · ${hEsc(o.provincia_region || o.pais)}</small></span><span class="tag">${hEsc(o.alcance)}</span></div>`).join('') || '<p class="note">Sin organizaciones conectadas.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>Financiamiento y proyectos (${revRes.financiamientos_y_proyectos.length})</h4>
              ${revRes.financiamientos_y_proyectos.slice(0, 8).map(f => `<div class="row2"><span><b>${hEsc(f.programa)}</b><br><small class="meta">${hEsc(f.financiador)} · ${hEsc(f.territorio)}</small></span><span class="tag ind">${hEsc(f.estado_fondo)}</span></div>`).join('') || '<p class="note">Sin financiamientos conectados.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>Convocatorias (${revRes.convocatorias.length})</h4>
              ${revRes.convocatorias.slice(0, 6).map(c => `<div class="row2"><span><b>${hEsc(c.titulo)}</b><br><small class="meta">${hEsc(c.organismo_convocante)}</small></span><span class="tag ${c.abierta ? 'vigente' : 'negativo'}">${c.abierta ? 'abierta' : 'cerrada'}</span></div>`).join('') || '<p class="note">Sin convocatorias directas.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>Estadísticas relacionadas (${revRes.estadisticas.length})</h4>
              ${revRes.estadisticas.slice(0, 6).map(s => `<div class="row2"><span><b>${hEsc(s.nombre)}</b><br><small class="meta">${hEsc(s.fuente)}</small></span><span class="meta">${hEsc(s.unidad)}</span></div>`).join('') || '<p class="note">Sin series vinculadas.</p>'}
            </div>
          </div>
        </section>
        <section class="e10-card" style="margin-top:.8rem" aria-label="Actores no catalogados descubiertos en documentos">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Actores Desconocidos Detectados en Documentos (${unknownDiscovery.nuevos_no_catalogados} nuevos · ${unknownDiscovery.ya_existentes_con_apariciones} ya catalogados)</h4>
            <span class="meta">Con posible homónimo/variante: <b>${unknownDiscovery.con_posible_homonimo}</b></span>
          </div>
          <p class="warn">${hEsc(unknownDiscovery.regla_epistemica)}</p>
          <div class="ctl">
            <label class="chk"><input type="checkbox" id="at-disc-nuevos"${ATLAS_ST.discSoloNuevos ? ' checked' : ''}> Solo nuevos no catalogados en NEWAR</label>
            <select id="at-disc-rel" aria-label="Tipo de relación observada"><option value="">Cualquier mención/vínculo</option><option value="vinculo_documentado"${ATLAS_ST.discRel === 'vinculo_documentado' ? ' selected' : ''}>Solo con vínculo documentado (contratación/proyecto)</option><option value="solo_mencion"${ATLAS_ST.discRel === 'solo_mencion' ? ' selected' : ''}>Solo mención documental</option></select>
          </div>
          ${cands.slice(0, 35).map(c => {
            const stRev = revMap[c.id] || c.estado_revision;
            return `<div class="row2">
              <div>
                <span class="tag ind">${hEsc(c.tipo_candidato)}</span>
                <span class="tag ${c.relacion_observada === 'vinculo_documentado' ? 'vigente' : ''}">${hEsc(c.relacion_observada.replace(/_/g, ' '))}</span>
                <span class="tag warnc">${hEsc(String(stRev).replace(/_/g, ' '))}</span>
                ${c.posible_homonimo_o_variante ? `<span class="tag negativo">Posible variante de: ${hEsc(c.posible_homonimo_o_variante)}</span>` : ''}
                <div style="margin:.2rem 0"><b>${hEsc(c.nombre_detectado)}</b> · <span class="meta">${hEsc(c.sector_estimado)} · ${c.apariciones.length} aparición(es)</span></div>
                ${(c.apariciones || []).slice(0, 2).map(ap => `<div class="meta">Doc: ${hEsc(ap.titulo)} (${hEsc(ap.fuente)})${ap.url ? ` · <a href="${hUrl(ap.url)}" target="_blank" rel="noopener noreferrer">ver ↗</a>` : ''}</div>`).join('')}
              </div>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn${stRev === 'validado_para_incorporar' ? ' on' : ''}" data-at-rev="${hEsc(c.id)}:validado_para_incorporar">✓ Validar para ficha</button>
                <button type="button" class="e10-btn" data-at-rev="${hEsc(c.id)}:descartado">✕ Descartar</button>
              </div>
            </div>`;
          }).join('') || '<div class="traz-empty">No hay candidatos con ese filtro.</div>'}
        </section>`;
    } else if (ATLAS_ST.tab === 'financiamiento') {
      const res = financingAtlas.resumen;
      const finList = Object.keys(res.por_financiador || {});
      const flt = financingAtlas.items.filter(f => {
        if (ATLAS_ST.finEstado && f.estado_fondo !== ATLAS_ST.finEstado) return false;
        if (ATLAS_ST.finFinanciador && f.financiador !== ATLAS_ST.finFinanciador) return false;
        if (ATLAS_ST.finSoloSalta && !/salta/i.test(f.territorio)) return false;
        if (ATLAS_ST.finQ) {
          if (!CORE.matchTextScore(ATLAS_ST.finQ, f.programa + ' ' + f.financiador + ' ' + f.receptor + ' ' + f.territorio + ' ' + f.sector).matched) return false;
        }
        return true;
      });
      bodyHtml = `<p class="warn" role="note"><b>Regla financiera estricta:</b> ${hEsc(financingAtlas.regla_financiera)}</p>
        <div class="boxes">
          <div class="box"><b>${res.total_registros}</b><span>Instrumentos registrados (${res.proyectos_salta} en Salta)</span></div>
          <div class="box"><b>USD ${(res.total_aprobado_bid_usd || 0).toLocaleString('es-AR')}</b><span>BID monto aprobado (no desembolsado)</span></div>
          <div class="box"><b>USD ${(res.total_comprometido_bm_musd || 0).toLocaleString('es-AR')} M</b><span>Banco Mundial comprometido</span></div>
          <div class="box"><b>USD ${(res.total_ejecutado_iati_usd || 0).toLocaleString('es-AR')}</b><span>IATI ejecutado (spend verificado)</span></div>
          <div class="box"><b>ARS ${(res.total_presupuestado_obras_salta_ars || 0).toLocaleString('es-AR')}</b><span>Obras Salta presupuestado CKAN</span></div>
        </div>
        ${finAudit ? `<section class="e10-card" id="e10-at-finaudit" style="margin-bottom:.75rem" aria-label="Auditoría financiera en 7 etapas sin mezcla de monedas">
          <div class="traz-ficha-head">
            <h4 style="margin:0">Auditoría Financiera de 7 Etapas (sin mezcla de monedas)</h4>
            <span class="meta">${finAudit.subtotales_aislados.length} subtotales aislados · ${finAudit.alertas_trazabilidad.length} alertas</span>
          </div>
          <div class="e10-chip-row" style="margin:.4rem 0">
            <span class="tag">Anuncio: ${Number(finAudit.cobertura_etapas.anuncio || 0)}</span>
            <span class="tag">Presupuesto: ${Number(finAudit.cobertura_etapas.presupuesto || 0)}</span>
            <span class="tag ind">Aprobación: ${Number(finAudit.cobertura_etapas.aprobacion || 0)}</span>
            <span class="tag ind">Compromiso: ${Number(finAudit.cobertura_etapas.compromiso || 0)}</span>
            <span class="tag">Desembolso: ${Number(finAudit.cobertura_etapas.desembolso || 0)}</span>
            <span class="tag vigente">Ejecución: ${Number(finAudit.cobertura_etapas.ejecucion || 0)}</span>
            <span class="tag">Resultado reportado: ${Number(finAudit.cobertura_etapas.resultado_reportado || 0)}</span>
          </div>
          <div class="e10-dos-grid">
            <div>
              ${finAudit.subtotales_aislados.map(st => `<div class="row2"><span><b>${hEsc(st.moneda)} · ${hEsc(st.etapa)}</b></span><span class="meta">${Number(st.total).toLocaleString('es-AR')} (${Number(st.registros)} reg.)</span></div>`).join('')}
            </div>
            <div>
              ${finAudit.alertas_trazabilidad.map(al => `<div class="row2"><span><span class="tag ${al.gravedad === 'alta' ? 'negativo' : 'warnc'}">${hEsc(al.tipo)}</span> ${hEsc(al.detalle)}</span></div>`).join('')}
              <p class="note" style="margin:.35rem 0 0">${hEsc(finAudit.reglas_estrictas)}</p>
            </div>
          </div>
        </section>` : ''}
        <div class="ctl">
          <input type="search" id="at-fin-q" value="${hEsc(ATLAS_ST.finQ)}" placeholder="Programa, código, receptor, financiador, territorio…" aria-label="Buscar financiamiento" style="flex:1;min-width:14rem">
          <select id="at-fin-est" aria-label="Estado financiero"><option value="">Todos los estados financieros</option>${Object.keys(res.por_estado_fondo || {}).map(e => `<option value="${hEsc(e)}"${ATLAS_ST.finEstado === e ? ' selected' : ''}>${hEsc(e)} (${res.por_estado_fondo[e]})</option>`).join('')}</select>
          <select id="at-fin-org" aria-label="Financiador"><option value="">Todos los financiadores</option>${finList.map(fn => `<option value="${hEsc(fn)}"${ATLAS_ST.finFinanciador === fn ? ' selected' : ''}>${hEsc(fn.slice(0, 48))}</option>`).join('')}</select>
          <label class="chk"><input type="checkbox" id="at-fin-sal"${ATLAS_ST.finSoloSalta ? ' checked' : ''}> Solo con foco territorial Salta</label>
        </div>
        <p class="note">${flt.length} instrumento(s) mostrados.</p>
        ${flt.slice(0, 60).map(f => `<article class="e10-card" style="margin-bottom:.6rem">
          <div class="traz-ficha-head">
            <div>
              <div class="meta"><span class="tag ind">${hEsc(f.estado_fondo)}</span> <span class="tag">${hEsc(f.sector)}</span> ${usoTag(f.uso_comercial)}</div>
              <h4 style="margin:.25rem 0">${hEsc(f.programa)}</h4>
            </div>
            <div class="e10-chip-row">
              ${addDosBtn('entidad', { id: f.id, tipo: 'financiamiento', label: f.programa, href: '#/atlas/financiamiento', nota: f.financiador + ' · ' + f.estado_fondo }, '📁 A dossier')}
              ${CORE.safeUrl(f.fuente_url) ? `<a class="e10-btn" href="${hUrl(f.fuente_url)}" target="_blank" rel="noopener noreferrer">Fuente ↗</a>` : ''}
            </div>
          </div>
          <div class="meta"><b>Cadena financiera:</b> ${(f.cadena_financiera || []).map(c => `${hEsc(c.etapa)}: <b>${hEsc(c.valor)}</b>`).join(' → ')}</div>
          <div class="meta" style="margin-top:.25rem">
            Aprobado: <b>${typeof f.monto_aprobado === 'number' ? hEsc(f.moneda + ' ' + f.monto_aprobado.toLocaleString('es-AR')) : hEsc(String(f.monto_aprobado || 'No aplica / s/d'))}</b> ·
            Comprometido: <b>${typeof f.monto_comprometido === 'number' ? hEsc(f.moneda + ' ' + f.monto_comprometido.toLocaleString('es-AR')) : hEsc(String(f.monto_comprometido || 'No aplica / s/d'))}</b> ·
            Ejecutado: <b>${typeof f.monto_ejecutado === 'number' ? hEsc(f.moneda + ' ' + f.monto_ejecutado.toLocaleString('es-AR')) : hEsc(String(f.monto_ejecutado || 'No disponible'))}</b>
          </div>
        </article>`).join('') || '<div class="traz-empty">No hay financiamientos que coincidan con esos filtros.</div>'}`;
    } else if (ATLAS_ST.tab === 'convocatorias') {
      const sectors = Array.from(new Set(oppRadar.items.map(c => c.sector).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'es'));
      const matchOpp = c => {
        if (ATLAS_ST.oppSector && c.sector !== ATLAS_ST.oppSector) return false;
        if (ATLAS_ST.oppQ && !CORE.matchTextScore(ATLAS_ST.oppQ, c.titulo + ' ' + c.organismo_convocante + ' ' + c.sector + ' ' + c.pais).matched) return false;
        return true;
      };
      const openList = oppRadar.abiertas.filter(matchOpp);
      const closedList = oppRadar.cerradas_o_vencidas.filter(matchOpp);

      bodyHtml = `<p class="warn" role="note"><b>Regla estricta de vigencia (fecha de corte ${hEsc(oppRadar.fecha_corte_radar)}):</b> ${hEsc(oppRadar.regla_vigencia)}</p>
        <div class="boxes">
          <div class="box"><b>${oppRadar.stats.abiertas}</b><span>Abiertas verificadas (${hEsc(oppRadar.fecha_corte_radar)})</span></div>
          <div class="box"><b>${oppRadar.stats.cerradas_o_vencidas}</b><span>Cerradas / vencidas (separadas)</span></div>
          <div class="box"><b>${oppRadar.stats.total}</b><span>Total indexadas en radar</span></div>
        </div>
        <div class="ctl">
          <input type="search" id="at-opp-q" value="${hEsc(ATLAS_ST.oppQ)}" placeholder="Título, organismo convocante, tema, país…" aria-label="Buscar convocatorias" style="flex:1;min-width:14rem">
          <select id="at-opp-sec" aria-label="Sector"><option value="">Todos los sectores</option>${sectors.map(sc => `<option value="${hEsc(sc)}"${ATLAS_ST.oppSector === sc ? ' selected' : ''}>${hEsc(sc)}</option>`).join('')}</select>
          <label class="chk"><input type="checkbox" id="at-opp-cls"${ATLAS_ST.oppMostrarCerradas ? ' checked' : ''}> Mostrar historial de cerradas / vencidas</label>
        </div>
        <h3 class="sh">Convocatorias abiertas verificadas (${openList.length})</h3>
        ${openList.map(c => `<article class="e10-card" style="margin-bottom:.55rem;border-left:3px solid var(--pos)">
          <div class="traz-ficha-head">
            <div>
              <div class="meta"><span class="tag vigente">abierta</span> <span class="tag">${hEsc(c.sector)}</span> <span class="tag ind">${hEsc(c.jurisdiccion || c.pais)}</span> ${usoTag(c.uso_comercial)}</div>
              <h4 style="margin:.25rem 0">${hEsc(c.titulo)}</h4>
            </div>
            <div class="e10-chip-row">
              ${addDosBtn('entidad', { id: c.id, tipo: 'convocatoria', label: c.titulo, href: '#/atlas/convocatorias', nota: c.organismo_convocante + ' · cierre: ' + (c.fecha_cierre || 's/d') }, '📁 A dossier')}
              ${CORE.safeUrl(c.fuente_url) ? `<a class="e10-btn on" href="${hUrl(c.fuente_url)}" target="_blank" rel="noopener noreferrer">Bases oficiales ↗</a>` : ''}
            </div>
          </div>
          <div class="meta"><b>Convoca:</b> ${hEsc(c.organismo_convocante)} · <b>Cierre verificado:</b> ${hEsc(c.fecha_cierre || 'Ventana continua / sin fecha fija')} · <b>Elegibilidad declarada:</b> ${hEsc(c.elegibilidad || 'Verificar bases oficiales (no se presupone elegibilidad automática para Argentina/Salta)')}</div>
        </article>`).join('') || '<div class="traz-empty">No hay convocatorias abiertas para ese filtro.</div>'}
        ${ATLAS_ST.oppMostrarCerradas ? `<details style="margin-top:.8rem"><summary><b>Convocatorias cerradas o vencidas (${closedList.length} — nunca se muestran como abiertas)</b></summary>
          <div style="margin-top:.5rem">
            ${closedList.slice(0, 50).map(c => `<div class="row2"><span><span class="tag negativo">cerrada / vencida</span> <b>${hEsc(c.titulo)}</b><br><small class="meta">${hEsc(c.organismo_convocante)} · ${hEsc(c.sector)} · cierre: ${hEsc(c.fecha_cierre || 'sin dato')}</small></span>${CORE.safeUrl(c.fuente_url) ? `<a href="${hUrl(c.fuente_url)}" target="_blank" rel="noopener noreferrer">archivo ↗</a>` : ''}</div>`).join('')}
          </div>
        </details>` : ''}`;
    } else if (ATLAS_ST.tab === 'sectores') {
      const selSec = sectoralIntel.sectores.find(s => s.sector === ATLAS_ST.secName) || sectoralIntel.sectores[0];
      bodyHtml = `<div class="ctl">
          <select id="at-sec-sel" aria-label="Sector estratégico">${sectoralIntel.sectores.map(s => `<option value="${hEsc(s.sector)}"${selSec && selSec.sector === s.sector ? ' selected' : ''}>${hEsc(s.sector)} (${s.actores_count} act. · ${s.financiamientos_count} fin.)</option>`).join('')}</select>
        </div>
        ${selSec ? `<div class="traz-ficha">
          <h3 style="margin:0 0 .4rem">${hEsc(selSec.sector)}</h3>
          <div class="boxes">
            <div class="box"><b>${selSec.actores_count}</b><span>Actores totales</span></div>
            <div class="box"><b>${selSec.cobertura_territorial.salta} / ${selSec.cobertura_territorial.argentina} / ${selSec.cobertura_territorial.internacional}</b><span>Salta / Argentina / Intl.</span></div>
            <div class="box"><b>${selSec.financiamientos_count}</b><span>Instrumentos financieros</span></div>
            <div class="box"><b>${selSec.convocatorias_abiertas} / ${selSec.convocatorias_count}</b><span>Conv. abiertas / total</span></div>
            <div class="box"><b>${selSec.estadisticas_count}</b><span>Series estadísticas</span></div>
          </div>
          ${(selSec.metricas_territoriales_extra || []).length ? `<p class="note"><b>Datos territoriales de Salta integrados:</b> ${hEsc(selSec.metricas_territoriales_extra.join(' · '))}</p>` : ''}
          ${(selSec.brechas_datos || []).length ? `<p class="warn"><b>Brechas informadas honestamente:</b> ${hEsc(selSec.brechas_datos.join(' · '))}</p>` : ''}
          <div class="e10-dos-grid">
            <div class="e10-dos-card">
              <h4>Actores clave (${selSec.actores_count})</h4>
              ${selSec.actores_destacados.map(a => `<div class="row2"><span><b>${hEsc(a.nombre)}</b><br><small class="meta">${hEsc(a.tipo_actor)} · ${hEsc(a.provincia_region || a.pais)}</small></span><span class="tag">${hEsc(a.alcance)}</span></div>`).join('') || '<p class="note">Sin actores destacados.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>Financiamiento y estadísticas (${selSec.financiamientos_count} + ${selSec.estadisticas_count})</h4>
              ${selSec.financiamientos_destacados.slice(0, 6).map(f => `<div class="row2"><span><b>${hEsc(f.programa)}</b><br><small class="meta">${hEsc(f.financiador)}</small></span><span class="tag ind">${hEsc(f.estado_fondo)}</span></div>`).join('')}
              ${selSec.estadisticas_destacadas.slice(0, 5).map(st => `<div class="row2"><span>${hEsc(st.nombre)}</span><span class="meta">${hEsc(st.fuente)}</span></div>`).join('')}
            </div>
          </div>
        </div>` : ''}`;
    } else if (ATLAS_ST.tab === 'estadisticas') {
      const flt = statsAtlas.indicadores.filter(st => {
        if (ATLAS_ST.statNivel && st.nivel !== ATLAS_ST.statNivel) return false;
        if (ATLAS_ST.statQ && !CORE.matchTextScore(ATLAS_ST.statQ, st.nombre + ' ' + st.tema + ' ' + st.fuente + ' ' + st.codigo).matched) return false;
        return true;
      });
      const fmtValP = (pMap, key) => {
        const entry = pMap && pMap[key];
        if (!entry || entry.ultimo_valor == null) return '<span class="meta">—</span>';
        const v = typeof entry.ultimo_valor === 'number' ? Number(entry.ultimo_valor).toLocaleString('es-AR', { maximumFractionDigits: 2 }) : hEsc(String(entry.ultimo_valor));
        return `<b>${v}</b> <small class="meta">(${hEsc(entry.ultimo_anio || '')})</small>`;
      };
      bodyHtml = `<div class="e10-card" style="margin-bottom:.65rem;border-color:var(--indigo)">
          <div class="traz-ficha-head">
            <div><b>Motor Integrado de Consulta Estadística Rápida (&lt; 20 ms)</b><div class="meta">102 series verificadas, comparador 24 provincias / 23 departamentos / países, mapa por capas e informes estadísticos A–J.</div></div>
            <a class="e10-btn on" href="#/estadisticas">Abrir #/estadisticas →</a>
          </div>
        </div>
        <p class="note">${hEsc(statsAtlas.regla_estadistica)}</p>
        <div class="ctl">
          <input type="search" id="at-st-q" value="${hEsc(ATLAS_ST.statQ)}" placeholder="PBI, minería, I+D, energía, pobreza, soja…" aria-label="Buscar indicador estadístico" style="flex:1;min-width:14rem">
          <select id="at-st-niv" aria-label="Nivel territorial"><option value="">Global + Nacional + Salta</option><option value="global_y_pais"${ATLAS_ST.statNivel === 'global_y_pais' ? ' selected' : ''}>Comparado Internacional (ARG / LatAm / Mundo)</option><option value="nacional_y_noa"${ATLAS_ST.statNivel === 'nacional_y_noa' ? ' selected' : ''}>Nacional / NOA</option><option value="provincial_salta"${ATLAS_ST.statNivel === 'provincial_salta' ? ' selected' : ''}>Provincial Salta</option></select>
        </div>
        <div class="e10-cmp-wrap">
          <table class="e10-cmp">
            <thead><tr><th>Indicador</th><th>Naturaleza / Unidad</th><th>ARG / Salta</th><th>Chile / Brasil</th><th>Mundo (WLD)</th><th>Fuente y uso comercial</th></tr></thead>
            <tbody>
              ${flt.slice(0, 60).map(st => `<tr>
                <td><b>${hEsc(st.nombre)}</b><br><small class="meta">${hEsc(st.tema || '')}</small></td>
                <td><span class="tag">${hEsc(String(st.naturaleza || 'observado').replace(/_/g, ' '))}</span><br><small class="meta">${hEsc(st.unidad || 's/u')}</small></td>
                <td>${st.paises && st.paises.SALTA ? fmtValP(st.paises, 'SALTA') : fmtValP(st.paises, 'ARG')}</td>
                <td>${fmtValP(st.paises, 'CHL')} · ${fmtValP(st.paises, 'BRA')}</td>
                <td>${fmtValP(st.paises, 'WLD')}</td>
                <td>${hEsc(st.fuente)}<br>${usoTag(st.uso_comercial)}${CORE.safeUrl(st.fuente_url) ? ` <a href="${hUrl(st.fuente_url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}</td>
              </tr>`).join('') || '<tr><td colspan="6">Sin series estadísticas para ese filtro.</td></tr>'}
            </tbody>
          </table>
        </div>`;
    } else if (ATLAS_ST.tab === 'fuentes') {
      const fList = (ab.datasets.fuentesEstadoCiclo && Array.isArray(ab.datasets.fuentesEstadoCiclo.fuentes)) ? ab.datasets.fuentesEstadoCiclo.fuentes : [];
      const flt = fList.filter(f => !ATLAS_ST.fntEstado || f.estado_ciclo === ATLAS_ST.fntEstado);
      const bloqueadas = fList.filter(f => f.estado_ciclo !== 'actualizacion_verificada');
      const estados = Array.from(new Set(fList.map(f => f.estado_ciclo).filter(Boolean)));
      bodyHtml = `<p class="warn"><b>Separación estricta gratuidad vs permiso comercial:</b> que un portal o API sea público y gratuito no autoriza automáticamente uso comercial ni redistribución. Cada fuente declara su licencia y estado verificado en el ciclo de 8 etapas.</p>
        <div class="ctl">
          <select id="at-fnt-est" aria-label="Estado del ciclo"><option value="">Todos los estados (${fList.length})</option>${estados.map(e => `<option value="${hEsc(e)}"${ATLAS_ST.fntEstado === e ? ' selected' : ''}>${hEsc(e)} (${fList.filter(x => x.estado_ciclo === e).length})</option>`).join('')}</select>
        </div>
        <div class="e10-cmp-wrap">
          <table class="e10-cmp">
            <thead><tr><th>Fuente</th><th>Estado ciclo</th><th>Tipo</th><th>Licencia</th><th>Uso comercial</th><th>Observación / error técnico</th></tr></thead>
            <tbody>
              ${flt.map(f => `<tr>
                <td><b>${hEsc(f.fuente_id)}</b>${CORE.safeUrl(f.url) ? ` <a href="${hUrl(f.url)}" target="_blank" rel="noopener noreferrer">↗</a>` : ''}<br><small class="meta">${hEsc(f.nombre || '')}</small></td>
                <td><span class="tag ${f.estado_ciclo === 'actualizacion_verificada' ? 'vigente' : 'negativo'}">${hEsc(f.estado_ciclo)}</span></td>
                <td>${hEsc(f.tipo || 'No disponible')}</td>
                <td><code>${hEsc(f.licencia || 'No determinada')}</code></td>
                <td>${usoTag(f.uso_comercial)}</td>
                <td class="meta">${hEsc(f.error || f.nota || 'Verificada en disco')}</td>
              </tr>`).join('')}
            </tbody>
          </table>
        </div>
        <div class="e10-dos-card" style="margin-top:.75rem">
          <h4>Resumen honesto de fuentes bloqueadas o limitadas (${bloqueadas.length})</h4>
          ${bloqueadas.map(b => `<div class="row2"><span><span class="tag negativo">${hEsc(b.estado_ciclo)}</span> <b>${hEsc(b.fuente_id)}</b></span><span class="meta">${hEsc(b.error || b.nota || 'Acceso restringido / HTML sin API')}</span></div>`).join('') || '<p class="note">Sin bloqueos declarados.</p>'}
        </div>
        ${(() => {
          const osCic = ab.datasets && ab.datasets.osintCiclo;
          const pendBacklog = (ab.datasets && ab.datasets.atlasOsint && ab.datasets.atlasOsint.fuentes_pendientes_investigacion) || [];
          return `<div class="e10-dos-grid" style="margin-top:.75rem">
            <div class="e10-dos-card">
              <h4>Ciclo Continuo OSINT y Cadencia Automatizada ($0)</h4>
              ${osCic ? `<p class="note">${hEsc(osCic.cadencia_automatizada || '')} · Última corrida: <b>${hEsc(String(osCic.ejecutado_at || '').slice(0, 19).replace('T', ' '))}</b> (${Number((osCic.resumen || {}).fuentes_con_cambio_contenido || 0)} diffs SHA-256 · ${Number((osCic.resumen || {}).fuentes_sin_cambio_recaptura || 0)} recapturas sin cambio).</p>` : '<p class="note">Sin corrida OSINT registrada.</p>'}
            </div>
            <div class="e10-dos-card">
              <h4>Backlog de Fuentes Identificadas Pendientes (${pendBacklog.length})</h4>
              ${pendBacklog.map(p => `<div class="row2"><span><b>${hEsc(p.nombre)}</b> <span class="tag warnc">${hEsc(p.tipo || 'fuente')}</span></span><span class="meta">${hEsc(p.motivo || p.proximo_paso || '')}</span></div>`).join('') || '<p class="note">Sin backlog pendiente.</p>'}
            </div>
          </div>`;
        })()}`;
    }

    setTimeout(() => {
      QA('[data-at-tab]').forEach(btn => btn.addEventListener('click', () => {
        ATLAS_ST.tab = btn.dataset.atTab;
        if (location.hash !== '#/atlas/' + ATLAS_ST.tab) location.hash = '#/atlas/' + ATLAS_ST.tab;
        else if (typeof route === 'function') route();
      }));
      const bindVal = (sel, key, evt) => {
        const el = Q(sel);
        if (!el) return;
        el.addEventListener(evt || 'change', () => {
          ATLAS_ST[key] = el.type === 'checkbox' ? el.checked : el.value;
          if (typeof route === 'function') route();
        });
      };
      bindVal('#at-act-q', 'actQ', 'change');
      bindVal('#at-act-mac', 'actMacro', 'change');
      bindVal('#at-act-alc', 'actAlcance', 'change');
      bindVal('#at-act-sec', 'actSector', 'change');
      bindVal('#at-act-ori', 'actOrigen', 'change');
      bindVal('#at-act-uso', 'actUso', 'change');
      QA('[data-at-act-sel]').forEach(btn => btn.addEventListener('click', () => {
        ATLAS_ST.selectedActorId = btn.dataset.atActSel;
        if (typeof route === 'function') route();
      }));
      bindVal('#at-rev-q', 'revQ', 'change');
      QA('[data-at-rev-pre]').forEach(btn => btn.addEventListener('click', () => {
        ATLAS_ST.revQ = btn.dataset.atRevPre;
        if (typeof route === 'function') route();
      }));
      bindVal('#at-disc-nuevos', 'discSoloNuevos', 'change');
      bindVal('#at-disc-rel', 'discRel', 'change');
      QA('[data-at-rev]').forEach(btn => btn.addEventListener('click', () => {
        const [cid, st] = btn.dataset.atRev.split(':');
        const m = loadAtlasDiscRev();
        m[cid] = st;
        saveAtlasDiscRev(m);
        if (typeof route === 'function') route();
      }));
      bindVal('#at-fin-q', 'finQ', 'change');
      bindVal('#at-fin-est', 'finEstado', 'change');
      bindVal('#at-fin-org', 'finFinanciador', 'change');
      bindVal('#at-fin-sal', 'finSoloSalta', 'change');
      bindVal('#at-opp-q', 'oppQ', 'change');
      bindVal('#at-opp-sec', 'oppSector', 'change');
      bindVal('#at-opp-cls', 'oppMostrarCerradas', 'change');
      bindVal('#at-sec-sel', 'secName', 'change');
      bindVal('#at-st-q', 'statQ', 'change');
      bindVal('#at-st-niv', 'statNivel', 'change');
      bindVal('#at-fnt-est', 'fntEstado', 'change');
    }, 0);

    return `<h2 class="sec">Atlas Global de Inteligencia OSINT: Actores, Financiamiento, Sectores y Estadísticas</h2>
      <p class="lede">Ecosistema integrado sobre fuentes abiertas reales (ROR, GLEIF, IATI, BID, Banco Mundial, GlobalGiving, FMI WEO, Datos Argentina y Salta CKAN) conectado con la ontología y los dossiers de NEWAR.</p>
      <div class="e10-subnav" role="tablist" aria-label="Secciones del Atlas OSINT">
        ${ATLAS_TABS.map(([id, label]) => `<button type="button" class="e10-btn${ATLAS_ST.tab === id ? ' on' : ''}" data-at-tab="${hEsc(id)}" role="tab" aria-selected="${ATLAS_ST.tab === id}">${hEsc(label)}</button>`).join('')}
      </div>
      <div id="e10-atlas-body">${bodyHtml}</div>`;
  };
  V.atlas = renderAtlasView;

  /* ---------- 15) CENTRO DE INTELIGENCIA ESTADÍSTICA, ECONÓMICA Y TERRITORIAL (#/estadisticas) ---------- */
  const EST_ST = {
    tab: 'catalogo',
    dim: '',
    nat: '',
    query: '¿Cómo está la economía de Salta?',
    selectedId: '',
    cmpModo: 'provincias',
    cmpA: 'salta',
    cmpB: 'tucuman',
    cmpInd: 'dge:expo-totales-salta',
    cmpPaisInd: 'wb_id_pib',
    mapLayer: 'poblacion',
    repModel: 'A',
    repQuery: ''
  };

  const renderSparkSvg = serie => {
    const pts = (Array.isArray(serie) ? serie : []).filter(p => p && typeof p.valor === 'number' && isFinite(p.valor)).slice(-24);
    if (pts.length < 2) return '';
    const w = 280, h = 64, pad = 6;
    const vals = pts.map(p => p.valor);
    const minV = Math.min.apply(null, vals);
    const maxV = Math.max.apply(null, vals);
    const span = (maxV - minV) || 1;
    const coords = pts.map((p, i) => {
      const x = pad + (i / (pts.length - 1)) * (w - pad * 2);
      const y = h - pad - ((p.valor - minV) / span) * (h - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(' ');
    return `<svg viewBox="0 0 ${w} ${h}" style="width:100%;max-width:300px;height:64px;display:block;background:var(--raised);border:1px solid var(--line)" role="img" aria-label="Evolución histórica de la serie">
      <polyline fill="none" stroke="var(--indigo)" stroke-width="2" points="${coords}" />
    </svg>`;
  };

  const renderCard24Html = (card, sMod, idx, ds) => {
    if (!card || !sMod) return '';
    const onto = getOntology();
    const ecoLinks = sMod.linkStatisticsToEcosystem(card, ds, onto);
    const revs = Array.isArray(card.historial_revisiones) ? card.historial_revisiones : [];
    const fields24 = [
      ['1. ID', card.id],
      ['2. Nombre', card.nombre],
      ['3. Código', card.codigo],
      ['4. Dimensión', card.dimension],
      ['5. Categoría', card.categoria],
      ['6. Subcategoría', card.subcategoria],
      ['7. Definición', card.definicion],
      ['8. Metodología', card.metodologia],
      ['9. Fórmula', card.formula],
      ['10. Unidad', card.unidad],
      ['11. Período referencia', card.periodo_referencia],
      ['12. Frecuencia', card.frecuencia],
      ['13. Cobertura geográfica', card.cobertura_geografica],
      ['14. Nivel agregación', card.nivel_agregacion],
      ['15. Naturaleza valor', card.naturaleza_valor],
      ['16. Fuente oficial', card.fuente_oficial],
      ['17. Organismo productor', card.organismo_productor],
      ['18. URL oficial', card.fuente_url || 'Sin URL directa'],
      ['19. Licencia', card.licencia],
      ['20. Uso comercial', card.uso_comercial],
      ['21. Actualización fuente', card.fecha_actualizacion_fuente || 'No declarada'],
      ['22. Extracción NEWAR', card.fecha_extraccion_newar || 'Corte actual'],
      ['23. Confiabilidad', card.nivel_confianza_confiabilidad],
      ['24. Hist. valores', (card.historial_valores || []).length + ' observación(es)']
    ];

    return `<article class="e10-est-card24" id="e10-est-card24" aria-label="Ficha universal de 24 campos">
      <div class="traz-ficha-head">
        <div>
          <div class="e10-est-meta">Ficha Universal (24 campos) · Dimensión ${hEsc(card.dimension)} · <code>${hEsc(card.naturaleza_valor)}</code> · Confiabilidad ${hEsc(card.nivel_confianza_confiabilidad)}</div>
          <h4 style="margin:.2rem 0">${hEsc(card.nombre)}</h4>
        </div>
        <div class="e10-chip-row">
          ${addDosBtn('entidad', { id: card.id, tipo: 'estadistica', label: card.nombre, href: '#/estadisticas', nota: `${sMod.fmtNum(card.ultimo_valor)} ${card.unidad} (${card.ultimo_periodo}) · ${card.fuente_oficial}` }, '📁 A dossier')}
          ${followBtn('estadistica', card.id, card.nombre, '#/estadisticas')}
          ${card.fuente_url ? `<a class="e10-btn" href="${hUrl(card.fuente_url)}" target="_blank" rel="noopener noreferrer">Fuente ↗</a>` : ''}
          <button type="button" class="e10-btn" id="est-close-card24">Cerrar</button>
        </div>
      </div>
      <div class="e10-est-meta">
        Último valor: <span class="e10-est-num">${hEsc(sMod.fmtNum(card.ultimo_valor))} ${hEsc(card.unidad)}</span> (${hEsc(card.ultimo_periodo || 'N/D')})
        ${card.variacion_relativa_pct != null ? ` · Variación previa: <span class="e10-est-num">${card.variacion_relativa_pct > 0 ? '+' : ''}${hEsc(String(card.variacion_relativa_pct))}%</span>` : ''}
        · Licencia: <code>${hEsc(card.licencia)}</code> · Uso comercial: <code>${hEsc(card.uso_comercial)}</code>
      </div>
      ${card.advertencias_y_limitaciones ? `<p class="warn">${hEsc(card.advertencias_y_limitaciones)}</p>` : ''}
      ${renderSparkSvg(card.historial_valores)}
      <div class="e10-est-grid24">
        ${fields24.map(([lbl, val]) => `<div><b>${hEsc(lbl)}:</b> <span class="meta">${hEsc(String(val))}</span></div>`).join('')}
      </div>
      ${(card.historial_valores || []).length ? `<details style="margin-top:.45rem"><summary class="meta"><b>Serie histórica completa (${card.historial_valores.length} períodos) y trazabilidad append-only (${revs.length} snapshots)</b></summary>
        <div class="e10-cmp-wrap"><table class="e10-cmp">
          <thead><tr><th>Período</th><th>Valor</th><th>Unidad</th><th>Nota</th></tr></thead>
          <tbody>${card.historial_valores.slice().reverse().slice(0, 24).map(h => `<tr><td>${hEsc(h.periodo)}</td><td class="e10-est-num">${hEsc(sMod.fmtNum(h.valor))}</td><td>${hEsc(card.unidad)}</td><td class="meta">${hEsc(h.nota || '')}</td></tr>`).join('')}</tbody>
        </table></div>
        ${revs.length ? `<div class="e10-est-meta">${revs.slice(-8).map(rv => `<code>${hEsc(rv.capturado_at || '')}</code>: ${hEsc(sMod.fmtNum(rv.valor))} (${hEsc(rv.periodo || '')}) [${hEsc(rv.cambio || 'inicial')}]`).join(' · ')}</div>` : ''}
      </details>` : ''}
      ${ecoLinks.enlaces.length ? `<div style="margin-top:.55rem;border-top:1px solid var(--line);padding-top:.45rem">
        <div class="e10-est-meta"><b>Cruce OSINT, Empresas e Infraestructura (${ecoLinks.total})</b> — ${hEsc(ecoLinks.regla)}</div>
        ${ecoLinks.enlaces.slice(0, 6).map(lk => `<div class="row2"><span><code>${hEsc(lk.nivel_relacion)}</code> <b>${hEsc(lk.nombre)}</b></span><span class="meta">${hEsc(lk.contexto)} · ${hEsc(lk.fuente)}</span></div>`).join('')}
      </div>` : ''}
    </article>`;
  };

  const origEst10 = V.estadisticas;
  V.estadisticas = function () {
    const legacyHtml = origEst10 ? origEst10.apply(this, arguments) : '';

    const paintEstHub = () => {
      const mount = Q('#e10-est-hub');
      if (!mount) return;
      const sMod = ESTAT();
      if (!sMod) {
        mount.innerHTML = '<p class="warn">Motor estadístico (`estadisticas_core.js`) no disponible en esta carga.</p>';
        return;
      }
      const ds = buildCoreDatasets();
      const idx = getStatIndex();
      const qa = sMod.auditStatisticalQuality(idx);
      const alerts = sMod.buildStatisticalAlerts(idx);
      const qr = sMod.queryStatisticsNL(EST_ST.query, idx, { limit: 10 });
      const selCard = EST_ST.selectedId ? idx.byId[EST_ST.selectedId] : null;
      const verifFuentes = (idx.fuentes_consultadas || []).filter(f => f.estado_ciclo === 'actualizacion_verificada').length;

      let subHtml = '';
      if (EST_ST.tab === 'catalogo') {
        const list = (EST_ST.dim && idx.byDimension[EST_ST.dim]) ? idx.byDimension[EST_ST.dim] : (idx.indicadores || []);
        const flt = list.filter(c => !EST_ST.nat || c.naturaleza_valor === EST_ST.nat);
        subHtml = `<div class="e10-chip-row" role="group" aria-label="8 Dimensiones estadísticas">
            <button type="button" class="e10-btn${!EST_ST.dim ? ' on' : ''}" data-est-dim="">Todas (A–H · ${(idx.indicadores || []).length})</button>
            ${sMod.DIMENSIONES_8.map(dm => `<button type="button" class="e10-btn${EST_ST.dim === dm.codigo ? ' on' : ''}" data-est-dim="${hEsc(dm.codigo)}">${hEsc(dm.codigo)}. ${hEsc(dm.nombre)} (${(idx.byDimension[dm.codigo] || []).length})</button>`).join('')}
          </div>
          <div class="ctl">
            <select id="est-nat-sel" aria-label="Filtrar por naturaleza del valor">
              <option value="">Todas las naturalezas (9 categorías)</option>
              ${sMod.NATURALEZA_9.map(nt => `<option value="${hEsc(nt)}"${EST_ST.nat === nt ? ' selected' : ''}>${hEsc(nt.replace(/_/g, ' '))}</option>`).join('')}
            </select>
            <button type="button" class="e10-btn" id="est-cat-csv">⭳ Exportar catálogo visible (.csv)</button>
          </div>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Dim.</th><th>Indicador</th><th>Valor</th><th>Var.</th><th>Período</th><th>Unidad</th><th>Cobertura / Naturaleza</th><th>Fuente</th><th>Ficha</th></tr></thead>
            <tbody>${flt.slice(0, 80).map(c => `<tr>
              <td><b>${hEsc(c.dimension)}</b></td>
              <td><b>${hEsc(c.nombre)}</b><br><small class="meta">${hEsc(c.subcategoria)}</small></td>
              <td class="e10-est-num">${hEsc(sMod.fmtNum(c.ultimo_valor))}</td>
              <td class="e10-est-num">${c.variacion_relativa_pct != null ? hEsc((c.variacion_relativa_pct > 0 ? '+' : '') + c.variacion_relativa_pct + '%') : '—'}</td>
              <td>${hEsc(c.ultimo_periodo || 'N/D')}</td>
              <td>${hEsc(c.unidad)}</td>
              <td>${hEsc(c.cobertura_geografica)}<br><code>${hEsc(c.naturaleza_valor)}</code></td>
              <td>${hEsc(c.fuente_oficial)}<br><small class="meta">${hEsc(c.uso_comercial)}</small></td>
              <td><button type="button" class="e10-btn" data-est-card="${hEsc(c.id)}">24 campos</button></td>
            </tr>`).join('') || '<tr><td colspan="9">Sin indicadores en esta selección.</td></tr>'}</tbody>
          </table></div>`;
      } else if (EST_ST.tab === 'comparador') {
        const cmpParams = {
          modo: EST_ST.cmpModo,
          entidadA: EST_ST.cmpA,
          entidadB: EST_ST.cmpB,
          indicadorId: EST_ST.cmpModo === 'paises' ? EST_ST.cmpPaisInd : EST_ST.cmpInd
        };
        const cmp = sMod.compareStatisticalEntities(cmpParams, idx);
        const maxBar = Math.max(1, ...(cmp.graficos_valores || []).map(g => Math.abs(Number(g.valor) || 0)));
        const provOpts = (idx.provincias || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        const depOpts = (idx.departamentos || []).slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        const serOpts = (idx.indicadores || []).filter(c => c.serie && c.serie.length);

        let selControls = '';
        if (EST_ST.cmpModo === 'provincias') {
          selControls = `<select id="est-cmp-a" aria-label="Provincia A">${provOpts.map(p => `<option value="${hEsc(p.key)}"${EST_ST.cmpA === p.key ? ' selected' : ''}>${hEsc(p.nombre)}${p.es_noa ? ' (NOA)' : ''}</option>`).join('')}</select>
            <select id="est-cmp-b" aria-label="Provincia B">${provOpts.map(p => `<option value="${hEsc(p.key)}"${EST_ST.cmpB === p.key ? ' selected' : ''}>${hEsc(p.nombre)}${p.es_noa ? ' (NOA)' : ''}</option>`).join('')}</select>`;
        } else if (EST_ST.cmpModo === 'departamentos') {
          selControls = `<select id="est-cmp-a" aria-label="Departamento A">${depOpts.map(d => `<option value="${hEsc(d.key)}"${EST_ST.cmpA === d.key ? ' selected' : ''}>${hEsc(d.nombre)}</option>`).join('')}</select>
            <select id="est-cmp-b" aria-label="Departamento B">${depOpts.map(d => `<option value="${hEsc(d.key)}"${EST_ST.cmpB === d.key ? ' selected' : ''}>${hEsc(d.nombre)}</option>`).join('')}</select>`;
        } else if (EST_ST.cmpModo === 'paises') {
          selControls = `<select id="est-cmp-pais-ind" aria-label="Indicador internacional">
            <option value="wb_id_pib"${EST_ST.cmpPaisInd === 'wb_id_pib' ? ' selected' : ''}>Gasto en I+D (% del PIB · Banco Mundial WDI)</option>
            <option value="ilo_unemp"${EST_ST.cmpPaisInd === 'ilo_unemp' ? ' selected' : ''}>Tasa de desocupación (% · OIT ILOSTAT)</option>
            <option value="wb_industria"${EST_ST.cmpPaisInd === 'wb_industria' ? ' selected' : ''}>Valor agregado industrial (% PIB · BM WDI)</option>
            <option value="imf_pib"${EST_ST.cmpPaisInd === 'imf_pib' ? ' selected' : ''}>Crecimiento real del PIB (% · FMI WEO)</option>
          </select>`;
        } else if (EST_ST.cmpModo === 'periodos') {
          selControls = `<select id="est-cmp-ind" aria-label="Serie temporal" style="flex:1;min-width:14rem">${serOpts.map(s => `<option value="${hEsc(s.id)}"${EST_ST.cmpInd === s.id ? ' selected' : ''}>${hEsc(s.nombre)} (${s.serie.length} pts)</option>`).join('')}</select>`;
        } else {
          selControls = `<select id="est-cmp-a" aria-label="Serie A" style="flex:1;min-width:12rem">${(idx.indicadores || []).map(s => `<option value="${hEsc(s.id)}"${EST_ST.cmpA === s.id ? ' selected' : ''}>${hEsc(s.nombre)} [${hEsc(s.unidad)}]</option>`).join('')}</select>
            <select id="est-cmp-b" aria-label="Serie B" style="flex:1;min-width:12rem">${(idx.indicadores || []).map(s => `<option value="${hEsc(s.id)}"${EST_ST.cmpB === s.id ? ' selected' : ''}>${hEsc(s.nombre)} [${hEsc(s.unidad)}]</option>`).join('')}</select>`;
        }

        subHtml = `<div class="ctl">
            <select id="est-cmp-modo" aria-label="Modo de comparación">
              <option value="provincias"${EST_ST.cmpModo === 'provincias' ? ' selected' : ''}>24 Provincias Argentinas (Censo / NOA)</option>
              <option value="departamentos"${EST_ST.cmpModo === 'departamentos' ? ' selected' : ''}>23 Departamentos de Salta</option>
              <option value="indicadores"${EST_ST.cmpModo === 'indicadores' ? ' selected' : ''}>Serie vs Serie / Auditoría de fuentes</option>
              <option value="periodos"${EST_ST.cmpModo === 'periodos' ? ' selected' : ''}>Comparación Temporal (misma serie)</option>
              <option value="paises"${EST_ST.cmpModo === 'paises' ? ' selected' : ''}>Comparador Internacional (ARG / CHL / BRA / URY / WLD)</option>
            </select>
            ${selControls}
          </div>
          ${(cmp.compatibilidad && cmp.compatibilidad.warnings && cmp.compatibilidad.warnings.length) ? `<p class="warn" role="note"><b>Control estricto de compatibilidad:</b> ${hEsc(cmp.compatibilidad.warnings.join(' · '))}</p>` : ''}
          <h4 style="margin:.4rem 0">${hEsc(cmp.titulo)}</h4>
          <p class="meta">${hEsc(cmp.resumen)}</p>
          ${(cmp.graficos_valores || []).length ? `<div style="margin:.55rem 0">${cmp.graficos_valores.map(g => {
            const pct = Math.max(2, Math.round((Math.abs(Number(g.valor) || 0) / maxBar) * 100));
            return `<div class="e10-est-bar-row"><span>${hEsc(g.label)}</span><div class="e10-est-bar-track"><span class="e10-est-bar-fill" style="width:${pct}%"></span></div><span class="e10-est-num">${hEsc(sMod.fmtNum(g.valor))}</span></div>`;
          }).join('')}</div>` : ''}
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Métrica / Período</th><th>Unidad</th><th>Entidad / Serie A</th><th>Valor A</th><th>Entidad / Serie B</th><th>Valor B</th><th>Diferencia</th></tr></thead>
            <tbody>${(cmp.filas || []).map(r => `<tr>
              <td><b>${hEsc(r.metrica)}</b></td>
              <td>${hEsc(r.unidad)}</td>
              <td>${hEsc(r.entidadA)}</td>
              <td class="e10-est-num">${hEsc(sMod.fmtNum(r.valorA))}</td>
              <td>${hEsc(r.entidadB)}</td>
              <td class="e10-est-num">${hEsc(sMod.fmtNum(r.valorB))}</td>
              <td class="e10-est-num">${r.diferencia != null ? hEsc(sMod.fmtNum(r.diferencia)) : 'Bloqueado / N/A'}</td>
            </tr>`).join('')}</tbody>
          </table></div>
          <div class="e10-chip-row">
            <button type="button" class="e10-btn on" id="est-cmp-csv">⭳ Exportar CSV (.csv)</button>
            <button type="button" class="e10-btn" id="est-cmp-md">⭳ Exportar Markdown (.md)</button>
            <button type="button" class="e10-btn" id="est-cmp-json">⭳ Exportar JSON</button>
          </div>`;
      } else if (EST_ST.tab === 'mapa') {
        const ml = sMod.buildStatisticalMapLayers(idx, EST_ST.mapLayer);
        const pts = ml.departamentos.filter(d => d.lat != null && d.lon != null);
        let svgTerr = '';
        if (pts.length) {
          const lons = pts.map(d => d.lon), lats = pts.map(d => d.lat);
          const minLo = Math.min.apply(null, lons) - 0.3, maxLo = Math.max.apply(null, lons) + 0.3;
          const minLa = Math.min.apply(null, lats) - 0.3, maxLa = Math.max.apply(null, lats) + 0.3;
          const w = 520, h = 260;
          const px = lo => ((lo - minLo) / ((maxLo - minLo) || 1)) * (w - 40) + 20;
          const py = la => h - (((la - minLa) / ((maxLa - minLa) || 1)) * (h - 40) + 20);
          const maxVal = Math.max(1, ...pts.map(d => Math.abs(d.valor_capa || 0)));
          const circles = pts.map(d => {
            const cx = px(d.lon), cy = py(d.lat);
            const r = d.valor_capa != null ? Math.min(19, Math.max(5, 5 + Math.sqrt(Math.max(0, d.valor_capa) / maxVal) * 14)) : 4.5;
            const fill = d.valor_capa != null ? 'var(--indigo)' : 'var(--soft)';
            return `<g><circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="var(--ink)" stroke-width="1" opacity="0.85"><title>${hEsc(d.nombre)}: ${d.valor_capa != null ? hEsc(sMod.fmtNum(d.valor_capa) + ' ' + ml.capa.unidad) : 'Sin desglose'}</title></circle><text x="${cx.toFixed(1)}" y="${(cy - r - 3).toFixed(1)}" text-anchor="middle" font-size="9" fill="var(--ink)">${hEsc(d.nombre.slice(0, 14))}</text></g>`;
          }).join('');
          svgTerr = `<div class="e10-graph-wrap" style="margin:.55rem 0"><svg viewBox="0 0 ${w} ${h}" class="e10-graph-svg" style="max-height:270px" role="img" aria-label="Mapa estadístico de Salta por departamentos">${circles}</svg></div>`;
        }
        subHtml = `<div class="ctl">
            <select id="est-map-layer" aria-label="Capa estadística departamental">
              ${ml.catalogo_capas.map(c => `<option value="${hEsc(c.id)}"${c.id === ml.capa.id ? ' selected' : ''}>${hEsc(c.label)} (${hEsc(c.unidad)})</option>`).join('')}
            </select>
            <a class="e10-btn" href="#/mapa">Abrir vista completa #/mapa →</a>
          </div>
          <p class="note">${hEsc(ml.aviso_coordenadas)}</p>
          ${svgTerr}
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>#</th><th>Departamento</th><th>${hEsc(ml.capa.label)}</th><th>Población Censo 2022</th><th>Obras</th><th>Munis Georef</th></tr></thead>
            <tbody>${ml.departamentos.map((dp, i) => `<tr>
              <td class="e10-est-num">${i + 1}</td>
              <td><b>${hEsc(dp.nombre)}</b></td>
              <td class="e10-est-num">${dp.valor_capa != null ? hEsc(sMod.fmtNum(dp.valor_capa) + ' ' + ml.capa.unidad) : 'Sin desglose'}</td>
              <td class="e10-est-num">${hEsc(sMod.fmtNum(dp.poblacion, 0))}</td>
              <td class="e10-est-num">${dp.obras_count || 0}</td>
              <td class="e10-est-num">${dp.municipios_count || 0}</td>
            </tr>`).join('')}</tbody>
          </table></div>`;
      } else if (EST_ST.tab === 'calidad') {
        subHtml = `<p class="warn"><b>Política epistemológica y de unidades:</b> ${hEsc(qa.politica_unidades)}</p>
          <div class="e10-est-kpis">
            <div class="e10-est-kpi"><b>${qa.disponibles}/${qa.total_indicadores}</b><span>Series disponibles</span></div>
            <div class="e10-est-kpi"><b>${qa.brechas_declaradas}</b><span>Brechas declaradas</span></div>
            <div class="e10-est-kpi"><b>${qa.discrepancias.length}</b><span>Discrepancias explicadas</span></div>
            <div class="e10-est-kpi"><b>${qa.series_nominales_count}</b><span>Series ARS nominales</span></div>
            <div class="e10-est-kpi"><b>${qa.aglomerado_urbano_count}</b><span>Series EPH aglomerado</span></div>
            <div class="e10-est-kpi"><b>${qa.fuentes_bloqueadas.length}</b><span>Fuentes bloqueadas (404/403)</span></div>
          </div>
          <h4 style="margin:.6rem 0 .35rem">Reconciliación de discrepancias inter-fuente (${qa.discrepancias.length})</h4>
          ${qa.discrepancias.map(d => `<div class="row2"><span><b>${hEsc(d.tema)}</b><br><small class="meta">${hEsc(d.fuenteA)} vs ${hEsc(d.fuenteB)}${d.fuenteC ? ' · ' + hEsc(d.fuenteC) : ''}</small><br><small class="note">${hEsc(d.explicacion)}</small></span></div>`).join('')}
          <h4 style="margin:.7rem 0 .35rem">Fuentes bloqueadas o limitadas y alternativas verificadas (${qa.fuentes_bloqueadas.length})</h4>
          ${qa.fuentes_bloqueadas.map(b => `<div class="row2"><span><span class="tag negativo">${hEsc(String(b.http_status || b.estado))}</span> <b>${hEsc(b.nombre || b.fuente_id)}</b><br><small class="meta">${hEsc(b.detalle)} · Alternativa: ${hEsc(b.alternativa_verificada || 'manual')}</small></span></div>`).join('') || '<p class="note">Sin bloqueos activos.</p>'}
          <h4 style="margin:.7rem 0 .35rem">Alertas de actualización y revisiones históricas (${alerts.total})</h4>
          <p class="note">${hEsc(alerts.politica_monitoreo)}</p>
          ${alerts.alertas.slice(0, 12).map(a => `<div class="row2"><span><span class="tag ${a.prioridad === 'alta' ? 'negativo' : 'warnc'}">${hEsc(a.tipo.replace(/_/g, ' '))}</span> <b>${hEsc(a.titulo)}</b></span><span class="meta">${hEsc(a.detalle)}</span></div>`).join('')}`;
      } else if (EST_ST.tab === 'informes') {
        const rep = sMod.generateStatisticalReport(EST_ST.repModel, { query: EST_ST.repQuery }, idx, ds);
        subHtml = `<div class="ctl">
            <select id="est-rep-mod" aria-label="Modelo de informe estadístico A-J">
              ${sMod.STATISTICAL_REPORT_MODELS_AJ.map(m => `<option value="${hEsc(m.codigo)}"${EST_ST.repModel === m.codigo ? ' selected' : ''}>Modelo ${hEsc(m.codigo)} · ${hEsc(m.nombre)}</option>`).join('')}
            </select>
            <input type="text" id="est-rep-q" value="${hEsc(EST_ST.repQuery)}" placeholder="Foco opcional (ej. litio, IPC, salarios)…" style="flex:1;min-width:12rem">
            <button type="button" class="e10-btn on" id="est-rep-md">⭳ Descargar Markdown (.md)</button>
            <button type="button" class="e10-btn" id="est-rep-json">⭳ Descargar JSON</button>
            <a class="e10-btn" href="#/informes/estadistico_aj:${hEsc(encodeURIComponent(EST_ST.repModel))}">Abrir en #/informes →</a>
          </div>
          <article class="e10-doc-box">
            <div class="e10-est-meta">${hEsc(rep.alcance)} · Fecha de corte: ${hEsc(rep.fecha_corte)}</div>
            <h4 style="margin:.25rem 0">${hEsc(rep.titulo)}</h4>
            <p class="meta">${hEsc(rep.resumen_ejecutivo)}</p>
            <ul>${(rep.hallazgos_clave || []).slice(0, 6).map(h => `<li class="meta">${hEsc(h)}</li>`).join('')}</ul>
            ${(rep.brechas_declaradas || []).length ? `<p class="warn"><b>Brechas declaradas:</b> ${hEsc(rep.brechas_declaradas.join(' · '))}</p>` : ''}
          </article>`;
      }

      mount.innerHTML = `<div class="traz-ficha-head">
          <div>
            <h2 class="sec" style="margin:0">Motor de Inteligencia Estadística, Económica y Territorial</h2>
            <p class="lede" style="margin:.2rem 0 .4rem">Consulta rápida en lenguaje natural (&lt; 20 ms), catálogo en 8 dimensiones (A–H), ficha de 24 campos, comparador multiterritorial y trazabilidad total de costo $0.</p>
          </div>
        </div>
        <div class="e10-est-kpis">
          <div class="e10-est-kpi"><b>${idx.disponibles_count}/${idx.total_indicadores}</b><span>Indicadores verificados</span></div>
          <div class="e10-est-kpi"><b>${idx.brechas_count}</b><span>Brechas oficiales declaradas</span></div>
          <div class="e10-est-kpi"><b>24 · 23 · 60</b><span>Provincias · Deptos · Munis</span></div>
          <div class="e10-est-kpi"><b>${verifFuentes}/${(idx.fuentes_consultadas || []).length}</b><span>Fuentes activas (costo $0)</span></div>
          <div class="e10-est-kpi"><b>${qr.tiempo_ms} ms</b><span>Latencia de consulta NL</span></div>
        </div>
        <form class="ctl" id="est-nl-form" role="search">
          <input type="search" id="est-nl-q" value="${hEsc(EST_ST.query)}" placeholder="Preguntá en lenguaje natural (ej. ¿Cuál es el PBG de Salta?, Inflación NOA, Litio, Desempleo…)" aria-label="Consulta rápida estadística" style="flex:1;min-width:16rem">
          <button type="submit" class="e10-btn on" id="est-nl-go">Consultar (&lt;20 ms)</button>
        </form>
        <div class="e10-chip-row" aria-label="Consultas de ejemplo">
          ${[
            '¿Cuál es el Producto Bruto Geográfico de Salta?',
            '¿Cómo está la economía de Salta?',
            '¿Cuántos establecimientos industriales hay en Salta?',
            '¿Cuál es la tasa de desempleo de Salta?',
            '¿Cuánto exporta Salta?',
            'Evolución inflación NOA'
          ].map(pr => `<button type="button" class="e10-btn" data-est-preset="${hEsc(pr)}">${hEsc(pr)}</button>`).join('')}
        </div>
        <div class="e10-est-answer${qr.brechaDetectada ? ' gap' : ''}" id="e10-est-answer" role="region" aria-label="Respuesta estadística directa">
          <div class="e10-est-meta">Respuesta directa en <b>${qr.tiempo_ms} ms</b> · Estado: <code>${hEsc(qr.estado_respuesta)}</code> · Resultados encontrados: ${qr.total_coincidencias}</div>
          <p style="margin:.35rem 0;font-weight:500">${hEsc(qr.respuesta_concreta)}</p>
          ${qr.brechaDetectada ? `<div class="warn" style="margin:.4rem 0"><b>Brecha oficial declarada:</b> ${hEsc(qr.brechaDetectada)}${(qr.fuentesSugeridas || []).length ? `<br><b>Fuentes primarias requeridas:</b> ${hEsc(qr.fuentesSugeridas.join(' · '))}` : ''}</div>` : ''}
          ${qr.resultados.length ? `<div style="margin-top:.5rem">${qr.resultados.slice(0, 6).map(r => `<div class="row2">
            <span><span class="tag ind">${hEsc(r.dimension)}</span> <b>${hEsc(r.nombre)}</b><br><small class="meta">${hEsc(r.cobertura_geografica)} · ${hEsc(r.fuente_oficial)} · <code>${hEsc(r.naturaleza_valor)}</code></small></span>
            <span class="e10-chip-row"><span class="e10-est-num">${hEsc(sMod.fmtNum(r.ultimo_valor))} ${hEsc(r.unidad)}</span> (${hEsc(r.ultimo_periodo || 'N/D')}) <button type="button" class="e10-btn" data-est-card="${hEsc(r.id)}">24 campos</button></span>
          </div>`).join('')}</div>` : ''}
        </div>
        ${selCard ? renderCard24Html(selCard, sMod, idx, ds) : ''}
        <div class="e10-subnav" role="tablist" aria-label="Módulos del Motor Estadístico">
          ${[
            ['catalogo', 'Catálogo 8 Dimensiones (A–H)'],
            ['comparador', 'Comparador Multi-Territorial'],
            ['mapa', 'Mapa Estadístico (7 capas)'],
            ['calidad', 'Calidad, Brechas y Discrepancias'],
            ['informes', 'Informes Estadísticos (A–J)']
          ].map(([id, lbl]) => `<button type="button" class="e10-btn${EST_ST.tab === id ? ' on' : ''}" data-est-tab="${hEsc(id)}" role="tab" aria-selected="${EST_ST.tab === id}">${hEsc(lbl)}</button>`).join('')}
        </div>
        <div id="e10-est-subview">${subHtml}</div>`;

      // Bind event listeners cleanly (cero manejadores inline para auditoria_seguridad.py)
      const form = Q('#est-nl-form');
      if (form) form.addEventListener('submit', e => {
        e.preventDefault();
        const inp = Q('#est-nl-q');
        EST_ST.query = inp ? inp.value : '';
        paintEstHub();
      });
      QA('[data-est-preset]').forEach(b => b.addEventListener('click', () => {
        EST_ST.query = b.dataset.estPreset;
        paintEstHub();
      }));
      QA('[data-est-tab]').forEach(b => b.addEventListener('click', () => {
        EST_ST.tab = b.dataset.estTab;
        paintEstHub();
      }));
      QA('[data-est-dim]').forEach(b => b.addEventListener('click', () => {
        EST_ST.dim = b.dataset.estDim;
        paintEstHub();
      }));
      QA('[data-est-card]').forEach(b => b.addEventListener('click', () => {
        EST_ST.selectedId = b.dataset.estCard;
        paintEstHub();
        const el24 = Q('#e10-est-card24');
        if (el24 && el24.scrollIntoView) el24.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }));
      const clsBtn = Q('#est-close-card24');
      if (clsBtn) clsBtn.addEventListener('click', () => { EST_ST.selectedId = ''; paintEstHub(); });

      const natSel = Q('#est-nat-sel');
      if (natSel) natSel.addEventListener('change', () => { EST_ST.nat = natSel.value; paintEstHub(); });
      const catCsvBtn = Q('#est-cat-csv');
      if (catCsvBtn) catCsvBtn.addEventListener('click', () => {
        const list = (EST_ST.dim && idx.byDimension[EST_ST.dim]) ? idx.byDimension[EST_ST.dim] : (idx.indicadores || []);
        const flt = list.filter(c => !EST_ST.nat || c.naturaleza_valor === EST_ST.nat);
        const safeC = v => '"' + String(v == null ? '' : v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"';
        const lines = ['Dimension,ID,Indicador,Valor,Periodo,Unidad,Cobertura,Naturaleza,Fuente,Licencia'].concat(
          flt.map(c => [c.dimension, c.id, c.nombre, c.ultimo_valor == null ? '' : c.ultimo_valor, c.ultimo_periodo, c.unidad, c.cobertura_geografica, c.naturaleza_valor, c.fuente_oficial, c.licencia].map(safeC).join(','))
        );
        dlBlob('newar-catalogo-estadistico.csv', '\ufeff' + lines.join('\n'), 'text/csv;charset=utf-8');
      });

      const bindSel = (sel, key) => {
        const el = Q(sel);
        if (el) el.addEventListener('change', () => { EST_ST[key] = el.value; paintEstHub(); });
      };
      const modoEl = Q('#est-cmp-modo');
      if (modoEl) modoEl.addEventListener('change', () => {
        EST_ST.cmpModo = modoEl.value;
        if (EST_ST.cmpModo === 'departamentos') { EST_ST.cmpA = 'capital'; EST_ST.cmpB = 'oran'; }
        else if (EST_ST.cmpModo === 'provincias') { EST_ST.cmpA = 'salta'; EST_ST.cmpB = 'tucuman'; }
        else if (EST_ST.cmpModo === 'indicadores') { EST_ST.cmpA = 'dge:expo-totales-salta'; EST_ST.cmpB = 'ckan:exportaciones_origen_rubros'; }
        paintEstHub();
      });
      bindSel('#est-cmp-a', 'cmpA');
      bindSel('#est-cmp-b', 'cmpB');
      bindSel('#est-cmp-ind', 'cmpInd');
      bindSel('#est-cmp-pais-ind', 'cmpPaisInd');
      bindSel('#est-map-layer', 'mapLayer');
      bindSel('#est-rep-mod', 'repModel');
      bindSel('#est-rep-q', 'repQuery');

      const cmpObj = sMod.compareStatisticalEntities({
        modo: EST_ST.cmpModo,
        entidadA: EST_ST.cmpA,
        entidadB: EST_ST.cmpB,
        indicadorId: EST_ST.cmpModo === 'paises' ? EST_ST.cmpPaisInd : EST_ST.cmpInd
      }, idx);
      const cmpCsvBtn = Q('#est-cmp-csv');
      if (cmpCsvBtn) cmpCsvBtn.addEventListener('click', () => dlBlob(`comparador-newar-${EST_ST.cmpModo}.csv`, sMod.comparatorToCSV(cmpObj), 'text/csv;charset=utf-8'));
      const cmpMdBtn = Q('#est-cmp-md');
      if (cmpMdBtn) cmpMdBtn.addEventListener('click', () => dlBlob(`comparador-newar-${EST_ST.cmpModo}.md`, sMod.comparatorToMarkdown(cmpObj), 'text/markdown;charset=utf-8'));
      const cmpJsBtn = Q('#est-cmp-json');
      if (cmpJsBtn) cmpJsBtn.addEventListener('click', () => dlBlob(`comparador-newar-${EST_ST.cmpModo}.json`, JSON.stringify(cmpObj, null, 2), 'application/json;charset=utf-8'));

      const repObj = sMod.generateStatisticalReport(EST_ST.repModel, { query: EST_ST.repQuery }, idx, ds);
      const repMdBtn = Q('#est-rep-md');
      if (repMdBtn) repMdBtn.addEventListener('click', () => dlBlob(`informe-estadistico-${repObj.modelo}.md`, sMod.statisticalReportToMarkdown(repObj), 'text/markdown;charset=utf-8'));
      const repJsBtn = Q('#est-rep-json');
      if (repJsBtn) repJsBtn.addEventListener('click', () => dlBlob(`informe-estadistico-${repObj.modelo}.json`, JSON.stringify(repObj, null, 2), 'application/json;charset=utf-8'));
    };

    setTimeout(() => {
      paintEstHub();
      need('estInt', 'estHist', 'cen', 'pais', 'serNac', 'mac', 'sckexp', 'geoSal', 'obr', 'atlasOs', 'bcra', 'ind')
        .then(paintEstHub)
        .catch(paintEstHub);
    }, 0);

    return `<section id="e10-est-hub" class="e10-est-hub" aria-label="Motor de Inteligencia Estadística Económica y Territorial">
        <p class="note" role="status">Inicializando índice estadístico preprocesado…</p>
      </section>
      <section id="e10-est-legacy" class="e10-est-legacy" aria-label="Estadísticas de medios, BCRA y agenda por poder">
        ${legacyHtml}
      </section>`;
  };

  /* ---------- 12) ESPACIO DE TRABAJO PROFESIONAL E INTELIGENCIA INSTITUCIONAL (#/workspace) ---------- */
  const WS_ROLE_KEY = 'newar_workspace_role_v1';
  const WS_ST = {
    roleId: (() => {
      try {
        return localStorage.getItem(WS_ROLE_KEY) || 'consultora';
      } catch (_) { return 'consultora'; }
    })(),
    tab: 'operacion',
    flowId: 'municipio',
    target: 'Salta',
    lastResult: null,
    nexusRun: null,
    saveMsg: ''
  };

  V.workspace = spec => {
    const wsMod = WORKSPACE();
    if (!wsMod) {
      return '<div class="traz-empty">No se cargó <code>workspace_core.js</code>. Recargá la aplicación.</div>';
    }
    if (spec) {
      const sRaw = String(spec);
      if (['operacion', 'primeruso', 'nexus8', 'producto'].includes(sRaw)) {
        WS_ST.tab = sRaw;
      } else if (sRaw.includes(':')) {
        const col = sRaw.indexOf(':');
        const fk = sRaw.slice(0, col);
        const ft = decodeURIComponent(sRaw.slice(col + 1));
        if (['municipio', 'institucion', 'persona', 'sector', 'legislativo', 'briefing'].includes(fk)) {
          WS_ST.flowId = fk;
          WS_ST.target = ft;
          WS_ST.tab = 'operacion';
          WS_ST.lastResult = null;
        }
      }
    }

    const paintWorkspace = () => {
      const mount = Q('#e10-ws-root');
      if (!mount) return;
      const ds = buildCoreDatasets();
      const tr = getTrace();
      const sMod = ESTAT();
      const aMod = ATLAS();
      const statIdx = sMod ? getStatIndex() : null;
      const atlasBundle = aMod ? getAtlasBundle() : null;
      const dossiers = loadDossiersPro();
      const follows = getAllFollows();
      const opsLog = loadOpsLog();
      const sh = getStorageHealth();
      const perfilUso = getPerfilUso();
      const deps = { CORE, ESTAT: sMod, ATLAS: aMod, ds, tr, statIdx, atlasBundle, docCat: getDocCat(), procIdx: getProc(), follows, dossiers };

      if (!WS_ST.lastResult || WS_ST.lastResult.flow_id !== WS_ST.flowId || WS_ST.lastResult.target !== WS_ST.target) {
        WS_ST.lastResult = wsMod.executeProfessionalWorkflow(WS_ST.flowId, WS_ST.target, deps);
      }
      if (!WS_ST.nexusRun) {
        WS_ST.nexusRun = wsMod.runNexusEightUseCases(deps);
      }

      const ov = wsMod.buildWorkspaceOverview({
        roleId: WS_ST.roleId,
        dossiers,
        follows,
        ds,
        tr,
        statIdx,
        CORE,
        opsLog,
        backupMeta: readBackupMeta()
      });

      const roleObj = ov.role;
      const wf = WS_ST.lastResult;
      const nx = WS_ST.nexusRun;
      const met = ov.metricas_locales;

      const flowLabels = {
        municipio: '1. Investigar un municipio / depto',
        institucion: '2. Investigar una institución',
        persona: '3. Investigar una persona pública',
        sector: '4. Investigar un sector económico',
        legislativo: '5. Investigar un tema legislativo',
        briefing: '6. Generar un briefing profesional'
      };
      const flowPlaceholders = {
        municipio: 'Ej. Salta, Orán, Tartagal, Cafayate…',
        institucion: 'Ej. Ministerio de Salud Pública, Ministerio de Economía…',
        persona: 'Nombre completo o ID de nómina…',
        sector: 'Ej. Industria, Minería, Litio, Empleo, Turismo…',
        legislativo: 'Ej. Presupuesto, Salud, Minería, Seguridad…',
        briefing: 'Ej. Salta, general, Salud, Orán…'
      };

      const wsSvg = {
        folder: '<svg class="ws-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>',
        compass: '<svg class="ws-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="16.2 7.8 14.1 14.1 7.8 16.2 9.9 9.9"/></svg>',
        doc: '<svg class="ws-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
        dl: '<svg class="ws-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
        ext: '<svg class="ws-ic ws-ic-ext" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>',
        play: '<svg class="ws-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polygon points="10 8.5 16 12 10 15.5"/></svg>'
      };

      const renderOperacion = () => `
        <section class="ws-workbench" aria-label="Ejecutor de 6 flujos profesionales completos">
          <div class="traz-ficha-head">
            <div>
              <h3 class="sh" style="margin:0">Flujos Profesionales Integrados (6 recorridos de punta a punta)</h3>
              <span class="meta">Combinan ontología, documentos, contrataciones, estadísticas, Atlas OSINT y brechas en una sola salida reutilizable.</span>
            </div>
            <div class="e10-chip-row">
              <a class="e10-btn" href="#/casos">Dossiers (${dossiers.length})</a>
              <a class="e10-btn" href="#/seguimientos">Seguimientos (${follows.filter(f => f.estado !== 'archivado').length})</a>
              <a class="e10-btn" href="#/estadisticas">Motor estadístico</a>
            </div>
          </div>
          <div class="ws-flow-strip" role="tablist" aria-label="Seleccionar flujo profesional">
            ${Object.keys(flowLabels).map((fid, idx) => `<button type="button" class="ws-role-btn ws-flow-btn${WS_ST.flowId === fid ? ' on' : ''}" data-ws-flow="${hEsc(fid)}"><span class="ws-step-n">${idx + 1}</span><span>${hEsc(flowLabels[fid].replace(/^\d+\.\s*/, ''))}</span></button>`).join('')}
          </div>
          <form class="ctl ws-flow-form" id="ws-flow-form">
            <input type="text" id="ws-flow-target" value="${hEsc(WS_ST.target)}" placeholder="${hEsc(flowPlaceholders[WS_ST.flowId] || 'Objetivo del flujo…')}" aria-label="Objetivo del flujo" style="flex:1;min-width:14rem">
            <button type="submit" class="e10-btn ws-btn-primary" id="ws-run-flow">Ejecutar flujo completo</button>
          </form>
          ${WS_ST.saveMsg ? `<p class="note ws-save-msg">${hEsc(WS_ST.saveMsg)}</p>` : ''}
          <article class="ws-flow-out" id="ws-flow-output">
            <div class="traz-ficha-head">
              <div>
                <div class="ws-meta-sep">Flujo <b>${hEsc(wf.flow_id)}</b> · Tiempo: <b>${hEsc(String(wf.tiempo_ms))} ms</b> · Fuentes: <b>${wf.fuentes.length}</b> · Brechas declaradas: <b>${wf.brechas_y_limitaciones.length}</b></div>
                <h4 style="margin:.25rem 0;font-size:1.08rem">${hEsc(wf.titulo)}</h4>
                <p class="meta" style="margin:.2rem 0">${hEsc(wf.resumen)}</p>
              </div>
              <div class="e10-chip-row ws-out-actions">
                <button type="button" class="e10-btn ws-btn-primary" id="ws-save-dos">${wsSvg.folder}<span>Guardar en Dossier</span></button>
                <button type="button" class="e10-btn" id="ws-follow-obj">${wsSvg.compass}<span>Seguir objeto</span></button>
                <a class="e10-btn" href="${hEsc(wf.informe_href)}">${wsSvg.doc}<span>Abrir Informe</span></a>
                <button type="button" class="e10-btn" id="ws-dl-md">${wsSvg.dl}<span>.md</span></button>
                <button type="button" class="e10-btn" id="ws-dl-csv">${wsSvg.dl}<span>.csv</span></button>
                <button type="button" class="e10-btn" id="ws-dl-json">${wsSvg.dl}<span>.json</span></button>
              </div>
            </div>
            <div class="ws-kpi-row">
              <div class="ws-kpi"><b>${wf.secciones.length}</b><span>Bloques del flujo</span></div>
              <div class="ws-kpi"><b>${wf.indicadores.length}</b><span>Series estadísticas</span></div>
              <div class="ws-kpi"><b>${wf.actores_relacionados.length}</b><span>Actores / entidades</span></div>
              <div class="ws-kpi"><b>${wf.contrataciones.length}</b><span>Contrataciones</span></div>
              <div class="ws-kpi"><b>${wf.documentos.length}</b><span>Documentos primarios</span></div>
            </div>
            <div class="e10-dos-grid">
              ${wf.secciones.map(s => `<div class="e10-dos-card">
                <h4>${hEsc(s.titulo)}</h4>
                ${s.items.length ? `<ul style="margin:.3rem 0;padding-left:1.1rem">${s.items.slice(0, 8).map(it => `<li class="meta" style="margin:.2rem 0">${hEsc(it)}</li>`).join('')}</ul>` : '<p class="note">Sin registros directos en este corte; revisá las brechas declaradas.</p>'}
              </div>`).join('')}
            </div>
            ${wf.brechas_y_limitaciones.length ? `<div class="warn" style="margin-top:.6rem"><b>Brechas y cautelas metodológicas (${wf.brechas_y_limitaciones.length}):</b> ${hEsc(wf.brechas_y_limitaciones.join(' · '))}</div>` : ''}
            <div class="ws-meta-sep" style="margin-top:.55rem"><b>Fuentes consultadas:</b> ${wf.fuentes.map(f => hEsc(f.nombre)).join(' · ') || 'Base NEWAR preprocesada'}</div>
          </article>
        </section>

        <div class="e10-dos-grid">
          <section class="e10-dos-card" aria-label="Investigaciones y seguimientos activos">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Investigaciones recientes y seguimientos (${ov.investigaciones_recientes.length} dossiers · ${ov.actores_y_organizaciones_seguidos.length} seguidos)</h4>
              <a class="e10-btn" href="#/casos">Abrir Dossiers →</a>
            </div>
            ${ov.investigaciones_recientes.slice(0, 5).map(d => `<div class="row2"><span><a href="#/casos">${hEsc(d.titulo)}</a><br><small class="meta">${hEsc(d.tipo_investigacion)} · ${hEsc(d.estado)}</small></span><span class="ws-meta-sep">${d.hechos_comprobados.length} hechos · ${d.documentos_vinculados.length} docs</span></div>`).join('') || '<p class="note">Aún no guardaste dossiers en este navegador. Podés crear uno desde cualquier flujo o en <a href="#/casos">Dossiers</a>.</p>'}
            <h4 style="margin:.65rem 0 .35rem">Entidades seguidas y novedades (${ov.alertas_relevantes.length})</h4>
            ${ov.actores_y_organizaciones_seguidos.slice(0, 5).map(f => `<div class="row2"><span><a href="${hEsc(f.href || '#/seguimientos')}">${hEsc(f.nombre)}</a></span><span class="ws-meta-sep">${hEsc(f.tipo)} · ${hEsc(f.estado)}</span></div>`).join('') || '<p class="note">Sin seguimientos activos todavía.</p>'}
          </section>

          <section class="e10-dos-card" aria-label="Cambios institucionales, estadísticos y documentos">
            <div class="traz-ficha-head">
              <h4 style="margin:0">Novedades de fuentes, estadísticas y documentos</h4>
              <a class="e10-btn" href="#/radar">Ver Radar →</a>
            </div>
            ${ov.cambios_institucionales.slice(0, 4).map(c => `<div class="row2"><span><a href="${hEsc(c.href)}">${hEsc(c.titulo)}</a></span><span class="ws-meta-sep">${hEsc(c.categoria)} · ${hEsc(fmtFecha(c.fecha) || 's/f')}</span></div>`).join('')}
            <h4 style="margin:.65rem 0 .35rem">Actualizaciones estadísticas recientes</h4>
            ${ov.actualizaciones_estadisticas.slice(0, 4).map(st => `<div class="row2"><span><a href="#/estadisticas">${hEsc(st.nombre || st.indicador || 'Serie estadística')}</a></span><span class="ws-meta-sep">${hEsc(String(st.ultimo_valor != null ? st.ultimo_valor : 'N/D'))} ${hEsc(st.unidad || '')} (${hEsc(st.ultimo_periodo || 's/f')})</span></div>`).join('')}
            <h4 style="margin:.65rem 0 .35rem">Pendientes por verificar (${ov.actividades_pendientes.length})</h4>
            ${ov.actividades_pendientes.slice(0, 3).map(p => `<div class="meta" style="padding:.2rem 0;border-bottom:1px solid var(--line)">• <b>${hEsc(p.dossier)}:</b> ${hEsc(p.texto)}</div>`).join('') || '<p class="note">Sin tareas pendientes abiertas en dossiers.</p>'}
          </section>
        </div>

        <section class="e10-dos-card" aria-label="Estado del almacenamiento local y portabilidad (§15)">
          <div class="traz-ficha-head">
            <div>
              <h4 style="margin:0">Confiabilidad Operativa, Almacenamiento Local y Límites ($0)</h4>
              <span class="meta">Persistencia local-first en este navegador (~5 MB límite típico). Exportá respaldos <code>.json</code> para mover tu trabajo entre equipos sin perder historial ni citas.</span>
            </div>
            <div class="e10-chip-row">
              <button type="button" class="e10-btn on" id="ws-dl-bundle">⭳ Exportar respaldo .json</button>
              <a class="e10-btn" href="#/seguimientos#seg-portabilidad">Importar / restaurar →</a>
            </div>
          </div>
          <div class="ws-kpi-row">
            <div class="ws-kpi"><b>${sh.kb_used} KB</b><span>Uso en localStorage</span></div>
            <div class="ws-kpi"><b>${sh.dirty_edits}</b><span>Cambios sin exportar</span></div>
            <div class="ws-kpi"><b>${met.afirmaciones_registradas}</b><span>Afirmaciones en dossiers</span></div>
            <div class="ws-kpi"><b>${met.porcentaje_afirmaciones_respaldadas != null ? met.porcentaje_afirmaciones_respaldadas + '%' : 'N/A'}</b><span>Con fuente declarada</span></div>
          </div>
          ${sh.needs_export_reminder ? '<p class="warn" style="margin:0">Tenés cambios locales acumulados sin exportar en archivo <code>.json</code>. Recomendamos descargar respaldo para evitar pérdida al limpiar datos del navegador.</p>' : ''}
        </section>`;

      const renderPrimerUso = () => `
        <section class="ws-workbench" aria-label="Guía de primera experiencia con 7 consultas reales">
          <h3 class="sh" style="margin-top:0">Primera Experiencia Real: 7 Consultas Reales sobre Salta y Argentina</h3>
          <p class="meta">Cada consulta ejecuta el flujo real de NEWAR sobre los datasets verificados en disco, declarando sus fuentes y brechas oficiales cuando faltan datos.</p>
          <div class="e10-grid">
            ${wsMod.FIRST_USE_EXAMPLES.map((ex, i) => `<div class="e10-card">
              <div class="ws-meta-sep">Consulta ${i + 1} · Flujo <code>${hEsc(ex.flujo)}</code></div>
              <h4>${hEsc(ex.pregunta)}</h4>
              <p class="meta">${hEsc(ex.nota)}</p>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn on" data-ws-example="${hEsc(ex.id)}">▶ Ejecutar en Espacio de trabajo</button>
                <a class="e10-btn" href="${hEsc(ex.ruta)}">Abrir vista directa</a>
              </div>
            </div>`).join('')}
          </div>
          <h3 class="sh" style="margin-top:1rem">Los 6 Grandes Problemas Profesionales que Resuelve NEWAR</h3>
          <div class="e10-grid">
            ${wsMod.SIX_CORE_PROBLEMS.map(pr => `<div class="e10-card">
              <div class="ws-meta-sep">Problema ${pr.numero}</div>
              <h4>${hEsc(pr.pregunta)}</h4>
              <p class="meta">${hEsc(pr.resumen)}</p>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn" data-ws-flow="${hEsc(pr.flujo_recomendado)}">Probar flujo ${hEsc(pr.flujo_recomendado)}</button>
                ${pr.rutas.slice(0, 2).map(rt => `<a class="e10-btn" href="${hEsc(rt)}">${hEsc(rt)}</a>`).join('')}
              </div>
            </div>`).join('')}
          </div>
        </section>`;

      const renderNexus8 = () => `
        <section class="ws-workbench" id="ws-nexus8-panel" aria-label="Validación de 8 casos reales de Nexus">
          <div class="traz-ficha-head">
            <div>
              <h3 class="sh" style="margin:0">Validación Demostrable: 8 Casos Reales de Nexus (${nx.aprobados}/${nx.total} aprobados)</h3>
              <span class="meta">Cada caso ejecuta el flujo completo sobre datos reales del repositorio, mide el tiempo de respuesta y expone fuentes y brechas honestas.</span>
            </div>
            <button type="button" class="e10-btn on" id="ws-rerun-nexus8">↻ Re-ejecutar los 8 casos</button>
          </div>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>#</th><th>Caso de uso real</th><th>Datos hallados</th><th>Tiempo</th><th>Resultado y utilidad profesional</th><th>Limitaciones declaradas</th><th>Acción</th></tr></thead>
            <tbody>${nx.casos.map(c => `<tr>
              <td class="ws-table-num"><b>${c.numero}</b><br><span class="tag ${c.ok ? 'vigente' : 'negativo'}">${c.ok ? 'OK' : 'FALLO'}</span></td>
              <td><b>${hEsc(c.titulo)}</b><br><small class="meta">${hEsc(c.pregunta_inicial)}</small><br><small class="ws-meta-sep">Servicio Nexus: ${hEsc(c.servicio_nexus)}</small></td>
              <td class="ws-table-num">${c.datos_disponibles.secciones} bloq. · ${c.datos_disponibles.indicadores} ind.<br>${c.datos_disponibles.actores} act. · ${c.datos_disponibles.documentos} docs<br>${c.datos_disponibles.contrataciones} contr.</td>
              <td class="ws-table-num"><b>${hEsc(String(c.tiempo_ms))} ms</b></td>
              <td><b>${hEsc(c.resultado_producido)}</b><br><small class="meta">${hEsc(c.utilidad_profesional)}</small></td>
              <td><small class="meta">${hEsc((c.limitaciones || []).join(' · '))}</small></td>
              <td><button type="button" class="e10-btn" data-ws-nxcaso="${hEsc(c.flow_id)}" data-ws-nxtarget="${hEsc(c.target)}">Abrir flujo</button></td>
            </tr>`).join('')}</tbody>
          </table></div>
        </section>`;

      const renderProducto = () => `
        <section class="ws-workbench" aria-label="Arquitectura comercial conceptual, comparación competitiva y validación">
          <h3 class="sh" style="margin-top:0">Niveles Conceptuales de Producto ($0 en etapa actual, sin cobros ni multiusuario real)</h3>
          <div class="e10-grid">
            ${wsMod.COMMERCIAL_TIERS.map(t => `<div class="e10-card" style="${perfilUso === t.id ? 'border-color:var(--indigo);border-width:2px' : ''}">
              <div class="ws-meta-sep">${hEsc(t.estado_actual)}</div>
              <h4>${hEsc(t.id)}</h4>
              <p class="meta"><b>Público:</b> ${hEsc(t.publico)}</p>
              <ul style="padding-left:1.05rem;margin:.35rem 0">${t.capacidades.map(cp => `<li class="meta">${hEsc(cp)}</li>`).join('')}</ul>
              <p class="warn" style="margin:.35rem 0 0"><b>Alcance honesto hoy:</b> ${hEsc(t.fuera_de_alcance_hoy)}</p>
            </div>`).join('')}
          </div>

          <h3 class="sh" style="margin-top:1rem">Evaluación Comparativa Objetiva frente a Plataformas Globales</h3>
          <p class="meta"><b>Hipótesis evaluada:</b> ${hEsc(wsMod.COMPETITIVE_BENCHMARK.hipotesis)}</p>
          <p class="note">${hEsc(wsMod.COMPETITIVE_BENCHMARK.conclusion_evaluacion)}</p>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Plataforma de referencia</th><th>Problema que resuelve</th><th>Limitaciones frente al contexto Salta/$0</th><th>Diferenciación verificable de NEWAR</th></tr></thead>
            <tbody>${wsMod.COMPETITIVE_BENCHMARK.plataformas.map(p => `<tr>
              <td><b>${hEsc(p.plataforma)}</b><br><small class="meta">${hEsc(p.usuarios)}</small></td>
              <td>${hEsc(p.problema)}<br><small class="meta">${hEsc(p.funciones)}</small></td>
              <td>${hEsc(p.limitaciones)}</td>
              <td>${hEsc(p.diferenciacion_newar)}</td>
            </tr>`).join('')}</tbody>
          </table></div>

          <h3 class="sh" style="margin-top:1rem">Matriz de Validación de Valor (hipótesis a probar con clientes reales)</h3>
          <div class="e10-cmp-wrap"><table class="e10-cmp">
            <thead><tr><th>Perfil usuario</th><th>Problema real</th><th>Funcionalidad integrada NEWAR</th><th>Resultado esperado</th><th>Validación</th></tr></thead>
            <tbody>${wsMod.VALUE_VALIDATION_MATRIX.map(v => `<tr>
              <td><b>${hEsc(v.usuario)}</b></td>
              <td>${hEsc(v.problema)}</td>
              <td>${hEsc(v.funcionalidad)}</td>
              <td>${hEsc(v.resultado)}</td>
              <td><span class="tag">${hEsc(v.valor_comercial)}</span></td>
            </tr>`).join('')}</tbody>
          </table></div>
        </section>`;

      const tabHtml = WS_ST.tab === 'primeruso'
        ? renderPrimerUso()
        : (WS_ST.tab === 'nexus8' ? renderNexus8() : (WS_ST.tab === 'producto' ? renderProducto() : renderOperacion()));

      const modLinksRaw = [
        ...roleObj.acciones_rapidas,
        { label: 'Cronología y comparador', href: '#/comparar' },
        { label: 'Atlas OSINT', href: '#/atlas' }
      ];
      const seenModHref = new Set();
      const modLinks = modLinksRaw.filter(ac => {
        if (seenModHref.has(ac.href)) return false;
        seenModHref.add(ac.href);
        return true;
      });

      mount.innerHTML = `<div class="ws-shell">
        <header class="ws-head">
          <div class="ws-head-top">
            <div>
              <div class="ws-meta-sep">NEWAR · Inteligencia institucional · Enfoque: <b>${hEsc(roleObj.nombre)}</b> · Nivel conceptual: <b>${hEsc(perfilUso)}</b></div>
              <h2 class="sec ws-title">Espacio de Trabajo de Inteligencia Institucional, Económica y Territorial</h2>
              <p class="meta" style="margin:0">${hEsc(roleObj.subtitulo)}</p>
              <p class="ws-meta-sep ws-storage-note"><b>Alcance de guardado actual:</b> tus dossiers, notas y seguimientos de esta vista se guardan solo en este navegador (<code>localStorage</code>, modo estático $0). Para cuentas multiusuario e historial aislado por organización usá <a href="#/espacio-clientes">Espacios Clientes (servidor)</a>.</p>
            </div>
            <label class="ws-tier-wrap" for="ws-tier-sel">
              <span class="ws-tier-kicker">Nivel conceptual</span>
              <select id="ws-tier-sel" class="ws-tier-sel" aria-label="Nivel conceptual de producto">
                ${VALID_PERFILES_USO.map(pv => `<option value="${hEsc(pv)}"${perfilUso === pv ? ' selected' : ''}>${hEsc(pv)}</option>`).join('')}
              </select>
            </label>
          </div>
          <div class="ws-group">
            <span class="ws-group-label">Perfil profesional</span>
            <div class="ws-role-strip" role="group" aria-label="Perfil profesional">
              ${wsMod.PROFESSIONAL_ROLES.map(r => `<button type="button" class="ws-role-btn${WS_ST.roleId === r.id ? ' on' : ''}" data-ws-role="${hEsc(r.id)}" aria-pressed="${WS_ST.roleId === r.id}">${hEsc(r.nombre)}</button>`).join('')}
            </div>
          </div>
          <div class="ws-group">
            <span class="ws-group-label">Módulos y accesos directos</span>
            <div class="ws-mod-strip" aria-label="Accesos rápidos del perfil">
              ${modLinks.map(ac => `<a class="ws-mod-link" href="${hEsc(ac.href)}"><span>${hEsc(ac.label)}</span>${wsSvg.ext}</a>`).join('')}
              <a class="ws-mod-link ws-mod-demo" href="#/demo">${wsSvg.play}<span>Ver demo guiada</span></a>
            </div>
          </div>
        </header>

        <nav class="e10-subnav ws-tabs" role="tablist" aria-label="Vistas del Espacio de Trabajo">
          <button type="button" class="ws-tab${WS_ST.tab === 'operacion' ? ' on' : ''}" data-ws-tab="operacion" role="tab" aria-selected="${WS_ST.tab === 'operacion'}">Flujos y operación diaria</button>
          <button type="button" class="ws-tab${WS_ST.tab === 'primeruso' ? ' on' : ''}" data-ws-tab="primeruso" role="tab" aria-selected="${WS_ST.tab === 'primeruso'}">Primera experiencia (7 consultas)</button>
          <button type="button" class="ws-tab${WS_ST.tab === 'nexus8' ? ' on' : ''}" data-ws-tab="nexus8" role="tab" aria-selected="${WS_ST.tab === 'nexus8'}">Validación 8 Casos Nexus (${nx.aprobados}/${nx.total})</button>
          <button type="button" class="ws-tab${WS_ST.tab === 'producto' ? ' on' : ''}" data-ws-tab="producto" role="tab" aria-selected="${WS_ST.tab === 'producto'}">Producto, benchmark y validación</button>
        </nav>

        <div id="ws-tab-panel">${tabHtml}</div>
      </div>`;

      // Bind listeners (sin inline handlers)
      QA('[data-ws-role]').forEach(b => b.addEventListener('click', () => {
        WS_ST.roleId = b.dataset.wsRole || 'consultora';
        try { localStorage.setItem(WS_ROLE_KEY, WS_ST.roleId); } catch (_) {}
        const rFound = wsMod.PROFESSIONAL_ROLES.find(x => x.id === WS_ST.roleId);
        if (rFound && rFound.flujo_inicial) {
          WS_ST.flowId = rFound.flujo_inicial;
          WS_ST.target = WS_ST.flowId === 'municipio' ? 'Salta' : (WS_ST.flowId === 'sector' ? 'Industria' : (WS_ST.flowId === 'legislativo' ? 'Presupuesto' : ''));
          WS_ST.lastResult = null;
        }
        WS_ST.saveMsg = '';
        paintWorkspace();
      }));

      const tierSel = Q('#ws-tier-sel');
      if (tierSel) tierSel.addEventListener('change', () => {
        setPerfilUso(tierSel.value);
        paintWorkspace();
      });

      QA('[data-ws-tab]').forEach(b => b.addEventListener('click', () => {
        WS_ST.tab = b.dataset.wsTab || 'operacion';
        paintWorkspace();
      }));

      QA('[data-ws-flow]').forEach(b => b.addEventListener('click', () => {
        WS_ST.flowId = b.dataset.wsFlow || 'municipio';
        WS_ST.target = WS_ST.flowId === 'municipio' ? 'Salta' : (WS_ST.flowId === 'sector' ? 'Industria' : (WS_ST.flowId === 'legislativo' ? 'Presupuesto' : (WS_ST.flowId === 'briefing' ? 'Salta' : '')));
        WS_ST.tab = 'operacion';
        WS_ST.lastResult = null;
        WS_ST.saveMsg = '';
        paintWorkspace();
      }));

      QA('[data-ws-example]').forEach(b => b.addEventListener('click', () => {
        const ex = wsMod.FIRST_USE_EXAMPLES.find(x => x.id === b.dataset.wsExample);
        if (!ex) return;
        WS_ST.roleId = ex.perfil || WS_ST.roleId;
        WS_ST.flowId = ex.flujo;
        WS_ST.target = ex.target || '';
        WS_ST.tab = 'operacion';
        WS_ST.lastResult = null;
        WS_ST.saveMsg = '';
        paintWorkspace();
      }));

      QA('[data-ws-nxcaso]').forEach(b => b.addEventListener('click', () => {
        WS_ST.flowId = b.dataset.wsNxcaso || 'municipio';
        WS_ST.target = b.dataset.wsNxtarget || '';
        WS_ST.tab = 'operacion';
        WS_ST.lastResult = null;
        WS_ST.saveMsg = '';
        paintWorkspace();
      }));

      const flowForm = Q('#ws-flow-form');
      if (flowForm) flowForm.addEventListener('submit', e => {
        e.preventDefault();
        const inp = Q('#ws-flow-target');
        WS_ST.target = inp ? inp.value.trim() : '';
        WS_ST.lastResult = wsMod.executeProfessionalWorkflow(WS_ST.flowId, WS_ST.target, deps);
        WS_ST.saveMsg = '';
        paintWorkspace();
      });

      const svBtn = Q('#ws-save-dos');
      if (svBtn && wf.dossier_seed) svBtn.addEventListener('click', () => {
        const created = upsertDossierFromSeed(wf.dossier_seed);
        appendOpsLog({ accion: 'Dossier creado desde flujo ' + wf.flow_id + ': ' + created.titulo, dossier_id: created.id });
        WS_ST.saveMsg = 'Dossier guardado en Espacio de Dossiers: «' + created.titulo + '».';
        paintWorkspace();
      });

      const folBtn = Q('#ws-follow-obj');
      if (folBtn) folBtn.addEventListener('click', () => {
        const fType = wf.flow_id === 'persona' ? 'persona' : (wf.flow_id === 'municipio' ? 'municipio' : (wf.flow_id === 'legislativo' ? 'tematica_legislativa' : (wf.flow_id === 'institucion' ? 'organismo' : 'investigacion')));
        const rawF = CORE.normalizeStrategicFollow({
          tipo: fType,
          nombre: wf.objeto || wf.titulo,
          titulo: wf.objeto || wf.titulo,
          objetivo: 'Seguimiento iniciado desde Espacio de trabajo (' + wf.flow_id + ')',
          href: '#/workspace/' + encodeURIComponent(wf.flow_id) + ':' + encodeURIComponent(wf.target || '')
        });
        const list = getFollows();
        if (!list.some(x => x.tipo === rawF.tipo && x.nombre === rawF.nombre && x.estado !== 'archivado')) {
          const withChk = CORE.recordFollowCheckpoint(rawF, ds, tr, dossiers, 'Alta desde Espacio de Trabajo');
          list.unshift(withChk);
          setFollows(list);
          WS_ST.saveMsg = 'Seguimiento estratégico activado para «' + rawF.nombre + '».';
        } else {
          WS_ST.saveMsg = 'Ya existe un seguimiento activo para «' + rawF.nombre + '».';
        }
        paintWorkspace();
      });

      const mdBtn = Q('#ws-dl-md');
      if (mdBtn) mdBtn.addEventListener('click', () => dlBlob(`flujo-${wf.flow_id}.md`, wsMod.workflowToMarkdown(wf), 'text/markdown;charset=utf-8'));
      const csvBtn = Q('#ws-dl-csv');
      if (csvBtn) csvBtn.addEventListener('click', () => dlBlob(`flujo-${wf.flow_id}.csv`, wsMod.workflowToCSV(wf), 'text/csv;charset=utf-8'));
      const jsBtn = Q('#ws-dl-json');
      if (jsBtn) jsBtn.addEventListener('click', () => dlBlob(`flujo-${wf.flow_id}.json`, JSON.stringify(wf, null, 2), 'application/json;charset=utf-8'));

      const rerunBtn = Q('#ws-rerun-nexus8');
      if (rerunBtn) rerunBtn.addEventListener('click', () => {
        WS_ST.nexusRun = wsMod.runNexusEightUseCases(deps);
        paintWorkspace();
      });

      const bdlBtn = Q('#ws-dl-bundle');
      if (bdlBtn) bdlBtn.addEventListener('click', () => {
        const bdl = exportBundle();
        dlBlob('newar-respaldo-espacio-' + CORE.isoDay(new Date().toISOString()) + '.json', JSON.stringify(bdl, null, 2), 'application/json;charset=utf-8');
        markWorkspaceExported();
        WS_ST.saveMsg = 'Respaldo JSON portable descargado correctamente.';
        paintWorkspace();
      });
    };

    setTimeout(() => {
      paintWorkspace();
      need('dos', 'of', 'ofa', 'odd', 'elec', 'elres', 'elnot', 'tdoc', 'fidx', 'sck', 'sckexp', 'geoSal', 'serNac', 'estInt', 'estHist', 'cen', 'pais', 'fciclo', 'obr', 'con', 'conw', 'en', 'bcra', 'ind', 'atlasOs', 'osintCiclo', 'osintHist', 'mac')
        .then(paintWorkspace)
        .catch(paintWorkspace);
    }, 0);

    return `<div id="e10-ws-root"><p class="note" role="status">Cargando Espacio de Trabajo Profesional NEWAR…</p></div>`;
  };

  window.NewarEtapa10 = {
    getProc,
    getOrgs,
    getDocCat,
    getFollows,
    getAllFollows,
    buildCoreDatasets,
    countEntitySignals,
    loadDossiersPro,
    saveDossiersPro,
    getStorageHealth,
    getOntology,
    getAtlasBundle,
    getStatIndex,
    loadEntityResolutions,
    loadOpsLog,
    workspaceCore: WORKSPACE
  };
})();
