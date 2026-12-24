/* ===== NEWAR · Macro 11 — Pantalla de Clasificación Universal y Catálogo (#/clasificacion) =====
   Renderiza V.clasificacion usando window.NewarClasificacionCore.
   Muestra las 6 dimensiones ortogonales, los estados epistémicos independientes y el
   inventario completo de rutas, pantallas, herramientas, filtros, salidas y entornos. */
(function () {
  'use strict';
  if (typeof V === 'undefined') return;

  var CL_STATE = {
    q: '',
    cat: '',
    nat: '',
    ter: '',
    top: '',
    act: '',
    epi: '',
    env: '',
    st: ''
  };

  function optList(items, selected, placeholder) {
    return '<option value="">' + esc(placeholder) + '</option>' + items.map(function (it) {
      var val = typeof it === 'string' ? it : it.id;
      var lbl = typeof it === 'string' ? it : it.label;
      return '<option value="' + esc(val) + '"' + (selected === val ? ' selected' : '') + '>' + esc(lbl) + '</option>';
    }).join('');
  }

  function mapLabel(list, id) {
    var f = list.find(function (x) { return x.id === id; });
    return f ? f.label : id;
  }

  function statusTag(st) {
    var cls = st === 'implementado' ? 'vigente' : (st === 'parcial' ? 'warnc' : 'no-vigente');
    return '<span class="tag ' + cls + '">' + esc(st) + '</span>';
  }

  function paintClasificacion() {
    var core = window.NewarClasificacionCore;
    var root = document.getElementById('clf-root');
    if (!root || !core) return;

    var list = core.searchCatalog({
      q: CL_STATE.q,
      functional_category: CL_STATE.cat,
      content_nature: CL_STATE.nat,
      territory: CL_STATE.ter,
      topic: CL_STATE.top,
      actor_type: CL_STATE.act,
      epistemic_default: CL_STATE.epi,
      availability: CL_STATE.env,
      status: CL_STATE.st
    });

    var cnt = document.getElementById('clf-count');
    if (cnt) {
      cnt.textContent = list.length + ' de ' + core.PLATFORM_CATALOG.length + ' módulos, subrutas y herramientas registradas';
    }

    if (!list.length) {
      root.innerHTML = '<p class="empty">Ningún elemento coincide con esa combinación de filtros. Probá limpiar uno o más ejes.</p>';
      return;
    }

    root.innerHTML = list.map(function (item) {
      var catLbl = mapLabel(core.FUNCTIONAL_CATEGORIES, item.functional_category);
      var epiLbl = mapLabel(core.EPISTEMIC_STATES, item.epistemic_default);
      var terPills = item.territories.map(function (t) { return '<span class="pill">' + esc(mapLabel(core.TERRITORY_LEVELS, t)) + '</span>'; }).join('');
      var topPills = item.topics.map(function (t) { return '<span class="pill">' + esc(mapLabel(core.TOPICS, t)) + '</span>'; }).join('');
      var natPills = item.content_natures.map(function (n) { return '<span class="pill">' + esc(mapLabel(core.CONTENT_NATURES, n)) + '</span>'; }).join('');
      var envPills = item.availability.map(function (e) { return '<span class="tag ind">' + esc(e) + '</span>'; }).join(' ');
      var flt = item.filters && item.filters.length ? '<div class="meta"><b>Filtros:</b> ' + esc(item.filters.join(' · ')) + '</div>' : '';
      var out = item.outputs && item.outputs.length ? '<div class="meta"><b>Salidas:</b> ' + esc(item.outputs.join(' · ')) + '</div>' : '';
      var nts = item.notes ? '<div class="meta">' + esc(item.notes) + '</div>' : '';
      return '<article class="art" style="display:block">'
        + '<div class="meta">' + statusTag(item.status) + ' ' + envPills + ' <span class="tag">' + esc(catLbl) + '</span> <span class="tag">Epistémico base: ' + esc(epiLbl) + '</span></div>'
        + '<p class="t"><a href="' + esc(item.route) + '">' + esc(item.title) + '</a> <code style="font-size:.82rem">' + esc(item.route) + '</code></p>'
        + '<div class="meta"><b>Subcategoría:</b> ' + esc(item.subcategory) + '</div>'
        + flt + out + nts
        + '<div style="margin-top:.35rem">' + natPills + terPills + topPills + '</div>'
        + '</article>';
    }).join('');
  }

  V.clasificacion = function () {
    var core = window.NewarClasificacionCore;
    if (!core) {
      return '<h2 class="sec">Clasificación Universal de NEWAR</h2><p class="warn">No se cargó el motor de clasificación (<code>clasificacion_core.js</code>).</p>';
    }
    var sum = core.summarizeCatalog();

    setTimeout(function () {
      var mapBind = [
        ['clf-q', 'q', 'input'],
        ['clf-cat', 'cat', 'change'],
        ['clf-nat', 'nat', 'change'],
        ['clf-ter', 'ter', 'change'],
        ['clf-top', 'top', 'change'],
        ['clf-act', 'act', 'change'],
        ['clf-epi', 'epi', 'change'],
        ['clf-env', 'env', 'change'],
        ['clf-st', 'st', 'change']
      ];
      mapBind.forEach(function (b) {
        var el = document.getElementById(b[0]);
        if (!el) return;
        el.value = CL_STATE[b[1]];
        el.addEventListener(b[2], function () {
          CL_STATE[b[1]] = el.value;
          paintClasificacion();
        });
      });
      var clr = document.getElementById('clf-clear');
      if (clr) {
        clr.onclick = function () {
          Object.keys(CL_STATE).forEach(function (k) { CL_STATE[k] = ''; });
          mapBind.forEach(function (b) {
            var el = document.getElementById(b[0]);
            if (el) el.value = '';
          });
          paintClasificacion();
        };
      }
      paintClasificacion();
    }, 0);

    var catCards = core.FUNCTIONAL_CATEGORIES.map(function (c) {
      return '<div class="card"><div class="n">' + esc(String(sum.by_functional_category[c.id] || 0)) + '</div><div class="l"><b>' + esc(c.label) + '</b><br>' + esc(c.description) + '</div></div>';
    }).join('');

    var epiTable = core.EPISTEMIC_STATES.map(function (e) {
      return '<div class="row2"><div><div class="nm">' + esc(e.label) + ' <code>' + esc(e.id) + '</code></div><div class="meta">' + esc(e.description) + '</div></div></div>';
    }).join('');

    var tCore = window.NewarTemporalCore;
    var canonicalStates = (tCore && tCore.EPISTEMIC_STATES) ? Object.values(tCore.EPISTEMIC_STATES) : [];
    var canonicalHtml = canonicalStates.length
      ? '<p class="note" style="margin:.6rem 0"><b>Estados epistémicos canónicos en piezas y trazabilidad (' + canonicalStates.length + '):</b> ' + canonicalStates.map(function (s) {
          return '<span class="tag">' + esc(s.label) + '</span>';
        }).join(' ') + '</p>'
      : '';

    return '<h2 class="sec">Clasificación Universal de NEWAR</h2>'
      + '<p class="lede">Arquitectura taxonómica ortogonal de toda la plataforma. Separa <b>categoría funcional</b>, <b>naturaleza del contenido</b>, <b>ámbito territorial</b>, <b>tema</b>, <b>tipo de actor</b>, <b>estado epistémico</b> (hecho documentado, declaración, reporte periodístico, indicador oficial, estimación de consultora, hipótesis/señal o sin dato), <b>entorno</b> y <b>estado real de implementación</b> sin mezclar dimensiones.</p>'
      + '<div class="news">'
      + '<div class="box"><b>' + esc(String(sum.total_entries)) + '</b><span>Rutas y herramientas catalogadas</span></div>'
      + '<div class="box"><b>' + esc(String(sum.dimensions.functional_categories)) + '</b><span>Categorías funcionales</span></div>'
      + '<div class="box"><b>' + esc(String(sum.dimensions.content_natures)) + '</b><span>Tipos de contenido</span></div>'
      + '<div class="box"><b>' + esc(String(sum.dimensions.topics)) + '</b><span>Temas transversales</span></div>'
      + '<div class="box"><b>' + esc(String(canonicalStates.length || sum.dimensions.epistemic_states)) + '</b><span>Estados epistémicos canónicos</span></div>'
      + '<div class="box"><b>' + esc(String(sum.by_status.implementado || 0)) + '</b><span>Implementadas activas</span></div>'
      + '</div>'
      + '<h3 class="sh">Categorías funcionales</h3><div class="grid">' + catCards + '</div>'
      + '<h3 class="sh">Explorar catálogo completo de pantallas, submenús y herramientas</h3>'
      + '<div class="ctl">'
      + '<input type="search" id="clf-q" placeholder="Buscar ruta, herramienta, filtro o salida…" aria-label="Buscar en catálogo de clasificación" autocomplete="off">'
      + '<select id="clf-cat" aria-label="Categoría funcional">' + optList(core.FUNCTIONAL_CATEGORIES, CL_STATE.cat, 'Todas las categorías') + '</select>'
      + '<select id="clf-nat" aria-label="Naturaleza del contenido">' + optList(core.CONTENT_NATURES, CL_STATE.nat, 'Toda naturaleza') + '</select>'
      + '<select id="clf-ter" aria-label="Ámbito territorial">' + optList(core.TERRITORY_LEVELS, CL_STATE.ter, 'Todo territorio') + '</select>'
      + '<select id="clf-top" aria-label="Tema">' + optList(core.TOPICS, CL_STATE.top, 'Todos los temas') + '</select>'
      + '<select id="clf-act" aria-label="Tipo de actor">' + optList(core.ACTOR_TYPES, CL_STATE.act, 'Todos los actores') + '</select>'
      + '<select id="clf-epi" aria-label="Estado epistémico">' + optList(core.EPISTEMIC_STATES, CL_STATE.epi, 'Todos los estados epistémicos') + '</select>'
      + '<select id="clf-env" aria-label="Entorno">' + optList([{ id: 'public', label: 'NEWAR PUBLIC' }, { id: 'clientes', label: 'NEWAR CLIENTES' }, { id: 'owner', label: 'NEWAR OWNER' }], CL_STATE.env, 'Todos los entornos') + '</select>'
      + '<select id="clf-st" aria-label="Estado de implementación">' + optList(core.STATUS_TYPES, CL_STATE.st, 'Todo estado') + '</select>'
      + '<button type="button" id="clf-clear">Limpiar</button>'
      + '</div>'
      + '<p class="note" id="clf-count" role="status"></p>'
      + '<div id="clf-root"></div>'
      + '<details style="margin-top:1.2rem"><summary><b>Referencia epistémica independiente (' + (canonicalStates.length || 7) + ' estados canónicos · ' + core.EPISTEMIC_STATES.length + ' descriptores de catálogo)</b> — nunca se mezcla con tema ni territorio</summary>' + canonicalHtml + epiTable + '</details>';
  };
})();
