/* ===== NEWAR · Módulo de Usabilidad Universal y Aprendizaje Progresivo =====
   Capas puramente orientativas y no intrusivas:
   - Guía inicial de 5 preguntas en #/inicio (sin alterar .banner ni los 3 CTAs).
   - Tarjeta contextual por módulo (Lectura sencilla + Análisis ampliado + primer uso).
   - Nivel de experiencia progresivo (Inicial / Intermedio / Avanzado; nunca restringe herramientas).
   - Centro de Ayuda y Diccionario NEWAR buscable en modal (#nw-glossary-modal).
   - Ayuda comprensible en estados vacíos escuetos (sin alterar datos ni mensajes epistémicos).
   Sin dependencias externas, sin scripts inline, sin modificar rutas, permisos ni lógica. */
(() => {
  'use strict';

  const LEVEL_KEY = 'newar_ux_level_v1';
  const SEEN_KEY = 'newar_ux_seen_v1';
  const VALID_LEVELS = ['inicial', 'intermedio', 'avanzado'];

  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const norm = s => String(s == null ? '' : s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['’]/g, '');

  // Pantallas expandidas manualmente en esta visita (no sobrescribe el nivel global)
  const sessionExpanded = new Set();
  let lastTriggerEl = null;

  const getLevel = () => {
    try {
      const v = localStorage.getItem(LEVEL_KEY);
      return VALID_LEVELS.includes(v) ? v : 'inicial';
    } catch (_) {
      return 'inicial';
    }
  };

  const setLevel = lvl => {
    const clean = VALID_LEVELS.includes(lvl) ? lvl : 'inicial';
    sessionExpanded.clear();
    try { localStorage.setItem(LEVEL_KEY, clean); } catch (_) {}
    document.documentElement.dataset.uxLevel = clean;
    renderCurrentGuide(true);
    syncModalLevelButtons();
  };

  const getSeen = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '{}');
      return raw && typeof raw === 'object' ? raw : {};
    } catch (_) {
      return {};
    }
  };

  const markSeen = (route, val) => {
    const s = getSeen();
    if (val) s[route] = 1;
    else delete s[route];
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(s)); } catch (_) {}
  };

  const SVG = {
    help: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.4 9a2.7 2.7 0 0 1 5.2 1c0 1.8-2.6 2.2-2.6 3.7"/><circle cx="12" cy="17.2" r=".7" fill="currentColor" stroke="none"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5z"/><path d="M4 19.5V5.5"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.2" y2="16.2"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z"/><polyline points="9 12 11.2 14.2 15.5 9.8"/></svg>',
    vote: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="8.5 12 11 14.5 16 9.5"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/><circle cx="12" cy="7.8" r=".7" fill="currentColor" stroke="none"/></svg>'
  };

  /* ---------- Diccionario NEWAR (25 términos clave explicados en lenguaje simple) ---------- */
  const GLOSSARY = [
    ['OSINT', 'Investigación a partir de información que es pública y está abierta a cualquier persona (sitios oficiales, registros, prensa, datos abiertos).', 'Permite analizar sin depender de fuentes privadas ni datos reservados.', '#/atlas', 'Atlas OSINT'],
    ['Trazabilidad', 'Posibilidad de seguir el rastro de un dato hasta su origen: qué organismo lo publicó, en qué fecha y bajo qué documento.', 'Te deja comprobar por tu cuenta si una información es confiable.', '#/fuentes', 'Fuentes'],
    ['Indicador', 'Un número o medición concreta (por ejemplo, inflación, empleo o cantidad de obras) que sirve para entender o comparar una situación.', 'Ayuda a evaluar cambios en el tiempo o diferencias entre lugares.', '#/estadisticas', 'Estadísticas'],
    ['Comparador territorial', 'Herramienta para poner lado a lado información de distintas localidades, departamentos o provincias.', 'Permite detectar diferencias y contextos regionales fácilmente.', '#/mapa', 'Mapa y comparador'],
    ['Briefing', 'Resumen ordenado de los acontecimientos, temas y menciones más relevantes de una ventana de tiempo (por ejemplo, 6 h o 24 h).', 'Ahorra tiempo cuando querés ponerte al día rápido.', '#/briefing', 'Briefing'],
    ['Fuente primaria', 'Documento o publicación emitida directamente por el organismo oficial de origen (boletín, ley, estadística o sentencia).', 'Es más sólida que un comentario de terceros.', '#/oficiales', 'Oficiales'],
    ['Cronología', 'Ordenamiento de hechos, publicaciones o decisiones según la fecha en que ocurrieron.', 'Sirve para entender qué pasó primero y cómo evolucionó un tema.', '#/comparar', 'Cronología'],
    ['Atlas OSINT', 'Mapa global de organizaciones, empresas, universidades, organismos, fuentes de financiamiento y convocatorias basadas en datos públicos.', 'Ayuda a ver quién financia, investiga o ejecuta proyectos.', '#/atlas', 'Abrir Atlas OSINT'],
    ['Dossier', 'Carpeta de investigación donde podés reunir notas, documentos, fuentes y seguimientos sobre una persona, tema o caso.', 'Mantiene tu análisis ordenado y listo para exportar.', '#/casos', 'Dossiers'],
    ['Mención', 'Cada vez que una noticia o documento público nombra a una persona, cargo, institución o tema.', 'Mide presencia en los registros monitoreados, no aprobación ni opinión ciudadana.', '#/menciones', 'Menciones'],
    ['Coaparición', 'Hecho de que dos personas, temas o instituciones sean nombrados en una misma nota o documento.', 'NO demuestra alianza, amistad ni relación personal: solo presencia conjunta en la fuente.', '#/conexiones', 'Conexiones'],
    ['Grafo relacional', 'Dibujo en red donde cada círculo representa un actor o tema y cada línea indica que comparten una fuente pública.', 'Facilita explorar conexiones indirectas y llegar al documento que las respalda.', '#/grafo', 'Grafo relacional'],
    ['Cobertura temporal', 'Período exacto de fechas que abarca el conjunto de noticias o registros que estás consultando.', 'Evita sacar conclusiones sobre semanas o meses que no están incluidos en la captura.', '#/control', 'Control de datos'],
    ['Corte histórico', 'Fecha y hora de la última actualización registrada en el conjunto de datos que estás viendo.', 'Evita confundir información de días anteriores con datos del minuto.', '#/control', 'Control de datos'],
    ['Boleta Única Electrónica (BUE)', 'Sistema de votación provincial utilizado en Salta donde se selecciona cada categoría en pantalla y se imprime un comprobante en papel.', 'Define cómo se vota y cómo se audita el escrutinio provincial.', '#/elecciones', 'Elecciones'],
    ['Escenario D\'Hondt', 'Cálculo matemático que distribuye bancas o cargos proporcionalmente según los votos obtenidos en una elección.', 'En NEWAR es una calculadora objetiva, no una predicción.', '#/elecciones', 'Elecciones'],
    ['Boletín Oficial', 'Publicación estatal obligatoria donde se difunden leyes, decretos, resoluciones y designaciones.', 'Es el respaldo documental de las decisiones de gobierno.', '#/oficiales', 'Publicaciones oficiales'],
    ['Hecho documentado', 'Afirmación respaldada por una publicación oficial, registro verificable o enlace directo a su documento original.', 'Se distingue claramente de opiniones o hipótesis.', '#/fuentes', 'Fuentes'],
    ['Inferencia', 'Conclusión elaborada a partir de varios datos u observaciones, pero que no figura textualmente como un dato oficial directo.', 'NEWAR la separa de los hechos comprobados para no inducir a error.', '#/calidad', 'Calidad de datos'],
    ['Hemiciclo', 'Gráfico semicircular que muestra cómo se distribuyen las bancas de una cámara legislativa por bloque o fuerza política.', 'Permite visualizar mayorías y minorías de un vistazo.', '#/hemiciclo', 'Hemiciclo'],
    ['Contratación / Licitación', 'Proceso mediante el cual un organismo público compra bienes, servicios u obras a proveedores o empresas.', 'Permite revisar montos publicados, fechas y organismos intervinientes.', '#/licitaciones', 'Licitaciones'],
    ['Base CKAN', 'Portal oficial de datos abiertos donde los gobiernos publican archivos descargables (por ejemplo, obras y compras de Salta).', 'Facilita auditorías ciudadanas con fuentes verificables.', '#/estadisticas', 'Estadísticas'],
    ['IPC / BCRA / EPH', 'Siglas de mediciones públicas: IPC (precios e inflación), BCRA (variables monetarias del Banco Central) y EPH (empleo y pobreza del INDEC).', 'Son las referencias oficiales para seguir la economía.', '#/estadisticas', 'Estadísticas'],
    ['Brecha de datos', 'Información que no está publicada, no está disponible en fuentes abiertas o todavía no fue verificada.', 'NEWAR prefiere declararla antes que inventar o estimar sin respaldo.', '#/calidad', 'Calidad de datos'],
    ['Espacio organizacional aislado', 'Área privada en servidor donde cada equipo o institución guarda sus propios casos e historial sin compartirlos con otras organizaciones.', 'Protege investigaciones confidenciales en entornos multiusuario.', '#/espacio-clientes', 'Espacios Clientes']
  ];

  /* ---------- Guías específicas y reales por módulo (sin textos genéricos) ---------- */
  const GUIDES = {
    workspace: {
      title: 'Espacio de trabajo',
      what: 'Tu mesa de investigación profesional: reúne perfiles, búsquedas guiadas, carpetas de casos y exportaciones en un solo lugar.',
      how: '1) Elegí un perfil profesional. 2) Seleccioná uno de los 6 recorridos numerados. 3) Escribí un municipio, persona o tema y presioná «Ejecutar flujo completo».',
      detail: 'En modo local/estático tus dossiers y seguimientos se guardan en este navegador. Si trabajás con un equipo y necesitás cuentas separadas por organización, usá Espacios Clientes (servidor).',
      terms: ['Dossier', 'Briefing', 'Trazabilidad'],
      example: ['Ver recorrido guiado', '#/demo']
    },
    radar: {
      title: 'Radar de cambios',
      what: 'Muestra qué cambió recientemente en autoridades, documentos oficiales, sesiones, elecciones y fuentes seguidas.',
      how: 'Usá los filtros superiores para ver novedades por tipo de evento y abrí cada enlace para consultar la fuente original.',
      detail: 'Reúne únicamente cambios detectados entre cortes de información registrados. No reemplaza alertas en tiempo real cuando los datos son una instantánea histórica.',
      terms: ['Corte histórico', 'Fuente primaria'],
      example: ['Ir al Briefing', '#/briefing']
    },
    briefing: {
      title: 'Briefing (Resumen de actualidad)',
      what: 'Resume en pocos minutos los acontecimientos y temas más importantes de Salta y Argentina en ventanas de 6 h, 12 h, 24 h, 48 h o 7 días.',
      how: 'Elegí la ventana de tiempo, filtrá por territorio (Todo, Salta o Nación) o tocá un tema. Usá «Copiar resumen» o «Imprimir informe» para compartirlo.',
      detail: 'Cada grupo reúne notas distintas sobre el mismo hecho para evitar duplicados. Podés alternar entre «Último corte» (recomendado para datos históricos) y «Tiempo real».',
      terms: ['Briefing', 'Corte histórico'],
      example: ['Buscar un tema específico', '#/buscar']
    },
    demo: {
      title: 'Demo guiada',
      what: 'Recorrido práctico paso a paso para conocer NEWAR sin miedo a romper ni modificar ningún dato real.',
      how: 'Elegí un recorrido (Ciudadano, Profesional o Institucional) y tocá «Iniciar demo». Tu avance se guarda solo en este navegador.',
      detail: 'Los ejemplos ilustrativos están rotulados como DEMO y se mantienen separados de la información oficial y de tus dossiers reales.',
      terms: ['Hecho documentado', 'Dossier'],
      example: ['Volver al Inicio', '#/inicio']
    },
    elecciones: {
      title: 'Elecciones',
      what: 'Reúne el calendario oficial confirmado de Salta 2027, candidatos registrados, resultados históricos, noticias electorales y calculadora de bancas.',
      how: 'Usá las pestañas (Próximas, Candidatos, Resultados, Noticias, Escenarios D\'Hondt) para cambiar de vista.',
      detail: 'NEWAR no hace predicciones ni rankings electorales. La fecha oficial del 16 de mayo de 2027 y el sistema de Boleta Única Electrónica están respaldados por actos oficiales.',
      terms: ['Boleta Única Electrónica (BUE)', 'Escenario D\'Hondt', 'Hecho documentado'],
      example: ['Consultar fuentes oficiales', '#/fuentes']
    },
    mundo: {
      title: 'Panorama internacional (Mundo)',
      what: 'Reúne noticias de diarios internacionales con foco en política, economía y relaciones con Argentina y Latinoamérica.',
      how: 'Filtrá por región, medio o palabra clave para seguir cómo se refleja un acontecimiento fuera del país.',
      detail: 'Los titulares provienen de las publicaciones listadas en Fuentes y enlazan directamente al medio original.',
      terms: ['Briefing', 'Trazabilidad'],
      example: ['Ver resumen de hoy', '#/resumen']
    },
    diario: {
      title: 'Diario (Resumen por día)',
      what: 'Ordena las noticias por día en una sola entrada por acontecimiento, agrupando los medios que cubrieron cada tema.',
      how: 'Elegí la fecha y filtrá por categoría o ministerio para recorrer la agenda diaria sin leer titulares repetidos.',
      detail: 'Los temas se asignan por reglas de palabras clave sobre los títulos recolectados; no se reproduce el texto completo de las notas.',
      terms: ['Cronología', 'Fuente primaria'],
      example: ['Ver Briefing de 6 h', '#/briefing']
    },
    resumen: {
      title: 'Resumen de noticias',
      what: 'Permite recorrer rápidamente las noticias generales recolectadas en orden cronológico y filtrar por ventana de horas o medio.',
      how: 'Ajustá el período o usá el buscador para encontrar acontecimientos recientes de Salta y del país.',
      detail: 'Cada tarjeta muestra fecha de publicación y enlace directo al medio original.',
      terms: ['Corte histórico', 'Briefing'],
      example: ['Comparar por día en Diario', '#/diario']
    },
    destacados: {
      title: 'Destacados',
      what: 'Tu lista personal de notas, citas o personas guardadas con el ícono de estrella (☆) para volver a leerlas después.',
      how: 'Cuando veas una nota o persona interesante en otra pantalla, tocá la estrella para guardarla acá. Podés quitarla cuando quieras.',
      detail: 'Los destacados se guardan únicamente en este navegador y no se envían a ningún servidor.',
      terms: ['Dossier'],
      example: ['Explorar personas', '#/personas']
    },
    envivo: {
      title: 'En vivo (Monitor de señales TV)',
      what: 'Reúne accesos directos a señales informativas oficiales de televisión para seguir transmisiones en vivo.',
      how: 'Elegí un canal de la lista para abrir su transmisión oficial en YouTube.',
      detail: 'Por seguridad, las transmisiones externas se abren directamente en la plataforma oficial del canal y no se incrustan dentro de la página.',
      terms: ['Fuente primaria'],
      example: ['Ver noticias del día', '#/resumen']
    },
    clasificacion: {
      title: 'Clasificación universal',
      what: 'Organiza noticias, documentos y temas en categorías claras (por ejemplo, Economía, Justicia, Salud, Educación y Seguridad).',
      how: 'Elegí una categoría para ver solo la información vinculada a ese tema en Salta y Argentina.',
      detail: 'Es útil cuando no sabés qué palabra exacta buscar pero sí conocés el área de interés.',
      terms: ['Indicador', 'Briefing'],
      example: ['Buscar por texto libre', '#/buscar']
    },
    buscar: {
      title: 'Búsqueda avanzada',
      what: 'El buscador principal de NEWAR: encuentra personas, cargos, noticias, obras, licitaciones, documentos oficiales, datos económicos y registros electorales.',
      how: 'Escribí con palabras simples (por ejemplo: «ministros salud» o «obras públicas») o tocá alguno de los ejemplos debajo de la barra.',
      detail: 'Podés usar comillas para frases exactas ("zona fría") o un guion para excluir palabras (-hospital). Si no hay coincidencias, NEWAR te lo informa sin inventar resultados.',
      terms: ['Trazabilidad', 'Brecha de datos'],
      example: ['Ver todas las personas', '#/personas']
    },
    fuentes: {
      title: 'Fuentes y marco legal',
      what: 'Muestra de dónde saca NEWAR cada dato, qué sitios oficiales funcionan correctamente, cuándo se revisaron por última vez y cuáles presentaron errores.',
      how: 'Revisá los indicadores superiores y abrí las listas de fuentes para verificar enlaces oficiales o posibles fallas de captura.',
      detail: 'Diferencia fuentes públicas verificadas de archivos estáticos y declara abiertamente las fuentes con error HTTP o acceso restringido.',
      terms: ['Fuente primaria', 'Trazabilidad', 'Corte histórico'],
      example: ['Ver calidad de datos', '#/calidad']
    },
    estadisticas: {
      title: 'Estadísticas e indicadores',
      what: 'Reúne datos numéricos oficiales (empleo, inflación, exportaciones, variables del Banco Central y censo) y permite hacer preguntas en lenguaje natural.',
      how: 'Escribí una pregunta como «¿Cómo está la economía de Salta?» o tocá uno de los ejemplos debajo del buscador.',
      detail: 'Cada indicador aclara su unidad, período oficial (diario vs. mensual), fuente original y si existen brechas de datos publicados.',
      terms: ['Indicador', 'IPC / BCRA / EPH', 'Base CKAN', 'Brecha de datos'],
      example: ['Comparar territorios', '#/mapa']
    },
    comparar: {
      title: 'Cronología y comparador',
      what: 'Pone lado a lado dos o más entidades, hechos o períodos de tiempo para analizar similitudes, diferencias y evolución por fecha.',
      how: 'Seleccioná los elementos que querés comparar y revisá la tabla resultante junto con la línea de tiempo.',
      detail: 'Solo compara datos efectivamente registrados en NEWAR; si falta información de un período, lo muestra como brecha.',
      terms: ['Cronología', 'Comparador territorial', 'Brecha de datos'],
      example: ['Ir a Estadísticas', '#/estadisticas']
    },
    atlas: {
      title: 'Atlas OSINT (Directorio de información pública)',
      what: 'Base global construida únicamente con datos abiertos (universidades, empresas, organismos, financiamiento y convocatorias) vinculada con Salta y Argentina.',
      how: 'Navegá por las pestañas superiores (Actores globales, Financiamiento, Convocatorias, Sectores, Estadísticas) para explorar cada grupo.',
      detail: 'OSINT significa investigación con información pública y abierta. NEWAR separa registros nuevos de los ya existentes y no mezcla montos anunciados con ejecutados.',
      terms: ['OSINT', 'Atlas OSINT', 'Hecho documentado'],
      example: ['Ver fuentes y licencias', '#/fuentes']
    },
    conexiones: {
      title: 'Conexiones (Mapa de apariciones conjuntas)',
      what: 'Permite ver qué personas, instituciones y temas aparecen nombrados juntos en las mismas notas o documentos públicos.',
      how: 'Escribí un nombre en «Buscar actor» o ajustá los filtros de territorio, período y confianza mínima.',
      detail: 'Importante: una coaparición solo indica mención conjunta en una fuente. NO demuestra alianza, amistad ni causalidad.',
      terms: ['Coaparición', 'Trazabilidad'],
      example: ['Ver red general', '#/red']
    },
    instituciones: {
      title: 'Instituciones y áreas',
      what: 'Reúne ministerios, cámaras, organismos públicos y áreas de gobierno con sus autoridades, documentos y menciones asociadas.',
      how: 'Filtrá por poder o buscá un organismo para consultar su ficha institucional y fuentes oficiales.',
      detail: 'Facilita pasar de una persona a la estructura estatal en la que cumple o cumplió funciones.',
      terms: ['Fuente primaria', 'Boletín Oficial'],
      example: ['Ver Poder Ejecutivo', '#/ejecutivo']
    },
    licitaciones: {
      title: 'Obras y licitaciones',
      what: 'Consulta pública de compras estatales, contrataciones y obras registradas en portales oficiales de datos abiertos.',
      how: 'Filtrá por organismo, estado o palabra clave para revisar expedientes, fechas y montos publicados.',
      detail: 'Algunos portales no publican el monto adjudicado o la empresa final; esos campos se muestran como «sin dato».',
      terms: ['Contratación / Licitación', 'Base CKAN', 'Brecha de datos'],
      example: ['Ver organizaciones y proveedores', '#/organizaciones']
    },
    organizaciones: {
      title: 'Organizaciones y empresas',
      what: 'Directorio de empresas, consultoras, fundaciones, organismos y entidades mencionadas en datos públicos y contrataciones.',
      how: 'Usá el buscador o los filtros de tipo para abrir el perfil de cada organización y sus vínculos documentados.',
      detail: 'Incluye tanto registros locales como entidades integradas desde fuentes abiertas internacionales.',
      terms: ['OSINT', 'Contratación / Licitación'],
      example: ['Abrir Atlas OSINT', '#/atlas']
    },
    'espacio-clientes': {
      title: 'Espacios Clientes (Acceso privado)',
      what: 'Área privada pensada para equipos, consultoras e instituciones que necesitan guardar investigaciones separadas del resto.',
      how: 'Si ejecutás NEWAR con servidor activo, iniciá sesión con tu cuenta organizacional. En modo estático público solo se ofrece consulta abierta y demo.',
      detail: 'Por seguridad, cuando no hay servidor conectado no se simulan inicios de sesión ni permisos en el navegador.',
      terms: ['Espacio organizacional aislado', 'Dossier'],
      example: ['Probar la demo guiada', '#/demo']
    },
    owner: {
      title: 'Consola Owner (Administración)',
      what: 'Panel reservado al propietario del sistema para gestionar fuentes, versiones, cuentas y respaldos del servidor.',
      how: 'Requiere el servidor backend activo con autenticación configurada. Si sos usuario visitante, podés volver al entorno público.',
      detail: 'En despliegues estáticos permanece deshabilitada para proteger la integridad de la plataforma.',
      terms: ['Espacio organizacional aislado'],
      example: ['Volver al Inicio', '#/inicio']
    },
    personas: {
      title: 'Personas (Nómina de autoridades y referentes)',
      what: 'Listado de funcionarios, legisladores y figuras públicas registradas, con su cargo, vigencia y cobertura en prensa.',
      how: 'Buscá por nombre o cargo, o filtrá por cámara/organismo. Hacé clic en una persona para ver su ficha completa.',
      detail: 'Separa siempre la información oficial del cargo respecto de lo que publican los medios de prensa.',
      terms: ['Fuente primaria', 'Hecho documentado'],
      example: ['Ver Poder Ejecutivo', '#/ejecutivo']
    },
    persona: {
      title: 'Ficha de persona',
      what: 'Resume quién es esta persona, qué cargos ocupó u ocupa, sus apariciones en boletines oficiales y las notas de prensa que la mencionan.',
      how: 'Recorré las pestañas o secciones para diferenciar trayectoria oficial, documentos y menciones periodísticas.',
      detail: 'Las coincidencias de nombre pueden incluir homónimos; revisá siempre la fuente antes de extraer conclusiones.',
      terms: ['Trazabilidad', 'Fuente primaria', 'Cronología'],
      example: ['Volver al listado de personas', '#/personas']
    },
    oficiales: {
      title: 'Publicaciones oficiales',
      what: 'Decretos, resoluciones y normas extraídas de boletines oficiales provinciales y nacionales.',
      how: 'Filtrá por organismo, fecha o palabra clave y hacé clic en el enlace para leer el documento original.',
      detail: 'Es la base documental primaria de los cambios de designación y decisiones de gobierno.',
      terms: ['Boletín Oficial', 'Fuente primaria'],
      example: ['Ver sesiones legislativas', '#/sesiones']
    },
    sesiones: {
      title: 'Sesiones legislativas',
      what: 'Muestra las órdenes del día y temas previstos para tratar en las cámaras legislativas.',
      how: 'Usá los filtros de cámara o fecha para distinguir sesiones próximas de antecedentes ya tratados.',
      detail: 'Cada registro enlaza al documento o parte oficial de la legislatura correspondiente.',
      terms: ['Boletín Oficial', 'Cronología'],
      example: ['Ver Hemiciclo', '#/hemiciclo']
    },
    calidad: {
      title: 'Calidad y procedencia de datos',
      what: 'Explica cuán completos y confiables son los conjuntos de datos, qué limitaciones existen y qué información todavía falta.',
      how: 'Revisá el resumen por categoría para entender dónde hay respaldo documental fuerte y dónde hay brechas.',
      detail: 'Declarar límites y faltantes es parte de la transparencia de NEWAR.',
      terms: ['Brecha de datos', 'Inferencia', 'Trazabilidad'],
      example: ['Ver estado de fuentes', '#/fuentes']
    },
    control: {
      title: 'Control de datos',
      what: 'Panel técnico simplificado que indica cuándo se actualizó por última vez cada archivo de información.',
      how: 'Usalo para saber si un dato refleja el día de hoy o un corte de días anteriores.',
      detail: 'Si ves estados amarillos o rojos, significa que pasaron varias horas o días desde la última actualización del recolector.',
      terms: ['Corte histórico', 'Brecha de datos'],
      example: ['Ver Fuentes', '#/fuentes']
    },
    casos: {
      title: 'Dossiers y casos',
      what: 'Tus carpetas de investigación para guardar personas, notas, preguntas e informes ordenados por tema.',
      how: 'Creá un nuevo dossier o abrí uno existente para sumar hallazgos desde otras pantallas.',
      detail: 'En modo estático los dossiers se guardan en este navegador. Podés exportarlos en archivo JSON para hacer copia de seguridad.',
      terms: ['Dossier', 'Trazabilidad'],
      example: ['Ir al Espacio de trabajo', '#/workspace']
    },
    red: {
      title: 'Red de relaciones',
      what: 'Gráfico visual que muestra qué personas y temas aparecen vinculados con mayor frecuencia en documentos y prensa.',
      how: 'Hacé clic en un círculo (nodo) para enfocarte en esa persona y ver sus conexiones más cercanas.',
      detail: 'Refleja menciones compartidas en fuentes públicas, no necesariamente acuerdos políticos ni vínculos personales.',
      terms: ['Coaparición', 'Trazabilidad'],
      example: ['Abrir Explorador de conexiones', '#/conexiones']
    },
    mapa: {
      title: 'Mapa territorial',
      what: 'Visualiza información por provincia, departamento o municipio (datos censales, obras públicas y comparaciones).',
      how: 'Elegí un territorio en el mapa o selector y cambiá la capa de datos para comparar localidades.',
      detail: 'Ideal para detectar dónde se concentran obras, población o indicadores económicos.',
      terms: ['Comparador territorial', 'Indicador', 'Base CKAN'],
      example: ['Ver Estadísticas', '#/estadisticas']
    },
    mapas: {
      title: 'Mapas interactivos',
      what: 'Acceso a los distintos mapas disponibles en NEWAR (Argentina, Salta y capas temáticas).',
      how: 'Seleccioná el mapa que quieras explorar y hacé clic en una región para ver su ficha.',
      detail: 'Los datos territoriales provienen de organismos públicos como INDEC, Georef y datos abiertos provinciales.',
      terms: ['Comparador territorial', 'Base CKAN'],
      example: ['Ver Mapa de Salta', '#/mapa']
    },
    argentina: {
      title: 'Argentina (Panorama nacional)',
      what: 'Reúne información económica, institucional y noticias con foco nacional e impacto en las provincias.',
      how: 'Navegá por indicadores y noticias filtrando por tema o ministerio.',
      detail: 'Permite contrastar la agenda nacional con la realidad específica de Salta.',
      terms: ['IPC / BCRA / EPH', 'Briefing'],
      example: ['Ver Briefing de hoy', '#/briefing']
    },
    ejecutivo: {
      title: 'Poder Ejecutivo',
      what: 'Muestra autoridades vigentes del gobierno (gobernación, jefatura de gabinete, ministerios y secretarías).',
      how: 'Revisá cada área o hacé clic en una persona para consultar sus designaciones y cobertura.',
      detail: 'La vigencia se calcula con las fechas registradas en la nómina oficial.',
      terms: ['Fuente primaria', 'Boletín Oficial'],
      example: ['Ver Poder Legislativo', '#/legislativo']
    },
    legislativo: {
      title: 'Poder Legislativo',
      what: 'Nómina de senadores, diputados y concejales organizados por cámara y bloque político.',
      how: 'Filtrá por cámara o bloque para consultar integrantes, períodos y sesiones.',
      detail: 'Complementá esta vista con Hemiciclo y Mayorías para ver la composición en gráfico.',
      terms: ['Hemiciclo', 'Fuente primaria'],
      example: ['Ver Hemiciclo', '#/hemiciclo']
    },
    judicial: {
      title: 'Poder Judicial',
      what: 'Reúne información pública verificada vinculada a tribunales, autoridades judiciales y causas de interés institucional.',
      how: 'Explorá los registros disponibles y consultá siempre la fecha y la fuente oficial.',
      detail: 'Los conjuntos judiciales pueden tener cortes de actualización menos frecuentes; revisá siempre su fecha.',
      terms: ['Corte histórico', 'Fuente primaria'],
      example: ['Ver Control de datos', '#/control']
    },
    hemiciclo: {
      title: 'Hemiciclo (Composición de cámaras)',
      what: 'Representación gráfica semicircular de cómo se reparten las bancas por bloque político.',
      how: 'Cambiá de cámara para comparar la distribución de fuerzas legislativas.',
      detail: 'Los totales surgen de los períodos y bloques actualmente registrados.',
      terms: ['Hemiciclo'],
      example: ['Ver lista de legisladores', '#/legislativo']
    },
    clientes: {
      title: 'Clientes (Tableros locales)',
      what: 'Permite armar tableros de seguimiento por persona o campaña e imprimir informes con tu marca.',
      how: 'Creá un cliente eligiendo a la persona representada. Todo se guarda en este navegador.',
      detail: 'Para colaboración en equipo con cuentas protegidas en servidor, utilizá Espacios Clientes.',
      terms: ['Dossier', 'Espacio organizacional aislado'],
      example: ['Ir al Espacio de trabajo', '#/workspace']
    },
    notas: {
      title: 'Notas de prensa',
      what: 'Listado completo de noticias públicas recolectadas, ordenadas por fecha y con enlace al medio original.',
      how: 'Filtrá por ámbito, tema o palabra clave para ir directo a las notas que te interesan y abrir cada fuente.',
      detail: 'NEWAR conserva el titular, fecha y vínculo original sin reescribir la nota ni ocultar el medio emisor.',
      terms: ['Fuente primaria', 'Cronología'],
      example: ['Ir a Búsqueda avanzada', '#/buscar']
    },
    menciones: {
      title: 'Menciones a personas',
      what: 'Registra cuántas veces y en qué contexto se nombra a cada autoridad o referente público en la prensa.',
      how: 'Tocá un nombre para ver las notas donde aparece y distinguí entre menciones directas e inferencias.',
      detail: 'Las menciones se vinculan con cuidado para evitar confundir personas distintas con nombres parecidos.',
      terms: ['Mención', 'Hecho documentado'],
      example: ['Ver Personas', '#/personas']
    },
    medios: {
      title: 'Medios analizados',
      what: 'Muestra los portales y diarios públicos que consulta NEWAR, agrupados por alcance provincial y nacional.',
      how: 'Revisá qué medios publican sobre un tema y compará el volumen y la cobertura de cada uno.',
      detail: 'La cobertura refleja únicamente los medios efectivamente incluidos y verificados en cada captura.',
      terms: ['Fuente primaria', 'Cobertura temporal'],
      example: ['Ver Fuentes y errores', '#/fuentes']
    },
    temas: {
      title: 'Temas seguidos',
      what: 'Agrupa las noticias y hechos en ejes temáticos (economía, educación, salud, justicia, seguridad y otros).',
      how: 'Elegí un tema para ver su evolución reciente, las personas vinculadas y las notas principales.',
      detail: 'La clasificación se basa en reglas transparentes y auditables que pueden revisarse en Clasificación.',
      terms: ['Indicador', 'Cobertura temporal'],
      example: ['Ver Clasificación', '#/clasificacion']
    },
    palabras: {
      title: 'Palabras frecuentes',
      what: 'Permite seguir qué términos aparecen con más fuerza en los titulares y cómo suben o bajan con el tiempo.',
      how: 'Buscá una palabra o tocá un término frecuente para ver en qué titulares y días se utilizó.',
      detail: 'Es útil para detectar cambios repentinos de agenda antes de leer decenas de artículos uno por uno.',
      terms: ['Mención', 'Cobertura temporal'],
      example: ['Ver Radar de cambios', '#/radar']
    },
    eventos: {
      title: 'Eventos conectados',
      what: 'Ordena hechos relevantes que generan varias noticias a lo largo del tiempo en una sola línea de lectura.',
      how: 'Abrí un evento para ver su secuencia cronológica, las fuentes involucradas y los actores asociados.',
      detail: 'Cada evento agrupa publicaciones reales sin inventar causas ni conclusiones fuera de la evidencia.',
      terms: ['Cronología', 'Hecho documentado'],
      example: ['Ver Diario del día', '#/diario']
    },
    informes: {
      title: 'Generador de informes',
      what: 'Convierte investigaciones, estadísticas y notas verificadas en informes listos para leer, copiar o imprimir.',
      how: 'Elegí el tipo de informe, el tema o período y generá la vista imprimible o descargable.',
      detail: 'Cada informe conserva las citas a fuentes originales, la fecha de corte y los límites de los datos.',
      terms: ['Briefing', 'Dossier', 'Trazabilidad'],
      example: ['Ir a Briefing rápido', '#/briefing']
    },
    seguimientos: {
      title: 'Seguimientos activos',
      what: 'Guarda búsquedas, temas o actores que querés volver a revisar cuando haya nuevas actualizaciones.',
      how: 'Activá un seguimiento desde Búsqueda o desde un dossier y consultá acá tus revisiones pendientes.',
      detail: 'En modo local se guardan en este navegador; en Espacios Clientes quedan asociados a tu organización.',
      terms: ['Dossier', 'Corte histórico'],
      example: ['Abrir Espacio de trabajo', '#/workspace']
    },
    alertas: {
      title: 'Alertas y novedades',
      what: 'Reúne avisos automáticos sobre cambios relevantes en temas seguidos, fuentes o vencimientos.',
      how: 'Revisá el nivel de prioridad y tocá cada alerta para ir a la fuente o sección que la originó.',
      detail: 'Las alertas se calculan solo a partir de datos registrados y declaran su fecha de detección.',
      terms: ['Corte histórico', 'Trazabilidad'],
      example: ['Ver Radar de cambios', '#/radar']
    },
    consultoras: {
      title: 'Consultoras y encuestadoras',
      what: 'Directorio informativo de consultoras y organizaciones que publican estudios o encuestas públicas.',
      how: 'Consultá si cuentan con registro oficial, qué metodología declaran y la fecha de cada publicación.',
      detail: 'Las encuestas se distinguen siempre de los hechos documentados y de los resultados electorales oficiales.',
      terms: ['Hecho documentado', 'Inferencia'],
      example: ['Ver Elecciones 2027', '#/elecciones']
    },
    estrategia: {
      title: 'Estrategia y actores',
      what: 'Reúne herramientas para analizar prioridades, vínculos y posicionamiento de los principales actores públicos.',
      how: 'Seleccioná un ámbito o persona para ver su contexto institucional, temas asociados y evolución.',
      detail: 'Todas las lecturas separan hechos verificados de interpretaciones o hipótesis de trabajo.',
      terms: ['Hecho documentado', 'Inferencia'],
      example: ['Ver Personas', '#/personas']
    },
    mayorias: {
      title: 'Mayorías legislativas',
      what: 'Muestra cómo se alcanzan las mayorías necesarias para votar leyes según la composición actual de las cámaras.',
      how: 'Cambiá de cámara y observá los bloques y bancas necesarios para quórum o sanción.',
      detail: 'Los cálculos son aritméticos sobre las bancas registradas y no predicen el voto real de cada legislador.',
      terms: ['Hemiciclo'],
      example: ['Ver Hemiciclo', '#/hemiciclo']
    },
    verificar: {
      title: 'Verificar una afirmación',
      what: 'Te ayuda a contrastar un dato o frase pública con las fuentes y documentos que tiene registrados NEWAR.',
      how: 'Escribí el tema o nombre clave y revisá si existe respaldo documental, falta evidencia o hay contradicciones.',
      detail: 'Cuando no hay datos suficientes, NEWAR informa la brecha en lugar de asumir si algo es verdadero o falso.',
      terms: ['Hecho documentado', 'Brecha de datos', 'Trazabilidad'],
      example: ['Ver Calidad de datos', '#/calidad']
    },
    voz: {
      title: 'Voz y peso mediático',
      what: 'Compara qué tanto espacio reciben distintos actores o temas en los medios públicos monitoreados.',
      how: 'Usá los filtros de período y ámbito para notar quién concentra más cobertura o qué temas pierden visibilidad.',
      detail: 'El volumen de menciones indica cobertura mediática, no aprobación ciudadana ni valoración positiva.',
      terms: ['Mención', 'Cobertura temporal'],
      example: ['Comparar territorios', '#/comparar']
    },
    grafo: {
      title: 'Grafo relacional',
      what: 'Representación visual en red de cómo se conectan personas, instituciones, empresas, temas y documentos.',
      how: 'Buscá un actor para centrar el mapa y tocá cada nodo o enlace para ver qué documento respalda la relación.',
      detail: 'Los vínculos se trazan a partir de menciones y registros públicos con evidencia asociada.',
      terms: ['Grafo relacional', 'Trazabilidad'],
      example: ['Ver Conexiones', '#/conexiones']
    },
    graficos: {
      title: 'Gráficos y series',
      what: 'Visualizaciones claras para seguir la evolución en el tiempo de indicadores, noticias y actividad pública.',
      how: 'Elegí la serie que querés explorar y pasá el cursor o tocá cada punto para ver el valor exacto y su fecha.',
      detail: 'Cada gráfico indica la unidad de medida, la periodicidad y la fuente oficial correspondiente.',
      terms: ['Indicador', 'Corte histórico'],
      example: ['Ver Estadísticas', '#/estadisticas']
    },
    inteligencia: {
      title: 'Inteligencia institucional',
      what: 'Integra señales, cruces de fuentes y análisis avanzados para detectar patrones, riesgos y oportunidades.',
      how: 'Explorá cada bloque y abrí los vínculos de evidencia para revisar qué registros sostienen cada señal.',
      detail: 'Ninguna señal automática reemplaza la verificación documental ni constituye una acusación.',
      terms: ['Inferencia', 'Hecho documentado', 'Trazabilidad'],
      example: ['Abrir Espacio de trabajo', '#/workspace']
    },
    cruce: {
      title: 'Cruce de fuentes',
      what: 'Permite contrastar información de dos o más registros públicos sobre el mismo actor, tema o período.',
      how: 'Seleccioná los criterios que querés cruzar para identificar coincidencias, diferencias o datos faltantes.',
      detail: 'Explicita siempre qué fuente aporta cada campo para evitar mezclar datos de distinto origen.',
      terms: ['Trazabilidad', 'Fuente primaria'],
      example: ['Ver Calidad de datos', '#/calidad']
    },
    documento: {
      title: 'Vista de documento',
      what: 'Muestra el detalle de un registro o publicación oficial junto con su origen, fecha y enlace original.',
      how: 'Leé la ficha completa y usá los enlaces de contexto para volver al módulo o consultar la fuente.',
      detail: 'Mantiene la integridad del documento original sin alterar sus fechas ni atribuir datos faltantes.',
      terms: ['Boletín Oficial', 'Fuente primaria'],
      example: ['Ir a Búsqueda avanzada', '#/buscar']
    },
    trazabilidad: {
      title: 'Trazabilidad y linaje',
      what: 'Permite seguir el recorrido exacto de un dato desde el sitio oficial donde se publicó hasta la pantalla actual.',
      how: 'Revisá cada etapa para verificar origen, fecha de captura, validaciones y posibles limitaciones.',
      detail: 'Si una etapa falló o no hubo publicación reciente, queda declarado explícitamente.',
      terms: ['Trazabilidad', 'Corte histórico'],
      example: ['Ver Fuentes', '#/fuentes']
    }
  };

  /* ---------- Render de la tarjeta guía contextual por módulo ---------- */
  function currentRoute() {
    const raw = (location.hash || '#/inicio').replace(/^#\/?/, '');
    return (raw.split(/[/?#]/)[0] || 'inicio').toLowerCase();
  }

  function dedupeById(id) {
    const els = document.querySelectorAll('#' + id);
    for (let i = 1; i < els.length; i++) els[i].remove();
    return els[0] || null;
  }

  function renderStartGuide(force) {
    const banner = document.querySelector('#app .banner');
    if (!banner) return;
    const lvl = getLevel();
    const existing = dedupeById('nw-start-guide');
    if (existing && !force && existing.dataset.level === lvl && existing.previousElementSibling === banner) {
      return;
    }
    if (existing) existing.remove();

    const isCompact = lvl === 'avanzado';
    const isIntermedio = lvl === 'intermedio';
    const box = document.createElement('section');
    box.id = 'nw-start-guide';
    box.dataset.level = lvl;
    box.className = 'nw-start-guide' + (isCompact ? ' is-compact' : '') + (isIntermedio ? ' is-intermedio' : '');
    box.setAttribute('aria-label', 'Guía rápida para empezar en NEWAR');

    const levelBtns = VALID_LEVELS.map(l =>
      `<button type="button" class="nw-lvl-btn${lvl === l ? ' on' : ''}" data-nw-set-level="${l}" aria-pressed="${lvl === l}">${l[0].toUpperCase() + l.slice(1)}</button>`
    ).join('');

    if (isCompact) {
      box.innerHTML = `
        <div class="nw-sg-compact-row">
          <span class="nw-sg-kicker">${SVG.info} Guía rápida minimizada (modo avanzado)</span>
          <div class="nw-sg-actions">
            <div class="nw-sg-level" role="group" aria-label="Nivel de explicaciones">${levelBtns}</div>
            <button type="button" class="nw-ux-pill" data-nw-open-glossary>${SVG.book} Diccionario</button>
          </div>
        </div>`;
    } else if (isIntermedio) {
      box.innerHTML = `
        <div class="nw-sg-head">
          <div>
            <span class="nw-sg-kicker">Accesos rápidos · Nivel intermedio</span>
            <p class="nw-sg-sub">Elegí por dónde entrar. Las guías de cada pantalla permanecen compactas hasta que pidas verlas.</p>
          </div>
          <div class="nw-sg-level" role="group" aria-label="Nivel de explicaciones">
            <span class="nw-sg-lvl-lbl">Ayuda:</span>
            ${levelBtns}
          </div>
        </div>
        <div class="nw-sg-paths" aria-label="¿Por dónde querés empezar?">
          <a class="nw-sg-path" href="#/buscar">${SVG.search}<div><b>Buscar un tema o persona</b><span>Escribí con tus propias palabras</span></div></a>
          <a class="nw-sg-path" href="#/briefing">${SVG.clock}<div><b>Ver lo más importante de hoy</b><span>Resumen ordenado en pocos minutos</span></div></a>
          <a class="nw-sg-path" href="#/elecciones">${SVG.vote}<div><b>Elecciones Salta 2027</b><span>Fecha oficial, sistema y noticias</span></div></a>
          <a class="nw-sg-path" href="#/fuentes">${SVG.check}<div><b>Ver de dónde salen los datos</b><span>Fuentes oficiales y fechas de corte</span></div></a>
        </div>`;
    } else {
      box.innerHTML = `
        <div class="nw-sg-head">
          <div>
            <span class="nw-sg-kicker">Empezar en 1 minuto</span>
            <h2 class="nw-sg-title">¿Primera vez en NEWAR? Lo esencial</h2>
            <p class="nw-sg-sub">Información pública sobre política, instituciones, economía y sociedad, ordenada para consultarla sin tecnicismos.</p>
          </div>
          <div class="nw-sg-level" role="group" aria-label="Nivel de explicaciones">
            <span class="nw-sg-lvl-lbl">Ayuda:</span>
            ${levelBtns}
          </div>
        </div>
        <div class="nw-sg-qa">
          <div class="nw-sg-cell">
            <b>¿Qué puedo hacer?</b>
            <span>Buscar personas o temas, leer resúmenes claros, comparar datos y comprobar la fuente original de cada registro.</span>
          </div>
          <div class="nw-sg-cell">
            <b>¿Qué información hay?</b>
            <span>Prensa pública, boletines oficiales, autoridades vigentes, obras, indicadores económicos y calendario electoral.</span>
          </div>
          <div class="nw-sg-cell">
            <b>¿Es confiable?</b>
            <span>Cada dato muestra su origen y fecha. Si algo no está publicado o falta actualizar, NEWAR lo indica abiertamente.</span>
          </div>
        </div>
        <div class="nw-sg-paths" aria-label="¿Por dónde querés empezar?">
          <a class="nw-sg-path" href="#/buscar">${SVG.search}<div><b>Buscar un tema o persona</b><span>Escribí con tus propias palabras</span></div></a>
          <a class="nw-sg-path" href="#/briefing">${SVG.clock}<div><b>Ver lo más importante de hoy</b><span>Resumen ordenado en pocos minutos</span></div></a>
          <a class="nw-sg-path" href="#/elecciones">${SVG.vote}<div><b>Elecciones Salta 2027</b><span>Fecha oficial, sistema y noticias</span></div></a>
          <a class="nw-sg-path" href="#/fuentes">${SVG.check}<div><b>Ver de dónde salen los datos</b><span>Fuentes oficiales y fechas de corte</span></div></a>
        </div>
        <div class="nw-sg-foot">
          <span>¿Dudas con términos como <em>OSINT</em>, <em>trazabilidad</em> o <em>indicador</em>?</span>
          <button type="button" class="nw-ux-link-btn" data-nw-open-glossary>${SVG.book} Abrir Diccionario NEWAR</button>
        </div>`;
    }

    banner.insertAdjacentElement('afterend', box);
    bindUxButtons(box);
  }

  function renderModuleGuide(route, force, forceExpand) {
    const app = document.getElementById('app');
    if (!app) return;
    const g = GUIDES[route];
    const existing = dedupeById('nw-mod-guide');
    if (!g) {
      if (existing) existing.remove();
      return;
    }

    const lvl = getLevel();
    const seen = getSeen()[route] === 1;
    const showExpanded = forceExpand === true
      ? true
      : (sessionExpanded.has(route) ? true : (lvl === 'inicial' ? !seen : false));
    const expFlag = showExpanded ? '1' : '0';

    if (
      existing &&
      !force &&
      existing.dataset.route === route &&
      existing.dataset.level === lvl &&
      existing.dataset.expanded === expFlag &&
      existing.isConnected &&
      app.contains(existing)
    ) {
      return;
    }
    if (existing) existing.remove();

    const wrap = document.createElement('aside');
    wrap.id = 'nw-mod-guide';
    wrap.className = 'nw-guide-card' + (showExpanded ? '' : ' is-collapsed');
    wrap.dataset.route = route;
    wrap.dataset.level = lvl;
    wrap.dataset.expanded = expFlag;
    wrap.setAttribute('aria-label', 'Guía de esta pantalla');

    const termBtns = (g.terms || []).map(t =>
      `<button type="button" class="nw-term-chip" data-nw-glossary-term="${esc(t)}" title="Ver explicación en el Diccionario NEWAR">${esc(t)}</button>`
    ).join('');

    if (!showExpanded) {
      wrap.innerHTML = `
        <div class="nw-guide-bar">
          <span class="nw-guide-bar-txt">${SVG.info} <b>${esc(g.title)}:</b> ${esc(g.what)}</span>
          <div class="nw-guide-bar-acts">
            <button type="button" class="nw-ux-pill" data-nw-expand-guide>¿Cómo se usa?</button>
            <button type="button" class="nw-ux-pill" data-nw-open-glossary>Diccionario</button>
          </div>
        </div>`;
    } else {
      wrap.innerHTML = `
        <div class="nw-guide-top">
          <div class="nw-guide-kicker">${SVG.info} Lectura sencilla · ${esc(g.title)}</div>
          <div class="nw-guide-bar-acts">
            <button type="button" class="nw-ux-pill" data-nw-dismiss-guide>Ya entendí esta pantalla</button>
          </div>
        </div>
        <p class="nw-guide-what">${esc(g.what)}</p>
        <p class="nw-guide-how"><b>Cómo empezar:</b> ${esc(g.how)}</p>
        <details class="nw-guide-more">
          <summary>Análisis ampliado y criterios de esta pantalla</summary>
          <p>${esc(g.detail)}</p>
        </details>
        <div class="nw-guide-foot">
          <div class="nw-guide-terms">
            ${termBtns ? `<span class="nw-guide-tlbl">Términos clave:</span>${termBtns}` : ''}
          </div>
          <div class="nw-guide-links">
            ${g.example ? `<a class="nw-ux-pill nw-ux-pill-accent" href="${esc(g.example[1])}">${esc(g.example[0])} →</a>` : ''}
            <button type="button" class="nw-ux-pill" data-nw-open-glossary>${SVG.book} Diccionario</button>
          </div>
        </div>`;
    }

    // Ubicar justo después de la primera cabecera h2 (o al inicio de #app después de .nw-stale-bar)
    const stale = app.querySelector('.nw-stale-bar');
    const heading = app.querySelector(':scope > h2.sec, :scope > .ws-shell > .ws-head');
    if (heading && heading.tagName === 'H2') {
      heading.insertAdjacentElement('afterend', wrap);
    } else if (stale) {
      stale.insertAdjacentElement('afterend', wrap);
    } else {
      app.prepend(wrap);
    }

    bindUxButtons(wrap);
  }

  function enhanceEmptyStates() {
    const app = document.getElementById('app');
    if (!app) return;
    const terseRe = /^(sin datos\.?|sin datos todavía\.?|sin resultados\.?|no hay datos\.?|no hay resultados\.?|sin coincidencias\.?|no disponible\.?|sin registros\.?|vac[ií]o\.?)$/i;
    app.querySelectorAll('.empty, .traz-empty, .vac').forEach(el => {
      if (el.dataset.nwEmptyDone === '1') return;
      const txt = (el.textContent || '').trim();
      if (!terseRe.test(txt)) return;
      el.dataset.nwEmptyDone = '1';
      el.innerHTML = `${esc(txt)} <span class="nw-empty-help">Probá ampliar las fechas, quitar filtros o <a href="#/buscar">buscar con otra palabra</a>. Si el organismo aún no publicó el dato, podés comprobarlo en <a href="#/fuentes">Fuentes</a>.</span>`;
    });
  }

  function renderCurrentGuide(force) {
    const route = currentRoute();
    if (route === 'inicio') {
      const mg = document.getElementById('nw-mod-guide');
      if (mg) mg.remove();
      renderStartGuide(force);
    } else {
      const sg = document.getElementById('nw-start-guide');
      if (sg) sg.remove();
      renderModuleGuide(route, force);
    }
    enhanceEmptyStates();
  }

  /* ---------- Modal Centro de Ayuda y Diccionario NEWAR ---------- */
  function ensureGlossaryModal() {
    let modal = document.getElementById('nw-glossary-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'nw-glossary-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'nw-glos-title');
    modal.hidden = true;
    modal.innerHTML = `
      <div class="nw-modal-card nw-glos-card">
        <div class="nw-modal-head">
          <span class="nw-sg-kicker">${SVG.book} Ayuda y Diccionario NEWAR</span>
          <button type="button" class="nw-modal-close" id="nw-glos-close" aria-label="Cerrar diccionario">${SVG.close} Cerrar</button>
        </div>
        <h3 class="nw-modal-title" id="nw-glos-title">Entendé NEWAR sin tecnicismos</h3>
        <div class="nw-glos-level-row">
          <span><b>Nivel de explicaciones en pantalla</b> (no oculta herramientas):</span>
          <div class="nw-sg-level" role="group" aria-label="Elegir nivel de explicaciones">
            ${VALID_LEVELS.map(l => `<button type="button" class="nw-lvl-btn" data-nw-set-level="${l}">${l[0].toUpperCase() + l.slice(1)}</button>`).join('')}
          </div>
        </div>
        <div class="nw-glos-search-row">
          <input type="search" id="nw-glos-q" placeholder="Buscá un término (ej.: OSINT, mención, indicador, briefing, boleta)…" aria-label="Buscar en el diccionario">
          <span class="nw-glos-count" id="nw-glos-count" aria-live="polite"></span>
        </div>
        <div class="nw-glos-list" id="nw-glos-list"></div>
      </div>`;
    document.body.appendChild(modal);

    modal.addEventListener('click', e => {
      if (e.target === modal) closeGlossary();
    });
    modal.querySelector('#nw-glos-close').addEventListener('click', closeGlossary);
    modal.querySelector('#nw-glos-q').addEventListener('input', e => paintGlossaryList(e.target.value));
    bindUxButtons(modal);
    document.addEventListener('keydown', e => {
      if (modal.hidden) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        closeGlossary();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = Array.from(modal.querySelectorAll(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]'
        )).filter(el => el.offsetParent !== null && !el.hidden);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (!modal.contains(document.activeElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    return modal;
  }

  function syncModalLevelButtons() {
    const lvl = getLevel();
    document.querySelectorAll('[data-nw-set-level]').forEach(b => {
      const on = b.dataset.nwSetLevel === lvl;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', String(on));
    });
  }

  function paintGlossaryList(query) {
    const list = document.getElementById('nw-glos-list');
    const countEl = document.getElementById('nw-glos-count');
    if (!list) return;
    const q = norm(query).trim();
    const hits = GLOSSARY.filter(([term, def, why]) =>
      !q || norm(term).includes(q) || norm(def).includes(q) || norm(why).includes(q)
    );
    if (countEl) {
      countEl.textContent = q
        ? `${hits.length} de ${GLOSSARY.length} términos`
        : `${GLOSSARY.length} términos`;
    }
    if (!hits.length) {
      list.innerHTML = `<p class="empty">No encontramos «${esc(query)}» en el diccionario. Probá buscar: <button type="button" class="nw-term-chip" data-nw-glos-suggest="OSINT">OSINT</button> <button type="button" class="nw-term-chip" data-nw-glos-suggest="indicador">indicador</button> <button type="button" class="nw-term-chip" data-nw-glos-suggest="fuente">fuente</button></p>`;
      list.querySelectorAll('[data-nw-glos-suggest]').forEach(b => {
        b.addEventListener('click', () => {
          const inp = document.getElementById('nw-glos-q');
          if (inp) { inp.value = b.dataset.nwGlosSuggest; paintGlossaryList(inp.value); inp.focus(); }
        });
      });
      return;
    }
    list.innerHTML = hits.map(([term, def, why, href, cta]) => `
      <article class="nw-glos-item">
        <div class="nw-glos-item-h">
          <b>${esc(term)}</b>
          <a class="nw-ux-pill" href="${esc(href)}" data-nw-glos-nav>Ver en ${esc(cta)} →</a>
        </div>
        <p>${esc(def)}</p>
        <small><b>Por qué importa:</b> ${esc(why)}</small>
      </article>`).join('');
    list.querySelectorAll('[data-nw-glos-nav]').forEach(a => a.addEventListener('click', closeGlossary));
  }

  function syncHelpBtnExpanded(expanded) {
    const hb = document.getElementById('nw-help-btn');
    if (hb) hb.setAttribute('aria-expanded', expanded ? 'true' : 'false');
  }

  function openGlossary(initialTerm, triggerEl) {
    lastTriggerEl = triggerEl || document.activeElement || null;
    const modal = ensureGlossaryModal();
    syncModalLevelButtons();
    const qInp = modal.querySelector('#nw-glos-q');
    qInp.value = initialTerm || '';
    paintGlossaryList(qInp.value);
    modal.hidden = false;
    syncHelpBtnExpanded(true);
    setTimeout(() => qInp.focus(), 20);
  }

  function closeGlossary() {
    const modal = document.getElementById('nw-glossary-modal');
    if (modal) modal.hidden = true;
    syncHelpBtnExpanded(false);
    if (lastTriggerEl && typeof lastTriggerEl.focus === 'function' && lastTriggerEl.isConnected) {
      lastTriggerEl.focus();
    }
    lastTriggerEl = null;
  }

  function bindUxButtons(root) {
    root.querySelectorAll('[data-nw-open-glossary]').forEach(b => {
      b.addEventListener('click', () => openGlossary('', b));
    });
    root.querySelectorAll('[data-nw-glossary-term]').forEach(b => {
      b.addEventListener('click', () => openGlossary(b.dataset.nwGlossaryTerm || '', b));
    });
    root.querySelectorAll('[data-nw-set-level]').forEach(b => {
      b.addEventListener('click', () => setLevel(b.dataset.nwSetLevel));
    });
    root.querySelectorAll('[data-nw-dismiss-guide]').forEach(b => {
      b.addEventListener('click', () => {
        const r = currentRoute();
        sessionExpanded.delete(r);
        markSeen(r, true);
        renderModuleGuide(r, true);
      });
    });
    root.querySelectorAll('[data-nw-expand-guide]').forEach(b => {
      b.addEventListener('click', () => {
        const r = currentRoute();
        sessionExpanded.add(r);
        if (getLevel() === 'inicial') markSeen(r, false);
        renderModuleGuide(r, true, true);
      });
    });
  }

  /* ---------- Botón discreto de Ayuda y Diccionario en la cabecera ---------- */
  function mountHeaderHelpBtn() {
    const row = document.querySelector('nav.top .row');
    if (!row || document.getElementById('nw-help-btn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'nw-help-btn';
    btn.className = 'lv';
    btn.title = 'Ayuda y Diccionario NEWAR';
    btn.setAttribute('aria-label', 'Ayuda, nivel de lectura y Diccionario NEWAR');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-controls', 'nw-glossary-modal');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = SVG.help;
    btn.addEventListener('click', () => openGlossary('', btn));
    const gsb = row.querySelector('#gsb');
    if (gsb) row.insertBefore(btn, gsb);
    else row.appendChild(btn);
  }

  /* ---------- Inicialización segura sin parpadeos ante renders dinámicos ---------- */
  let microQueued = false;
  let rendering = false;
  let backupTimer = 0;

  function runRender(force) {
    if (rendering) return;
    rendering = true;
    try {
      renderCurrentGuide(!!force);
    } finally {
      rendering = false;
    }
  }

  function scheduleMicroRender() {
    if (microQueued) return;
    microQueued = true;
    const run = () => {
      microQueued = false;
      runRender(false);
    };
    if (typeof queueMicrotask === 'function') queueMicrotask(run);
    else Promise.resolve().then(run);
  }

  function scheduleBackupRender() {
    if (backupTimer) return;
    backupTimer = setTimeout(() => {
      backupTimer = 0;
      runRender(false);
    }, 120);
  }

  function init() {
    document.documentElement.dataset.uxLevel = getLevel();
    mountHeaderHelpBtn();
    runRender(true);
    scheduleBackupRender();
    window.addEventListener('hashchange', () => {
      scheduleMicroRender();
      scheduleBackupRender();
      setTimeout(() => runRender(false), 450);
    });
    const app = document.getElementById('app');
    if (app && typeof MutationObserver !== 'undefined') {
      const mo = new MutationObserver(() => {
        if (rendering) return;
        const route = currentRoute();
        const missingStart = route === 'inicio' && app.querySelector('.banner') && !document.getElementById('nw-start-guide');
        const missingMod = route !== 'inicio' && GUIDES[route] && !document.getElementById('nw-mod-guide');
        if (missingStart || missingMod) {
          scheduleMicroRender();
          scheduleBackupRender();
        } else {
          scheduleBackupRender();
        }
      });
      mo.observe(app, { childList: true });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
