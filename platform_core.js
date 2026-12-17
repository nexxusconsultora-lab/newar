/* ===== NEWAR · Macro 10 — Núcleo de Arquitectura de Entornos, RBAC, Planes Comerciales y Publicidad =====
   Módulo UMD (Browser + Node.js) de costo $0.
   Define la arquitectura compartida para los tres entornos (NEWAR OWNER, NEWAR PUBLIC, NEWAR CLIENTES),
   matriz verificable de roles y permisos, especificación completa de los 4 niveles comerciales (sin cobros
   ni suscripciones activas), reglas invariables de separación publicitaria y preservación epistémica. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.NewarPlatformCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var ENVIRONMENTS = {
    owner: {
      id: 'owner',
      nombre: 'NEWAR OWNER',
      visibilidad: 'privado_exclusivo',
      ruta: '#/owner',
      descripcion: 'Consola privada y exclusiva del propietario para gobernanza, versiones, publicación, fuentes, agentes, organizaciones, usuarios, planes, publicidad, copias de seguridad, integridad y auditoría.',
      requiere_autenticacion: true,
      roles_permitidos: ['owner']
    },
    public: {
      id: 'public',
      nombre: 'NEWAR PUBLIC',
      visibilidad: 'publico',
      ruta: '#/inicio',
      descripcion: 'Observatorio ciudadano e institucional abierto con fuentes verificadas, indicadores estadísticos, elecciones, boletines y trazabilidad documental. Diferenciado de investigaciones privadas.',
      requiere_autenticacion: false,
      roles_permitidos: ['public', 'usuario', 'analista', 'org_admin', 'owner']
    },
    clientes: {
      id: 'clientes',
      nombre: 'NEWAR CLIENTES',
      visibilidad: 'privado_por_organizacion',
      ruta: '#/espacio-clientes',
      descripcion: 'Espacios de trabajo independientes y aislados por organización/cliente con sus propios dossiers, seguimientos, alertas y usuarios. Sin acceso a otras organizaciones ni al núcleo global.',
      requiere_autenticacion: true,
      roles_permitidos: ['usuario', 'analista', 'org_admin', 'owner']
    }
  };

  var ROLES = {
    owner: {
      id: 'owner',
      nombre: 'Propietario (Owner)',
      nivel: 100,
      descripcion: 'Control exclusivo del núcleo del producto, ontología, reglas epistémicas, fuentes globales, seguridad, organizaciones, planes, publicidad y publicaciones.',
      permisos: [
        'owner:console',
        'owner:config',
        'owner:versions',
        'owner:publish',
        'owner:modules',
        'owner:sources',
        'owner:agents',
        'owner:orgs',
        'owner:users',
        'owner:plans',
        'owner:ads',
        'owner:audit',
        'owner:backups',
        'owner:integrity',
        'org:read',
        'org:write_dossiers',
        'org:manage_users',
        'org:export',
        'public:read'
      ]
    },
    org_admin: {
      id: 'org_admin',
      nombre: 'Administrador institucional',
      nivel: 70,
      descripcion: 'Administra su propia organización/cliente: miembros (analistas y usuarios), investigaciones privadas, seguimientos y exportaciones dentro de su espacio.',
      permisos: [
        'org:read',
        'org:write_dossiers',
        'org:manage_users',
        'org:export',
        'public:read'
      ]
    },
    analista: {
      id: 'analista',
      nombre: 'Analista',
      nivel: 50,
      descripcion: 'Investiga, crea y edita dossiers en 5 capas epistémicas, seguimientos y exportaciones únicamente dentro de su organización.',
      permisos: [
        'org:read',
        'org:write_dossiers',
        'org:export',
        'public:read'
      ]
    },
    usuario: {
      id: 'usuario',
      nombre: 'Usuario de organización',
      nivel: 20,
      descripcion: 'Consulta investigaciones compartidas y tableros internos de su organización en modo lectura, además del entorno público.',
      permisos: [
        'org:read',
        'public:read'
      ]
    },
    public: {
      id: 'public',
      nombre: 'Visitante público',
      nivel: 0,
      descripcion: 'Acceso abierto de solo lectura a NEWAR PUBLIC sin acceso a espacios privados de clientes ni consola Owner.',
      permisos: ['public:read']
    }
  };

  function hasPermission(roleId, permission) {
    var role = ROLES[roleId];
    if (!role) return false;
    return role.permisos.indexOf(permission) >= 0;
  }

  function canAccessEnvironment(roleId, envId) {
    var env = ENVIRONMENTS[envId];
    if (!env) return false;
    return env.roles_permitidos.indexOf(roleId || 'public') >= 0;
  }

  /* ---------- §5. Planes Comerciales (4 niveles completos sin cobros activos) ---------- */
  var COMMERCIAL_PLANS = [
    {
      id: 'ciudadano',
      nombre: 'Ciudadano',
      orden: 1,
      publico_objetivo: 'Ciudadanos, periodistas, estudiantes y consulta cívica abierta',
      modalidad_financiamiento: 'Gratuito (apto para modalidad financiada por publicidad separada del contenido)',
      requiere_publicidad_en_gratuito: true,
      cobro_operativo: false,
      proveedores_pago: false,
      acceso_modulos: [
        'inicio', 'briefing', 'resumen', 'mundo', 'clasificacion', 'personas', 'ejecutivo', 'legislativo', 'judicial',
        'elecciones', 'medios', 'estadisticas', 'mapa', 'fuentes', 'trazabilidad', 'oficiales'
      ],
      limites_uso: {
        consultas_estadisticas_dia: 40,
        exportaciones_mes: 10,
        flujos_workspace_dia: 5
      },
      cantidad_usuarios: { min: 1, max: 1, etiqueta: '1 sesión pública / local sin equipo' },
      capacidad_almacenamiento: {
        storage_mb: 5,
        max_dossiers: 3,
        max_seguimientos: 5,
        nota: 'Almacenamiento local en navegador (sin espacio multiusuario en servidor).'
      },
      funciones_investigacion: 'Lectura pública, buscador general, fichas ciudadanas, trazabilidad y notas locales básicas.',
      exportaciones: ['CSV público básico', 'Impresión de pantalla'],
      informes: ['Briefing ciudadano básico', 'Ficha estadística pública'],
      alertas: 'Alertas públicas locales en navegador (máx. 5 seguimientos).',
      administracion_espacios: 'Sin espacio de trabajo organizacional en servidor.'
    },
    {
      id: 'professional',
      nombre: 'Professional',
      orden: 2,
      publico_objetivo: 'Políticos, legisladores, asesores, abogados y consultores independientes',
      modalidad_financiamiento: 'Nivel comercial definido arquitectónicamente (sin cobros ni pasarela activa)',
      requiere_publicidad_en_gratuito: false,
      cobro_operativo: false,
      proveedores_pago: false,
      acceso_modulos: [
        'inicio', 'workspace', 'casos', 'seguimientos', 'informes', 'radar',
        'personas', 'instituciones', 'licitaciones', 'organizaciones', 'atlas',
        'estadisticas', 'comparar', 'documento', 'grafo', 'calidad', 'espacio-clientes'
      ],
      limites_uso: {
        consultas_estadisticas_dia: 300,
        exportaciones_mes: 120,
        flujos_workspace_dia: 60
      },
      cantidad_usuarios: { min: 1, max: 3, etiqueta: '1 a 3 usuarios en un espacio privado' },
      capacidad_almacenamiento: {
        storage_mb: 25,
        max_dossiers: 50,
        max_seguimientos: 40,
        nota: 'Espacio privado en servidor + exportación JSON con checksum SHA-256.'
      },
      funciones_investigacion: 'Los 6 flujos guiados, dossiers en 5 capas epistémicas, desambiguación, grafo multi-salto y comparadores.',
      exportaciones: ['Markdown (.md)', 'CSV seguro', 'JSON con integridad', 'PDF / Impresión'],
      informes: ['Los 10 modelos de informes de NEWAR'],
      alertas: 'Alertas estratégicas de agenda, señales legales, prensa y radar institucional (hasta 40 seguimientos).',
      administracion_espacios: 'Espacio organizacional propio con administrador y hasta 3 integrantes.'
    },
    {
      id: 'institutional',
      nombre: 'Institutional',
      orden: 3,
      publico_objetivo: 'Municipios, legislaturas, ministerios, organismos públicos y consultoras medianas',
      modalidad_financiamiento: 'Nivel comercial definido arquitectónicamente (sin cobros ni pasarela activa)',
      requiere_publicidad_en_gratuito: false,
      cobro_operativo: false,
      proveedores_pago: false,
      acceso_modulos: [
        'inicio', 'workspace', 'casos', 'seguimientos', 'informes', 'radar',
        'personas', 'instituciones', 'licitaciones', 'organizaciones', 'atlas',
        'estadisticas', 'comparar', 'documento', 'grafo', 'calidad', 'espacio-clientes'
      ],
      limites_uso: {
        consultas_estadisticas_dia: 2000,
        exportaciones_mes: 600,
        flujos_workspace_dia: 300
      },
      cantidad_usuarios: { min: 1, max: 25, etiqueta: 'Hasta 25 usuarios con roles org_admin, analista y usuario' },
      capacidad_almacenamiento: {
        storage_mb: 150,
        max_dossiers: 500,
        max_seguimientos: 250,
        nota: 'Espacio organizacional aislado con auditoría interna de miembros y respaldos portables.'
      },
      funciones_investigacion: 'Investigación multi-analista aislada por organización, comparación inter-temporal, Atlas OSINT y trazabilidad completa.',
      exportaciones: ['Markdown (.md)', 'CSV seguro', 'JSON con verificación SHA-256', 'PDF institucional'],
      informes: ['Los 10 modelos de informes + modelos A–J estadísticos y Atlas OSINT'],
      alertas: 'Alertas prioritarias sobre contrataciones, normativa, autoridades y radar de cambios (hasta 250 seguimientos).',
      administracion_espacios: 'Gestión completa de roles internos (org_admin / analista / usuario) aislada de otras organizaciones.'
    },
    {
      id: 'enterprise',
      nombre: 'Enterprise',
      orden: 4,
      publico_objetivo: 'Cámaras empresarias, grandes organizaciones, grupos multisectoriales y estudios jurídicos',
      modalidad_financiamiento: 'Nivel comercial definido arquitectónicamente (sin cobros ni pasarela activa)',
      requiere_publicidad_en_gratuito: false,
      cobro_operativo: false,
      proveedores_pago: false,
      acceso_modulos: ['*'],
      limites_uso: {
        consultas_estadisticas_dia: 10000,
        exportaciones_mes: 3000,
        flujos_workspace_dia: 1500
      },
      cantidad_usuarios: { min: 1, max: 100, etiqueta: 'Hasta 100 usuarios por organización' },
      capacidad_almacenamiento: {
        storage_mb: 500,
        max_dossiers: 2500,
        max_seguimientos: 1000,
        nota: 'Máxima capacidad en espacio privado aislado y exportación completa auditable.'
      },
      funciones_investigacion: 'Cobertura total de inteligencia sectorial, contrataciones, financiamiento OSINT, convocatorias y grafos multi-salto.',
      exportaciones: ['Markdown (.md)', 'CSV seguro', 'JSON verificado SHA-256', 'PDF ejecutivo con membrete institucional'],
      informes: ['Cobertura integral de los 10 modelos + briefings ejecutivos multisectoriales'],
      alertas: 'Alertas sectoriales, regulatorias, licitatorias y de fuentes (hasta 1.000 seguimientos).',
      administracion_espacios: 'Gobernanza avanzada del espacio organizacional dentro de los límites de seguridad de NEWAR.'
    }
  ];

  function getPlanById(planId) {
    var key = String(planId || 'ciudadano').toLowerCase();
    for (var i = 0; i < COMMERCIAL_PLANS.length; i++) {
      if (COMMERCIAL_PLANS[i].id === key) return COMMERCIAL_PLANS[i];
    }
    return COMMERCIAL_PLANS[0];
  }

  function validatePlanLimits(planId, usage) {
    var plan = getPlanById(planId);
    usage = usage || {};
    var users = Number(usage.users || 0);
    var dossiers = Number(usage.dossiers || 0);
    var follows = Number(usage.follows || 0);
    var storageBytes = Number(usage.storage_bytes || 0);
    var maxBytes = plan.capacidad_almacenamiento.storage_mb * 1024 * 1024;
    var violations = [];
    if (users > plan.cantidad_usuarios.max) {
      violations.push('Límite de usuarios excedido (' + users + '/' + plan.cantidad_usuarios.max + ' para plan ' + plan.nombre + ').');
    }
    if (dossiers > plan.capacidad_almacenamiento.max_dossiers) {
      violations.push('Límite de dossiers excedido (' + dossiers + '/' + plan.capacidad_almacenamiento.max_dossiers + ' para plan ' + plan.nombre + ').');
    }
    if (follows > plan.capacidad_almacenamiento.max_seguimientos) {
      violations.push('Límite de seguimientos excedido (' + follows + '/' + plan.capacidad_almacenamiento.max_seguimientos + ' para plan ' + plan.nombre + ').');
    }
    if (storageBytes > maxBytes) {
      violations.push('Cuota de almacenamiento excedida (' + Math.round(storageBytes / 1024) + ' KB / ' + plan.capacidad_almacenamiento.storage_mb + ' MB).');
    }
    return {
      ok: violations.length === 0,
      plan: plan,
      violations: violations
    };
  }

  /* ---------- §6. Publicidad separada e invariable ---------- */
  var AD_POLICY_INVARIANTS = {
    separada_del_contenido: true,
    no_altera_busquedas: true,
    no_influye_rankings: true,
    no_modifica_indicadores: true,
    no_interviene_informes: true,
    no_influye_conclusiones: true,
    sin_acceso_investigaciones_privadas: true,
    no_confunde_fuentes_oficiales: true,
    proveedores_externos_habilitados: false
  };

  var AD_PROHIBITED_ROUTES = [
    'owner', 'espacio-clientes', 'clientes', 'workspace', 'casos',
    'seguimientos', 'informes', 'buscar', 'estadisticas', 'calidad', 'trazabilidad'
  ];

  var DEFAULT_AD_CONFIG = {
    enabled_in_public_free: false,
    external_providers_enabled: false,
    disclosure_label: 'Espacio publicitario · Separado del análisis, búsquedas, rankings, indicadores e informes oficiales',
    policy: Object.assign({}, AD_POLICY_INVARIANTS),
    slots: [
      {
        id: 'public_footer_notice',
        ubicacion: 'pie_entorno_publico',
        titulo: 'Espacio disponible para pauta institucional transparente',
        anunciante: 'Modalidad Ciudadano gratuita ($0)',
        texto: 'Espacio reservado exclusivamente en vistas ciudadanas abiertas. Nunca interviene en resultados, rankings, indicadores ni informes.',
        enlace: '',
        activo: false
      }
    ]
  };

  function sanitizeAdConfig(raw) {
    raw = raw && typeof raw === 'object' ? raw : {};
    var slots = Array.isArray(raw.slots) ? raw.slots.slice(0, 6).map(function (s, idx) {
      s = s && typeof s === 'object' ? s : {};
      var url = String(s.enlace || '').trim();
      if (url && !/^https?:\/\//i.test(url)) url = '';
      return {
        id: String(s.id || ('slot_' + (idx + 1))).replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || ('slot_' + (idx + 1)),
        ubicacion: s.ubicacion === 'lateral_entorno_publico' ? 'lateral_entorno_publico' : 'pie_entorno_publico',
        titulo: String(s.titulo || 'Espacio publicitario').trim().slice(0, 120),
        anunciante: String(s.anunciante || '').trim().slice(0, 80),
        texto: String(s.texto || '').trim().slice(0, 260),
        enlace: url,
        activo: !!s.activo
      };
    }) : DEFAULT_AD_CONFIG.slots.slice();

    return {
      enabled_in_public_free: !!raw.enabled_in_public_free,
      // Proveedores publicitarios externos bloqueados por regla hasta autorización expresa
      external_providers_enabled: false,
      disclosure_label: String(raw.disclosure_label || DEFAULT_AD_CONFIG.disclosure_label).trim().slice(0, 160),
      policy: Object.assign({}, AD_POLICY_INVARIANTS),
      slots: slots
    };
  }

  function filterAdSlotsForRoute(adConfig, routeName, envId) {
    if (!adConfig || !adConfig.enabled_in_public_free) return [];
    if (envId !== 'public') return [];
    var r = String(routeName || 'inicio').toLowerCase().split('/')[0];
    if (AD_PROHIBITED_ROUTES.indexOf(r) >= 0) return [];
    return (Array.isArray(adConfig.slots) ? adConfig.slots : []).filter(function (s) { return s && s.activo; });
  }

  /* ---------- §8. Reglas epistémicas protegidas ---------- */
  var EPISTEMIC_LAYERS = [
    { id: 'hechos_oficiales', label: 'Hechos oficiales verificados', regla: 'Documentos primarios, boletines, actas y nóminas oficiales.' },
    { id: 'declaraciones_atribuidas', label: 'Declaraciones atribuidas', regla: 'Cita textual o atribución periodística con medio y fecha; no equivale a hecho oficial.' },
    { id: 'inferencias', label: 'Inferencias analíticas', regla: 'Cruces o deducciones explícitamente marcadas con sus límites metodológicos.' },
    { id: 'hipotesis', label: 'Hipótesis de investigación', regla: 'Líneas abiertas a validar sin presunción de culpabilidad.' },
    { id: 'contradicciones', label: 'Contradicciones detectadas', regla: 'Discrepancias entre fuentes, períodos o declaraciones sin ocultamiento.' },
    { id: 'datos_faltantes', label: 'Datos faltantes y brechas', regla: 'Declaración explícita de vacíos de cobertura o fuentes inaccesibles.' }
  ];

  var MODULE_CATALOG = [
    { id: 'inicio', nombre: 'Portada y panorama', entorno: 'public', nucleo_protegido: true },
    { id: 'briefing', nombre: 'Briefing temporal (6h)', entorno: 'public', nucleo_protegido: false },
    { id: 'resumen', nombre: 'Resumen temporal', entorno: 'public', nucleo_protegido: false },
    { id: 'mundo', nombre: 'Mundo (prensa internacional)', entorno: 'public', nucleo_protegido: false },
    { id: 'clasificacion', nombre: 'Clasificación universal NEWAR', entorno: 'public', nucleo_protegido: true },
    { id: 'personas', nombre: 'Personas y cargos', entorno: 'public', nucleo_protegido: true },
    { id: 'estadisticas', nombre: 'Motor estadístico', entorno: 'public', nucleo_protegido: true },
    { id: 'atlas', nombre: 'Atlas OSINT', entorno: 'public', nucleo_protegido: false },
    { id: 'licitaciones', nombre: 'Licitaciones y compras', entorno: 'public', nucleo_protegido: false },
    { id: 'elecciones', nombre: 'Elecciones y Centro Electoral Salta', entorno: 'public', nucleo_protegido: true },
    { id: 'mapa', nombre: 'Mapa territorial 60 municipios', entorno: 'public', nucleo_protegido: false },
    { id: 'workspace', nombre: 'Espacio de trabajo (Macro 09)', entorno: 'clientes', nucleo_protegido: false },
    { id: 'informes', nombre: 'Generador de informes', entorno: 'clientes', nucleo_protegido: false },
    { id: 'espacio-clientes', nombre: 'Espacios organizacionales aislados', entorno: 'clientes', nucleo_protegido: true },
    { id: 'owner', nombre: 'Consola NEWAR OWNER', entorno: 'owner', nucleo_protegido: true }
  ];

  return {
    ENVIRONMENTS: ENVIRONMENTS,
    ROLES: ROLES,
    COMMERCIAL_PLANS: COMMERCIAL_PLANS,
    AD_POLICY_INVARIANTS: AD_POLICY_INVARIANTS,
    AD_PROHIBITED_ROUTES: AD_PROHIBITED_ROUTES,
    DEFAULT_AD_CONFIG: DEFAULT_AD_CONFIG,
    EPISTEMIC_LAYERS: EPISTEMIC_LAYERS,
    MODULE_CATALOG: MODULE_CATALOG,
    hasPermission: hasPermission,
    canAccessEnvironment: canAccessEnvironment,
    getPlanById: getPlanById,
    validatePlanLimits: validatePlanLimits,
    sanitizeAdConfig: sanitizeAdConfig,
    filterAdSlotsForRoute: filterAdSlotsForRoute
  };
});
