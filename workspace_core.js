/* ===== NEWAR · Macro-Prompt 09 — Espacio de Trabajo Profesional, Flujos Integrados y Arquitectura Institucional =====
   Módulo UMD (Browser + Node.js) de costo $0 que integra sobre consulta_core.js, ontologia_core.js,
   atlas_core.js y estadisticas_core.js:
   - Los 6 grandes problemas profesionales (§2)
   - Los 5 perfiles reales de usuario sin duplicar el motor (§4)
   - Los 6 flujos profesionales completos: Municipio, Institución, Persona, Sector, Legislativo y Briefing (§5)
   - Comparación competitiva objetiva y documentada (§10)
   - Arquitectura comercial conceptual de 4 niveles sin simulación multiusuario ni pagos (§11)
   - Experiencias de primer uso con 7 consultas reales (§13)
   - Los 8 casos de demostración reales de Nexus ejecutables y auditables (§16)
   - Matriz de validación comercial y cálculo real de métricas locales de uso (§17)
   - Exportación CSV segura y ampliación de los 10 tipos de informes (§9)
   Respeta estrictamente neutralidad política, presunción de inocencia y rigor epistémico sin alucinaciones. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewarWorkspaceCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function foldTxt(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function nowMs() {
    if (typeof performance !== 'undefined' && typeof performance.now === 'function') return performance.now();
    return Date.now();
  }

  function escCsvCell(v) {
    var s = String(v == null ? '' : v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function uniqueBy(arr, keyFn) {
    var seen = Object.create(null);
    var out = [];
    (Array.isArray(arr) ? arr : []).forEach(function (item) {
      if (!item) return;
      var k = keyFn(item);
      if (!k || seen[k]) return;
      seen[k] = true;
      out.push(item);
    });
    return out;
  }

  /* ---------- §2. Los 6 grandes problemas profesionales ---------- */
  var SIX_CORE_PROBLEMS = [
    {
      id: 'estado_actual',
      numero: 1,
      pregunta: '¿Qué está sucediendo en una institución, municipio o sector?',
      resumen: 'Diagnóstico situacional unificando autoridades, normas, presupuesto, contrataciones, obras, empresas y estadísticas.',
      rutas: ['#/workspace', '#/instituciones', '#/mapa', '#/atlas/sectores'],
      flujo_recomendado: 'municipio'
    },
    {
      id: 'antecedentes_doc',
      numero: 2,
      pregunta: '¿Qué antecedentes existen y qué documentos respaldan la información?',
      resumen: 'Catálogo documental con fecha de publicación y recolección, leyes, decretos, actas y cadena verificable de evidencias.',
      rutas: ['#/documento', '#/trazabilidad', '#/oficiales', '#/casos'],
      flujo_recomendado: 'institucion'
    },
    {
      id: 'actores_relaciones',
      numero: 3,
      pregunta: '¿Qué actores, organismos y empresas están relacionados?',
      resumen: 'Grafo multi-salto verificable y Atlas OSINT separando entidades públicas, empresas, ONG, cámaras, universidades y financiadores.',
      rutas: ['#/grafo', '#/atlas/actores', '#/organizaciones', '#/personas'],
      flujo_recomendado: 'persona'
    },
    {
      id: 'cambios_alertas',
      numero: 4,
      pregunta: '¿Qué cambios ocurrieron y cuáles merecen atención?',
      resumen: 'Radar institucional y seguimientos estratégicos con comparación de snapshots para distinguir cambios reales de recapturas.',
      rutas: ['#/seguimientos', '#/radar', '#/comparar/temporal:autoridades', '#/calidad'],
      flujo_recomendado: 'legislativo'
    },
    {
      id: 'contexto_estadistico',
      numero: 5,
      pregunta: '¿Qué datos estadísticos permiten comprender el contexto?',
      resumen: 'Motor estadístico con 8 dimensiones (A–H), ficha de 24 campos, comparador multiterritorial y declaración explícita de brechas.',
      rutas: ['#/estadisticas', '#/mapa', '#/informes/estadistico_aj:A'],
      flujo_recomendado: 'sector'
    },
    {
      id: 'produccion_informes',
      numero: 6,
      pregunta: '¿Cómo convierto toda esa información en una investigación o informe utilizable?',
      resumen: 'Dossiers estructurados en 5 capas epistémicas e informes profesionales descargables en Markdown, CSV, JSON e Impresión/PDF.',
      rutas: ['#/casos', '#/informes', '#/informes/briefing:general'],
      flujo_recomendado: 'briefing'
    }
  ];

  /* ---------- §4. Perfiles profesionales reales ---------- */
  var PROFESSIONAL_ROLES = [
    {
      id: 'legislador',
      nombre: 'Políticos y legisladores',
      subtitulo: 'Seguimiento parlamentario, agenda territorial, antecedentes normativos y briefings de reunión.',
      problemas_clave: ['cambios_alertas', 'estado_actual', 'produccion_informes'],
      flujo_inicial: 'legislativo',
      informe_sugerido: 'legislativo:',
      acciones_rapidas: [
        { label: 'Sesiones y proyectos', href: '#/sesiones' },
        { label: 'Mapa 60 municipios', href: '#/mapa' },
        { label: 'Estadísticas sociales', href: '#/estadisticas' },
        { label: 'Briefing de reunión', href: '#/informes/briefing:general' }
      ],
      necesidades: [
        'Seguimiento legislativo, proyectos y expedientes',
        'Antecedentes normativos e información municipal/provincial',
        'Estadísticas sociales y económicas con cobertura declarada',
        'Briefings periódicos y preparación de reuniones'
      ]
    },
    {
      id: 'gobierno',
      nombre: 'Equipos de gobierno y funcionarios',
      subtitulo: 'Seguimiento de gestión, contrataciones, obras, organismos responsables y comparaciones territoriales.',
      problemas_clave: ['estado_actual', 'contexto_estadistico', 'cambios_alertas'],
      flujo_inicial: 'institucion',
      informe_sugerido: 'institucional:',
      acciones_rapidas: [
        { label: 'Instituciones y áreas', href: '#/instituciones' },
        { label: 'Obras y licitaciones', href: '#/licitaciones' },
        { label: 'Comparador territorial', href: '#/estadisticas' },
        { label: 'Radar de fuentes', href: '#/radar' }
      ],
      necesidades: [
        'Indicadores públicos y evolución presupuestaria disponible',
        'Obras, contrataciones y organismos responsables',
        'Cambios normativos y comparaciones inter-territoriales',
        'Informes de situación listos para revisión'
      ]
    },
    {
      id: 'consultora',
      nombre: 'Consultoras políticas e institucionales',
      subtitulo: 'Investigación transversal, perfiles de actores, dossiers por cliente e informes reproducibles.',
      problemas_clave: ['produccion_informes', 'actores_relaciones', 'estado_actual'],
      flujo_inicial: 'briefing',
      informe_sugerido: 'atlas_aj:J',
      acciones_rapidas: [
        { label: 'Dossiers profesionales', href: '#/casos' },
        { label: 'Atlas OSINT', href: '#/atlas' },
        { label: 'Grafo relacional', href: '#/grafo' },
        { label: 'Generador de informes', href: '#/informes' }
      ],
      necesidades: [
        'Investigación transversal multi-fuente',
        'Perfiles verificables con desambiguación de homónimos',
        'Informes reproducibles MD / CSV / JSON / PDF',
        'Organización de investigaciones y respaldos portables'
      ]
    },
    {
      id: 'empresa',
      nombre: 'Empresas y organizaciones',
      subtitulo: 'Inteligencia sectorial, parques industriales, financiamiento, convocatorias y licitaciones públicas.',
      problemas_clave: ['contexto_estadistico', 'actores_relaciones', 'estado_actual'],
      flujo_inicial: 'sector',
      informe_sugerido: 'estadistico_aj:C',
      acciones_rapidas: [
        { label: 'Sectores económicos', href: '#/atlas/sectores' },
        { label: 'Financiamiento', href: '#/atlas/financiamiento' },
        { label: 'Convocatorias abiertas', href: '#/atlas/convocatorias' },
        { label: 'Estadísticas productivas', href: '#/estadisticas' }
      ],
      necesidades: [
        'Inteligencia de sectores productivos e industria en Salta',
        'Oportunidades de financiamiento y convocatorias verificadas',
        'Contrataciones públicas, inversiones e infraestructura',
        'Informes sectoriales con declaración de brechas'
      ]
    },
    {
      id: 'investigador',
      nombre: 'Abogados e investigadores',
      subtitulo: 'Antecedentes documentales, normativa, empresas, relaciones documentadas, cronologías y trazabilidad.',
      problemas_clave: ['antecedentes_doc', 'actores_relaciones', 'produccion_informes'],
      flujo_inicial: 'persona',
      informe_sugerido: 'dossier:',
      acciones_rapidas: [
        { label: 'Visor documental', href: '#/documento' },
        { label: 'Auditoría de trazabilidad', href: '#/trazabilidad' },
        { label: 'Organizaciones y empresas', href: '#/organizaciones' },
        { label: 'Calidad y homónimos', href: '#/calidad' }
      ],
      necesidades: [
        'Antecedentes normativos, boletines oficiales y actas',
        'Relaciones institucionales estrictamente respaldadas por fuentes',
        'Cronologías diferenciando hecho, publicación y detección',
        'Presunción de inocencia y diferenciación hechos vs hipótesis'
      ]
    }
  ];

  /* ---------- §11. Arquitectura comercial conceptual ($0 hoy) ---------- */
  var COMMERCIAL_TIERS = [
    {
      id: 'NEWAR Ciudadano',
      publico: 'Ciudadanos, periodistas y lectura abierta',
      estado_actual: 'Disponible hoy ($0)',
      persistencia: 'Lectura estática pública + notas locales en el navegador.',
      capacidades: [
        'Acceso abierto a datos públicos, autoridades, elecciones y boletines',
        'Consulta rápida estadística con fichas de 24 campos y declaración de brechas',
        'Trazabilidad documental de fuentes oficiales sin registro'
      ],
      fuera_de_alcance_hoy: 'Sin espacio multi-dossier compartido ni sincronización en la nube.'
    },
    {
      id: 'NEWAR Professional',
      publico: 'Políticos, legisladores, asesores, abogados y consultoras',
      estado_actual: 'Disponible hoy en modo local-first ($0)',
      persistencia: 'localStorage con autorespaldo local + exportación/importación JSON con verificación de hash.',
      capacidades: [
        'Espacio de trabajo por perfil (#/workspace) y 6 flujos guiados',
        'Dossiers ilimitados en 5 capas epistémicas + historial inmutable',
        'Centro de Seguimiento Estratégico y comparación de snapshots',
        'Generador completo de informes (10 modelos) exportables a MD, CSV, JSON y PDF'
      ],
      fuera_de_alcance_hoy: 'Persistencia limitada a un navegador hasta exportar respaldo JSON portable.'
    },
    {
      id: 'NEWAR Institutional',
      publico: 'Municipios, legislaturas y organismos públicos',
      estado_actual: 'Arquitectura conceptual y flujos locales listos (multiusuario futuro)',
      persistencia: 'Hoy opera en instancia local/institucional con exportación JSON; espacios compartidos requieren backend autenticado en etapa futura.',
      capacidades: [
        'Flujos de diagnóstico municipal e institucional + radar de fuentes',
        'Seguimiento de gestión, contrataciones, obras e indicadores departamentales',
        'Trazabilidad normativa y auditoría de homónimos y calidad',
        'Preparado conceptualmente para roles y permisos por organismo en fase futura'
      ],
      fuera_de_alcance_hoy: 'No incluye cuentas multiusuario reales, RBAC de servidor ni sincronización en nube hoy.'
    },
    {
      id: 'NEWAR Enterprise',
      publico: 'Empresas, cámaras sectoriales y equipos de investigación',
      estado_actual: 'Analítica sectorial disponible ($0); integraciones multi-equipo en hoja de ruta',
      persistencia: 'Local-first hoy con exportaciones estructuradas; conectores privados de equipo planificados solo bajo infraestructura futura.',
      capacidades: [
        'Inteligencia sectorial, mapas productivos, financiamiento y convocatorias',
        'Auditoría cruzada de organismos, licitaciones y comparadores económicos',
        'Modelos de informes sectoriales y ejecutivos reutilizables'
      ],
      fuera_de_alcance_hoy: 'Sin conectores ERP/CRM privados ni cobros/suscripciones implementadas.'
    }
  ];

  /* ---------- §10. Evaluación comparativa objetiva ---------- */
  var COMPETITIVE_BENCHMARK = {
    hipotesis: 'NEWAR integra inteligencia institucional, estadística, económica, territorial y de actores públicos en un mismo entorno de investigación, con trazabilidad documental, historia y producción de informes.',
    conclusion_evaluacion: 'Sustento parcial demostrado en Salta a costo $0: frente a herramientas globales que requieren licencias empresariales o infraestructura dedicada, NEWAR reúne boletines, organismos, personas, licitaciones, mapas Georef y 61+ series estadísticas en una sola aplicación local-first. Sus límites frente a esas plataformas están en la cobertura multijurisdiccional global, la escala de almacenamiento en navegador y la ausencia de colaboración multiusuario en tiempo real.',
    plataformas: [
      {
        plataforma: 'Palantir Foundry / Gotham',
        problema: 'Integración de datos empresariales/defensa, ontología operacional y toma de decisiones multi-equipo.',
        usuarios: 'Gobiernos nacionales, fuerzas de seguridad y grandes corporaciones.',
        funciones: 'Ontología unificada, pipelines distribuidos, grafos de entidades y aplicaciones operativas.',
        limitaciones: 'Alto costo de licencia e infraestructura cloud dedicada; excesivo para municipios o consultoras locales.',
        diferenciacion_newar: 'NEWAR adapta el principio ontológico y de trazabilidad documental a fuentes abiertas de Salta/Argentina con operación a $0 y sin dependencia de nube paga.'
      },
      {
        plataforma: 'Maltego',
        problema: 'Análisis de vínculos y OSINT gráfico sobre dominios, personas y redes.',
        usuarios: 'Investigadores OSINT, ciberseguridad y periodismo de investigación.',
        funciones: 'Transformaciones automáticas entre entidades en grafo interactivo.',
        limitaciones: 'No provee series estadísticas oficiales normalizadas, agenda legislativa local ni generador de informes institucionales en 5 capas.',
        diferenciacion_newar: 'NEWAR combina grafo verificable con boletines oficiales, legislatura, licitaciones y estadísticas económicas territoriales.'
      },
      {
        plataforma: 'OpenCorporates',
        problema: 'Registro abierto global de sociedades comerciales y directivos.',
        usuarios: 'Cumplimiento normativo, diligencia debida y periodistas.',
        funciones: 'Búsqueda de empresas, jurisdicciones societarias y autoridades registradas.',
        limitaciones: 'Enfocado en registros societarios (cobertura limitada en Argentina/Salta); no integra gestión municipal ni presupuestos/obras.',
        diferenciacion_newar: 'NEWAR cruza contrataciones públicas locales (Boletín + CKAN), proveedores y ecosistema OSINT de Salta declarando explícitamente brechas como RNS.'
      },
      {
        plataforma: 'OCCRP Aleph',
        problema: 'Archivo e indexación masiva de documentos filtrados, registros y bases de investigación.',
        usuarios: 'Periodismo investigativo transnacional y organizaciones anticorrupción.',
        funciones: 'Búsqueda full-text sobre millones de PDF/tablas y cruce de entidades.',
        limitaciones: 'Requiere servidores de indexación propios; no incluye tablero estadístico productivo ni matemática electoral o seguimiento legislativo local.',
        diferenciacion_newar: 'NEWAR corre estáticamente sin servidor de búsqueda costoso e incorpora estadísticas públicas, radar de cambios y dossiers listos para informe.'
      },
      {
        plataforma: 'FiscalNote / Quorum',
        problema: 'Monitoreo legislativo, mapeo de stakeholders y asuntos públicos.',
        usuarios: 'Equipos de asuntos públicos, cámaras empresarias y consultoras legislativas.',
        funciones: 'Tracking de proyectos de ley, votaciones, comisiones y alertas por tema.',
        limitaciones: 'Cobertura centrada en EE.UU./UE; suscripciones corporativas pagas; menor integración con compras públicas subnacionales y estadística económica.',
        diferenciacion_newar: 'NEWAR adapta el seguimiento legislativo y de asuntos públicos al contexto de Salta y Nación integrado con obras, licitaciones y datos económicos.'
      },
      {
        plataforma: 'Bloomberg Government (BGOV)',
        problema: 'Inteligencia legislativa, regulatoria y de contrataciones federales de EE.UU.',
        usuarios: 'Contratistas estatales, estudios jurídicos y lobbistas.',
        funciones: 'Contratos federales, noticias especializadas, análisis presupuestario y directorios.',
        limitaciones: 'Producto premium de alto costo exclusivo de mercado estadounidense.',
        diferenciacion_newar: 'NEWAR ofrece una aproximación abierta para contratación pública subnacional + macroeconomía oficial sin licencias ni barreras de entrada.'
      }
    ]
  };

  /* ---------- §17. Matriz de validación comercial ---------- */
  var VALUE_VALIDATION_MATRIX = [
    { usuario: 'Legislador', problema: 'Antecedentes dispersos', funcionalidad: 'Flujo legislativo + Dossiers + Briefing', resultado: 'Informe documentado con citas', valor_comercial: 'A validar' },
    { usuario: 'Municipio', problema: 'Seguimiento institucional fragmentado', funcionalidad: 'Radar de fuentes + Estadísticas territoriales', resultado: 'Briefing municipal situacional', valor_comercial: 'A validar' },
    { usuario: 'Consultora', problema: 'Investigación lenta y manual', funcionalidad: 'Workspace + 6 Flujos + Exportación MD/CSV/JSON', resultado: 'Menor tiempo de producción de entregables', valor_comercial: 'A validar' },
    { usuario: 'Empresa', problema: 'Información sectorial y licitatoria dispersa', funcionalidad: 'Atlas OSINT + Sector económico + Estadísticas', resultado: 'Diagnóstico sectorial con brechas declaradas', valor_comercial: 'A validar' },
    { usuario: 'Asesor político', problema: 'Detectar cambios institucionales a tiempo', funcionalidad: 'Centro de Seguimiento Estratégico + Snapshots', resultado: 'Briefing de actualizaciones sin ruido', valor_comercial: 'A validar' }
  ];

  /* ---------- §13. Primer uso: 7 consultas reales sobre el repositorio ---------- */
  var FIRST_USE_EXAMPLES = [
    {
      id: 'ex-muni-salta',
      pregunta: '¿Qué cambió en la Municipalidad de Salta durante el último período disponible?',
      perfil: 'gobierno',
      flujo: 'municipio',
      target: 'Salta',
      ruta: '#/workspace/municipio:Salta',
      nota: 'Cruza fuentes municipales catalogadas, obras, avisos oficiales, población departamental y cambios recientes.'
    },
    {
      id: 'ex-leg-sector',
      pregunta: '¿Qué proyectos legislativos están vinculados con presupuesto o minería?',
      perfil: 'legislador',
      flujo: 'legislativo',
      target: 'Presupuesto',
      ruta: '#/workspace/legislativo:Presupuesto',
      nota: 'Consulta órdenes del día, proyectos, actas y sesiones registradas en Salta y Senado.'
    },
    {
      id: 'ex-empleo-salta',
      pregunta: '¿Cómo evolucionó el empleo registrado en Salta?',
      perfil: 'empresa',
      flujo: 'sector',
      target: 'Empleo',
      ruta: '#/estadisticas',
      nota: 'Compara series oficiales DGE/SIPA vs EPH aglomerado con advertencia explícita de cobertura.'
    },
    {
      id: 'ex-inst-programa',
      pregunta: '¿Qué instituciones intervienen en Salud Pública u Obras en Salta?',
      perfil: 'investigador',
      flujo: 'institucion',
      target: 'Ministerio de Salud Pública',
      ruta: '#/workspace/institucion:Ministerio%20de%20Salud%20P%C3%BAblica',
      nota: 'Reúne autoridades, publicaciones oficiales, contrataciones y documentos primarios.'
    },
    {
      id: 'ex-fin-convocatorias',
      pregunta: '¿Qué inversiones, convocatorias y financiamientos están documentados?',
      perfil: 'empresa',
      flujo: 'sector',
      target: 'Minería',
      ruta: '#/workspace/sector:Minería',
      nota: 'Integra financiamiento, convocatorias abiertas y empresas del Atlas OSINT por sector.'
    },
    {
      id: 'ex-antecedentes-politica',
      pregunta: '¿Qué antecedentes existen sobre un actor público o normativa?',
      perfil: 'consultora',
      flujo: 'persona',
      target: '',
      ruta: '#/workspace/persona:',
      nota: 'Reúne trayectoria verificada, desambiguación de homónimos, cronología y citas atribuibles.'
    },
    {
      id: 'ex-informe-muni',
      pregunta: '¿Qué información necesito para preparar un informe sobre un municipio o departamento?',
      perfil: 'legislador',
      flujo: 'briefing',
      target: 'Orán',
      ruta: '#/workspace/briefing:Or%C3%A1n',
      nota: 'Arma un briefing integral con situación actual, indicadores, obras, actores y brechas faltantes.'
    }
  ];

  /* ---------- §9. Catálogo explícito de los 10 tipos de informes de producto ---------- */
  var TEN_PRODUCT_REPORTS = [
    { id: 'ejecutivo', nombre: '1. Informe ejecutivo', mapKind: 'briefing', mapTarget: 'general', descripcion: 'Síntesis directiva de situación, novedades y decisiones pendientes.' },
    { id: 'institucional', nombre: '2. Informe institucional', mapKind: 'institucional', mapTarget: '', descripcion: 'Radiografía de organismo, autoridades, normas y contrataciones.' },
    { id: 'municipal', nombre: '3. Informe municipal / territorial', mapKind: 'estadistico_aj', mapTarget: 'I', descripcion: 'Diagnóstico municipal/departamental con demografía, obras y brechas.' },
    { id: 'economico', nombre: '4. Informe económico', mapKind: 'economico', mapTarget: '', descripcion: 'Panorama económico cruzando series oficiales, CKAN y contrataciones.' },
    { id: 'legislativo', nombre: '5. Informe legislativo', mapKind: 'legislativo', mapTarget: '', descripcion: 'Agenda parlamentaria, órdenes del día, proyectos y actas.' },
    { id: 'sectorial', nombre: '6. Informe sectorial', mapKind: 'estadistico_aj', mapTarget: 'C', descripcion: 'Análisis productivo/sectorial (industria, minería, turismo, empleo).' },
    { id: 'actores', nombre: '7. Informe de actores', mapKind: 'persona', mapTarget: '', descripcion: 'Trayectoria pública documentada, declaraciones y relaciones verificadas.' },
    { id: 'seguimiento', nombre: '8. Informe de seguimiento', mapKind: 'briefing', mapTarget: 'general', descripcion: 'Comparación temporal de cambios reales entre snapshots.' },
    { id: 'coyuntura', nombre: '9. Informe de coyuntura', mapKind: 'atlas_aj', mapTarget: 'J', descripcion: 'Cruce multi-fuente de hechos recientes, prensa y ecosistema.' },
    { id: 'dossier', nombre: '10. Dossier integral', mapKind: 'dossier', mapTarget: '', descripcion: 'Entregable completo en 5 capas epistémicas desde un dossier guardado.' }
  ];

  /* ---------- §5. Orquestador de los 6 Flujos Profesionales Completos ---------- */
  function _pickFirstPersonId(datasets) {
    var ps = (datasets && Array.isArray(datasets.personas)) ? datasets.personas : [];
    return ps.length ? ps[0].id : '';
  }

  function _matchText(item, termFold) {
    if (!termFold) return true;
    if (!item || typeof item !== 'object') return foldTxt(item).indexOf(termFold) >= 0;
    var parts = [];
    for (var k in item) {
      if (!Object.prototype.hasOwnProperty.call(item, k)) continue;
      var v = item[k];
      if (typeof v === 'string' || typeof v === 'number') parts.push(v);
      else if (Array.isArray(v) && v.length) parts.push(v.slice(0, 6).join(' '));
    }
    return foldTxt(parts.join(' ')).indexOf(termFold) >= 0;
  }

  function executeProfessionalWorkflow(flowId, rawTarget, deps) {
    var t0 = nowMs();
    deps = deps || {};
    var CORE = deps.CORE;
    var ESTAT = deps.ESTAT;
    var ATLAS = deps.ATLAS;
    var ds = deps.ds || {};
    var tr = deps.tr || { stats: {}, byDocId: {} };
    var fidx = ds.fidx || { fuentes: {}, recursos: {}, municipios_salta: [] };
    var statIdx = deps.statIdx || (ESTAT && typeof ESTAT.buildStatisticalIndex === 'function' ? ESTAT.buildStatisticalIndex(ds) : null);
    var atlasBundle = deps.atlasBundle || null;
    var follows = Array.isArray(deps.follows) ? deps.follows : [];
    var dossiers = Array.isArray(deps.dossiers) ? deps.dossiers : [];

    var flow = String(flowId || 'municipio').toLowerCase();
    var target = String(rawTarget || '').trim();
    var fuentesUsadas = [];
    var brechas = [];
    var secciones = [];
    var indicadores = [];
    var actoresRel = [];
    var documentos = [];
    var cambios = [];
    var contrataciones = [];
    var objeto = target;
    var titulo = '';
    var resumen = '';
    var informeSugeridoHref = '#/informes';
    var dossierSeed = null;

    var addFuente = function (fid, nom, url) {
      if (!fid && !nom) return;
      fuentesUsadas.push({ fuente_id: fid || 'NEWAR', nombre: nom || fid, url: url || '' });
    };

    var docCat = deps.docCat || ((CORE && typeof CORE.buildDocumentCatalog === 'function')
      ? CORE.buildDocumentCatalog({
        fuentesIndex: fidx,
        trazabilidad: ds.tdoc || { documentos: {} },
        oficiales: (ds.of && ds.of.items) || ds.oficiales || [],
        oficialesArchivo: (ds.ofa && ds.ofa.items) || ds.oficialesArchivo || [],
        sesiones: (ds.odd && ds.odd.items) || ds.sesiones || []
      }, tr)
      : { items: [] });

    var allDocs = Array.isArray(docCat.items) ? docCat.items : [];
    var allObras = Array.isArray(ds.obr && ds.obr.items) ? ds.obr.items : (Array.isArray(ds.obras) ? ds.obras : []);
    var allOf = [].concat((ds.of && ds.of.items) || ds.oficiales || [], (ds.ofa && ds.ofa.items) || ds.oficialesArchivo || []);
    var procIdx = deps.procIdx || ((CORE && typeof CORE.buildProcurementIndex === 'function')
      ? CORE.buildProcurementIndex((ds.of && ds.of.items) || [], (ds.ofa && ds.ofa.items) || [], fidx)
      : { items: [] });
    var allProc = Array.isArray(procIdx.items) ? procIdx.items : [];

    if (flow === 'municipio') {
      target = target || 'Salta';
      objeto = target;
      var qf = foldTxt(target);
      var munis = (fidx.municipios_salta || []).filter(function (m) {
        return foldTxt(m.nombre).indexOf(qf) >= 0 || foldTxt(m.departamento).indexOf(qf) >= 0;
      });
      var m0 = munis[0] || null;
      var deptoName = (m0 && m0.departamento) || target;
      var deptoFold = foldTxt(deptoName);

      var deptCenso = ((ds.cen && ds.cen.departamentos) || []).find(function (d) {
        return foldTxt(d.nombre || d.departamento || '') === deptoFold || foldTxt(d.nombre || '').indexOf(qf) >= 0;
      }) || null;

      var geoM = ((ds.geoSal && ds.geoSal.municipios) || []).filter(function (g) {
        return foldTxt(g.nombre || '').indexOf(qf) >= 0 || foldTxt((g.departamento && g.departamento.nombre) || '').indexOf(deptoFold) >= 0;
      });

      var muniObras = allObras.filter(function (o) {
        return _matchText({ d: o.departamento, m: o.municipio, l: o.localidad, t: o.titulo || o.nombre }, qf) ||
               (deptoFold && foldTxt(o.departamento || '') === deptoFold);
      });
      var muniProc = allProc.filter(function (p) { return _matchText(p, qf); });
      var muniOf = allOf.filter(function (p) { return _matchText({ t: p.titulo, o: p.organismo, r: p.resumen }, qf); });
      var muniDocs = allDocs.filter(function (d) { return _matchText({ t: d.titulo, o: d.organismo, txt: d.resumen }, qf); });

      var rad = (CORE && typeof CORE.buildChangeRadar === 'function') ? CORE.buildChangeRadar(ds) : { eventos: [] };
      cambios = (rad.eventos || []).filter(function (e) { return _matchText(e, qf); }).slice(0, 12);

      if (atlasBundle && atlasBundle.actorsAtlas && Array.isArray(atlasBundle.actorsAtlas.items)) {
        actoresRel = atlasBundle.actorsAtlas.items.filter(function (a) {
          return _matchText({ t: a.territorio, n: a.nombre, s: a.sector }, qf);
        }).slice(0, 15);
      }

      if (statIdx && Array.isArray(statIdx.indicadores)) {
        indicadores = statIdx.indicadores.filter(function (i) {
          return _matchText({ n: i.nombre, c: i.cobertura_geografica }, qf) || /salta/i.test(i.cobertura_geografica || '');
        }).slice(0, 10);
      }

      titulo = 'Investigación Municipal / Territorial: ' + (m0 ? m0.nombre + ' (' + deptoName + ')' : target);
      if (m0) addFuente(m0.fuente_id || 'SAL-MUN', m0.nombre_oficial || ('Portal municipal ' + m0.nombre), m0.url_canonica || m0.url_oficial);
      if (deptCenso) addFuente('CENSO-2022', 'INDEC Censo 2022 — Departamento ' + (deptCenso.nombre || deptoName), 'https://www.indec.gob.ar/');
      if (geoM.length) addFuente('NAC-GEO-GEOREF', 'Georef AR (Municipios Salta)', 'https://apis.datos.gob.ar/georef/');
      if (muniObras.length) addFuente('SAL-OBRAS', 'Obras Públicas Provincia de Salta', '');

      secciones = [
        { titulo: '1. Autoridades e institucionalidad municipal', items: munis.slice(0, 8).map(function (m) { return (m.nombre || m.nombre_oficial) + ' — Depto. ' + (m.departamento || 'N/D') + ' · Sitio oficial: ' + (m.estado_sitio || m.disponibilidad || 'catalogado') + (m.url_oficial ? ' (' + m.url_oficial + ')' : ''); }) },
        { titulo: '2. Población y referencia censal / Georef', items: [deptCenso ? ('Departamento ' + (deptCenso.nombre || deptoName) + ': ' + (deptCenso.poblacion || deptCenso.pob_2022 || 's/d') + ' hab. (Censo 2022)') : 'Sin desglose censal municipal exacto para el término; se toma provincia/departamento.', 'Registros Georef coincidentes: ' + geoM.length] },
        { titulo: '3. Obras y contrataciones vinculadas (' + (muniObras.length + muniProc.length) + ')', items: muniObras.slice(0, 8).map(function (o) { return '[Obra] ' + (o.nombre || o.titulo || o.obra || 'Obra s/t') + ' (' + (o.estado || 'estado s/d') + ')'; }).concat(muniProc.slice(0, 8).map(function (p) { return '[Contratación] ' + p.titulo + ' — ' + (p.organismo || 'N/D'); })) },
        { titulo: '4. Publicaciones oficiales y documentos (' + (muniOf.length + muniDocs.length) + ')', items: muniDocs.slice(0, 8).map(function (d) { return (d.fecha || 's/f') + ' · ' + d.titulo + ' (' + (d.organismo || 'NEWAR') + ')'; }) },
        { titulo: '5. Actores y organizaciones locales (' + actoresRel.length + ')', items: actoresRel.slice(0, 8).map(function (a) { return a.nombre + ' [' + (a.categoria || a.tipo) + ' · ' + (a.territorio || 'Salta') + ']'; }) }
      ];
      contrataciones = muniProc.slice(0, 12);
      documentos = muniDocs.slice(0, 12);

      if (!munis.length || munis.every(function (m) { return m.estado_sitio && m.estado_sitio !== 'ok'; })) {
        brechas.push('El portal web municipal propio presenta disponibilidad parcial o ausencia de boletín digital estructurado; NEWAR integra lo publicado en fuentes provinciales y nacionales.');
      }
      brechas.push('Ejecución presupuestaria municipal detallada por partida no siempre está publicada en JSON/CSV abierto por cada municipio.');

      resumen = 'Relevamiento territorial de ' + target + ': ' + munis.length + ' registro(s) municipal(es), ' + muniObras.length + ' obra(s), ' + muniProc.length + ' contratación(es), ' + muniDocs.length + ' documento(s) y ' + actoresRel.length + ' actor(es) OSINT coincidentes.';
      informeSugeridoHref = '#/informes/estadistico_aj:I';
      dossierSeed = {
        titulo: titulo,
        tipo_investigacion: 'electoral',
        alcance: 'Municipio / Departamento ' + deptoName,
        pregunta_central: '¿Cuál es la situación institucional, de obras, normativa e indicadores de ' + target + ' según fuentes públicas verificables?',
        objetivo: resumen,
        entidades_documentadas: munis.slice(0, 4).map(function (m) { return { id: m.fuente_id || m.nombre, tipo: 'municipio', label: m.nombre, href: '#/mapa', nota: 'Depto. ' + (m.departamento || deptoName) }; }),
        documentos_vinculados: documentos.slice(0, 6).map(function (d) { return { doc_id: d.id, titulo: d.titulo, fecha: d.fecha || '', url: d.url || '', href: d.href || '#/documento' }; }),
        hechos_comprobados: secciones.slice(0, 3).reduce(function (acc, s) {
          (s.items || []).slice(0, 2).forEach(function (it) { acc.push({ texto: it, fuente: 'NEWAR Municipal/Territorial' }); });
          return acc;
        }, []),
        pendientes: brechas.slice()
      };
    } else if (flow === 'institucion') {
      var instIntel = (CORE && typeof CORE.buildInstitutionalIntelligence === 'function')
        ? CORE.buildInstitutionalIntelligence(ds, tr)
        : { organismos: [] };
      var orgs = instIntel.organismos || [];
      target = target || (orgs[0] ? orgs[0].nombre : 'Gobierno de la Provincia de Salta');
      var instQ = foldTxt(target);
      var matchOrg = orgs.find(function (o) { return foldTxt(o.nombre) === instQ; }) ||
                     orgs.find(function (o) { return foldTxt(o.nombre).indexOf(instQ) >= 0; }) ||
                     orgs[0] || { nombre: target, ambito: 'Provincial', personas: [], contrataciones: [], documentos: [], fuentes: [] };

      var instDet = (CORE && typeof CORE.getInstitutionDetail === 'function' && matchOrg.fuente_id)
        ? CORE.getInstitutionDetail(matchOrg.fuente_id, fidx, tr)
        : null;
      var grfInst = (CORE && typeof CORE.buildEntityGraph === 'function')
        ? CORE.buildEntityGraph('organismo', matchOrg.nombre, ds, tr)
        : { nodes: [], edges: [] };

      var instProc = allProc.filter(function (p) { return _matchText({ o: p.organismo, t: p.titulo }, foldTxt(matchOrg.nombre)); });
      var instDocs = allDocs.filter(function (d) { return _matchText({ o: d.organismo, t: d.titulo }, foldTxt(matchOrg.nombre)); });
      var radInst = (CORE && typeof CORE.buildChangeRadar === 'function') ? CORE.buildChangeRadar(ds) : { eventos: [] };
      cambios = (radInst.eventos || []).filter(function (e) { return _matchText(e, foldTxt(matchOrg.nombre)); }).slice(0, 10);

      titulo = 'Investigación Institucional: ' + matchOrg.nombre;
      addFuente(matchOrg.fuente_id || 'NAC-INST', matchOrg.nombre, (instDet && instDet.fuente && instDet.fuente.url_canonica) || '');
      if (instProc.length) addFuente('SAL-BO-CKAN', 'Boletín Oficial y Compras CKAN Salta', '');

      actoresRel = (grfInst.nodes || []).filter(function (n) { return !n.center; }).slice(0, 16).map(function (n) {
        return { nombre: n.label, categoria: n.tipo, territorio: matchOrg.ambito || 'Salta', href: n.href || '#/grafo' };
      });
      documentos = instDocs.slice(0, 15);
      contrataciones = instProc.slice(0, 15);

      secciones = [
        { titulo: '1. Alcance, ámbito y funciones registradas', items: ['Ámbito: ' + (matchOrg.ambito || 'Provincial'), 'Personas / autoridades vinculadas en nómina: ' + ((matchOrg.personas || []).length), 'Recursos en catálogo oficial: ' + (instDet && instDet.recursos ? instDet.recursos.length : 0)] },
        { titulo: '2. Autoridades y referentes vinculados', items: (matchOrg.personas || []).slice(0, 10).map(function (p) { return (p.nombre || p) + (p.cargo ? ' — ' + p.cargo : ''); }) },
        { titulo: '3. Contrataciones y resoluciones (' + instProc.length + ')', items: instProc.slice(0, 10).map(function (p) { return (p.fecha || 's/f') + ' · ' + p.titulo; }) },
        { titulo: '4. Documentos y antecedentes (' + instDocs.length + ')', items: instDocs.slice(0, 10).map(function (d) { return (d.fecha || 's/f') + ' · ' + d.titulo; }) }
      ];
      brechas.push('Las estructuras orgánicas internas inferiores a secretaría/dirección pueden no estar publicadas en formatos abiertos estructurados.');
      resumen = matchOrg.nombre + ': ' + ((matchOrg.personas || []).length) + ' autoridad(es), ' + instProc.length + ' procedimiento(s), ' + instDocs.length + ' documento(s) y ' + actoresRel.length + ' nodo(s) relacionados en grafo.';
      informeSugeridoHref = '#/informes/institucional:' + encodeURIComponent(matchOrg.nombre);
      dossierSeed = {
        titulo: titulo,
        tipo_investigacion: 'institucional',
        alcance: matchOrg.ambito || 'Salta',
        pregunta_central: '¿Cuáles son las autoridades, contrataciones, documentos y cambios recientes verificados de ' + matchOrg.nombre + '?',
        objetivo: resumen,
        entidades_documentadas: [{ id: matchOrg.fuente_id || matchOrg.nombre, tipo: 'organismo', label: matchOrg.nombre, href: '#/instituciones', nota: matchOrg.ambito || '' }],
        documentos_vinculados: documentos.slice(0, 8).map(function (d) { return { doc_id: d.id, titulo: d.titulo, fecha: d.fecha || '', url: d.url || '', href: d.href || '#/documento' }; }),
        contrataciones_vinculadas: contrataciones.slice(0, 8).map(function (c) { return { id: c.id, titulo: c.titulo, organismo: c.organismo || matchOrg.nombre, fecha: c.fecha || '', href: '#/licitaciones' }; }),
        pendientes: brechas.slice()
      };
    } else if (flow === 'persona') {
      var personas = Array.isArray(ds.personas) ? ds.personas : [];
      var pq = foldTxt(target);
      var pMatch = personas.find(function (p) { return p.id === target; }) ||
                   personas.find(function (p) { return pq && foldTxt(p.nombre) === pq; }) ||
                   personas.find(function (p) { return pq && foldTxt(p.nombre).indexOf(pq) >= 0; }) ||
                   personas[0] || null;
      if (!pMatch) {
        brechas.push('No hay registros de personas cargados en este snapshot.');
        brechas.push('Rigor y neutralidad: NEWAR no infiere intenciones, conductas privadas ni culpabilidad judicial.');
        secciones = [
          { titulo: '1. Identidad pública y desambiguación estricta', items: ['Sin registros cargados o coincidentes en este corte para «' + target + '».'] }
        ];
        titulo = 'Investigación de Persona Pública: sin registro disponible';
        resumen = 'No se encontró la persona solicitada en la base actual.';
      } else {
        target = pMatch.id;
        objeto = pMatch.nombre;
        var homonimos = personas.filter(function (x) {
          return x.id !== pMatch.id && (foldTxt(x.nombre) === foldTxt(pMatch.nombre) || foldTxt(x.nombre).split(' ')[0] === foldTxt(pMatch.nombre).split(' ')[0] && foldTxt(x.nombre).split(' ').slice(-1)[0] === foldTxt(pMatch.nombre).split(' ').slice(-1)[0]);
        });
        var tlObj = (CORE && typeof CORE.buildPersonTimeline === 'function') ? CORE.buildPersonTimeline(pMatch, ds, tr) : { eventos: [], sinFecha: [] };
        var tl = Array.isArray(tlObj) ? tlObj : [].concat((tlObj && tlObj.eventos) || [], (tlObj && tlObj.sinFecha) || []);
        var stmts = (CORE && typeof CORE.buildPersonStatementsTimeline === 'function') ? CORE.buildPersonStatementsTimeline(pMatch, ds, tr) : { items: [] };
        var grfP = (CORE && typeof CORE.buildEntityGraph === 'function') ? CORE.buildEntityGraph('persona', pMatch.id, ds, tr) : { nodes: [], edges: [] };
        var pDocs = allDocs.filter(function (d) { return _matchText({ t: d.titulo, r: d.resumen }, foldTxt(pMatch.nombre)); });

        titulo = 'Investigación de Persona Pública: ' + pMatch.nombre;
        addFuente('SAL-POL-NOMINA', 'Nómina y trayectorias verificadas NEWAR', '#/persona/' + pMatch.id);
        if ((stmts.items || []).length) addFuente('SAL-PRENSA-DECL', 'Registro de declaraciones atribuidas en prensa', '');

        actoresRel = (grfP.nodes || []).filter(function (n) { return !n.center; }).slice(0, 14).map(function (n) {
          return { nombre: n.label, categoria: n.tipo, territorio: 'Salta', href: n.href || '#/persona/' + pMatch.id };
        });
        documentos = pDocs.slice(0, 12);
        secciones = [
          { titulo: '1. Identidad pública y desambiguación estricta', items: ['Nombre: ' + pMatch.nombre + ' (ID: ' + pMatch.id + ')', 'Cargo / bloque actual registrado: ' + (pMatch.cargo || 's/d') + (pMatch.bloque ? ' · ' + pMatch.bloque : ''), 'Posibles homónimos o apellidos coincidentes detectados: ' + homonimos.length + (homonimos.length ? ' (requieren validación por cargo/distrito antes de cruzar)' : ' (sin conflicto directo en nómina)')] },
          { titulo: '2. Trayectoria y cronología verificable (' + tl.length + ' hitos)', items: tl.slice(0, 12).map(function (h) { return '[' + (h.fecha_label || h.fecha_iso || h.fecha || 's/f') + '] ' + (h.titulo || h.evento || h.detalle) + ' (' + (h.fuente || 'NEWAR') + ')'; }) },
          { titulo: '3. Declaraciones públicas atribuidas (' + (stmts.items || []).length + ')', items: (stmts.items || []).slice(0, 8).map(function (s) { return '[' + (s.fecha_label || s.fecha_iso || s.fecha || 's/f') + '] (' + (s.literal ? 'Cita literal' : 'Atribución a verificar') + ') ' + (s.cita || s.texto || s.frase) + ' — ' + (s.medio || 'Medio'); }) },
          { titulo: '4. Documentos e instituciones asociadas (' + pDocs.length + ')', items: pDocs.slice(0, 8).map(function (d) { return (d.fecha || 's/f') + ' · ' + d.titulo; }) }
        ];
        brechas.push('Rigor y neutralidad: NEWAR no infiere intenciones, conductas privadas ni culpabilidad judicial; las notas de prensa son atribuciones que no reemplazan documentación primaria.');
        resumen = pMatch.nombre + ' (' + (pMatch.cargo || 'cargo s/d') + '): ' + tl.length + ' hito(s) cronológico(s), ' + ((stmts.items || []).length) + ' declaración(es) atribuida(s), ' + actoresRel.length + ' relación(es) verificada(s) y ' + homonimos.length + ' alerta(s) de desambiguación.';
        informeSugeridoHref = '#/informes/persona:' + encodeURIComponent(pMatch.id);
        dossierSeed = {
          titulo: titulo,
          tipo_investigacion: 'persona',
          alcance: 'Trayectoria pública verificable',
          pregunta_central: '¿Qué cargos, hitos documentados, instituciones y declaraciones atribuibles corresponden a ' + pMatch.nombre + '?',
          objetivo: resumen,
          entidades_documentadas: [{ id: pMatch.id, tipo: 'persona', label: pMatch.nombre, href: '#/persona/' + pMatch.id, nota: pMatch.cargo || '' }],
          declaraciones_atribuidas: (stmts.items || []).slice(0, 5).map(function (s) { return { persona: pMatch.nombre, cita_exacta: s.cita || s.texto || '', medio: s.medio || '', literal: !!s.literal }; }),
          pendientes: brechas.slice()
        };
      }
    } else if (flow === 'sector') {
      target = target || 'Industria';
      objeto = target;
      var sf = foldTxt(target);
      var statRes = (ESTAT && statIdx && typeof ESTAT.queryStatisticsNL === 'function')
        ? ESTAT.queryStatisticsNL(target, statIdx, { limit: 12 })
        : { resultados: [], brechaDetectada: '' };
      indicadores = statRes.resultados || [];
      if (statRes.brechaDetectada) brechas.push(statRes.brechaDetectada);

      var secActors = (atlasBundle && atlasBundle.actorsAtlas && Array.isArray(atlasBundle.actorsAtlas.items))
        ? atlasBundle.actorsAtlas.items.filter(function (a) { return _matchText({ s: a.sector, c: a.categoria, a: a.actividad, n: a.nombre }, sf); })
        : [];
      var secFin = (atlasBundle && atlasBundle.financingAtlas && Array.isArray(atlasBundle.financingAtlas.items))
        ? atlasBundle.financingAtlas.items.filter(function (f) { return _matchText(f, sf) || _matchText(f, 'pyme') || _matchText(f, 'productiv'); })
        : [];
      var secOpp = (atlasBundle && atlasBundle.oppRadar && Array.isArray(atlasBundle.oppRadar.items))
        ? atlasBundle.oppRadar.items.filter(function (o) { return _matchText(o, sf) || o.estado === 'abierta'; })
        : [];
      var secProc = allProc.filter(function (p) { return _matchText(p, sf); });

      actoresRel = secActors.slice(0, 16);
      contrataciones = secProc.slice(0, 12);
      titulo = 'Investigación Económica y Sectorial: ' + target;
      addFuente('SAL-EST-INT', 'Motor Estadístico NEWAR (8 Dimensiones A–H)', '#/estadisticas');
      if (atlasBundle) addFuente('ATLAS-OSINT', 'Atlas Global OSINT (Actores, Financiamiento y Convocatorias)', '#/atlas');

      if (/industr/i.test(target) && statIdx && statIdx.byId && statIdx.byId['gap:salta-establecimientos-totales']) {
        var gapInd = statIdx.byId['gap:salta-establecimientos-totales'];
        if (!indicadores.some(function (x) { return x.id === gapInd.id; })) indicadores.push(gapInd);
        brechas.push(gapInd.advertencias_y_limitaciones || 'No existe censo industrial completo de establecimientos fuera de parques industriales.');
      }
      if (!brechas.length) {
        brechas.push('La cobertura sectorial combina series oficiales disponibles (INDEC/DGE/BCRA/Minería) y actores públicos OSINT; no incluye balances privados ni facturación no publicada.');
      }

      secciones = [
        { titulo: '1. Indicadores estadísticos del sector (' + indicadores.length + ')', items: indicadores.slice(0, 8).map(function (i) { return i.nombre + ': ' + (i.ultimo_valor != null ? i.ultimo_valor : 'N/D') + ' ' + i.unidad + ' (' + (i.ultimo_periodo || 's/f') + ') · ' + i.naturaleza_valor + ' · ' + i.fuente_oficial; }) },
        { titulo: '2. Empresas, cámaras e instituciones sectoriales (' + secActors.length + ')', items: secActors.slice(0, 10).map(function (a) { return a.nombre + ' [' + (a.categoria || a.tipo) + ' · ' + (a.territorio || 'Salta') + ']'; }) },
        { titulo: '3. Financiamiento y convocatorias detectadas (' + (secFin.length + secOpp.length) + ')', items: secFin.slice(0, 6).map(function (f) { return '[Financiamiento] ' + (f.nombre || f.titulo || f.instrumento) + ' (' + (f.moneda || 's/m') + ')'; }).concat(secOpp.slice(0, 6).map(function (o) { return '[Convocatoria] ' + o.titulo + ' (' + (o.estado || 's/d') + ')'; })) },
        { titulo: '4. Compras públicas vinculadas (' + secProc.length + ')', items: secProc.slice(0, 8).map(function (p) { return (p.fecha || 's/f') + ' · ' + p.titulo + ' (' + (p.organismo || 'N/D') + ')'; }) }
      ];
      resumen = 'Sector ' + target + ': ' + indicadores.length + ' serie(s) estadística(s), ' + secActors.length + ' actor(es) OSINT, ' + secFin.length + ' instrumento(s) de financiamiento, ' + secOpp.length + ' convocatoria(s) y ' + secProc.length + ' contratación(es).';
      informeSugeridoHref = '#/informes/estadistico_aj:C';
      dossierSeed = {
        titulo: titulo,
        tipo_investigacion: 'economico',
        alcance: 'Sector ' + target + ' — Salta y contexto nacional',
        pregunta_central: '¿Cuál es el estado productivo, laboral, empresarial, financiero e institucional del sector ' + target + '?',
        objetivo: resumen,
        hechos_comprobados: indicadores.slice(0, 5).map(function (i) { return { texto: i.nombre + ': ' + (i.ultimo_valor != null ? i.ultimo_valor : 'N/D') + ' ' + i.unidad + ' (' + (i.ultimo_periodo || 's/f') + ')', fuente: i.fuente_oficial }; }),
        pendientes: brechas.slice()
      };
    } else if (flow === 'legislativo') {
      target = target || '';
      objeto = target || 'Todas las cámaras';
      var legIntel = (CORE && typeof CORE.buildLegislativeIntelligence === 'function')
        ? CORE.buildLegislativeIntelligence(ds, tr, { q: target })
        : { items: [], materias: [] };
      var lItems = Array.isArray(legIntel.items) ? legIntel.items : [];
      var oddDocs = allDocs.filter(function (d) { return /orden|sesion|camara|senado|diputado|concejo/i.test(d.tipo + ' ' + d.organismo + ' ' + d.titulo) && (!target || _matchText(d, foldTxt(target))); });

      titulo = 'Investigación Legislativa' + (target ? ': ' + target : ' General (Salta)');
      addFuente('SAL-LEG-ODD', 'Órdenes del Día y Actas Legislativas de Salta', '#/sesiones');
      if (legIntel.autores && legIntel.autores.length) addFuente('SAL-POL-LEGIS', 'Nómina de Senadores, Diputados y Concejales', '#/legislativo');

      documentos = oddDocs.slice(0, 15);
      actoresRel = (legIntel.autores || []).slice(0, 12).map(function (a) { return { nombre: a.nombre || a, categoria: 'legislador', territorio: 'Salta', href: '#/legislativo' }; });
      secciones = [
        { titulo: '1. Proyectos y asuntos de orden del día (' + lItems.length + ')', items: lItems.slice(0, 14).map(function (x) { return '[' + (x.camara || 'Cámara') + ' · ' + (x.fecha || 's/f') + '] ' + (x.titulo || x.tema || x.extracto) + (x.expediente ? ' (Exp. ' + x.expediente + ')' : ''); }) },
        { titulo: '2. Materias dominantes en agenda', items: (legIntel.materias || []).slice(0, 8).map(function (m) { return (m.materia || m.nombre || m) + (m.total ? ': ' + m.total + ' registro(s)' : ''); }) },
        { titulo: '3. Actas y documentos parlamentarios (' + oddDocs.length + ')', items: oddDocs.slice(0, 8).map(function (d) { return (d.fecha || 's/f') + ' · ' + d.titulo; }) }
      ];
      brechas.push('Las votaciones nominales detalladas por banca dependen de la publicación de actas taquigráficas/boletines por cada cámara.');
      resumen = 'Agenda legislativa' + (target ? ' filtrada por «' + target + '»' : '') + ': ' + lItems.length + ' registro(s) parlamentario(s) y ' + oddDocs.length + ' documento(s) de respaldo.';
      informeSugeridoHref = '#/informes/legislativo:' + encodeURIComponent(target);
      dossierSeed = {
        titulo: titulo,
        tipo_investigacion: 'legislativo',
        alcance: objeto,
        pregunta_central: '¿Qué proyectos, expedientes, comisiones y modificaciones recientes existen sobre ' + objeto + '?',
        objetivo: resumen,
        documentos_vinculados: oddDocs.slice(0, 6).map(function (d) { return { doc_id: d.id, titulo: d.titulo, fecha: d.fecha || '', url: d.url || '', href: d.href || '#/documento' }; }),
        pendientes: brechas.slice()
      };
    } else {
      /* Flow 6: Briefing profesional */
      target = target || 'general';
      objeto = target;
      var qbf = target === 'general' ? '' : foldTxt(target);
      var briefObj = (CORE && typeof CORE.generateStrategicBriefing === 'function')
        ? CORE.generateStrategicBriefing({}, follows, dossiers, ds, tr)
        : { novedades_detectadas: [], cambios_institucionales: [], documentos_nuevos: [], fuentes_consultadas: [], informacion_pendiente: [] };

      var filtNov = (briefObj.novedades_detectadas || []).filter(function (n) { return !qbf || _matchText(n, qbf); });
      var filtDocs = allDocs.filter(function (d) { return !qbf || _matchText(d, qbf); });
      var radB = (CORE && typeof CORE.buildChangeRadar === 'function') ? CORE.buildChangeRadar(ds) : { eventos: [] };
      cambios = (radB.eventos || []).filter(function (e) { return !qbf || _matchText(e, qbf); }).slice(0, 12);

      if (statIdx && Array.isArray(statIdx.indicadores)) {
        indicadores = statIdx.indicadores.filter(function (i) { return !qbf || _matchText(i, qbf); }).slice(0, 8);
      }
      documentos = filtDocs.slice(0, 10);
      (briefObj.fuentes_consultadas || []).slice(0, 10).forEach(function (f) { addFuente(f.id, f.titulo || f.fuente, f.url); });
      addFuente('NEWAR-BRIEF', 'Motor de Briefing Estratégico NEWAR', '#/informes/briefing:general');

      titulo = 'Briefing Profesional de Preparación' + (qbf ? ': ' + target : ' General');
      brechas = (briefObj.informacion_pendiente || []).slice(0, 4);
      if (!brechas.length) brechas.push('Las actualizaciones responden a la última corrida de los recolectores gratuitos (no monitoreo continuo 24/7).');

      secciones = [
        { titulo: '1. Situación actual y novedades operativas (' + filtNov.length + ')', items: filtNov.slice(0, 8).map(function (n) { return '[' + (n.relevancia_operativa || 'normal') + '] ' + n.elemento_afectado + ' — ' + n.estado_nuevo; }) },
        { titulo: '2. Últimos cambios detectados (' + cambios.length + ')', items: cambios.slice(0, 8).map(function (c) { return (c.fecha || 's/f') + ' · [' + (c.categoria || 'cambio') + '] ' + c.titulo; }) },
        { titulo: '3. Indicadores de contexto (' + indicadores.length + ')', items: indicadores.slice(0, 6).map(function (i) { return i.nombre + ': ' + (i.ultimo_valor != null ? i.ultimo_valor : 'N/D') + ' ' + i.unidad + ' (' + (i.ultimo_periodo || 's/f') + ')'; }) },
        { titulo: '4. Documentación primaria y cuestiones pendientes (' + documentos.length + ')', items: documentos.slice(0, 6).map(function (d) { return (d.fecha || 's/f') + ' · ' + d.titulo; }) }
      ];
      resumen = 'Briefing ejecutivo para reunión sobre ' + objeto + ': ' + filtNov.length + ' novedad(es), ' + cambios.length + ' cambio(s) de radar, ' + indicadores.length + ' indicador(es) y ' + documentos.length + ' documento(s).';
      informeSugeridoHref = '#/informes/briefing:general';
      dossierSeed = {
        titulo: titulo,
        tipo_investigacion: 'transversal',
        alcance: objeto,
        pregunta_central: '¿Qué elementos esenciales deben revisarse antes de una reunión o decisión sobre ' + objeto + '?',
        objetivo: resumen,
        documentos_vinculados: documentos.slice(0, 5).map(function (d) { return { doc_id: d.id, titulo: d.titulo, fecha: d.fecha || '', url: d.url || '', href: d.href || '#/documento' }; }),
        pendientes: brechas.slice()
      };
    }

    fuentesUsadas = uniqueBy(fuentesUsadas, function (f) { return f.fuente_id + '|' + f.nombre; });
    var elapsed = Math.round((nowMs() - t0) * 100) / 100;

    return {
      flow_id: flow,
      target: target,
      objeto: objeto,
      titulo: titulo,
      resumen: resumen,
      tiempo_ms: elapsed,
      secciones: secciones,
      indicadores: indicadores,
      actores_relacionados: actoresRel,
      contrataciones: contrataciones,
      documentos: documentos,
      cambios: cambios,
      fuentes: fuentesUsadas,
      brechas_y_limitaciones: brechas,
      informe_href: informeSugeridoHref,
      dossier_seed: dossierSeed
    };
  }

  /* ---------- §17. Métricas reales locales del Workspace (cero cifras inventadas) ---------- */
  function computeWorkspaceValueMetrics(state) {
    state = state || {};
    var dossiers = Array.isArray(state.dossiers) ? state.dossiers : [];
    var follows = Array.isArray(state.follows) ? state.follows : [];
    var opsLog = Array.isArray(state.opsLog) ? state.opsLog : [];
    var backupMeta = state.backupMeta || {};

    var totalAfirmaciones = 0;
    var respaldadas = 0;
    var reused = 0;
    var fuentesSet = Object.create(null);

    dossiers.forEach(function (d) {
      if (!d) return;
      var hec = Array.isArray(d.hechos_comprobados) ? d.hechos_comprobados : [];
      var con = Array.isArray(d.conclusiones_respaldadas) ? d.conclusiones_respaldadas : [];
      var dec = Array.isArray(d.declaraciones_atribuidas) ? d.declaraciones_atribuidas : [];
      var docs = Array.isArray(d.documentos_vinculados) ? d.documentos_vinculados : [];
      var rev = Array.isArray(d.historial_modificaciones) ? d.historial_modificaciones : [];
      if (rev.length > 1) reused++;
      totalAfirmaciones += hec.length + con.length + dec.length;
      hec.forEach(function (h) {
        if (h && h.fuente && !/por completar|sin especificar/i.test(h.fuente)) {
          respaldadas++;
          fuentesSet[foldTxt(h.fuente)] = true;
        }
      });
      con.forEach(function (c) {
        if (c && c.citas && !/completar|sin cita/i.test(c.citas)) {
          respaldadas++;
          fuentesSet[foldTxt(c.citas)] = true;
        }
      });
      dec.forEach(function (dl) {
        if (dl && dl.medio && !/sin medio/i.test(dl.medio)) {
          respaldadas++;
          fuentesSet[foldTxt(dl.medio)] = true;
        }
      });
      docs.forEach(function (doc) {
        if (doc && (doc.titulo || doc.doc_id)) fuentesSet[foldTxt(doc.titulo || doc.doc_id)] = true;
      });
    });

    var pctRespaldadas = totalAfirmaciones > 0 ? Math.round((respaldadas / totalAfirmaciones) * 100) : null;
    return {
      dossiers_total: dossiers.length,
      dossiers_activos: dossiers.filter(function (d) { return d && d.estado !== 'archivado'; }).length,
      seguimientos_activos: follows.filter(function (f) { return f && f.estado === 'activo'; }).length,
      investigaciones_reutilizadas: reused,
      fuentes_citadas_unicas: Object.keys(fuentesSet).length,
      afirmaciones_registradas: totalAfirmaciones,
      porcentaje_afirmaciones_respaldadas: pctRespaldadas,
      eventos_bitacora_analista: opsLog.length,
      ultimo_respaldo_exportado: backupMeta.last_exported_at || null,
      disposicion_a_pagar: 'A validar con entrevistas a clientes reales (no se inventan métricas comerciales ni precios)'
    };
  }

  /* ---------- §3. Resumen del Espacio de Trabajo Profesional ---------- */
  function buildWorkspaceOverview(params) {
    params = params || {};
    var roleId = params.roleId || 'consultora';
    var role = PROFESSIONAL_ROLES.find(function (r) { return r.id === roleId; }) || PROFESSIONAL_ROLES[2];
    var dossiers = Array.isArray(params.dossiers) ? params.dossiers : [];
    var follows = Array.isArray(params.follows) ? params.follows : [];
    var ds = params.ds || {};
    var tr = params.tr || {};
    var statIdx = params.statIdx || null;
    var CORE = params.CORE || null;

    var abiertos = dossiers.filter(function (d) { return d && d.estado !== 'archivado'; });
    var pendientes = [];
    abiertos.forEach(function (d) {
      (Array.isArray(d.pendientes) ? d.pendientes : []).forEach(function (p) {
        pendientes.push({ dossier: d.titulo, texto: typeof p === 'string' ? p : (p.texto || ''), href: '#/casos' });
      });
    });

    var rad = (CORE && typeof CORE.buildChangeRadar === 'function') ? CORE.buildChangeRadar(ds) : { eventos: [] };
    var alerts = (CORE && typeof CORE.buildTrackedAlerts === 'function') ? CORE.buildTrackedAlerts(follows, ds) : { alerts: [] };
    var docs = (CORE && typeof CORE.buildDocumentCatalog === 'function')
      ? CORE.buildDocumentCatalog({
        fuentesIndex: ds.fidx || { fuentes: {}, recursos: {}, municipios_salta: [] },
        trazabilidad: ds.tdoc || { documentos: {} },
        oficiales: (ds.of && ds.of.items) || ds.oficiales || [],
        oficialesArchivo: (ds.ofa && ds.ofa.items) || ds.oficialesArchivo || [],
        sesiones: (ds.odd && ds.odd.items) || ds.sesiones || []
      }, tr)
      : { items: [] };

    var statUpdates = (statIdx && Array.isArray(statIdx.alertas_actualizacion))
      ? statIdx.alertas_actualizacion.slice(0, 6)
      : ((statIdx && Array.isArray(statIdx.indicadores))
        ? statIdx.indicadores.filter(function (i) { return i.ultimo_valor != null; }).slice(0, 6)
        : []);

    return {
      role: role,
      investigaciones_recientes: dossiers.slice(0, 6),
      casos_abiertos: abiertos.slice(0, 6),
      informes_disponibles: TEN_PRODUCT_REPORTS,
      alertas_relevantes: (alerts.alerts || []).slice(0, 8),
      cambios_institucionales: (rad.eventos || []).slice(0, 8),
      actualizaciones_estadisticas: statUpdates,
      actores_y_organizaciones_seguidos: follows.filter(function (f) { return f && f.estado !== 'archivado'; }).slice(0, 8),
      documentos_recientes: (docs.items || []).slice(0, 8),
      actividades_pendientes: pendientes.slice(0, 10),
      metricas_locales: computeWorkspaceValueMetrics({
        dossiers: dossiers,
        follows: follows,
        opsLog: params.opsLog,
        backupMeta: params.backupMeta
      })
    };
  }

  /* ---------- §16. Los 8 Casos de Uso Reales de Nexus ---------- */
  var NEXUS_EIGHT_USE_CASES_SPEC = [
    {
      id: 'nx09-muni-salta',
      numero: 1,
      titulo: 'Diagnóstico institucional de un municipio salteño',
      pregunta_inicial: '¿Cuál es el estado institucional, de obras, documentos e indicadores del Municipio de Salta?',
      flow_id: 'municipio',
      target: 'Salta',
      utilidad_profesional: 'Permite a equipos municipales, legisladores y consultoras relevar un municipio en segundos en lugar de revisar múltiples portales.',
      servicio_nexus: 'Diagnóstico Territorial Municipal (entregable PDF/Markdown para intendencias y concejos).'
    },
    {
      id: 'nx09-inst-prov',
      numero: 2,
      titulo: 'Investigación de una institución provincial',
      pregunta_inicial: '¿Qué autoridades, resoluciones, contrataciones y documentos respaldan la gestión del Ministerio de Salud Pública?',
      flow_id: 'institucion',
      target: 'Ministerio de Salud Pública',
      utilidad_profesional: 'Ahorra horas de cruce manual entre nóminas, Boletín Oficial y compras CKAN.',
      servicio_nexus: 'Auditoría Institucional y Mapa de Contrataciones por Cartera.'
    },
    {
      id: 'nx09-eco-salta',
      numero: 3,
      titulo: 'Informe económico y productivo de Salta',
      pregunta_inicial: '¿Qué muestran los indicadores económicos oficiales de Salta y qué brechas estadísticas persisten (ej. PBG)?',
      flow_id: 'sector',
      target: 'Economía Salta',
      utilidad_profesional: 'Provee tablero económico trazable sin maquillar vacíos estadísticos oficiales.',
      servicio_nexus: 'Monitor Macro-Económico Provincial Trimestral de Nexus.'
    },
    {
      id: 'nx09-sector-industrial',
      numero: 4,
      titulo: 'Investigación de un sector industrial',
      pregunta_inicial: '¿Cómo está el sector industrial de Salta (indicadores, parques industriales, empleo, empresas y brechas)?',
      flow_id: 'sector',
      target: 'Industria',
      utilidad_profesional: 'Cruza datos productivos con parques industriales, actores OSINT y declara explícitamente la ausencia de censo completo extra-parques.',
      servicio_nexus: 'Inteligencia Sectorial Industrial y de Parques Productivos.'
    },
    {
      id: 'nx09-seg-legislativo',
      numero: 5,
      titulo: 'Seguimiento legislativo de un tema',
      pregunta_inicial: '¿Qué expedientes y órdenes del día parlamentarios existen vinculados a Presupuesto o agenda legislativa de Salta?',
      flow_id: 'legislativo',
      target: 'Presupuesto',
      utilidad_profesional: 'Centraliza seguimiento parlamentario y documental con respaldo de actas oficiales.',
      servicio_nexus: 'Alerta Legislativa y Resumen de Comisiones para Bancadas y Cámaras.'
    },
    {
      id: 'nx09-fin-oportunidades',
      numero: 6,
      titulo: 'Investigación de financiamiento y oportunidades',
      pregunta_inicial: '¿Qué instrumentos financieros y convocatorias abiertas verificadas existen para sectores productivos como Minería o PyMEs?',
      flow_id: 'sector',
      target: 'Minería',
      utilidad_profesional: 'Conecta fuentes públicas de financiamiento con actores y organismos responsables sin mezclar monedas.',
      servicio_nexus: 'Radar de Financiamiento, Programas Públicos y Convocatorias.'
    },
    {
      id: 'nx09-terr-depto',
      numero: 7,
      titulo: 'Análisis territorial de un departamento',
      pregunta_inicial: '¿Qué información demográfica, obras, municipios y actores existen para el departamento Orán?',
      flow_id: 'municipio',
      target: 'Orán',
      utilidad_profesional: 'Integra los 23 departamentos y 60 municipios con Georef, Censo 2022 y obras públicas provinciales.',
      servicio_nexus: 'Informe Departamental de Gestión, Inversión y Territorio.'
    },
    {
      id: 'nx09-briefing-reunion',
      numero: 8,
      titulo: 'Briefing institucional de preparación para una reunión',
      pregunta_inicial: '¿Qué novedades, cambios recientes, indicadores y pendientes debo conocer antes de una reunión institucional en Salta?',
      flow_id: 'briefing',
      target: 'Salta',
      utilidad_profesional: 'Produce en segundos una minuta previa verificable lista para imprimir o descargar en Markdown/CSV.',
      servicio_nexus: 'Briefing Ejecutivo Pre-Reunión Bajo Demanda.'
    }
  ];

  function runNexusEightUseCases(deps) {
    var casos = NEXUS_EIGHT_USE_CASES_SPEC.map(function (spec) {
      var res = executeProfessionalWorkflow(spec.flow_id, spec.target, deps);
      var modulos = ['workspace_core.js', 'consulta_core.js'];
      if (spec.flow_id === 'sector' || spec.flow_id === 'municipio' || spec.flow_id === 'briefing') modulos.push('estadisticas_core.js');
      if (spec.flow_id === 'sector' || spec.flow_id === 'municipio') modulos.push('atlas_core.js');
      var hasEvidence = res.secciones.length >= 2 && (res.fuentes.length >= 1 || res.brechas_y_limitaciones.length >= 1);
      return {
        id: spec.id,
        numero: spec.numero,
        titulo: spec.titulo,
        pregunta_inicial: spec.pregunta_inicial,
        flow_id: spec.flow_id,
        target: spec.target,
        datos_disponibles: {
          secciones: res.secciones.length,
          indicadores: res.indicadores.length,
          actores: res.actores_relacionados.length,
          documentos: res.documentos.length,
          contrataciones: res.contrataciones.length,
          cambios: res.cambios.length
        },
        fuentes: res.fuentes.map(function (f) { return f.nombre; }),
        modulos_utilizados: modulos,
        tiempo_ms: res.tiempo_ms,
        resultado_producido: res.resumen,
        limitaciones: res.brechas_y_limitaciones,
        utilidad_profesional: spec.utilidad_profesional,
        servicio_nexus: spec.servicio_nexus,
        workflow_result: res,
        ok: !!(res.titulo && hasEvidence)
      };
    });
    return {
      total: casos.length,
      aprobados: casos.filter(function (c) { return c.ok; }).length,
      casos: casos
    };
  }

  /* ---------- §9. Exportaciones seguras (CSV y Markdown) ---------- */
  function workflowToMarkdown(wf) {
    if (!wf) return '';
    var lines = [
      '# ' + (wf.titulo || 'Flujo Profesional NEWAR'),
      '',
      '- **Flujo:** ' + wf.flow_id,
      '- **Objeto:** ' + (wf.objeto || 'N/D'),
      '- **Tiempo de consulta:** ' + wf.tiempo_ms + ' ms',
      '- **Resumen:** ' + (wf.resumen || ''),
      ''
    ];
    (wf.secciones || []).forEach(function (sec) {
      lines.push('## ' + sec.titulo);
      (sec.items || []).forEach(function (it) { lines.push('- ' + it); });
      if (!(sec.items || []).length) lines.push('- Sin registros en este corte.');
      lines.push('');
    });
    if ((wf.brechas_y_limitaciones || []).length) {
      lines.push('## Limitaciones y brechas declaradas');
      wf.brechas_y_limitaciones.forEach(function (b) { lines.push('- ' + b); });
      lines.push('');
    }
    if ((wf.fuentes || []).length) {
      lines.push('## Fuentes consultadas');
      wf.fuentes.forEach(function (f) { lines.push('- [' + f.fuente_id + '] ' + f.nombre + (f.url ? ' (' + f.url + ')' : '')); });
    }
    return lines.join('\n');
  }

  function workflowToCSV(wf) {
    var rows = [['Flujo', 'Objeto', 'Seccion', 'Elemento', 'Fuentes'].map(escCsvCell).join(',')];
    var fList = (wf && wf.fuentes || []).map(function (f) { return f.nombre; }).join(' | ');
    (wf && wf.secciones || []).forEach(function (sec) {
      var items = (sec.items && sec.items.length) ? sec.items : ['Sin registros en este corte'];
      items.forEach(function (it) {
        rows.push([wf.flow_id, wf.objeto, sec.titulo, it, fList].map(escCsvCell).join(','));
      });
    });
    return '\ufeff' + rows.join('\n');
  }

  function reportToCSV(kind, payloads) {
    payloads = payloads || {};
    var rows = [['Tipo', 'Titulo', 'Categoria_o_Seccion', 'Detalle', 'Valor_o_Fecha', 'Fuente_o_Cita'].map(escCsvCell).join(',')];
    if (kind === 'estadistico_aj' && payloads.estRep) {
      var er = payloads.estRep;
      (er.indicadores_tabla || []).forEach(function (i) {
        rows.push(['estadistico_aj:' + er.modelo, er.titulo, i.cobertura_geografica, i.nombre + ' [' + i.unidad + ' · ' + i.naturaleza_valor + ']', i.ultimo_valor == null ? 'N/D' : String(i.ultimo_valor) + ' (' + (i.ultimo_periodo || 's/f') + ')', i.fuente_oficial].map(escCsvCell).join(','));
      });
    } else if (kind === 'atlas_aj' && payloads.atlasRep && payloads.atlasRep.secciones_12) {
      var ar = payloads.atlasRep;
      var s12 = ar.secciones_12;
      (s12['5_actores_clave'] || []).forEach(function (a) {
        rows.push(['atlas_aj:' + ar.modelo, ar.titulo, 'Actor clave', a.nombre + ' (' + a.categoria + ')', a.territorio || '', a.url || ''].map(escCsvCell).join(','));
      });
      (s12['7_indicadores_y_comparacion'] || []).forEach(function (i) {
        rows.push(['atlas_aj:' + ar.modelo, ar.titulo, 'Indicador', i.nombre + ' [' + i.unidad + ']', i.ultimo_valor == null ? 'N/D' : String(i.ultimo_valor) + ' (' + i.ultimo_anio + ')', i.fuente].map(escCsvCell).join(','));
      });
    } else if (kind === 'briefing' && payloads.briefObj) {
      var br = payloads.briefObj;
      (br.novedades_detectadas || []).forEach(function (n) {
        rows.push(['briefing', br.titulo, 'Novedad ' + n.relevancia_operativa, n.elemento_afectado + ': ' + n.estado_nuevo, n.fecha_publicacion || '', n.fuente || n.cita_id || ''].map(escCsvCell).join(','));
      });
      (br.documentos_nuevos || []).forEach(function (d) {
        rows.push(['briefing', br.titulo, 'Documento', d.titulo, d.fecha || '', d.cita_id || ''].map(escCsvCell).join(','));
      });
    } else if (payloads.rep) {
      var rp = payloads.rep;
      var ce = rp.capas_epistemicas || {};
      (ce.hechos_documentados || []).forEach(function (h) {
        rows.push([kind, rp.portada.titulo, 'Hecho documentado', h.texto, rp.portada.fecha_elaboracion, h.cita_id || h.url || 'NEWAR'].map(escCsvCell).join(','));
      });
      (ce.declaraciones_atribuidas || []).forEach(function (d) {
        rows.push([kind, rp.portada.titulo, d.literal ? 'Cita literal' : 'Declaracion atribuida', d.texto, '', d.cita_id || ''].map(escCsvCell).join(','));
      });
      (ce.inferencias || []).forEach(function (inf) {
        rows.push([kind, rp.portada.titulo, 'Inferencia acotada', inf.texto, '', inf.cita_id || ''].map(escCsvCell).join(','));
      });
      (ce.hipotesis_de_trabajo || []).forEach(function (hp) {
        rows.push([kind, rp.portada.titulo, 'Hipotesis de trabajo', hp.texto, '', ''].map(escCsvCell).join(','));
      });
    }
    return '\ufeff' + rows.join('\n');
  }

  return {
    SIX_CORE_PROBLEMS: SIX_CORE_PROBLEMS,
    PROFESSIONAL_ROLES: PROFESSIONAL_ROLES,
    COMMERCIAL_TIERS: COMMERCIAL_TIERS,
    COMPETITIVE_BENCHMARK: COMPETITIVE_BENCHMARK,
    VALUE_VALIDATION_MATRIX: VALUE_VALIDATION_MATRIX,
    FIRST_USE_EXAMPLES: FIRST_USE_EXAMPLES,
    TEN_PRODUCT_REPORTS: TEN_PRODUCT_REPORTS,
    NEXUS_EIGHT_USE_CASES_SPEC: NEXUS_EIGHT_USE_CASES_SPEC,
    buildWorkspaceOverview: buildWorkspaceOverview,
    executeProfessionalWorkflow: executeProfessionalWorkflow,
    runNexusEightUseCases: runNexusEightUseCases,
    computeWorkspaceValueMetrics: computeWorkspaceValueMetrics,
    workflowToMarkdown: workflowToMarkdown,
    workflowToCSV: workflowToCSV,
    reportToCSV: reportToCSV,
    escCsvCell: escCsvCell
  };
});
