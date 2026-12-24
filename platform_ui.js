/* ===== NEWAR · Macro 10 — Interfaz Controlada: NEWAR OWNER, NEWAR PUBLIC y NEWAR CLIENTES =====
   Opera contra /api/* en server.js cuando hay backend Node/Express activo, y degrada con honestidad
   cuando se sirve de forma puramente estática (sin simular permisos ni seguridad en navegador).
   Cumple estrictamente CSP ('self', sin manejadores inline), XSS (esc/safe) y tokens solo en memoria JS. */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined' || typeof window.NewarPlatformCore === 'undefined') return;

  const PC = window.NewarPlatformCore;
  const Q = s => document.querySelector(s);
  const QA = s => Array.from(document.querySelectorAll(s));
  const hEsc = s => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const hSafe = u => (/^https?:\/\//i.test(u || '') ? hEsc(u) : '#');

  /* ---------- Estado de sesión estrictamente en memoria JS (nunca localStorage/sessionStorage) ---------- */
  const MEM = {
    token: '',
    csrfToken: '',
    user: null,
    status: null,
    statusChecked: false,
    ownerTab: 'resumen',
    ownerData: null,
    ownerMsg: '',
    ownerErr: '',
    ownerLoginMfaStep: false,
    ownerLoginEmail: '',
    ownerMfaEnroll: null,
    ownerRecoveryCodesOnce: null,
    ownerRotateData: null,
    ownerUserSearchQ: '',
    ownerUserSearchKind: '',
    ownerUserSearchResults: null,
    ownerAuditFilterQ: '',
    ownerAuditFilterStatus: '',
    ownerAuditFiltered: null,
    ownerSecStatus: null,
    clientTab: 'dossiers',
    clientOrgId: '',
    clientData: null,
    clientBilling: null,
    clientBillingLoading: false,
    clientBillingErr: '',
    clientBillingMsg: '',
    clientBillingCode: '',
    clientCancelSubId: '',
    ownerBillingTariffs: null,
    ownerBillingTariffsErr: '',
    ownerBillingLoading: false,
    ownerBillingMsg: '',
    ownerBillingErr: '',
    ownerBillingCode: '',
    ownerLastReconcile: null,
    ownerPendingTariff: null,
    ownerPendingRefundResolve: null,
    ownerPendingCbResolve: null,
    clientMsg: '',
    clientErr: ''
  };

  function clearBillingMemory() {
    MEM.clientBilling = null;
    MEM.clientBillingLoading = false;
    MEM.clientBillingErr = '';
    MEM.clientBillingMsg = '';
    MEM.clientBillingCode = '';
    MEM.clientCancelSubId = '';
    MEM.ownerBillingTariffs = null;
    MEM.ownerBillingTariffsErr = '';
    MEM.ownerBillingLoading = false;
    MEM.ownerBillingMsg = '';
    MEM.ownerBillingErr = '';
    MEM.ownerBillingCode = '';
    MEM.ownerLastReconcile = null;
    MEM.ownerPendingTariff = null;
    MEM.ownerPendingRefundResolve = null;
    MEM.ownerPendingCbResolve = null;
  }

  /* ---------- Estilos institucionales NEWAR (#142B49, #F36B21, #FFFFFF, #17191D) ---------- */
  const styleEl = document.createElement('style');
  styleEl.id = 'newar-platform-css';
  styleEl.textContent = `
.pf-shell{display:block;margin:.4rem 0 1.6rem}
.pf-head{background:var(--raised);border:1px solid var(--line);border-top:3px solid var(--clay);padding:1rem 1.2rem;border-radius:16px;margin-bottom:.9rem}
.pf-head-row{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:.8rem}
.pf-meta{font-size:.8rem;color:var(--soft);font-variant-numeric:tabular-nums}
.pf-nav{display:flex;flex-wrap:wrap;gap:.35rem;margin:.75rem 0 1rem;border-bottom:1px solid var(--line);padding-bottom:.55rem}
.pf-tab{font:inherit;font-size:.82rem;padding:.38rem .75rem;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:10px;white-space:nowrap}
.pf-tab:hover{border-color:var(--clay);background:var(--hov,var(--raised))}
.pf-tab.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay);font-weight:600}
.pf-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:.85rem;margin:.75rem 0}
.pf-card{background:var(--raised);border:1px solid var(--line);padding:.95rem 1.05rem;border-radius:16px}
.pf-head h2,.pf-card h3,.pf-card h4{font-family:Inter,system-ui,sans-serif;margin:0 0 .45rem}
.pf-card h3,.pf-card h4{font-size:1.04rem}
.pf-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:.6rem;margin:.7rem 0}
.pf-kpi{background:var(--paper);border:1px solid var(--line);padding:.65rem .8rem;border-radius:12px}
.pf-kpi b{display:block;font-size:1.3rem;font-variant-numeric:tabular-nums;line-height:1.2;font-family:Inter,system-ui,sans-serif}
.pf-kpi span{font-size:.76rem;color:var(--soft)}
.pf-form{display:grid;gap:.55rem;max-width:34rem;margin:.6rem 0}
.pf-form label{display:grid;gap:.2rem;font-size:.82rem;color:var(--soft)}
.pf-form input,.pf-form select,.pf-form textarea{font:inherit;font-size:.86rem;padding:.45rem .65rem;border:1px solid var(--field,var(--line));background:var(--paper);color:var(--ink);border-radius:10px;width:100%}
.pf-row-actions{display:flex;flex-wrap:wrap;gap:.45rem;align-items:center;margin-top:.4rem}
.pf-btn{font:inherit;font-size:.82rem;padding:.4rem .78rem;border:1px solid var(--line);background:var(--paper);color:var(--ink);cursor:pointer;border-radius:10px;white-space:nowrap;text-decoration:none;display:inline-flex;align-items:center;gap:.3rem}
.pf-btn:hover{border-color:var(--clay);background:var(--hov,var(--raised))}
.pf-btn.primary{background:var(--clay);border-color:var(--clay);color:var(--onclay);font-weight:700}
.pf-alert{border:1px solid var(--line);background:var(--paper);padding:.65rem .85rem;margin:.6rem 0;font-size:.84rem;border-radius:12px}
.pf-alert.ok{border-color:var(--pos);color:var(--postx,var(--pos))}
.pf-alert.err{border-color:var(--neg);color:var(--negtx)}
.pf-alert.warn{border-color:var(--clay)}
.pf-tbl-wrap{overflow-x:auto;margin:.65rem 0}
.pf-tbl{width:100%;border-collapse:collapse;font-size:.82rem;background:var(--raised)}
.pf-tbl th,.pf-tbl td{border:1px solid var(--line);padding:.45rem .6rem;text-align:left;vertical-align:top}
.pf-tbl th{background:var(--paper);font-size:.73rem;text-transform:uppercase;letter-spacing:.05em;color:var(--soft)}
.pf-num{font-variant-numeric:tabular-nums;white-space:nowrap}
.pf-env-bar{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.5rem;padding:.45rem .75rem;margin:0 0 .85rem;border:1px solid var(--line);background:var(--raised);font-size:.78rem;color:var(--soft);border-radius:12px}
.pf-ad-box{margin:1.25rem 0 .4rem;padding:.75rem .95rem;border:1px solid var(--line);background:var(--paper);font-size:.8rem;color:var(--soft);border-radius:16px}
.pf-ad-kicker{font-size:.72rem;letter-spacing:.04em;color:var(--soft);margin-bottom:.25rem}
.pf-btn:disabled{opacity:.55;cursor:not-allowed}
.pf-btn.danger{border-color:var(--neg);color:var(--negtx)}
.pf-btn.danger:hover:not(:disabled){background:var(--neg);color:#FFFFFF}
.pf-confirm-box{border:1px solid var(--clay);background:var(--paper);padding:.85rem 1rem;margin:.75rem 0;border-radius:12px}
.pf-confirm-box h4{margin:0 0 .35rem;font-size:.95rem;color:var(--ink)}
.pf-status-txt{font-weight:600;white-space:nowrap}
.pf-status-txt.is-ok{color:var(--postx,var(--pos))}
.pf-status-txt.is-warn{color:var(--claytx,var(--clay))}
.pf-status-txt.is-err{color:var(--negtx)}
.pf-status-txt.is-muted{color:var(--soft)}
.pf-money-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,180px),1fr));gap:.65rem;margin:.7rem 0}
.pf-money-cell{background:var(--paper);border:1px solid var(--line);padding:.7rem .85rem;border-radius:12px}
.pf-money-cell b{display:block;font-size:1.18rem;font-variant-numeric:tabular-nums;line-height:1.25}
.pf-money-cell span{font-size:.76rem;color:var(--soft)}
.pf-plan-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:.75rem;margin:.75rem 0}
.pf-plan-box{border:1px solid var(--line);background:var(--paper);padding:.85rem .95rem;border-radius:12px;display:flex;flex-direction:column;gap:.4rem}
.pf-plan-box.is-current{border-color:var(--indigo)}
.pf-plan-price{font-size:1rem;font-weight:700;font-variant-numeric:tabular-nums}
.pf-sep{color:var(--soft);margin:0 .35rem}
.pf-inline-form{display:flex;flex-wrap:wrap;gap:.45rem;align-items:flex-end;margin-top:.35rem}
.pf-inline-form input,.pf-inline-form select{font:inherit;font-size:.82rem;padding:.38rem .55rem;border:1px solid var(--field,var(--line));background:var(--paper);color:var(--ink);border-radius:8px;min-height:36px}
.pf-td-num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.pf-meta-row{display:flex;flex-wrap:wrap;align-items:center;gap:.2rem .55rem;font-size:.8rem;color:var(--soft)}
@media(max-width:640px){
  .pf-head,.pf-card{padding:.75rem .85rem}
  .pf-btn,.pf-tab{min-height:40px}
}
`;
  document.head.appendChild(styleEl);

  /* ---------- Registro de pestañas de navegación en sidebar ---------- */
  const registerTab = (id, label, groupName, afterId) => {
    if (!TABS.some(t => t[0] === id)) {
      const idx = afterId ? TABS.findIndex(t => t[0] === afterId) : -1;
      TABS.splice(idx >= 0 ? idx + 1 : TABS.length, 0, [id, label]);
    }
    try {
      const g = typeof TGRP !== 'undefined' && TGRP.find(x => x[0] === groupName);
      if (g && !g[1].includes(id)) g[1].push(id);
    } catch (_) {}
  };
  registerTab('espacio-clientes', 'Espacios Clientes', 'Trabajo', 'clientes');
  registerTab('owner', 'NEWAR Owner', 'Trabajo', 'control');
  if (typeof NEEDS !== 'undefined') {
    NEEDS['espacio-clientes'] = [];
    NEEDS.owner = [];
  }

  /* ---------- Cliente HTTP seguro contra backend Express ---------- */
  async function apiCall(url, opts) {
    const o = Object.assign({ method: 'GET' }, opts || {});
    const headers = Object.assign({}, o.headers || {});
    if (MEM.token) headers['Authorization'] = 'Bearer ' + MEM.token;
    if (MEM.csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(o.method).toUpperCase())) {
      headers['X-CSRF-Token'] = MEM.csrfToken;
    }
    if (o.body !== undefined && typeof o.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      o.body = JSON.stringify(o.body);
    }
    let resp;
    try {
      resp = await fetch(url, Object.assign({}, o, { headers, credentials: 'include', cache: 'no-store' }));
    } catch (err) {
      return { ok: false, networkError: true, status: 0, error: 'Sin servidor backend activo (modo estático).' };
    }
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { ok: false, staticMode: true, status: resp.status, error: 'El entorno actual sirve archivos estáticos sin backend Node/Express.' };
    }
    const data = await resp.json().catch(() => ({ ok: false, error: 'Respuesta JSON inválida.' }));
    if (resp.status === 401 && (MEM.token || MEM.user)) {
      MEM.token = '';
      MEM.csrfToken = '';
      MEM.user = null;
      MEM.clientData = null;
      MEM.ownerData = null;
      clearBillingMemory();
    }
    return Object.assign({ status: resp.status }, data);
  }

  /* ---------- Utilidades compartidas de presentación financiera (solo lectura; cero lógica comercial en cliente) ---------- */
  const BILLING_STATUS_META = {
    pending: { label: 'Pendiente', cls: 'is-warn', desc: 'Intención registrada sin verificación definitiva de pago. Lectura y exportación habilitadas según política del servidor; la escritura y el plan pago no se activan por una intención pendiente.' },
    active: { label: 'Activa', cls: 'is-ok', desc: 'Acceso habilitado de lectura, escritura y exportación conforme a las cuotas del plan vigente confirmado por el servidor.' },
    past_due: { label: 'En mora (past_due)', cls: 'is-warn', desc: 'Pago vencido en período de gracia (7 días según política del servidor). Lectura y exportación permitidas; escritura restringida. Vencida la gracia pasa a plan ciudadano preservando todos los datos.' },
    canceled: { label: 'Cancelada', cls: 'is-muted', desc: 'Renovación cancelada. El acceso pago únicamente se mantiene hasta la vigencia verificada (paid_through) informada por el servidor; luego se restringe sin borrar datos.' },
    expired: { label: 'Vencida', cls: 'is-muted', desc: 'Período finalizado. Lectura y exportación preservadas según política del servidor; sin escritura de funciones pagas.' },
    suspended: { label: 'Suspendida', cls: 'is-err', desc: 'Privilegios pagos suspendidos por seguridad o evento financiero (reembolso total, contracargo o decisión administrativa). Los datos y la exportación se preservan según política del servidor.' },
    access_review_required: { label: 'Revisión financiera requerida', cls: 'is-warn', desc: 'Existe un evento financiero (reembolso parcial, discrepancia o mediación) pendiente de revisión administrativa por OWNER.' }
  };

  function getBillingStatusInfo(status) {
    const k = String(status || '').toLowerCase();
    return BILLING_STATUS_META[k] || { label: k || 'Sin dato', cls: 'is-muted', desc: 'Estado informado por el servidor.' };
  }

  function fmtDateShort(iso) {
    if (!iso) return 'No informado';
    const s = String(iso);
    return /^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : s;
  }

  function fmtDateTimeUtc(iso) {
    if (!iso) return '—';
    return String(iso).slice(0, 19).replace('T', ' ');
  }

  function fmtArs(val) {
    if (val === null || val === undefined || val === '' || !Number.isFinite(Number(val))) return 'Precio no configurado';
    try {
      return 'ARS ' + Number(val).toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    } catch (_) {
      return 'ARS ' + Number(val).toFixed(2);
    }
  }

  function fmtPlanLabel(planId) {
    const k = String(planId || '').toLowerCase();
    if (k === 'ciudadano' || k === 'free') return 'Ciudadano (gratuito)';
    if (k === 'professional') return 'Professional';
    if (k === 'institutional') return 'Institutional';
    if (k === 'enterprise') return 'Enterprise';
    return planId || 'Sin dato';
  }

  function fmtCycleLabel(cycle) {
    return String(cycle || '').toLowerCase() === 'annual' ? 'Anual' : 'Mensual';
  }

  function fmtEffectiveState(st) {
    const map = {
      pending: 'Pendiente',
      in_process: 'En proceso',
      authorized: 'Autorizado',
      settled_approved: 'Aprobado y acreditado',
      partially_refunded_review: 'Reembolso parcial (en revisión)',
      fully_refunded: 'Reembolsado totalmente',
      disputed_mediation: 'En mediación',
      chargeback_active: 'Contracargo activo',
      chargeback_reimbursed_review: 'Contracargo reembolsado (en revisión)',
      rejected: 'Rechazado',
      cancelled: 'Cancelado'
    };
    return map[st] || (st || 'Sin dato');
  }

  function fmtReviewStatus(st) {
    const map = {
      pending_review: 'Pendiente de revisión',
      auto_applied: 'Aplicado automáticamente',
      resolved_confirm_revoked: 'Resuelto: revocación confirmada',
      resolved_keep_active: 'Resuelto: mantener activo',
      resolved_mark_reviewed: 'Resuelto: revisado',
      resolved_confirm_suspended: 'Resuelto: suspensión confirmada',
      resolved_restore_after_reimbursement: 'Resuelto: restaurado tras reembolso'
    };
    return map[st] || (st || '—');
  }

  function explainBillingError(res) {
    if (!res) return 'No se pudo completar la operación.';
    if (res.status === 401) return 'Tu sesión venció o no es válida. Volvé a iniciar sesión.';
    if (res.code === 'MFA_ENROLLMENT_REQUIRED') return 'Debés activar MFA TOTP antes de operar en facturación OWNER.';
    if (res.code === 'REAUTH_REQUIRED') return 'Tu reautenticación venció. Confirmá nuevamente tu identidad en Seguridad OWNER (10 min).';
    if (res.code === 'LEDGER_INTEGRITY_ERROR') return 'El libro financiero está bloqueado por verificación de integridad (fail-closed).';
    if (res.code === 'CROSS_ORG_DENIED') return 'Acceso denegado: la solicitud corresponde a otra organización.';
    if (res.code === 'PRICE_NOT_CONFIGURED') return 'Precio no configurado en el servidor para este plan y ciclo.';
    if (res.status === 403) return res.error || 'Permisos insuficientes para realizar esta acción.';
    return res.error || 'Error del servidor al procesar la solicitud.';
  }

  async function refreshStatus() {
    const r = await apiCall('/api/platform/status');
    MEM.statusChecked = true;
    if (r && r.ok && r.mode === 'server') {
      MEM.status = r;
      if (r.session) {
        MEM.user = r.session;
        if (!MEM.csrfToken) {
          const cr = await apiCall('/api/auth/csrf');
          if (cr && cr.ok && cr.csrfToken) MEM.csrfToken = cr.csrfToken;
        }
      } else if (!MEM.token) {
        MEM.user = null;
        MEM.csrfToken = '';
      }
    } else {
      MEM.status = null;
    }
    return MEM.status;
  }

  function downloadJsonFile(filename, dataObj) {
    const blob = new Blob([JSON.stringify(dataObj, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  }

  function downloadTextFile(filename, textContent) {
    const blob = new Blob([String(textContent || '')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 500);
  }

  function currentRouteSlug() {
    return String(location.hash || '#/inicio').replace(/^#\/?/, '').split('/')[0] || 'inicio';
  }

  /* ---------- Decorador NEWAR PUBLIC (entorno + estado de módulos + publicidad aislada si está habilitada) ---------- */
  function injectPublicBoundaryUI() {
    const app = Q('#app');
    if (!app) return;
    const slug = currentRouteSlug();
    if (slug === 'owner' || slug === 'espacio-clientes' || slug === 'acceso' || slug === 'verificar-correo' || slug === 'recuperar' || slug === 'planes') return;

    const st = MEM.status;
    if (!Q('#pf-public-env-bar')) {
      const bar = document.createElement('div');
      bar.id = 'pf-public-env-bar';
      bar.className = 'pf-env-bar';
      bar.style.overflowWrap = 'anywhere';
      const privNotice = (st && st.public_config && st.public_config.public_notice)
        ? st.public_config.public_notice
        : 'Observatorio público de fuentes verificadas. Las investigaciones privadas se gestionan en espacios aislados.';
      const userInfo = MEM.user
        ? `Sesión: ${MEM.user.nombre} (${MEM.user.role})`
        : 'Acceso abierto';
      bar.innerHTML = `<span><b>NEWAR PUBLIC</b> · ${hEsc(privNotice)}</span><span class="pf-meta">${hEsc(userInfo)} · <a href="#/planes">Planes</a> · <a href="#/acceso">${MEM.user ? 'Mi cuenta' : 'Ingresar / Crear cuenta'}</a> · <a href="#/espacio-clientes">Espacios Clientes</a> · <a href="#/owner">Consola Owner</a></span>`;
      app.insertBefore(bar, app.firstChild);
    }

    if (st && st.public_config && st.public_config.maintenance_mode && !Q('#pf-maint-banner')) {
      const mb = document.createElement('div');
      mb.id = 'pf-maint-banner';
      mb.className = 'pf-alert warn';
      mb.textContent = 'Aviso del propietario: la plataforma está en ventana de revisión técnica controlada (solo lectura recomendada).';
      app.insertBefore(mb, Q('#pf-public-env-bar') ? Q('#pf-public-env-bar').nextSibling : app.firstChild);
    }

    if (st && st.modules && st.modules[slug] && st.modules[slug].enabled === false && !Q('#pf-module-disabled-notice')) {
      const mn = document.createElement('div');
      mn.id = 'pf-module-disabled-notice';
      mn.className = 'pf-alert err';
      mn.setAttribute('role', 'alert');
      mn.textContent = 'Este módulo opcional fue pausado temporalmente por el administrador de NEWAR OWNER.';
      app.insertBefore(mn, Q('#pf-public-env-bar') ? Q('#pf-public-env-bar').nextSibling : app.firstChild);
    }

    // Publicidad: estrictamente en inicio público, fuera de búsqueda, rankings, indicadores, informes y espacios privados
    if (slug === 'inicio' && st && st.ad_config && !Q('#pf-public-ad-slot')) {
      const slots = PC.filterAdSlotsForRoute(st.ad_config, slug, 'public');
      if (slots.length) {
        const s = slots[0];
        const adBox = document.createElement('aside');
        adBox.id = 'pf-public-ad-slot';
        adBox.className = 'pf-ad-box';
        adBox.setAttribute('aria-label', 'Espacio publicitario separado del contenido');
        adBox.innerHTML = `<div class="pf-ad-kicker">${hEsc(st.ad_config.disclosure_label || 'Espacio publicitario')}</div>
          <div><b>${hEsc(s.titulo)}</b>${s.anunciante ? ' · ' + hEsc(s.anunciante) : ''} — ${hEsc(s.texto)}${s.enlace ? ` · <a href="${hSafe(s.enlace)}" target="_blank" rel="noopener noreferrer">Sitio del anunciante</a>` : ''}</div>`;
        app.appendChild(adBox);
      }
    }
  }

  /* ---------- Vista A: NEWAR OWNER (#/owner) ---------- */
  function renderPlansMatrixHtml(plans) {
    return `<div class="pf-tbl-wrap"><table class="pf-tbl">
      <thead><tr><th>Plan</th><th>Público</th><th>Usuarios</th><th>Almacenamiento</th><th>Investigación, Exportaciones e Informes</th><th>Alertas y Espacio</th><th>Cobro</th></tr></thead>
      <tbody>${(plans || []).map(p => `<tr>
        <td><b>${hEsc(p.nombre)}</b><br><span class="pf-meta">${hEsc(p.modalidad_financiamiento)}</span></td>
        <td>${hEsc(p.publico_objetivo)}</td>
        <td class="pf-num">${hEsc(String(p.cantidad_usuarios.min))}–${hEsc(String(p.cantidad_usuarios.max))}<br><span class="pf-meta">${hEsc(p.cantidad_usuarios.etiqueta)}</span></td>
        <td class="pf-num">${hEsc(String(p.capacidad_almacenamiento.storage_mb))} MB<br><span class="pf-meta">${hEsc(String(p.capacidad_almacenamiento.max_dossiers))} dossiers · ${hEsc(String(p.capacidad_almacenamiento.max_seguimientos))} seg.</span></td>
        <td>${hEsc(p.funciones_investigacion)}<br><span class="pf-meta">Exporta: ${hEsc((p.exportaciones || []).join(', '))}</span><br><span class="pf-meta">Informes: ${hEsc((p.informes || []).join(', '))}</span></td>
        <td>${hEsc(p.alertas)}<br><span class="pf-meta">${hEsc(p.administracion_espacios)}</span></td>
        <td><span class="pf-meta">${(String(p.id).toLowerCase() === 'ciudadano' || /gratuit/i.test(String(p.modalidad_financiamiento || ''))) ? '$0 · Acceso gratuito abierto' : 'Sin cobro activo'}</span></td>
      </tr>`).join('')}</tbody>
    </table></div>`;
  }

  function renderOwnerView() {
    const mount = Q('#pf-owner-root');
    if (!mount) return;

    if (!MEM.status) {
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR OWNER · Consola Privada del Propietario</div>
          <h2 class="sec" style="margin:.35rem 0">Entorno de Gobierno Institucional no disponible en modo estático</h2>
          <p class="lede">Esta página se está ejecutando sin servidor backend Node/Express (por ejemplo, en un hosting estático). Por seguridad real, la consola <b>NEWAR OWNER</b> no valida claves ni habilita funciones administrativas en el navegador.</p>
          <p class="meta">Ejecutá el servidor local/institucional (<code>node server.js</code>) para habilitar autenticación de servidor, sesiones verificadas, aislamiento entre organizaciones y copias de seguridad.</p>
          <a class="pf-btn" href="#/inicio">Volver al entorno público</a>
        </div>
      </div>`;
      return;
    }

    const authMeta = MEM.status.owner_auth || {};
    const isOwner = !!(MEM.user && MEM.user.role === 'owner');

    if (!isOwner) {
      const claimRequired = !!authMeta.claim_required;
      const alreadyClient = MEM.user && MEM.user.role !== 'owner';
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR OWNER · Acceso Exclusivo del Propietario · Control de Servidor</div>
          <h2 class="sec" style="margin:.35rem 0">${claimRequired ? 'Bootstrap inicial exclusivo por consola de servidor' : 'Ingreso privado a NEWAR OWNER'}</h2>
          <p class="lede">${claimRequired
            ? 'Por seguridad no existe ningún formulario ni ruta HTTP pública para crear el usuario OWNER. El bootstrap inicial se ejecuta una sola vez desde la consola del servidor con el comando administrativo protegido.'
            : 'Ingresá con el correo confirmado, contraseña y segundo factor MFA (TOTP o código de recuperación) verificados en servidor. Ningún usuario cliente ni administrador de organización puede acceder.'}</p>
        </div>
        ${alreadyClient ? `<div class="pf-alert err">Tu sesión actual corresponde a <b>${hEsc(MEM.user.role)}</b> (${hEsc(MEM.user.email)}). El acceso a NEWAR OWNER está bloqueado para cuentas de clientes.</div>` : ''}
        ${MEM.ownerErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerErr)}</div>` : ''}
        ${MEM.ownerMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.ownerMsg)}</div>` : ''}
        <div class="pf-card">
          ${claimRequired ? `
            <h3>Procedimiento administrativo único (sin registro público)</h3>
            <p class="meta">No existe ninguna cuenta OWNER configurada todavía. Para crearla una única vez sin exponer secretos en el historial del shell ni en argumentos del proceso, ejecutá desde la consola del servidor:</p>
            <pre style="white-space:pre-wrap;padding:.75rem;border-radius:8px;background:rgba(15,23,42,.06);font-size:.82rem"><code>node scripts/bootstrap_owner.js --email &lt;tu-correo-confirmado&gt; --name "Propietario NEWAR"</code></pre>
            <p class="meta">El comando solicita de forma oculta el secreto temporal de bootstrap (mínimo 24 caracteres) y la contraseña inicial (mínimo 10 caracteres). El secreto se invalida permanentemente al finalizar. Luego deberás iniciar sesión aquí, activar MFA TOTP y guardar tus 10 códigos de recuperación antes de habilitar funciones críticas.</p>
          ` : `
            <h3>Autenticación del propietario${MEM.ownerLoginMfaStep ? ' · Paso 2: Verificación MFA' : ''}</h3>
            <form class="pf-form" id="pf-owner-login-form">
              <label>Correo del propietario<input type="email" id="pf-ol-email" required autocomplete="username" value="${hEsc(MEM.ownerLoginEmail || '')}" placeholder="correo confirmado"></label>
              <label>Contraseña<input type="password" id="pf-ol-pass" required autocomplete="current-password" placeholder="Ingresá tu contraseña"></label>
              ${(authMeta.mfa_enabled || MEM.ownerLoginMfaStep) ? `
                <label>Código TOTP (6 dígitos de tu app autenticadora)<input type="text" id="pf-ol-totp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"></label>
                <label>O código de recuperación de un solo uso<input type="text" id="pf-ol-rc" maxlength="20" autocomplete="off" placeholder="XXXX-XXXX-XXXX"></label>
              ` : ''}
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Ingresar a Consola Owner</button></div>
            </form>
            <p class="meta">Modo: <code>${hEsc(authMeta.mode || 'claimed_scrypt_mfa')}</code> · Sesión privilegiada en memoria (2 h).</p>
          `}
        </div>
      </div>`;

      const loginForm = Q('#pf-owner-login-form');
      if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          MEM.ownerErr = '';
          const emailVal = (Q('#pf-ol-email') || {}).value || '';
          MEM.ownerLoginEmail = emailVal;
          const res = await apiCall('/api/auth/login', {
            method: 'POST',
            body: {
              kind: 'owner',
              email: emailVal,
              passcode: (Q('#pf-ol-pass') || {}).value || '',
              totp_code: (Q('#pf-ol-totp') || {}).value || '',
              recovery_code: (Q('#pf-ol-rc') || {}).value || ''
            }
          });
          if (!res.ok) {
            if (res.mfa_required || res.code === 'MFA_REQUIRED') {
              MEM.ownerLoginMfaStep = true;
            }
            MEM.ownerErr = res.error || 'Acceso rechazado.';
            return renderOwnerView();
          }
          MEM.ownerLoginMfaStep = false;
          MEM.token = res.token;
          MEM.csrfToken = res.csrfToken || '';
          MEM.user = res.user;
          MEM.ownerMsg = res.mfa_enrollment_required
            ? 'Sesión iniciada. Completá la activación obligatoria de MFA.'
            : 'Sesión privilegiada OWNER iniciada correctamente.';
          await refreshStatus();
          if (res.mfa_enrollment_required) {
            renderOwnerView();
          } else {
            await loadOwnerDashboard();
          }
        });
      }
      return;
    }

    // Gate obligatorio de enrolamiento MFA antes de acceder a funciones críticas
    const mfaRequiredNow = authMeta.mfa_required !== false && (!authMeta.mfa_enabled || !MEM.user.mfaVerified);
    if (mfaRequiredNow || MEM.ownerRecoveryCodesOnce) {
      const enroll = MEM.ownerMfaEnroll;
      const rcOnce = MEM.ownerRecoveryCodesOnce;
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR OWNER · Seguridad Privilegiada Obligatoria · ${hEsc(MEM.user.email)}</div>
          <h2 class="sec" style="margin:.35rem 0">${rcOnce ? 'Guardá tus códigos de recuperación fuera de línea' : 'Activación obligatoria de MFA (TOTP)'}</h2>
          <p class="lede">${rcOnce
            ? 'Estos códigos de un solo uso se muestran UNA sola vez. Descargalos o guardalos en un gestor seguro fuera de línea antes de continuar.'
            : 'Las funciones críticas de NEWAR OWNER permanecen bloqueadas hasta que configures tu aplicación autenticadora (TOTP RFC 6238).'}</p>
        </div>
        ${MEM.ownerErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerErr)}</div>` : ''}
        ${MEM.ownerMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.ownerMsg)}</div>` : ''}
        <div class="pf-card">
          ${rcOnce ? `
            <p class="meta">Cada código solo funciona una vez y queda registrado como alerta de seguridad cuando se usa:</p>
            <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:.45rem;margin:.7rem 0;padding:.75rem;border:1px solid var(--line);border-radius:12px;background:var(--paper)">
              ${rcOnce.map(c => `<code style="font-size:.95rem;font-weight:600;text-align:center">${hEsc(c)}</code>`).join('')}
            </div>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-rc-download">Descargar códigos (.txt)</button>
              <button type="button" class="pf-btn" id="pf-rc-continue">Ya los guardé fuera de línea · Entrar a Consola OWNER</button>
            </div>
          ` : (!enroll ? `
            <p class="meta">Usá Google Authenticator, Authy, 1Password, Bitwarden u otra app TOTP compatible (6 dígitos, 30 segundos).</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-mfa-start">Generar secreto TOTP</button>
              <button type="button" class="pf-btn" id="pf-owner-logout-mfa">Cerrar sesión</button>
            </div>
          ` : `
            <p class="meta"><b>Clave manual Base32 (se muestra una sola vez):</b><br><code style="font-size:1rem;letter-spacing:.08em;user-select:all">${hEsc(enroll.manual_secret)}</code></p>
            <p class="meta"><b>URI otpauth://</b> (para importar en gestor/app compatible):<br><code style="word-break:break-all;font-size:.76rem">${hEsc(enroll.otpauth_uri)}</code></p>
            <form class="pf-form" id="pf-mfa-confirm-form">
              <label>Ingresá el código de 6 dígitos generado por tu app<input type="text" id="pf-mfa-code" required inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"></label>
              <div class="pf-row-actions">
                <button type="submit" class="pf-btn primary">Confirmar y activar MFA</button>
                <button type="button" class="pf-btn" id="pf-owner-logout-mfa">Cerrar sesión</button>
              </div>
            </form>
          `)}
        </div>
      </div>`;

      const outMfa = Q('#pf-owner-logout-mfa');
      if (outMfa) outMfa.addEventListener('click', async () => {
        await apiCall('/api/auth/logout', { method: 'POST' });
        MEM.token = ''; MEM.csrfToken = ''; MEM.user = null; MEM.ownerMfaEnroll = null; MEM.ownerRecoveryCodesOnce = null;
        await refreshStatus();
        renderOwnerView();
      });
      const startBtn = Q('#pf-mfa-start');
      if (startBtn) startBtn.addEventListener('click', async () => {
        MEM.ownerErr = '';
        const r = await apiCall('/api/owner/mfa/enroll/start', { method: 'POST' });
        if (!r.ok) { MEM.ownerErr = r.error; return renderOwnerView(); }
        MEM.ownerMfaEnroll = r;
        renderOwnerView();
      });
      const confirmForm = Q('#pf-mfa-confirm-form');
      if (confirmForm) confirmForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        MEM.ownerErr = '';
        const r = await apiCall('/api/owner/mfa/enroll/confirm', {
          method: 'POST',
          body: { totp_code: (Q('#pf-mfa-code') || {}).value || '' }
        });
        if (!r.ok) { MEM.ownerErr = r.error; return renderOwnerView(); }
        MEM.ownerMfaEnroll = null;
        MEM.ownerRecoveryCodesOnce = r.recovery_codes || [];
        MEM.user.mfaVerified = true;
        MEM.user.reauthAt = Date.now();
        MEM.ownerMsg = 'MFA TOTP activado correctamente.';
        await refreshStatus();
        renderOwnerView();
      });
      const dlBtn = Q('#pf-rc-download');
      if (dlBtn) dlBtn.addEventListener('click', () => {
        const txt = `NEWAR OWNER — Códigos de recuperación de un solo uso\nCuenta: ${MEM.user.email}\nGenerados: ${new Date().toISOString()}\n\n${(MEM.ownerRecoveryCodesOnce || []).join('\n')}\n\nGuardá este archivo fuera de línea y en un lugar seguro.\n`;
        downloadTextFile('newar-owner-recovery-codes.txt', txt);
      });
      const contBtn = Q('#pf-rc-continue');
      if (contBtn) contBtn.addEventListener('click', async () => {
        MEM.ownerRecoveryCodesOnce = null;
        await loadOwnerDashboard();
      });
      return;
    }

    const d = MEM.ownerData;
    if (!d) {
      mount.innerHTML = `<p class="empty" role="status">Cargando consola NEWAR OWNER…</p>`;
      loadOwnerDashboard();
      return;
    }

    const tab = MEM.ownerTab || 'resumen';
    const sec = d.owner_security || {};
    const tabs = [
      ['resumen', 'Resumen'],
      ['usuarios', 'Buscar Usuarios'],
      ['clientes', 'Organizaciones y Suscripciones'],
      ['facturacion', 'Facturación comercial'],
      ['planes', 'Planes y Matriz'],
      ['pagos', 'Pagos y Eventos ($0)'],
      ['comercial', 'Parámetros e Integraciones'],
      ['versiones', 'Versiones y Publicación'],
      ['nucleo', 'Núcleo, Fuentes y Agentes'],
      ['seguridad', 'Seguridad OWNER y Respaldos'],
      ['auditoria', 'Auditoría y Alertas']
    ];

    let bodyHtml = '';
    if (tab === 'resumen') {
      bodyHtml = `
        ${sec.unread_alerts > 0 ? `<div class="pf-alert warn"><b>${hEsc(String(sec.unread_alerts))} alertas de seguridad sin revisar.</b> Revisalas en <a href="#/owner" data-pf-jump-tab="seguridad">Seguridad OWNER</a> o en Auditoría.</div>` : ''}
        <div class="pf-kpis">
          <div class="pf-kpi"><b>${hEsc(d.version)}</b><span>Versión activa</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.orgs))}</b><span>Organizaciones</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.users))}</b><span>Usuarios org.</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.individual_users || 0))}</b><span>Usuarios individuales</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.org_dossiers))}</b><span>Dossiers privados</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.active_sessions))}</b><span>Sesiones activas</span></div>
          <div class="pf-kpi"><b>${sec.mfa_enabled ? 'ACTIVO' : 'PENDIENTE'}</b><span>MFA OWNER (${hEsc(String(sec.recovery_codes_remaining || 0))} cód.)</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.audit_events))}</b><span>Eventos auditados</span></div>
        </div>
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Separación Real de los Tres Entornos</h3>
            <p class="meta"><b>NEWAR OWNER:</b> Autenticado en servidor (<code>${hEsc(d.owner_auth.mode)}</code>), exclusivo para control del producto, seguridad y cuentas.</p>
            <p class="meta"><b>NEWAR PUBLIC:</b> Lectura abierta ciudadana con fuentes oficiales y trazabilidad sin acceso a datos privados.</p>
            <p class="meta"><b>NEWAR CLIENTES:</b> Espacios organizacionales aislados con RBAC (<code>org_admin</code>, <code>analista</code>, <code>usuario</code>) y cuotas por plan.</p>
          </section>
          <section class="pf-card">
            <h3>Estado de Infraestructura</h3>
            <p class="meta">Runtime: <b>${hEsc(d.infrastructure.runtime)}</b> · Almacén confinado: <b>${Math.round((d.infrastructure.store_size_bytes || 0) / 1024)} KB</b></p>
            <p class="meta">Corte de datos públicos: <b>${hEsc(d.infrastructure.data_snapshot_at || 'No disponible')}</b></p>
            <div class="pf-alert warn">${hEsc(d.infrastructure.ephemeral_storage_warning)} ${hEsc(d.infrastructure.static_pages_note)}</div>
          </section>
          <section class="pf-card">
            <h3>Gobernanza Macro 11 · Prioridad Electoral y Temporal 6h</h3>
            <p class="meta">Elecciones Provinciales de Salta: <b>${hEsc((d.macro11 && d.macro11.salta_2027_fecha) || '2027-05-16')}</b> · Listas oficializadas: <b>${hEsc(String((d.macro11 && d.macro11.salta_2027_candidatos_oficiales) || 0))}</b> · Encuestas Salta: <b>${hEsc(String((d.macro11 && d.macro11.encuestas_salta) || 0))}</b> (separadas de ${hEsc(String((d.macro11 && d.macro11.encuestas_nacionales_separadas) || 0))} nacionales).</p>
            <p class="meta">Ciclo de fuentes auditadas: <b>${hEsc(String((d.macro11 && d.macro11.fuentes_ciclo_total) || 0))}</b> (${hEsc(String((d.macro11 && d.macro11.fuentes_ciclo_con_error) || 0))} con error) · Zona horaria: <code>${hEsc((d.macro11 && d.macro11.tz_referencia) || 'America/Argentina/Salta')}</code></p>
            <div class="pf-row-actions">
              <a class="pf-btn" href="#/elecciones">Centro Electoral Salta</a>
              <a class="pf-btn" href="#/clasificacion">Clasificación Universal</a>
              <a class="pf-btn" href="#/briefing">Briefing 6h</a>
              <a class="pf-btn" href="#/fuentes">Auditoría de Fuentes</a>
            </div>
          </section>
        </div>`;
    } else if (tab === 'usuarios') {
      const list = Array.isArray(MEM.ownerUserSearchResults) ? MEM.ownerUserSearchResults : (d.users || []);
      bodyHtml = `
        <section class="pf-card">
          <h3>Buscador de Usuarios (Organizaciones e Individuales)</h3>
          <p class="meta">Nunca expone contraseñas, hashes, tokens de sesión ni secretos OAuth.</p>
          <form class="pf-row-actions" id="pf-usr-search-form" style="margin:.6rem 0">
            <input type="text" id="pf-us-q" placeholder="Correo, nombre u organización…" value="${hEsc(MEM.ownerUserSearchQ || '')}" style="padding:.42rem .65rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);min-width:220px">
            <select id="pf-us-kind" style="padding:.42rem .65rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink)">
              <option value="">Todos</option>
              <option value="org"${MEM.ownerUserSearchKind === 'org' ? ' selected' : ''}>Organizaciones</option>
              <option value="individual"${MEM.ownerUserSearchKind === 'individual' ? ' selected' : ''}>Individuales</option>
            </select>
            <button type="submit" class="pf-btn primary">Buscar</button>
          </form>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Usuario</th><th>Tipo</th><th>Organización / Plan</th><th>Rol</th><th>Estado</th></tr></thead>
            <tbody>${list.map(u => `<tr>
              <td><b>${hEsc(u.nombre)}</b><br><span class="pf-meta">${hEsc(u.email)}</span></td>
              <td>${hEsc(u.user_kind || 'org')}</td>
              <td>${hEsc(u.org_name || u.org_id || (u.plan ? 'Plan ' + u.plan : 'Individual'))}</td>
              <td><code>${hEsc(u.role)}</code></td>
              <td>${u.active !== false ? 'Activo' : 'Deshabilitado'}</td>
            </tr>`).join('') || '<tr><td colspan="5">Sin coincidencias.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'pagos') {
      const evs = d.payment_events || [];
      bodyHtml = `
        <section class="pf-card">
          <h3>Estado de Pagos, Suscripciones y Eventos</h3>
          <div class="pf-alert warn"><b>Presupuesto permanente $0 ARS:</b> No hay pasarela de pagos activa ni cobros automáticos (<code>cobro_operativo: false</code>). Para administrar tarifas ARS, conciliación local y revisiones de reembolsos/contracargos, usá <button type="button" class="pf-btn" data-pf-jump-tab="facturacion">Facturación comercial</button>.</div>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Organización</th><th>Plan</th><th>Estado suscripción</th><th>Vencimiento</th></tr></thead>
            <tbody>${(d.orgs || []).map(o => `<tr>
              <td><b>${hEsc(o.nombre)}</b></td>
              <td>${hEsc(o.plan)}</td>
              <td><code>${hEsc(o.subscription_status || 'active')}</code></td>
              <td class="pf-num">${o.subscription_expires_at ? hEsc(String(o.subscription_expires_at).slice(0, 10)) : 'Sin vencimiento'}</td>
            </tr>`).join('') || '<tr><td colspan="4">Sin organizaciones registradas.</td></tr>'}</tbody>
          </table></div>
          <h4 style="margin-top:.85rem">Eventos registrados (${evs.length})</h4>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Organización</th><th>Tipo</th><th>Estado</th><th>Monto</th><th>Detalle</th></tr></thead>
            <tbody>${evs.map(ev => `<tr>
              <td class="pf-num">${hEsc(String(ev.at || '').slice(0, 19).replace('T', ' '))}</td>
              <td>${hEsc(ev.org_name || ev.org_id || '—')}</td>
              <td><code>${hEsc(ev.type)}</code></td>
              <td>${hEsc(ev.status)}</td>
              <td class="pf-num">$0 ARS</td>
              <td>${hEsc(ev.detail)}</td>
            </tr>`).join('') || '<tr><td colspan="6">Sin eventos financieros o de suscripción aún.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'facturacion') {
      const snap = d.billing_snapshot || null;
      const sum = (snap && snap.summary) || {
        orgs_with_subscription: 0, subscriptions_total: 0,
        active: 0, pending: 0, past_due: 0, canceled: 0, expired: 0, suspended: 0, under_review: 0,
        payments_count: 0, refunds_count: 0, chargebacks_count: 0,
        amounts_ars: { collected_confirmed: 0, pending_expected: 0, refunded_total: 0, disputed_chargebacks: 0 }
      };
      const amounts = sum.amounts_ars || { collected_confirmed: 0, pending_expected: 0, refunded_total: 0, disputed_chargebacks: 0 };
      const ledgerEnv = (snap && snap.env) || 'disabled';
      const billingEnabled = !!(snap && snap.billing_enabled);
      const ledgerFailed = !!(snap && (snap.fail_closed || snap.integrity_ok === false));
      const tariffs = Array.isArray(MEM.ownerBillingTariffs)
        ? MEM.ownerBillingTariffs
        : ((snap && Array.isArray(snap.tariffs)) ? snap.tariffs : []);
      const subs = (snap && Array.isArray(snap.subscriptions)) ? snap.subscriptions : [];
      const pays = (snap && Array.isArray(snap.payments)) ? snap.payments : [];
      const refs = (snap && Array.isArray(snap.refunds)) ? snap.refunds : [];
      const cbs = (snap && Array.isArray(snap.chargebacks)) ? snap.chargebacks : [];
      const orgNameById = {};
      (d.orgs || []).forEach(o => { orgNameById[o.id] = o.nombre; });
      const reauthActive = !!sec.reauth_active;
      const pendingT = MEM.ownerPendingTariff;
      const pendingR = MEM.ownerPendingRefundResolve;
      const pendingC = MEM.ownerPendingCbResolve;

      bodyHtml = `
        <section class="pf-card">
          <div class="pf-head-row">
            <div>
              <h3>Facturación comercial y administración del libro financiero</h3>
              <div class="pf-meta-row">
                <span>Entorno: <b>${hEsc(ledgerEnv)}</b></span>
                <span class="pf-sep">·</span>
                <span>Cobro externo: <b>${billingEnabled ? 'Habilitado' : 'Deshabilitado (sin llamadas a Mercado Pago)'}</b></span>
                <span class="pf-sep">·</span>
                <span>Integridad del libro: <b class="pf-status-txt ${ledgerFailed ? 'is-err' : 'is-ok'}">${ledgerFailed ? 'Bloqueado (fail-closed)' : 'Verificada'}</b></span>
                ${snap && snap.ledger_seq !== undefined ? `<span class="pf-sep">·</span><span class="pf-num">Secuencia: ${hEsc(String(snap.ledger_seq))}</span>` : ''}
                ${snap && snap.webhook_events_count !== undefined ? `<span class="pf-sep">·</span><span class="pf-num">Webhooks registrados: ${hEsc(String(snap.webhook_events_count))}</span>` : ''}
              </div>
            </div>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn" id="pf-ob-refresh">Actualizar desde servidor</button>
              <button type="button" class="pf-btn" data-pf-jump-audit="billing">Ver auditoría comercial</button>
            </div>
          </div>
          ${!billingEnabled ? `<div class="pf-alert warn" role="status"><b>Entorno MP_ENV=disabled:</b> no se realizan llamadas externas a Mercado Pago, no existen cobros reales y las conciliaciones operan exclusivamente sobre el libro local (<code>mp_ledger.json</code>).</div>` : ''}
          ${ledgerFailed ? `<div class="pf-alert err" role="alert"><b>Libro financiero bloqueado (fail-closed):</b> ${hEsc((snap && snap.error) || 'No se pudo verificar la integridad del libro.')} Las operaciones comerciales quedan restringidas hasta resolver la verificación.</div>` : ''}
          ${!reauthActive ? `<div class="pf-alert warn" role="status"><b>Reautenticación vencida:</b> para editar tarifas, conciliar suscripciones o resolver reembolsos/contracargos debés confirmar tu identidad nuevamente en <button type="button" class="pf-btn" data-pf-jump-tab="seguridad">Seguridad OWNER</button>.</div>` : ''}
          ${MEM.ownerBillingErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerBillingErr)}</div>` : ''}
          ${MEM.ownerBillingMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.ownerBillingMsg)}</div>` : ''}
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <h3>Resumen global de suscripciones y movimientos</h3>
          <div class="pf-kpis">
            <div class="pf-kpi"><b>${hEsc(String(sum.orgs_with_subscription))}</b><span>Org. con suscripción</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.active))}</b><span>Activas</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.pending))}</b><span>Pendientes</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.past_due))}</b><span>En mora</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.canceled))}</b><span>Canceladas</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.suspended))}</b><span>Suspendidas</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.expired))}</b><span>Vencidas</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.under_review))}</b><span>Bajo revisión</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.payments_count))}</b><span>Pagos registrados</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.refunds_count))}</b><span>Reembolsos</span></div>
            <div class="pf-kpi"><b>${hEsc(String(sum.chargebacks_count))}</b><span>Contracargos</span></div>
          </div>
          <h4 style="margin-top:.9rem">Conceptos monetarios separados (ARS · sin mezclar ingresos con disputas ni pendientes)</h4>
          <div class="pf-money-grid">
            <div class="pf-money-cell"><b>${hEsc(fmtArs(amounts.collected_confirmed))}</b><span>Ingresos cobrados confirmados</span></div>
            <div class="pf-money-cell"><b>${hEsc(fmtArs(amounts.pending_expected))}</b><span>Importes pendientes (no cobrados)</span></div>
            <div class="pf-money-cell"><b>${hEsc(fmtArs(amounts.refunded_total))}</b><span>Reembolsos acumulados</span></div>
            <div class="pf-money-cell"><b>${hEsc(fmtArs(amounts.disputed_chargebacks))}</b><span>Montos disputados / contracargo</span></div>
          </div>
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <div class="pf-head-row">
            <div>
              <h3>Tarifas comerciales (moneda ARS)</h3>
              <p class="meta" style="margin:0">Las tarifas permanecen deshabilitadas hasta que OWNER las configure con un motivo obligatorio. Si una tarifa se habilita, el importe debe ser positivo.</p>
            </div>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn" id="pf-ob-tariffs-load"${reauthActive ? '' : ' disabled'}>Consultar tarifas protegidas</button>
            </div>
          </div>
          ${MEM.ownerBillingTariffsErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerBillingTariffsErr)}</div>` : ''}
          ${pendingT ? `<div class="pf-confirm-box" role="region" aria-label="Confirmar actualización de tarifa">
            <h4>Confirmar modificación de tarifa comercial</h4>
            <p class="meta">Plan: <b>${hEsc(fmtPlanLabel(pendingT.plan_id))}</b> · Ciclo: <b>${hEsc(fmtCycleLabel(pendingT.billing_cycle))}</b> · Estado: <b>${pendingT.enabled ? 'Habilitada' : 'Deshabilitada'}</b> · Importe: <b class="pf-num">${pendingT.amount_ars === null ? 'Sin configurar' : hEsc(fmtArs(pendingT.amount_ars))}</b><br>Motivo: ${hEsc(pendingT.motivo)}</p>
            <p class="meta">Esta operación se audita en el libro financiero y no activa cobros externos mientras <code>MP_ENV=disabled</code>.</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-ob-tariff-confirm">Confirmar y guardar tarifa</button>
              <button type="button" class="pf-btn" id="pf-ob-tariff-cancel">Cancelar</button>
            </div>
          </div>` : ''}
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Plan</th><th>Ciclo</th><th>Moneda</th><th class="pf-td-num">Importe actual</th><th>Estado</th><th>Última actualización</th><th>Acción</th></tr></thead>
            <tbody>${tariffs.map(t => {
              const key = hEsc(t.plan_id + '__' + t.billing_cycle);
              return `<tr>
                <td><b>${hEsc(fmtPlanLabel(t.plan_id))}</b></td>
                <td>${hEsc(fmtCycleLabel(t.billing_cycle))}</td>
                <td>ARS</td>
                <td class="pf-td-num">${t.amount_ars === null || t.amount_ars === undefined ? 'Precio no configurado' : hEsc(fmtArs(t.amount_ars))}</td>
                <td><span class="pf-status-txt ${t.enabled ? 'is-ok' : 'is-muted'}">${t.enabled ? 'Habilitada' : 'Deshabilitada'}</span></td>
                <td class="pf-meta">${t.updated_at ? hEsc(fmtDateTimeUtc(t.updated_at)) : 'Sin cambios'}${t.motivo ? `<br>${hEsc(t.motivo)}` : ''}</td>
                <td>
                  <form class="pf-inline-form" data-pf-ob-tariff-form="${key}" data-plan="${hEsc(t.plan_id)}" data-cycle="${hEsc(t.billing_cycle)}">
                    <input type="number" step="0.01" min="0" name="amount_ars" value="${t.amount_ars !== null && t.amount_ars !== undefined ? hEsc(String(t.amount_ars)) : ''}" placeholder="Importe ARS" aria-label="Importe ARS para ${hEsc(t.plan_id)} ${hEsc(t.billing_cycle)}" style="width:110px"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                    <select name="enabled" aria-label="Estado tarifa ${hEsc(t.plan_id)} ${hEsc(t.billing_cycle)}"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                      <option value="0"${!t.enabled ? ' selected' : ''}>Deshabilitada</option>
                      <option value="1"${t.enabled ? ' selected' : ''}>Habilitada</option>
                    </select>
                    <input type="text" name="motivo" minlength="4" maxlength="200" required placeholder="Motivo obligatorio" aria-label="Motivo del cambio" style="width:155px"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                    <button type="submit" class="pf-btn"${reauthActive && !ledgerFailed ? '' : ' disabled'}>Revisar y guardar</button>
                  </form>
                </td>
              </tr>`;
            }).join('') || '<tr><td colspan="7">Sin tarifas definidas en el libro.</td></tr>'}</tbody>
          </table></div>
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <h3>Conciliación ${billingEnabled ? 'y suscripciones' : 'local de suscripciones (sin consulta externa a Mercado Pago)'}</h3>
          ${MEM.ownerLastReconcile ? `<div class="pf-alert ok" role="status">
            <b>Última conciliación ejecutada (${MEM.ownerLastReconcile.external_request_sent ? 'con consulta externa' : 'solo local'}):</b>
            Suscripción <code>${hEsc(MEM.ownerLastReconcile.subscription_id)}</code> · Estado resultante: <b>${hEsc(MEM.ownerLastReconcile.status || 'Sin dato')}</b>
            ${MEM.ownerLastReconcile.pending_review ? ' · <b>Requiere revisión manual</b>' : ' · Sin discrepancias abiertas'}
            ${MEM.ownerLastReconcile.review_reason ? ' · Motivo: ' + hEsc(MEM.ownerLastReconcile.review_reason) : ''}
          </div>` : ''}
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Organización</th><th>Suscripción / Plan</th><th>Ciclo</th><th>Estado</th><th>Vigencia pagada</th><th>Revisión</th><th>Acción</th></tr></thead>
            <tbody>${subs.map(s => {
              const info = getBillingStatusInfo(s.status);
              const needsReview = !!(s.pending_review || s.access_review_required);
              return `<tr>
                <td><b>${hEsc(orgNameById[s.org_id] || s.org_id)}</b><br><span class="pf-meta">${hEsc(s.org_id)}</span></td>
                <td><b>${hEsc(fmtPlanLabel(s.plan_id))}</b><br><span class="pf-meta">${hEsc(s.id)}</span></td>
                <td>${hEsc(fmtCycleLabel(s.billing_cycle))}</td>
                <td><span class="pf-status-txt ${info.cls}">${hEsc(info.label)}</span></td>
                <td class="pf-num">${hEsc(fmtDateShort(s.paid_through))}${s.grace_until ? `<br><span class="pf-meta">Gracia: ${hEsc(fmtDateShort(s.grace_until))}</span>` : ''}</td>
                <td class="pf-meta">${needsReview ? `<b class="pf-status-txt is-warn">Requiere revisión</b>${s.review_reason ? `<br>${hEsc(s.review_reason)}` : ''}` : 'Sin incidencias'}</td>
                <td><button type="button" class="pf-btn" data-pf-ob-reconcile="${hEsc(s.id)}"${reauthActive && !ledgerFailed ? '' : ' disabled'}>${billingEnabled ? 'Conciliar' : 'Conciliar localmente'}</button></td>
              </tr>`;
            }).join('') || '<tr><td colspan="7">No existen suscripciones registradas en el libro financiero todavía.</td></tr>'}</tbody>
          </table></div>
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <h3>Reembolsos registrados (${refs.length})</h3>
          <p class="meta">Una resolución administrativa local <b>no realiza ninguna devolución de dinero en Mercado Pago</b>. El historial financiero nunca se elimina ni sobrescribe.</p>
          ${pendingR ? `<div class="pf-confirm-box" role="region" aria-label="Confirmar resolución de reembolso">
            <h4>Confirmar resolución administrativa local de reembolso</h4>
            <p class="meta">Pago: <code>${hEsc(pendingR.payment_id)}</code> · Resolución: <b>${hEsc(pendingR.resolution)}</b> · Motivo: ${hEsc(pendingR.motivo)}<br>Esta acción no transfiere fondos ni invoca APIs de Mercado Pago; solo actualiza el estado administrativo auditado.</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-ob-ref-confirm">Confirmar resolución local</button>
              <button type="button" class="pf-btn" id="pf-ob-ref-cancel">Cancelar</button>
            </div>
          </div>` : ''}
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Pago / Org.</th><th>Tipo</th><th class="pf-td-num">Importe</th><th>Estado revisión</th><th>Resolución administrativa local</th></tr></thead>
            <tbody>${refs.map(r => `<tr>
              <td class="pf-num">${hEsc(fmtDateTimeUtc(r.created_at))}</td>
              <td><code>${hEsc(r.mp_payment_id)}</code><br><span class="pf-meta">${hEsc(orgNameById[r.org_id] || r.org_id)}</span></td>
              <td>${hEsc(r.kind === 'total' ? 'Total' : 'Parcial')}</td>
              <td class="pf-td-num">${hEsc(fmtArs(r.amount_ars))}</td>
              <td class="pf-meta"><b>${hEsc(fmtReviewStatus(r.review_status))}</b>${r.resolved_at ? `<br>${hEsc(fmtDateTimeUtc(r.resolved_at))} · ${hEsc(r.resolved_by || '')}` : ''}${r.resolution_motivo ? `<br>${hEsc(r.resolution_motivo)}` : (r.motivo ? `<br>${hEsc(r.motivo)}` : '')}</td>
              <td>
                <form class="pf-inline-form" data-pf-ob-ref-form="${hEsc(r.mp_payment_id)}">
                  <select name="resolution" aria-label="Resolución de reembolso"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                    <option value="mark_reviewed">Marcar revisado</option>
                    <option value="keep_active">Mantener activo</option>
                    <option value="confirm_revoked">Confirmar revocación</option>
                  </select>
                  <input type="text" name="motivo" minlength="4" maxlength="240" required placeholder="Motivo obligatorio" style="width:165px"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                  <button type="submit" class="pf-btn"${reauthActive && !ledgerFailed ? '' : ' disabled'}>Revisar resolución</button>
                </form>
              </td>
            </tr>`).join('') || '<tr><td colspan="6">Sin reembolsos registrados.</td></tr>'}</tbody>
          </table></div>
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <h3>Contracargos registrados (${cbs.length})</h3>
          <p class="meta">La resolución administrativa local <b>preserva todo el historial</b> y no modifica la disputa ante el banco ni ante Mercado Pago.</p>
          ${pendingC ? `<div class="pf-confirm-box" role="region" aria-label="Confirmar resolución de contracargo">
            <h4>Confirmar resolución administrativa local de contracargo</h4>
            <p class="meta">Pago: <code>${hEsc(pendingC.payment_id)}</code> · Resolución: <b>${hEsc(pendingC.resolution)}</b> · Motivo: ${hEsc(pendingC.motivo)}<br>Esta acción no contacta a Mercado Pago; solo registra la decisión administrativa auditada en el libro.</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-ob-cb-confirm">Confirmar resolución local</button>
              <button type="button" class="pf-btn" id="pf-ob-cb-cancel">Cancelar</button>
            </div>
          </div>` : ''}
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Pago / Org.</th><th>Detalle MP</th><th class="pf-td-num">Importe</th><th>Estado revisión</th><th>Resolución administrativa local</th></tr></thead>
            <tbody>${cbs.map(c => `<tr>
              <td class="pf-num">${hEsc(fmtDateTimeUtc(c.created_at))}</td>
              <td><code>${hEsc(c.mp_payment_id)}</code><br><span class="pf-meta">${hEsc(orgNameById[c.org_id] || c.org_id)}</span></td>
              <td class="pf-meta">${hEsc(c.mp_status_detail || '—')}</td>
              <td class="pf-td-num">${hEsc(fmtArs(c.amount_ars))}</td>
              <td class="pf-meta"><b>${hEsc(fmtReviewStatus(c.review_status))}</b>${c.resolved_at ? `<br>${hEsc(fmtDateTimeUtc(c.resolved_at))} · ${hEsc(c.resolved_by || '')}` : ''}${c.resolution_motivo ? `<br>${hEsc(c.resolution_motivo)}` : ''}</td>
              <td>
                <form class="pf-inline-form" data-pf-ob-cb-form="${hEsc(c.mp_payment_id)}">
                  <select name="resolution" aria-label="Resolución de contracargo"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                    <option value="mark_reviewed">Marcar revisado</option>
                    <option value="confirm_suspended">Confirmar suspensión</option>
                    <option value="restore_after_reimbursement">Restaurar tras reembolso</option>
                  </select>
                  <input type="text" name="motivo" minlength="4" maxlength="240" required placeholder="Motivo obligatorio" style="width:165px"${reauthActive && !ledgerFailed ? '' : ' disabled'}>
                  <button type="submit" class="pf-btn"${reauthActive && !ledgerFailed ? '' : ' disabled'}>Revisar resolución</button>
                </form>
              </td>
            </tr>`).join('') || '<tr><td colspan="6">Sin contracargos registrados.</td></tr>'}</tbody>
          </table></div>
        </section>

        <section class="pf-card" style="margin-top:.85rem">
          <h3>Pagos registrados en el libro financiero (${pays.length})</h3>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Actualizado UTC</th><th>Organización</th><th>Pago MP</th><th>Estado efectivo</th><th class="pf-td-num">Importe</th><th class="pf-td-num">Reembolsado</th><th>Período verificado</th></tr></thead>
            <tbody>${pays.map(pay => `<tr>
              <td class="pf-num">${hEsc(fmtDateTimeUtc(pay.updated_at))}</td>
              <td>${hEsc(orgNameById[pay.org_id] || pay.org_id)}</td>
              <td><code>${hEsc(pay.mp_payment_id)}</code></td>
              <td>${hEsc(fmtEffectiveState(pay.effective_financial_state))}<br><span class="pf-meta">${hEsc(pay.mp_status || '')}${pay.mp_status_detail ? ' · ' + hEsc(pay.mp_status_detail) : ''}</span></td>
              <td class="pf-td-num">${hEsc(fmtArs(pay.transaction_amount))}</td>
              <td class="pf-td-num">${hEsc(fmtArs(pay.transaction_amount_refunded || 0))}</td>
              <td class="pf-num">${pay.period_start ? hEsc(fmtDateShort(pay.period_start)) + ' / ' + hEsc(fmtDateShort(pay.period_end)) : '—'}</td>
            </tr>`).join('') || '<tr><td colspan="7">Sin pagos registrados en el libro financiero.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'comercial') {
      const cp = d.commercial_params || {};
      const ints = d.integrations || [];
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Parámetros Comerciales No Secretos</h3>
            <p class="meta">Nunca acepta claves, tokens ni activa cobros reales ($0 ARS).</p>
            <form class="pf-form" id="pf-cp-form">
              <label>Etiqueta de moneda<input type="text" id="pf-cp-cur" maxlength="10" value="${hEsc(cp.currency_label || 'ARS')}"></label>
              <label>Contacto comercial / soporte<input type="text" id="pf-cp-contact" maxlength="120" value="${hEsc(cp.support_contact || '')}" placeholder="soporte@tu-dominio.com"></label>
              <label>Nota sobre cobros / prueba<textarea id="pf-cp-trial" rows="2">${hEsc(cp.trial_note || '')}</textarea></label>
              <label>Política de renovación<textarea id="pf-cp-renew" rows="2">${hEsc(cp.renewal_policy || '')}</textarea></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar parámetros</button></div>
            </form>
          </section>
          <section class="pf-card">
            <h3>Estado de Integraciones (Sin Exponer Tokens)</h3>
            <div class="pf-tbl-wrap"><table class="pf-tbl">
              <thead><tr><th>Integración</th><th>Configurada</th><th>Detalle</th></tr></thead>
              <tbody>${ints.map(it => `<tr>
                <td><b>${hEsc(it.nombre)}</b></td>
                <td>${it.configured ? 'Sí' : 'No'}</td>
                <td class="pf-meta">${hEsc(it.nota || '')}</td>
              </tr>`).join('')}</tbody>
            </table></div>
          </section>
        </div>`;
    } else if (tab === 'versiones') {
      const pub = d.global_config.publication || {};
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Control de Publicación</h3>
            <form class="pf-form" id="pf-pub-form">
              <label>Estado de publicación
                <select id="pf-pub-stage">
                  <option value="desarrollo_local"${pub.stage === 'desarrollo_local' ? ' selected' : ''}>Desarrollo local controlado</option>
                  <option value="listo_revision"${pub.stage === 'listo_revision' ? ' selected' : ''}>Listo para revisión del propietario</option>
                  <option value="sincronizado_github"${pub.stage === 'sincronizado_github' ? ' selected' : ''}>Sincronizado manualmente con GitHub main</option>
                </select>
              </label>
              <label>Etiqueta de versión objetivo<input type="text" id="pf-pub-tag" value="${hEsc(pub.last_release_tag || d.version)}"></label>
              <label>Nota de publicación<textarea id="pf-pub-note" rows="2">${hEsc(pub.note || '')}</textarea></label>
              <p class="meta">Repositorio oficial: <code>${hEsc(pub.official_repo || 'nexxusconsultora-lab/newar')}</code> (${hEsc(pub.official_branch || 'main')})</p>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar estado de publicación</button></div>
            </form>
          </section>
          <section class="pf-card">
            <h3>Registrar Nueva Versión</h3>
            <form class="pf-form" id="pf-ver-form">
              <label>Número de versión<input type="text" id="pf-ver-num" required placeholder="Ej. 10.0.1"></label>
              <label>Resumen de cambios<textarea id="pf-ver-sum" rows="2" required placeholder="Descripción clara del cambio verificado"></textarea></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Registrar versión</button></div>
            </form>
          </section>
        </div>
        <section class="pf-card">
          <h3>Historial de Versiones y Registro de Modificaciones</h3>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha</th><th>Tipo / Objetivo</th><th>Autor</th><th>Descripción</th></tr></thead>
            <tbody>
              ${(d.versions || []).map(v => `<tr><td class="pf-num">${hEsc(v.at.slice(0, 19).replace('T', ' '))}</td><td>Versión <b>${hEsc(v.version)}</b></td><td>${hEsc(v.by)}</td><td>${hEsc(v.summary)}</td></tr>`).join('')}
              ${(d.modifications || []).slice(0, 20).map(m => `<tr><td class="pf-num">${hEsc(m.at.slice(0, 19).replace('T', ' '))}</td><td>${hEsc(m.target)}</td><td>${hEsc(m.actor)}</td><td>${hEsc(m.summary)}</td></tr>`).join('')}
            </tbody>
          </table></div>
        </section>`;
    } else if (tab === 'nucleo') {
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Configuración Global y Módulos</h3>
            <form class="pf-form" id="pf-cfg-form">
              <label>Nombre de plataforma<input type="text" id="pf-cfg-name" value="${hEsc(d.global_config.platform_name)}"></label>
              <label>Marca institucional<input type="text" id="pf-cfg-brand" value="${hEsc(d.global_config.owner_brand)}"></label>
              <label>Aviso en entorno público<textarea id="pf-cfg-notice" rows="2">${hEsc(d.global_config.public_notice)}</textarea></label>
              <label><input type="checkbox" id="pf-cfg-maint"${d.global_config.maintenance_mode ? ' checked' : ''} style="width:auto"> Aviso de mantenimiento en entorno público</label>
              <div style="margin-top:.35rem"><b>Módulos del sistema</b>
                ${PC.MODULE_CATALOG.map(m => {
                  const stMod = d.modules[m.id] || { enabled: true };
                  return `<label style="display:flex;align-items:center;gap:.4rem;margin:.25rem 0"><input type="checkbox" data-pf-mod="${hEsc(m.id)}"${stMod.enabled !== false ? ' checked' : ''}${m.nucleo_protegido ? ' disabled' : ''} style="width:auto"> <span>${hEsc(m.nombre)} (${hEsc(m.entorno)}${m.nucleo_protegido ? ' · núcleo protegido' : ''})</span></label>`;
                }).join('')}
              </div>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar configuración y módulos</button></div>
            </form>
          </section>
          <section class="pf-card">
            <h3>Reglas Epistemológicas y Ontología (Bloqueadas)</h3>
            <p class="meta">Ningún cliente ni módulo externo puede relajar estas reglas del núcleo:</p>
            <ul>${PC.EPISTEMIC_LAYERS.map(ep => `<li class="meta"><b>${hEsc(ep.label)}:</b> ${hEsc(ep.regla)}</li>`).join('')}</ul>
            <h4 style="margin-top:.9rem">Administración de Agentes Analíticos</h4>
            ${Object.keys(d.agents || {}).map(agId => {
              const ag = d.agents[agId];
              return `<div style="border-top:1px solid var(--line);padding:.45rem 0">
                <div class="pf-row-actions" style="justify-content:space-between">
                  <span><b>${hEsc(ag.nombre)}</b> · ${hEsc(ag.rigor)}</span>
                  <button type="button" class="pf-btn" data-pf-agent-toggle="${hEsc(agId)}" data-pf-next="${ag.enabled ? '0' : '1'}">${ag.enabled ? 'Desactivar' : 'Activar'}</button>
                </div>
              </div>`;
            }).join('')}
          </section>
        </div>
        <section class="pf-card">
          <h3>Administración de Fuentes Globales (${hEsc(String(d.sources.total_catalogadas))} catalogadas en solo lectura)</h3>
          <p class="meta">Las fuentes base en <code>data/fuentes_index.json</code> nunca se sobrescriben destructivamente; las decisiones del propietario se registran como capa de gobernanza.</p>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>ID</th><th>Fuente oficial</th><th>Ámbito</th><th>Estado gobernanza</th><th>Nota del propietario</th><th>Acción</th></tr></thead>
            <tbody>${(d.sources.muestra_control || []).slice(0, 15).map(s => `<tr>
              <td class="pf-num">${hEsc(s.id)}</td>
              <td>${hEsc(s.nombre)}${s.url ? ` · <a href="${hSafe(s.url)}" target="_blank" rel="noopener noreferrer">web</a>` : ''}</td>
              <td>${hEsc(s.ambito)}</td>
              <td>${s.enabled ? 'Habilitada' : 'Pausada por Owner'}</td>
              <td>${hEsc(s.owner_note || '—')}</td>
              <td><button type="button" class="pf-btn" data-pf-src-toggle="${hEsc(s.id)}" data-pf-next="${s.enabled ? '0' : '1'}">${s.enabled ? 'Pausar' : 'Habilitar'}</button></td>
            </tr>`).join('')}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'clientes') {
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Crear Organización Cliente (Espacio Aislado)</h3>
            <form class="pf-form" id="pf-org-form">
              <label>Nombre de la organización<input type="text" id="pf-org-name" required placeholder="Ej. Cámara Minera de Salta"></label>
              <label>Sector<input type="text" id="pf-org-sector" value="Institucional"></label>
              <label>Nivel comercial asignado
                <select id="pf-org-plan">
                  ${(d.plans || []).map(p => `<option value="${hEsc(p.id)}"${p.id === 'institutional' ? ' selected' : ''}>${hEsc(p.nombre)} (máx. ${hEsc(String(p.cantidad_usuarios.max))} usuarios)</option>`).join('')}
                </select>
              </label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Crear espacio organizacional</button></div>
            </form>
          </section>
          <section class="pf-card">
            <h3>Crear Usuario de Organización</h3>
            <form class="pf-form" id="pf-usr-form">
              <label>Organización destino
                <select id="pf-usr-org" required>
                  ${(d.orgs || []).length ? d.orgs.map(o => `<option value="${hEsc(o.id)}">${hEsc(o.nombre)} (${hEsc(o.plan)})</option>`).join('') : '<option value="">Primero creá una organización</option>'}
                </select>
              </label>
              <label>Nombre completo<input type="text" id="pf-usr-name" required placeholder="Ana Gómez"></label>
              <label>Email de acceso<input type="email" id="pf-usr-email" required placeholder="ana@organizacion.org"></label>
              <label>Rol en la organización
                <select id="pf-usr-role">
                  <option value="org_admin">Administrador institucional (org_admin)</option>
                  <option value="analista" selected>Analista (analista)</option>
                  <option value="usuario">Usuario de lectura (usuario)</option>
                </select>
              </label>
              <label>Contraseña inicial (mín. 8 caracteres)<input type="password" id="pf-usr-pass" required minlength="8" autocomplete="new-password"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary"${(d.orgs || []).length ? '' : ' disabled'}>Crear usuario con hash scrypt</button></div>
            </form>
          </section>
        </div>
        <section class="pf-card">
          <h3>Organizaciones Registradas (${(d.orgs || []).length})</h3>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Organización</th><th>Plan</th><th>Suscripción</th><th>Uso</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>${(d.orgs || []).map(o => `<tr>
              <td><b>${hEsc(o.nombre)}</b><br><span class="pf-meta">ID: ${hEsc(o.id)} · ${hEsc(o.sector)}</span></td>
              <td>${hEsc(o.plan === 'ciudadano' ? 'Free (ciudadano)' : o.plan)}</td>
              <td>${hEsc(o.subscription_status || 'active')}</td>
              <td class="pf-num">${o.members_count} usuarios · ${o.dossiers_count} dossiers · ${o.follows_count} seg.</td>
              <td>${o.active ? 'Activa' : 'Suspendida'}</td>
              <td><button type="button" class="pf-btn" data-pf-org-toggle="${hEsc(o.id)}" data-pf-next="${o.active ? '0' : '1'}">${o.active ? 'Suspender' : 'Activar'}</button></td>
            </tr>`).join('') || '<tr><td colspan="6">Todavía no hay organizaciones creadas.</td></tr>'}</tbody>
          </table></div>
          ${(d.orgs || []).length ? `<form class="pf-form" id="pf-org-plan-form" style="margin-top:.85rem">
            <h4>Cambio manual de plan o estado de suscripción (auditado, nunca borra datos)</h4>
            <label>Organización
              <select id="pf-op-org" required>${d.orgs.map(o => `<option value="${hEsc(o.id)}">${hEsc(o.nombre)} (${hEsc(o.plan)} · ${hEsc(o.subscription_status || 'active')})</option>`).join('')}</select>
            </label>
            <label>Nuevo plan comercial
              <select id="pf-op-plan">${(d.plans || []).map(p => `<option value="${hEsc(p.id)}">${hEsc(p.etiqueta_display || p.nombre)}</option>`).join('')}</select>
            </label>
            <label>Estado de suscripción
              <select id="pf-op-status">
                <option value="pending">Pendiente de habilitación (solo lectura y exportación)</option>
                <option value="active">Activa (lectura, escritura y exportación)</option>
                <option value="past_due">Impaga (solo lectura y exportación)</option>
                <option value="canceled">Cancelada (solo lectura y exportación)</option>
                <option value="expired">Vencida (solo lectura y exportación)</option>
                <option value="suspended">Suspendida (lectura y escritura bloqueadas; exportación preservada)</option>
              </select>
            </label>
            <label>Motivo obligatorio del cambio (queda en auditoría)<input type="text" id="pf-op-motivo" required minlength="4" placeholder="Ej. Ajuste comercial acordado con dirección"></label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Aplicar cambio auditado</button></div>
          </form>
          <form class="pf-form" id="pf-org-extend-form" style="margin-top:.85rem">
            <h4>Extender suscripción por días (auditado, $0 ARS)</h4>
            <label>Organización
              <select id="pf-oe-org" required>${d.orgs.map(o => `<option value="${hEsc(o.id)}">${hEsc(o.nombre)} (${o.subscription_expires_at ? 'vence ' + hEsc(String(o.subscription_expires_at).slice(0, 10)) : 'sin vencimiento'})</option>`).join('')}</select>
            </label>
            <label>Días a extender (1–365)<input type="number" id="pf-oe-days" min="1" max="365" value="30" required></label>
            <label>Motivo obligatorio<input type="text" id="pf-oe-motivo" required minlength="4" placeholder="Ej. Extensión institucional sin cargo"></label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Extender suscripción</button></div>
          </form>` : ''}
        </section>
        <section class="pf-card" style="margin-top:.85rem">
          <h3>Usuarios y Permisos (${(d.users || []).length})</h3>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Usuario</th><th>Organización</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead>
            <tbody>${(d.users || []).map(u => `<tr>
              <td><b>${hEsc(u.nombre)}</b><br><span class="pf-meta">${hEsc(u.email)}</span></td>
              <td>${hEsc(u.org_id)}</td>
              <td>${hEsc(u.role)}</td>
              <td>${u.active ? 'Activo' : 'Deshabilitado'}</td>
              <td><button type="button" class="pf-btn" data-pf-usr-toggle="${hEsc(u.id)}" data-pf-next="${u.active ? '0' : '1'}">${u.active ? 'Deshabilitar' : 'Habilitar'}</button></td>
            </tr>`).join('') || '<tr><td colspan="5">Sin usuarios clientes aún.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'planes') {
      const ad = d.ads || PC.DEFAULT_AD_CONFIG;
      const slot0 = (ad.slots && ad.slots[0]) || PC.DEFAULT_AD_CONFIG.slots[0];
      const cat = d.authz_catalog || {};
      const caps = (cat.capabilities || []).filter(c => !c.owner_only);
      const editableCaps = caps.filter(c => c.editable_en_plan);
      const selectedPlanId = MEM.ownerEditPlanId || ((d.plans && d.plans[0] && d.plans[0].id) || 'ciudadano');
      const selPlan = (d.plans || []).find(p => p.id === selectedPlanId) || (d.plans && d.plans[0]) || null;
      const selEnts = (selPlan && selPlan.entitlements) || {};
      const unimpl = cat.unimplemented_items || [];
      bodyHtml = `
        <section class="pf-card">
          <h3>Matriz Editable de Planes y Permisos Reales (OWNER fuera del catálogo comercial)</h3>
          <p class="meta">Los cambios se validan y guardan en servidor (<code>.newar-store/platform_state.json</code>) y se aplican de inmediato en cada solicitud. Ningún plan puede otorgar permisos <code>OWNER</code> ni habilitar cobros automáticos ($0 ARS).</p>
          ${renderPlansMatrixHtml(d.plans)}
          <div class="pf-tbl-wrap" style="margin-top:.85rem"><table class="pf-tbl">
            <thead><tr><th>Capacidad real comprobada</th><th>Endpoints</th>${(d.plans || []).map(p => `<th>${hEsc(p.etiqueta_display || p.nombre)}</th>`).join('')}<th>OWNER global</th></tr></thead>
            <tbody>${(cat.capabilities || []).map(c => `<tr>
              <td><b>${hEsc(c.nombre)}</b><br><span class="pf-meta"><code>${hEsc(c.id)}</code></span></td>
              <td class="pf-meta">${hEsc((c.endpoints || []).join(', '))}</td>
              ${(d.plans || []).map(p => {
                const allowed = !c.owner_only && !!(p.entitlements && p.entitlements[c.id]);
                return `<td class="pf-num">${c.owner_only ? 'Bloqueado' : (allowed ? 'Habilitado' : 'No')}</td>`;
              }).join('')}
              <td class="pf-num">Sí (fuera de catálogo)</td>
            </tr>`).join('')}</tbody>
          </table></div>
          ${selPlan ? `<form class="pf-form" id="pf-plan-edit-form" style="margin-top:.85rem">
            <h4>Editar cuotas y permisos reales del plan</h4>
            <label>Seleccionar plan comercial
              <select id="pf-pe-id">${(d.plans || []).map(p => `<option value="${hEsc(p.id)}"${p.id === selPlan.id ? ' selected' : ''}>${hEsc(p.etiqueta_display || p.nombre)}</option>`).join('')}</select>
            </label>
            <label>Máximo de usuarios<input type="number" id="pf-pe-users" min="1" max="1000" value="${hEsc(String(selPlan.cantidad_usuarios.max))}"></label>
            <label>Máximo de dossiers<input type="number" id="pf-pe-dossiers" min="1" max="50000" value="${hEsc(String(selPlan.capacidad_almacenamiento.max_dossiers))}"></label>
            <label>Máximo de seguimientos<input type="number" id="pf-pe-follows" min="1" max="20000" value="${hEsc(String(selPlan.capacidad_almacenamiento.max_seguimientos))}"></label>
            <label>Almacenamiento (MB)<input type="number" id="pf-pe-mb" min="1" max="10000" value="${hEsc(String(selPlan.capacidad_almacenamiento.storage_mb))}"></label>
            <div style="margin-top:.25rem"><b>Permisos editables del plan (${hEsc(selPlan.etiqueta_display || selPlan.nombre)})</b>
              ${editableCaps.map(c => `<label style="display:flex;align-items:center;gap:.4rem;margin:.25rem 0"><input type="checkbox" data-pf-ent="${hEsc(c.id)}"${selEnts[c.id] ? ' checked' : ''} style="width:auto"> <span>${hEsc(c.nombre)} (<code>${hEsc(c.id)}</code>)</span></label>`).join('')}
            </div>
            <label>Motivo obligatorio del cambio (auditado)<input type="text" id="pf-pe-motivo" required minlength="4" placeholder="Ej. Habilitar exportación verificada para este nivel"></label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar cuotas y permisos</button></div>
          </form>` : ''}
          ${unimpl.length ? `<div class="pf-alert warn" style="margin-top:.85rem"><b>Funciones todavía no implementadas o sin enforcement en servidor:</b>
            <ul style="margin:.35rem 0 0;padding-left:1.2rem">${unimpl.map(it => `<li class="meta"><code>${hEsc(it.id)}</code>: ${hEsc(it.detalle)}</li>`).join('')}</ul>
          </div>` : ''}
          <form class="pf-form" id="pf-plan-create-form" style="margin-top:.95rem;border-top:1px solid var(--line);padding-top:.8rem">
            <h4>Crear nuevo plan comercial (requiere reautenticación)</h4>
            <label>Identificador único (slug, nunca owner)<input type="text" id="pf-pc-id" required placeholder="ej. prensa-regional"></label>
            <label>Nombre comercial<input type="text" id="pf-pc-name" required placeholder="Prensa Regional"></label>
            <label>Descripción<input type="text" id="pf-pc-desc" placeholder="Plan personalizado sin cobro activo"></label>
            <label>Máximo de usuarios<input type="number" id="pf-pc-users" min="1" max="1000" value="10"></label>
            <label>Máximo de dossiers<input type="number" id="pf-pc-dossiers" min="1" max="50000" value="50"></label>
            <label>Máximo de seguimientos<input type="number" id="pf-pc-follows" min="1" max="20000" value="50"></label>
            <label>Almacenamiento (MB)<input type="number" id="pf-pc-mb" min="1" max="10000" value="50"></label>
            <label>Motivo obligatorio<input type="text" id="pf-pc-motivo" required minlength="4" placeholder="Ej. Nuevo nivel para convenio institucional"></label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Crear plan comercial</button></div>
          </form>
        </section>
        <section class="pf-card" style="margin-top:.85rem">
          <h3>Gestión de Publicidad Separada (Modalidad Ciudadano gratuita)</h3>
          <p class="meta">Invariantes forzadas en servidor: nunca altera búsquedas, rankings, indicadores, informes ni conclusiones; sin acceso a espacios privados; sin redes publicitarias externas activas.</p>
          <form class="pf-form" id="pf-ad-form">
            <label><input type="checkbox" id="pf-ad-en"${ad.enabled_in_public_free ? ' checked' : ''} style="width:auto"> Mostrar espacio publicitario identificado en vistas públicas permitidas</label>
            <label>Etiqueta obligatoria de transparencia<input type="text" id="pf-ad-lbl" value="${hEsc(ad.disclosure_label || '')}"></label>
            <label>Título del espacio<input type="text" id="pf-ad-t" value="${hEsc(slot0.titulo || '')}"></label>
            <label>Anunciante / patrocinio<input type="text" id="pf-ad-ann" value="${hEsc(slot0.anunciante || '')}"></label>
            <label>Texto visible<textarea id="pf-ad-txt" rows="2">${hEsc(slot0.texto || '')}</textarea></label>
            <label><input type="checkbox" id="pf-ad-slot-on"${slot0.activo ? ' checked' : ''} style="width:auto"> Activar este slot en pie de página público</label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar reglas de publicidad</button></div>
          </form>
        </section>`;
    } else if (tab === 'seguridad') {
      const rep = d.integrity || {};
      const os = d.owner_security || {};
      const alerts = d.security_alerts || [];
      const rot = MEM.ownerRotateData;
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Reautenticación Paso a Paso (Acciones Sensibles)</h3>
            <p class="meta">Estado: <b>${os.reauth_active ? 'Verificada (activa)' : 'Expirada — reconfirmá para editar planes, correo, clave, MFA o restaurar respaldos'}</b></p>
            <form class="pf-form" id="pf-reauth-form">
              <label>Contraseña actual OWNER<input type="password" id="pf-ra-pwd" required autocomplete="current-password"></label>
              <label>Código TOTP (6 dígitos)<input type="text" id="pf-ra-totp" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000"></label>
              <label>O código de recuperación<input type="text" id="pf-ra-rc" maxlength="20" autocomplete="off" placeholder="XXXX-XXXX-XXXX"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Confirmar identidad (10 min)</button></div>
            </form>
          </section>
          <section class="pf-card">
            <h3>Credenciales, MFA y Sesiones Privilegiadas</h3>
            <p class="meta">Correo confirmado: <b>${hEsc(os.email || '')}</b> · Códigos de recuperación disponibles: <b>${hEsc(String(os.recovery_codes_remaining || 0))}</b> · Sesiones OWNER activas: <b>${hEsc(String(os.active_owner_sessions || 1))}</b></p>
            <form class="pf-form" id="pf-sec-email-form">
              <label>Cambiar correo OWNER<input type="email" id="pf-se-new" required placeholder="nuevo-correo@dominio.com"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn">Actualizar correo (revoca otras sesiones)</button></div>
            </form>
            <form class="pf-form" id="pf-sec-pwd-form">
              <label>Nueva contraseña OWNER (mín. 10 caracteres)<input type="password" id="pf-sp-new" required minlength="10" autocomplete="new-password"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn">Rotar contraseña (revoca otras sesiones)</button></div>
            </form>
            <div class="pf-row-actions" style="margin-top:.55rem">
              <button type="button" class="pf-btn" id="pf-mfa-rotate-start">Rotar MFA y códigos</button>
              <button type="button" class="pf-btn" id="pf-sess-revoke-all">Revocar otras sesiones OWNER</button>
            </div>
            ${rot ? `<div class="pf-alert warn" style="margin-top:.6rem">
              <p class="meta"><b>Nuevo secreto Base32:</b> <code style="user-select:all">${hEsc(rot.manual_secret)}</code></p>
              <form class="pf-form" id="pf-mfa-rotate-confirm">
                <label>Confirmar código TOTP del nuevo secreto<input type="text" id="pf-mr-code" required inputmode="numeric" maxlength="6"></label>
                <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Completar rotación MFA</button></div>
              </form>
            </div>` : ''}
          </section>
          <section class="pf-card">
            <h3>Copias de Seguridad y Recuperación Controlada</h3>
            <p class="meta">Toda restauración valida esquema, checksum SHA-256 y consistencia antes de aplicarse, y guarda automáticamente una copia previa reversible.</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-bk-export">Exportar respaldo completo (.json + SHA-256)</button>
            </div>
            <form class="pf-form" id="pf-bk-restore-form" style="margin-top:.85rem">
              <label>Restaurar desde respaldo verificado (.json)<input type="file" id="pf-bk-file" accept=".json,application/json" required></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn">Validar y restaurar (requiere reautenticación)</button></div>
            </form>
            ${(d.pre_restore_snapshots || []).length ? `<h4 style="margin-top:.9rem">Copias previas disponibles para reversión</h4>
              ${d.pre_restore_snapshots.slice(0, 5).map(s => `<div class="pf-row-actions" style="justify-content:space-between;border-top:1px solid var(--line);padding:.35rem 0">
                <span class="pf-meta">${hEsc(s.id)} · ${Math.round(s.size / 1024)} KB</span>
                <button type="button" class="pf-btn" data-pf-rollback="${hEsc(s.id)}">Revertir</button>
              </div>`).join('')}` : '<p class="meta">Aún no se realizaron restauraciones.</p>'}
          </section>
          <section class="pf-card">
            <h3>Control de Integridad del Producto</h3>
            <div class="pf-kpis">
              <div class="pf-kpi"><b>${hEsc(String(rep.files_checked || 0))}</b><span>Archivos críticos</span></div>
              <div class="pf-kpi"><b>${hEsc(String((rep.changed_files || []).length))}</b><span>Modificados</span></div>
              <div class="pf-kpi"><b>${rep.json_consistency_ok ? 'OK' : 'ERROR'}</b><span>JSON</span></div>
              <div class="pf-kpi"><b>${rep.ad_isolation_verified ? 'OK' : 'ALERTA'}</b><span>Publicidad</span></div>
            </div>
            <p class="meta">Línea base SHA-256: <b>${rep.has_baseline ? hEsc(rep.baseline_at) : 'Sin capturar'}</b></p>
            <div class="pf-row-actions"><button type="button" class="pf-btn primary" id="pf-int-baseline">Capturar línea base SHA-256</button></div>
          </section>
        </div>
        <section class="pf-card" style="margin-top:.85rem">
          <div class="pf-head-row">
            <h3>Alertas de Seguridad OWNER (${alerts.length})</h3>
            ${alerts.some(a => !a.acknowledged) ? `<button type="button" class="pf-btn" id="pf-alerts-ack-all">Marcar todas como revisadas</button>` : ''}
          </div>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Nivel</th><th>Categoría</th><th>Mensaje</th><th>Estado</th></tr></thead>
            <tbody>${alerts.slice(0, 30).map(a => `<tr>
              <td class="pf-num">${hEsc(String(a.at || '').slice(0, 19).replace('T', ' '))}</td>
              <td><b>${hEsc(String(a.severity || 'info').toUpperCase())}</b></td>
              <td><code>${hEsc(a.category)}</code></td>
              <td>${hEsc(a.message)}</td>
              <td>${a.acknowledged ? 'Revisada' : 'Nueva'}</td>
            </tr>`).join('') || '<tr><td colspan="5">Sin alertas registradas.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    } else if (tab === 'auditoria') {
      const logs = Array.isArray(MEM.ownerAuditFiltered) ? MEM.ownerAuditFiltered : (d.audit_log || []);
      bodyHtml = `
        <section class="pf-card">
          <h3>Bitácora de Auditoría de Seguridad y Acciones Sensibles (${logs.length})</h3>
          <form class="pf-row-actions" id="pf-audit-filter-form" style="margin:.6rem 0">
            <input type="text" id="pf-af-q" placeholder="Filtrar acción, actor, org. o detalle…" value="${hEsc(MEM.ownerAuditFilterQ || '')}" style="padding:.42rem .65rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);min-width:220px">
            <select id="pf-af-st" style="padding:.42rem .65rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink)">
              <option value="">Todos los estados</option>
              <option value="ok"${MEM.ownerAuditFilterStatus === 'ok' ? ' selected' : ''}>OK</option>
              <option value="denied"${MEM.ownerAuditFilterStatus === 'denied' ? ' selected' : ''}>Rechazado</option>
            </select>
            <button type="submit" class="pf-btn primary">Filtrar</button>
          </form>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Acción</th><th>Actor</th><th>Rol</th><th>Org.</th><th>Estado</th><th>Detalle</th></tr></thead>
            <tbody>${logs.map(a => `<tr>
              <td class="pf-num">${hEsc(a.at.slice(0, 19).replace('T', ' '))}</td>
              <td><code>${hEsc(a.action)}</code></td>
              <td>${hEsc(a.actor_id)}</td>
              <td>${hEsc(a.actor_role)}</td>
              <td>${hEsc(a.org_id || '—')}</td>
              <td>${a.status === 'denied' ? '<b style="color:var(--negtx)">RECHAZADO</b>' : 'OK'}</td>
              <td>${hEsc(a.detail)}</td>
            </tr>`).join('') || '<tr><td colspan="7">Sin eventos registrados.</td></tr>'}</tbody>
          </table></div>
        </section>`;
    }

    mount.innerHTML = `<div class="pf-shell">
      <header class="pf-head">
        <div class="pf-head-row">
          <div>
            <div class="pf-meta">NEWAR OWNER · ${hEsc(d.global_config.owner_brand)} · Sesión: ${hEsc(MEM.user.email)}</div>
            <h2 class="sec" style="margin:.25rem 0">Consola de Control del Propietario</h2>
            <p class="meta" style="margin:0">Gobernanza exclusiva del núcleo, versiones, publicación, fuentes, clientes, planes, publicidad e integridad.</p>
          </div>
          <div class="pf-row-actions">
            <a class="pf-btn" href="#/inicio">Ir a NEWAR PUBLIC</a>
            <button type="button" class="pf-btn" id="pf-owner-logout">Cerrar sesión</button>
          </div>
        </div>
        <nav class="pf-nav" role="tablist" aria-label="Secciones de NEWAR OWNER">
          ${tabs.map(([id, lbl]) => `<button type="button" class="pf-tab${tab === id ? ' on' : ''}" data-pf-otab="${hEsc(id)}">${hEsc(lbl)}</button>`).join('')}
        </nav>
      </header>
      ${MEM.ownerErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerErr)}</div>` : ''}
      ${MEM.ownerMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.ownerMsg)}</div>` : ''}
      ${bodyHtml}
    </div>`;

    bindOwnerHandlers();
  }

  async function loadOwnerDashboard() {
    const res = await apiCall('/api/owner/dashboard');
    if (res && res.ok) {
      MEM.ownerData = res;
      MEM.ownerErr = '';
      MEM.ownerBillingCode = '';
    } else {
      MEM.ownerErr = explainBillingError(res);
      MEM.ownerBillingCode = (res && res.code) || '';
    }
    renderOwnerView();
  }

  async function loadOwnerBillingTariffs(silent) {
    MEM.ownerBillingTariffsErr = '';
    const res = await apiCall('/api/owner/billing/tariffs');
    if (res && res.ok && Array.isArray(res.tariffs)) {
      MEM.ownerBillingTariffs = res.tariffs;
    } else {
      MEM.ownerBillingTariffsErr = explainBillingError(res);
    }
    if (!silent) renderOwnerView();
  }

  function bindOwnerHandlers() {
    QA('[data-pf-otab]').forEach(b => b.addEventListener('click', () => {
      MEM.ownerTab = b.dataset.pfOtab;
      MEM.ownerErr = '';
      MEM.ownerMsg = '';
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      if (MEM.ownerTab === 'facturacion' && MEM.ownerData && MEM.ownerData.owner_security && MEM.ownerData.owner_security.reauth_active && !MEM.ownerBillingTariffs) {
        loadOwnerBillingTariffs();
      }
      renderOwnerView();
    }));

    QA('[data-pf-jump-audit]').forEach(b => b.addEventListener('click', async () => {
      const q = b.dataset.pfJumpAudit || '';
      MEM.ownerTab = 'auditoria';
      MEM.ownerAuditFilterQ = q;
      MEM.ownerAuditFilterStatus = '';
      const r = await apiCall('/api/owner/audit?q=' + encodeURIComponent(q));
      if (r && r.ok) MEM.ownerAuditFiltered = r.audit_log || [];
      renderOwnerView();
    }));

    const obRefresh = Q('#pf-ob-refresh');
    if (obRefresh) obRefresh.addEventListener('click', async () => {
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      await loadOwnerDashboard();
      if (MEM.ownerData && MEM.ownerData.owner_security && MEM.ownerData.owner_security.reauth_active) {
        await loadOwnerBillingTariffs();
      }
    });

    const obTariffsBtn = Q('#pf-ob-tariffs-load');
    if (obTariffsBtn) obTariffsBtn.addEventListener('click', async () => {
      await loadOwnerBillingTariffs();
    });

    QA('[data-pf-ob-tariff-form]').forEach(f => f.addEventListener('submit', (e) => {
      e.preventDefault();
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      const planId = f.dataset.plan;
      const cycle = f.dataset.cycle;
      const amtInput = f.querySelector('[name="amount_ars"]');
      const enInput = f.querySelector('[name="enabled"]');
      const motInput = f.querySelector('[name="motivo"]');
      const enabled = enInput && enInput.value === '1';
      const rawAmt = amtInput ? String(amtInput.value).trim() : '';
      const parsedAmt = rawAmt === '' ? null : Number(rawAmt);
      const motivo = motInput ? String(motInput.value).trim() : '';

      if (motivo.length < 4) {
        MEM.ownerBillingErr = 'Debés indicar un motivo obligatorio (mínimo 4 caracteres).';
        return renderOwnerView();
      }
      if (enabled && (parsedAmt === null || !Number.isFinite(parsedAmt) || parsedAmt <= 0)) {
        MEM.ownerBillingErr = 'Para habilitar una tarifa debés ingresar un importe ARS válido y positivo.';
        return renderOwnerView();
      }
      if (!enabled && parsedAmt !== null && (!Number.isFinite(parsedAmt) || parsedAmt < 0)) {
        MEM.ownerBillingErr = 'El importe ARS debe ser un número válido no negativo.';
        return renderOwnerView();
      }
      MEM.ownerPendingTariff = { plan_id: planId, billing_cycle: cycle, amount_ars: parsedAmt, enabled, motivo };
      renderOwnerView();
    }));

    const obTariffCancel = Q('#pf-ob-tariff-cancel');
    if (obTariffCancel) obTariffCancel.addEventListener('click', () => {
      MEM.ownerPendingTariff = null;
      renderOwnerView();
    });

    const obTariffConfirm = Q('#pf-ob-tariff-confirm');
    if (obTariffConfirm) obTariffConfirm.addEventListener('click', async () => {
      const t = MEM.ownerPendingTariff;
      if (!t) return;
      MEM.ownerPendingTariff = null;
      const r = await apiCall('/api/owner/billing/tariffs', {
        method: 'PUT',
        body: {
          plan_id: t.plan_id,
          billing_cycle: t.billing_cycle,
          amount_ars: t.amount_ars,
          enabled: t.enabled,
          motivo: t.motivo
        }
      });
      if (!r || !r.ok) {
        MEM.ownerBillingErr = explainBillingError(r);
        return renderOwnerView();
      }
      MEM.ownerBillingMsg = `Tarifa ${fmtPlanLabel(t.plan_id)} (${fmtCycleLabel(t.billing_cycle)}) actualizada y confirmada por el servidor.`;
      await loadOwnerBillingTariffs(true);
      await loadOwnerDashboard();
    });

    QA('[data-pf-ob-reconcile]').forEach(b => b.addEventListener('click', async () => {
      const subId = b.dataset.pfObReconcile;
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      const r = await apiCall('/api/owner/billing/reconcile/' + encodeURIComponent(subId), { method: 'POST', body: {} });
      if (!r || !r.ok) {
        MEM.ownerBillingErr = explainBillingError(r);
        return renderOwnerView();
      }
      MEM.ownerLastReconcile = {
        subscription_id: subId,
        external_request_sent: !!r.external_request_sent,
        status: r.subscription ? r.subscription.status : null,
        pending_review: !!(r.subscription && (r.subscription.pending_review || r.subscription.access_review_required)),
        review_reason: r.subscription ? r.subscription.review_reason : null
      };
      MEM.ownerBillingMsg = r.external_request_sent
        ? `Conciliación ejecutada para ${subId}.`
        : `Conciliación local ejecutada para ${subId} (sin llamadas externas a Mercado Pago).`;
      await loadOwnerDashboard();
    }));

    QA('[data-pf-ob-ref-form]').forEach(f => f.addEventListener('submit', (e) => {
      e.preventDefault();
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      const paymentId = f.dataset.pfObRefForm;
      const resolution = (f.querySelector('[name="resolution"]') || {}).value || '';
      const motivo = String((f.querySelector('[name="motivo"]') || {}).value || '').trim();
      if (motivo.length < 4) {
        MEM.ownerBillingErr = 'Toda resolución de reembolso requiere un motivo obligatorio (mínimo 4 caracteres).';
        return renderOwnerView();
      }
      MEM.ownerPendingRefundResolve = { payment_id: paymentId, resolution, motivo };
      renderOwnerView();
    }));

    const obRefCancel = Q('#pf-ob-ref-cancel');
    if (obRefCancel) obRefCancel.addEventListener('click', () => {
      MEM.ownerPendingRefundResolve = null;
      renderOwnerView();
    });

    const obRefConfirm = Q('#pf-ob-ref-confirm');
    if (obRefConfirm) obRefConfirm.addEventListener('click', async () => {
      const p = MEM.ownerPendingRefundResolve;
      if (!p) return;
      MEM.ownerPendingRefundResolve = null;
      const r = await apiCall('/api/owner/billing/refunds/' + encodeURIComponent(p.payment_id) + '/resolve', {
        method: 'POST',
        body: { resolution: p.resolution, motivo: p.motivo }
      });
      if (!r || !r.ok) {
        MEM.ownerBillingErr = explainBillingError(r);
        return renderOwnerView();
      }
      MEM.ownerBillingMsg = `Reembolso ${p.payment_id} resuelto administrativamente en modo local (historial preservado).`;
      await loadOwnerDashboard();
    });

    QA('[data-pf-ob-cb-form]').forEach(f => f.addEventListener('submit', (e) => {
      e.preventDefault();
      MEM.ownerBillingErr = '';
      MEM.ownerBillingMsg = '';
      const paymentId = f.dataset.pfObCbForm;
      const resolution = (f.querySelector('[name="resolution"]') || {}).value || '';
      const motivo = String((f.querySelector('[name="motivo"]') || {}).value || '').trim();
      if (motivo.length < 4) {
        MEM.ownerBillingErr = 'Toda resolución de contracargo requiere un motivo obligatorio (mínimo 4 caracteres).';
        return renderOwnerView();
      }
      MEM.ownerPendingCbResolve = { payment_id: paymentId, resolution, motivo };
      renderOwnerView();
    }));

    const obCbCancel = Q('#pf-ob-cb-cancel');
    if (obCbCancel) obCbCancel.addEventListener('click', () => {
      MEM.ownerPendingCbResolve = null;
      renderOwnerView();
    });

    const obCbConfirm = Q('#pf-ob-cb-confirm');
    if (obCbConfirm) obCbConfirm.addEventListener('click', async () => {
      const p = MEM.ownerPendingCbResolve;
      if (!p) return;
      MEM.ownerPendingCbResolve = null;
      const r = await apiCall('/api/owner/billing/chargebacks/' + encodeURIComponent(p.payment_id) + '/resolve', {
        method: 'POST',
        body: { resolution: p.resolution, motivo: p.motivo }
      });
      if (!r || !r.ok) {
        MEM.ownerBillingErr = explainBillingError(r);
        return renderOwnerView();
      }
      MEM.ownerBillingMsg = `Contracargo ${p.payment_id} resuelto administrativamente en modo local (historial preservado).`;
      await loadOwnerDashboard();
    });

    const outBtn = Q('#pf-owner-logout');
    if (outBtn) outBtn.addEventListener('click', async () => {
      await apiCall('/api/auth/logout', { method: 'POST' });
      MEM.token = '';
      MEM.user = null;
      MEM.ownerData = null;
      clearBillingMemory();
      MEM.ownerMsg = 'Sesión cerrada.';
      renderOwnerView();
    });

    const pubForm = Q('#pf-pub-form');
    if (pubForm) pubForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/config', {
        method: 'PUT',
        body: {
          publication: {
            stage: (Q('#pf-pub-stage') || {}).value,
            last_release_tag: (Q('#pf-pub-tag') || {}).value,
            note: (Q('#pf-pub-note') || {}).value
          }
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Estado de publicación actualizado.';
      await loadOwnerDashboard();
    });

    const verForm = Q('#pf-ver-form');
    if (verForm) verForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/versions', {
        method: 'POST',
        body: { version: (Q('#pf-ver-num') || {}).value, summary: (Q('#pf-ver-sum') || {}).value }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Nueva versión registrada.';
      await loadOwnerDashboard();
    });

    const cfgForm = Q('#pf-cfg-form');
    if (cfgForm) cfgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mods = {};
      QA('[data-pf-mod]').forEach(cb => {
        if (!cb.disabled) mods[cb.dataset.pfMod] = { enabled: !!cb.checked };
      });
      const r = await apiCall('/api/owner/config', {
        method: 'PUT',
        body: {
          platform_name: (Q('#pf-cfg-name') || {}).value,
          owner_brand: (Q('#pf-cfg-brand') || {}).value,
          public_notice: (Q('#pf-cfg-notice') || {}).value,
          maintenance_mode: !!((Q('#pf-cfg-maint') || {}).checked),
          modules: mods
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Configuración global y módulos guardados.';
      await loadOwnerDashboard();
    });

    QA('[data-pf-agent-toggle]').forEach(b => b.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/agents', {
        method: 'PUT',
        body: { agent_id: b.dataset.pfAgentToggle, enabled: b.dataset.pfNext === '1' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Estado del agente actualizado.';
      await loadOwnerDashboard();
    }));

    QA('[data-pf-src-toggle]').forEach(b => b.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/sources', {
        method: 'PUT',
        body: { source_id: b.dataset.pfSrcToggle, enabled: b.dataset.pfNext === '1' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Gobernanza de fuente actualizada.';
      await loadOwnerDashboard();
    }));

    const orgForm = Q('#pf-org-form');
    if (orgForm) orgForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/orgs', {
        method: 'POST',
        body: {
          nombre: (Q('#pf-org-name') || {}).value,
          sector: (Q('#pf-org-sector') || {}).value,
          plan: (Q('#pf-org-plan') || {}).value
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Organización cliente creada con espacio aislado.';
      await loadOwnerDashboard();
    });

    const usrForm = Q('#pf-usr-form');
    if (usrForm) usrForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/users', {
        method: 'POST',
        body: {
          org_id: (Q('#pf-usr-org') || {}).value,
          nombre: (Q('#pf-usr-name') || {}).value,
          email: (Q('#pf-usr-email') || {}).value,
          role: (Q('#pf-usr-role') || {}).value,
          password: (Q('#pf-usr-pass') || {}).value
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Usuario creado con hash scrypt y asignado a su organización.';
      await loadOwnerDashboard();
    });

    QA('[data-pf-org-toggle]').forEach(b => b.addEventListener('click', async () => {
      const nextActive = b.dataset.pfNext === '1';
      const motivoInput = (Q('#pf-op-motivo') || {}).value || '';
      const motivo = motivoInput.trim().length >= 4
        ? motivoInput.trim()
        : (nextActive ? 'Reactivación manual desde consola OWNER' : 'Suspensión manual desde consola OWNER');
      const r = await apiCall('/api/owner/orgs/' + encodeURIComponent(b.dataset.pfOrgToggle), {
        method: 'PATCH',
        body: { active: nextActive, motivo }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Estado de organización actualizado y auditado.';
      await loadOwnerDashboard();
    }));

    QA('[data-pf-usr-toggle]').forEach(b => b.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/users/' + encodeURIComponent(b.dataset.pfUsrToggle), {
        method: 'PATCH',
        body: { active: b.dataset.pfNext === '1' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Estado de usuario actualizado.';
      await loadOwnerDashboard();
    }));

    const orgPlanForm = Q('#pf-org-plan-form');
    if (orgPlanForm) orgPlanForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const orgId = (Q('#pf-op-org') || {}).value;
      const r = await apiCall('/api/owner/orgs/' + encodeURIComponent(orgId), {
        method: 'PATCH',
        body: {
          plan: (Q('#pf-op-plan') || {}).value,
          subscription_status: (Q('#pf-op-status') || {}).value,
          motivo: (Q('#pf-op-motivo') || {}).value
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Plan y estado de suscripción actualizados con registro de auditoría.';
      await loadOwnerDashboard();
    });

    const peSelect = Q('#pf-pe-id');
    if (peSelect) peSelect.addEventListener('change', () => {
      MEM.ownerEditPlanId = peSelect.value;
      renderOwnerView();
    });

    const peForm = Q('#pf-plan-edit-form');
    if (peForm) peForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entitlements = {};
      QA('[data-pf-ent]').forEach(cb => {
        entitlements[cb.dataset.pfEnt] = !!cb.checked;
      });
      const r = await apiCall('/api/owner/plans', {
        method: 'PUT',
        body: {
          plan_id: (Q('#pf-pe-id') || {}).value,
          max_users: (Q('#pf-pe-users') || {}).value,
          max_dossiers: (Q('#pf-pe-dossiers') || {}).value,
          max_seguimientos: (Q('#pf-pe-follows') || {}).value,
          storage_mb: (Q('#pf-pe-mb') || {}).value,
          entitlements,
          motivo: (Q('#pf-pe-motivo') || {}).value
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Cuotas y matriz de permisos actualizadas en servidor.';
      await loadOwnerDashboard();
    });

    const adForm = Q('#pf-ad-form');
    if (adForm) adForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/ads', {
        method: 'PUT',
        body: {
          enabled_in_public_free: !!((Q('#pf-ad-en') || {}).checked),
          disclosure_label: (Q('#pf-ad-lbl') || {}).value,
          slots: [{
            id: 'public_footer_notice',
            ubicacion: 'pie_entorno_publico',
            titulo: (Q('#pf-ad-t') || {}).value,
            anunciante: (Q('#pf-ad-ann') || {}).value,
            texto: (Q('#pf-ad-txt') || {}).value,
            activo: !!((Q('#pf-ad-slot-on') || {}).checked)
          }]
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Configuración de publicidad actualizada.';
      await refreshStatus();
      await loadOwnerDashboard();
    });

    const expBtn = Q('#pf-bk-export');
    if (expBtn) expBtn.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/backups/export', { method: 'POST' });
      if (!r.ok) {
        MEM.ownerErr = r.error;
        return renderOwnerView();
      }
      downloadJsonFile('newar-owner-respaldo-' + new Date().toISOString().slice(0, 10) + '.json', r.bundle);
      MEM.ownerMsg = 'Respaldo verificado SHA-256 descargado.';
      await loadOwnerDashboard();
    });

    const rstForm = Q('#pf-bk-restore-form');
    if (rstForm) rstForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fi = Q('#pf-bk-file');
      const file = fi && fi.files && fi.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        const r = await apiCall('/api/owner/backups/restore', { method: 'POST', body: { bundle: parsed } });
        if (!r.ok) MEM.ownerErr = r.error;
        else MEM.ownerMsg = 'Restauración completada con copia previa reversible (' + r.rollback_id + ').';
      } catch (_) {
        MEM.ownerErr = 'El archivo seleccionado no es un JSON válido.';
      }
      await loadOwnerDashboard();
    });

    QA('[data-pf-rollback]').forEach(b => b.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/backups/rollback', {
        method: 'POST',
        body: { rollback_id: b.dataset.pfRollback }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Reversión controlada ejecutada hacia ' + r.reverted_to + '.';
      await loadOwnerDashboard();
    }));

    const baseBtn = Q('#pf-int-baseline');
    if (baseBtn) baseBtn.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/integrity/baseline', { method: 'POST' });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Línea base SHA-256 actualizada.';
      await loadOwnerDashboard();
    });

    QA('[data-pf-jump-tab]').forEach(a => a.addEventListener('click', (e) => {
      e.preventDefault();
      MEM.ownerTab = a.dataset.pfJumpTab;
      renderOwnerView();
    }));

    const usrSearchForm = Q('#pf-usr-search-form');
    if (usrSearchForm) usrSearchForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = (Q('#pf-us-q') || {}).value || '';
      const kind = (Q('#pf-us-kind') || {}).value || '';
      MEM.ownerUserSearchQ = q;
      MEM.ownerUserSearchKind = kind;
      const r = await apiCall('/api/owner/users/search?q=' + encodeURIComponent(q) + '&kind=' + encodeURIComponent(kind));
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerUserSearchResults = r.users || [];
      renderOwnerView();
    });

    const orgExtForm = Q('#pf-org-extend-form');
    if (orgExtForm) orgExtForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const orgId = (Q('#pf-oe-org') || {}).value;
      const r = await apiCall('/api/owner/orgs/' + encodeURIComponent(orgId) + '/subscription/extend', {
        method: 'POST',
        body: {
          days: Number((Q('#pf-oe-days') || {}).value || 30),
          motivo: (Q('#pf-oe-motivo') || {}).value || ''
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Suscripción extendida y registrada en auditoría.';
      await loadOwnerDashboard();
    });

    const pcForm = Q('#pf-plan-create-form');
    if (pcForm) pcForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/plans', {
        method: 'POST',
        body: {
          id: (Q('#pf-pc-id') || {}).value || '',
          nombre: (Q('#pf-pc-name') || {}).value || '',
          descripcion: (Q('#pf-pc-desc') || {}).value || '',
          max_users: (Q('#pf-pc-users') || {}).value,
          max_dossiers: (Q('#pf-pc-dossiers') || {}).value,
          max_seguimientos: (Q('#pf-pc-follows') || {}).value,
          storage_mb: (Q('#pf-pc-mb') || {}).value,
          motivo: (Q('#pf-pc-motivo') || {}).value || ''
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Nuevo plan comercial creado.';
      await loadOwnerDashboard();
    });

    const cpForm = Q('#pf-cp-form');
    if (cpForm) cpForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/commercial-params', {
        method: 'PUT',
        body: {
          currency_label: (Q('#pf-cp-cur') || {}).value || 'ARS',
          support_contact: (Q('#pf-cp-contact') || {}).value || '',
          trial_note: (Q('#pf-cp-trial') || {}).value || '',
          renewal_policy: (Q('#pf-cp-renew') || {}).value || ''
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Parámetros comerciales no secretos guardados.';
      await loadOwnerDashboard();
    });

    const reauthForm = Q('#pf-reauth-form');
    if (reauthForm) reauthForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/reauth', {
        method: 'POST',
        body: {
          password: (Q('#pf-ra-pwd') || {}).value || '',
          totp_code: (Q('#pf-ra-totp') || {}).value || '',
          recovery_code: (Q('#pf-ra-rc') || {}).value || ''
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else {
        MEM.user.reauthAt = r.reauth_at;
        MEM.ownerMsg = 'Reautenticación confirmada por 10 minutos.';
      }
      await loadOwnerDashboard();
    });

    const seForm = Q('#pf-sec-email-form');
    if (seForm) seForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/security/email', {
        method: 'POST',
        body: { new_email: (Q('#pf-se-new') || {}).value || '' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else {
        MEM.user.email = r.email;
        MEM.ownerMsg = 'Correo OWNER actualizado. Otras sesiones revocadas: ' + r.sessions_revoked + '.';
      }
      await loadOwnerDashboard();
    });

    const spForm = Q('#pf-sec-pwd-form');
    if (spForm) spForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/security/password', {
        method: 'POST',
        body: { new_password: (Q('#pf-sp-new') || {}).value || '' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Contraseña OWNER rotada. Otras sesiones revocadas: ' + r.sessions_revoked + '.';
      await loadOwnerDashboard();
    });

    const mrStart = Q('#pf-mfa-rotate-start');
    if (mrStart) mrStart.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/mfa/rotate', { method: 'POST', body: {} });
      if (!r.ok) { MEM.ownerErr = r.error; return renderOwnerView(); }
      MEM.ownerRotateData = r;
      renderOwnerView();
    });

    const mrConfirm = Q('#pf-mfa-rotate-confirm');
    if (mrConfirm) mrConfirm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/mfa/rotate', {
        method: 'POST',
        body: { new_totp_code: (Q('#pf-mr-code') || {}).value || '' }
      });
      if (!r.ok) { MEM.ownerErr = r.error; return renderOwnerView(); }
      MEM.ownerRotateData = null;
      MEM.ownerRecoveryCodesOnce = r.recovery_codes || [];
      MEM.ownerMsg = 'MFA rotado. Guardá tus nuevos códigos de recuperación fuera de línea.';
      renderOwnerView();
    });

    const revAllBtn = Q('#pf-sess-revoke-all');
    if (revAllBtn) revAllBtn.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/sessions/revoke', { method: 'POST', body: { all_others: true } });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Otras sesiones privilegiadas revocadas: ' + r.revoked + '.';
      await loadOwnerDashboard();
    });

    const ackAllBtn = Q('#pf-alerts-ack-all');
    if (ackAllBtn) ackAllBtn.addEventListener('click', async () => {
      const r = await apiCall('/api/owner/security/alerts/ack', { method: 'POST', body: {} });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Alertas marcadas como revisadas.';
      await loadOwnerDashboard();
    });

    const afForm = Q('#pf-audit-filter-form');
    if (afForm) afForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const q = (Q('#pf-af-q') || {}).value || '';
      const stFilter = (Q('#pf-af-st') || {}).value || '';
      MEM.ownerAuditFilterQ = q;
      MEM.ownerAuditFilterStatus = stFilter;
      const r = await apiCall('/api/owner/audit?q=' + encodeURIComponent(q) + '&status=' + encodeURIComponent(stFilter));
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerAuditFiltered = r.audit_log || [];
      renderOwnerView();
    });
  }

  /* ---------- Vista B: NEWAR CLIENTES (#/espacio-clientes) ---------- */
  function renderClientWorkspaceView() {
    const mount = Q('#pf-clientes-root');
    if (!mount) return;

    const plans = (MEM.status && MEM.status.plans) || PC.COMMERCIAL_PLANS;
    if (!MEM.status) {
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR CLIENTES · Espacios Organizacionales Aislados</div>
          <h2 class="sec" style="margin:.35rem 0">Espacios Multi-Organización y Planes Comerciales</h2>
          <p class="lede">Sin servidor Node/Express activo, NEWAR ofrece el modo local del navegador en <a href="#/clientes">Clientes locales</a> y <a href="#/workspace">Espacio de trabajo</a>. El aislamiento multi-organización y los permisos por usuario requieren el servidor backend activo (<code>node server.js</code>).</p>
          <div class="pf-row-actions">
            <a class="pf-btn primary" href="#/workspace">Abrir Espacio profesional local</a>
            <a class="pf-btn" href="#/demo">Ver demo guiada</a>
            <a class="pf-btn" href="#/inicio">Volver al entorno público</a>
          </div>
        </div>
        <section class="pf-card">
          <h3>Comparación de los 4 Niveles Comerciales</h3>
          ${renderPlansMatrixHtml(plans)}
        </section>
      </div>`;
      return;
    }

    const activeOrgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
    if (!MEM.user || !activeOrgId) {
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR CLIENTES · Espacios Privados por Organización</div>
          <h2 class="sec" style="margin:.35rem 0">Acceso a Espacio Organizacional Privado</h2>
          <p class="lede">Cada organización opera con sus propios dossiers, seguimientos, miembros y permisos. Ningún cliente puede ver otra organización ni alterar el núcleo de NEWAR.</p>
        </div>
        ${MEM.clientErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.clientErr)}</div>` : ''}
        ${MEM.clientMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.clientMsg)}</div>` : ''}
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Iniciar sesión de organización</h3>
            <form class="pf-form" id="pf-client-login-form">
              <label>Correo corporativo / institucional<input type="email" id="pf-cl-email" required autocomplete="username" placeholder="analista@organizacion.org"></label>
              <label>Contraseña<input type="password" id="pf-cl-pass" required autocomplete="current-password"></label>
              <div class="pf-row-actions">
                <button type="submit" class="pf-btn primary">Ingresar al espacio privado</button>
                <a class="pf-btn" href="#/acceso">Google / Facebook / Recuperar</a>
              </div>
            </form>
            <p class="meta">¿Necesitás crear una cuenta individual o recuperar tu clave? Ir a <a href="#/acceso">Acceso / Cuenta</a>. Las organizaciones se habilitan desde <a href="#/owner">NEWAR OWNER</a>.</p>
          </section>
          <section class="pf-card">
            <h3>Roles dentro de cada organización</h3>
            <ul>
              <li class="meta"><b>Administrador institucional (org_admin):</b> gestiona miembros, investigaciones y exportaciones de su organización.</li>
              <li class="meta"><b>Analista (analista):</b> crea, edita y exporta dossiers y seguimientos de su organización.</li>
              <li class="meta"><b>Usuario (usuario):</b> lectura de investigaciones compartidas de su organización y entorno público.</li>
            </ul>
          </section>
        </div>
        <section class="pf-card" style="margin-top:.85rem">
          <h3>Arquitectura de Planes Comerciales (Definición sin cobros automáticos)</h3>
          ${renderPlansMatrixHtml(plans)}
        </section>
      </div>`;

      const clf = Q('#pf-client-login-form');
      if (clf) clf.addEventListener('submit', async (e) => {
        e.preventDefault();
        MEM.clientErr = '';
        const res = await apiCall('/api/auth/login', {
          method: 'POST',
          body: {
            kind: 'client',
            email: (Q('#pf-cl-email') || {}).value,
            password: (Q('#pf-cl-pass') || {}).value
          }
        });
        if (!res.ok) {
          MEM.clientErr = res.error || 'No se pudo iniciar sesión.';
          return renderClientWorkspaceView();
        }
        MEM.token = res.token;
        MEM.csrfToken = res.csrfToken || '';
        MEM.user = res.user;
        MEM.clientOrgId = res.user.orgId;
        MEM.clientMsg = 'Sesión iniciada en ' + (res.user.orgName || res.user.orgId) + '.';
        await loadClientWorkspace();
      });
      return;
    }

    const d = MEM.clientData;
    if (!d) {
      mount.innerHTML = `<p class="empty" role="status">Cargando espacio privado de organización…</p>`;
      loadClientWorkspace();
      return;
    }

    const canWrite = MEM.user.role === 'owner' || MEM.user.role === 'org_admin' || MEM.user.role === 'analista';
    const canManageUsers = MEM.user.role === 'owner' || MEM.user.role === 'org_admin';
    const tab = MEM.clientTab || 'dossiers';

    mount.innerHTML = `<div class="pf-shell">
      <header class="pf-head">
        <div class="pf-head-row">
          <div>
            <div class="pf-meta">NEWAR CLIENTES · Organización: ${hEsc(d.org.nombre)} · Plan: ${hEsc(d.plan.nombre)} · Rol: ${hEsc(MEM.user.role)}</div>
            <h2 class="sec" style="margin:.25rem 0">Espacio Privado de Investigación: ${hEsc(d.org.nombre)}</h2>
            <p class="meta" style="margin:0">Datos estrictamente aislados de otras organizaciones. El núcleo global y fuentes de NEWAR son de solo lectura.</p>
          </div>
          <div class="pf-row-actions">
            <a class="pf-btn" href="#/elecciones">Elecciones Salta</a>
            <a class="pf-btn" href="#/clasificacion">Clasificación</a>
            <a class="pf-btn" href="#/briefing">Briefing 6h</a>
            <button type="button" class="pf-btn" id="pf-cl-export">Exportar espacio (.json)</button>
            <button type="button" class="pf-btn" id="pf-cl-logout">Cerrar sesión</button>
          </div>
        </div>
        <div class="pf-kpis">
          <div class="pf-kpi"><b>${d.usage.dossiers} / ${d.plan.capacidad_almacenamiento.max_dossiers}</b><span>Dossiers privados</span></div>
          <div class="pf-kpi"><b>${d.usage.follows} / ${d.plan.capacidad_almacenamiento.max_seguimientos}</b><span>Seguimientos privados</span></div>
          <div class="pf-kpi"><b>${d.usage.users} / ${d.plan.cantidad_usuarios.max}</b><span>Usuarios en espacio</span></div>
          <div class="pf-kpi"><b>${Math.max(1, Math.round(d.usage.storage_bytes / 1024))} KB / ${d.plan.capacidad_almacenamiento.storage_mb} MB</b><span>Almacenamiento</span></div>
        </div>
        <nav class="pf-nav" role="tablist">
          <button type="button" class="pf-tab${tab === 'dossiers' ? ' on' : ''}" data-pf-ctab="dossiers">Dossiers privados (${d.dossiers.length})</button>
          <button type="button" class="pf-tab${tab === 'seguimientos' ? ' on' : ''}" data-pf-ctab="seguimientos">Seguimientos (${d.follows.length})</button>
          <button type="button" class="pf-tab${tab === 'equipo' ? ' on' : ''}" data-pf-ctab="equipo">Equipo y permisos (${d.members.length})</button>
          <button type="button" class="pf-tab${tab === 'facturacion' ? ' on' : ''}" data-pf-ctab="facturacion">Facturación y plan</button>
        </nav>
      </header>
      ${d.subscription_policy && d.subscription_policy.allow_write === false ? `<div class="pf-alert warn" role="status"><b>Suscripción en modo ${hEsc(d.subscription_policy.label)}:</b> ${hEsc(d.subscription_policy.summary)}</div>` : ''}
      ${MEM.clientErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.clientErr)}</div>` : ''}
      ${MEM.clientMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.clientMsg)}</div>` : ''}
      ${tab === 'dossiers' ? `
        <div class="pf-grid">
          ${canWrite ? `<section class="pf-card">
            <h3>Nuevo Dossier Privado de Organización</h3>
            <form class="pf-form" id="pf-cl-dos-form">
              <label>Título de investigación<input type="text" id="pf-cd-tit" required placeholder="Ej. Análisis de licitaciones sanitarias 2026"></label>
              <label>Alcance<input type="text" id="pf-cd-alc" value="Provincia de Salta"></label>
              <label>Pregunta central<input type="text" id="pf-cd-preg" placeholder="¿Qué resoluciones y adjudicaciones están documentadas?"></label>
              <label>Hecho oficial inicial (opcional)<input type="text" id="pf-cd-hecho" placeholder="Cita o documento primario verificado"></label>
              <label>Hipótesis abierta (opcional)<input type="text" id="pf-cd-hip" placeholder="Línea de verificación pendiente"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar dossier en servidor</button></div>
            </form>
          </section>` : `<section class="pf-card"><p class="meta">Tu rol (<code>usuario</code>) tiene acceso de solo lectura dentro de esta organización.</p></section>`}
          <section class="pf-card">
            <h3>Dossiers Privados de ${hEsc(d.org.nombre)}</h3>
            ${d.dossiers.map(dos => `<div style="border-top:1px solid var(--line);padding:.55rem 0">
              <div class="pf-row-actions" style="justify-content:space-between">
                <b>${hEsc(dos.titulo)}</b>
                ${canWrite ? `<button type="button" class="pf-btn" data-pf-cdel="${hEsc(dos.id)}">Eliminar</button>` : ''}
              </div>
              <div class="pf-meta">${hEsc(dos.alcance)} · Creado por ${hEsc(dos.created_by)} · ${hEsc((dos.created_at || '').slice(0, 10))}</div>
              ${dos.pregunta_central ? `<p class="meta" style="margin:.25rem 0">${hEsc(dos.pregunta_central)}</p>` : ''}
              <div class="pf-meta">Hechos: ${(dos.hechos_comprobados || []).length} · Hipótesis: ${(dos.hipotesis || []).length}</div>
            </div>`).join('') || '<p class="meta">Sin dossiers privados cargados en esta organización todavía.</p>'}
          </section>
        </div>
      ` : tab === 'seguimientos' ? `
        <div class="pf-grid">
          ${canWrite ? `<section class="pf-card">
            <h3>Nuevo Seguimiento Estratégico Privado</h3>
            <form class="pf-form" id="pf-cl-fol-form">
              <label>Actor, organismo o tema<input type="text" id="pf-cf-nom" required placeholder="Ej. Ministerio de Infraestructura"></label>
              <label>Objetivo<input type="text" id="pf-cf-obj" placeholder="Seguimiento de obras y boletines"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Agregar seguimiento</button></div>
            </form>
          </section>` : ''}
          <section class="pf-card">
            <h3>Seguimientos Activos (${d.follows.length})</h3>
            ${d.follows.map(f => `<div style="border-top:1px solid var(--line);padding:.45rem 0">
              <b>${hEsc(f.nombre)}</b> · <span class="pf-meta">${hEsc(f.tipo)} · ${hEsc(f.estado)}</span>
              ${f.objetivo ? `<div class="pf-meta">${hEsc(f.objetivo)}</div>` : ''}
            </div>`).join('') || '<p class="meta">Sin seguimientos privados registrados.</p>'}
          </section>
        </div>
      ` : tab === 'equipo' ? `
        <div class="pf-grid">
          ${canManageUsers ? `<section class="pf-card">
            <h3>Agregar Integrante a ${hEsc(d.org.nombre)}</h3>
            <form class="pf-form" id="pf-cl-mem-form">
              <label>Nombre<input type="text" id="pf-cm-name" required></label>
              <label>Email<input type="email" id="pf-cm-email" required></label>
              <label>Rol
                <select id="pf-cm-role">
                  <option value="analista">Analista</option>
                  <option value="usuario">Usuario (solo lectura)</option>
                  <option value="org_admin">Administrador institucional</option>
                </select>
              </label>
              <label>Contraseña (mín. 8 caracteres)<input type="password" id="pf-cm-pass" required minlength="8" autocomplete="new-password"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Agregar miembro</button></div>
            </form>
          </section>` : ''}
          <section class="pf-card">
            <h3>Integrantes de la Organización</h3>
            <div class="pf-tbl-wrap"><table class="pf-tbl">
              <thead><tr><th>Nombre</th><th>Email</th><th>Rol</th><th>Estado</th></tr></thead>
              <tbody>${d.members.map(m => `<tr><td>${hEsc(m.nombre)}</td><td>${hEsc(m.email)}</td><td>${hEsc(m.role)}</td><td>${m.active ? 'Activo' : 'Inactivo'}</td></tr>`).join('')}</tbody>
            </table></div>
          </section>
        </div>
      ` : renderClientBillingTab(d, canManageUsers)}
    </div>`;

    bindClientHandlers();
  }

  function renderClientBillingTab(wsData, canManageBilling) {
    if (MEM.clientBillingLoading) {
      return `<section class="pf-card"><p class="empty" role="status">Cargando información autoritativa de facturación…</p></section>`;
    }
    if (MEM.clientBillingErr && !MEM.clientBilling) {
      return `<section class="pf-card">
        <h3>Facturación y plan</h3>
        <div class="pf-alert err" role="alert">${hEsc(MEM.clientBillingErr)}</div>
        <p class="meta">La lectura de facturación está reservada en servidor para los roles <code>org_admin</code> y <code>analista</code> de esta organización.</p>
        ${canManageBilling ? `<div class="pf-row-actions"><button type="button" class="pf-btn" id="pf-cb-refresh">Reintentar</button></div>` : ''}
      </section>`;
    }
    const b = MEM.clientBilling;
    if (!b) {
      return `<section class="pf-card"><p class="empty" role="status">Consultando estado de facturación en servidor…</p></section>`;
    }
    if (b.fail_closed || b.integrity_ok === false) {
      return `<section class="pf-card">
        <h3>Facturación y plan</h3>
        <div class="pf-alert err" role="alert"><b>Libro financiero bloqueado por seguridad (fail-closed):</b> ${hEsc(b.error || 'No se pudo verificar el estado financiero.')} Los datos de tu organización permanecen preservados y la exportación sigue disponible.</div>
      </section>`;
    }

    const billingEnabled = !!b.billing_enabled;
    const isMpAssigned = b.assignment_mode === 'mercadopago';
    const currentPlan = b.org_plan || wsData.plan.id;
    const currentStatus = b.org_subscription_status || wsData.subscription_status || 'active';
    const stInfo = getBillingStatusInfo(currentStatus);
    const proj = b.projection || null;
    const subs = Array.isArray(b.subscriptions) ? b.subscriptions : [];
    const pays = Array.isArray(b.payments) ? b.payments : [];
    const refs = Array.isArray(b.refunds) ? b.refunds : [];
    const cbs = Array.isArray(b.chargebacks) ? b.chargebacks : [];
    const events = Array.isArray(b.events) ? b.events : [];
    const tariffs = Array.isArray(b.billing_tariffs_public) ? b.billing_tariffs_public : [];
    const pendingSub = subs.find(s => s.status === 'pending') || null;
    const cancellableSub = subs.find(s => ['active', 'past_due', 'pending'].includes(s.status) && !s.cancel_at_period_end) || null;
    const activeOrLatestSub = subs[0] || null;
    const needsReview = !!(proj && (proj.pending_review || proj.access_review_required)) || !!(activeOrLatestSub && (activeOrLatestSub.pending_review || activeOrLatestSub.access_review_required));
    const reviewReason = (proj && proj.review_reason) || (activeOrLatestSub && activeOrLatestSub.review_reason) || null;
    const findTariff = (planId, cycle) => tariffs.find(t => t.plan_id === planId && t.billing_cycle === cycle) || null;
    const cancelTarget = MEM.clientCancelSubId ? subs.find(s => s.id === MEM.clientCancelSubId) : null;

    return `
      <section class="pf-card">
        <div class="pf-head-row">
          <div>
            <h3>Resumen del plan y facturación</h3>
            <p class="meta" style="margin:0">Toda decisión de plan, vigencia y privilegios proviene del servidor y del libro financiero autoritativo.</p>
          </div>
          <div class="pf-row-actions">
            <button type="button" class="pf-btn" id="pf-cb-refresh">Actualizar</button>
            ${canManageBilling ? `<button type="button" class="pf-btn" id="pf-cb-reconcile">${billingEnabled ? 'Conciliar estado' : 'Conciliar localmente'}</button>` : ''}
          </div>
        </div>
        ${!billingEnabled ? `<div class="pf-alert warn" role="status"><b>Contratación mediante Mercado Pago deshabilitada temporalmente (MP_ENV=disabled):</b> no se realizan cobros ni redirecciones externas.</div>` : ''}
        ${!canManageBilling ? `<div class="pf-alert" role="status">Tu rol (<code>${hEsc(MEM.user.role)}</code>) tiene acceso de solo lectura a la información de facturación. La administración corresponde a <code>org_admin</code>.</div>` : ''}
        ${MEM.clientBillingErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.clientBillingErr)}</div>` : ''}
        ${MEM.clientBillingMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.clientBillingMsg)}</div>` : ''}

        <div class="pf-kpis">
          <div class="pf-kpi"><b>${hEsc(fmtPlanLabel(currentPlan))}</b><span>Plan actual</span></div>
          <div class="pf-kpi"><b class="pf-status-txt ${stInfo.cls}">${hEsc(stInfo.label)}</b><span>Estado de suscripción</span></div>
          <div class="pf-kpi"><b>${isMpAssigned ? 'Mercado Pago' : 'Manual (OWNER)'}</b><span>Modalidad de asignación</span></div>
          <div class="pf-kpi"><b>${needsReview ? 'En revisión' : (isMpAssigned ? 'Verificado' : 'Sin cobro MP')}</b><span>Estado financiero</span></div>
          <div class="pf-kpi"><b>${activeOrLatestSub && activeOrLatestSub.created_at ? hEsc(fmtDateShort(activeOrLatestSub.created_at)) : 'No informado'}</b><span>Fecha de inicio</span></div>
          <div class="pf-kpi"><b>${proj && proj.paid_through ? hEsc(fmtDateShort(proj.paid_through)) : 'No informado'}</b><span>Vigencia pagada (paid_through)</span></div>
        </div>
        <p class="meta"><b>Consecuencia sobre el acceso:</b> ${hEsc(stInfo.desc)}</p>
        ${!isMpAssigned ? `<p class="meta">Esta organización cuenta con una <b>asignación manual realizada por OWNER</b>. No constituye una suscripción pagada mediante Mercado Pago.</p>` : ''}
        <p class="meta"><b>Próxima renovación verificada:</b> ${(isMpAssigned && proj && proj.paid_through && currentStatus === 'active' && !(activeOrLatestSub && activeOrLatestSub.cancel_at_period_end)) ? hEsc(fmtDateShort(proj.paid_through)) + ' (sujeta a confirmación server-to-server)' : 'Sin renovación confirmada'}</p>
        ${proj && proj.grace_until ? `<div class="pf-alert warn" role="status"><b>Período de gracia vigente hasta:</b> ${hEsc(fmtDateShort(proj.grace_until))}. Lectura y exportación permitidas; escritura restringida.</div>` : ''}
        ${needsReview ? `<div class="pf-alert warn" role="status"><b>Revisión financiera requerida:</b> ${hEsc(reviewReason || 'Pendiente de revisión administrativa por OWNER')}.</div>` : ''}
      </section>

      ${pendingSub ? `<section class="pf-card" style="margin-top:.85rem">
        <h3>Intención de suscripción pendiente</h3>
        <div class="pf-alert warn" role="status">
          Tenés una intención registrada para <b>${hEsc(fmtPlanLabel(pendingSub.plan_id))} (${hEsc(fmtCycleLabel(pendingSub.billing_cycle))})</b> en estado <b>pendiente</b>. Una intención pendiente <b>no activa</b> el plan ni representa un pago exitoso.
          ${pendingSub.amount_ars_snapshot ? ` · Importe snapshot: <span class="pf-num">${hEsc(fmtArs(pendingSub.amount_ars_snapshot))}</span>` : ''}
          · Fecha: <span class="pf-num">${hEsc(fmtDateShort(pendingSub.created_at))}</span>
        </div>
      </section>` : ''}

      <section class="pf-card" style="margin-top:.85rem">
        <h3>Contratación y selección de planes (ARS)</h3>
        <p class="meta">Los importes se consultan exclusivamente desde el servidor. No se permiten importes personalizados desde el navegador.</p>
        <div class="pf-plan-grid">
          ${['ciudadano', 'professional', 'institutional', 'enterprise'].map(planId => {
            const isFree = planId === 'ciudadano';
            const isCur = currentPlan === planId;
            const tM = isFree ? null : findTariff(planId, 'monthly');
            const tA = isFree ? null : findTariff(planId, 'annual');
            const mOk = !isFree && tM && tM.enabled && Number(tM.amount_ars) > 0;
            const aOk = !isFree && tA && tA.enabled && Number(tA.amount_ars) > 0;
            return `<div class="pf-plan-box${isCur ? ' is-current' : ''}">
              <div class="pf-meta-row"><b>${hEsc(fmtPlanLabel(planId))}</b>${isCur ? '<span class="pf-sep">·</span><span>Plan actual</span>' : ''}</div>
              ${isFree ? `
                <div class="pf-plan-price">$0 ARS</div>
                <p class="meta" style="margin:0">Acceso ciudadano gratuito permanente.</p>
              ` : `
                <div>
                  <div class="pf-meta">Mensual:</div>
                  <div class="pf-plan-price">${mOk ? hEsc(fmtArs(tM.amount_ars)) : 'Precio no configurado'}</div>
                  ${canManageBilling ? `<button type="button" class="pf-btn" style="margin-top:.35rem" disabled>${!billingEnabled ? 'No disponible (deshabilitado)' : (mOk ? 'No disponible' : 'Precio no configurado')}</button>` : ''}
                </div>
                <div style="border-top:1px solid var(--line);padding-top:.45rem">
                  <div class="pf-meta">Anual:</div>
                  <div class="pf-plan-price">${aOk ? hEsc(fmtArs(tA.amount_ars)) : 'Precio no configurado'}</div>
                  ${canManageBilling ? `<button type="button" class="pf-btn" style="margin-top:.35rem" disabled>${!billingEnabled ? 'No disponible (deshabilitado)' : (aOk ? 'No disponible' : 'Precio no configurado')}</button>` : ''}
                </div>
              `}
            </div>`;
          }).join('')}
        </div>
        <p class="meta">${!billingEnabled ? 'Cuando el entorno de cobros sea habilitado en una etapa futura, se implemente la integración saliente con Mercado Pago y existan tarifas configuradas, podrás iniciar la contratación desde aquí sin redirecciones ni importes inventados.' : 'La integración saliente de checkout hacia Mercado Pago aún no está implementada en el servidor. No se generan redirecciones ni cobros automáticos.'}</p>
      </section>

      <section class="pf-card" style="margin-top:.85rem">
        <h3>Referencia de estados financieros</h3>
        <div class="pf-tbl-wrap"><table class="pf-tbl">
          <thead><tr><th>Estado</th><th>Significado e impacto sobre el acceso</th></tr></thead>
          <tbody>${['pending', 'active', 'past_due', 'canceled', 'expired', 'suspended', 'access_review_required'].map(stKey => {
            const info = getBillingStatusInfo(stKey);
            return `<tr><td><span class="pf-status-txt ${info.cls}">${hEsc(info.label)}</span></td><td class="pf-meta">${hEsc(info.desc)}</td></tr>`;
          }).join('')}</tbody>
        </table></div>
      </section>

      ${(canManageBilling && (cancellableSub || cancelTarget)) ? `<section class="pf-card" style="margin-top:.85rem">
        <h3>Cancelación de suscripción</h3>
        ${cancelTarget ? `<div class="pf-confirm-box" role="region" aria-label="Confirmar cancelación de suscripción">
          <h4>Confirmar cancelación de suscripción</h4>
          <p class="meta">Plan: <b>${hEsc(fmtPlanLabel(cancelTarget.plan_id))} (${hEsc(fmtCycleLabel(cancelTarget.billing_cycle))})</b> · Estado actual: <b>${hEsc(getBillingStatusInfo(cancelTarget.status).label)}</b>.</p>
          <p class="meta">${cancelTarget.paid_through ? `Vigencia verificada por servidor hasta: <b>${hEsc(fmtDateShort(cancelTarget.paid_through))}</b>. Luego de esa fecha se restringen los privilegios pagos preservando todos tus datos.` : 'No existe una vigencia pagada verificada (paid_through). Al cancelar, la suscripción dejará de estar pendiente o activa sin borrar tus datos.'}</p>
          <div class="pf-row-actions">
            <button type="button" class="pf-btn danger" id="pf-cb-cancel-confirm">Confirmar cancelación</button>
            <button type="button" class="pf-btn" id="pf-cb-cancel-abort">Mantener suscripción</button>
          </div>
        </div>` : `
          <p class="meta">Al cancelar una suscripción no se borran dossiers, seguimientos ni integrantes. ${cancellableSub.paid_through ? `Vigencia verificada actual: <b class="pf-num">${hEsc(fmtDateShort(cancellableSub.paid_through))}</b>.` : 'Sin vigencia pagada verificada.'}</p>
          <div class="pf-row-actions">
            <button type="button" class="pf-btn danger" data-pf-cb-cancel-open="${hEsc(cancellableSub.id)}">Solicitar cancelación</button>
          </div>
        `}
      </section>` : ''}

      <section class="pf-card" style="margin-top:.85rem">
        <h3>Historial de la organización</h3>
        <p class="meta">Se muestran exclusivamente registros propios de tu organización, sin secretos, firmas ni notas internas de OWNER.</p>
        <h4>Suscripciones (${subs.length})</h4>
        <div class="pf-tbl-wrap"><table class="pf-tbl">
          <thead><tr><th>Fecha</th><th>Plan / Ciclo</th><th>Estado</th><th class="pf-td-num">Importe snapshot</th><th>Vigencia pagada</th><th>Revisión</th></tr></thead>
          <tbody>${subs.map(s => `<tr>
            <td class="pf-num">${hEsc(fmtDateShort(s.created_at))}</td>
            <td>${hEsc(fmtPlanLabel(s.plan_id))} · ${hEsc(fmtCycleLabel(s.billing_cycle))}</td>
            <td><span class="pf-status-txt ${getBillingStatusInfo(s.status).cls}">${hEsc(getBillingStatusInfo(s.status).label)}</span>${s.cancel_at_period_end ? ' · Cancelación al cierre' : ''}</td>
            <td class="pf-td-num">${hEsc(fmtArs(s.amount_ars_snapshot))}</td>
            <td class="pf-num">${hEsc(fmtDateShort(s.paid_through))}</td>
            <td class="pf-meta">${(s.pending_review || s.access_review_required) ? hEsc(s.review_reason || 'En revisión') : '—'}</td>
          </tr>`).join('') || '<tr><td colspan="6">Sin suscripciones de Mercado Pago registradas.</td></tr>'}</tbody>
        </table></div>

        <h4 style="margin-top:.85rem">Pagos registrados (${pays.length})</h4>
        <div class="pf-tbl-wrap"><table class="pf-tbl">
          <thead><tr><th>Fecha</th><th>Referencia</th><th>Estado</th><th class="pf-td-num">Importe</th><th class="pf-td-num">Reembolsado</th><th>Período</th></tr></thead>
          <tbody>${pays.map(pay => `<tr>
            <td class="pf-num">${hEsc(fmtDateShort(pay.date_approved || pay.updated_at))}</td>
            <td><code>${hEsc(pay.mp_payment_id)}</code></td>
            <td>${hEsc(fmtEffectiveState(pay.effective_financial_state))}</td>
            <td class="pf-td-num">${hEsc(fmtArs(pay.transaction_amount))}</td>
            <td class="pf-td-num">${hEsc(fmtArs(pay.transaction_amount_refunded || 0))}</td>
            <td class="pf-num">${pay.period_start ? hEsc(fmtDateShort(pay.period_start)) + ' / ' + hEsc(fmtDateShort(pay.period_end)) : '—'}</td>
          </tr>`).join('') || '<tr><td colspan="6">Sin pagos registrados.</td></tr>'}</tbody>
        </table></div>

        ${(refs.length || cbs.length) ? `
          <h4 style="margin-top:.85rem">Reembolsos (${refs.length}) y contracargos (${cbs.length})</h4>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Pago</th><th class="pf-td-num">Importe</th><th>Estado</th></tr></thead>
            <tbody>
              ${refs.map(r => `<tr><td class="pf-num">${hEsc(fmtDateShort(r.created_at))}</td><td>Reembolso (${hEsc(r.kind === 'total' ? 'total' : 'parcial')})</td><td><code>${hEsc(r.mp_payment_id)}</code></td><td class="pf-td-num">${hEsc(fmtArs(r.amount_ars))}</td><td>${hEsc(fmtReviewStatus(r.review_status))}</td></tr>`).join('')}
              ${cbs.map(c => `<tr><td class="pf-num">${hEsc(fmtDateShort(c.created_at))}</td><td>Contracargo</td><td><code>${hEsc(c.mp_payment_id)}</code></td><td class="pf-td-num">${hEsc(fmtArs(c.amount_ars))}</td><td>${hEsc(fmtReviewStatus(c.review_status))}</td></tr>`).join('')}
            </tbody>
          </table></div>
        ` : ''}

        <h4 style="margin-top:.85rem">Cambios de estado (${events.length})</h4>
        <div class="pf-tbl-wrap"><table class="pf-tbl">
          <thead><tr><th>Fecha UTC</th><th>Evento</th><th>Resumen</th></tr></thead>
          <tbody>${events.map(ev => `<tr>
            <td class="pf-num">${hEsc(fmtDateTimeUtc(ev.at))}</td>
            <td><code>${hEsc(ev.type)}</code></td>
            <td>${hEsc(ev.summary)}</td>
          </tr>`).join('') || '<tr><td colspan="3">Sin cambios registrados en el libro financiero.</td></tr>'}</tbody>
        </table></div>
      </section>
    `;
  }

  async function loadClientBilling() {
    const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
    if (!orgId) return;
    MEM.clientBillingLoading = true;
    MEM.clientBillingErr = '';
    MEM.clientBillingCode = '';
    const res = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/billing/status');
    MEM.clientBillingLoading = false;
    if (res && (res.ok || res.fail_closed)) {
      MEM.clientBilling = res;
      MEM.clientBillingErr = res.fail_closed ? (res.error || 'Libro financiero bloqueado.') : '';
    } else {
      MEM.clientBilling = null;
      MEM.clientBillingCode = (res && res.code) || '';
      MEM.clientBillingErr = explainBillingError(res);
    }
    renderClientWorkspaceView();
  }

  async function loadClientWorkspace() {
    const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
    if (!orgId) return renderClientWorkspaceView();
    const res = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/workspace');
    if (res && res.ok) {
      MEM.clientData = res;
      MEM.clientErr = '';
    } else {
      MEM.clientErr = explainBillingError(res);
    }
    renderClientWorkspaceView();
    if (MEM.clientTab === 'facturacion' && res && res.ok) {
      await loadClientBilling();
    }
  }

  function bindClientHandlers() {
    QA('[data-pf-ctab]').forEach(b => b.addEventListener('click', async () => {
      MEM.clientTab = b.dataset.pfCtab;
      MEM.clientBillingErr = '';
      MEM.clientBillingMsg = '';
      MEM.clientCancelSubId = '';
      if (MEM.clientTab === 'facturacion') {
        renderClientWorkspaceView();
        await loadClientBilling();
        return;
      }
      renderClientWorkspaceView();
    }));

    const cbRefresh = Q('#pf-cb-refresh');
    if (cbRefresh) cbRefresh.addEventListener('click', async () => {
      MEM.clientBillingMsg = '';
      await loadClientBilling();
    });

    const cbReconcile = Q('#pf-cb-reconcile');
    if (cbReconcile) cbReconcile.addEventListener('click', async () => {
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      MEM.clientBillingErr = '';
      MEM.clientBillingMsg = '';
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/billing/reconcile', { method: 'POST', body: {} });
      if (!r || !r.ok) {
        MEM.clientBillingErr = explainBillingError(r);
        return renderClientWorkspaceView();
      }
      MEM.clientBillingMsg = r.external_request_sent
        ? 'Estado reconciliado con el servidor.'
        : 'Conciliación local completada (sin llamadas externas a Mercado Pago).';
      await loadClientWorkspace();
    });

    QA('[data-pf-cb-cancel-open]').forEach(b => b.addEventListener('click', () => {
      MEM.clientCancelSubId = b.dataset.pfCbCancelOpen || '';
      renderClientWorkspaceView();
    }));

    const cbCancelAbort = Q('#pf-cb-cancel-abort');
    if (cbCancelAbort) cbCancelAbort.addEventListener('click', () => {
      MEM.clientCancelSubId = '';
      renderClientWorkspaceView();
    });

    const cbCancelConfirm = Q('#pf-cb-cancel-confirm');
    if (cbCancelConfirm) cbCancelConfirm.addEventListener('click', async () => {
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const subId = MEM.clientCancelSubId;
      MEM.clientCancelSubId = '';
      MEM.clientBillingErr = '';
      MEM.clientBillingMsg = '';
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/billing/subscriptions/cancel', {
        method: 'POST',
        body: { subscription_id: subId }
      });
      if (!r || !r.ok) {
        MEM.clientBillingErr = explainBillingError(r);
        return renderClientWorkspaceView();
      }
      MEM.clientBillingMsg = r.subscription && r.subscription.paid_through
        ? `Cancelación registrada en el servidor. Vigencia verificada hasta ${fmtDateShort(r.subscription.paid_through)}.`
        : 'Cancelación registrada en el servidor. Tus datos permanecen preservados.';
      await loadClientWorkspace();
    });

    const outBtn = Q('#pf-cl-logout');
    if (outBtn) outBtn.addEventListener('click', async () => {
      await apiCall('/api/auth/logout', { method: 'POST' });
      MEM.token = '';
      MEM.user = null;
      MEM.clientOrgId = '';
      MEM.clientData = null;
      clearBillingMemory();
      MEM.clientMsg = 'Sesión cerrada.';
      renderClientWorkspaceView();
    });

    const expBtn = Q('#pf-cl-export');
    if (expBtn) expBtn.addEventListener('click', async () => {
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/export');
      if (!r.ok) {
        MEM.clientErr = r.error;
        return renderClientWorkspaceView();
      }
      downloadJsonFile('newar-org-' + orgId + '.json', r);
      MEM.clientMsg = 'Espacio organizacional exportado con SHA-256.';
      renderClientWorkspaceView();
    });

    const dosForm = Q('#pf-cl-dos-form');
    if (dosForm) dosForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const hTxt = ((Q('#pf-cd-hecho') || {}).value || '').trim();
      const hipTxt = ((Q('#pf-cd-hip') || {}).value || '').trim();
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/dossiers', {
        method: 'POST',
        body: {
          titulo: (Q('#pf-cd-tit') || {}).value,
          alcance: (Q('#pf-cd-alc') || {}).value,
          pregunta_central: (Q('#pf-cd-preg') || {}).value,
          hechos_comprobados: hTxt ? [{ texto: hTxt, fuente: 'Registro organizacional' }] : [],
          hipotesis: hipTxt ? [{ texto: hipTxt }] : []
        }
      });
      if (!r.ok) MEM.clientErr = r.error;
      else MEM.clientMsg = 'Dossier privado guardado en el espacio de la organización.';
      await loadClientWorkspace();
    });

    QA('[data-pf-cdel]').forEach(b => b.addEventListener('click', async () => {
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/dossiers/' + encodeURIComponent(b.dataset.pfCdel), { method: 'DELETE' });
      if (!r.ok) MEM.clientErr = r.error;
      else MEM.clientMsg = 'Dossier eliminado.';
      await loadClientWorkspace();
    }));

    const folForm = Q('#pf-cl-fol-form');
    if (folForm) folForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/follows', {
        method: 'POST',
        body: { nombre: (Q('#pf-cf-nom') || {}).value, objetivo: (Q('#pf-cf-obj') || {}).value }
      });
      if (!r.ok) MEM.clientErr = r.error;
      else MEM.clientMsg = 'Seguimiento agregado.';
      await loadClientWorkspace();
    });

    const memForm = Q('#pf-cl-mem-form');
    if (memForm) memForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
      const r = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/members', {
        method: 'POST',
        body: {
          nombre: (Q('#pf-cm-name') || {}).value,
          email: (Q('#pf-cm-email') || {}).value,
          role: (Q('#pf-cm-role') || {}).value,
          password: (Q('#pf-cm-pass') || {}).value
        }
      });
      if (!r.ok) MEM.clientErr = r.error;
      else MEM.clientMsg = 'Integrante agregado a la organización.';
      await loadClientWorkspace();
    });
  }

  /* ---------- Registro de rutas V.owner y V['espacio-clientes'] ---------- */
  V.owner = () => {
    setTimeout(async () => {
      await refreshStatus();
      renderOwnerView();
    }, 0);
    return `<div id="pf-owner-root"><p class="empty" role="status">Verificando entorno NEWAR OWNER…</p></div>`;
  };

  V['espacio-clientes'] = () => {
    try {
      const h = String(location.hash || '');
      const qi = h.indexOf('?');
      if (qi >= 0) {
        const t = new URLSearchParams(h.slice(qi + 1)).get('tab');
        if (t && ['dossiers', 'seguimientos', 'miembros', 'facturacion'].includes(t)) {
          MEM.clientTab = t;
        }
      }
    } catch (_) {}
    setTimeout(async () => {
      await refreshStatus();
      renderClientWorkspaceView();
    }, 0);
    return `<div id="pf-clientes-root"><p class="empty" role="status">Verificando espacios organizacionales NEWAR CLIENTES…</p></div>`;
  };

  /* ---------- Inyección discreta en entorno público sin alterar vistas existentes ---------- */
  const scheduleInject = () => {
    setTimeout(() => injectPublicBoundaryUI(), 0);
  };
  window.addEventListener('newar-auth-changed', (ev) => {
    const d = (ev && ev.detail) || {};
    if (d.logout || d.user === null) {
      MEM.token = '';
      MEM.csrfToken = '';
      MEM.user = null;
      MEM.clientOrgId = '';
      MEM.clientData = null;
      MEM.ownerData = null;
      clearBillingMemory();
    } else {
      if (d.token) MEM.token = d.token;
      if (d.csrfToken) MEM.csrfToken = d.csrfToken;
      if (d.user) MEM.user = d.user;
    }
    const bar = Q('#pf-public-env-bar');
    if (bar) bar.remove();
    refreshStatus().then(scheduleInject).catch(() => {});
  });
  refreshStatus().then(scheduleInject).catch(() => {});
  window.addEventListener('hashchange', scheduleInject);
  const appNode = Q('#app');
  if (appNode) {
    let obsTimer = null;
    new MutationObserver(() => {
      if (obsTimer) return;
      obsTimer = setTimeout(() => {
        obsTimer = null;
        injectPublicBoundaryUI();
      }, 60);
    }).observe(appNode, { childList: true });
  }
})();
