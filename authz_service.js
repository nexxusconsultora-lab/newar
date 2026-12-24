/* ===== NEWAR · Motor Centralizado de Autorización, Planes y Entitlements =====
   Módulo Node.js nativo ($0 ARS, sin dependencias externas ni cobros activos).
   Garantiza:
   - Verificación SIEMPRE en servidor (denegar por defecto).
   - Separación estricta entre ROL (autoridad) y PLAN (capacidad comercial).
   - Un plan pago NUNCA eleva privilegios administrativos ni otorga acceso OWNER.
   - Aislamiento estricto multi-organización en cada lectura y mutación.
   - Política explícita ante vencimiento/impago/cancelación: nunca elimina datos del cliente.
   - Matriz editable de permisos y cuotas sobre capacidades REALES existentes. */
'use strict';

const COMMERCIAL_PLAN_IDS = ['ciudadano', 'professional', 'institutional', 'enterprise'];

const PLAN_ALIASES = {
  free: 'ciudadano',
  ciudadano: 'ciudadano',
  pro: 'professional',
  professional: 'professional',
  institucional: 'institutional',
  institutional: 'institutional',
  enterprise: 'enterprise'
};

const SUBSCRIPTION_STATUSES = ['pending', 'active', 'past_due', 'canceled', 'expired', 'suspended'];

const SUBSCRIPTION_POLICIES = {
  pending: {
    status: 'pending',
    label: 'Pendiente de habilitación',
    allow_read: true,
    allow_export: true,
    allow_write: false,
    preserves_data: true,
    summary: 'La organización fue registrada en estado pendiente y aún no tiene habilitada la escritura operativa. Los datos existentes se conservan y pueden consultarse/exportarse.'
  },
  active: {
    status: 'active',
    label: 'Activa',
    allow_read: true,
    allow_export: true,
    allow_write: true,
    preserves_data: true,
    summary: 'Acceso completo a las capacidades habilitadas por el plan dentro de las cuotas configuradas.'
  },
  past_due: {
    status: 'past_due',
    label: 'Impaga (solo lectura)',
    allow_read: true,
    allow_export: true,
    allow_write: false,
    preserves_data: true,
    summary: 'Se suspenden altas, modificaciones y nuevos integrantes hasta regularizar. Los datos se conservan intactos y la lectura/exportación siguen disponibles.'
  },
  canceled: {
    status: 'canceled',
    label: 'Cancelada (solo lectura)',
    allow_read: true,
    allow_export: true,
    allow_write: false,
    preserves_data: true,
    summary: 'La suscripción fue cancelada: no se permiten nuevas escrituras ni altas, pero los datos existentes permanecen protegidos y exportables.'
  },
  expired: {
    status: 'expired',
    label: 'Vencida (solo lectura)',
    allow_read: true,
    allow_export: true,
    allow_write: false,
    preserves_data: true,
    summary: 'Al vencer la suscripción se pasa a modo de preservación (solo lectura y exportación). Nunca se eliminan datos del cliente.'
  },
  suspended: {
    status: 'suspended',
    label: 'Suspendida (acceso operativo bloqueado)',
    allow_read: false,
    allow_export: true,
    allow_write: false,
    preserves_data: true,
    summary: 'Suscripción suspendida por OWNER: se bloquean lectura de espacio y escrituras. Los datos permanecen intactos y la exportación controlada sigue disponible.'
  }
};

/* Transiciones válidas de estado de suscripción (siempre auditadas con motivo por OWNER) */
const SUBSCRIPTION_TRANSITIONS = {
  pending: ['active', 'canceled', 'suspended'],
  active: ['past_due', 'canceled', 'expired', 'suspended'],
  past_due: ['active', 'canceled', 'expired', 'suspended'],
  expired: ['active', 'canceled', 'suspended'],
  canceled: ['pending', 'active', 'suspended'],
  suspended: ['pending', 'active', 'canceled', 'expired']
};

function canTransitionSubscriptionStatus(fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  const allowed = SUBSCRIPTION_TRANSITIONS[fromStatus];
  return Array.isArray(allowed) && allowed.includes(toStatus);
}

/* Capacidades REALES comprobadas en el servidor actual de NEWAR.
   owner_only=true -> jamás asignable a ningún plan comercial. */
