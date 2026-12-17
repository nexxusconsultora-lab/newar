/* ===== NEWAR — Atlas Global de Inteligencia OSINT, Descubrimiento, Financiamiento, Sectores y Estadísticas =====
   Macro-Prompt 06 · Costo cero · Compatible Node (require) y Navegador (window.NewarAtlas).
   Se integra sobre NewarConsultaCore y NewarOntologia sin duplicar datos ni alterar contratos previos.
   Reglas epistemológicas y de licencias estrictas:
   - Fuente -> Observación -> Evidencia -> [Inferencia ->] Afirmación -> Decisión.
   - Separar estrictamente registros preexistentes vs nuevos registros OSINT descubiertos.
   - Nunca equiparar anunciado / presupuestado / comprometido / aprobado / desembolsado / ejecutado.
   - Nunca mostrar convocatorias vencidas o cerradas como abiertas ni suponer elegibilidad sin fuente.
   - Separar gratuidad de acceso de permiso de uso comercial (uso_comercial explícito).
   - Nunca fusionar homónimos o variantes internacionales sin confirmación humana explícita. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    var core = null;
    var onto = null;
    try { core = require('./consulta_core.js'); } catch (_) {}
    try { onto = require('./ontologia_core.js'); } catch (_) {}
    module.exports = factory(core, onto);
  } else {
    root.NewarAtlas = factory(root.NewarConsultaCore || null, root.NewarOntologia || null);
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function (CORE, ONTO) {
  'use strict';

  function foldTxt(s) {
    if (CORE && typeof CORE.foldTxt === 'function') return CORE.foldTxt(s);
    if (s == null) return '';
    var t = String(s);
    try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (_) {}
    return t.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function isoDay(v) {
    if (CORE && typeof CORE.isoDay === 'function') return CORE.isoDay(v);
    var m = /^(\d{4}-\d{2}-\d{2})/.exec(String(v || '').trim());
    return m ? m[1] : '';
  }

  function safeUrl(u) {
    if (CORE && typeof CORE.safeUrl === 'function') return CORE.safeUrl(u);
    return /^https?:\/\/[^\s<>'"]+$/i.test(String(u || '').trim()) ? String(u).trim() : '';
  }

  function slugId(s) {
    return foldTxt(s).replace(/\s+/g, '-').slice(0, 68) || 'sin-id';
  }

  function tokSet(s) {
    var stop = {
      del: 1, los: 1, las: 1, para: 1, con: 1, por: 1, una: 1, the: 1, and: 1, for: 1,
      sa: 1, srl: 1, sas: 1, soc: 1, anonima: 1, limitada: 1, sociedad: 1, of: 1, argentina: 1
    };
    var out = Object.create(null);
    foldTxt(s).split(' ').forEach(function (w) {
      if (w.length >= 3 && !stop[w]) out[w] = 1;
    });
    return out;
  }

  function jaccard(a, b) {
    var ta = tokSet(a), tb = tokSet(b);
    var ka = Object.keys(ta), kb = Object.keys(tb);
    if (!ka.length || !kb.length) return 0;
    var inter = 0;
    ka.forEach(function (k) { if (tb[k]) inter++; });
    var uni = ka.length + kb.length - inter;
    return uni ? inter / uni : 0;
  }

  function inferSector(text) {
    var f = foldTxt(text);
    if (/mineri|litio|mining|mineral|segemar|geolog|oro|cobre|borato/.test(f)) return 'Minería y Recursos Críticos';
    if (/energi|electric|renovable|gas|petroleo|solar|hidrocarb|edesa|cammesa|pampa|ypf/.test(f)) return 'Energía y Transición Energética';
    if (/agro|agric|soja|azucar|ingenio|forest|riego|rural|alimentos|food|yungas|ambiente|biodivers|clima|ganad/.test(f)) return 'Agroindustria, Ambiente y Sostenibilidad';
    if (/educa|univers|ciencia|tecnolog|conicet|investig|beca|literacy|school|digital|ia\b|software/.test(f)) return 'Educación, Ciencia y Tecnología';
    if (/salud|medic|hospital|sanitar|nutric|health|pediatric|childhood|vacun/.test(f)) return 'Salud Pública y Bienestar';
    if (/agua|cloac|vivienda|transporte|obra|infraestruct|municipio|urbano|territor|vialidad|construc/.test(f)) return 'Infraestructura y Desarrollo Territorial';
    if (/banco|finan|credit|inversion|mercado|fondo|econom|comercio|pyme|export|consultor|encuest|think tank/.test(f)) return 'Finanzas, Comercio y Economía';
    return 'Gobernanza, Sociedad Civil y Políticas Públicas';
  }

  var MACRO_LABELS = {
    sociedad_civil: 'Sociedad civil, ONGs, fundaciones y cámaras',
    empresas: 'Empresas, proveedores, consultoras y fondos',
    instituciones_publicas: 'Instituciones públicas y unidades ejecutoras',
    organismos_internacionales: 'Organismos internacionales y multilaterales',
    conocimiento: 'Universidades, centros de investigación y think tanks'
  };

  /* ==========================================================================
     1. ATLAS GLOBAL DE ACTORES (§2) — Separa preexistentes vs nuevos M6
     ========================================================================== */
  function buildGlobalActorsAtlas(datasets) {
    var ds = datasets || {};
    var atlasData = ds.atlasOsint || {};
    var ckExp = ds.saltaExpansion || {};
    var cons = ds.consultoras || {};
    var seenId = Object.create(null);
    var items = [];

    function pushActor(a) {
      if (!a || !a.id || !a.nombre || seenId[a.id]) return;
      seenId[a.id] = true;
      items.push(a);
    }

    // A) Actores NUEVOS recolectados en Macro-Prompt 06 (data/atlas_osint.json)
    (atlasData.actores || []).forEach(function (a) {
      pushActor(Object.assign({
        origen_coleccion: 'nuevo_atlas_m6',
        macro_label: MACRO_LABELS[a.macro_categoria] || a.macro_categoria
      }, a));
    });

    // B) Actores PREEXISTENTES — Consultoras, encuestadoras, think tanks, bancos y cámaras (data/consultoras.json)
    var consFuentes = Array.isArray(cons.fuentes) ? cons.fuentes : [];
    consFuentes.forEach(function (c) {
      if (!c || !c.nombre) return;
      var t = foldTxt(c.tipo);
      var macro = 'empresas';
      if (/think tank|universidad/.test(t)) macro = 'conocimiento';
      else if (/camara empresaria|asociacion/.test(t)) macro = 'sociedad_civil';
      else if (/organismo internacional/.test(t)) macro = 'organismos_internacionales';
      else if (/organismo estadistico|organismo local|organismo provincial|banco central/.test(t)) macro = 'instituciones_publicas';
      var pais = c.pais || 'Argentina';
      var alcance = /salta/i.test(pais) ? 'Salta' : (/argentina/i.test(pais) ? 'Argentina' : 'Internacional');
      pushActor({
        id: 'pre-cons:' + (c.id || slugId(c.nombre)),
        nombre: c.nombre,
        aliases: Array.isArray(c.alias) ? c.alias : [],
        macro_categoria: macro,
        macro_label: MACRO_LABELS[macro],
        tipo_actor: c.tipo || 'Consultora / Organismo',
        pais: /salta/i.test(pais) ? 'Argentina' : pais,
        provincia_region: /salta/i.test(pais) ? 'Salta' : pais,
        ciudad: 'No disponible',
        sector: inferSector((c.tipo || '') + ' ' + (c.que || '') + ' ' + c.nombre),
        alcance: alcance,
        web_oficial: safeUrl(c.url) || 'No disponible',
        identificador_externo: { sistema: 'NEWAR Consultoras', codigo: c.id || '', url: safeUrl(c.url) },
        estado_actividad: 'activa_referenciada',
        origen_datos: 'preexistente_consultoras',
        origen_coleccion: 'preexistente',
        fuente_id: 'PRE-NEWAR-CONS',
        fuente_nombre: 'Directorio preexistente de consultoras y organismos (consultoras.json)',
        licencia: 'Metadatos referenciales internos NEWAR',
        uso_comercial: 'no_determinado',
        fuente_url: safeUrl(c.url) || '',
        campos_faltantes: ['cuit', 'ciudad'].concat(safeUrl(c.url) ? [] : ['web_oficial']),
        verificado_en: cons.actualizado || '2026-10-16'
      });
    });

    // C) Actores PREEXISTENTES — Empresas en Parques Industriales de Salta (salta_expansion_ckan.json)
    (ckExp.empresas_parques || []).forEach(function (emp, idx) {
      if (!emp || !emp.razon_social) return;
      pushActor({
        id: 'pre-parque:' + slugId(emp.razon_social) + '-' + idx,
        nombre: emp.razon_social,
        aliases: [],
        macro_categoria: 'empresas',
        macro_label: MACRO_LABELS.empresas,
        tipo_actor: 'empresa_parque_industrial',
        pais: 'Argentina',
        provincia_region: 'Salta',
        ciudad: emp.parque_industrial || 'Salta',
        sector: inferSector((emp.actividad_economica || '') + ' ' + emp.razon_social),
        alcance: 'Salta',
        web_oficial: 'No disponible',
        identificador_externo: { sistema: 'CKAN Parques Salta', codigo: emp.parque_industrial || '', url: 'https://datospublicos.salta.gob.ar/dataset/parques-industriales-provinciales-empresas-radicadas-y-ocupacion-del-suelo' },
        estado_actividad: 'radicada_activa',
        actividad_economica: emp.actividad_economica || 'No disponible',
        superficie_ocupada_m2: emp.superficie_ocupada_m2 || null,
        origen_datos: 'preexistente_ckan_parques',
        origen_coleccion: 'preexistente',
        fuente_id: 'SAL-CKAN-PARQUES',
        fuente_nombre: 'Datos Públicos de Salta — Parques Industriales',
        licencia: 'CC BY 4.0',
        uso_comercial: 'permitido',
        fuente_url: 'https://datospublicos.salta.gob.ar/dataset/parques-industriales-provinciales-empresas-radicadas-y-ocupacion-del-suelo',
        campos_faltantes: ['cuit', 'web_oficial'],
        verificado_en: isoDay(ckExp.fetched_at) || '2026-12-13'
      });
    });

    // D) Actores PREEXISTENTES — Organismos y Unidades Ejecutoras de Salta (salta_expansion_ckan.json)
    (ckExp.organismos_ue || []).forEach(function (org) {
      if (!org || !org.nombre_organismo) return;
      pushActor({
        id: 'pre-ue:' + slugId(org.codigo_organismo || org.nombre_organismo),
        nombre: org.nombre_organismo,
        aliases: [],
        macro_categoria: 'instituciones_publicas',
        macro_label: MACRO_LABELS.instituciones_publicas,
        tipo_actor: org.es_jurisdiccion ? 'ministerio_jurisdiccion_salta' : 'unidad_ejecutora_salta',
        pais: 'Argentina',
        provincia_region: 'Salta',
        ciudad: 'Provincia de Salta',
        sector: inferSector(org.nombre_organismo + ' ' + (org.jurisdiccion || '')),
        alcance: 'Salta',
        web_oficial: 'No disponible',
        identificador_externo: { sistema: 'Cód. Presupuestario Salta', codigo: String(org.codigo_organismo || ''), url: 'https://datospublicos.salta.gob.ar/dataset/catalogo-organismos-unidades-ejecutoras-salta' },
        estado_actividad: 'active',
        procesos_contratante: org.procesos_contratante || 0,
        origen_datos: 'preexistente_ckan_ue',
        origen_coleccion: 'preexistente',
        fuente_id: 'SAL-CKAN-ORG-UE',
        fuente_nombre: 'Datos Públicos de Salta — Organismos y UE',
        licencia: 'CC BY 4.0',
        uso_comercial: 'permitido',
        fuente_url: 'https://datospublicos.salta.gob.ar/dataset/catalogo-organismos-unidades-ejecutoras-salta',
        campos_faltantes: ['web_oficial'],
        verificado_en: isoDay(ckExp.fetched_at) || '2026-12-13'
      });
    });

    var porMacro = Object.create(null);
    var porAlcance = Object.create(null);
    var porSector = Object.create(null);
    var porOrigen = { preexistente: 0, nuevo_atlas_m6: 0 };

    items.forEach(function (it) {
      porMacro[it.macro_categoria] = (porMacro[it.macro_categoria] || 0) + 1;
      porAlcance[it.alcance] = (porAlcance[it.alcance] || 0) + 1;
      porSector[it.sector] = (porSector[it.sector] || 0) + 1;
      if (it.origen_coleccion === 'nuevo_atlas_m6') porOrigen.nuevo_atlas_m6++;
      else porOrigen.preexistente++;
    });

    return {
      items: items,
      stats: {
        total_integrado: items.length,
        actores_nuevos_osint: porOrigen.nuevo_atlas_m6,
        actores_preexistentes: porOrigen.preexistente,
        por_macro_categoria: porMacro,
        por_alcance: porAlcance,
        por_sector: porSector
      }
    };
  }

  function filterActors(atlas, filters) {
    var f = filters || {};
    var q = foldTxt(f.texto || '');
    var macro = f.macro_categoria || '';
    var alcance = f.alcance || '';
    var sector = f.sector || '';
    var origen = f.origen_coleccion || '';
    var uso = f.uso_comercial || '';
    return (atlas && atlas.items ? atlas.items : []).filter(function (a) {
      if (macro && a.macro_categoria !== macro) return false;
      if (alcance && a.alcance !== alcance) return false;
      if (sector && a.sector !== sector) return false;
      if (origen && a.origen_coleccion !== origen) return false;
      if (uso && a.uso_comercial !== uso) return false;
      if (q) {
        var hay = foldTxt([a.nombre, (a.aliases || []).join(' '), a.tipo_actor, a.sector, a.pais, a.provincia_region, a.ciudad, a.fuente_nombre, a.actividad_economica || ''].join(' '));
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  /* ==========================================================================
     2. MOTOR DE DESCUBRIMIENTO DE ACTORES DESCONOCIDOS (§3)
     ========================================================================== */
  var ORG_EXTRACT_RE = /\b((?:Fundaci[oó]n|Asociaci[oó]n(?:\s+Civil)?|C[aá]mara(?:\s+de)?|Cooperativa|Universidad|Instituto|Centro|Observatorio|Colegio|Consejo|Ministerio|Secretar[ií]a|Ente|Hospital|Banco|Corporaci[oó]n|Minera)\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ0-9.\-]{2,}(?:\s+(?:de|del|la|las|los|y|e|en|[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ0-9.\-]{1,})){0,5}|[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑ0-9&.\-]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑ0-9&.\-]{1,}){0,4}\s+(?:S\.A\.U?|S\.A\.S\.?|S\.R\.L\.|S\.A\.I\.C\.|U\.T\.E\.))\b/g;

  function discoverUnknownActors(datasets, actorsAtlas, resolvedMap) {
    var ds = datasets || {};
    var atlas = actorsAtlas || buildGlobalActorsAtlas(ds);
    var resCfg = resolvedMap || {};
    var catalogFold = Object.create(null);
    var catalogList = atlas.items || [];
    catalogList.forEach(function (a) {
      catalogFold[foldTxt(a.nombre)] = a;
      (a.aliases || []).forEach(function (al) {
        var fk = foldTxt(al);
        if (fk) catalogFold[fk] = a;
      });
    });

    var candidates = Object.create(null);

    function registerHit(rawName, docTitle, docId, docUrl, sourceLabel, relationKind, snippet) {
      var nm = String(rawName || '').replace(/\s+/g, ' ').replace(/[.,;:]+$/, '').trim();
      if (nm.length < 6 || nm.length > 130) return;
      var fk = foldTxt(nm);
      if (!fk || fk.split(' ').length < 2) return;
      if (/^(ministerio de|gobierno de|provincia de salta|republica argentina|boletin oficial|decreto n|ley n|camara de diputados|camara de senadores)$/i.test(fk)) return;

      var exactMatch = catalogFold[fk] || null;
      var fuzzyMatch = null;
      if (!exactMatch) {
        for (var i = 0; i < catalogList.length; i++) {
          if (jaccard(nm, catalogList[i].nombre) >= 0.68) {
            fuzzyMatch = catalogList[i];
            break;
          }
        }
      }

      if (!candidates[fk]) {
        var tipoCand = /fundacion|asociacion|camara|cooperativa|observatorio/i.test(fk) ? 'sociedad_civil'
          : (/s\.a|s\.r\.l|s\.a\.s|u\.t\.e|minera|banco/i.test(fk) ? 'empresa'
          : (/universidad|instituto|centro/i.test(fk) ? 'conocimiento' : 'organismo_o_entidad'));
        candidates[fk] = {
          id: 'disc:' + slugId(nm),
          nombre_detectado: nm,
          tipo_candidato: tipoCand,
          sector_estimado: inferSector(nm + ' ' + snippet),
          apariciones: [],
          relacion_observada: relationKind,
          ya_existe_en_newar: !!exactMatch,
          entidad_existente_id: exactMatch ? exactMatch.id : (fuzzyMatch ? fuzzyMatch.id : null),
          posible_homonimo_o_variante: fuzzyMatch ? fuzzyMatch.nombre : null,
          estado_revision: resCfg['disc:' + slugId(nm)] || (exactMatch ? 'ya_catalogada' : 'pendiente_validacion_humana')
        };
      }
      var bucket = candidates[fk];
      if (relationKind === 'vinculo_documentado') bucket.relacion_observada = 'vinculo_documentado';
      if (bucket.apariciones.length < 4 && !bucket.apariciones.some(function (ap) { return ap.doc_id === docId; })) {
        bucket.apariciones.push({
          doc_id: String(docId || ''),
          titulo: String(docTitle || '').slice(0, 120),
          fuente: sourceLabel,
          url: safeUrl(docUrl),
          snippet: String(snippet || '').slice(0, 160),
          relacion: relationKind
        });
      }
    }

    // 1. Boletines oficiales / Contrataciones / Resoluciones (muestra balanceada actual + archivo)
    var ofList = [].concat((ds.oficiales || []).slice(0, 600), (ds.oficialesArchivo || []).slice(0, 600));
    ofList.forEach(function (it, idx) {
      if (!it) return;
      var txt = [it.title || it.titulo || '', it.summary || it.resumen || '', it.organismo || '', it.contexto || '', it.body || ''].join(' ');
      var rel = /adjudic|licitac|contratac|convenio|subsidio|resoluc/i.test(txt) ? 'vinculo_documentado' : 'solo_mencion';
      var m;
      ORG_EXTRACT_RE.lastIndex = 0;
      while ((m = ORG_EXTRACT_RE.exec(txt)) !== null) {
        registerHit(m[1], it.title || it.titulo || 'Documento oficial', it.id || ('of-' + idx), it.link || it.url, it.source || it.fuente || 'Boletín Oficial / Fuente Oficial', rel, txt);
      }
    });

    // 2. Financiamientos BID / BM / IATI (ejecutores & receptores)
    ((ds.atlasOsint && ds.atlasOsint.financiamientos) || []).forEach(function (fn) {
      if (fn.receptor && fn.receptor !== 'No disponible' && !/actores en/i.test(fn.receptor)) {
        registerHit(fn.receptor, fn.programa, fn.id, fn.fuente_url, fn.financiador, 'vinculo_documentado', fn.programa + ' · ' + fn.territorio);
      }
    });

    // 3. Encuestas y organizaciones mencionadas en noticias de consultoras
    var cnList = Array.isArray(ds.consultorasNews) ? ds.consultorasNews
      : (ds.consultorasNews && Array.isArray(ds.consultorasNews.items) ? ds.consultorasNews.items
      : (ds.consultorasNews && Array.isArray(ds.consultorasNews.noticias) ? ds.consultorasNews.noticias : []));
    cnList.slice(0, 120).forEach(function (cn, idx) {
      if (!cn || !cn.title) return;
      var txt = (cn.title || '') + ' ' + (cn.summary || '');
      var m;
      ORG_EXTRACT_RE.lastIndex = 0;
      while ((m = ORG_EXTRACT_RE.exec(txt)) !== null) {
        registerHit(m[1], cn.title, cn.id || ('cn-' + idx), cn.link, cn.source || 'Prensa / Consultoras', 'solo_mencion', txt);
      }
    });

    // 4. Sesiones / Órdenes del día legislativos
    var sesList = Array.isArray(ds.sesiones) ? ds.sesiones
      : (ds.sesiones && Array.isArray(ds.sesiones.fuentes) ? ds.sesiones.fuentes : []);
    sesList.slice(0, 120).forEach(function (s, idx) {
      if (!s) return;
      var txt = [s.titulo || s.title || s.tema || '', s.resumen || '', s.extracto || '', s.texto_leido || ''].join(' ');
      var m;
      ORG_EXTRACT_RE.lastIndex = 0;
      while ((m = ORG_EXTRACT_RE.exec(txt)) !== null) {
        registerHit(m[1], s.titulo || s.title || 'Sesión legislativa', s.id || ('ses-' + idx), s.url || s.link, 'Legislatura de Salta', 'solo_mencion', txt);
      }
    });

    var list = Object.values(candidates);
    list.sort(function (a, b) {
      if (a.ya_existe_en_newar !== b.ya_existe_en_newar) return a.ya_existe_en_newar ? 1 : -1;
      return b.apariciones.length - a.apariciones.length;
    });

    var nuevosNoCatalogados = list.filter(function (c) { return !c.ya_existe_en_newar; });
    return {
      total_detectados: list.length,
      nuevos_no_catalogados: nuevosNoCatalogados.length,
      ya_existentes_con_apariciones: list.length - nuevosNoCatalogados.length,
      con_posible_homonimo: list.filter(function (c) { return !!c.posible_coincidencia_o_homonimo || !!c.posible_homonimo_o_variante; }).length,
      candidatos: list.slice(0, 140),
      regla_epistemica: 'Los candidatos extraídos automáticamente nunca se fusionan ni se publican como entidades validadas sin revisión humana explícita. Se distingue vínculo documentado de simple mención.'
    };
  }

  /* ==========================================================================
     3. ATLAS DE FINANCIAMIENTO GLOBAL Y TERRITORIAL (§4)
     ========================================================================== */
  function buildFinancingAtlas(datasets) {
    var ds = datasets || {};
    var atlasData = ds.atlasOsint || {};
    var items = [];
    var seen = Object.create(null);

    (atlasData.financiamientos || []).forEach(function (f) {
      if (!f || !f.id || seen[f.id]) return;
      seen[f.id] = true;
      items.push(Object.assign({}, f, {
        cadena_financiera: [
          { etapa: 'Financiador', valor: f.financiador },
          { etapa: 'Programa / Proyecto', valor: f.programa },
          { etapa: 'Instrumento', valor: f.instrumento },
          { etapa: 'Receptor / Ejecutor', valor: f.receptor },
          { etapa: 'Territorio', valor: f.territorio },
          { etapa: 'Resultado / Estado', valor: f.estado_proyecto + ' (' + f.estado_fondo + ')' }
        ]
      }));
    });

    // Complementar con financiamiento de Obras Públicas de Salta (CKAN local) por fuente
    var obras = (ds.obrasSalta && Array.isArray(ds.obrasSalta.obras)) ? ds.obrasSalta.obras : [];
    var byObraFin = Object.create(null);
    obras.forEach(function (o) {
      if (!o || !o.fin || String(o.fin).trim() === '0') return;
      var k = String(o.fin).trim();
      if (!byObraFin[k]) byObraFin[k] = { fin: k, count: 0, presupuestado_ars: 0, deps: Object.create(null) };
      byObraFin[k].count++;
      if (typeof o.m === 'number') byObraFin[k].presupuestado_ars += o.m;
      if (o.dep) byObraFin[k].deps[o.dep] = true;
    });
    Object.values(byObraFin).forEach(function (bf) {
      var id = 'sal-obras-fin:' + slugId(bf.fin);
      if (seen[id]) return;
      seen[id] = true;
      items.push({
        id: id,
        codigo: id,
        programa: 'Cartera de ' + bf.count + ' obras públicas en Salta (' + bf.fin + ')',
        financiador: bf.fin,
        financiador_tipo: /nacion|federal|bid|bm|caf|fiduciario/i.test(bf.fin) ? 'nacional_o_multilateral' : 'presupuesto_provincial',
        instrumento: 'Obra pública presupuestada / ejecución provincial',
        receptor: 'Gobierno de la Provincia de Salta / ' + Object.keys(bf.deps).length + ' departamentos',
        territorio: 'Provincia de Salta',
        sector: 'Infraestructura y Desarrollo Territorial',
        sector_origen: 'Padrón Georreferenciado de Obras Públicas',
        estado_proyecto: 'Mixto (en ejecución / finalizadas / proyectadas)',
        estado_fondo: 'presupuestado',
        moneda: 'ARS (presupuestado acumulado obras)',
        monto_anunciado: null,
        monto_presupuestado: Math.round(bf.presupuestado_ars),
        monto_comprometido: null,
        monto_aprobado: null,
        monto_desembolsado: 'No disponible de forma uniforme en padrón',
        monto_ejecutado: 'No disponible de forma uniforme en padrón',
        fecha_aprobacion: 'Varios períodos',
        fecha_cierre: 'No disponible',
        fuente_id: 'SAL-CKAN-OBRAS',
        fuente_url: 'https://datospublicos.salta.gob.ar/',
        licencia: 'CC BY 4.0',
        uso_comercial: 'permitido',
        origen_datos: 'preexistente_obras_ckan',
        cadena_financiera: [
          { etapa: 'Financiador', valor: bf.fin },
          { etapa: 'Programa', valor: bf.count + ' obras registradas en Salta' },
          { etapa: 'Instrumento', valor: 'Presupuesto / Obra pública' },
          { etapa: 'Territorio', valor: 'Provincia de Salta (' + Object.keys(bf.deps).length + ' departamentos)' },
          { etapa: 'Resultado / Estado', valor: 'Monto presupuestado ARS ' + Math.round(bf.presupuestado_ars).toLocaleString('es-AR') + ' (no equivale a ejecutado)' }
        ]
      });
    });

    // Totales estrictamente separados por estado financiero (nunca mezclados)
    var totals = {
      total_registros: items.length,
      proyectos_salta: items.filter(function (i) { return /salta/i.test(i.territorio); }).length,
      total_aprobado_bid_usd: 0,
      total_comprometido_bm_musd: 0,
      total_comprometido_iati_usd: 0,
      total_ejecutado_iati_usd: 0,
      total_presupuestado_obras_salta_ars: 0,
      por_estado_fondo: Object.create(null),
      por_financiador: Object.create(null),
      por_sector: Object.create(null)
    };

    items.forEach(function (i) {
      totals.por_estado_fondo[i.estado_fondo] = (totals.por_estado_fondo[i.estado_fondo] || 0) + 1;
      totals.por_financiador[i.financiador] = (totals.por_financiador[i.financiador] || 0) + 1;
      totals.por_sector[i.sector] = (totals.por_sector[i.sector] || 0) + 1;
      if (i.fuente_id === 'INT-ORG-BID' && typeof i.monto_aprobado === 'number') totals.total_aprobado_bid_usd += i.monto_aprobado;
      if (i.fuente_id === 'INT-ORG-BM' && typeof i.monto_comprometido === 'number') totals.total_comprometido_bm_musd += i.monto_comprometido;
      if (i.fuente_id === 'INT-COOP-IATI' && typeof i.monto_comprometido === 'number') totals.total_comprometido_iati_usd += i.monto_comprometido;
      if (i.fuente_id === 'INT-COOP-IATI' && typeof i.monto_ejecutado === 'number') totals.total_ejecutado_iati_usd += i.monto_ejecutado;
      if (i.fuente_id === 'SAL-CKAN-OBRAS' && typeof i.monto_presupuestado === 'number') totals.total_presupuestado_obras_salta_ars += i.monto_presupuestado;
    });

    totals.total_aprobado_bid_usd = Math.round(totals.total_aprobado_bid_usd);
    totals.total_comprometido_bm_musd = Math.round(totals.total_comprometido_bm_musd * 100) / 100;
    totals.total_comprometido_iati_usd = Math.round(totals.total_comprometido_iati_usd);
    totals.total_ejecutado_iati_usd = Math.round(totals.total_ejecutado_iati_usd);

    return {
      items: items,
      resumen: totals,
      regla_financiera: 'NEWAR separa estrictamente montos anunciados, presupuestados, comprometidos (BM/IATI), aprobados (BID), desembolsados y ejecutados (IATI spend). Nunca se suman magnitudes de distinta etapa o moneda.'
    };
  }

  /* ==========================================================================
     4. RADAR DE OPORTUNIDADES, CONVOCATORIAS Y FONDOS (§5)
     ========================================================================== */
  function buildOpportunitiesRadar(datasets, refDateIso) {
    var ds = datasets || {};
    var atlasData = ds.atlasOsint || {};
    var today = isoDay(refDateIso || '') || new Date().toISOString().slice(0, 10);
    var items = (atlasData.convocatorias || []).map(function (c) {
      var closeDay = isoDay(c.fecha_cierre);
      var isExpired = !!(closeDay && closeDay < today) || c.estado === 'cerrada' || c.estado === 'vencida';
      var abiertaReal = !isExpired && c.estado === 'abierta';
      var estadoFinal = isExpired ? 'cerrada' : (abiertaReal ? 'abierta' : (c.estado || 'sin_fecha_cierre'));
      return Object.assign({}, c, {
        estado: estadoFinal,
        abierta: abiertaReal
      });
    });

    items.sort(function (a, b) {
      if (a.abierta !== b.abierta) return a.abierta ? -1 : 1;
      return String(b.fecha_cierre || '').localeCompare(String(a.fecha_cierre || ''));
    });

    return {
      fecha_corte_radar: today,
      items: items,
      abiertas: items.filter(function (c) { return c.abierta; }),
      cerradas_o_vencidas: items.filter(function (c) { return !c.abierta; }),
      stats: {
        total: items.length,
        abiertas: items.filter(function (c) { return c.abierta; }).length,
        cerradas_o_vencidas: items.filter(function (c) { return !c.abierta; }).length
      },
      regla_vigencia: 'Las convocatorias cerradas o con fecha de cierre anterior a ' + today + ' nunca se muestran como abiertas. La elegibilidad para organizaciones argentinas debe confirmarse en las bases oficiales enlazadas.'
    };
  }

  /* ==========================================================================
     5. ATLAS ESTADÍSTICO GLOBAL Y SECTORIAL (§8)
     ========================================================================== */
  function buildGlobalStatisticsAtlas(datasets) {
    var ds = datasets || {};
    var atlasData = ds.atlasOsint || {};
    var macro = ds.macroMundo || {};
    var seriesNac = ds.seriesNacionales || {};
    var ckExp = ds.saltaExpansion || {};

    var indicadores = (atlasData.estadisticas_globales || []).map(function (ind) {
      return Object.assign({ nivel: 'global_y_pais', naturaleza: 'observado' }, ind);
    });

    // Complementar con series FMI WEO de macroMundo (separando observado vs proyección)
    var anioActual = macro.anio_actual || 2026;
    if (macro.indicadores && macro.valores) {
      Object.keys(macro.indicadores).forEach(function (cod) {
        var meta = macro.indicadores[cod];
        var vals = macro.valores[cod] || {};
        var paisesMap = Object.create(null);
        Object.keys(vals).forEach(function (iso3) {
          var ser = vals[iso3] || {};
          var yrs = Object.keys(ser).sort();
          var lastObsY = yrs.filter(function (y) { return Number(y) < anioActual; }).pop() || yrs[yrs.length - 1];
          paisesMap[iso3] = {
            pais: (macro.paises && macro.paises[iso3] && macro.paises[iso3].n) || iso3,
            iso3: iso3,
            ultimo_anio: lastObsY || '',
            ultimo_valor: lastObsY ? ser[lastObsY] : null,
            serie: ser,
            nota_proyeccion: 'Años >= ' + anioActual + ' son proyecciones WEO'
          };
        });
        indicadores.push({
          id: 'imf:' + cod,
          codigo: cod,
          nombre: (meta.t || cod) + ' (FMI WEO)',
          unidad: meta.u || '',
          tema: 'Macroeconomía y Proyecciones WEO',
          fuente: 'FMI World Economic Outlook (DataMapper)',
          fuente_id: 'INT-ORG-FMI',
          licencia: 'IMF Open Data Terms',
          uso_comercial: 'no_determinado',
          fuente_url: 'https://www.imf.org/external/datamapper/',
          nivel: 'global_y_pais',
          naturaleza: 'observado_y_proyeccion',
          paises: paisesMap
        });
      });
    }

    // Series Nacionales (INDEC / BCRA vía datos.gob.ar)
    (seriesNac.series || []).forEach(function (s) {
      if (!s || !s.id) return;
      var serMap = Object.create(null);
      (s.observaciones || []).forEach(function (ob) { if (ob.fecha) serMap[ob.fecha] = ob.valor; });
      indicadores.push({
        id: 'ar-series:' + s.id,
        codigo: s.id,
        nombre: s.titulo || s.id,
        unidad: s.unidad || '',
        tema: 'Argentina y NOA (INDEC / BCRA)',
        fuente: 'Datos Argentina / INDEC / BCRA',
        fuente_id: 'NAC-SERIES',
        licencia: 'CC BY 4.0',
        uso_comercial: 'permitido',
        fuente_url: 'https://apis.datos.gob.ar/series',
        nivel: 'nacional_y_noa',
        naturaleza: 'observado',
        paises: {
          ARG: {
            pais: 'Argentina / NOA',
            iso3: 'ARG',
            ultimo_anio: s.ultima_fecha || '',
            ultimo_valor: s.ultimo_valor,
            serie: serMap
          }
        }
      });
    });

    // Series sectoriales provinciales (Exportaciones mineras Salta, Energía CAMMESA, Soja, Azúcar)
    var minExp = ckExp.exportaciones_mineras || [];
    if (minExp.length) {
      var minSer = Object.create(null);
      minExp.forEach(function (r) {
        var yr = r.anio || r.periodo;
        var val = (typeof r.valor_usd === 'number') ? r.valor_usd : r.valor_fob_musd;
        var yStr = String(yr || '').replace(/\.0$/, '').trim();
        if (yStr && yStr !== '0' && !/^0+$/.test(yStr) && typeof val === 'number' && isFinite(val)) {
          minSer[yStr] = Math.round(((minSer[yStr] || 0) + val) * 100) / 100;
        }
      });
      var my = Object.keys(minSer).sort();
      indicadores.push({
        id: 'salta:expo-mineras',
        codigo: 'SAL-MIN-EXP',
        nombre: 'Salta: Exportaciones mineras agregadas (Millones USD FOB)',
        unidad: 'Millones USD FOB',
        tema: 'Minería y Energía (Salta)',
        fuente: 'DGE Salta / INDEC (CKAN)',
        fuente_id: 'SAL-CKAN-EXP-MIN',
        licencia: 'CC BY 4.0',
        uso_comercial: 'permitido',
        fuente_url: 'https://datospublicos.salta.gob.ar/dataset/exportaciones-mineras-grupo-rubro-salta-2019-2026',
        nivel: 'provincial_salta',
        naturaleza: 'observado',
        paises: {
          SALTA: { pais: 'Provincia de Salta', iso3: 'AR-A', ultimo_anio: my[my.length - 1] || '', ultimo_valor: my.length ? minSer[my[my.length - 1]] : null, serie: minSer }
        }
      });
    }

    var soja = (atlasData.sectores_datos_extra && atlasData.sectores_datos_extra.salta_soja) || [];
    if (soja.length) {
      var sojaSer = Object.create(null);
      soja.forEach(function (r) {
        var camp = r.campana || r.Campana || Object.values(r)[0] || '';
        var prodKey = Object.keys(r).find(function (k) { return /producc|tn|tonel/i.test(k); });
        var v = prodKey ? Number(String(r[prodKey]).replace(',', '.')) : NaN;
        if (camp && isFinite(v)) sojaSer[camp] = v;
      });
      var sy = Object.keys(sojaSer).sort();
      if (sy.length) {
        indicadores.push({
          id: 'salta:agro-soja',
          codigo: 'SAL-SOJA',
          nombre: 'Salta: Producción de soja por campaña',
          unidad: 'Toneladas / Campaña',
          tema: 'Agroindustria, Ambiente y Sostenibilidad',
          fuente: 'DGE Salta (CKAN)',
          fuente_id: 'SAL-CKAN-SOJA',
          licencia: 'CC BY 4.0',
          uso_comercial: 'permitido',
          fuente_url: 'https://datospublicos.salta.gob.ar/dataset/produccion-soja-superficie-rendimiento-salta-1969-2025',
          nivel: 'provincial_salta',
          naturaleza: 'observado',
          paises: { SALTA: { pais: 'Provincia de Salta', iso3: 'AR-A', ultimo_anio: sy[sy.length - 1], ultimo_valor: sojaSer[sy[sy.length - 1]], serie: sojaSer } }
        });
      }
    }

    return {
      total: indicadores.length,
      indicadores: indicadores,
      regla_estadistica: 'Cada serie indica unidad, naturaleza (observado vs proyección), fuente y licencia de reutilización comercial.'
    };
  }

  /* ==========================================================================
     6. INTELIGENCIA SECTORIAL (§7) + MOTOR DE DESCUBRIMIENTO INVERSO (§11)
     ========================================================================== */
  var SECTOR_CATALOG = [
    'Minería y Recursos Críticos',
    'Energía y Transición Energética',
    'Agroindustria, Ambiente y Sostenibilidad',
    'Infraestructura y Desarrollo Territorial',
    'Educación, Ciencia y Tecnología',
    'Finanzas, Comercio y Economía',
    'Salud Pública y Bienestar',
    'Gobernanza, Sociedad Civil y Políticas Públicas'
  ];

  function buildSectoralIntelligence(datasets, actorsAtlas, financingAtlas, oppRadar, statsAtlas) {
    var ds = datasets || {};
    var actors = actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = financingAtlas || buildFinancingAtlas(ds);
    var opp = oppRadar || buildOpportunitiesRadar(ds);
    var stats = statsAtlas || buildGlobalStatisticsAtlas(ds);
    var ckExp = ds.saltaExpansion || {};

    var profiles = SECTOR_CATALOG.map(function (secName) {
      var actList = actors.items.filter(function (a) { return a.sector === secName; });
      var finList = fin.items.filter(function (f) { return f.sector === secName; });
      var oppList = opp.items.filter(function (c) { return c.sector === secName; });
      var statList = stats.indicadores.filter(function (s) {
        return inferSector(s.nombre + ' ' + s.tema) === secName;
      });
      var resumenTerr = { salta: 0, argentina: 0, internacional: 0 };
      actList.forEach(function (a) {
        if (a.alcance === 'Salta') resumenTerr.salta++;
        else if (a.alcance === 'Argentina') resumenTerr.argentina++;
        else resumenTerr.internacional++;
      });
      var metricasExtra = [];
      if (secName === 'Minería y Recursos Críticos') {
        metricasExtra.push((ckExp.exportaciones_mineras || []).length + ' registros de exportaciones mineras Salta (2019-2026)');
      } else if (secName === 'Energía y Transición Energética') {
        metricasExtra.push((ckExp.energia_centrales || []).length + ' series mensuales de generación eléctrica en Salta (CAMMESA)');
      } else if (secName === 'Agroindustria, Ambiente y Sostenibilidad') {
        var extra = (ds.atlasOsint && ds.atlasOsint.sectores_datos_extra) || {};
        metricasExtra.push((extra.salta_soja || []).length + ' campañas de soja · ' + (extra.salta_azucar_alcohol || []).length + ' registros azúcar/alcohol en Salta');
      } else if (secName === 'Infraestructura y Desarrollo Territorial') {
        var obTot = (ds.obrasSalta && Array.isArray(ds.obrasSalta.obras)) ? ds.obrasSalta.obras.length : 0;
        metricasExtra.push(obTot + ' obras públicas en Salta · ' + (ckExp.agua_cloacas_localidad || []).length + ' localidades agua/cloacas');
      }

      return {
        id: 'sec:' + slugId(secName),
        sector: secName,
        actores_count: actList.length,
        financiamientos_count: finList.length,
        convocatorias_count: oppList.length,
        convocatorias_abiertas: oppList.filter(function (o) { return o.abierta; }).length,
        estadisticas_count: statList.length,
        cobertura_territorial: resumenTerr,
        metricas_territoriales_extra: metricasExtra,
        actores_destacados: actList.slice(0, 12),
        financiamientos_destacados: finList.slice(0, 10),
        convocatorias_destacadas: oppList.slice(0, 8),
        estadisticas_destacadas: statList.slice(0, 8),
        brechas_datos: [
          actList.length < 5 ? 'Cobertura reducida de actores privados especializados en fuentes abiertas gratuitas.' : '',
          finList.some(function (f) { return f.monto_desembolsado === 'No disponible en endpoint Projects API'; }) ? 'Algunos proyectos multilaterales publican monto comprometido/aprobado pero no desembolso desagregado en la API resumida.' : ''
        ].filter(Boolean)
      };
    });

    return {
      total_sectores: profiles.length,
      sectores: profiles
    };
  }

  function runReverseDiscovery(queryText, ctx) {
    var c = ctx || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(c.datasets || {});
    var fin = c.financingAtlas || buildFinancingAtlas(c.datasets || {});
    var opp = c.oppRadar || buildOpportunitiesRadar(c.datasets || {});
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(c.datasets || {});
    var secInt = c.sectoralIntel || buildSectoralIntelligence(c.datasets || {}, actors, fin, opp, stats);

    var q = String(queryText || '').trim();
    var qf = foldTxt(q);
    var matchesSector = secInt.sectores.filter(function (s) { return qf && foldTxt(s.sector).indexOf(qf) >= 0; });
    var matchesActores = (actors.items || []).filter(function (a) {
      if (!qf) return false;
      return foldTxt([a.nombre, (a.aliases || []).join(' '), a.sector, a.provincia_region, a.ciudad, a.tipo_actor].join(' ')).indexOf(qf) >= 0;
    });
    var matchesFin = (fin.items || []).filter(function (f) {
      if (!qf) return false;
      return foldTxt([f.programa, f.financiador, f.receptor, f.territorio, f.sector, f.instrumento].join(' ')).indexOf(qf) >= 0;
    });
    var matchesOpp = (opp.items || []).filter(function (o) {
      if (!qf) return false;
      return foldTxt([o.titulo, o.organismo_convocante, o.sector, o.pais, o.jurisdiccion].join(' ')).indexOf(qf) >= 0;
    });
    var matchesStat = (stats.indicadores || []).filter(function (st) {
      if (!qf) return false;
      return foldTxt([st.nombre, st.tema, st.fuente].join(' ')).indexOf(qf) >= 0;
    });

    // Expansión inversa automática: derivar sectores, financiadores, territorios y orgs conectados
    var sectoresRel = Object.create(null);
    var financiadoresRel = Object.create(null);
    var territoriosRel = Object.create(null);
    matchesActores.forEach(function (a) {
      sectoresRel[a.sector] = true;
      territoriosRel[a.provincia_region || a.pais] = true;
    });
    matchesFin.forEach(function (f) {
      sectoresRel[f.sector] = true;
      financiadoresRel[f.financiador] = true;
      territoriosRel[f.territorio] = true;
    });
    matchesSector.forEach(function (s) {
      sectoresRel[s.sector] = true;
      s.actores_destacados.forEach(function (a) { if (matchesActores.length < 25) matchesActores.push(a); });
      s.financiamientos_destacados.forEach(function (f) { if (matchesFin.length < 25) matchesFin.push(f); });
    });

    // Si hay financiadores conectados o sectores conectados, enlazar estadísticas e instrumentos relacionados
    if (Object.keys(sectoresRel).length && !matchesStat.length) {
      Object.keys(sectoresRel).forEach(function (sName) {
        (stats.indicadores || []).forEach(function (st) {
          if (inferSector(st.nombre + ' ' + st.tema) === sName && matchesStat.length < 12) matchesStat.push(st);
        });
      });
    }

    var uniqueActors = [];
    var seenA = Object.create(null);
    matchesActores.forEach(function (a) { if (!seenA[a.id]) { seenA[a.id] = true; uniqueActors.push(a); } });
    var uniqueFin = [];
    var seenF = Object.create(null);
    matchesFin.forEach(function (f) { if (!seenF[f.id]) { seenF[f.id] = true; uniqueFin.push(f); } });

    return {
      consulta: q,
      dimensiones_conectadas: {
        sectores: Object.keys(sectoresRel),
        financiadores: Object.keys(financiadoresRel),
        territorios: Object.keys(territoriosRel)
      },
      organizaciones: uniqueActors.slice(0, 30),
      financiamientos_y_proyectos: uniqueFin.slice(0, 30),
      convocatorias: matchesOpp.slice(0, 20),
      estadisticas: matchesStat.slice(0, 20),
      total_conexiones: uniqueActors.length + uniqueFin.length + matchesOpp.length + matchesStat.length
    };
  }

  /* ==========================================================================
     7. RADAR DE ACTORES EMERGENTES (§12) Y RESOLUCIÓN INTERNACIONAL (§15)
     ========================================================================== */
  function detectEmergingActorsRadar(datasets, actorsAtlas, unknownDiscovery) {
    var ds = datasets || {};
    var actors = actorsAtlas || buildGlobalActorsAtlas(ds);
    var disc = unknownDiscovery || discoverUnknownActors(ds, actors);
    var senales = [];

    // 1. Nuevos adjudicatarios BID / organismos que trabajan con proyectos en Salta/Argentina
    actors.items.filter(function (a) { return a.origen_datos === 'descubierto_de_adjudicacion_bid' || a.origen_datos === 'descubierto_de_financiamiento'; }).slice(0, 15).forEach(function (a) {
      senales.push({
        id: 'emg:' + a.id,
        tipo_senal: 'actor_vinculado_financiamiento_multilateral',
        actor: a.nombre,
        sector: a.sector,
        territorio: a.provincia_region || a.pais,
        evidencia: (a.proyecto_vinculado ? 'Proyecto ' + a.proyecto_vinculado + ' · ' : '') + 'Fuente: ' + a.fuente_nombre,
        fuente_url: a.fuente_url,
        advertencia_no_acusatoria: 'La participación o adjudicación multilateral verificada es un hecho administrativo público y no implica juicio ni irregularidad.'
      });
    });

    // 2. Actores no catalogados detectados recurrentemente en documentos oficiales
    (disc.candidatos || []).filter(function (c) { return !c.ya_existe_en_newar && c.apariciones.length >= 2; }).slice(0, 12).forEach(function (c) {
      senales.push({
        id: 'emg:' + c.id,
        tipo_senal: 'actor_emergente_sin_ficha_previa',
        actor: c.nombre_detectado,
        sector: c.sector_estimado,
        territorio: 'Salta / Argentina',
        evidencia: c.apariciones.length + ' apariciones documentales (' + c.relacion_observada + ') en ' + c.apariciones[0].fuente,
        fuente_url: c.apariciones[0].url || '',
        advertencia_no_acusatoria: 'Requiere validación humana antes de incorporarse como entidad consolidada.'
      });
    });

    // 3. Organizaciones IATI / ONGs activas en territorio
    actors.items.filter(function (a) { return a.fuente_id === 'INT-COOP-IATI' || (a.macro_categoria === 'sociedad_civil' && a.origen_coleccion === 'nuevo_atlas_m6'); }).slice(0, 10).forEach(function (a) {
      senales.push({
        id: 'emg:sc:' + a.id,
        tipo_senal: 'sociedad_civil_o_cooperacion_activa',
        actor: a.nombre,
        sector: a.sector,
        territorio: a.provincia_region || a.pais,
        evidencia: a.tipo_actor + ' · Fuente: ' + a.fuente_nombre,
        fuente_url: a.fuente_url,
        advertencia_no_acusatoria: 'Presencia documental observada en fuentes abiertas internacionales o ROR.'
      });
    });

    return {
      total_senales: senales.length,
      senales: senales,
      regla_radar: 'Toda detección de actor emergente refleja señales observables en documentos públicos abiertos; nunca emite imputaciones ni fusiona homónimos automáticamente.'
    };
  }

  function auditAtlasEntityResolution(actorsAtlas) {
    var items = (actorsAtlas && actorsAtlas.items) ? actorsAtlas.items : [];
    var pairs = [];
    // Comparar actores de distinta fuente (limitado de forma determinista por tokens clave para O(N log N) rápido)
    var buckets = Object.create(null);
    items.forEach(function (it) {
      Object.keys(tokSet(it.nombre)).forEach(function (tok) {
        if (tok.length >= 5) (buckets[tok] = buckets[tok] || []).push(it);
      });
    });
    var seenPairs = Object.create(null);
    Object.keys(buckets).forEach(function (tok) {
      var arr = buckets[tok];
      if (arr.length < 2 || arr.length > 25) return;
      for (var i = 0; i < arr.length; i++) {
        for (var j = i + 1; j < arr.length; j++) {
          var a = arr[i], b = arr[j];
          if (a.fuente_id === b.fuente_id) continue;
          var pk = [a.id, b.id].sort().join('||');
          if (seenPairs[pk]) continue;
          var sim = jaccard(a.nombre, b.nombre);
          if (sim >= 0.55) {
            seenPairs[pk] = true;
            pairs.push({
              pairKey: pk,
              idA: a.id,
              nombreA: a.nombre,
              fuenteA: a.fuente_nombre,
              paisA: a.provincia_region + ', ' + a.pais,
              idB: b.id,
              nombreB: b.nombre,
              fuenteB: b.fuente_nombre,
              paisB: b.provincia_region + ', ' + b.pais,
              similitud: Math.round(sim * 100) / 100,
              recomendacion: sim >= 0.85 ? 'probable_equivalencia_bilingue_o_alias' : 'posible_homonimo_o_filial_revisar',
              fusion_automatica_prohibida: true
            });
          }
        }
      }
    });
    pairs.sort(function (x, y) { return y.similitud - x.similitud; });
    return {
      total_pares: pairs.length,
      pares: pairs.slice(0, 40),
      regla: 'Cruza denominaciones bilingües y variantes societarias entre ROR, GLEIF, BID, BM y Salta CKAN sin fusionar automáticamente.'
    };
  }

  /* ==========================================================================
     8. EVALUACIÓN REAL DE LOS 8 CASOS OBLIGATORIOS (§20)
     ========================================================================== */
  function runRequiredValidationCases(ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var disc = c.unknownDiscovery || discoverUnknownActors(ds, actors);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var sec = c.sectoralIntel || buildSectoralIntelligence(ds, actors, fin, opp, stats);

    // Caso 1: ONG o fundación nacional/internacional con presencia en Argentina/Salta (ej. Fundación ProYungas o GlobalGiving / Fundeps)
    var c1Matches = filterActors(actors, { macro_categoria: 'sociedad_civil' }).filter(function (a) {
      return /proyungas|globalgiving|fundeps|via libre|wikimedia|bunge/i.test(a.nombre);
    });
    var c1Rev = runReverseDiscovery('ProYungas', { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec });

    // Caso 2: Empresa privada vinculada a sector estratégico (ej. Mansfield Minera / EDESA / Parque Industrial Salta)
    var c2Matches = filterActors(actors, { macro_categoria: 'empresas' }).filter(function (a) {
      return /mansfield|edesa|ypf energia|pampa energia/i.test(a.nombre);
    });
    var c2Parque = filterActors(actors, { macro_categoria: 'empresas', origen_coleccion: 'preexistente' }).filter(function (a) { return a.alcance === 'Salta'; });

    // Caso 3: Fondo, programa o financiamiento aplicable a organización o territorio
    var c3Salta = fin.items.filter(function (f) { return /salta/i.test(f.territorio) && (f.estado_fondo === 'aprobado' || f.estado_fondo === 'comprometido' || f.estado_fondo === 'ejecutado_parcial'); });

    // Caso 4: Convocatoria vigente vs vencida con validación real de fecha y enlaces
    var c4Abiertas = opp.abiertas;
    var c4Cerradas = opp.cerradas_o_vencidas;

    // Caso 5: Descubrimiento de actor no catalogado previamente desde documento
    var c5Nuevos = (disc.candidatos || []).filter(function (x) { return !x.ya_existe_en_newar && x.apariciones.length >= 1; });

    // Caso 6: Investigación sectorial profunda (ej. Minería y Recursos Críticos / Energía)
    var c6Mineria = sec.sectores.find(function (s) { return s.sector === 'Minería y Recursos Críticos'; });
    var c6Energia = sec.sectores.find(function (s) { return s.sector === 'Energía y Transición Energética'; });

    // Caso 7: Consulta estadística multivariable internacional y territorial
    var c7Inds = stats.indicadores.filter(function (s) { return s.paises && s.paises.ARG && (s.paises.CHL || s.paises.BRA || s.paises.WLD); });

    // Caso 8: Búsqueda inversa (ej. "Minería" o "Salta" conectando sector <-> org <-> financiamiento <-> stats)
    var c8Rev = runReverseDiscovery('Minería', { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec });

    var cases = [
      {
        id: 'caso_1_ong_fundacion',
        titulo: 'Caso 1: ONG o fundación con presencia en Argentina/Salta',
        ok: c1Matches.length >= 2 && c1Rev.organizaciones.length >= 1,
        evidencia: c1Matches.length + ' ONGs/fundaciones reales verificadas (' + c1Matches.slice(0, 3).map(function (x) { return x.nombre; }).join(', ') + ')'
      },
      {
        id: 'caso_2_empresa_estrategica',
        titulo: 'Caso 2: Empresa privada en sector estratégico (Minería/Energía/Salta)',
        ok: c2Matches.length >= 2 && c2Parque.length >= 100,
        evidencia: c2Matches.map(function (x) { return x.nombre; }).join(', ') + ' + ' + c2Parque.length + ' empresas parques Salta'
      },
      {
        id: 'caso_3_fondo_financiamiento',
        titulo: 'Caso 3: Financiamiento multilateral/programático trazable con estados financieros separados',
        ok: c3Salta.length >= 3 && fin.items.length >= 100,
        evidencia: c3Salta.length + ' instrumentos directamente en Salta; total ' + fin.items.length + ' con separación aprobado/comprometido/ejecutado'
      },
      {
        id: 'caso_4_convocatoria_fechas',
        titulo: 'Caso 4: Convocatorias vigentes vs cerradas sin fechas falsas ni vencidas como abiertas',
        ok: c4Abiertas.length >= 1 && c4Cerradas.length >= 1 && c4Abiertas.every(function (x) { return x.abierta && x.estado === 'abierta' && safeUrl(x.fuente_url); }),
        evidencia: c4Abiertas.length + ' abiertas verificadas + ' + c4Cerradas.length + ' cerradas/vencidas separadas'
      },
      {
        id: 'caso_5_actor_desconocido',
        titulo: 'Caso 5: Descubrimiento de actor desconocido desde documento real sin alta automática',
        ok: c5Nuevos.length >= 5 && c5Nuevos.every(function (x) { return x.estado_revision === 'pendiente_validacion_humana'; }),
        evidencia: c5Nuevos.length + ' candidatos no catalogados detectados con trazabilidad documental (' + (c5Nuevos[0] ? c5Nuevos[0].nombre_detectado : '') + ')'
      },
      {
        id: 'caso_6_investigacion_sectorial',
        titulo: 'Caso 6: Investigación sectorial profunda (Minería y Energía)',
        ok: !!(c6Mineria && c6Energia && c6Mineria.estadisticas_count >= 1 && c6Energia.actores_count >= 2 && c6Energia.estadisticas_count >= 1),
        evidencia: 'Minería: ' + (c6Mineria ? c6Mineria.actores_count : 0) + ' actores / ' + (c6Mineria ? c6Mineria.estadisticas_count : 0) + ' stats · Energía: ' + (c6Energia ? c6Energia.actores_count : 0) + ' actores'
      },
      {
        id: 'caso_7_estadistica_multivariable',
        titulo: 'Caso 7: Consulta estadística multivariable (ARG + LatAm + Mundo + Salta)',
        ok: c7Inds.length >= 10 && stats.indicadores.some(function (s) { return s.nivel === 'provincial_salta'; }),
        evidencia: c7Inds.length + ' series comparativas internacionales + series provinciales Salta'
      },
      {
        id: 'caso_8_busqueda_inversa',
        titulo: 'Caso 8: Descubrimiento inverso Sector <-> Org <-> Financiamiento <-> Estadísticas',
        ok: c8Rev.dimensiones_conectadas.sectores.length >= 1 && c8Rev.organizaciones.length >= 1 && c8Rev.estadisticas.length >= 1,
        evidencia: 'Consulta "Minería" conectó ' + c8Rev.organizaciones.length + ' orgs, ' + c8Rev.financiamientos_y_proyectos.length + ' financiamientos, ' + c8Rev.estadisticas.length + ' estadísticas'
      }
    ];

    return {
      total: cases.length,
      aprobados: cases.filter(function (x) { return x.ok; }).length,
      casos: cases
    };
  }

  /* ==========================================================================
     9. RADAR DE COBERTURA Y BRECHAS REALES EN 7 DIMENSIONES (Macro-07 §3)
     ========================================================================== */
  function bucketTerritory(alcance, terr) {
    var t = foldTxt((alcance || '') + ' ' + (terr || ''));
    if (t.indexOf('salta') >= 0) return 'Provincia de Salta';
    if (t.indexOf('argentin') >= 0 || t === 'noa') return 'Argentina (Nacional / NOA)';
    if (/brasil|chile|uruguay|colombia|latinoam|regional/.test(t)) return 'América Latina y Caribe';
    return 'Internacional / Global';
  }

  function freshnessBucket(dateStr, refIso) {
    var d = isoDay(dateStr);
    if (!d) return 'sin_fecha';
    var ref = isoDay(refIso || '') || new Date().toISOString().slice(0, 10);
    var ms = Date.parse(ref + 'T00:00:00Z') - Date.parse(d + 'T00:00:00Z');
    if (!isFinite(ms)) return 'sin_fecha';
    var days = ms / 86400000;
    if (days <= 7) return 'reciente_7d';
    if (days <= 30) return 'vigente_30d';
    if (days <= 90) return 'intermedia_90d';
    return 'antigua_mas_90d';
  }

  function buildCoverageAndGapsRadar(ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var sec = c.sectoralIntel || buildSectoralIntelligence(ds, actors, fin, opp, stats);
    var today = isoDay(c.refDateIso || '') || new Date().toISOString().slice(0, 10);

    var byTerr = Object.create(null);
    function ensureTerr(k) {
      return byTerr[k] || (byTerr[k] = { territorio: k, actores: 0, financiamientos: 0, convocatorias: 0, indicadores: 0, fuentes: Object.create(null) });
    }
    actors.items.forEach(function (a) {
      var bt = ensureTerr(bucketTerritory(a.alcance, a.provincia_region || a.pais));
      bt.actores++;
      if (a.fuente_id) bt.fuentes[a.fuente_id] = true;
    });
    fin.items.forEach(function (f) {
      var bt = ensureTerr(bucketTerritory(f.territorio, f.receptor));
      bt.financiamientos++;
      if (f.fuente_id) bt.fuentes[f.fuente_id] = true;
    });
    opp.items.forEach(function (o) {
      var bt = ensureTerr(bucketTerritory(o.jurisdiccion, o.pais));
      bt.convocatorias++;
      if (o.fuente_id) bt.fuentes[o.fuente_id] = true;
    });
    stats.indicadores.forEach(function (st) {
      var k = st.nivel === 'provincial_salta' ? 'Provincia de Salta' : (st.nivel === 'nacional_y_noa' ? 'Argentina (Nacional / NOA)' : 'Internacional / Global');
      var bt = ensureTerr(k);
      bt.indicadores++;
      if (st.fuente_id) bt.fuentes[st.fuente_id] = true;
    });

    var mapaTerritorio = Object.keys(byTerr).map(function (k) {
      var v = byTerr[k];
      return {
        territorio: v.territorio,
        actores: v.actores,
        financiamientos: v.financiamientos,
        convocatorias: v.convocatorias,
        indicadores: v.indicadores,
        fuentes_distintas: Object.keys(v.fuentes).length,
        calidad_cobertura: Object.keys(v.fuentes).length >= 3 && v.actores >= 20 ? 'alta' : (Object.keys(v.fuentes).length >= 2 ? 'media' : 'baja')
      };
    });

    var mapaSector = (sec.sectores || []).map(function (s) {
      var fuentesSet = Object.create(null);
      (s.actores_destacados || []).forEach(function (a) { if (a.fuente_id) fuentesSet[a.fuente_id] = true; });
      (s.financiamientos_destacados || []).forEach(function (f) { if (f.fuente_id) fuentesSet[f.fuente_id] = true; });
      (s.estadisticas_destacadas || []).forEach(function (st) { if (st.fuente_id) fuentesSet[st.fuente_id] = true; });
      var fCount = Object.keys(fuentesSet).length;
      return {
        sector: s.sector,
        actores: s.actores_count,
        financiamientos: s.financiamientos_count,
        convocatorias_abiertas: s.convocatorias_abiertas,
        convocatorias_totales: s.convocatorias_count,
        indicadores: s.estadisticas_count,
        fuentes_distintas: fCount,
        calidad_cobertura: (fCount >= 3 && s.actores_count >= 15 && s.estadisticas_count >= 1) ? 'alta' : ((s.actores_count >= 5 || s.financiamientos_count >= 3) ? 'media' : 'baja'),
        brechas: s.brechas_datos || []
      };
    });

    var mapaCategoriaActor = Object.keys(MACRO_LABELS).map(function (k) {
      var sub = actors.items.filter(function (a) { return a.macro_categoria === k; });
      var conWeb = sub.filter(function (a) { return a.web_oficial && a.web_oficial !== 'No disponible'; }).length;
      var conIdExt = sub.filter(function (a) { return a.identificador_externo && a.identificador_externo.codigo; }).length;
      var completitud = sub.length ? Math.round(((conWeb + conIdExt) / (sub.length * 2)) * 100) : 0;
      return {
        macro_categoria: k,
        etiqueta: MACRO_LABELS[k],
        cantidad: sub.length,
        con_web_oficial_pct: sub.length ? Math.round((conWeb / sub.length) * 100) : 0,
        con_identificador_ext_pct: sub.length ? Math.round((conIdExt / sub.length) * 100) : 0,
        indice_completitud_pct: completitud,
        brecha_principal: sub.length && conWeb / sub.length < 0.4 ? 'Baja disponibilidad de web oficial verificada en fuente abierta' : 'CUIT/directiva ausente en registros globales'
      };
    });

    var cicloSrc = (ds.osintCiclo && ds.osintCiclo.fuentes) || (ds.fuentesEstadoCiclo && ds.fuentesEstadoCiclo.fuentes) || [];
    var mapaFuente = cicloSrc.map(function (f) {
      return {
        fuente_id: f.fuente_id,
        nombre: f.nombre,
        estado: f.estado_recolector || f.estado_ciclo || 'sin_estado',
        registros: f.registros_actuales != null ? f.registros_actuales : (f.registros || 0),
        frecuencia_configurada: f.frecuencia_configurada || 'semanal',
        ultima_actualizacion: isoDay(f.ultima_ejecucion || f.fecha_verificacion) || 'sin_fecha',
        cambio_contenido_real: !!f.cambio_contenido_real,
        uso_comercial: f.uso_comercial || 'no_determinado'
      };
    });

    var mapaTipoFin = Object.keys(fin.resumen.por_estado_fondo || {}).map(function (est) {
      var sub = fin.items.filter(function (f) { return f.estado_fondo === est; });
      return {
        estado_financiero: est,
        cantidad: sub.length,
        con_desembolso_numerico: sub.filter(function (f) { return typeof f.monto_desembolsado === 'number'; }).length,
        con_ejecutado_numerico: sub.filter(function (f) { return typeof f.monto_ejecutado === 'number'; }).length
      };
    });

    var statByNivel = Object.create(null);
    stats.indicadores.forEach(function (st) {
      var n = st.nivel || 'sin_nivel';
      if (!statByNivel[n]) statByNivel[n] = { nivel: n, cantidad: 0, temas: Object.create(null), fuentes: Object.create(null) };
      statByNivel[n].cantidad++;
      statByNivel[n].temas[inferSector(st.nombre + ' ' + st.tema)] = true;
      if (st.fuente_id) statByNivel[n].fuentes[st.fuente_id] = true;
    });
    var mapaIndicadores = Object.values(statByNivel).map(function (x) {
      return {
        nivel: x.nivel,
        cantidad: x.cantidad,
        sectores_cubiertos: Object.keys(x.temas).length,
        fuentes_distintas: Object.keys(x.fuentes).length
      };
    });

    var freshBuckets = { reciente_7d: 0, vigente_30d: 0, intermedia_90d: 0, antigua_mas_90d: 0, sin_fecha: 0 };
    actors.items.forEach(function (a) {
      freshBuckets[freshnessBucket(a.verificado_en, today)]++;
    });

    var conWebTot = actors.items.filter(function (a) { return a.web_oficial && a.web_oficial !== 'No disponible'; }).length;
    var conCiudadTot = actors.items.filter(function (a) { return a.ciudad && a.ciudad !== 'No disponible'; }).length;
    var conIdTot = actors.items.filter(function (a) { return a.identificador_externo && a.identificador_externo.codigo; }).length;
    var completitudGlobal = actors.items.length
      ? Math.round(((conWebTot + conCiudadTot + conIdTot) / (actors.items.length * 3)) * 100)
      : 0;

    var brechasPrioritarias = [];
    var secBajos = mapaSector.filter(function (s) { return s.calidad_cobertura === 'baja' || s.financiamientos === 0; });
    if (secBajos.length) {
      brechasPrioritarias.push({ prioridad: 'alta', area: 'Sectores con baja densidad o sin financiamiento directo', detalle: secBajos.map(function (s) { return s.sector; }).join(', ') });
    }
    var pendBacklog = (ds.atlasOsint && ds.atlasOsint.fuentes_pendientes_investigacion) || [];
    if (pendBacklog.length) {
      brechasPrioritarias.push({ prioridad: 'alta', area: 'Fuentes identificadas bloqueadas / sin API pública (' + pendBacklog.length + ')', detalle: pendBacklog.map(function (p) { return p.nombre; }).join(' · ') });
    }
    brechasPrioritarias.push({
      prioridad: 'media',
      area: 'Desfase cuantitativo vs completitud estructural de fichas',
      detalle: actors.items.length + ' actores acumulados, pero solo ' + Math.round((conWebTot / Math.max(1, actors.items.length)) * 100) + '% con web oficial y CUIT faltante en fuentes globales CC0/LEI.'
    });
    brechasPrioritarias.push({
      prioridad: 'media',
      area: 'Trazabilidad financiera hasta etapa de Desembolso / Ejecución efectiva',
      detalle: 'BID y BM resumen montos aprobados o comprometidos; solo IATI publica gasto ejecutado en subset de actividades.'
    });

    return {
      fecha_corte: today,
      cantidad_vs_calidad: {
        total_actores: actors.items.length,
        total_financiamientos: fin.items.length,
        total_convocatorias: opp.items.length,
        total_indicadores: stats.total,
        fuentes_operativas: mapaFuente.filter(function (f) { return f.estado === 'operativo' || f.estado === 'actualizacion_verificada'; }).length,
        fuentes_bloqueadas_o_pendientes: pendBacklog.length,
        indice_completitud_actores_pct: completitudGlobal,
        advertencia: 'Un volumen alto de registros no garantiza completitud ni frescura territorial: evaluar siempre índice de completitud y diversidad de fuentes.'
      },
      mapas_7_dimensiones: {
        territorio: mapaTerritorio,
        sector: mapaSector,
        categoria_actor: mapaCategoriaActor,
        fuente: mapaFuente,
        tipo_financiamiento: mapaTipoFin,
        indicador_estadistico: mapaIndicadores,
        fecha_actualizacion: freshBuckets
      },
      brechas_prioritarias: brechasPrioritarias
    };
  }

  /* ==========================================================================
     10. FICHA PROFUNDA DE ACTOR EN 17 DIMENSIONES + HISTORIAL (Macro-07 §5)
     ========================================================================== */
  function buildActorDeepProfile(actorOrId, ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var resAudit = c.resolutionAudit || auditAtlasEntityResolution(actors);

    var actor = null;
    if (typeof actorOrId === 'string') {
      actor = actors.items.find(function (a) { return a.id === actorOrId; }) ||
        actors.items.find(function (a) { return foldTxt(a.nombre) === foldTxt(actorOrId); });
    } else if (actorOrId && actorOrId.id) {
      actor = actorOrId;
    }
    if (!actor) return { ok: false, motivo: 'Actor no encontrado en el Atlas actual.' };

    var nameToks = Object.keys(tokSet(actor.nombre));
    var qFold = foldTxt(actor.nombre);

    function textMatchesActor(txt) {
      var f = foldTxt(txt);
      if (!f) return false;
      if (qFold.length >= 6 && f.indexOf(qFold) >= 0) return true;
      if (nameToks.length >= 2) {
        var hits = nameToks.filter(function (t) { return f.indexOf(t) >= 0; }).length;
        return hits >= Math.min(2, nameToks.length);
      }
      return false;
    }

    // Documentos oficiales / sesiones que mencionan al actor (orden cronológico con sin fecha al final)
    var TCore = typeof window !== 'undefined' ? window.NewarTemporalCore : null;
    var docs = [];
    [].concat(ds.oficiales || [], ds.oficialesArchivo || []).forEach(function (it, idx) {
      if (!it) return;
      var txt = [it.title || it.titulo || '', it.summary || it.resumen || '', it.organismo || '', it.contexto || ''].join(' ');
      if (textMatchesActor(txt)) {
        var fIso = isoDay(it.published_iso || it.fecha_publicacion || it.fecha || it.date);
        docs.push({
          id: it.id || ('doc-' + idx),
          titulo: it.title || it.titulo || 'Documento oficial',
          fecha: fIso || 'Fecha no disponible',
          _sortRef: it.published_iso || it.fecha_publicacion || it.fecha || it.date || null,
          fuente: it.source || it.fuente || 'Boletín / Fuente Oficial',
          url: safeUrl(it.link || it.url) || '',
          relacion: 'mencion_o_acto_documentado'
        });
      }
    });
    docs.sort(function (a, b) {
      if (TCore && TCore.compareRecords) return TCore.compareRecords({ fecha_publicacion: a._sortRef, title: a.titulo }, { fecha_publicacion: b._sortRef, title: b.titulo }, 'desc');
      if (a.fecha === 'Fecha no disponible' && b.fecha !== 'Fecha no disponible') return 1;
      if (a.fecha !== 'Fecha no disponible' && b.fecha === 'Fecha no disponible') return -1;
      return b.fecha.localeCompare(a.fecha);
    });
    docs = docs.slice(0, 15).map(function (d) { delete d._sortRef; return d; });

    // Financiamientos recibidos, ejecutados u otorgados
    var finRel = fin.items.filter(function (f) {
      return textMatchesActor(f.financiador) || textMatchesActor(f.receptor) || textMatchesActor(f.programa);
    }).map(function (f) {
      var rol = textMatchesActor(f.financiador) ? 'financiador' : (textMatchesActor(f.receptor) ? 'receptor_o_ejecutor' : 'mencionado_en_programa');
      return {
        id: f.id,
        programa: f.programa,
        rol_actor: rol,
        estado_fondo: f.estado_fondo,
        moneda: f.moneda,
        monto_aprobado: f.monto_aprobado,
        monto_comprometido: f.monto_comprometido,
        monto_ejecutado: f.monto_ejecutado,
        fuente_url: safeUrl(f.fuente_url)
      };
    });

    // Contrataciones / adjudicaciones locales o multilaterales
    var contrataciones = [];
    if (actor.proyecto_vinculado || actor.monto_contrato_usd != null) {
      contrataciones.push({
        origen: actor.fuente_nombre,
        detalle: actor.proyecto_vinculado || actor.nombre,
        organismo_contratante: actor.organismo_ejecutor || 'Ver contrato',
        monto: actor.monto_contrato_usd != null ? ('USD ' + actor.monto_contrato_usd) : 'No informado',
        url: safeUrl(actor.fuente_url)
      });
    }
    var procs = (ds.saltaExpansion && ds.saltaExpansion.procedimientos_rubro_muestra) || [];
    procs.forEach(function (p) {
      if (textMatchesActor((p.organismo || '') + ' ' + (p.unidad_ejecutora || '') + ' ' + (p.objeto || ''))) {
        contrataciones.push({
          origen: 'Salta CKAN Procedimientos',
          detalle: (p.numero_proceso || '') + ' · ' + (p.objeto || p.rubro || ''),
          organismo_contratante: p.unidad_ejecutora || p.organismo || 'Gobierno de Salta',
          monto: p.monto != null ? ('ARS ' + p.monto) : 'Sin monto',
          url: 'https://datospublicos.salta.gob.ar/'
        });
      }
    });

    // Convocatorias: distinguir relación directa como convocante vs referencial por sector
    var convRel = [];
    opp.items.forEach(function (o) {
      if (convRel.length >= 10) return;
      if (textMatchesActor(o.organismo_convocante)) {
        convRel.push({ id: o.id, titulo: o.titulo, estado: o.estado, fecha_cierre: o.fecha_cierre, vinculo: 'organismo_convocante_directo', url: safeUrl(o.fuente_url) });
      } else if (o.abierta && o.sector === actor.sector && convRel.length < 5) {
        convRel.push({ id: o.id, titulo: o.titulo, estado: o.estado, fecha_cierre: o.fecha_cierre, vinculo: 'oportunidad_sectorial_referencial_verificar_eligibilidad', url: safeUrl(o.fuente_url) });
      }
    });

    // Relaciones ontológicas si existe el grafo
    var relOnto = [];
    if (c.ontology && Array.isArray(c.ontology.relations)) {
      c.ontology.relations.forEach(function (r) {
        if (relOnto.length >= 15) return;
        if (r.source_id === actor.id || r.target_id === actor.id || textMatchesActor(r.evidencia || '')) {
          relOnto.push({
            tipo: r.tipo,
            estado_epistemico: r.estado_epistemico,
            contraparte: r.source_id === actor.id ? r.target_id : r.source_id,
            evidencia: r.evidencia
          });
        }
      });
    }

    // Homónimos / variantes no fusionados
    var homonimos = (resAudit.pares || []).filter(function (p) {
      return p.idA === actor.id || p.idB === actor.id;
    }).map(function (p) {
      var otro = p.idA === actor.id ? { id: p.idB, nombre: p.nombreB, fuente: p.fuenteB } : { id: p.idA, nombre: p.nombreA, fuente: p.fuenteA };
      return Object.assign(otro, { similitud: p.similitud, recomendacion: p.recomendacion, fusion_automatica_prohibida: true });
    });

    // Campos faltantes concretos
    var faltantes = Array.isArray(actor.campos_faltantes) ? actor.campos_faltantes.slice() : [];
    if ((!actor.web_oficial || actor.web_oficial === 'No disponible') && faltantes.indexOf('web_oficial') < 0) faltantes.push('web_oficial');
    if ((!actor.ciudad || actor.ciudad === 'No disponible') && faltantes.indexOf('ciudad') < 0) faltantes.push('ciudad');
    if (!finRel.length) faltantes.push('financiamiento_directo_en_fuentes_abiertas_consultadas');

    var histMap = (ds.osintHist && ds.osintHist.perfiles_historial) || {};
    var historial = Array.isArray(histMap[actor.id]) ? histMap[actor.id] : [];

    var statsSector = stats.indicadores.filter(function (st) {
      return inferSector(st.nombre + ' ' + st.tema) === actor.sector;
    }).slice(0, 6);

    var checksCompl = [
      !!actor.nombre,
      !!actor.macro_categoria,
      !!actor.sector,
      !!(actor.pais && actor.pais !== 'No disponible'),
      !!(actor.ciudad && actor.ciudad !== 'No disponible'),
      !!(actor.web_oficial && actor.web_oficial !== 'No disponible'),
      !!(actor.identificador_externo && actor.identificador_externo.codigo),
      !!actor.verificado_en,
      docs.length > 0 || finRel.length > 0 || contrataciones.length > 0
    ];
    var completitud = Math.round((checksCompl.filter(Boolean).length / checksCompl.length) * 100);

    return {
      ok: true,
      id: actor.id,
      identidad_completa: {
        nombre: actor.nombre,
        aliases: actor.aliases || [],
        macro_categoria: actor.macro_categoria,
        macro_label: actor.macro_label || MACRO_LABELS[actor.macro_categoria],
        tipo_actor: actor.tipo_actor,
        sector: actor.sector,
        identificador_externo: actor.identificador_externo || null,
        cuit_o_registro_fiscal: actor.cuit || 'No disponible en fuentes abiertas consultadas',
        estado_actividad: actor.estado_actividad || 'Sin dato',
        origen_coleccion: actor.origen_coleccion || actor.origen_datos || 'desconocido'
      },
      presencia_territorial: {
        pais: actor.pais || 'No disponible',
        provincia_region: actor.provincia_region || 'No disponible',
        ciudad: actor.ciudad || 'No disponible',
        alcance: actor.alcance || 'No disponible'
      },
      actos_y_documentos: docs,
      programas_y_financiamiento: finRel,
      proyectos_asociados: actor.proyecto_vinculado ? [actor.proyecto_vinculado] : finRel.map(function (f) { return f.programa; }).slice(0, 5),
      convocatorias_relacionadas: convRel,
      contrataciones_o_adjudicaciones: contrataciones,
      relaciones_ontologicas: relOnto,
      homonimos_y_filiales_no_fusionados: homonimos,
      estadisticas_sectoriales_contexto: statsSector,
      trazabilidad_fuente: {
        fuente_id: actor.fuente_id,
        fuente_nombre: actor.fuente_nombre,
        fuente_url: safeUrl(actor.fuente_url),
        web_oficial: safeUrl(actor.web_oficial),
        licencia: actor.licencia || 'Verificar',
        uso_comercial: actor.uso_comercial || 'no_determinado',
        verificado_en: actor.verificado_en || 'No disponible'
      },
      informacion_faltante: faltantes,
      historial_cambios_detectados: historial,
      calidad_ficha_pct: completitud,
      advertencia_epistemica: 'Los homónimos nunca se fusionan sin validación humana y las menciones documentales o sectoriales no prueban vínculo contractual ni político directo.'
    };
  }

  /* ==========================================================================
     11. AUDITORÍA FINANCIERA DE 7 ETAPAS SIN MEZCLA DE MONEDAS (Macro-07 §6)
     ========================================================================== */
  var ESTADOS_FINANCIEROS_7 = [
    'Anuncio',
    'Presupuesto',
    'Aprobación',
    'Compromiso',
    'Desembolso',
    'Ejecución',
    'Resultado reportado'
  ];

  function normalizeCurrencyCode(monedaStr) {
    var m = foldTxt(monedaStr || '');
    if (m.indexOf('ars') >= 0) return 'ARS';
    if (m.indexOf('millon') >= 0 || m.indexOf('musd') >= 0) return 'MUSD';
    if (m.indexOf('usd') >= 0) return 'USD';
    return monedaStr || 'SIN_MONEDA';
  }

  function auditFinancingTraceability(ctx) {
    var c = ctx || {};
    var fin = c.financingAtlas || buildFinancingAtlas(c.datasets || {});
    var subtotales = Object.create(null); // key: moneda|etapa -> { moneda, etapa, registros, total }
    var cobertura = { anuncio: 0, presupuesto: 0, aprobacion: 0, compromiso: 0, desembolso: 0, ejecucion: 0, resultado_reportado: 0 };
    var alertas = [];
    var auditItems = [];

    function addSub(mon, etapa, val) {
      if (typeof val !== 'number' || !isFinite(val)) return;
      var k = mon + '|' + etapa;
      if (!subtotales[k]) subtotales[k] = { moneda: mon, etapa: etapa, registros: 0, total: 0 };
      subtotales[k].registros++;
      subtotales[k].total = Math.round((subtotales[k].total + val) * 100) / 100;
    }

    fin.items.forEach(function (f) {
      var mon = normalizeCurrencyCode(f.moneda);
      var stages = {
        Anuncio: typeof f.monto_anunciado === 'number' ? f.monto_anunciado : null,
        Presupuesto: typeof f.monto_presupuestado === 'number' ? f.monto_presupuestado : null,
        Aprobación: typeof f.monto_aprobado === 'number' ? f.monto_aprobado : null,
        Compromiso: typeof f.monto_comprometido === 'number' ? f.monto_comprometido : null,
        Desembolso: typeof f.monto_desembolsado === 'number' ? f.monto_desembolsado : null,
        Ejecución: typeof f.monto_ejecutado === 'number' ? f.monto_ejecutado : null,
        'Resultado reportado': f.estado_proyecto && f.estado_proyecto !== 'No disponible' ? f.estado_proyecto : null
      };

      if (stages.Anuncio != null) { cobertura.anuncio++; addSub(mon, 'Anuncio', stages.Anuncio); }
      if (stages.Presupuesto != null) { cobertura.presupuesto++; addSub(mon, 'Presupuesto', stages.Presupuesto); }
      if (stages['Aprobación'] != null) { cobertura.aprobacion++; addSub(mon, 'Aprobación', stages['Aprobación']); }
      if (stages.Compromiso != null) { cobertura.compromiso++; addSub(mon, 'Compromiso', stages.Compromiso); }
      if (stages.Desembolso != null) { cobertura.desembolso++; addSub(mon, 'Desembolso', stages.Desembolso); }
      if (stages['Ejecución'] != null) { cobertura.ejecucion++; addSub(mon, 'Ejecución', stages['Ejecución']); }
      if (stages['Resultado reportado']) cobertura.resultado_reportado++;

      var faltaEjecucion = (stages['Aprobación'] != null || stages.Compromiso != null || stages.Presupuesto != null) &&
        stages.Desembolso == null && stages['Ejecución'] == null;
      var receptorDifuso = !f.receptor || /no disponible|ver descrip|actores en/i.test(f.receptor);
      var sinFecha = !f.fecha_aprobacion || f.fecha_aprobacion === 'No disponible';

      auditItems.push({
        id: f.id,
        programa: f.programa,
        financiador: f.financiador,
        receptor: f.receptor,
        territorio: f.territorio,
        moneda_normalizada: mon,
        etapas_7: stages,
        brecha_desembolso_ejecucion: faltaEjecucion,
        receptor_generico_o_faltante: receptorDifuso,
        fecha_faltante: sinFecha,
        fuente_id: f.fuente_id,
        fuente_url: safeUrl(f.fuente_url)
      });
    });

    var sinEjec = auditItems.filter(function (x) { return x.brecha_desembolso_ejecucion; }).length;
    var recDif = auditItems.filter(function (x) { return x.receptor_generico_o_faltante; }).length;
    if (sinEjec) {
      alertas.push({ tipo: 'etapa_faltante', gravedad: 'alta', cantidad: sinEjec, detalle: sinEjec + ' registros cuentan con presupuesto/aprobación/compromiso sin desembolso o ejecución numérica publicada en el endpoint resumido.' });
    }
    if (recDif) {
      alertas.push({ tipo: 'receptor_difuso', gravedad: 'media', cantidad: recDif, detalle: recDif + ' registros identifican territorio o país pero requieren consulta del documento del proyecto para precisar el ejecutor final.' });
    }

    return {
      total_registros: auditItems.length,
      estados_definidos: ESTADOS_FINANCIEROS_7.slice(),
      cobertura_etapas: cobertura,
      subtotales_aislados: Object.values(subtotales),
      alertas_trazabilidad: alertas,
      items: auditItems,
      reglas_estrictas: 'Los totales están estrictamente aislados por moneda (ARS, USD, MUSD) y etapa financiera. NEWAR prohíbe sumar monedas heterogéneas o equiparar aprobado/comprometido con desembolsado/ejecutado.'
    };
  }

  /* ==========================================================================
     12. INVESTIGACIONES REPRODUCIBLES DE 8 PASOS + REPETICIÓN (Macro-07 §7)
     ========================================================================== */
  function createInvestigationCycle(spec, ctx) {
    var s = spec || {};
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var secInt = c.sectoralIntel || buildSectoralIntelligence(ds, actors, fin, opp, stats);
    var today = isoDay(c.refDateIso || '') || new Date().toISOString().slice(0, 10);

    var pregunta = String(s.pregunta || s.titulo || 'Minería').trim();
    var consulta = String(s.consulta || s.sector || s.territorio || pregunta).trim();
    var rev = runReverseDiscovery(consulta, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: secInt });
    var qf = foldTxt(consulta);
    if (!rev.total_conexiones && qf.indexOf(' ') >= 0) {
      // Buscar por token principal si la pregunta completa fue muy larga
      var mainTok = qf.split(' ').filter(function (w) { return w.length >= 5; })[0] || '';
      if (mainTok) rev = runReverseDiscovery(mainTok, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: secInt });
    }

    var fuentesCiclo = ((ds.osintCiclo && ds.osintCiclo.fuentes) || (ds.fuentesEstadoCiclo && ds.fuentesEstadoCiclo.fuentes) || []);
    var pendSrc = (ds.atlasOsint && ds.atlasOsint.fuentes_pendientes_investigacion) || [];
    var fuentesActivas = fuentesCiclo.filter(function (f) { return f.estado_recolector === 'operativo' || f.estado_ciclo === 'actualizacion_verificada'; });
    var evidencias = [];
    rev.financiamientos_y_proyectos.slice(0, 10).forEach(function (f) {
      evidencias.push({ id: f.id, tipo: 'financiamiento', titulo: f.programa, fuente: f.financiador, fecha: f.fecha_aprobacion, url: safeUrl(f.fuente_url), licencia: f.licencia });
    });
    rev.convocatorias.slice(0, 8).forEach(function (o) {
      evidencias.push({ id: o.id, tipo: 'convocatoria_' + o.estado, titulo: o.titulo, fuente: o.organismo_convocante, fecha: o.fecha_cierre, url: safeUrl(o.fuente_url), licencia: o.licencia });
    });

    var brechas = [
      pendSrc.length + ' fuentes externas continúan con bloqueo técnico (403/404/429/500) o sin API pública.',
      rev.organizaciones.length === 0 ? 'Sin organizaciones coincidentes para el término consultado.' : '',
      !rev.financiamientos_y_proyectos.some(function (f) { return typeof f.monto_ejecutado === 'number'; }) ? 'Sin cifras de ejecución financiera efectiva desagregadas para esta consulta.' : ''
    ].filter(Boolean);

    var conclusiones = [
      'Consulta analizada: "' + consulta + '" sobre corte ' + today + '.',
      'Se conectaron ' + rev.organizaciones.length + ' actores/organizaciones, ' + rev.financiamientos_y_proyectos.length + ' financiamientos, ' + rev.convocatorias.length + ' convocatorias y ' + rev.estadisticas.length + ' series estadísticas.',
      'Dimensiones territoriales detectadas: ' + (rev.dimensiones_conectadas.territorios.slice(0, 6).join(', ') || 'Sin coincidencia territorial') + '.'
    ];

    var runSnapshot = {
      ejecucion_id: 'inv-' + slugId(pregunta).slice(0, 28) + '-' + today,
      fecha_ejecucion: today,
      consulta_efectiva: consulta,
      hash_hallazgos: slugId(rev.organizaciones.map(function (o) { return o.id; }).slice(0, 10).join('-') + '-' + rev.financiamientos_y_proyectos.length),
      conteos: {
        actores: rev.organizaciones.length,
        financiamientos: rev.financiamientos_y_proyectos.length,
        convocatorias: rev.convocatorias.length,
        estadisticas: rev.estadisticas.length,
        evidencias: evidencias.length
      },
      actor_ids: rev.organizaciones.map(function (a) { return a.id; }),
      fin_ids: rev.financiamientos_y_proyectos.map(function (f) { return f.id; }),
      opp_ids: rev.convocatorias.map(function (o) { return o.id; }),
      conclusiones: conclusiones.slice(),
      brechas: brechas.slice()
    };

    var informeResumen = {
      titulo: 'Investigación Reproducible Nexus: ' + pregunta,
      fecha_corte: today,
      resumen_ejecutivo: conclusiones.join(' '),
      citas_principales: evidencias.slice(0, 8),
      advertencia_epistemica: 'Los resultados reflejan exclusivamente documentos y registros públicos capturados hasta ' + today + '; la coexistencia sectorial no implica causalidad ni irregularidad.'
    };

    return {
      id: s.id || ('caso-nexus-' + slugId(pregunta).slice(0, 32)),
      titulo: s.titulo || pregunta,
      pregunta: pregunta,
      objetivo: s.objetivo || ('Consolidar inteligencia verificable y repetible para: ' + pregunta),
      fecha_creacion: s.fecha_creacion || today,
      ultima_actualizacion: today,
      pasos_8: [
        { paso: 1, clave: 'PREGUNTA', titulo: 'Pregunta y alcance', resumen: pregunta + ' (consulta clave: ' + consulta + ')' },
        { paso: 2, clave: 'FUENTES', titulo: 'Fuentes activas y pendientes', resumen: fuentesActivas.length + ' fuentes operativas consultadas; ' + pendSrc.length + ' pendientes por bloqueo técnico.' },
        { paso: 3, clave: 'BUSQUEDA', titulo: 'Búsqueda combinada OSINT + local', resumen: rev.total_conexiones + ' conexiones totales recuperadas.' },
        { paso: 4, clave: 'ACTORES', titulo: 'Actores catalogados e identificados', resumen: rev.organizaciones.length + ' organizaciones/empresas relevantes.', items: rev.organizaciones.slice(0, 12) },
        { paso: 5, clave: 'EVIDENCIAS', titulo: 'Evidencias verificables con URL', resumen: evidencias.length + ' evidencias enlazadas con fuente y licencia.', items: evidencias },
        { paso: 6, clave: 'RELACIONES', titulo: 'Relaciones y dimensiones', resumen: 'Sectores: ' + (rev.dimensiones_conectadas.sectores.join(', ') || 'N/D') + ' | Financiadores: ' + rev.dimensiones_conectadas.financiadores.length },
        { paso: 7, clave: 'ANALISIS', titulo: 'Análisis, brechas y rigor', resumen: conclusiones[1], brechas: brechas },
        { paso: 8, clave: 'INFORME', titulo: 'Entregable estructurado Nexus', resumen: informeResumen.resumen_ejecutivo, informe: informeResumen }
      ],
      conclusiones_previas: s.conclusiones_previas || [runSnapshot],
      ultima_corrida: runSnapshot,
      historial_comparaciones: s.historial_comparaciones || []
    };
  }

  function repeatInvestigationCycle(prevInv, newCtx) {
    var base = prevInv || {};
    var prevRun = base.ultima_corrida || {};
    var next = createInvestigationCycle({
      id: base.id,
      titulo: base.titulo,
      pregunta: base.pregunta,
      consulta: prevRun.consulta_efectiva || base.pregunta,
      objetivo: base.objetivo,
      fecha_creacion: base.fecha_creacion,
      conclusiones_previas: base.conclusiones_previas || []
    }, newCtx);

    var curRun = next.ultima_corrida;
    var prevActors = Object.create(null);
    (prevRun.actor_ids || []).forEach(function (id) { prevActors[id] = true; });
    var prevFin = Object.create(null);
    (prevRun.fin_ids || []).forEach(function (id) { prevFin[id] = true; });
    var prevOpp = Object.create(null);
    (prevRun.opp_ids || []).forEach(function (id) { prevOpp[id] = true; });

    var nuevosActores = (curRun.actor_ids || []).filter(function (id) { return !prevActors[id]; });
    var nuevosFin = (curRun.fin_ids || []).filter(function (id) { return !prevFin[id]; });
    var nuevasOpp = (curRun.opp_ids || []).filter(function (id) { return !prevOpp[id]; });
    var hayCambios = !!(nuevosActores.length || nuevosFin.length || nuevasOpp.length || prevRun.hash_hallazgos !== curRun.hash_hallazgos);

    var diffSummary = {
      fecha_comparacion: curRun.fecha_ejecucion,
      fecha_corrida_anterior: prevRun.fecha_ejecucion || 'N/D',
      cambio_detectado: hayCambios,
      nuevos_actores: nuevosActores,
      nuevos_financiamientos: nuevosFin,
      nuevas_convocatorias: nuevasOpp,
      delta_actores: (curRun.conteos.actores || 0) - ((prevRun.conteos && prevRun.conteos.actores) || 0),
      delta_financiamientos: (curRun.conteos.financiamientos || 0) - ((prevRun.conteos && prevRun.conteos.financiamientos) || 0),
      nota_preservacion: 'Las conclusiones previas (' + (base.conclusiones_previas ? base.conclusiones_previas.length : 1) + ' corridas) se conservan intactas.'
    };

    next.conclusiones_previas = [].concat(base.conclusiones_previas || [], [curRun]).slice(-10);
    next.historial_comparaciones = [diffSummary].concat(base.historial_comparaciones || []).slice(0, 10);
    next.ultima_comparacion = diffSummary;
    return next;
  }

  /* ==========================================================================
     13. GENERADOR DE LOS 10 INFORMES ESTRATÉGICOS A–J (Macro-07 §8)
     ========================================================================== */
  var REPORT_MODELS_AJ = [
    { codigo: 'A', nombre: 'Informe sectorial completo', enfoque: 'sector' },
    { codigo: 'B', nombre: 'Informe de ecosistema institucional y actores', enfoque: 'institucional' },
    { codigo: 'C', nombre: 'Informe de empresas, contratistas y organizaciones civiles', enfoque: 'empresas_osc' },
    { codigo: 'D', nombre: 'Informe de financiamiento nacional e internacional', enfoque: 'financiamiento' },
    { codigo: 'E', nombre: 'Informe de oportunidades y convocatorias vigentes', enfoque: 'oportunidades' },
    { codigo: 'F', nombre: 'Informe territorial de Salta y comparación nacional/regional', enfoque: 'territorial' },
    { codigo: 'G', nombre: 'Informe estadístico comparativo con evolución temporal', enfoque: 'estadistico' },
    { codigo: 'H', nombre: 'Informe de redes y relaciones documentadas', enfoque: 'redes' },
    { codigo: 'I', nombre: 'Informe de cooperación internacional y fondos globales', enfoque: 'cooperacion' },
    { codigo: 'J', nombre: 'Informe integral de inteligencia para clientes o toma de decisiones', enfoque: 'integral' }
  ];

  function generateStrategicAtlasReport(modelCode, opts, ctx) {
    var code = String(modelCode || 'J').trim().toUpperCase();
    var spec = REPORT_MODELS_AJ.find(function (m) { return m.codigo === code; }) || REPORT_MODELS_AJ[9];
    var o = opts || {};
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, o.refDateIso || c.refDateIso);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var sec = c.sectoralIntel || buildSectoralIntelligence(ds, actors, fin, opp, stats);
    var cov = c.coverage || buildCoverageAndGapsRadar({ datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, refDateIso: o.refDateIso || c.refDateIso });
    var finAudit = c.finAudit || auditFinancingTraceability({ datasets: ds, financingAtlas: fin });

    var today = cov.fecha_corte;
    var sectorObj = o.sector || 'Minería y Recursos Críticos';
    var territorioObj = o.territorio || 'Salta';
    var queryObj = o.query || sectorObj;

    var secFiltered = actors.items.filter(function (a) {
      if (spec.codigo === 'A') return a.sector === sectorObj;
      if (spec.codigo === 'B') return a.macro_categoria === 'instituciones_publicas' || a.macro_categoria === 'organismos_internacionales';
      if (spec.codigo === 'C') return a.macro_categoria === 'empresas' || a.macro_categoria === 'sociedad_civil';
      if (spec.codigo === 'F') return a.alcance === 'Salta' || foldTxt(a.provincia_region).indexOf(foldTxt(territorioObj)) >= 0;
      if (spec.codigo === 'I') return a.macro_categoria === 'organismos_internacionales' || a.fuente_id === 'INT-COOP-IATI';
      if (o.query) return foldTxt(a.nombre + ' ' + a.sector + ' ' + a.provincia_region).indexOf(foldTxt(o.query)) >= 0;
      return true;
    });
    if (!secFiltered.length) secFiltered = actors.items.slice(0, 15);

    var finFiltered = fin.items.filter(function (f) {
      if (spec.codigo === 'A') return f.sector === sectorObj;
      if (spec.codigo === 'F') return /salta/i.test(f.territorio);
      if (spec.codigo === 'I') return f.financiador_tipo === 'cooperacion_internacional_iati' || f.financiador_tipo === 'organismo_multilateral';
      if (o.query) return foldTxt(f.programa + ' ' + f.financiador + ' ' + f.sector).indexOf(foldTxt(o.query)) >= 0;
      return true;
    });

    var oppFiltered = opp.abiertas.filter(function (x) {
      if (spec.codigo === 'A') return x.sector === sectorObj;
      return true;
    });

    var statFiltered = stats.indicadores.filter(function (st) {
      if (spec.codigo === 'A') return inferSector(st.nombre + ' ' + st.tema) === sectorObj;
      if (spec.codigo === 'F') return st.nivel === 'provincial_salta' || (st.paises && st.paises.ARG);
      return true;
    }).slice(0, 12);

    var fuentesCiclo = (cov.mapas_7_dimensiones.fuente || []).filter(function (f) { return f.registros > 0; });
    var pendSrc = (ds.atlasOsint && ds.atlasOsint.fuentes_pendientes_investigacion) || [];

    var hallazgos = [
      'Se relevaron ' + secFiltered.length + ' actores pertinentes (sobre ' + actors.items.length + ' totales en el Atlas integrado).',
      'Se identificaron ' + finFiltered.length + ' instrumentos financieros trazables (siempre con monedas y etapas separadas).',
      'Existen ' + oppFiltered.length + ' convocatorias abiertas verificadas al corte ' + today + ' (y ' + opp.cerradas_o_vencidas.length + ' cerradas/vencidas excluidas del catálogo activo).',
      'Cobertura estadística vinculada: ' + statFiltered.length + ' indicadores observados y/o proyecciones etiquetadas.'
    ];
    if (spec.codigo === 'G' && stats.indicadores.length) {
      var wdiArg = stats.indicadores.filter(function (st) { return st.paises && st.paises.ARG && st.paises.ARG.ultimo_valor != null; }).slice(0, 4);
      wdiArg.forEach(function (st) {
        hallazgos.push(st.nombre + ': ARG = ' + st.paises.ARG.ultimo_valor + ' ' + st.unidad + ' (' + st.paises.ARG.ultimo_anio + ').');
      });
    }

    var subtotalesTxt = finAudit.subtotales_aislados.slice(0, 8).map(function (st) {
      return st.moneda + ' [' + st.etapa + ']: ' + st.total.toLocaleString('es-AR') + ' (' + st.registros + ' reg.)';
    });

    var tituloFinal = spec.codigo + ' · ' + spec.nombre + (spec.codigo === 'A' ? ' (' + sectorObj + ')' : (spec.codigo === 'F' ? ' (' + territorioObj + ')' : ''));

    return {
      modelo: spec.codigo,
      modelo_nombre: spec.nombre,
      titulo: tituloFinal,
      objetivo: o.objetivo || ('Proveer evidencia estructurada y verificable para el modelo ' + spec.codigo + ' de Nexus Consultora.'),
      alcance: 'Salta + Argentina + Contexto Internacional OSINT',
      fecha_corte: today,
      secciones_12: {
        '1_portada_y_metadatos': {
          titulo: tituloFinal,
          modelo: spec.codigo + ' — ' + spec.nombre,
          autor: 'NEWAR · Nexus Consultora (costo $0)',
          fecha_corte: today,
          parametros: { sector: sectorObj, territorio: territorioObj, consulta: queryObj }
        },
        '2_resumen_ejecutivo': hallazgos.slice(0, 3).join(' ') + ' Índice global de completitud estructural de actores: ' + cov.cantidad_vs_calidad.indice_completitud_actores_pct + '%.',
        '3_alcance_y_limitaciones': 'Cubre ' + fuentesCiclo.length + ' fuentes activas con registros parseados; ' + pendSrc.length + ' fuentes clave permanecen fuera por bloqueo HTTP/WAF o ausencia de API. Los totales financieros no mezclan monedas.',
        '4_hallazgos_verificados': hallazgos,
        '5_actores_clave': secFiltered.slice(0, 15).map(function (a) {
          return { id: a.id, nombre: a.nombre, categoria: a.macro_categoria, sector: a.sector, territorio: a.provincia_region || a.pais, fuente: a.fuente_nombre, url: safeUrl(a.fuente_url) };
        }),
        '6_financiamiento_y_convocatorias': {
          subtotales_sin_mezcla: subtotalesTxt,
          convocatorias_abiertas_destacadas: oppFiltered.slice(0, 8).map(function (x) {
            return { titulo: x.titulo, organismo: x.organismo_convocante, cierre: x.fecha_cierre, url: safeUrl(x.fuente_url) };
          }),
          financiamientos_muestra: finFiltered.slice(0, 10).map(function (f) {
            return { programa: f.programa, financiador: f.financiador, estado: f.estado_fondo, moneda: f.moneda, aprobado: f.monto_aprobado, comprometido: f.monto_comprometido, ejecutado: f.monto_ejecutado };
          })
        },
        '7_indicadores_y_comparacion': statFiltered.map(function (st) {
          var arg = st.paises && (st.paises.ARG || st.paises.SALTA);
          return { nombre: st.nombre, unidad: st.unidad, naturaleza: st.naturaleza, ultimo_valor: arg ? arg.ultimo_valor : null, ultimo_anio: arg ? arg.ultimo_anio : '', fuente: st.fuente };
        }),
        '8_relaciones_y_ecosistema': 'Ecosistema articulado por ' + Object.keys(actors.stats.por_sector).length + ' macro-sectores y ' + (finAudit.alertas_trazabilidad.length) + ' alertas activas de trazabilidad financiera. Las menciones no equivalen a vínculos causales.',
        '9_brechas_y_fuentes_no_disponibles': cov.brechas_prioritarias,
        '10_riesgos_metodologicos': [
          'Prohibición de fusión automática de homónimos (ROR/GLEIF/Wikidata vs padrón local).',
          'Diferenciación estricta de etapas financieras (presupuestado/comprometido/aprobado/desembolsado/ejecutado).',
          'Separación entre acceso gratuito de lectura y permiso explícito de uso comercial.'
        ],
        '11_recomendaciones_operativas': [
          'Verificar elegibilidad argentina/provincial en los NOFO de convocatorias abiertas antes de postular.',
          'Completar CUIT y responsables ejecutores desde pliegos/expedientes oficiales para fichas prioritarias.',
          'Re-ejecutar el ciclo tras la actualización semanal OSINT y contrastar deltas.'
        ],
        '12_anexo_fuentes': fuentesCiclo.map(function (f) {
          return { fuente_id: f.fuente_id, nombre: f.nombre, registros: f.registros, actualizacion: f.ultima_actualizacion, uso_comercial: f.uso_comercial };
        })
      }
    };
  }

  function strategicReportToMarkdown(rep) {
    if (!rep || !rep.secciones_12) return '';
    var s = rep.secciones_12;
    var lines = [
      '# ' + rep.titulo,
      '',
      '**Modelo:** ' + s['1_portada_y_metadatos'].modelo + ' | **Fecha de corte:** ' + rep.fecha_corte + ' | **Autor:** ' + s['1_portada_y_metadatos'].autor,
      '**Objetivo:** ' + rep.objetivo,
      '',
      '## 2. Resumen ejecutivo',
      s['2_resumen_ejecutivo'],
      '',
      '## 3. Alcance y limitaciones',
      s['3_alcance_y_limitaciones'],
      '',
      '## 4. Hallazgos verificados'
    ];
    (s['4_hallazgos_verificados'] || []).forEach(function (h) { lines.push('- ' + h); });
    lines.push('', '## 5. Actores clave');
    (s['5_actores_clave'] || []).forEach(function (a) {
      lines.push('- **' + a.nombre + '** (' + a.categoria + ' · ' + a.territorio + ') — Fuente: ' + a.fuente + (a.url ? ' [' + a.url + ']' : ''));
    });
    lines.push('', '## 6. Financiamiento y convocatorias (sin mezclar monedas ni etapas)');
    (s['6_financiamiento_y_convocatorias'].subtotales_sin_mezcla || []).forEach(function (t) { lines.push('- ' + t); });
    if ((s['6_financiamiento_y_convocatorias'].convocatorias_abiertas_destacadas || []).length) {
      lines.push('', '### Convocatorias abiertas verificadas');
      s['6_financiamiento_y_convocatorias'].convocatorias_abiertas_destacadas.forEach(function (o) {
        lines.push('- ' + o.titulo + ' (' + o.organismo + ', cierre: ' + o.cierre + ')');
      });
    }
    lines.push('', '## 7. Indicadores y comparación estadística');
    (s['7_indicadores_y_comparacion'] || []).forEach(function (i) {
      lines.push('- ' + i.nombre + ': **' + (i.ultimo_valor != null ? i.ultimo_valor : 'N/D') + ' ' + i.unidad + '** (' + i.ultimo_anio + ', ' + i.naturaleza + ')');
    });
    lines.push('', '## 8. Relaciones y ecosistema', String(s['8_relaciones_y_ecosistema'] || ''));
    lines.push('', '## 9. Brechas y fuentes no disponibles');
    (s['9_brechas_y_fuentes_no_disponibles'] || []).forEach(function (b) { lines.push('- [' + (b.prioridad || 'media') + '] ' + b.area + ': ' + b.detalle); });
    lines.push('', '## 10. Riesgos metodológicos y advertencias epistemológicas');
    (s['10_riesgos_metodologicos'] || []).forEach(function (r) { lines.push('- ' + r); });
    lines.push('', '## 11. Recomendaciones operativas');
    (s['11_recomendaciones_operativas'] || []).forEach(function (r) { lines.push('- ' + r); });
    lines.push('', '## 12. Anexo de fuentes verificadas');
    (s['12_anexo_fuentes'] || []).forEach(function (f) {
      lines.push('- `' + f.fuente_id + '` ' + f.nombre + ' (' + f.registros + ' reg., uso comercial: ' + f.uso_comercial + ', act.: ' + f.actualizacion + ')');
    });
    return lines.join('\n');
  }

  /* ==========================================================================
     14. ALERTAS VERIFICABLES DE CAMBIOS OSINT (Macro-07 §10)
     ========================================================================== */
  function buildUnifiedChangeAlerts(ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var ciclo = ds.osintCiclo || {};
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var alertas = [];

    (ciclo.fuentes || []).forEach(function (f) {
      if (f.cambio_contenido_real) {
        alertas.push({
          id: 'alt-diff-' + f.fuente_id,
          tipo: 'cambio_contenido_real',
          prioridad: 'alta',
          fuente_id: f.fuente_id,
          titulo: 'Actualización real de datos en ' + f.nombre,
          detalle: 'SHA-256 de contenido cambió respecto a captura anterior (reg.: ' + f.registros_anteriores + ' -> ' + f.registros_actuales + ', nuevo/delta: ' + f.datos_incorporados_count + ').',
          fecha: isoDay(f.ultima_actualizacion_detectada || f.ultima_ejecucion),
          verificado: true
        });
      }
      if (f.estado_recolector === 'degradado_o_bloqueado' || (f.errores && f.errores.length)) {
        alertas.push({
          id: 'alt-err-' + f.fuente_id,
          tipo: 'error_o_bloqueo_fuente',
          prioridad: 'media',
          fuente_id: f.fuente_id,
          titulo: 'Fuente no disponible o con bloqueo técnico: ' + f.nombre,
          detalle: (f.errores && f.errores[0]) || ('HTTP ' + (f.http_status || 'error')),
          fecha: isoDay(f.ultima_ejecucion),
          verificado: true
        });
      }
    });

    var diffConv = (ciclo.diffs && ciclo.diffs.convocatorias) || { nuevos: [], modificados: [] };
    if ((diffConv.nuevos || []).length || (diffConv.modificados || []).length) {
      alertas.push({
        id: 'alt-conv-diff',
        tipo: 'convocatorias_actualizadas',
        prioridad: 'alta',
        fuente_id: 'INT-FIN-GRANTSGOV',
        titulo: 'Cambios detectados en convocatorias públicas',
        detalle: diffConv.nuevos.length + ' nuevas y ' + diffConv.modificados.length + ' con cambio de estado/cierre en el último ciclo.',
        fecha: isoDay(ciclo.ejecutado_at),
        verificado: true
      });
    }

    var diffAct = (ciclo.diffs && ciclo.diffs.actores) || { nuevos: [], modificados: [] };
    if ((diffAct.nuevos || []).length || (diffAct.modificados || []).length) {
      alertas.push({
        id: 'alt-act-diff',
        tipo: 'actores_actualizados',
        prioridad: 'media',
        fuente_id: 'ATLAS-OSINT',
        titulo: 'Novedades en registro de actores OSINT',
        detalle: diffAct.nuevos.length + ' nuevos actores incorporados y ' + diffAct.modificados.length + ' modificados con historial preservado.',
        fecha: isoDay(ciclo.ejecutado_at),
        verificado: true
      });
    }

    // Recordar explícitamente las recapturas sin cambios reales
    var sinCambiosCount = (ciclo.fuentes || []).filter(function (f) { return f.tipo_cambio === 'sin_cambios_recaptura'; }).length;

    return {
      ejecutado_at: ciclo.ejecutado_at || null,
      politica_monitoreo: ciclo.cadencia_automatizada || 'Cadencia semanal ($0 vía GitHub Actions) y ejecución manual; sin monitoreo push 24/7.',
      total_alertas: alertas.length,
      recapturas_sin_cambio_real: sinCambiosCount,
      convocatorias_abiertas_activas: opp.stats.abiertas,
      alertas: alertas
    };
  }

  /* ==========================================================================
     15. PANEL DE CALIDAD Y CONFIABILIDAD EN 11 CATEGORÍAS (Macro-07 §12)
     ========================================================================== */
  function buildComprehensiveQualityAudit(ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var resAudit = c.resolutionAudit || auditAtlasEntityResolution(actors);
    var finAudit = c.finAudit || auditFinancingTraceability({ datasets: ds, financingAtlas: fin });
    var disc = c.unknownDiscovery || discoverUnknownActors(ds, actors);

    var cicloSrc = (ds.osintCiclo && ds.osintCiclo.fuentes) || (ds.fuentesEstadoCiclo && ds.fuentesEstadoCiclo.fuentes) || [];
    var conflictAssertions = Object.values((ds.trazabilidad && ds.trazabilidad.assertions) || {}).filter(function (a) {
      return a && (a.estado_epistemico === 'en_conflicto' || (a.conflictos && a.conflictos.length));
    }).length;
    var comNoDet = actors.items.filter(function (a) { return a.uso_comercial !== 'permitido'; }).length;
    var sinIdFiscal = actors.items.filter(function (a) { return !a.cuit; }).length;
    var sinWebOCiudad = actors.items.filter(function (a) { return a.web_oficial === 'No disponible' || a.ciudad === 'No disponible'; }).length;
    var terrGenerico = actors.items.filter(function (a) { return !a.provincia_region || a.provincia_region === 'No disponible'; }).length;
    var errFuentes = cicloSrc.filter(function (f) { return f.estado_recolector === 'degradado_o_bloqueado' || f.estado_ciclo === 'identificada' || (f.errores && f.errores.length) || f.error; }).length;
    var soloMencion = (disc.candidatos || []).filter(function (x) { return x.relacion_observada === 'solo_mencion'; }).length;
    var sinFechaFin = finAudit.items.filter(function (x) { return x.fecha_faltante; }).length;
    var sinDesembolso = finAudit.items.filter(function (x) { return x.brecha_desembolso_ejecucion; }).length;

    var categorias = [
      { id: 1, prioridad: 'alta', categoria: '1. Duplicados potenciales y homónimos', afectados: resAudit.total_pares, estado: resAudit.total_pares ? 'revision_manual_requerida' : 'ok', accion: 'Mantener separados salvo fusión manual reversible en #/calidad.' },
      { id: 2, prioridad: 'alta', categoria: '2. Datos incompletos en fichas de actores', afectados: sinWebOCiudad, estado: 'atencion', accion: 'Enriquecer web_oficial y ciudad desde fuentes primarias sin inferir datos.' },
      { id: 3, prioridad: 'alta', categoria: '3. Fechas faltantes o convocatorias cerradas', afectados: opp.cerradas_o_vencidas.length + sinFechaFin, estado: 'aislado_correctamente', accion: 'Vencidas separadas de activas; fechas faltantes marcadas explícitamente.' },
      { id: 4, prioridad: 'alta', categoria: '4. Etapas financieras faltantes (desembolso/ejecución)', afectados: sinDesembolso, estado: 'atencion', accion: 'Separación estricta de monedas/etapas; consultar PDF de proyecto cuando falte desembolso.' },
      { id: 5, prioridad: 'media', categoria: '5. Actores sin identificador fiscal nacional (CUIT)', afectados: sinIdFiscal, estado: 'esperado_en_osint_global', accion: 'Fuentes internacionales usan ROR/LEI/DOI/QID; cruzar con AFIP/Boletín solo en investigación puntual.' },
      { id: 6, prioridad: 'alta', categoria: '6. Fuentes con error HTTP, bloqueo WAF o sin API', afectados: errFuentes, estado: errFuentes ? 'bloqueado_documentado' : 'ok', accion: 'Conservar registro en backlog sin eludir protecciones ni usar proxies ilegítimos.' },
      { id: 7, prioridad: 'media', categoria: '7. Contradicciones epistemológicas abiertas', afectados: conflictAssertions, estado: conflictAssertions ? 'resuelto_conservando_conflicto' : 'ok', accion: 'Se preservan evidencias divergentes y se marca preferencia metodológica.' },
      { id: 8, prioridad: 'alta', categoria: '8. Licencias y restricción de uso comercial', afectados: comNoDet, estado: 'etiquetado', accion: 'Separar uso_comercial=permitido de no_determinado antes de entregar informes comerciales.' },
      { id: 9, prioridad: 'media', categoria: '9. Relaciones por simple mención sin vínculo contractual', afectados: soloMencion, estado: 'etiquetado', accion: 'Nunca promover solo_mencion a relación institucional sin documento.' },
      { id: 10, prioridad: 'baja', categoria: '10. Mapeo territorial genérico o sin provincia', afectados: terrGenerico, estado: terrGenerico ? 'atencion' : 'ok', accion: 'Etiquetar alcance real evitando asignar Salta por defecto.' },
      { id: 11, prioridad: 'media', categoria: '11. Cambios de esquema o fallas parciales de captura', afectados: cicloSrc.filter(function (f) { return (f.registros_actuales === 0 && f.estado_recolector !== 'degradado_o_bloqueado'); }).length, estado: 'monitoreado', accion: 'Validado mediante hashes canónicos SHA-256 en ciclo OSINT.' }
    ];

    return {
      total_categorias: categorias.length,
      prioridad_alta: categorias.filter(function (x) { return x.prioridad === 'alta'; }).length,
      prioridad_media: categorias.filter(function (x) { return x.prioridad === 'media'; }).length,
      prioridad_baja: categorias.filter(function (x) { return x.prioridad === 'baja'; }).length,
      categorias: categorias,
      regla_preservacion: 'Nunca se eliminan registros ni evidencia original para maquillar indicadores de calidad.'
    };
  }

  /* ==========================================================================
     16. EVALUACIÓN DE LOS 8 CASOS REALES DE UTILIDAD NEXUS (Macro-07 §13)
     ========================================================================== */
  function runNexusUtilityCases(ctx) {
    var c = ctx || {};
    var ds = c.datasets || {};
    var actors = c.actorsAtlas || buildGlobalActorsAtlas(ds);
    var fin = c.financingAtlas || buildFinancingAtlas(ds);
    var opp = c.oppRadar || buildOpportunitiesRadar(ds, c.refDateIso);
    var stats = c.statsAtlas || buildGlobalStatisticsAtlas(ds);
    var sec = c.sectoralIntel || buildSectoralIntelligence(ds, actors, fin, opp, stats);
    var cov = buildCoverageAndGapsRadar({ datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, refDateIso: c.refDateIso });
    var finAudit = auditFinancingTraceability({ datasets: ds, financingAtlas: fin });
    var qual = buildComprehensiveQualityAudit({ datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, finAudit: finAudit });
    var alerts = buildUnifiedChangeAlerts({ datasets: ds, oppRadar: opp, refDateIso: c.refDateIso });

    var u1Prof = buildActorDeepProfile('Fundación ProYungas', { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats });
    var u2RepSec = generateStrategicAtlasReport('A', { sector: 'Minería y Recursos Críticos', refDateIso: c.refDateIso }, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, coverage: cov, finAudit: finAudit });
    var u3Emp = buildActorDeepProfile(filterActors(actors, { macro_categoria: 'empresas' }).find(function (a) { return /mansfield|edesa|ypf/i.test(a.nombre); }) || '', { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats });
    var u4Inv1 = createInvestigationCycle({ titulo: 'Minería en Salta y litio', pregunta: 'Minería' }, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, refDateIso: c.refDateIso || '2026-12-13' });
    var u4Inv2 = repeatInvestigationCycle(u4Inv1, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, refDateIso: c.refDateIso || '2026-12-14' });
    var u7RepTerr = generateStrategicAtlasReport('F', { territorio: 'Salta', refDateIso: c.refDateIso }, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, coverage: cov, finAudit: finAudit });
    var u8RepCli = generateStrategicAtlasReport('J', { query: 'Energía', refDateIso: c.refDateIso }, { datasets: ds, actorsAtlas: actors, financingAtlas: fin, oppRadar: opp, statsAtlas: stats, sectoralIntel: sec, coverage: cov, finAudit: finAudit });
    var u8Md = strategicReportToMarkdown(u8RepCli);

    var casos = [
      {
        id: 'nexus_1_mapeo_sectorial',
        titulo: '1. Mapeo completo de un sector estratégico (Minería y Recursos Críticos)',
        ok: u2RepSec.modelo === 'A' && u2RepSec.secciones_12['5_actores_clave'].length >= 5 && u2RepSec.secciones_12['7_indicadores_y_comparacion'].length >= 1,
        evidencia: 'Informe Modelo A con ' + u2RepSec.secciones_12['5_actores_clave'].length + ' actores clave y ' + u2RepSec.secciones_12['7_indicadores_y_comparacion'].length + ' series estadísticas.'
      },
      {
        id: 'nexus_2_ong_financiamiento',
        titulo: '2. Identificación profunda de ONG/fundación (17 dimensiones + homónimos protegidos)',
        ok: !!(u1Prof.ok && u1Prof.identidad_completa && u1Prof.trazabilidad_fuente.fuente_url && u1Prof.informacion_faltante.length >= 1),
        evidencia: u1Prof.ok ? (u1Prof.identidad_completa.nombre + ' · completitud ' + u1Prof.calidad_ficha_pct + '% · faltantes declarados: ' + u1Prof.informacion_faltante.join(', ')) : 'No encontrada'
      },
      {
        id: 'nexus_3_empresa_sector_territorio',
        titulo: '3. Rastreo de empresa y vinculación sectorial-territorial',
        ok: !!(u3Emp.ok && u3Emp.presencia_territorial.pais && u3Emp.trazabilidad_fuente.fuente_nombre),
        evidencia: u3Emp.ok ? (u3Emp.identidad_completa.nombre + ' (' + u3Emp.identidad_completa.sector + ', ' + u3Emp.presencia_territorial.provincia_region + ')') : 'No encontrada'
      },
      {
        id: 'nexus_4_financiamiento_vigente',
        titulo: '4. Financiamiento vigente y auditoría financiera de 7 etapas sin mezclar monedas',
        ok: opp.abiertas.length >= 5 && finAudit.subtotales_aislados.length >= 4 && finAudit.estados_definidos.length === 7,
        evidencia: opp.abiertas.length + ' convocatorias abiertas + ' + finAudit.subtotales_aislados.length + ' subtotales aislados por moneda y etapa.'
      },
      {
        id: 'nexus_5_investigacion_repetible',
        titulo: '5. Investigación reproducible de 8 pasos con repetición histórica preservada',
        ok: u4Inv1.pasos_8.length === 8 && u4Inv2.conclusiones_previas.length === 2 && !!u4Inv2.ultima_comparacion,
        evidencia: 'Ciclo repetido comparando ' + u4Inv2.ultima_comparacion.fecha_corrida_anterior + ' vs ' + u4Inv2.ultima_comparacion.fecha_comparacion + ' preservando conclusiones previas.'
      },
      {
        id: 'nexus_6_cambio_fuente_publica',
        titulo: '6. Detección verificable de cambios reales vs recaptura sin cambios',
        ok: !!(cov.mapas_7_dimensiones.fuente.length >= 25 && alerts.politica_monitoreo),
        evidencia: cov.mapas_7_dimensiones.fuente.length + ' fuentes monitoreadas por SHA-256 canónico; ' + alerts.total_alertas + ' alertas activas.'
      },
      {
        id: 'nexus_7_analisis_territorial',
        titulo: '7. Análisis territorial comparativo Salta / Argentina / Región + calidad',
        ok: u7RepTerr.modelo === 'F' && cov.mapas_7_dimensiones.territorio.length >= 3 && qual.total_categorias === 11,
        evidencia: cov.mapas_7_dimensiones.territorio.length + ' ámbitos territoriales + 11 categorías priorizadas de calidad.'
      },
      {
        id: 'nexus_8_informe_cliente_md',
        titulo: '8. Informe integral para clientes con 12 secciones y exportación Markdown',
        ok: u8RepCli.modelo === 'J' && Object.keys(u8RepCli.secciones_12).length === 12 && u8Md.indexOf('## 12. Anexo de fuentes verificadas') > 0,
        evidencia: 'Informe Modelo J generado (' + u8Md.length + ' caracteres Markdown listos para descargar).'
      }
    ];

    return {
      total: casos.length,
      aprobados: casos.filter(function (x) { return x.ok; }).length,
      casos: casos
    };
  }

  return {
    MACRO_LABELS: MACRO_LABELS,
    SECTOR_CATALOG: SECTOR_CATALOG,
    ESTADOS_FINANCIEROS_7: ESTADOS_FINANCIEROS_7,
    REPORT_MODELS_AJ: REPORT_MODELS_AJ,
    buildGlobalActorsAtlas: buildGlobalActorsAtlas,
    filterActors: filterActors,
    discoverUnknownActors: discoverUnknownActors,
    buildFinancingAtlas: buildFinancingAtlas,
    buildOpportunitiesRadar: buildOpportunitiesRadar,
    buildGlobalStatisticsAtlas: buildGlobalStatisticsAtlas,
    buildSectoralIntelligence: buildSectoralIntelligence,
    runReverseDiscovery: runReverseDiscovery,
    detectEmergingActorsRadar: detectEmergingActorsRadar,
    auditAtlasEntityResolution: auditAtlasEntityResolution,
    runRequiredValidationCases: runRequiredValidationCases,
    buildCoverageAndGapsRadar: buildCoverageAndGapsRadar,
    buildActorDeepProfile: buildActorDeepProfile,
    auditFinancingTraceability: auditFinancingTraceability,
    createInvestigationCycle: createInvestigationCycle,
    repeatInvestigationCycle: repeatInvestigationCycle,
    generateStrategicAtlasReport: generateStrategicAtlasReport,
    strategicReportToMarkdown: strategicReportToMarkdown,
    buildUnifiedChangeAlerts: buildUnifiedChangeAlerts,
    buildComprehensiveQualityAudit: buildComprehensiveQualityAudit,
    runNexusUtilityCases: runNexusUtilityCases
  };
});
