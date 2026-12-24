/* ===== NEWAR · Planes, Comparación y Recorrido de Contratación (#/planes) =====
   Cumple CSP estricta ('self', sin handlers inline), escaping XSS, cero localStorage/sessionStorage
   y cero lógica financiera en cliente: tarifas, estados y acceso provienen exclusivamente del servidor. */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined') return;

  const Q = (s) => document.querySelector(s);
  const QA = (s) => Array.from(document.querySelectorAll(s));
  const hEsc = (s) => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Estado estrictamente en memoria de la pestaña */
  const STATE = {
    loaded: false,
    loading: false,
    cycle: 'monthly', // 'monthly' | 'annual'
    plans: [],
    billing: null,
    user: null,
    entitlements: null,
    orgBilling: null,
    csrfToken: '',
    busyPlan: '',
    msg: '',
    err: '',
    intentNotice: null,
    returnParam: ''
  };

  function clearSessionMemory() {
    STATE.user = null;
    STATE.entitlements = null;
    STATE.orgBilling = null;
    STATE.csrfToken = '';
    STATE.intentNotice = null;
    STATE.busyPlan = '';
  }

  window.addEventListener('newar-auth-changed', (ev) => {
    const d = (ev && ev.detail) || {};
    if (!d.user || d.logout) {
      clearSessionMemory();
    } else {
      STATE.user = d.user;
      if (d.csrfToken) STATE.csrfToken = d.csrfToken;
    }
    if (Q('#pl-root')) {
      loadPlansState().then(renderCurrentPlansMount);
    }
  });

  /* Estilos coherentes con el sistema institucional NEWAR (#14243B, #F36B21, #FFFFFF, #17191D) */
  if (!Q('#newar-plans-css')) {
    const st = document.createElement('style');
    st.id = 'newar-plans-css';
    st.textContent = `
nav .tabs a[href="#/planes"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Crect x='3' y='4' width='18' height='16' rx='2'/%3E%3Cpath d='M3 10h18M9 10v10'/%3E%3C/svg%3E")}
.pl-wrap{max-width:1120px;margin:.4rem auto 2.5rem}
.pl-hero{background:var(--raised);border:1px solid var(--line);border-top:3px solid var(--clay);border-radius:16px;padding:1.25rem 1.45rem;margin-bottom:1rem}
.pl-kicker{font-size:.76rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--claytx,var(--clay))}
.pl-hero h2{margin:.25rem 0 .4rem;font:800 1.42rem/1.18 Inter,system-ui,sans-serif;letter-spacing:-.015em;text-wrap:balance}
.pl-lede{margin:0;color:var(--soft);font-size:.92rem;line-height:1.5;max-width:68ch}
.pl-hero-actions{display:flex;flex-wrap:wrap;gap:.55rem;align-items:center;justify-content:space-between;margin-top:1rem;padding-top:.85rem;border-top:1px solid var(--line)}
.pl-steps{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:.55rem;margin:0 0 1rem}
.pl-step{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:.65rem .7rem}
.pl-step-n{display:block;font-size:.72rem;font-weight:700;color:var(--claytx,var(--clay));font-variant-numeric:tabular-nums;margin-bottom:.18rem}
.pl-step-t{display:block;font-size:.82rem;font-weight:700;color:var(--ink);line-height:1.25}
.pl-step-d{display:block;font-size:.75rem;color:var(--soft);line-height:1.35;margin-top:.16rem}
.pl-cycle{display:inline-flex;border:1px solid var(--line);border-radius:10px;background:var(--paper);padding:.2rem;gap:.2rem}
.pl-cycle button{font:inherit;font-size:.84rem;font-weight:600;padding:.4rem .88rem;border:0;border-radius:8px;background:transparent;color:var(--ink);cursor:pointer;min-height:36px}
.pl-cycle button[aria-pressed="true"]{background:var(--clay);color:var(--onclay);font-weight:700}
.pl-cycle button:focus-visible,.pl-btn:focus-visible,.pl-link:focus-visible{outline:2px solid var(--clay);outline-offset:2px}
.pl-notice{border:1px solid var(--line);border-radius:12px;padding:.78rem .95rem;margin:0 0 .9rem;font-size:.86rem;line-height:1.48;background:var(--raised);color:var(--ink)}
.pl-notice.warn{border-color:var(--clay)}
.pl-notice.ok{border-color:var(--pos);color:var(--postx,var(--ink))}
.pl-notice.err{border-color:var(--neg);color:var(--negtx,var(--ink))}
.pl-intent-card{border:1px solid var(--clay);border-radius:14px;padding:1rem 1.15rem;margin:0 0 1rem;background:var(--raised);display:grid;gap:.55rem}
.pl-intent-card h3{margin:0;font:800 1.02rem/1.25 Inter,system-ui,sans-serif}
.pl-intent-meta{display:flex;flex-wrap:wrap;gap:.4rem .8rem;font-size:.83rem;color:var(--soft);font-variant-numeric:tabular-nums}
.pl-intent-meta b{color:var(--ink)}
.pl-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,235px),1fr));gap:.9rem;margin:0 0 1.15rem;align-items:stretch}
.pl-card{display:flex;flex-direction:column;background:var(--raised);border:1px solid var(--line);border-radius:16px;padding:1.15rem 1.2rem;min-width:0}
.pl-card.is-current{border-color:var(--clay)}
.pl-card-head{display:flex;justify-content:space-between;align-items:baseline;gap:.45rem;margin-bottom:.35rem}
.pl-card h3{margin:0;font:800 1.1rem/1.2 Inter,system-ui,sans-serif}
.pl-status-txt{font-size:.76rem;font-weight:700;color:var(--soft);white-space:nowrap}
.pl-status-txt.ok{color:var(--postx,var(--pos))}
.pl-status-txt.warn{color:var(--claytx,var(--clay))}
.pl-price-box{padding:.75rem 0;margin:.35rem 0 .65rem;border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.pl-price{font:800 1.38rem/1.15 Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums;color:var(--ink)}
.pl-price.tbd{font-size:1.12rem;color:var(--soft)}
.pl-price-meta{display:block;font-size:.78rem;color:var(--soft);margin-top:.2rem;font-variant-numeric:tabular-nums}
.pl-aud{font-size:.82rem;color:var(--soft);line-height:1.42;margin:0 0 .7rem}
.pl-specs{list-style:none;margin:0 0 .95rem;padding:0;display:grid;gap:.38rem;font-size:.82rem;color:var(--ink)}
.pl-specs li{display:flex;justify-content:space-between;gap:.55rem;padding-bottom:.32rem;border-bottom:1px solid var(--line)}
.pl-specs li:last-child{border-bottom:0;padding-bottom:0}
.pl-specs b{font-variant-numeric:tabular-nums;white-space:nowrap}
.pl-card-foot{margin-top:auto;display:grid;gap:.45rem}
.pl-btn{font:inherit;font-size:.86rem;font-weight:650;padding:.56rem .9rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:.45rem;text-decoration:none;text-align:center;min-height:40px}
.pl-btn:hover:not(:disabled){border-color:var(--clay);background:var(--hov,var(--raised))}
.pl-btn.primary{background:var(--clay);border-color:var(--clay);color:var(--onclay);font-weight:700}
.pl-btn:disabled{opacity:.58;cursor:not-allowed}
.pl-helper{margin:0;font-size:.76rem;color:var(--soft);line-height:1.38}
.pl-section{background:var(--raised);border:1px solid var(--line);border-radius:16px;padding:1.15rem 1.25rem;margin-bottom:1rem}
.pl-section h3{margin:0 0 .35rem;font:800 1.08rem/1.25 Inter,system-ui,sans-serif}
.pl-sub{margin:0 0 .85rem;font-size:.84rem;color:var(--soft);line-height:1.45}
.pl-tbl-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:12px;background:var(--paper)}
.pl-tbl{width:100%;border-collapse:collapse;font-size:.82rem;min-width:680px}
.pl-tbl th,.pl-tbl td{padding:.62rem .72rem;border-bottom:1px solid var(--line);text-align:left;vertical-align:top;line-height:1.4}
.pl-tbl thead th{font-size:.76rem;text-transform:uppercase;letter-spacing:.04em;color:var(--soft);background:var(--raised);font-weight:700}
.pl-tbl tbody tr:last-child td{border-bottom:0}
.pl-num{font-variant-numeric:tabular-nums;white-space:nowrap}
.pl-two{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:.9rem}
.pl-state-list{list-style:none;margin:0;padding:0;display:grid;gap:.5rem;font-size:.82rem}
.pl-state-list li{padding:.55rem .72rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);line-height:1.42}
.pl-state-list b{color:var(--ink)}
.pl-link{color:var(--claytx,var(--clay));font-weight:600;text-decoration:underline;text-underline-offset:2px}
@media(prefers-reduced-motion:reduce){.pl-btn,.pl-cycle button{transition:none}}
@media(max-width:960px){.pl-steps{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:720px){
  .pl-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  .pl-hero{padding:1rem}
  .pl-hero-actions{flex-direction:column;align-items:stretch}
  .pl-cycle{width:100%}
  .pl-cycle button{flex:1;min-height:44px}
  .pl-btn{min-height:44px;width:100%}
  .pl-section{padding:1rem}
}
@media(max-width:460px){.pl-steps{grid-template-columns:1fr}}
`;
    document.head.appendChild(st);
  }

  /* Registrar pestaña Planes en sidebar */
  if (!TABS.some((t) => t[0] === 'planes')) {
    const idx = TABS.findIndex((t) => t[0] === 'acceso');
    TABS.splice(idx >= 0 ? idx : TABS.length, 0, ['planes', 'Planes']);
  }
  try {
    const g = typeof TGRP !== 'undefined' && TGRP.find((x) => x[0] === 'Trabajo');
    if (g && !g[1].includes('planes')) g[1].unshift('planes');
  } catch (_) {}
  if (typeof NEEDS !== 'undefined') NEEDS.planes = [];

  function parseHashQuery() {
    const h = String(location.hash || '');
    const qi = h.indexOf('?');
    if (qi < 0) return new URLSearchParams();
    return new URLSearchParams(h.slice(qi + 1));
  }

  function formatArs(value) {
    const num = Number(value);
    if (!Number.isFinite(num) || num <= 0) return null;
    try {
      return '$ ' + new Intl.NumberFormat('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(num) + ' ARS';
    } catch (_) {
      return '$ ' + num.toFixed(2) + ' ARS';
    }
  }

  function findTariff(planId, cycle) {
    const list = (STATE.billing && Array.isArray(STATE.billing.tariffs)) ? STATE.billing.tariffs : [];
    return list.find((t) => t.plan_id === planId && t.billing_cycle === cycle) || null;
  }

  function formatNum(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '—';
    try {
      return new Intl.NumberFormat('es-AR').format(n);
    } catch (_) {
      return String(n);
    }
  }

  /* Solo permite redirección externa a dominios oficiales HTTPS de Mercado Pago cuando el servidor lo confirma */
  function safeMpCheckoutUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    try {
      const u = new URL(raw);
      if (u.protocol !== 'https:' || u.username || u.password) return '';
      const host = u.hostname.toLowerCase();
      if (host !== 'www.mercadopago.com.ar' && host !== 'www.mercadopago.com') return '';
      return u.toString();
    } catch (_) {
      return '';
    }
  }

  async function apiJson(url, opts) {
    const o = Object.assign({ method: 'GET' }, opts || {});
    const headers = Object.assign({}, o.headers || {});
    if (STATE.csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(o.method).toUpperCase())) {
      headers['X-CSRF-Token'] = STATE.csrfToken;
    }
    if (o.body !== undefined && typeof o.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      o.body = JSON.stringify(o.body);
    }
    try {
      const resp = await fetch(url, Object.assign({}, o, {
        headers,
        credentials: 'include',
        cache: 'no-store'
      }));
      const ct = resp.headers.get('content-type') || '';
      if (!ct.includes('application/json')) return { ok: false, status: resp.status, error: 'Servicio no disponible en este entorno.' };
      const data = await resp.json();
      if (resp.status === 401 && url !== '/api/auth/me') clearSessionMemory();
      return Object.assign({ status: resp.status }, data);
    } catch (_) {
      return { ok: false, status: 0, error: 'No se pudo conectar con el servidor.' };
    }
  }

  async function loadPlansState() {
    STATE.loading = true;
    const [plansRes, meRes, csrfRes] = await Promise.all([
      apiJson('/api/billing/plans'),
      apiJson('/api/auth/me'),
      apiJson('/api/auth/csrf')
    ]);
    STATE.loading = false;
    STATE.loaded = true;
    if (plansRes && plansRes.ok) {
      STATE.plans = Array.isArray(plansRes.plans) ? plansRes.plans : [];
      STATE.billing = plansRes.billing || null;
    }
    if (csrfRes && csrfRes.ok && csrfRes.csrfToken) {
      STATE.csrfToken = csrfRes.csrfToken;
    }
    if (meRes && meRes.ok && meRes.user) {
      STATE.user = meRes.user;
      const entRes = await apiJson('/api/auth/entitlements');
      STATE.entitlements = (entRes && entRes.ok) ? entRes.access : null;
      if (meRes.user.orgId && (meRes.user.role === 'org_admin' || meRes.user.role === 'analista')) {
        const billRes = await apiJson(`/api/orgs/${encodeURIComponent(meRes.user.orgId)}/billing/status`);
        STATE.orgBilling = (billRes && billRes.org_id) ? billRes : null;
      } else {
        STATE.orgBilling = null;
      }
    } else {
      clearSessionMemory();
    }
  }

  function renderReturnNoticeHtml() {
    const p = STATE.returnParam;
    if (!p) return '';
    const map = {
      pending: { cls: 'warn', title: 'Pago pendiente de verificación', body: 'Tu operación está siendo revisada. El plan solo se activa cuando el servidor confirma el pago con el proveedor.' },
      rejected: { cls: 'err', title: 'Pago rechazado', body: 'El intento no fue aprobado. No se habilitaron privilegios pagos; podés revisar tu estado de cuenta o intentarlo más tarde.' },
      expired: { cls: 'warn', title: 'Operación o período vencido', body: 'La solicitud venció sin confirmación. Tus datos existentes se preservan y podés seguir en el plan Ciudadano.' },
      canceled: { cls: '', title: 'Operación cancelada', body: 'No se realizaron cargos nuevos. Si tenés un período pagado verificado, el acceso se conserva hasta esa fecha.' }
    };
    const info = map[p] || {
      cls: 'warn',
      title: 'Aviso sobre el retorno de pago',
      body: 'El estado incluido en la dirección URL es únicamente informativo. NEWAR nunca activa ni modifica un plan desde el navegador: únicamente la verificación del servidor habilita el acceso.'
    };
    return `<div class="pl-notice ${info.cls}" role="alert"><b>${hEsc(info.title)}.</b> ${hEsc(info.body)} <span class="pl-helper">Verificamos tu estado real directamente en el servidor.</span></div>`;
  }

  function renderCurrentAccountBanner() {
    const u = STATE.user;
    if (!u) return '';
    const ent = STATE.entitlements;
    const isOwner = u.role === 'owner' || u.userKind === 'owner';
    if (isOwner) {
      return `<div class="pl-notice" role="status"><b>Sesión OWNER activa.</b> La cuenta global está fuera del catálogo comercial. Podés configurar tarifas reales y auditar el libro financiero desde <a class="pl-link" href="#/owner">Consola Owner</a>.</div>`;
    }
    const planLabel = (ent && ent.plan && ent.plan.etiqueta_display) ? ent.plan.etiqueta_display : 'Free (Ciudadano)';
    const subStatus = (ent && ent.subscription_status) ? ent.subscription_status : 'active';
    const scopeLabel = u.orgId ? `Organización ${ent && ent.org_name ? ent.org_name : u.orgId} (${u.role})` : 'Cuenta individual';
    const dest = u.orgId ? '<a class="pl-link" href="#/espacio-clientes?tab=facturacion">Gestionar facturación de organización</a>' : '<a class="pl-link" href="#/acceso">Ver mi cuenta y seguridad</a>';
    return `<div class="pl-notice" role="status"><b>Tu plan actual:</b> ${hEsc(planLabel)} · <b>Estado:</b> ${hEsc(statusLabel(subStatus))} · ${hEsc(scopeLabel)} · ${dest}</div>`;
  }

  function renderIntentNoticeHtml() {
    const intent = STATE.intentNotice;
    if (!intent) return '';
    const sub = intent.subscription || {};
    const checkoutUrl = intent.external_request_sent === true ? safeMpCheckoutUrl(intent.init_point) : '';
    const amountLabel = formatArs(sub.amount_ars_snapshot) || 'Según tarifa aprobada';
    const cycleLabel = sub.billing_cycle === 'annual' ? 'Anual' : 'Mensual';
    return `<section class="pl-intent-card" role="status" aria-live="polite">
      <h3>Solicitud registrada: pendiente de verificación</h3>
      <div class="pl-intent-meta">
        <span>Plan: <b>${hEsc(sub.plan_id || '')} (${hEsc(cycleLabel)})</b></span>
        <span>·</span>
        <span>Importe snapshot: <b>${hEsc(amountLabel)}</b></span>
        <span>·</span>
        <span>Referencia: <code>${hEsc(sub.external_reference || sub.id || '—')}</code></span>
      </div>
      <p class="pl-helper">Tu plan actual <b>no cambia</b> hasta que el servidor verifique el pago directamente con Mercado Pago.</p>
      ${checkoutUrl
        ? `<div style="display:flex;flex-wrap:wrap;gap:.55rem;align-items:center"><a class="pl-btn primary" href="${hEsc(checkoutUrl)}" rel="noopener noreferrer">Continuar en Mercado Pago</a><a class="pl-btn" href="#/espacio-clientes?tab=facturacion">Ver estado en mi organización</a></div>`
        : `<p class="pl-helper">${hEsc(intent.note || 'La pasarela saliente hacia Mercado Pago todavía no está activa en este servidor; no se generó ninguna redirección ni cobro.')}</p>
           <div style="display:flex;flex-wrap:wrap;gap:.55rem"><a class="pl-btn" href="#/espacio-clientes?tab=facturacion">Revisar en Facturación de organización</a></div>`
      }
    </section>`;
  }

  function statusLabel(st) {
    const map = {
      active: 'Activa',
      pending: 'Pendiente de verificación',
      past_due: 'Pago atrasado (en gracia)',
      canceled: 'Cancelada',
      expired: 'Vencida',
      suspended: 'Suspendida'
    };
    return map[st] || String(st || 'Sin definir');
  }

  function priceSummaryForPlan(plan, cycle) {
    const pid = String(plan.id || '').toLowerCase();
    if (pid === 'ciudadano') {
      return {
        isFree: true,
        isConfigured: true,
        label: '$ 0 ARS',
        periodLabel: 'Gratuito permanente',
        tariff: null
      };
    }
    const tariff = findTariff(pid, cycle);
    const formatted = tariff && tariff.enabled ? formatArs(tariff.amount_ars) : null;
    const billingEnabled = !!(STATE.billing && STATE.billing.billing_enabled);
    if (formatted) {
      return {
        isFree: false,
        isConfigured: true,
        label: formatted,
        periodLabel: (cycle === 'annual' ? 'ARS por año' : 'ARS por mes') + (billingEnabled ? ' · Verificación server-to-server' : ' · Sin cobro activo'),
        tariff
      };
    }
    return {
      isFree: false,
      isConfigured: false,
      label: 'Precio a definir',
      periodLabel: cycle === 'annual' ? 'Periodicidad anual · ARS' : 'Periodicidad mensual · ARS',
      tariff
    };
  }

  function renderPlanAction(plan, priceInfo) {
    const pid = String(plan.id || '').toLowerCase();
    const u = STATE.user;
    const isOwner = !!(u && (u.role === 'owner' || u.userKind === 'owner'));
    const currentPlanId = (STATE.entitlements && STATE.entitlements.plan && STATE.entitlements.plan.id) || '';
    const isCurrent = !!u && !isOwner && currentPlanId === pid;
    const billingEnabled = !!(STATE.billing && STATE.billing.billing_enabled);

    if (pid === 'ciudadano') {
      if (isCurrent) {
        return `<button type="button" class="pl-btn" disabled>Plan actual</button><p class="pl-helper">Acceso abierto y funciones ciudadanas sin cargo.</p>`;
      }
      if (!u) {
        return `<a class="pl-btn primary" href="#/acceso">Crear cuenta gratis</a><p class="pl-helper">Con Google, Facebook o correo y contraseña.</p>`;
      }
      return `<a class="pl-btn" href="#/acceso">Ir a mi cuenta</a><p class="pl-helper">Si cancelás un plan pago, tu cuenta pasa aquí sin perder datos.</p>`;
    }

    if (isOwner) {
      return `<a class="pl-btn" href="#/owner">Configurar tarifa en OWNER</a><p class="pl-helper">Los importes comerciales se definen exclusivamente en servidor.</p>`;
    }

    if (!u) {
      return `<a class="pl-btn${priceInfo.isConfigured && billingEnabled ? ' primary' : ''}" href="#/acceso">Ingresar para seleccionar</a><p class="pl-helper">Primero creá tu cuenta o iniciá sesión para asociar la solicitud.</p>`;
    }

    if (!u.orgId) {
      return `<button type="button" class="pl-btn" disabled>Requiere organización</button><p class="pl-helper">Los planes pagos aplican a espacios organizacionales habilitados. Tu cuenta individual mantiene acceso Ciudadano ($0).</p>`;
    }

    if (u.role !== 'org_admin') {
      return `<button type="button" class="pl-btn" disabled>Solo org_admin gestiona</button><p class="pl-helper">Tu rol (<code>${hEsc(u.role)}</code>) no habilita iniciar ni cancelar suscripciones.</p>`;
    }

    if (isCurrent) {
      return `<a class="pl-btn" href="#/espacio-clientes?tab=facturacion">Gestionar suscripción</a><p class="pl-helper">Revisá vigencia, estado de pagos o cancelación en tu espacio.</p>`;
    }

    if (!priceInfo.isConfigured) {
      return `<button type="button" class="pl-btn" disabled>Precio a definir</button><p class="pl-helper">Este plan aún no tiene un importe aprobado en el servidor.</p>`;
    }

    if (!billingEnabled) {
      return `<button type="button" class="pl-btn" disabled>No disponible (deshabilitado)</button><p class="pl-helper">No se realizan cobros ni redirecciones a Mercado Pago en este entorno (MP_ENV=disabled).</p>`;
    }

    const busy = STATE.busyPlan === pid;
    return `<button type="button" class="pl-btn primary" data-pl-select="${hEsc(pid)}"${STATE.busyPlan ? ' disabled' : ''}>${busy ? 'Registrando solicitud…' : 'Seleccionar plan'}</button><p class="pl-helper">Registra la solicitud en estado pendiente hasta verificación del pago.</p>`;
  }

  function renderPlanCard(plan) {
    const pid = String(plan.id || '').toLowerCase();
    const priceInfo = priceSummaryForPlan(plan, STATE.cycle);
    const currentPlanId = (STATE.entitlements && STATE.entitlements.plan && STATE.entitlements.plan.id) || '';
    const isCurrent = !!STATE.user && STATE.user.role !== 'owner' && currentPlanId === pid;
    const cap = plan.capacidad_almacenamiento || {};
    const usr = plan.cantidad_usuarios || {};

    return `<article class="pl-card${isCurrent ? ' is-current' : ''}">
      <div class="pl-card-head">
        <h3>${hEsc(pid === 'ciudadano' ? 'Ciudadano (Free)' : plan.nombre)}</h3>
        ${isCurrent ? `<span class="pl-status-txt ok">Actual</span>` : (priceInfo.isFree ? `<span class="pl-status-txt">Gratis</span>` : (!priceInfo.isConfigured ? `<span class="pl-status-txt warn">A definir</span>` : ''))}
      </div>
      <div class="pl-price-box">
        <div class="pl-price${priceInfo.isConfigured ? '' : ' tbd'}">${hEsc(priceInfo.label)}</div>
        <span class="pl-price-meta">${hEsc(priceInfo.periodLabel)}</span>
      </div>
      <p class="pl-aud">${hEsc(plan.publico_objetivo || '')}</p>
      <ul class="pl-specs">
        <li><span>Usuarios</span><b>${hEsc(formatNum(usr.min || 1))}–${hEsc(formatNum(usr.max || 1))}</b></li>
        <li><span>Dossiers</span><b>${hEsc(formatNum(cap.max_dossiers))}</b></li>
        <li><span>Seguimientos</span><b>${hEsc(formatNum(cap.max_seguimientos))}</b></li>
        <li><span>Almacenamiento</span><b>${hEsc(formatNum(cap.storage_mb))} MB</b></li>
      </ul>
      <div class="pl-card-foot">${renderPlanAction(plan, priceInfo)}</div>
    </article>`;
  }

  function renderComparisonTable() {
    const plans = STATE.plans;
    if (!plans.length) return `<p class="pl-sub">Sin planes cargados desde el servidor.</p>`;
    const cycleText = STATE.cycle === 'annual' ? 'Anual' : 'Mensual';
    const taxNote = (STATE.billing && STATE.billing.tax_note) || 'Impuestos y cargos finales según normativa vigente e información oficial del proveedor al habilitar el cobro.';

    return `<div class="pl-tbl-wrap" role="region" aria-label="Tabla comparativa de planes de NEWAR" tabindex="0">
      <table class="pl-tbl">
        <thead>
          <tr>
            <th>Plan</th>
            <th>Precio (${hEsc(cycleText)})</th>
            <th>Usuarios y límites</th>
            <th>Funciones incluidas</th>
            <th>Exportaciones e informes</th>
            <th>Al cancelar</th>
          </tr>
        </thead>
        <tbody>
          ${plans.map((p) => {
            const pid = String(p.id || '').toLowerCase();
            const price = priceSummaryForPlan(p, STATE.cycle);
            const usr = p.cantidad_usuarios || {};
            const cap = p.capacidad_almacenamiento || {};
            const lim = p.limites_uso || {};
            return `<tr>
              <td><b>${hEsc(pid === 'ciudadano' ? 'Ciudadano (Free)' : p.nombre)}</b><br><span class="pl-helper">${hEsc(p.publico_objetivo || '')}</span></td>
              <td class="pl-num"><b>${hEsc(price.label)}</b><br><span class="pl-helper">${price.isFree ? 'Sin cargo' : hEsc('ARS · ' + cycleText)}</span></td>
              <td class="pl-num">
                ${hEsc(formatNum(usr.min || 1))}–${hEsc(formatNum(usr.max || 1))} usuarios<br>
                <span class="pl-helper">${hEsc(formatNum(cap.max_dossiers))} dossiers · ${hEsc(formatNum(cap.max_seguimientos))} seg. · ${hEsc(formatNum(cap.storage_mb))} MB</span><br>
                <span class="pl-helper">${hEsc(formatNum(lim.consultas_estadisticas_dia))} consultas/día · ${hEsc(formatNum(lim.exportaciones_mes))} export./mes</span>
              </td>
              <td>${hEsc(p.funciones_investigacion || '')}<br><span class="pl-helper">${hEsc(p.alertas || '')}</span></td>
              <td>${hEsc((p.exportaciones || []).join(', '))}<br><span class="pl-helper">Informes: ${hEsc((p.informes || []).join(', '))}</span></td>
              <td>${pid === 'ciudadano' ? 'Sin suscripción que cancelar; el acceso público sigue abierto.' : 'Sin pérdida de datos. Conserva acceso pago solo hasta la fecha verificada (paid_through) y luego pasa a Ciudadano (solo lectura/exportación).'}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </div>
    <p class="pl-helper" style="margin-top:.65rem"><b>Impuestos y cargos:</b> ${hEsc(taxNote)} Moneda de referencia: <b>ARS</b>. Los valores de consultas diarias y exportaciones mensuales son referenciales (sin contador diario/mensual en servidor).</p>`;
  }

  function renderPlansHtml() {
    const billingEnabled = !!(STATE.billing && STATE.billing.billing_enabled);
    const receiptsNote = (STATE.billing && STATE.billing.receipts_note)
      || 'Las facturas y recibos de cobro estarán disponibles únicamente cuando la integración oficial de Mercado Pago esté habilitada y los emita.';
    const cancelPolicy = (STATE.billing && STATE.billing.cancellation_policy)
      || 'Podés cancelar en cualquier momento sin perder tus datos. El acceso pago únicamente se conserva hasta la vigencia verificada por el servidor.';
    const graceDays = (STATE.billing && STATE.billing.grace_days) || 7;

    return `<div class="pl-wrap">
      <header class="pl-hero">
        <div class="pl-kicker">NEWAR · Planes y transparencia comercial</div>
        <h2>Elegí el plan según tu forma de trabajar</h2>
        <p class="pl-lede">El acceso ciudadano a la información pública es gratuito. Los planes pagos aplican únicamente a espacios de organización, con importes en ARS configurables por administración y verificación de pagos en el servidor.</p>
        <div class="pl-hero-actions">
          <div class="pl-cycle" role="group" aria-label="Periodicidad de cobro">
            <button type="button" data-pl-cycle="monthly" aria-pressed="${STATE.cycle === 'monthly' ? 'true' : 'false'}">Mensual</button>
            <button type="button" data-pl-cycle="annual" aria-pressed="${STATE.cycle === 'annual' ? 'true' : 'false'}">Anual</button>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:.5rem">
            <a class="pl-btn" href="#/acceso">${STATE.user ? 'Mi cuenta y seguridad' : 'Ingresar / Crear cuenta'}</a>
            ${STATE.user && STATE.user.orgId ? `<a class="pl-btn" href="#/espacio-clientes?tab=facturacion">Facturación de organización</a>` : ''}
          </div>
        </div>
      </header>

      <ol class="pl-steps" aria-label="Cómo funciona la contratación en NEWAR">
        <li class="pl-step"><span class="pl-step-n">01</span><span class="pl-step-t">Explorá gratis</span><span class="pl-step-d">Datos públicos abiertos en Ciudadano.</span></li>
        <li class="pl-step"><span class="pl-step-n">02</span><span class="pl-step-t">Creá tu cuenta</span><span class="pl-step-d">Google, Facebook o correo verificado.</span></li>
        <li class="pl-step"><span class="pl-step-n">03</span><span class="pl-step-t">Compará planes</span><span class="pl-step-d">Revisá límites, precios y condiciones.</span></li>
        <li class="pl-step"><span class="pl-step-n">04</span><span class="pl-step-t">Seleccioná</span><span class="pl-step-d">Organizaciones eligen plan y ciclo.</span></li>
        <li class="pl-step"><span class="pl-step-n">05</span><span class="pl-step-t">Pago verificado</span><span class="pl-step-d">Queda pendiente hasta confirmación server-to-server.</span></li>
        <li class="pl-step"><span class="pl-step-n">06</span><span class="pl-step-t">Gestioná o cancelá</span><span class="pl-step-d">Conservás tus datos siempre.</span></li>
      </ol>

      ${renderReturnNoticeHtml()}
      ${renderCurrentAccountBanner()}
      ${renderIntentNoticeHtml()}

      ${!billingEnabled ? `<div class="pl-notice warn" role="status"><b>Contratación mediante Mercado Pago deshabilitada temporalmente (MP_ENV=disabled):</b> no se realizan cobros ni redirecciones externas. Podés usar el plan Ciudadano gratuito y comparar la matriz oficial de planes.</div>` : `<div class="pl-notice" role="status"><b>Cobros verificados por servidor:</b> al seleccionar un plan pago con tarifa aprobada, la solicitud se registra como pendiente y solo se habilita cuando el servidor confirma el pago con Mercado Pago.</div>`}

      ${STATE.err ? `<div class="pl-notice err" role="alert">${hEsc(STATE.err)}</div>` : ''}
      ${STATE.msg ? `<div class="pl-notice ok" role="status">${hEsc(STATE.msg)}</div>` : ''}

      <section aria-label="Tarjetas de planes">
        <div class="pl-cards">${STATE.plans.map(renderPlanCard).join('')}</div>
      </section>

      <section class="pl-section">
        <h3>Comparación detallada</h3>
        <p class="pl-sub">Datos obtenidos directamente de la matriz aprobada en el servidor. Los importes que aún no fueron definidos por administración se muestran como <b>Precio a definir</b>.</p>
        ${renderComparisonTable()}
      </section>

      <div class="pl-two">
        <section class="pl-section">
          <h3>Estados de pago y suscripción</h3>
          <p class="pl-sub">Cada cambio depende únicamente de la verificación en el servidor; ninguna pantalla de retorno activa privilegios por sí sola.</p>
          <ul class="pl-state-list">
            <li><b>Pendiente (pending):</b> solicitud registrada sin pago confirmado. No habilita funciones pagas todavía.</li>
            <li><b>Activa (active):</b> pago verificado en servidor. Acceso habilitado dentro de las cuotas del plan.</li>
            <li><b>Pago atrasado (past_due):</b> ${hEsc(String(graceDays))} días de gracia con lectura y exportación permitidas, y escritura restringida.</li>
            <li><b>Rechazado (rejected):</b> el cobro no fue aprobado. No se activan privilegios pagos.</li>
            <li><b>Cancelada (canceled):</b> ${hEsc(cancelPolicy)}</li>
            <li><b>Vencida (expired):</b> pasó al plan Ciudadano en modo preservación sin borrar datos.</li>
          </ul>
        </section>
        <section class="pl-section">
          <h3>Facturas, recibos y cancelación</h3>
          <p class="pl-sub"><b>Comprobantes:</b> ${hEsc(receiptsNote)}</p>
          <p class="pl-sub"><b>Cancelación sin pérdida de datos:</b> podés gestionar la cancelación desde <a class="pl-link" href="#/espacio-clientes?tab=facturacion">Facturación de tu organización</a> o consultar tu estado general desde <a class="pl-link" href="#/acceso">Tu cuenta</a>. Exportación JSON con integridad disponible para preservar tu trabajo.</p>
          <div style="display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.8rem">
            <a class="pl-btn" href="#/acceso">Perfil y métodos de acceso</a>
            <a class="pl-btn" href="#/espacio-clientes?tab=facturacion">Facturación y cancelación</a>
          </div>
        </section>
      </div>
    </div>`;
  }

  function renderCurrentPlansMount() {
    const mount = Q('#pl-root');
    if (!mount) return;
    mount.innerHTML = renderPlansHtml();
    bindPlansHandlers();
  }

  function bindPlansHandlers() {
    QA('[data-pl-cycle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.plCycle === 'annual' ? 'annual' : 'monthly';
        if (STATE.cycle === next) return;
        STATE.cycle = next;
        STATE.err = '';
        STATE.msg = '';
        renderCurrentPlansMount();
      });
    });

    QA('[data-pl-select]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = String(btn.dataset.plSelect || '').toLowerCase();
        if (!pid || !STATE.user || !STATE.user.orgId || STATE.user.role !== 'org_admin') return;
        STATE.err = '';
        STATE.msg = '';
        STATE.busyPlan = pid;
        renderCurrentPlansMount();
        const res = await apiJson(`/api/orgs/${encodeURIComponent(STATE.user.orgId)}/billing/subscriptions`, {
          method: 'POST',
          body: {
            requested_plan_id: pid,
            billing_cycle: STATE.cycle
          }
        });
        STATE.busyPlan = '';
        if (!res || !res.ok) {
          STATE.err = (res && res.error) || 'No se pudo registrar la solicitud de suscripción.';
          renderCurrentPlansMount();
          return;
        }
        STATE.intentNotice = {
          subscription: res.subscription || null,
          external_request_sent: res.external_request_sent === true,
          init_point: res.init_point || '',
          note: res.note || ''
        };
        STATE.msg = 'Solicitud registrada en estado pendiente. El plan no se activa hasta confirmación del servidor.';
        await loadPlansState();
        renderCurrentPlansMount();
      });
    });
  }

  function mountPlanes() {
    const qs = parseHashQuery();
    const ret = (qs.get('payment') || qs.get('status') || qs.get('collection_status') || '').toLowerCase().trim();
    STATE.returnParam = ret;
    STATE.err = '';
    STATE.msg = '';
    setTimeout(async () => {
      await loadPlansState();
      renderCurrentPlansMount();
    }, 0);
    return `<div id="pl-root"><div class="pl-wrap"><div class="pl-hero"><p class="empty" role="status">Cargando planes…</p></div></div></div>`;
  }

  V.planes = mountPlanes;
})();