const REAL_CAPABILITIES = [
  {
    id: 'public:read',
    nombre: 'Lectura pública del observatorio',
    categoria: 'Público / Gratuito',
    endpoints: ['GET /api/platform/status', 'NEWAR PUBLIC (estático)'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: false,
    owner_only: false,
    descripcion: 'Consulta abierta de datos públicos verificados y estado general sin sesión.'
  },
  {
    id: 'account:manage_own',
    nombre: 'Gestión de cuenta y sesión propia',
    categoria: 'Cuenta individual',
    endpoints: ['GET /api/auth/me', 'GET /api/auth/session', 'GET /api/auth/entitlements', 'POST /api/auth/identity/password', 'DELETE /api/auth/identity/:provider'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: false,
    owner_only: false,
    descripcion: 'Perfil propio, consulta de permisos efectivos y administración de métodos de ingreso.'
  },
  {
    id: 'org:workspace_read',
    nombre: 'Lectura de espacio organizacional propio',
    categoria: 'Espacio de organización',
    endpoints: ['GET /api/orgs/:orgId/workspace'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: true,
    owner_only: false,
    roles_permitidos: ['org_admin', 'analista', 'usuario'],
    descripcion: 'Visualizar dossiers, seguimientos, uso de cuotas y miembros de la propia organización.'
  },
  {
    id: 'org:dossiers_write',
    nombre: 'Crear y eliminar dossiers privados de organización',
    categoria: 'Espacio de organización',
    endpoints: ['POST /api/orgs/:orgId/dossiers', 'DELETE /api/orgs/:orgId/dossiers/:dossierId'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: true,
    owner_only: false,
    roles_permitidos: ['org_admin', 'analista'],
    descripcion: 'Alta y baja de dossiers privados en servidor dentro de la cuota de dossiers y almacenamiento.'
  },
  {
    id: 'org:follows_write',
    nombre: 'Crear seguimientos estratégicos privados',
    categoria: 'Espacio de organización',
    endpoints: ['POST /api/orgs/:orgId/follows'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: true,
    owner_only: false,
    roles_permitidos: ['org_admin', 'analista'],
    descripcion: 'Registro de seguimientos privados de actores u organismos dentro de la cuota del plan.'
  },
  {
    id: 'org:members_manage',
    nombre: 'Alta de integrantes de la organización',
    categoria: 'Administración de organización',
    endpoints: ['POST /api/orgs/:orgId/members'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: true,
    owner_only: false,
    roles_permitidos: ['org_admin'],
    descripcion: 'El administrador de organización puede dar de alta usuarios internos (nunca owner) hasta el tope de usuarios del plan.'
  },
  {
    id: 'org:export_json',
    nombre: 'Exportación JSON con integridad SHA-256',
    categoria: 'Portabilidad',
    endpoints: ['GET /api/orgs/:orgId/export'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: true,
    owner_only: false,
    roles_permitidos: ['org_admin', 'analista', 'usuario'],
    preserved_on_inactive: true,
    descripcion: 'Exporta los datos propios de la organización. Se preserva incluso en estados impaga/vencida/cancelada para no retener datos del cliente.'
  },
  {
    id: 'org:billing_read',
    nombre: 'Lectura de estado de facturación propio',
    categoria: 'Facturación de organización',
    endpoints: ['GET /api/orgs/:orgId/billing/status'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: false,
    owner_only: false,
    roles_permitidos: ['org_admin', 'analista'],
    preserved_on_inactive: true,
    descripcion: 'Consulta aislada del estado de suscripción y pagos de la propia organización.'
  },
  {
    id: 'org:billing_manage',
    nombre: 'Gestión de suscripción de la organización',
    categoria: 'Facturación de organización',
    endpoints: ['POST /api/orgs/:orgId/billing/subscriptions', 'POST /api/orgs/:orgId/billing/subscriptions/cancel', 'POST /api/orgs/:orgId/billing/reconcile'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: false,
    owner_only: false,
    roles_permitidos: ['org_admin'],
    preserved_on_inactive: true,
    descripcion: 'Crear intención pendiente, cancelar o reconciliar la suscripción de la propia organización (MP_ENV=disabled por defecto).'
  },
  {
    id: 'owner:global_control',
    nombre: 'Control global NEWAR OWNER',
    categoria: 'Gobernanza exclusiva',
    endpoints: ['/api/owner/*'],
    estado_implementacion: 'implementado_enforced',
    editable_en_plan: false,
    owner_only: true,
    roles_permitidos: ['owner'],
    descripcion: 'Consola global protegida y auditada. Fuera del catálogo comercial; ningún plan pago ni rol organizacional la habilita.'
  }
];

const CAPABILITY_BY_ID = new Map(REAL_CAPABILITIES.map((c) => [c.id, c]));

const DEFAULT_PLAN_ENTITLEMENTS = {
  ciudadano: {
    'public:read': true,
    'account:manage_own': true,
    'org:workspace_read': true,
    'org:dossiers_write': false,
    'org:follows_write': false,
    'org:members_manage': false,
    'org:export_json': false
  },
  professional: {
    'public:read': true,
    'account:manage_own': true,
    'org:workspace_read': true,
    'org:dossiers_write': true,
    'org:follows_write': true,
    'org:members_manage': true,
    'org:export_json': true
  },
  institutional: {
    'public:read': true,
    'account:manage_own': true,
    'org:workspace_read': true,
    'org:dossiers_write': true,
    'org:follows_write': true,
    'org:members_manage': true,
    'org:export_json': true
  },
  enterprise: {
    'public:read': true,
    'account:manage_own': true,
    'org:workspace_read': true,
    'org:dossiers_write': true,
    'org:follows_write': true,
    'org:members_manage': true,
    'org:export_json': true
  }
};

/* Transparencia: elementos mencionados en definiciones comerciales previas que TODAVÍA NO existen o NO tienen enforcement en servidor */
const UNIMPLEMENTED_ITEMS = [
  { id: 'consultas_estadisticas_dia', tipo: 'limite_conceptual', detalle: 'Definido en el catálogo histórico, pero aún no se contabiliza ni bloquea por día en servidor.' },
  { id: 'exportaciones_mes', tipo: 'limite_conceptual', detalle: 'Definido en el catálogo histórico, pero no existe contador mensual persistido para bloquear exportaciones.' },
  { id: 'flujos_workspace_dia', tipo: 'limite_conceptual', detalle: 'Definido en el catálogo histórico, pero el workspace guiado opera en el navegador sin contador diario en servidor.' },
  { id: 'personal_workspaces_api', tipo: 'modulo_no_expuesto', detalle: 'Se inicializa st.personal_workspaces[userId] al registrarse, pero no hay rutas /api/me/workspace para CRUD individual.' },
  { id: 'billing_and_payments', tipo: 'no_habilitado_presupuesto_0', detalle: 'Sin pasarela de pagos, facturación ni renovación automática (cobro_operativo: false, proveedores_pago: false, presupuesto $0 ARS).' },
  { id: 'pdf_and_executive_reports_server', tipo: 'no_implementado_en_servidor', detalle: 'La exportación verificada en servidor es JSON con SHA-256; PDF/Markdown/CSV son funciones del cliente/impresión.' }
];

const TAMPER_FIELDS_BODY_QUERY = [
  'plan', 'plan_id', 'planId', 'org_plan', 'orgPlan',
  'subscription_status', 'subscriptionStatus',
  'entitlements', 'global_role', 'globalRole', 'is_owner', 'isOwner',
  'amount', 'amount_ars', 'transaction_amount', 'price', 'importe',
  'currency', 'currency_id', 'paid_through', 'grace_until',
  'billing_ledger_seq', 'billing_source', 'mp_status', 'mp_status_detail',
  'effective_financial_state'
];

const TAMPER_HEADERS = ['x-plan', 'x-newar-plan', 'x-org-plan', 'x-role', 'x-entitlements'];
const TAMPER_COOKIE_NAMES = ['newar_plan', 'plan', 'org_plan', 'newar_role'];

function cleanStr(v, maxLen) {
  return String(v == null ? '' : v).trim().slice(0, maxLen || 200);
}

function normalizePlanId(raw, st) {
  const key = String(raw || '').trim().toLowerCase();
  if (!key) return null;
  if (key === 'owner') return null; // OWNER jamás es un plan comercial
  if (PLAN_ALIASES[key]) return PLAN_ALIASES[key];
  if (st && Array.isArray(st.plans) && st.plans.some((p) => p && String(p.id).toLowerCase() === key && String(p.id).toLowerCase() !== 'owner')) {
    return key;
  }
  return null;
}

function normalizeSubscriptionStatus(raw, options) {
  const opts = options || {};
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return opts.allowDefault ? 'pending' : null;
  }
  const key = String(raw).trim().toLowerCase();
  if (SUBSCRIPTION_STATUSES.includes(key)) return key;
  // Compatibilidad de lectura para registros históricos con "trial" -> fail-closed a "pending" (no otorga escritura paga sin aprobación)
  if (opts.legacyRead && key === 'trial') return 'pending';
  return opts.failClosed ? 'suspended' : null;
}

function getEffectiveEntitlements(planObj) {
  const pid = (planObj && normalizePlanId(planObj.id)) || 'ciudadano';
  const defaults = DEFAULT_PLAN_ENTITLEMENTS[pid] || DEFAULT_PLAN_ENTITLEMENTS.ciudadano;
  const raw = (planObj && planObj.entitlements && typeof planObj.entitlements === 'object' && !Array.isArray(planObj.entitlements))
    ? planObj.entitlements
    : {};
  const merged = {};
  for (const cap of REAL_CAPABILITIES) {
    if (cap.owner_only) continue; // Blindaje: nunca incluir owner:* en ningún plan
    if (!cap.editable_en_plan) {
      merged[cap.id] = true;
    } else if (typeof raw[cap.id] === 'boolean') {
      merged[cap.id] = raw[cap.id];
    } else {
      merged[cap.id] = !!defaults[cap.id];
    }
  }
  return merged;
}

function hydratePlans(plans) {
  if (!Array.isArray(plans)) return [];
  return plans.map((p) => {
    const pid = normalizePlanId(p && p.id) || String((p && p.id) || 'ciudadano');
    return Object.assign({}, p, {
      id: pid,
      etiqueta_display: pid === 'ciudadano' ? 'Free (Ciudadano)' : (p.nombre || pid),
      fuera_catalogo_owner: false,
      cobro_operativo: false,
      proveedores_pago: false,
      entitlements: getEffectiveEntitlements(p)
    });
  });
}

function getLivePlan(st, planId) {
  const pid = normalizePlanId(planId, st) || 'ciudadano';
  const list = (st && Array.isArray(st.plans)) ? st.plans : [];
  const found = list.find((p) => p && p.id === pid);
  if (!found) {
    return {
      id: pid,
      nombre: pid === 'ciudadano' ? 'Ciudadano' : pid,
      cantidad_usuarios: { min: 1, max: 1 },
      capacidad_almacenamiento: { storage_mb: 5, max_dossiers: 3, max_seguimientos: 5 },
      cobro_operativo: false,
      proveedores_pago: false,
      entitlements: Object.assign({}, DEFAULT_PLAN_ENTITLEMENTS[pid] || DEFAULT_PLAN_ENTITLEMENTS.ciudadano)
    };
  }
  return Object.assign({}, found, {
    cobro_operativo: false,
    proveedores_pago: false,
    entitlements: getEffectiveEntitlements(found)
  });
}

/* Validación de cuotas sobre el plan VIVO almacenado en st.plans (corrige uso de valores estáticos) */
function validateLivePlanLimits(planObj, counts) {
  const c = counts || {};
  const violations = [];
  const maxUsers = Number(planObj && planObj.cantidad_usuarios && planObj.cantidad_usuarios.max);
  const maxDossiers = Number(planObj && planObj.capacidad_almacenamiento && planObj.capacidad_almacenamiento.max_dossiers);
  const maxFollows = Number(planObj && planObj.capacidad_almacenamiento && planObj.capacidad_almacenamiento.max_seguimientos);
  const maxStorageMb = Number(planObj && planObj.capacidad_almacenamiento && planObj.capacidad_almacenamiento.storage_mb);

  if (c.users != null && Number.isFinite(maxUsers) && c.users > maxUsers) {
    violations.push('Límite de usuarios alcanzado para el plan ' + planObj.nombre + ' (máximo ' + maxUsers + ').');
  }
  if (c.dossiers != null && Number.isFinite(maxDossiers) && c.dossiers > maxDossiers) {
    violations.push('Límite de dossiers alcanzado para el plan ' + planObj.nombre + ' (máximo ' + maxDossiers + ').');
  }
  if (c.follows != null && Number.isFinite(maxFollows) && c.follows > maxFollows) {
    violations.push('Límite de seguimientos alcanzado para el plan ' + planObj.nombre + ' (máximo ' + maxFollows + ').');
  }
  if (c.storage_bytes != null && Number.isFinite(maxStorageMb)) {
    const maxBytes = maxStorageMb * 1024 * 1024;
    if (c.storage_bytes > maxBytes) {
      violations.push('Capacidad de almacenamiento alcanzada para el plan ' + planObj.nombre + ' (máximo ' + maxStorageMb + ' MB).');
    }
  }
  return { ok: violations.length === 0, violations, plan: planObj };
}

function parseCookiesSimple(header) {
  const out = {};
  if (!header || typeof header !== 'string') return out;
  const parts = header.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim().toLowerCase();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = v;
  }
  return out;
}

function detectPlanTampering(req, options) {
  const opts = options || {};
  const allowRoleField = !!opts.allowRoleField;
  const findings = [];

  if (req && req.query && typeof req.query === 'object') {
    for (const k of TAMPER_FIELDS_BODY_QUERY) {
      if (Object.prototype.hasOwnProperty.call(req.query, k)) {
        findings.push('query:' + k);
      }
    }
    if (Object.prototype.hasOwnProperty.call(req.query, 'role')) {
      findings.push('query:role');
    }
  }

  if (req && req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    for (const k of TAMPER_FIELDS_BODY_QUERY) {
      if (Object.prototype.hasOwnProperty.call(req.body, k)) {
        findings.push('body:' + k);
      }
    }
    if (!allowRoleField && Object.prototype.hasOwnProperty.call(req.body, 'role')) {
      findings.push('body:role');
    }
  }

  if (req && req.headers && typeof req.headers === 'object') {
    for (const h of TAMPER_HEADERS) {
      if (req.headers[h] !== undefined && String(req.headers[h]).trim() !== '') {
        findings.push('header:' + h);
      }
    }
  }

  const cookies = parseCookiesSimple(req && req.headers && req.headers.cookie);
  for (const cn of TAMPER_COOKIE_NAMES) {
    if (cookies[cn]) {
      findings.push('cookie:' + cn);
    }
  }

  return findings;
}

function getOrgSubscriptionStatus(org) {
  if (!org) return 'suspended';
  if (org.active === false) return 'suspended';
  if (org.subscription_status === undefined || org.subscription_status === null || String(org.subscription_status).trim() === '') {
    return 'active';
  }
  // Fail-closed: cualquier estado desconocido en disco jamás otorga acceso activo
  return normalizeSubscriptionStatus(org.subscription_status, { legacyRead: true, failClosed: true });
}

function isWriteCapability(capId) {
  return capId === 'org:dossiers_write' || capId === 'org:follows_write' || capId === 'org:members_manage';
}

function evaluateSubscriptionGate(cap, subPolicy, planHasEntitlement, options) {
  const opts = options || {};
  if (!cap) return { allowed: false, code: 'UNKNOWN_CAPABILITY' };
  const isWrite = isWriteCapability(cap.id);
  const isExport = cap.id === 'org:export_json';
  const isRead = cap.id === 'org:workspace_read';
  const isBillingRead = cap.id === 'org:billing_read';
  const isBillingManage = cap.id === 'org:billing_manage';

  if (isBillingRead) {
    return { allowed: true, code: opts.failClosed ? 'LEDGER_FAIL_CLOSED_READ' : 'OK' };
  }
  if (isBillingManage) {
    if (opts.failClosed) return { allowed: false, code: 'LEDGER_INTEGRITY_ERROR' };
    return { allowed: true, code: 'OK' };
  }
  if (isExport) {
    if (opts.failClosed) {
      return subPolicy.allow_export ? { allowed: true, code: 'DATA_PRESERVATION_OK' } : { allowed: false, code: 'LEDGER_INTEGRITY_ERROR' };
    }
    if (planHasEntitlement && subPolicy.allow_export) return { allowed: true, code: 'OK' };
    // Preservación garantizada: en estados inactivos con allow_export=true se permite exportar datos propios existentes
    if (!subPolicy.allow_write && subPolicy.allow_export && cap.preserved_on_inactive) {
      return { allowed: true, code: 'DATA_PRESERVATION_OK' };
    }
    return { allowed: false, code: subPolicy.allow_export ? 'PLAN_UPGRADE_REQUIRED' : 'SUBSCRIPTION_INACTIVE' };
  }
  if (opts.failClosed) {
    return { allowed: false, code: 'LEDGER_INTEGRITY_ERROR' };
  }
  if (isWrite) {
    if (!subPolicy.allow_write) return { allowed: false, code: 'SUBSCRIPTION_INACTIVE' };
    if (!planHasEntitlement) return { allowed: false, code: 'PLAN_UPGRADE_REQUIRED' };
    return { allowed: true, code: 'OK' };
  }
  if (isRead) {
    if (!subPolicy.allow_read) return { allowed: false, code: 'SUBSCRIPTION_INACTIVE' };
    if (!planHasEntitlement) return { allowed: false, code: 'PLAN_UPGRADE_REQUIRED' };
    return { allowed: true, code: 'OK' };
  }
  return { allowed: false, code: 'UNKNOWN_CAPABILITY' };
}

function createAuthzService(deps) {
  const { loadState, updateState, appendAudit, moduleCatalog, billingService, onReconcileBilling } = deps;

  function resolveAuthoritativeOrgState(st, org) {
    const fallbackPlanId = (org && org.plan) || 'ciudadano';
    const fallbackStatus = getOrgSubscriptionStatus(org);
    const fallbackPolicy = SUBSCRIPTION_POLICIES[fallbackStatus] || SUBSCRIPTION_POLICIES.suspended;

    if (!billingService || !org) {
      return {
        source: 'manual',
        failClosed: false,
        projectionStale: false,
        planId: fallbackPlanId,
        subStatus: fallbackStatus,
        subPolicy: fallbackPolicy,
        ledgerSeq: null
      };
    }

    const authBilling = billingService.getAuthoritativeOrgBilling(org.id, st);
    if (!authBilling.ok) {
      return {
        source: 'ledger_fail_closed',
        failClosed: true,
        code: authBilling.code || 'LEDGER_INTEGRITY_ERROR',
        error: authBilling.error || 'El libro financiero no pudo verificarse.',
        projectionStale: false,
        planId: 'ciudadano',
        subStatus: 'suspended',
        subPolicy: {
          status: 'suspended',
          label: 'Integridad financiera comprometida (fail-closed)',
          allow_read: false,
          allow_export: true,
          allow_write: false,
          preserves_data: true,
          summary: 'El libro financiero no superó la verificación de integridad. Privilegios pagos bloqueados y datos preservados para exportación.'
        },
        ledgerSeq: null
      };
    }

    if (authBilling.has_mp_subscription) {
      if (authBilling.projection_stale && typeof onReconcileBilling === 'function') {
        try { onReconcileBilling(org.id); } catch (_) {}
      }
      const proj = authBilling.projection;
      if (!proj.has_committed_mp_state) {
        return {
          source: 'manual_with_pending_mp',
          failClosed: false,
          projectionStale: !!authBilling.projection_stale,
          planId: fallbackPlanId,
          subStatus: fallbackStatus,
          subPolicy: fallbackPolicy,
          ledgerSeq: authBilling.ledger_seq,
          pendingSubscriptionId: proj.subscription_id
        };
      }
      const basePolicy = SUBSCRIPTION_POLICIES[proj.subscription_status] || SUBSCRIPTION_POLICIES.suspended;
      return {
        source: 'mercadopago_preapproval',
        failClosed: false,
        projectionStale: !!authBilling.projection_stale,
        planId: proj.plan_id,
        subStatus: proj.subscription_status,
        subPolicy: Object.assign({}, basePolicy, {
          allow_read: !!proj.allow_read,
          allow_export: !!proj.allow_export,
          allow_write: !!proj.allow_write,
          preserves_data: true
        }),
        ledgerSeq: authBilling.ledger_seq,
        paidThrough: proj.paid_through,
        graceUntil: proj.grace_until,
        pendingReview: !!proj.pending_review,
        accessReviewRequired: !!proj.access_review_required
      };
    }

    // Si platform_state afirma provenir de Mercado Pago pero el libro no tiene registro comprometido -> fail-closed
    if (org.billing_source === 'mercadopago_preapproval') {
      return {
        source: 'ledger_missing_for_mp_org',
        failClosed: true,
        code: 'LEDGER_INTEGRITY_ERROR',
        error: 'La organización referencia una suscripción Mercado Pago inexistente en el libro financiero.',
        projectionStale: false,
        planId: 'ciudadano',
        subStatus: 'suspended',
        subPolicy: {
          status: 'suspended',
          label: 'Registro financiero ausente (fail-closed)',
          allow_read: false,
          allow_export: true,
          allow_write: false,
          preserves_data: true,
          summary: 'No existe respaldo en el libro financiero para los privilegios pagos indicados. Datos preservados y exportables.'
        },
        ledgerSeq: authBilling.ledger_seq || null
      };
    }

    return {
      source: 'manual',
      failClosed: false,
      projectionStale: false,
      planId: fallbackPlanId,
      subStatus: fallbackStatus,
      subPolicy: fallbackPolicy,
      ledgerSeq: authBilling.ledger_seq || null
    };
  }

  function logDenied(req, action, detail, extra) {
    try {
      updateState((st) => {
        appendAudit(st, Object.assign({
          action,
          actor_id: (req && req.auth && req.auth.userId) || 'anon',
          actor_role: (req && req.auth && req.auth.role) || 'public',
          org_id: (req && req.auth && req.auth.orgId) || null,
          status: 'denied',
          detail: cleanStr(detail, 260)
        }, extra || {}));
      });
    } catch (_) {
      // No bloquear la respuesta de denegación por error de logging
    }
  }

  /* Evaluador central — deniega por defecto */
  function evaluateAccess(st, auth, spec) {
    const s = spec || {};
    const capId = s.capability;
    const cap = CAPABILITY_BY_ID.get(capId);
    if (!cap) {
      return { allowed: false, status: 403, code: 'UNKNOWN_CAPABILITY', error: 'Permiso no reconocido (denegado por defecto).' };
    }

    if (capId === 'public:read') {
      return { allowed: true, status: 200, code: 'OK', capability: capId };
    }

    if (!auth || !auth.userId) {
      return { allowed: false, status: 401, code: 'AUTH_REQUIRED', error: 'Autenticación requerida o sesión expirada.' };
    }

    // OWNER global: único autorizado para owner:* (requiere MFA salvo rutas de enrolamiento/estado controladas por requireOwnerMfa)
    if (cap.owner_only) {
      if (auth.role === 'owner') {
        if (!s.allowPreMfaOwner && auth.mfaVerified !== true) {
          return {
            allowed: false,
            status: 403,
            code: 'MFA_VERIFICATION_REQUIRED',
            auditAction: 'authz_owner_mfa_required',
            error: 'Esta sesión privilegiada requiere verificación MFA activa.'
          };
        }
        return { allowed: true, status: 200, code: 'OWNER_OK', capability: capId };
      }
      return {
        allowed: false,
        status: 403,
        code: 'OWNER_ONLY',
        auditAction: 'authz_owner_denied',
        error: 'Acceso restringido exclusivamente a NEWAR OWNER.'
      };
    }

    if (capId === 'account:manage_own') {
      return { allowed: true, status: 200, code: 'OK', capability: capId };
    }

    // Capacidades organizacionales
    const targetOrgId = s.orgId || null;
    if (!targetOrgId) {
      return {
        allowed: false,
        status: 403,
        code: 'ORG_SCOPE_REQUIRED',
        auditAction: 'authz_org_scope_denied',
        error: 'Esta acción requiere pertenecer a una organización autorizada.'
      };
    }

    const org = (st && Array.isArray(st.orgs)) ? st.orgs.find((o) => o.id === targetOrgId) : null;
    const isOwner = auth.role === 'owner';
    if (isOwner && auth.mfaVerified !== true) {
      return {
        allowed: false,
        status: 403,
        code: 'MFA_VERIFICATION_REQUIRED',
        auditAction: 'authz_owner_mfa_required',
        error: 'Completá la verificación MFA de OWNER antes de acceder a datos de organizaciones.'
      };
    }

    // Aislamiento estricto multi-organización (incluso antes de evaluar plan)
    if (!isOwner && auth.orgId !== targetOrgId) {
      return {
        allowed: false,
        status: 403,
        code: 'CROSS_ORG_DENIED',
        auditAction: 'authz_cross_org_denied',
        error: 'Acceso denegado: aislamiento estricto entre organizaciones.'
      };
    }

    // Verificación de rol (el plan jamás eleva roles administrativos)
    const allowedRoles = Array.isArray(s.allowedRoles) ? s.allowedRoles : (cap.roles_permitidos || []);
    if (!isOwner && !allowedRoles.includes(auth.role)) {
      return {
        allowed: false,
        status: 403,
        code: 'ROLE_DENIED',
        auditAction: 'authz_role_denied',
        error: 'Tu rol (' + auth.role + ') no tiene permiso para esta operación.'
      };
    }

    if (!org) {
      return { allowed: false, status: 404, code: 'ORG_NOT_FOUND', error: 'Organización no encontrada.' };
    }

    // Si es OWNER global, bypass del gate comercial pero respeta existencia de la org
    if (isOwner) {
      const ownerPlan = getLivePlan(st, org.plan);
      return { allowed: true, status: 200, code: 'OWNER_OK', org, plan: ownerPlan, subscription_status: getOrgSubscriptionStatus(org), capability: capId };
    }

    // Resolución autoritativa de plan/estado (si existe integración con libro financiero, no confía ciegamente en org.*)
    const billingAuth = resolveAuthoritativeOrgState(st, org);
    const subStatus = billingAuth.subStatus;
    const subPolicy = billingAuth.subPolicy;
    const plan = getLivePlan(st, billingAuth.planId);
    const hasEntitlement = !!(plan.entitlements && plan.entitlements[capId]);
    const gate = evaluateSubscriptionGate(cap, subPolicy, hasEntitlement, { failClosed: billingAuth.failClosed });

    if (!gate.allowed) {
      if (gate.code === 'LEDGER_INTEGRITY_ERROR') {
        return {
          allowed: false,
          status: 403,
          code: 'LEDGER_INTEGRITY_ERROR',
          auditAction: 'authz_ledger_fail_closed',
          subscription_status: subStatus,
          policy: subPolicy.summary,
          fail_closed: true,
          preserves_data: true,
          allow_read: false,
          allow_export: true,
          allow_write: false,
          error: billingAuth.error || subPolicy.summary
        };
      }
      if (gate.code === 'SUBSCRIPTION_INACTIVE') {
        return {
          allowed: false,
          status: 403,
          code: 'SUBSCRIPTION_INACTIVE',
          auditAction: 'authz_subscription_blocked',
          subscription_status: subStatus,
          policy: subPolicy.summary,
          preserves_data: true,
          error: 'Tu suscripción está en estado "' + subPolicy.label + '". ' + subPolicy.summary
        };
      }
      return {
        allowed: false,
        status: 403,
        code: 'PLAN_UPGRADE_REQUIRED',
        auditAction: 'authz_plan_denied',
        plan_id: plan.id,
        plan_nombre: plan.nombre,
        capability: capId,
        error: 'La función "' + cap.nombre + '" no está habilitada para el plan ' + plan.nombre + ' (' + plan.id + ').'
      };
    }

    return {
      allowed: true,
      status: 200,
      code: gate.code,
      org,
      plan,
      subscription_status: subStatus,
      billing_source: billingAuth.source,
      billing_ledger_seq: billingAuth.ledgerSeq,
      fail_closed: billingAuth.failClosed,
      policy: subPolicy.summary,
      capability: capId
    };
  }

  /* Middleware: rechaza intentos de manipulación de plan/rol/suscripción desde cliente no-OWNER */
  function rejectClientPlanTampering(options) {
    return (req, res, next) => {
      if (req.auth && req.auth.role === 'owner' && req.auth.mfaVerified === true) return next();
      const findings = detectPlanTampering(req, options);
      if (findings.length > 0) {
        logDenied(req, 'authz_plan_tamper_denied', 'Intento de manipular plan/rol/suscripción: ' + findings.join(', '));
        return res.status(403).json({
          ok: false,
          code: 'PLAN_TAMPER_FORBIDDEN',
          error: 'No está permitido modificar plan, suscripción, permisos o rol desde el cliente.'
        });
      }
      next();
    };
  }

  function requireOwnerProtected() {
    return (req, res, next) => {
      const decision = evaluateAccess(null, req.auth, { capability: 'owner:global_control', allowPreMfaOwner: true });
      if (!decision.allowed) {
        if (decision.auditAction) {
          logDenied(req, decision.auditAction, 'Intento bloqueado a ruta exclusiva OWNER: ' + req.method + ' ' + req.path);
        }
        return res.status(decision.status).json({ ok: false, code: decision.code, error: decision.error });
      }
      next();
    };
  }

  function requireOrgEntitlement(capability, allowedRoles) {
    return (req, res, next) => {
      const st = loadState();
      const decision = evaluateAccess(st, req.auth, {
        capability,
        orgId: req.params.orgId,
        allowedRoles
      });
      if (!decision.allowed) {
        if (decision.auditAction) {
          logDenied(req, decision.auditAction, 'Bloqueado (' + decision.code + ') en ' + req.method + ' ' + req.path + ' [org=' + req.params.orgId + ']');
        }
        const payload = { ok: false, code: decision.code, error: decision.error };
        if (decision.subscription_status) payload.subscription_status = decision.subscription_status;
        if (decision.policy) payload.policy = decision.policy;
        if (decision.preserves_data) payload.preserves_data = true;
        if (decision.plan_id) payload.plan_id = decision.plan_id;
        return res.status(decision.status).json(payload);
      }
      req.authz = decision;
      next();
    };
  }

  /* Calcula el resumen efectivo de permisos del usuario autenticado */
  function buildUserEntitlementsSummary(st, auth) {
    if (!auth || !auth.userId) return null;
    if (auth.role === 'owner') {
      return {
        role: 'owner',
        scope: 'global',
        is_owner: true,
        plan: null,
        note: 'OWNER global está fuera del catálogo comercial.',
        subscription_status: 'owner_global',
        entitlements: {
          'public:read': true,
          'account:manage_own': true,
          'org:workspace_read': true,
          'org:dossiers_write': true,
          'org:follows_write': true,
          'org:members_manage': true,
          'org:export_json': true,
          'owner:global_control': true
        }
      };
    }

    if (auth.orgId) {
      const org = (st.orgs || []).find((o) => o.id === auth.orgId);
      const billingAuth = resolveAuthoritativeOrgState(st, org);
      const plan = getLivePlan(st, billingAuth.planId);
      const subStatus = billingAuth.subStatus;
      const subPolicy = billingAuth.subPolicy;
      const effective = {};
      for (const cap of REAL_CAPABILITIES) {
        if (cap.owner_only) {
          effective[cap.id] = false;
        } else if (cap.id === 'public:read' || cap.id === 'account:manage_own') {
          effective[cap.id] = true;
        } else {
          const roleOk = !Array.isArray(cap.roles_permitidos) || cap.roles_permitidos.includes(auth.role);
          const gate = evaluateSubscriptionGate(cap, subPolicy, !!plan.entitlements[cap.id], { failClosed: billingAuth.failClosed });
          effective[cap.id] = roleOk && gate.allowed;
        }
      }
      return {
        role: auth.role,
        scope: 'organization',
        is_owner: false,
        org_id: auth.orgId,
        org_name: org ? org.nombre : null,
        billing_source: billingAuth.source,
        billing_ledger_seq: billingAuth.ledgerSeq,
        fail_closed: billingAuth.failClosed,
        plan: {
          id: plan.id,
          nombre: plan.nombre,
          etiqueta_display: plan.id === 'ciudadano' ? 'Free (Ciudadano)' : plan.nombre,
          cantidad_usuarios: plan.cantidad_usuarios,
          capacidad_almacenamiento: plan.capacidad_almacenamiento
        },
        subscription_status: subStatus,
        subscription_policy: subPolicy,
        entitlements: effective
      };
    }

    // Usuario individual (sin organización) -> plan ciudadano / Free
    const indUser = (st.individual_users || []).find((u) => u.id === auth.userId);
    const plan = getLivePlan(st, (indUser && indUser.plan) || 'ciudadano');
    const indSubStatus = (indUser && indUser.subscription_status)
      ? normalizeSubscriptionStatus(indUser.subscription_status, { legacyRead: true, failClosed: true })
      : 'active';
    const effective = {};
    for (const cap of REAL_CAPABILITIES) {
      effective[cap.id] = (cap.id === 'public:read' || cap.id === 'account:manage_own');
    }
    return {
      role: 'member',
      scope: 'individual',
      is_owner: false,
      org_id: null,
      plan: {
        id: plan.id,
        nombre: plan.nombre,
        etiqueta_display: plan.id === 'ciudadano' ? 'Free (Ciudadano)' : plan.nombre,
        cantidad_usuarios: plan.cantidad_usuarios,
        capacidad_almacenamiento: plan.capacidad_almacenamiento
      },
      subscription_status: indSubStatus,
      subscription_policy: SUBSCRIPTION_POLICIES[indSubStatus] || SUBSCRIPTION_POLICIES.suspended,
      entitlements: effective
    };
  }

  /* Validador seguro para edición del catálogo de planes por OWNER */
  function validatePlanEdit(st, body) {
    const b = body || {};
    const rawPlanId = cleanStr(b.plan_id || b.id || '', 40).toLowerCase();
    if (rawPlanId === 'owner') {
      return { ok: false, status: 400, error: 'OWNER está fuera del catálogo comercial y no puede editarse como plan.' };
    }
    const planId = normalizePlanId(rawPlanId, st);
    if (!planId) {
      return { ok: false, status: 404, error: 'Plan comercial no encontrado.' };
    }
    const plan = (st.plans || []).find((p) => p.id === planId);
    if (!plan) {
      return { ok: false, status: 404, error: 'Plan comercial no encontrado.' };
    }

    const motivo = cleanStr(b.motivo || b.reason || '', 260);
    if (motivo.length < 4) {
      return { ok: false, status: 400, error: 'Debés indicar un motivo (mínimo 4 caracteres) para modificar un plan comercial.' };
    }

    const changes = {};
    if (b.max_users != null && b.max_users !== '') {
      const n = Math.floor(Number(b.max_users));
      if (!Number.isFinite(n) || n < 1 || n > 1000) {
        return { ok: false, status: 400, error: 'max_users debe estar entre 1 y 1000.' };
      }
      changes.max_users = n;
    }
    if (b.max_dossiers != null && b.max_dossiers !== '') {
      const n = Math.floor(Number(b.max_dossiers));
      if (!Number.isFinite(n) || n < 1 || n > 50000) {
        return { ok: false, status: 400, error: 'max_dossiers debe estar entre 1 y 50000.' };
      }
      changes.max_dossiers = n;
    }
    if (b.max_seguimientos != null && b.max_seguimientos !== '') {
      const n = Math.floor(Number(b.max_seguimientos));
      if (!Number.isFinite(n) || n < 1 || n > 20000) {
        return { ok: false, status: 400, error: 'max_seguimientos debe estar entre 1 y 20000.' };
      }
      changes.max_seguimientos = n;
    }
    if (b.storage_mb != null && b.storage_mb !== '') {
      const n = Math.floor(Number(b.storage_mb));
      if (!Number.isFinite(n) || n < 1 || n > 10000) {
        return { ok: false, status: 400, error: 'storage_mb debe estar entre 1 y 10000.' };
      }
      changes.storage_mb = n;
    }

    let nextEntitlements = null;
    if (b.entitlements !== undefined) {
      if (!b.entitlements || typeof b.entitlements !== 'object' || Array.isArray(b.entitlements)) {
        return { ok: false, status: 400, error: 'entitlements debe ser un objeto clave -> booleano.' };
      }
      nextEntitlements = getEffectiveEntitlements(plan);
      for (const [k, v] of Object.entries(b.entitlements)) {
        if (k.startsWith('owner:')) {
          return { ok: false, status: 403, error: 'Prohibido otorgar permisos OWNER (' + k + ') a un plan comercial.' };
        }
        const cap = CAPABILITY_BY_ID.get(k);
        if (!cap) {
          return { ok: false, status: 400, error: 'Capacidad desconocida: ' + k };
        }
        if (cap.editable_en_plan) {
          nextEntitlements[k] = !!v;
        }
      }
      changes.entitlements = nextEntitlements;
    }

    return { ok: true, plan, planId, motivo, changes };
  }

  function buildCatalogInventory(st) {
    return {
      commercial_plan_ids: COMMERCIAL_PLAN_IDS,
      owner_outside_catalog: true,
      billing_enabled: false,
      plans: hydratePlans(st && st.plans ? st.plans : []),
      capabilities: REAL_CAPABILITIES,
      subscription_policies: SUBSCRIPTION_POLICIES,
      subscription_transitions: SUBSCRIPTION_TRANSITIONS,
      modules: Array.isArray(moduleCatalog) ? moduleCatalog : [],
      unimplemented_items: UNIMPLEMENTED_ITEMS,
      edit_instructions: {
        via_ui: 'NEWAR OWNER (#/owner) → pestaña "Planes y Publicidad" → editar cuotas y matriz de permisos con motivo obligatorio.',
        via_api: 'PUT /api/owner/plans (requiere sesión OWNER, X-CSRF-Token si usa cookie, y campo "motivo").',
        persistence: 'Se guarda en .newar-store/platform_state.json y se aplica de inmediato en cada consulta/mutación del servidor.'
      }
    };
  }

  function validatePlanCreate(st, body) {
    const b = body || {};
    const rawId = cleanStr(b.id || b.plan_id || '', 40).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
    const nombre = cleanStr(b.nombre || '', 60);
    const motivo = cleanStr(b.motivo || b.reason || '', 260);
    if (!rawId || rawId.length < 2) {
      return { ok: false, status: 400, error: 'Indicá un identificador de plan válido (mínimo 2 caracteres).' };
    }
    if (rawId === 'owner' || rawId === 'public' || rawId === 'admin' || rawId === 'superadmin') {
      return { ok: false, status: 403, error: 'El identificador "' + rawId + '" está reservado y no puede usarse como plan comercial.' };
    }
    if (!nombre) {
      return { ok: false, status: 400, error: 'Indicá un nombre para el plan comercial.' };
    }
    if (motivo.length < 4) {
      return { ok: false, status: 400, error: 'Debés indicar un motivo (mínimo 4 caracteres) para crear un plan comercial.' };
    }
    if ((st.plans || []).some((p) => p && String(p.id).toLowerCase() === rawId)) {
      return { ok: false, status: 409, error: 'Ya existe un plan comercial con el identificador "' + rawId + '".' };
    }

    const maxUsers = Math.floor(Number(b.max_users != null ? b.max_users : 5));
    const maxDossiers = Math.floor(Number(b.max_dossiers != null ? b.max_dossiers : 20));
    const maxFollows = Math.floor(Number(b.max_seguimientos != null ? b.max_seguimientos : 20));
    const storageMb = Math.floor(Number(b.storage_mb != null ? b.storage_mb : 25));
    if (!Number.isFinite(maxUsers) || maxUsers < 1 || maxUsers > 1000) return { ok: false, status: 400, error: 'max_users debe estar entre 1 y 1000.' };
    if (!Number.isFinite(maxDossiers) || maxDossiers < 1 || maxDossiers > 50000) return { ok: false, status: 400, error: 'max_dossiers debe estar entre 1 y 50000.' };
    if (!Number.isFinite(maxFollows) || maxFollows < 1 || maxFollows > 20000) return { ok: false, status: 400, error: 'max_seguimientos debe estar entre 1 y 20000.' };
    if (!Number.isFinite(storageMb) || storageMb < 1 || storageMb > 10000) return { ok: false, status: 400, error: 'storage_mb debe estar entre 1 y 10000.' };

    const entitlements = Object.assign({}, DEFAULT_PLAN_ENTITLEMENTS.ciudadano);
    if (b.entitlements && typeof b.entitlements === 'object' && !Array.isArray(b.entitlements)) {
      for (const [k, v] of Object.entries(b.entitlements)) {
        if (k.startsWith('owner:')) {
          return { ok: false, status: 403, error: 'Prohibido otorgar permisos OWNER (' + k + ') a un plan comercial.' };
        }
        const cap = CAPABILITY_BY_ID.get(k);
        if (!cap) return { ok: false, status: 400, error: 'Capacidad desconocida: ' + k };
        if (cap.editable_en_plan) entitlements[k] = !!v;
      }
    }

    const plan = {
      id: rawId,
      nombre,
      descripcion: cleanStr(b.descripcion || 'Plan comercial personalizado (sin cobro activo).', 200),
      cantidad_usuarios: { min: 1, max: maxUsers },
      capacidad_almacenamiento: { storage_mb: storageMb, max_dossiers: maxDossiers, max_seguimientos: maxFollows },
      cobro_operativo: false,
      proveedores_pago: false,
      entitlements,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      custom: true
    };
    return { ok: true, plan, motivo };
  }

  return {
    COMMERCIAL_PLAN_IDS,
    SUBSCRIPTION_STATUSES,
    SUBSCRIPTION_POLICIES,
    SUBSCRIPTION_TRANSITIONS,
    REAL_CAPABILITIES,
    UNIMPLEMENTED_ITEMS,
    normalizePlanId,
    normalizeSubscriptionStatus,
    canTransitionSubscriptionStatus,
    getEffectiveEntitlements,
    hydratePlans,
    getLivePlan,
    validateLivePlanLimits,
    detectPlanTampering,
    evaluateAccess,
    rejectClientPlanTampering,
    requireOwnerProtected,
    requireOrgEntitlement,
    buildUserEntitlementsSummary,
    validatePlanEdit,
    validatePlanCreate,
    buildCatalogInventory,
    resolveAuthoritativeOrgState
  };
}

module.exports = {
  createAuthzService,
  COMMERCIAL_PLAN_IDS,
  SUBSCRIPTION_STATUSES,
  SUBSCRIPTION_POLICIES,
  SUBSCRIPTION_TRANSITIONS,
  REAL_CAPABILITIES,
  UNIMPLEMENTED_ITEMS,
  normalizePlanId,
  normalizeSubscriptionStatus,
  canTransitionSubscriptionStatus,
  getEffectiveEntitlements,
  hydratePlans,
  validateLivePlanLimits
};
