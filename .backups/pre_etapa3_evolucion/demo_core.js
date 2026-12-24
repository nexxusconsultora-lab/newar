/* ===== NEWAR · Macro 13 — Núcleo de Demo Guiada Profesional (demo_core.js) =====
   Módulo UMD (compatible con navegador y Node.js) que estructura 3 recorridos repetibles:
   - Recorrido A — Ciudadano
   - Recorrido B — Profesional
   - Recorrido C — Institucional
   Persiste exclusivamente bajo la clave aislada localStorage['newar_demo_v1'].
   Nunca modifica data/*.json, ni dossiers/seguimientos reales, ni permisos/cobros de servidor. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewarDemoCore = factory();
  }
}(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const DEMO_STORAGE_KEY = 'newar_demo_v1';

  const DEMO_TRACKS = [
    {
      id: 'ciudadano',
      codigo: 'Recorrido A',
      titulo: 'Recorrido A — Ciudadano',
      subtitulo: 'Lectura pública gratuita ($0), comprensible y trazable hasta la fuente original.',
      duracion: '3 min',
      perfil: 'Vecinos, lectores, estudiantes y periodistas locales',
      pasos: [
        {
          id: 'c-1',
          titulo: 'Salta hoy y Ficha ciudadana',
          ruta: '#/inicio',
          accion: 'Abrir «Ver ficha ciudadana» en cualquier tarjeta de Salta y Argentina hoy.',
          objetivo: 'Entender qué reporta cada nota, si hay cita textual y qué horario corresponde a publicación vs. captura.',
          verificacion: 'Hora oficial America/Argentina/Salta y enlace directo a la publicación original.'
        },
        {
          id: 'c-2',
          titulo: 'Elecciones Salta 2027 · 16 de mayo',
          ruta: '#/elecciones',
          accion: 'Consultar el calendario provincial, sistema de Boleta Única Electrónica y encuestas de Salta.',
          objetivo: 'Separar hechos electorales confirmados de encuestas provinciales y encuestas nacionales.',
          verificacion: 'Fecha provincial 2027-05-16 documentada y sin listas oficializadas inventadas.'
        },
        {
          id: 'c-3',
          titulo: 'Documentos oficiales y licitaciones',
          ruta: '#/oficiales',
          accion: 'Filtrar boletines oficiales, decretos, resoluciones y compras públicas por organismo.',
          objetivo: 'Verificar normas y contrataciones directamente desde el documento fuente sin barreras de registro.',
          verificacion: 'Cada registro enlaza al boletín o portal oficial y aclara datos faltantes en origen.'
        },
        {
          id: 'c-4',
          titulo: 'Estadísticas y mapa de Salta',
          ruta: '#/estadisticas',
          accion: 'Explorar indicadores económicos, Censo 2022 y obras georreferenciadas por departamento.',
          objetivo: 'Comparar los 23 departamentos de Salta con datos censales y series nacionales oficiales.',
          verificacion: 'Distinción clara entre datos oficiales (INDEC/BCRA) y cálculos propios de NEWAR.'
        }
      ]
    },
    {
      id: 'profesional',
      codigo: 'Recorrido B',
      titulo: 'Recorrido B — Profesional',
      subtitulo: 'Flujos analíticos para consultoras, analistas políticos, equipos legales y periodistas.',
      duracion: '4 min',
      perfil: 'Consultoras, analistas de políticas públicas y equipos de investigación',
      pasos: [
        {
          id: 'p-1',
          titulo: 'Espacio de trabajo por rol',
          ruta: '#/workspace',
          accion: 'Seleccionar un perfil (Consultora, Periodista, Empresa o Municipio) y ejecutar un flujo real.',
          objetivo: 'Integrar en una sola salida actores, contrataciones, series estadísticas, documentos y brechas.',
          verificacion: 'Aviso transparente de guardado en navegador (localStorage) frente a servidor multiusuario.'
        },
        {
          id: 'p-2',
          titulo: 'Búsqueda transversal y cronología',
          ruta: '#/comparar',
          accion: 'Comparar entidades o trayectorias temporales de autoridades y documentos.',
          objetivo: 'Detectar cambios de cargo, superposiciones o vacíos documentales en orden cronológico.',
          verificacion: 'Orden determinista con fechas primarias verificadas y registros sin fecha al final.'
        },
        {
          id: 'p-3',
          titulo: 'Dossier verificable en 5 capas',
          ruta: '#/casos',
          accion: 'Revisar cómo se separan hechos comprobados, documentos, inferencias e hipótesis.',
          objetivo: 'Evitar mezclar conjeturas con evidencia documental en entregables profesionales.',
          verificacion: 'Etiquetas epistémicas obligatorias en cada afirmación del dossier.'
        },
        {
          id: 'p-4',
          titulo: 'Exportación en Markdown, CSV y JSON',
          ruta: '#/informes',
          accion: 'Generar un informe ejecutivo o briefing de ventana temporal y exportarlo.',
          objetivo: 'Entregar reportes reproducibles o respaldos portables sin dependencia de nube paga.',
          verificacion: 'Descarga directa desde el navegador con citas y advertencias metodológicas.'
        }
      ]
    },
    {
      id: 'institucional',
      codigo: 'Recorrido C',
      titulo: 'Recorrido C — Institucional',
      subtitulo: 'Monitoreo territorial, calidad documental, cobertura OSINT y despliegue en servidor.',
      duracion: '4 min',
      perfil: 'Organismos públicos, gobiernos locales, observatorios y medios',
      pasos: [
        {
          id: 'i-1',
          titulo: 'Diagnóstico municipal y provincial',
          ruta: '#/mapa',
          accion: 'Seleccionar un departamento de Salta para cruzar representantes, censo y obras CKAN.',
          objetivo: 'Identificar brechas territoriales y obras registradas junto a su nivel de avance.',
          verificacion: 'Cobertura de los 23 departamentos y detalle explícito de campos faltantes en origen.'
        },
        {
          id: 'i-2',
          titulo: 'Radar de cambios y calidad documental',
          ruta: '#/radar',
          accion: 'Inspeccionar cambios institucionales, frescura de recolectores y errores de origen.',
          objetivo: 'Monitorear qué fuentes respondieron en el último ciclo y cuáles requieren revisión.',
          verificacion: 'Conteo transparente de fuentes operativas, estáticas y con error HTTP.'
        },
        {
          id: 'i-3',
          titulo: 'Atlas de actores y financiamiento',
          ruta: '#/atlas',
          accion: 'Explorar actores, instrumentos financieros y convocatorias abiertas verificables.',
          objetivo: 'Separar actores ya catalogados de hallazgos OSINT preliminares pendientes de validación.',
          verificacion: 'Clasificación explícita de estado de verificación antes de incorporar al núcleo.'
        },
        {
          id: 'i-4',
          titulo: 'Modo estático ($0) vs. Espacio privado en servidor',
          ruta: '#/espacio-clientes',
          accion: 'Verificar la frontera real entre lectura pública abierta y espacios con servidor Node/Express.',
          objetivo: 'Mostrar con honestidad qué funciona sin servidor y qué requiere activar server.js.',
          verificacion: 'En modo estático no se simulan logins; en servidor opera RBAC scrypt real por organización.'
        }
      ]
    }
  ];

  const DEMO_SAMPLES = {
    ciudadano: [
      {
        id: 'demo-c-1',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Confirmado',
        titulo: 'Convocatoria de obras hídricas municipales — ejemplo de lectura ciudadana',
        fuente: 'Ejemplo ilustrativo · Boletín Municipal (simulado para demo)',
        fecha_publicacion: '2026-05-12T09:00:00-03:00',
        resumen: 'Muestra cómo NEWAR destaca monto, organismo emisor y enlace directo al documento original, separando datos ausentes del resumen.'
      },
      {
        id: 'demo-c-2',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Inferencia',
        titulo: 'Cruce preliminar entre cobertura periodística y expediente municipal',
        fuente: 'Ejemplo ilustrativo · Relación sugerida (no oficial)',
        fecha_publicacion: '2026-05-12T12:30:00-03:00',
        resumen: 'Indica coincidencia de tema y localidad entre dos notas y un expediente; requiere lectura humana del documento original antes de afirmarlo.'
      }
    ],
    profesional: [
      {
        id: 'demo-p-1',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Confirmado',
        titulo: 'Hecho comprobado de ejemplo: variación interanual de obras en ejecución',
        fuente: 'Ejemplo ilustrativo · Base de prueba aislada',
        fecha_publicacion: '2026-05-11T15:00:00-03:00',
        resumen: 'En un dossier real, cada hecho comprobado exige cita textual o documento primario y nunca se sobrescribe con notas del analista.'
      },
      {
        id: 'demo-p-2',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Hipótesis',
        titulo: 'Hipótesis de trabajo: posible reasignación presupuestaria en segundo trimestre',
        fuente: 'Ejemplo ilustrativo · Nota analítica de demostración',
        fecha_publicacion: '2026-05-11T16:15:00-03:00',
        resumen: 'Las hipótesis quedan visualmente rotuladas como no confirmadas para proteger la credibilidad del informe al exportar en Markdown/CSV/JSON.'
      }
    ],
    institucional: [
      {
        id: 'demo-i-1',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Confirmado',
        titulo: 'Auditoria de frescura: fuente estática vs. fuente con recolección programada',
        fuente: 'Ejemplo ilustrativo · Monitor de ciclo institucional',
        fecha_publicacion: '2026-05-10T08:30:00-03:00',
        resumen: 'Diferencia fuentes automáticas de datasets censales estáticos sin presentar cifras viejas como monitoreo en tiempo real.'
      },
      {
        id: 'demo-i-2',
        is_demo: true,
        badge: 'DEMO — Ejemplo ilustrativo',
        epistemic_status: 'Hipótesis',
        titulo: 'Posible relación de proveedor compartido entre dos áreas administrativas',
        fuente: 'Ejemplo ilustrativo · Pendiente de verificación documental',
        fecha_publicacion: '2026-05-10T10:45:00-03:00',
        resumen: 'Marcada explícitamente como pendiente de verificación hasta contar con CUIT y adjudicación publicada.'
      }
    ]
  };

  const DEMO_HONESTY_CHECKLIST = {
    hace_hoy: [
      'Consulta pública abierta ($0) de autoridades, cargos vigentes calculados por fecha, prensa provincial/nacional/internacional, boletines oficiales y estadísticas.',
      'Orden cronológico determinista en hora de Salta (America/Argentina/Salta), separando fecha de publicación original y fecha de captura.',
      'Flujos profesionales integrados, dossiers locales en navegador con exportación (.md, .csv, .json), comparador y radar de cambios.',
      'Separación epistémica explícita entre hechos confirmados, reportes preliminares, inferencias e hipótesis.',
      'Espacios multi-organización aislados con RBAC scrypt en memoria cuando se ejecuta el servidor Node/Express incluido (node server.js).'
    ],
    limites_declarados: [
      'En hosting puramente estático (sin node server.js), los dossiers del Espacio de trabajo viven solo en localStorage de este navegador (~5 MB) y no sincronizan entre dispositivos.',
      'La detección de fuentes depende de los cortes ejecutados por los scripts recolectores; no promete recolección continua 24/7 en tiempo real sin cron activo.',
      'No integra IA generativa externa ni procesamiento automático de pagos/suscripciones: mantiene costo operativo $0.',
      'Algunos datasets oficiales de origen omiten CUIT de contratistas o fechas exactas y NEWAR los muestra explícitamente como «Sin dato».'
    ]
  };

  function getTrack(trackId) {
    return DEMO_TRACKS.find(t => t.id === trackId) || DEMO_TRACKS[0];
  }

  function defaultDemoState() {
    const first = DEMO_TRACKS[0];
    return {
      version: 1,
      active: false,
      trackId: first.id,
      stepIndex: 0,
      completedSteps: [],
      showExamples: true,
      note: '',
      updatedAt: null
    };
  }

  function sanitizeState(raw) {
    const base = defaultDemoState();
    if (!raw || typeof raw !== 'object') return base;
    const tr = getTrack(raw.trackId);
    const maxIdx = Math.max(0, tr.pasos.length - 1);
    const idx = Number.isFinite(Number(raw.stepIndex)) ? Math.max(0, Math.min(maxIdx, Math.trunc(Number(raw.stepIndex)))) : 0;
    return {
      version: 1,
      active: Boolean(raw.active),
      trackId: tr.id,
      stepIndex: idx,
      completedSteps: Array.isArray(raw.completedSteps) ? raw.completedSteps.filter(x => typeof x === 'string').slice(0, 40) : [],
      showExamples: raw.showExamples !== false,
      note: typeof raw.note === 'string' ? raw.note.slice(0, 1200) : '',
      updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null
    };
  }

  function loadDemoState(storage) {
    try {
      if (!storage || typeof storage.getItem !== 'function') return defaultDemoState();
      const raw = storage.getItem(DEMO_STORAGE_KEY);
      if (!raw) return defaultDemoState();
      return sanitizeState(JSON.parse(raw));
    } catch (_) {
      return defaultDemoState();
    }
  }

  function saveDemoState(storage, state) {
    const clean = sanitizeState(Object.assign({}, state, { updatedAt: new Date().toISOString() }));
    try {
      if (storage && typeof storage.setItem === 'function') {
        storage.setItem(DEMO_STORAGE_KEY, JSON.stringify(clean));
      }
    } catch (_) {}
    return clean;
  }

  function resetDemoState(storage) {
    try {
      if (storage && typeof storage.removeItem === 'function') {
        storage.removeItem(DEMO_STORAGE_KEY);
      }
    } catch (_) {}
    return defaultDemoState();
  }

  function setDemoTrack(state, trackId) {
    const tr = getTrack(trackId);
    return sanitizeState(Object.assign({}, state, { active: true, trackId: tr.id, stepIndex: 0 }));
  }

  function advanceDemoStep(state, delta) {
    const tr = getTrack(state && state.trackId);
    const maxIdx = Math.max(0, tr.pasos.length - 1);
    const cur = state && Number.isFinite(Number(state.stepIndex)) ? Number(state.stepIndex) : 0;
    const next = Math.max(0, Math.min(maxIdx, cur + (Number(delta) || 0)));
    return sanitizeState(Object.assign({}, state, { active: true, trackId: tr.id, stepIndex: next }));
  }

  function markStepCompleted(state, stepId) {
    const s = sanitizeState(state);
    const list = s.completedSteps.slice();
    if (stepId && !list.includes(stepId)) list.push(stepId);
    return sanitizeState(Object.assign({}, s, { completedSteps: list }));
  }

  function getDemoSampleItems(trackId) {
    const tr = getTrack(trackId);
    return (DEMO_SAMPLES[tr.id] || DEMO_SAMPLES.ciudadano).map(x => Object.assign({}, x));
  }

  return {
    DEMO_STORAGE_KEY,
    DEMO_TRACKS,
    DEMO_HONESTY_CHECKLIST,
    getTrack,
    defaultDemoState,
    loadDemoState,
    saveDemoState,
    resetDemoState,
    setDemoTrack,
    advanceDemoStep,
    markStepCompleted,
    getDemoSampleItems
  };
}));
