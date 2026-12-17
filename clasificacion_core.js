/* ===== NEWAR · Macro 11 — Taxonomía y Clasificación Universal (clasificacion_core.js) =====
   UMD: Browser (window.NewarClasificacionCore) + Node.js (module.exports).
   Separa dimensiones ortogonales sin mezclar categorías:
   1) Categoría funcional / Subcategoría
   2) Naturaleza del contenido (16 tipos)
   3) Ámbito territorial (6 niveles)
   4) Tema o dominio (21 temas)
   5) Actor / entidad (12 tipos)
   6) Estado epistémico (9 estados)
   7) Entorno / permiso (public, clientes, owner)
   8) Estado real de implementación (implementado, parcial, diseñado, pendiente) */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root && typeof root === 'object') {
    root.NewarClasificacionCore = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof window !== 'undefined' ? window : this), function () {
  'use strict';

  var FUNCTIONAL_CATEGORIES = [
    { id: 'panorama_temporal', label: 'Panorama e inteligencia temporal', description: 'Lecturas rápidas de 6h, 12h, 24h, resúmenes diarios, TV en vivo y archivo de prensa.' },
    { id: 'seguimiento_electoral', label: 'Centro Electoral Salta y Argentina', description: 'Convocatorias oficiales, cronograma, autoridades electorales, cargos, frentes, encuestas y escrutinio.' },
    { id: 'exploracion_busqueda', label: 'Exploración, búsqueda y lenguaje', description: 'Búsqueda avanzada con operadores, glosarios, tendencias léxicas y alertas.' },
    { id: 'actores_relaciones', label: 'Actores, poder y grafos', description: 'Nóminas, autoridades de poderes, trayectorias, homónimos y red de relaciones.' },
    { id: 'instituciones_normas', label: 'Instituciones, legislación y actos oficiales', description: 'Ejecutivo, Legislativo, Judicial, órdenes del día, mayorías, hemiciclo y boletines oficiales.' },
    { id: 'territorio_economia', label: 'Territorio, economía, obras y estadísticas', description: 'Mapas departamentales/municipales, obras públicas, licitaciones, BCRA, INDEC y Mundo.' },
    { id: 'investigacion_entregables', label: 'Investigación, estrategia y entregables', description: 'Dossiers, casos, espacio clientes, estrategia, verificación y exportación de informes.' },
    { id: 'plataforma_gobierno', label: 'Plataforma, clasificación, fuentes y gobierno', description: 'Auditoría de fuentes, calidad de datos, trazabilidad, clasificación universal y consola NEWAR OWNER.' }
  ];

  var CONTENT_NATURES = [
    { id: 'noticia', label: 'Noticia periodística' },
    { id: 'evento_agrupado', label: 'Evento agrupado (clúster multi-fuente)' },
    { id: 'declaracion_cita', label: 'Declaración textual o cita atribuida' },
    { id: 'norma_decreto', label: 'Norma, decreto, resolución o ley' },
    { id: 'documento_oficial', label: 'Documento o acto oficial' },
    { id: 'sesion_agenda', label: 'Sesión, orden del día o temario legislativo' },
    { id: 'licitacion_contratacion', label: 'Licitación o contratación pública' },
    { id: 'obra_publica', label: 'Obra pública georreferenciada' },
    { id: 'indicador_estadistico', label: 'Indicador o serie estadística oficial' },
    { id: 'cronograma_electoral', label: 'Hito o cronograma electoral' },
    { id: 'candidatura_lista', label: 'Candidatura, lista o frente electoral' },
    { id: 'encuesta_electoral', label: 'Encuesta electoral publicada con ficha técnica' },
    { id: 'resultado_electoral', label: 'Escrutinio o resultado electoral' },
    { id: 'alerta_verificada', label: 'Alerta de cambio, brecha o vencimiento' },
    { id: 'dossier_investigacion', label: 'Dossier, caso o análisis estratégico' },
    { id: 'informe_exportable', label: 'Informe, reporte o exportación estructurada' }
  ];

  var TERRITORY_LEVELS = [
    { id: 'municipal', label: 'Municipal / Local (60 municipios de Salta)' },
    { id: 'departamental', label: 'Departamental (23 departamentos de Salta)' },
    { id: 'salta', label: 'Provincial · Salta' },
    { id: 'argentina', label: 'Nacional · Argentina' },
    { id: 'latam', label: 'Regional · América Latina / Otras provincias' },
    { id: 'mundo', label: 'Internacional / Global' }
  ];

  var TOPICS = [
    { id: 'politica_gobierno', label: 'Política y gobierno' },
    { id: 'elecciones', label: 'Elecciones y sistema electoral' },
    { id: 'legislacion_normas', label: 'Legislación y decretos' },
    { id: 'justicia_causas', label: 'Justicia y causas' },
    { id: 'economia_precios', label: 'Economía y precios' },
    { id: 'finanzas_mercados', label: 'Finanzas y mercados' },
    { id: 'empresas_sectores', label: 'Empresas y sectores' },
    { id: 'contrataciones_presupuesto', label: 'Contrataciones y presupuesto público' },
    { id: 'obra_publica_servicios', label: 'Obra pública y servicios' },
    { id: 'seguridad', label: 'Seguridad y orden público' },
    { id: 'educacion', label: 'Educación y universidades' },
    { id: 'salud', label: 'Salud pública' },
    { id: 'trabajo_gremios', label: 'Trabajo, paritarias y gremios' },
    { id: 'mineria_energia', label: 'Minería y energía' },
    { id: 'agro_produccion', label: 'Agro y producción' },
    { id: 'transporte_infraestructura', label: 'Transporte e infraestructura' },
    { id: 'ciencia_tecnologia', label: 'Ciencia y tecnología' },
    { id: 'clima_ambiente', label: 'Clima y ambiente' },
    { id: 'turismo', label: 'Turismo y cultura' },
    { id: 'sociedad_civil', label: 'Sociedad civil, ONGs e instituciones' },
    { id: 'relaciones_internacionales', label: 'Relaciones internacionales y multilateralismo' }
  ];

  var ACTOR_TYPES = [
    { id: 'persona_funcionario', label: 'Persona / funcionario público' },
    { id: 'candidato_precandidato', label: 'Candidato / precandidato' },
    { id: 'partido_frente', label: 'Partido, alianza o frente electoral' },
    { id: 'bloque_legislativo', label: 'Bloque legislativo' },
    { id: 'organismo_publico', label: 'Organismo público / ministerio' },
    { id: 'autoridad_electoral', label: 'Autoridad electoral (Tribunal Electoral / CNE / DINE)' },
    { id: 'poder_judicial', label: 'Poder Judicial / tribunal' },
    { id: 'municipio_concejo', label: 'Municipio / Concejo Deliberante' },
    { id: 'empresa_contratista', label: 'Empresa, cámara empresaria o contratista' },
    { id: 'medio_comunicacion', label: 'Medio de comunicación' },
    { id: 'encuestadora_consultora', label: 'Encuestadora o consultora' },
    { id: 'organismo_internacional', label: 'Organismo multilateral o internacional' }
  ];

  var EPISTEMIC_STATES = [
    { id: 'oficial_confirmado', label: 'Oficial confirmado', description: 'Respaldado en documento o registro oficial primario con URL verificable.' },
    { id: 'secundario_verificado', label: 'Secundario verificado', description: 'Corroborado en prensa o fuente técnica secundaria con atribución explícita.' },
    { id: 'estimacion_tecnica', label: 'Estimación técnica', description: 'Cálculo reproducible sobre registros existentes (ej. HHI, índice de Banzhaf, Z-score); no es dato oficial directo.' },
    { id: 'pendiente_verificacion', label: 'Pendiente de verificación', description: 'Mencionado o previsto normativamente, sin confirmación documental primaria cargada todavía.' },
    { id: 'discrepancia_abierta', label: 'Discrepancia abierta', description: 'Dos fuentes o documentos registran datos o fechas divergentes.' },
    { id: 'no_confirmado', label: 'No confirmado', description: 'Versión o mención preliminar de prensa sin acto formal respaldatorio.' },
    { id: 'hipotesis_trabajo', label: 'Hipótesis de trabajo', description: 'Línea analítica formulada por analista para contraste documental.' },
    { id: 'proyeccion_teorica_no_predictiva', label: 'Escenario teórico no predictivo', description: 'Simulación aritmética (D’Hondt/mayorías) basada en supuestos editables; nunca predice resultados reales.' },
    { id: 'sin_dato_verificado', label: 'Sin dato verificado', description: 'Información no disponible en las fuentes recolectadas.' }
  ];

  var STATUS_TYPES = ['implementado', 'parcial', 'diseñado', 'pendiente'];

  function entry(id, route, title, functionalCategory, subcategory, opts) {
    var o = opts || {};
    return {
      id: id,
      route: route,
      title: title,
      functional_category: functionalCategory,
      subcategory: subcategory,
      content_natures: o.content_natures || ['noticia'],
      territories: o.territories || ['salta'],
      topics: o.topics || ['politica_gobierno'],
      actor_types: o.actor_types || ['organismo_publico'],
      epistemic_default: o.epistemic_default || 'secundario_verificado',
      availability: o.availability || ['public', 'clientes', 'owner'],
      status: o.status || 'implementado',
      filters: o.filters || [],
      outputs: o.outputs || ['Vista interactiva'],
      related_routes: o.related_routes || [],
      notes: o.notes || ''
    };
  }

  /* Inventario completo auditado de TODAS las rutas, pantallas, herramientas y subfunciones de NEWAR */
  var PLATFORM_CATALOG = [
    /* 1. Panorama e inteligencia temporal */
    entry('mod-inicio', '#/inicio', 'Inicio / Portada institucional', 'panorama_temporal', 'Portada y monitoreo rápido', {
      content_natures: ['evento_agrupado', 'indicador_estadistico', 'alerta_verificada'],
      territories: ['salta', 'argentina'],
      actor_types: ['persona_funcionario', 'organismo_publico', 'medio_comunicacion'],
      epistemic_default: 'secundario_verificado',
      filters: ['Ventana temporal', 'Búsqueda rápida', 'Áreas temáticas', 'Seguidos'],
      outputs: ['KPIs diarios', 'Resumen macroeconómico', 'Accesos directos'],
      related_routes: ['#/briefing', '#/resumen', '#/diario']
    }),
    entry('mod-briefing', '#/briefing', 'Briefing Ejecutivo (Últimas 6h / 12h / 24h / 48h / 7d)', 'panorama_temporal', 'Corte temporal y multi-dominio', {
      content_natures: ['noticia', 'evento_agrupado', 'documento_oficial', 'cronograma_electoral', 'alerta_verificada'],
      territories: ['salta', 'argentina', 'latam', 'mundo'],
      topics: ['politica_gobierno', 'elecciones', 'economia_precios', 'empresas_sectores', 'finanzas_mercados', 'legislacion_decretos', 'justicia_causas', 'relaciones_internacionales'],
      actor_types: ['medio_comunicacion', 'organismo_publico', 'persona_funcionario'],
      filters: ['Ventana (6h/12h/24h/48h/7d/rango)', 'Referencia (Último corte vs Tiempo real)', 'Orden cronológico', 'Categorías', 'Texto'],
      outputs: ['Resumen ejecutivo 13 dominios', 'Clústeres deduplicados', 'Oficiales recientes', 'Exportación TXT/MD']
    }),
    entry('mod-resumen', '#/resumen', 'Resumen Temporal Nacional / Provincial', 'panorama_temporal', 'Lectura horaria y diferencias entre ventanas', {
      content_natures: ['noticia', 'evento_agrupado', 'alerta_verificada'],
      territories: ['salta', 'argentina'],
      filters: ['1h', '6h', '12h', '24h', '7d', '30d', 'Histórico', 'Rango', 'Alcance', 'Modo referencia'],
      outputs: ['Hechos únicos vs publicaciones', 'Deltas nuevos vs actualizaciones', 'Continuidad y discrepancias']
    }),
    entry('mod-diario', '#/diario', 'Diario Político y Seguridad', 'panorama_temporal', 'Edición diaria agrupada por historia', {
      content_natures: ['noticia', 'evento_agrupado'],
      territories: ['salta', 'argentina'],
      topics: ['politica_gobierno', 'seguridad', 'economia_precios'],
      filters: ['Fecha', 'Sección', 'Ámbito', 'Tema', 'Subtema', 'Ministerio', 'Persona', 'Texto'],
      outputs: ['Resumen del día', 'Radar de temas en alza', 'Copia WhatsApp/Texto']
    }),
    entry('mod-radar', '#/radar', 'Radar Político Integrado', 'panorama_temporal', 'Monitoreo continuo y alertas', {
      content_natures: ['evento_agrupado', 'alerta_verificada'],
      territories: ['salta', 'argentina'],
      filters: ['Ventana temporal', 'Entidades', 'Señales'],
      outputs: ['Panel Radar integrado']
    }),
    entry('mod-envivo', '#/envivo', 'Pared En Vivo (TV pública YouTube)', 'panorama_temporal', 'Señales en vivo multipantalla', {
      content_natures: ['noticia'],
      territories: ['salta', 'argentina', 'mundo'],
      actor_types: ['medio_comunicacion'],
      epistemic_default: 'no_confirmado',
      filters: ['1 a 4 pantallas', 'Escenas guardadas', 'Audio único', 'Rotación'],
      outputs: ['Mosaico embebido sin retransmisión propia']
    }),
    entry('mod-notas', '#/notas', 'Archivo de Notas de Prensa', 'panorama_temporal', 'Búsqueda en hemeroteca y archivo mensual', {
      content_natures: ['noticia'],
      territories: ['salta', 'argentina'],
      filters: ['Medio', 'Ámbito', 'Desde/Hasta', 'Operadores comillas/exclusión', 'Archivo mensual histórico'],
      outputs: ['Lista cronológica de notas con enlace original']
    }),
    entry('mod-destacados', '#/destacados', 'Destacados locales (★)', 'panorama_temporal', 'Marcadores rápidos del navegador', {
      content_natures: ['noticia', 'documento_oficial', 'declaracion_cita'],
      epistemic_default: 'secundario_verificado',
      outputs: ['Lista local persistida en navegador']
    }),

    /* 2. Seguimiento electoral */
    entry('mod-elecciones', '#/elecciones', 'Centro Electoral Salta 2027 y Nacional', 'seguimiento_electoral', 'Convocatorias, cronograma, autoridades, candidaturas, encuestas y escrutinio', {
      content_natures: ['cronograma_electoral', 'candidatura_lista', 'encuesta_electoral', 'resultado_electoral', 'documento_oficial', 'alerta_verificada', 'noticia'],
      territories: ['municipal', 'departamental', 'salta', 'argentina'],
      topics: ['elecciones', 'politica_gobierno', 'legislacion_normas', 'justicia_causas'],
      actor_types: ['autoridad_electoral', 'partido_frente', 'candidato_precandidato', 'encuestadora_consultora', 'persona_funcionario'],
      epistemic_default: 'oficial_confirmado',
      filters: ['Subvistas (Centro Salta / Próximas / Candidatos / Resultados / Noticias / Escenarios)', 'Ventana temporal', 'Ámbito', 'Tipo de registro'],
      outputs: ['Fecha oficial 16/05/2027 auditada', 'Cronograma oficial vs pendiente', 'Encuestas con ficha técnica', 'Alertas electorales', 'Simulador D’Hondt teórico']
    }),
    entry('mod-elecciones-proximas', '#/elecciones/proximas', 'Elecciones · Próximas y Cronograma', 'seguimiento_electoral', 'Calendario oficial Salta y Nación', {
      content_natures: ['cronograma_electoral', 'documento_oficial'],
      territories: ['salta', 'argentina'],
      topics: ['elecciones'],
      actor_types: ['autoridad_electoral'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-elecciones-candidatos', '#/elecciones/candidatos', 'Elecciones · Candidatos y Partidos', 'seguimiento_electoral', 'Frentes, nóminas y listas con fuente', {
      content_natures: ['candidatura_lista', 'documento_oficial'],
      territories: ['salta', 'municipal', 'argentina'],
      topics: ['elecciones'],
      actor_types: ['candidato_precandidato', 'partido_frente'],
      epistemic_default: 'pendiente_verificacion',
      notes: 'Solo oficializa candidaturas con fuente verificable; pre-candidaturas de prensa quedan claramente separadas.'
    }),
    entry('mod-elecciones-resultados', '#/elecciones/resultados', 'Elecciones · Escrutinio y Resultados', 'seguimiento_electoral', 'Provisorio DINE / Definitivo Tribunal Electoral con embargo legal 21h', {
      content_natures: ['resultado_electoral', 'documento_oficial'],
      territories: ['salta', 'argentina'],
      topics: ['elecciones'],
      actor_types: ['autoridad_electoral'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-elecciones-escenarios', '#/elecciones/escenarios', 'Elecciones · Simulador D’Hondt (Escenarios teóricos)', 'seguimiento_electoral', 'Cálculo aritmético de bancas bajo supuestos', {
      content_natures: ['resultado_electoral'],
      territories: ['salta'],
      topics: ['elecciones', 'legislacion_normas'],
      epistemic_default: 'proyeccion_teorica_no_predictiva',
      notes: 'Simulación aritmética pura; no constituye encuesta ni pronóstico.'
    }),

    /* 3. Exploración y búsqueda */
    entry('mod-buscar', '#/buscar', 'Buscador Avanzado con Operadores', 'exploracion_busqueda', 'Consultas de nómina y prensa', {
      content_natures: ['noticia', 'persona_funcionario'],
      territories: ['salta', 'argentina'],
      actor_types: ['persona_funcionario', 'bloque_legislativo', 'medio_comunicacion'],
      filters: ['bloque:', 'depto:', 'cargo:', 'camara:', 'con:cv', 'sin:', 'comillas', 'sinónimos', 'exclusión'],
      outputs: ['Resultados cruzados personas + notas', 'Exportación CSV', 'Crear monitor']
    }),
    entry('mod-menciones', '#/menciones', 'Menciones en Prensa', 'exploracion_busqueda', 'Conteo por persona con precisión configurable', {
      content_natures: ['noticia', 'declaracion_cita'],
      actor_types: ['persona_funcionario', 'medio_comunicacion'],
      filters: ['Precisión título vs cuerpo', 'Medio', 'Sentimiento heurístico', 'Período']
    }),
    entry('mod-medios', '#/medios', 'Medios Nacionales y de Salta', 'exploracion_busqueda', 'Cobertura por portal y buscador nacional', {
      content_natures: ['noticia'],
      territories: ['salta', 'argentina'],
      actor_types: ['medio_comunicacion'],
      filters: ['Medio', 'Ámbito nacional/provincial', '30 días / 7 días']
    }),
    entry('mod-temas', '#/temas', 'Temas Seguidos y Ficha de Tema', 'exploracion_busqueda', 'Dossieres automáticos por tema configurado (#/tema/:id)', {
      content_natures: ['noticia', 'declaracion_cita'],
      territories: ['salta', 'argentina']
    }),
    entry('mod-palabras', '#/palabras', 'Palabras y Co-ocurrencias (#/palabra)', 'exploracion_busqueda', 'Léxico en titulares y asociación a funcionarios', {
      content_natures: ['noticia'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-eventos', '#/eventos', 'Eventos Conectados (72 h)', 'exploracion_busqueda', 'Agrupamiento automático multi-fuente', {
      content_natures: ['evento_agrupado'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-cruce', '#/cruce', 'Matriz de Cruce (Personas × Palabras)', 'exploracion_busqueda', 'Mapa de calor por co-aparición en titulares', {
      content_natures: ['noticia'],
      epistemic_default: 'estimacion_tecnica'
    }),

    /* 4. Actores, poder y grafos */
    entry('mod-personas', '#/personas', 'Nómina Completa de Personas y Ficha (#/persona/:id)', 'actores_relaciones', 'Identidad, cargos, vigencias calculadas y homónimos', {
      content_natures: ['documento_oficial', 'noticia', 'declaracion_cita'],
      territories: ['municipal', 'departamental', 'salta', 'argentina'],
      actor_types: ['persona_funcionario', 'bloque_legislativo', 'organismo_publico'],
      epistemic_default: 'oficial_confirmado',
      filters: ['Institución', 'Vigencia', 'Bloque', 'Con menciones', 'Solo seguidos', 'Comparador hasta 3', 'Exportación CSV']
    }),
    entry('mod-red', '#/red', 'Red de Relaciones Político-Institucionales', 'actores_relaciones', 'Grafo interactivo de co-menciones, bloques, departamentos y cúpulas', {
      content_natures: ['evento_agrupado', 'documento_oficial'],
      epistemic_default: 'estimacion_tecnica',
      filters: ['Tela completa', 'Co-menciones', 'Bloques', 'Departamentos', 'Capas', 'Camino más corto', 'Exportación SVG']
    }),
    entry('mod-conexiones', '#/conexiones', 'Explorador de Conexiones', 'actores_relaciones', 'Vínculos entre actores y organizaciones', {
      content_natures: ['documento_oficial', 'licitacion_contratacion'],
      epistemic_default: 'secundario_verificado'
    }),
    entry('mod-grafo', '#/grafo', 'Grafo Relacional Atlas / Entidades', 'actores_relaciones', 'Red ampliada de entidades públicas, empresas y organizaciones', {
      content_natures: ['documento_oficial', 'licitacion_contratacion'],
      epistemic_default: 'secundario_verificado'
    }),
    entry('mod-voz', '#/voz', 'Voz y Peso Legislativo vs Prensa', 'actores_relaciones', 'Proporción de bancas vs cobertura mediática', {
      content_natures: ['indicador_estadistico', 'noticia'],
      actor_types: ['bloque_legislativo', 'medio_comunicacion'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-organizaciones', '#/organizaciones', 'Organizaciones y Ficha (#/organizacion/:id)', 'actores_relaciones', 'Empresas, cámaras, ONGs, universidades y entes (Atlas OSINT)', {
      content_natures: ['documento_oficial', 'licitacion_contratacion'],
      territories: ['salta', 'argentina', 'mundo'],
      actor_types: ['empresa_contratista', 'organismo_publico', 'organismo_internacional']
    }),
    entry('mod-atlas', '#/atlas', 'Atlas OSINT Institucional y Territorial', 'actores_relaciones', 'Entidades, contratos, subsidios, sanciones, redes y fuentes abiertas', {
      content_natures: ['documento_oficial', 'licitacion_contratacion', 'obra_publica'],
      territories: ['municipal', 'salta', 'argentina', 'mundo'],
      topics: ['sociedad_civil', 'contrataciones_presupuesto', 'empresas_sectores', 'ciencia_tecnologia', 'relaciones_internacionales'],
      actor_types: ['empresa_contratista', 'organismo_publico', 'organismo_internacional'],
      epistemic_default: 'oficial_confirmado',
      filters: ['8 subpestañas especializadas', 'Búsqueda por entidad/CUIT', 'Licencia y verificación'],
      status: 'implementado'
    }),

    /* 5. Instituciones, legislación y actos oficiales */
    entry('mod-ejecutivo', '#/ejecutivo', 'Poder Ejecutivo de Salta', 'instituciones_normas', 'Gobernación, Jefatura de Gabinete, ministerios y línea histórica', {
      content_natures: ['documento_oficial', 'norma_decreto'],
      territories: ['salta'],
      actor_types: ['organismo_publico', 'persona_funcionario'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-legislativo', '#/legislativo', 'Poder Legislativo de Salta y Nación', 'instituciones_normas', 'Senado, Diputados, Concejo Deliberante y delegación nacional', {
      content_natures: ['documento_oficial'],
      territories: ['salta', 'municipal', 'argentina'],
      actor_types: ['bloque_legislativo', 'persona_funcionario'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-judicial', '#/judicial', 'Poder Judicial y Autoridades Judiciales', 'instituciones_normas', 'Corte de Justicia, Ministerio Público, Tribunal Electoral y causas', {
      content_natures: ['documento_oficial', 'norma_decreto'],
      territories: ['salta', 'argentina'],
      topics: ['justicia_causas', 'elecciones'],
      actor_types: ['poder_judicial', 'autoridad_electoral'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-sesiones', '#/sesiones', 'Sesiones: Órdenes del Día y Planes de Labor', 'instituciones_normas', 'Temarios previos de 4 cámaras legislativas', {
      content_natures: ['sesion_agenda', 'norma_decreto'],
      territories: ['salta', 'argentina'],
      topics: ['legislacion_normas'],
      actor_types: ['bloque_legislativo', 'organismo_publico'],
      epistemic_default: 'oficial_confirmado',
      filters: ['Cámara', 'Texto', 'Solo con tema vigilado']
    }),
    entry('mod-oficiales', '#/oficiales', 'Publicaciones Oficiales y Boletines', 'instituciones_normas', 'Decretos, leyes, resoluciones, justicia y convocatorias oficiales', {
      content_natures: ['norma_decreto', 'documento_oficial', 'cronograma_electoral'],
      territories: ['salta', 'municipal', 'argentina'],
      topics: ['legislacion_normas', 'politica_gobierno', 'elecciones'],
      epistemic_default: 'oficial_confirmado',
      filters: ['Fuente', 'Tipo de acto', 'Texto', 'Nombran a personas']
    }),
    entry('mod-mayorias', '#/mayorias', 'Laboratorio de Mayorías Legislativas', 'instituciones_normas', 'Aritmética de votaciones e índice de Banzhaf', {
      content_natures: ['indicador_estadistico'],
      topics: ['legislacion_normas', 'politica_gobierno'],
      actor_types: ['bloque_legislativo'],
      epistemic_default: 'proyeccion_teorica_no_predictiva'
    }),
    entry('mod-hemiciclo', '#/hemiciclo', 'Hemiciclo Parlamentario', 'instituciones_normas', 'Representación visual de bancas por bloque', {
      content_natures: ['documento_oficial'],
      topics: ['legislacion_normas'],
      actor_types: ['bloque_legislativo'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-instituciones', '#/instituciones', 'Instituciones del Ecosistema Público', 'instituciones_normas', 'Estructura orgánica federal, provincial y municipal', {
      content_natures: ['documento_oficial'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-mapas', '#/mapas', 'Mapas Conceptuales y Organigramas SVG', 'instituciones_normas', 'Dependencia jerárquica y prensa diaria en árbol SVG', {
      content_natures: ['documento_oficial', 'evento_agrupado'],
      epistemic_default: 'oficial_confirmado'
    }),

    /* 6. Territorio, economía, obras y estadísticas */
    entry('mod-mapa', '#/mapa', 'Mapa Territorial de Salta (23 departamentos · 60 municipios)', 'territorio_economia', 'Censo 2022, INDEC EPH, obras públicas CKAN y representación por departamento', {
      content_natures: ['indicador_estadistico', 'obra_publica', 'documento_oficial'],
      territories: ['departamental', 'municipal', 'salta'],
      topics: ['obra_publica_servicios', 'economia_precios', 'sociedad_civil'],
      epistemic_default: 'oficial_confirmado',
      notes: 'Censo 2022 e INDEC EPH marcados como estructurales/trimestrales; nunca se muestran como tiempo real de 6h.'
    }),
    entry('mod-argentina', '#/argentina', 'Comparador Federal (24 jurisdicciones)', 'territorio_economia', 'Censos 2010–2022, densidad, superficies y bancas nacionales', {
      content_natures: ['indicador_estadistico'],
      territories: ['argentina', 'salta'],
      topics: ['economia_precios', 'politica_gobierno'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-mundo', '#/mundo', 'Monitor Internacional y Geopolítico (#/mundo)', 'territorio_economia', 'Prensa internacional, ventana de 6h/12h/24h/7d, regiones y tipo de evento', {
      content_natures: ['noticia', 'evento_agrupado'],
      territories: ['latam', 'mundo', 'argentina'],
      topics: ['relaciones_internacionales', 'economia_precios', 'finanzas_mercados', 'politica_gobierno'],
      actor_types: ['medio_comunicacion', 'organismo_internacional'],
      epistemic_default: 'secundario_verificado',
      filters: ['Ventana temporal (6h/12h/24h/7d/rango)', 'Referencia', 'País/Región', 'Tema', 'Tipo de evento', 'Medio', 'Orden cronológico']
    }),
    entry('mod-estadisticas', '#/estadisticas', 'Estadísticas de Medios, BCRA Oficial e INDEC', 'territorio_economia', 'Series monetarias BCRA v4.0, tasas, HHI de prensa y cobertura', {
      content_natures: ['indicador_estadistico'],
      territories: ['salta', 'argentina'],
      topics: ['economia_precios', 'finanzas_mercados'],
      actor_types: ['organismo_publico', 'medio_comunicacion'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-graficos', '#/graficos', 'Tablero de Gráficos Territoriales y Económicos', 'territorio_economia', 'Visualizaciones DGE Salta, exportaciones, combustibles e indicadores', {
      content_natures: ['indicador_estadistico'],
      territories: ['salta', 'argentina'],
      topics: ['economia_precios', 'mineria_energia', 'agro_produccion'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-licitaciones', '#/licitaciones', 'Contrataciones y Licitaciones Públicas (#/licitaciones / #/licitacion)', 'territorio_economia', 'Portal de Datos Abiertos CKAN Salta y Boletín Oficial', {
      content_natures: ['licitacion_contratacion', 'documento_oficial'],
      territories: ['salta', 'municipal'],
      topics: ['contrataciones_presupuesto', 'obra_publica_servicios'],
      actor_types: ['organismo_publico', 'empresa_contratista'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-consultoras', '#/consultoras', 'Consultoras y Encuestadoras Registradas', 'territorio_economia', 'Seguimiento metodológico y cobertura de consultoras', {
      content_natures: ['encuesta_electoral', 'indicador_estadistico'],
      territories: ['salta', 'argentina'],
      topics: ['elecciones', 'economia_precios'],
      actor_types: ['encuestadora_consultora'],
      epistemic_default: 'secundario_verificado'
    }),

    /* 7. Investigación, estrategia y entregables */
    entry('mod-estrategia', '#/estrategia', 'Estrategia Política y Consulta Estructurada', 'investigacion_entregables', 'Dossier discursivo, comparación lado a lado e informe PDF por político', {
      content_natures: ['declaracion_cita', 'dossier_investigacion', 'informe_exportable'],
      territories: ['salta', 'argentina'],
      actor_types: ['persona_funcionario', 'candidato_precandidato'],
      epistemic_default: 'secundario_verificado'
    }),
    entry('mod-inteligencia', '#/inteligencia', 'Inteligencia Analítica e Investigación (#/inteligencia/investigar)', 'investigacion_entregables', 'Formulación de preguntas e investigación cruzada sobre fuentes', {
      content_natures: ['dossier_investigacion', 'alerta_verificada'],
      epistemic_default: 'hipotesis_trabajo'
    }),
    entry('mod-verificar', '#/verificar', 'Verificador de Composición Legislativa', 'investigacion_entregables', 'Contraste numérico verificable contra nómina oficial', {
      content_natures: ['documento_oficial'],
      topics: ['legislacion_normas'],
      actor_types: ['bloque_legislativo'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-casos', '#/casos', 'Casos y Monitores Personales', 'investigacion_entregables', 'Mesa local de notas, apuntes y exportación Markdown', {
      content_natures: ['dossier_investigacion', 'informe_exportable'],
      epistemic_default: 'hipotesis_trabajo'
    }),
    entry('mod-workspace', '#/workspace', 'Workspace Analítico de Investigación', 'investigacion_entregables', 'Bandeja analítica, hipótesis, evidencia y seguimiento estructurado', {
      content_natures: ['dossier_investigacion', 'alerta_verificada', 'informe_exportable'],
      availability: ['public', 'clientes', 'owner'],
      epistemic_default: 'hipotesis_trabajo'
    }),
    entry('mod-informes', '#/informes', 'Generador de Informes Institucionales', 'investigacion_entregables', 'Briefing general y reportes estadísticos imprimibles', {
      content_natures: ['informe_exportable'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-comparar', '#/comparar', 'Comparador Temporal y de Autoridades', 'investigacion_entregables', 'Contraste temporal de nóminas y series', {
      content_natures: ['documento_oficial', 'indicador_estadistico'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-clientes', '#/espacio-clientes', 'NEWAR CLIENTES (Espacio privado por organización)', 'investigacion_entregables', 'Dossiers privados, alertas, exportaciones y gestión interna por organización', {
      content_natures: ['dossier_investigacion', 'alerta_verificada', 'informe_exportable'],
      availability: ['clientes', 'owner'],
      epistemic_default: 'hipotesis_trabajo',
      notes: 'Aislamiento estricto por orgId en plataforma_server.js; sin publicidad.'
    }),
    entry('mod-planes', '#/clientes', 'Catálogo de Planes y Alcances Comerciales', 'investigacion_entregables', 'Presentación transparente de Ciudadano, Professional, Institutional y Enterprise', {
      content_natures: ['informe_exportable'],
      availability: ['public', 'clientes', 'owner'],
      epistemic_default: 'oficial_confirmado'
    }),

    /* 8. Plataforma, clasificación, fuentes y gobierno */
    entry('mod-clasificacion', '#/clasificacion', 'Clasificación Universal de NEWAR', 'plataforma_gobierno', 'Taxonomía ortogonal e inventario vivo de rutas y herramientas', {
      content_natures: ['documento_oficial', 'indicador_estadistico'],
      territories: ['municipal', 'departamental', 'salta', 'argentina', 'latam', 'mundo'],
      topics: ['politica_gobierno', 'elecciones', 'legislacion_normas', 'economia_precios'],
      actor_types: ['organismo_publico', 'autoridad_electoral', 'medio_comunicacion'],
      epistemic_default: 'oficial_confirmado',
      availability: ['public', 'clientes', 'owner'],
      status: 'implementado',
      filters: ['Categoría funcional', 'Naturaleza', 'Ámbito territorial', 'Tema', 'Actor', 'Estado epistémico', 'Entorno', 'Implementación', 'Búsqueda']
    }),
    entry('mod-fuentes', '#/fuentes', 'Fuentes Oficiales, Marco Legal y Auditoría Temporal', 'plataforma_gobierno', 'Inventario de portales, estado de actualización y errores reales', {
      content_natures: ['documento_oficial', 'alerta_verificada'],
      territories: ['municipal', 'salta', 'argentina', 'mundo'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-calidad', '#/calidad', 'Calidad y Procedencia de los Datos', 'plataforma_gobierno', 'Completitud de nómina, currículums, bloques y enlaces oficiales', {
      content_natures: ['indicador_estadistico', 'alerta_verificada'],
      epistemic_default: 'estimacion_tecnica'
    }),
    entry('mod-control', '#/control', 'Control de Datos e Integridad Operativa', 'plataforma_gobierno', 'Recálculo automático de frescura, huérfanos, duplicados y errores', {
      content_natures: ['alerta_verificada'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-trazabilidad', '#/trazabilidad', 'Motor de Trazabilidad Epistémica', 'plataforma_gobierno', 'Línea de origen, verificación y confianza por entidad/documento', {
      content_natures: ['documento_oficial', 'alerta_verificada'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-owner', '#/owner', 'NEWAR OWNER (Consola exclusiva del propietario)', 'plataforma_gobierno', 'Control de módulos, fuentes, agentes, organizaciones, usuarios, respaldos SHA-256 y bitácora', {
      content_natures: ['documento_oficial', 'alerta_verificada'],
      availability: ['owner'],
      epistemic_default: 'oficial_confirmado',
      notes: 'Acceso restringido estrictamente al rol owner en servidor con scrypt y control de tasa.'
    }),
    entry('mod-documento', '#/documento', 'Visor de Documento Oficial (#/documento/:id)', 'instituciones_normas', 'Inspección y trazabilidad de documento oficial individual', {
      content_natures: ['documento_oficial', 'norma_decreto'],
      epistemic_default: 'oficial_confirmado'
    }),
    entry('mod-seguimientos', '#/seguimientos', 'Seguimientos Activos y Alertas', 'investigacion_entregables', 'Monitoreo personalizado de temas y actores', {
      content_natures: ['alerta_verificada'],
      epistemic_default: 'secundario_verificado'
    }),
    entry('mod-pulso', '#/alertas', 'Alertas y Pulso del Sistema', 'panorama_temporal', 'Notificaciones por reglas de actividad y cambios', {
      content_natures: ['alerta_verificada'],
      epistemic_default: 'secundario_verificado'
    })
  ];

  function fold(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  /* Clasifica un registro individual con ejes ortogonales sin mezclar estado epistémico con temática */
  function classifyRecord(item, ctx) {
    var it = item || {};
    var c = ctx || {};
    var text = fold([
      it.title || it.titulo,
      it.summary || it.resumen || it.detalle,
      it.source || it.fuente || it.medio,
      it.category || it.ambito || it.jurisdiccion,
      it.tipo_acto || it.tipo
    ].join(' '));

    var functional = c.functional_category || (
      /eleccion|electoral|tribunal electoral|cronograma|escrutinio|encuesta/.test(text) ? 'seguimiento_electoral' :
      /decreto|ley |resolucion|boletin|sesion|orden del dia/.test(text) ? 'instituciones_normas' :
      /obra|licitacion|contratacion|bcra|indec|censo|dolar|inflacion|mundial|eeuu|europa/.test(text) ? 'territorio_economia' :
      /dossier|investigacion|caso/.test(text) ? 'investigacion_entregables' : 'panorama_temporal'
    );

    var nature = c.content_nature || (
      it.quote ? 'declaracion_cita' :
      /encuesta|sondeo|intencion de voto|imagen/.test(text) && c.isPoll ? 'encuesta_electoral' :
      /cronograma/.test(text) ? 'cronograma_electoral' :
      /candidat|precandidat|lista /.test(text) ? 'candidatura_lista' :
      /escrutinio|resultado provisional|resultado definitivo/.test(text) ? 'resultado_electoral' :
      /decreto|resolucion|acordada|ley /.test(text) ? 'norma_decreto' :
      /boletin oficial|prensa gubernamental|justicia/.test(text) && c.isOfficial ? 'documento_oficial' :
      /orden del dia|plan de labor/.test(text) ? 'sesion_agenda' :
      /licitacion|contratacion/.test(text) ? 'licitacion_contratacion' :
      /obra publica/.test(text) ? 'obra_publica' :
      /ipc|emae|reservas|censo|eph/.test(text) ? 'indicador_estadistico' : 'noticia'
    );

    var territory = c.territory || (
      /municip|intendent|concejo deliberante/.test(text) ? 'municipal' :
      /departament|oran|tartagal|cafayate|metan|rivadavia|anta|los andes|cerrillos|rosario de lerma|cachi/.test(text) ? 'departamental' :
      /salta|salten|saenz|grand bourg/.test(text) || it.category === 'Provincial' || it.nivel === 'salta' ? 'salta' :
      it.region && !/argentina|salta/.test(text) ? (/america latina|latinoamerica|brasil|chile|bolivia|paraguay|uruguay|mercosur/.test(text) ? 'latam' : 'mundo') :
      /eeuu|estados unidos|europa|china|rusia|ucrania|onu|oea/.test(text) ? 'mundo' : 'argentina'
    );

    var topic = c.topic || (
      /eleccion|electoral|cronograma|padron|candidat|boleta unica|paso/.test(text) ? 'elecciones' :
      /decreto|ley |proyecto de ley|resolucion|ordenanza/.test(text) ? 'legislacion_normas' :
      /juez|fiscal|tribunal|corte|juicio|imputad|sentencia/.test(text) ? 'justicia_causas' :
      /licitacion|contratacion|presupuesto/.test(text) ? 'contrataciones_presupuesto' :
      /obra|cloaca|agua|pavimento|ruta/.test(text) ? 'obra_publica_servicios' :
      /dolar|bcra|plazo fijo|merval|riesgo pais/.test(text) ? 'finanzas_mercados' :
      /inflacion|ipc|economia|tarifa|precio|ajuste/.test(text) ? 'economia_precios' :
      /litio|mineria|energia|gas|petroleo/.test(text) ? 'mineria_energia' :
      /policia|seguridad|delito|narco/.test(text) ? 'seguridad' :
      /salud|hospital|vacuna/.test(text) ? 'salud' :
      /educacion|escuela|universidad|unsa|docente/.test(text) ? 'educacion' :
      /paritaria|gremio|sindicat|salario|empleo/.test(text) ? 'trabajo_gremios' :
      /canciller|embajada|tratado|onu|fmi|banco mundial/.test(text) ? 'relaciones_internacionales' : 'politica_gobierno'
    );

    var actorType = c.actor_type || (
      /tribunal electoral|cne|camara nacional electoral|dine/.test(text) ? 'autoridad_electoral' :
      /corte |juzgado|fiscal|ministerio publico/.test(text) ? 'poder_judicial' :
      /encuesta|consultora|atlasintel|opinaia|giacobbe|poliarquia|zuban/.test(text) ? 'encuestadora_consultora' :
      /partido|frente|alianza|juntos|libertad avanza|justicialista|radical/.test(text) ? 'partido_frente' :
      /concejo|municipalidad|intendent/.test(text) ? 'municipio_concejo' :
      c.isOfficial ? 'organismo_publico' : 'medio_comunicacion'
    );

    var epistemic = c.epistemic_state || (
      it.estado_epistemico && EPISTEMIC_STATES.some(function (e) { return e.id === it.estado_epistemico; })
        ? it.estado_epistemico
        : (c.isOfficial ? 'oficial_confirmado' : 'secundario_verificado')
    );

    return {
      functional_category: functional,
      content_nature: nature,
      territory: territory,
      topic: topic,
      actor_type: actorType,
      epistemic_state: epistemic
    };
  }

  function searchCatalog(filters) {
    var f = filters || {};
    var q = fold(f.q || '');
    return PLATFORM_CATALOG.filter(function (item) {
      if (f.functional_category && item.functional_category !== f.functional_category) return false;
      if (f.content_nature && item.content_natures.indexOf(f.content_nature) < 0) return false;
      if (f.territory && item.territories.indexOf(f.territory) < 0) return false;
      if (f.topic && item.topics.indexOf(f.topic) < 0) return false;
      if (f.actor_type && item.actor_types.indexOf(f.actor_type) < 0) return false;
      if (f.epistemic_default && item.epistemic_default !== f.epistemic_default) return false;
      if (f.availability && item.availability.indexOf(f.availability) < 0) return false;
      if (f.status && item.status !== f.status) return false;
      if (q) {
        var hay = fold([item.id, item.route, item.title, item.subcategory, item.notes, item.filters.join(' '), item.outputs.join(' ')].join(' '));
        if (hay.indexOf(q) < 0) return false;
      }
      return true;
    });
  }

  function summarizeCatalog() {
    var byCategory = {};
    var byStatus = {};
    var byEnv = { public: 0, clientes: 0, owner: 0 };
    FUNCTIONAL_CATEGORIES.forEach(function (c) { byCategory[c.id] = 0; });
    STATUS_TYPES.forEach(function (s) { byStatus[s] = 0; });

    PLATFORM_CATALOG.forEach(function (item) {
      byCategory[item.functional_category] = (byCategory[item.functional_category] || 0) + 1;
      byStatus[item.status] = (byStatus[item.status] || 0) + 1;
      item.availability.forEach(function (env) {
        byEnv[env] = (byEnv[env] || 0) + 1;
      });
    });

    return {
      total_entries: PLATFORM_CATALOG.length,
      by_functional_category: byCategory,
      by_status: byStatus,
      by_environment: byEnv,
      dimensions: {
        functional_categories: FUNCTIONAL_CATEGORIES.length,
        content_natures: CONTENT_NATURES.length,
        territory_levels: TERRITORY_LEVELS.length,
        topics: TOPICS.length,
        actor_types: ACTOR_TYPES.length,
        epistemic_states: EPISTEMIC_STATES.length
      }
    };
  }

  return {
    FUNCTIONAL_CATEGORIES: FUNCTIONAL_CATEGORIES,
    CONTENT_NATURES: CONTENT_NATURES,
    TERRITORY_LEVELS: TERRITORY_LEVELS,
    TOPICS: TOPICS,
    ACTOR_TYPES: ACTOR_TYPES,
    EPISTEMIC_STATES: EPISTEMIC_STATES,
    STATUS_TYPES: STATUS_TYPES,
    PLATFORM_CATALOG: PLATFORM_CATALOG,
    classifyRecord: classifyRecord,
    searchCatalog: searchCatalog,
    summarizeCatalog: summarizeCatalog
  };
});
