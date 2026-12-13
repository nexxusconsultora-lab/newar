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
.e10-card{background:var(--raised);border:1px solid var(--line);padding:.9rem 1rem;border-radius:2px}
.e10-card h4{margin:.15rem 0 .4rem;font-size:1rem}
.e10-subnav{display:flex;flex-wrap:wrap;gap:.4rem;margin:.5rem 0 1rem}
.e10-badge{display:inline-block;font-size:.72rem;font-weight:600;padding:.1rem .45rem;border:1px solid var(--line);background:var(--paper);border-radius:2px;margin-right:.25rem}
.e10-badge.reg{border-color:var(--pos);color:var(--pos)}
.e10-badge.ctr{border-color:var(--indigo);color:var(--indigo)}
.e10-badge.ins{border-color:var(--clay);color:var(--clay)}
.e10-badge.per{border-color:var(--soft);color:var(--soft)}
.e10-tl{border-left:2px solid var(--line);margin:.75rem 0;padding-left:1rem}
.e10-tl-it{position:relative;background:var(--raised);border:1px solid var(--line);padding:.65rem .85rem;margin-bottom:.6rem;border-radius:2px}
.e10-tl-it::before{content:'';position:absolute;left:-1.38rem;top:.85rem;width:.55rem;height:.55rem;border-radius:50%;background:var(--clay);border:2px solid var(--paper)}
.e10-cmp-wrap{overflow-x:auto;margin:.8rem 0}
.e10-cmp{width:100%;border-collapse:collapse;font-size:.86rem;background:var(--raised)}
.e10-cmp th,.e10-cmp td{border:1px solid var(--line);padding:.55rem .7rem;text-align:left;vertical-align:top;min-width:12rem}
.e10-cmp th{background:var(--paper);font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;color:var(--soft);min-width:9rem}
.e10-doc-box{background:var(--raised);border:1px solid var(--ink);padding:1rem 1.15rem;margin:.8rem 0;border-radius:2px}
.e10-doc-tb{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;padding:.55rem .75rem;background:var(--paper);border:1px solid var(--line);margin:.6rem 0}
.e10-doc-sec{background:var(--paper);border:1px solid var(--line);padding:.8rem .95rem;margin:.55rem 0;border-radius:2px;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere}
.e10-doc-sec mark{background:#f5d565;color:#111;padding:0 .12rem;border-radius:2px}
.e10-btn{font:inherit;font-size:.8rem;padding:.3rem .65rem;border:1px solid var(--ink);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:2px;display:inline-flex;align-items:center;gap:.3rem;text-decoration:none}
.e10-btn[hidden]{display:none!important}
.e10-btn:hover{border-color:var(--clay);background:var(--raised)}
.e10-btn.on{background:var(--indigo);color:var(--onind);border-color:var(--indigo)}
.e10-chip-row{display:flex;flex-wrap:wrap;gap:.35rem;margin:.45rem 0}
.e10-snippet{font-size:.82rem;color:var(--soft);background:var(--paper);border-left:2px solid var(--clay);padding:.25rem .55rem;margin:.35rem 0 0;overflow-wrap:anywhere}
.e10-stmt{background:var(--raised);border:1px solid var(--line);padding:.75rem .9rem;margin:.55rem 0;border-radius:2px}
.e10-quote{margin:.4rem 0;padding:.45rem .75rem;border-left:3px solid var(--clay);background:var(--paper);font-style:italic;font-size:.96rem}
.e10-quote.warn{border-left-color:var(--neg)}
.e10-cmp-pair{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:.65rem;margin:.5rem 0}
.e10-cmp-col{background:var(--paper);border:1px solid var(--line);padding:.55rem .7rem;border-radius:2px}
.e10-ep-confirmado{border-color:var(--pos);color:var(--pos)}
.e10-ep-preliminar{border-color:var(--indigo);color:var(--indigo)}
.e10-ep-posible_relacion{border-color:var(--clay);color:var(--clay)}
.e10-ep-pendiente_verificacion{border-color:var(--neg);color:var(--negtx)}
.e10-graph-wrap{background:var(--raised);border:1px solid var(--line);border-radius:2px;padding:.75rem;margin:.75rem 0;overflow:hidden}
.e10-graph-svg{width:100%;height:auto;max-height:520px;display:block;background:var(--paper);border:1px solid var(--line)}
.e10-dos-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:.85rem;margin:.75rem 0}
.e10-dos-card{background:var(--raised);border:1px solid var(--line);padding:.85rem 1rem;border-radius:2px}
.e10-dos-card h4{margin:0 0 .45rem;font-size:.98rem}
.e10-dos-list{max-height:18rem;overflow-y:auto;margin:.4rem 0}
@media(max-width:640px){
  .e10-doc-box{padding:.8rem .85rem}
  .e10-tl{padding-left:.75rem}
  .e10-tl-it::before{left:-1.12rem}
}
@media print{
  .e10-btn,.e10-chip-row,.e10-subnav,.e10-doc-tb,#e10-onboarding{display:none!important}
  .e10-doc-box,.e10-dos-card{border-color:#000!important;box-shadow:none!important}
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
  }
  if (typeof NEEDS !== 'undefined') {
    NEEDS.licitaciones = ['fidx', 'tdoc', 'of', 'ofa', 'sck', 'obr', 'con', 'conw', 'en'];
    NEEDS.licitacion = NEEDS.licitaciones;
    NEEDS.organizaciones = ['fidx', 'tdoc', 'of', 'ofa', 'con', 'conw', 'en', 'bcra', 'sck', 'obr'];
    NEEDS.organizacion = NEEDS.organizaciones;
    NEEDS.comparar = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elres', 'con', 'conw', 'en', 'pod', 'aut', 'sck', 'obr'];
    NEEDS.documento = ['fidx', 'tdoc', 'of', 'ofa', 'odd'];
    NEEDS.instituciones = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'jud', 'aut', 'pod', 'nomst', 'conc26'];
    NEEDS.radar = ['of', 'ofa', 'odd', 'ev', 'elec', 'elnot', 'ofst', 'nomst', 'autst', 'pod', 'oddst'];
    NEEDS.grafo = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elnot', 'jud', 'aut', 'sck', 'obr', 'con', 'conw', 'en', 'cnx'];
    NEEDS.sesiones = Array.from(new Set((NEEDS.sesiones || []).concat(['odd', 'oddst', 'fidx', 'tdoc'])));
    NEEDS.ejecutivo = Array.from(new Set((NEEDS.ejecutivo || []).concat(['cur', 'pod', 'nomst', 'fidx'])));
    NEEDS.legislativo = Array.from(new Set((NEEDS.legislativo || []).concat(['cur', 'aut', 'autst', 'pod', 'conc26', 'nomst', 'odd'])));
    NEEDS.judicial = Array.from(new Set((NEEDS.judicial || []).concat(['jud', 'aut', 'pod', 'nomst'])));
    NEEDS.elecciones = Array.from(new Set((NEEDS.elecciones || []).concat(['elec', 'elres', 'elnot', 'obr'])));
    NEEDS.buscar = Array.from(new Set((NEEDS.buscar || []).concat(['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'jud', 'aut', 'elec', 'elnot', 'con', 'conw', 'en', 'sck', 'obr', 'bcra', 'ind', 'news'])));
    NEEDS.persona = Array.from(new Set((NEEDS.persona || []).concat(['ofa', 'odd', 'ev', 'jud', 'aut', 'elec', 'elnot', 'fidx', 'tdoc', 'sck', 'obr', 'cnx'])));
    NEEDS.inicio = Array.from(new Set((NEEDS.inicio || []).concat(['dos', 'ofa', 'odd', 'elec', 'elres', 'elnot', 'tdoc', 'fidx', 'pod', 'nomst', 'ofst', 'autst', 'oddst', 'sck', 'obr', 'bcra'])));
    NEEDS.mapa = Array.from(new Set((NEEDS.mapa || []).concat(['of', 'ofa', 'elec', 'jud', 'obr', 'sck', 'fidx'])));
    NEEDS.trazabilidad = Array.from(new Set((NEEDS.trazabilidad || []).concat(['ofa'])));
    NEEDS.oficiales = Array.from(new Set((NEEDS.oficiales || []).concat(['ofa'])));
    NEEDS.calidad = Array.from(new Set((NEEDS.calidad || []).concat(['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'pod', 'aut', 'nomst', 'ofst', 'autst', 'oddst', 'ind'])));
    NEEDS.casos = Array.from(new Set((NEEDS.casos || []).concat(['of', 'ofa', 'odd', 'ev', 'con', 'conw', 'elec', 'elres', 'fidx', 'tdoc', 'sck', 'obr', 'pod', 'aut', 'jud'])));
    NEEDS.informes = ['cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'ev', 'elec', 'elres', 'elnot', 'jud', 'aut', 'pod', 'nomst', 'ofst', 'autst', 'oddst', 'conc26', 'sck', 'obr', 'con', 'conw', 'en', 'news', 'bcra', 'ind', 'dos'];
    NEEDS.seguimientos = NEEDS.informes.slice();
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
  addTab('radar', 'Radar cambios', 'Panorama', 'inicio');
  addTab('instituciones', 'Instituciones', 'Personas y poder', 'ejecutivo');
  addTab('grafo', 'Grafo relacional', 'Personas y poder', 'red');
  addTab('licitaciones', 'Licitaciones', 'Buscar y seguir', 'oficiales');
  addTab('organizaciones', 'Organizaciones', 'Buscar y seguir', 'licitaciones');
  addTab('comparar', 'Comparar', 'Personas y poder', 'verificar');
  addTab('documento', 'Documentos', 'Trabajo', 'oficiales');
  addTab('seguimientos', 'Seguimientos', 'Trabajo', 'casos');
  addTab('informes', 'Informes', 'Trabajo', 'seguimientos');

  /* ---------- Cachés en memoria (recalculadas solo si cambian los datos fuente) ---------- */
  const CACHE = { proc: null, procK: '', org: null, orgK: '', doc: null, docK: '' };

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
    obrasSalta: S.obr,
    bcraOficial: S.bcra,
    indecSalta: S.ind,
    consultoras: S.con,
    consultorasNews: S.conw,
    encuestas: S.en,
    noticias: S.news || [],
    documentCatalog: getDocCat(),
    procurementIndex: getProc(),
    organizationsIndex: getOrgs()
  });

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

  /* ---------- 7) MAPA TERRITORIAL: ENLACES MUNICIPALES REALES (autoridades, licitaciones, docs) ---------- */
  const origMapa2 = V.mapa;
  V.mapa = function (id, id2) {
    const html = origMapa2.apply(this, arguments);
    const sel = typeof MAPA !== 'undefined' ? MAPA.sel : '';
    if (!sel) return html;

    const munis = window.NewarTrazabilidad ? window.NewarTrazabilidad.getMunis() : CORE.groupMunicipalitiesByDepto(S.fidx);
    const list = munis.byDepto[CORE.normDeptoKey(sel)] || [];
    if (!list.length) return html;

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
    </section>`;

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

  const getPerfilUso = () => {
    try {
      const v = localStorage.getItem(DOS_PROFILE_KEY);
      return ['NEWAR Ciudadano', 'NEWAR Professional', 'NEWAR Enterprise'].includes(v) ? v : 'NEWAR Professional';
    } catch (_) { return 'NEWAR Professional'; }
  };
  const setPerfilUso = val => {
    if (!['NEWAR Ciudadano', 'NEWAR Professional', 'NEWAR Enterprise'].includes(val)) return getPerfilUso();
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
    }, 0);

    const block = `<section id="e10-dossiers-pro" class="traz-sec" aria-label="Dossiers de Investigación Profesional"></section>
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

        const detailHtml = cur ? `<div class="e10-dos-card" style="margin-top:.75rem">
          <div class="traz-ficha-head">
            <div>
              <div class="meta">
                <span class="tag ${cur.estado === 'activo' ? 'vigente' : (cur.estado === 'pausado' ? 'warnc' : 'negativo')}">${hEsc(cur.estado.toUpperCase())}</span>
                <span class="tag ind">${hEsc(FOLLOW_TYPE_LABELS[cur.tipo] || cur.tipo)}</span>
                <code>${hEsc(cur.id)}</code>
              </div>
              <h3 class="sh" style="margin:.3rem 0">${hEsc(cur.nombre)}</h3>
              <div class="meta"><b>Creado:</b> ${hEsc(fmtFecha(cur.fecha_creacion))} · <b>Última revisión:</b> ${hEsc(fmtFecha(cur.ultima_revision))} · <b>Última act. datos:</b> ${hEsc(fmtFecha(cur.ultima_actualizacion_disponible) || 'Al crear')}</div>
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

  /* ---------- 8B) GENERADOR DE INFORMES PROFESIONALES A–E + DOSSIER + BRIEFING (#/informes) ---------- */
  V.informes = spec => {
    if (spec && spec.includes(':')) {
      const col = spec.indexOf(':');
      const k = spec.slice(0, col);
      const t = decodeURIComponent(spec.slice(col + 1));
      if (['institucional', 'persona', 'legislativo', 'economico', 'electoral', 'dossier', 'briefing'].includes(k)) {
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

    const targetChoices = () => {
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
    if (INFORMES_ST.kind === 'dossier' && !dosList.some(d => d.id === INFORMES_ST.target) && dosList.length) {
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

    if (INFORMES_ST.kind === 'briefing') {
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
      'NEWAR Professional': 'Investigación aplicada para consultores, periodistas, abogados y legisladores: incluye dossiers, trazabilidad y entregables A–E + briefings completos.',
      'NEWAR Enterprise': 'Seguimiento institucional ampliado: auditoría cruzada de carteras de organismos, radar temático y anexos metodológicos completos.'
    };

    setTimeout(() => {
      const kEl = Q('#inf-kind'), tEl = Q('#inf-target'), pEl = Q('#inf-perfil'), eEl = Q('#inf-esc-json');
      const d1El = Q('#inf-bf-d1'), d2El = Q('#inf-bf-d2');
      const mdBtn = Q('#inf-dl-md'), jsBtn = Q('#inf-dl-json'), prBtn = Q('#inf-print'), svBtn = Q('#inf-save-dos');
      if (kEl) kEl.addEventListener('change', () => { INFORMES_ST.kind = kEl.value; INFORMES_ST.target = ''; location.hash = '#/informes/' + encodeURIComponent(INFORMES_ST.kind) + ':'; route(); });
      if (tEl) tEl.addEventListener('change', () => { INFORMES_ST.target = tEl.value; location.hash = '#/informes/' + encodeURIComponent(INFORMES_ST.kind) + ':' + encodeURIComponent(INFORMES_ST.target); route(); });
      if (pEl) pEl.addEventListener('change', () => { setPerfilUso(pEl.value); route(); });
      if (eEl) eEl.addEventListener('change', () => { INFORMES_ST.escenarioRaw = eEl.value; route(); });
      if (d1El) d1El.addEventListener('change', () => { INFORMES_ST.desde = d1El.value; route(); });
      if (d2El) d2El.addEventListener('change', () => { INFORMES_ST.hasta = d2El.value; route(); });
      if (mdBtn) {
        if (briefObj) mdBtn.addEventListener('click', () => dlBlob('briefing-estrategico-newar.md', CORE.briefingToMarkdown(briefObj), 'text/markdown;charset=utf-8'));
        else if (rep) mdBtn.addEventListener('click', () => dlBlob(`informe-${INFORMES_ST.kind}.md`, CORE.reportToMarkdown(rep), 'text/markdown;charset=utf-8'));
      }
      if (jsBtn) {
        if (briefObj) jsBtn.addEventListener('click', () => dlBlob('briefing-estrategico-newar.json', JSON.stringify(briefObj, null, 2), 'application/json;charset=utf-8'));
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
    if (briefObj) {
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
        </select>
        <select id="inf-target" aria-label="Entidad o ámbito del informe" style="flex:1;min-width:14rem">
          ${choices.map(c => `<option value="${hEsc(c.id)}"${INFORMES_ST.target === c.id ? ' selected' : ''}>${hEsc(c.label)}</option>`).join('')}
        </select>
        <select id="inf-perfil" aria-label="Perfil de producto">
          <option value="NEWAR Ciudadano"${perfilUso === 'NEWAR Ciudadano' ? ' selected' : ''}>Perfil: NEWAR Ciudadano</option>
          <option value="NEWAR Professional"${perfilUso === 'NEWAR Professional' ? ' selected' : ''}>Perfil: NEWAR Professional</option>
          <option value="NEWAR Enterprise"${perfilUso === 'NEWAR Enterprise' ? ' selected' : ''}>Perfil: NEWAR Enterprise</option>
        </select>
      </div>
      ${INFORMES_ST.kind === 'briefing' ? `<div class="ctl"><label class="meta">Desde <input type="date" id="inf-bf-d1" value="${hEsc(INFORMES_ST.desde)}"></label><label class="meta">Hasta <input type="date" id="inf-bf-d2" value="${hEsc(INFORMES_ST.hasta)}"></label></div>` : ''}
      <p class="note"><b>${hEsc(perfilUso)} (plataforma abierta integrada, sin suscripciones ni pagos):</b> ${hEsc(perfilNotes[perfilUso] || '')}</p>
      ${INFORMES_ST.kind === 'electoral' ? `<details style="margin:.5rem 0"><summary><b>Configurar escenario matemático D'Hondt opcional para Anexo (no es predicción)</b></summary><textarea id="inf-esc-json" rows="5" style="width:100%;font:.8rem monospace;margin-top:.35rem">${hEsc(INFORMES_ST.escenarioRaw)}</textarea></details>` : ''}
      <div class="e10-chip-row">
        <button type="button" class="e10-btn on" id="inf-dl-md">⭳ Descargar Markdown (.md)</button>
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
    const quickBar = `<a class="pill" href="#/seguimientos">Seguimientos estratégicos</a> <a class="pill" href="#/casos">Espacio de Dossiers</a> <a class="pill" href="#/informes">Informes profesionales</a> <a class="pill" href="#/inteligencia/investigar">Investigar con fuentes</a> <a class="pill" href="#/instituciones">Instituciones</a> <a class="pill" href="#/radar">Radar de cambios</a> <a class="pill" href="#/grafo">Grafo verificable</a> <a class="pill" href="#/licitaciones">Licitaciones</a> <a class="pill" href="#/organizaciones">Organizaciones y consultoras</a> <a class="pill" href="#/comparar/temporal:autoridades">Comparador temporal</a> <a class="pill" href="#/elecciones">Elecciones</a> <a class="pill" href="#/elecciones/escenarios">Escenarios D’Hondt</a> <a class="pill" href="#/judicial">Judicial</a> <a class="pill" href="#/documento">Visor documental</a> <a class="pill" href="#/trazabilidad">Trazabilidad</a> `;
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
          <a class="e10-btn on" href="#/seguimientos">🧭 Seguimientos</a>
          <a class="e10-btn" href="#/casos">+ Dossiers</a>
          <a class="e10-btn" href="#/informes/briefing:general">📄 Briefing de novedades</a>
          <button type="button" class="e10-btn" id="cmd-dl-bundle">⭳ Respaldo JSON</button>
        </div>
      </div>
      ${ONBOARDING_HTML}
      <div id="e10-cmd-nov"></div>
      <div id="e10-cmd-dash"></div>
      <div id="e10-cmd-radar"></div>
      <div id="e10-cmd-alerts"></div>
      <div id="e10-cmd-body"><p class="note" role="status">Cargando cruces del Centro de Comando…</p></div>
    </section>`;

    const areasAnchor = '<h2 class="sec">Explorá por área</h2>';
    if (html.includes(areasAnchor)) {
      html = html.replace(areasAnchor, cmdShell + areasAnchor);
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
      need('dos', 'of', 'ofa', 'odd', 'elec', 'elres', 'elnot', 'tdoc', 'fidx', 'sck', 'obr', 'bcra', 'ev', 'pod', 'ofst', 'nomst', 'autst', 'oddst').then(paintCommandCenter).catch(paintCommandCenter);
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
      <div id="e10-rad-list"></div>`;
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
      <h3 class="sh">Aristas verificables registradas (${graph.edges.length})</h3>
      <div id="e10-grf-edges"></div>`;
  };

  /* ---------- 14) AUDITORÍA DE CALIDAD Y COMPLETITUD DOCUMENTAL EN V.calidad ---------- */
  const origCalidad10 = V.calidad;
  V.calidad = function () {
    const html = origCalidad10.apply(this, arguments);
    const paintCalidadAudit = () => {
      const el = Q('#e10-calidad-audit');
      if (!el || typeof CORE.auditDataQuality !== 'function') return;
      const au = CORE.auditDataQuality(buildCoreDatasets(), getTrace());
      const rh = au.resumen_hallazgos || {};
      const ic = au.indice_completitud_documental || {};
      const det = au.detalles || {};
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
      </section>`;
    };
    setTimeout(() => {
      need('cur', 'fidx', 'tdoc', 'of', 'ofa', 'odd', 'pod', 'aut', 'nomst', 'ofst', 'autst', 'oddst', 'ind').then(paintCalidadAudit).catch(paintCalidadAudit);
    }, 0);
    return html + '<div id="e10-calidad-audit"><p class="note" role="status">Ejecutando auditoría técnica de calidad y brechas…</p></div>';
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
    getStorageHealth
  };
})();
