/* ===== NEWAR · Interfaz de Acceso, Registro, Verificación, Recuperación y Vinculación OAuth =====
   Cumple CSP estricta ('self', sin handlers inline), escaping XSS y cero tokens en localStorage/sessionStorage.
   Estética institucional NEWAR (grafito #17191D, marino #101E32, acento #F36B21). */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined') return;

  const Q = (s) => document.querySelector(s);
  const QA = (s) => Array.from(document.querySelectorAll(s));
  const hEsc = (s) => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Estado estrictamente en memoria de la pestaña */
  const AUTH = {
    tab: 'ingresar', // 'ingresar' | 'crear' | 'recuperar' | 'seguridad'
    providers: null,
    user: null,
    entitlements: null,
    billing: null,
    publicBilling: null,
    csrfToken: '',
    msg: '',
    err: '',
    busy: false,
    loaded: false,
    popupTimer: null,
    popupRef: null,
    verifyTokenInput: '',
    resetTokenInput: '',
    pendingVerifyEmail: '',
    cancelSubId: ''
  };

  /* Estilos coherentes con el sistema de diseño NEWAR */
  if (!Q('#newar-auth-css')) {
    const st = document.createElement('style');
    st.id = 'newar-auth-css';
    st.textContent = `
nav .tabs a[href="#/acceso"]{--ic:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3'/%3E%3C/svg%3E")}
.au-wrap{max-width:960px;margin:.4rem auto 2rem}
.au-hero{background:var(--raised);border:1px solid var(--line);border-top:3px solid var(--clay);border-radius:16px;padding:1.15rem 1.35rem;margin-bottom:1rem}
.au-hero h2{margin:.2rem 0 .35rem;font:800 1.25rem/1.2 Inter,system-ui,sans-serif;text-wrap:balance}
.au-tabs{display:flex;flex-wrap:wrap;gap:.35rem;margin:.85rem 0 0;padding-top:.75rem;border-top:1px solid var(--line)}
.au-tab{font:inherit;font-size:.84rem;padding:.42rem .85rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);cursor:pointer;white-space:nowrap}
.au-tab:hover{border-color:var(--clay);background:var(--hov,var(--raised))}
.au-tab.on{background:var(--clay);border-color:var(--clay);color:var(--onclay);font-weight:700}
.au-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:1rem;align-items:start}
.au-card{background:var(--raised);border:1px solid var(--line);border-radius:16px;padding:1.1rem 1.25rem}
.au-card h3{margin:0 0 .45rem;font:700 1.05rem/1.25 Inter,system-ui,sans-serif}
.au-sub{font-size:.83rem;color:var(--soft);margin:0 0 .85rem;line-height:1.45}
.au-form{display:grid;gap:.65rem}
.au-form label{display:grid;gap:.24rem;font-size:.82rem;color:var(--soft)}
.au-form input{font:inherit;font-size:.9rem;padding:.52rem .75rem;border:1px solid var(--field,var(--line));border-radius:10px;background:var(--paper);color:var(--ink);width:100%}
.au-form input:focus{outline:none;border-color:var(--clay);box-shadow:0 0 0 3px var(--glow)}
.au-btn{font:inherit;font-size:.86rem;font-weight:600;padding:.52rem .92rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:.48rem;text-decoration:none}
.au-btn:hover:not(:disabled){border-color:var(--clay);background:var(--hov,var(--raised))}
.au-btn:disabled{opacity:.55;cursor:not-allowed}
.au-btn.primary{background:var(--clay);border-color:var(--clay);color:var(--onclay);font-weight:700}
.au-btn.danger{border-color:var(--neg);color:var(--negtx)}
.au-btn.oauth{width:100%;justify-content:center;background:var(--paper);padding:.58rem .9rem}
.au-oauth-stack{display:grid;gap:.5rem;margin:.7rem 0}
.au-divider{display:flex;align-items:center;gap:.65rem;margin:.85rem 0;font-size:.75rem;color:var(--soft);text-transform:uppercase;letter-spacing:.08em}
.au-divider::before,.au-divider::after{content:"";flex:1;height:1px;background:var(--line)}
.au-alert{border:1px solid var(--line);border-radius:12px;padding:.68rem .9rem;margin:.6rem 0;font-size:.85rem;line-height:1.45;background:var(--paper)}
.au-alert.ok{border-color:var(--pos);color:var(--postx,var(--pos))}
.au-alert.err{border-color:var(--neg);color:var(--negtx)}
.au-alert.warn{border-color:var(--clay)}
.au-row{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center}
.au-list{list-style:none;margin:.4rem 0 0;padding:0;display:grid;gap:.55rem}
.au-item{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:.5rem;border:1px solid var(--line);border-radius:12px;padding:.6rem .8rem;background:var(--paper)}
.au-meta{font-size:.78rem;color:var(--soft);line-height:1.42}
.au-meta-line{font-size:.8rem;color:var(--soft);display:flex;flex-wrap:wrap;gap:.25rem .45rem;align-items:center;margin-top:.2rem}
.au-status-txt{font-size:.82rem;font-weight:700;color:var(--ink)}
.au-status-txt.ok{color:var(--postx,var(--pos))}
.au-status-txt.warn{color:var(--claytx,var(--clay))}
.au-status-txt.err{color:var(--negtx,var(--neg))}
.au-confirm{border:1px solid var(--neg);border-radius:12px;padding:.8rem .95rem;margin:.7rem 0;background:var(--paper);display:grid;gap:.5rem}
.au-confirm h4{margin:0;font:700 .94rem/1.25 Inter,system-ui,sans-serif;color:var(--ink)}
.au-links{margin:.7rem 0 0;font-size:.82rem;color:var(--soft);display:flex;flex-wrap:wrap;gap:.75rem}
.au-num{font-variant-numeric:tabular-nums}
.au-kv{display:grid;gap:.42rem;margin:.55rem 0 .8rem;font-size:.83rem}
.au-kv div{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.4rem;padding-bottom:.34rem;border-bottom:1px solid var(--line)}
.au-kv div:last-child{border-bottom:0;padding-bottom:0}
.au-kv span{color:var(--soft)}
.au-card-wide{grid-column:1 / -1}
.au-btn,.au-tab{min-height:40px}
.au-btn:focus-visible,.au-tab:focus-visible,.au-form input:focus-visible,.au-card a:focus-visible{outline:2px solid var(--clay);outline-offset:2px}
@media(prefers-reduced-motion:reduce){.au-btn,.au-tab{transition:none}}
@media(max-width:720px){
  .au-hero,.au-card{padding:.95rem}
  .au-btn,.au-tab{min-height:44px}
  .au-row .au-btn{flex:1 1 auto}
}
`;
    document.head.appendChild(st);
  }

  /* Registrar pestaña Acceso en sidebar dentro de Trabajo */
  if (!TABS.some((t) => t[0] === 'acceso')) {
    const idx = TABS.findIndex((t) => t[0] === 'clientes');
    TABS.splice(idx >= 0 ? idx : TABS.length, 0, ['acceso', 'Acceso / Cuenta']);
  }
  try {
    const g = typeof TGRP !== 'undefined' && TGRP.find((x) => x[0] === 'Trabajo');
    if (g && !g[1].includes('acceso')) g[1].unshift('acceso');
  } catch (_) {}
  if (typeof NEEDS !== 'undefined') {
    NEEDS.acceso = [];
    NEEDS['verificar-correo'] = [];
    NEEDS.recuperar = [];
  }

  function parseHashQuery() {
    const h = String(location.hash || '');
    const qi = h.indexOf('?');
    if (qi < 0) return new URLSearchParams();
    return new URLSearchParams(h.slice(qi + 1));
  }

  function notifyAuthChanged(detail) {
    window.dispatchEvent(new CustomEvent('newar-auth-changed', { detail: detail || {} }));
  }

  async function api(url, opts) {
    const o = Object.assign({ method: 'GET' }, opts || {});
    const headers = Object.assign({}, o.headers || {});
    if (AUTH.csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(String(o.method).toUpperCase())) {
      headers['X-CSRF-Token'] = AUTH.csrfToken;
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
      if (!ct.includes('application/json')) {
        return { ok: false, staticMode: true, status: resp.status, error: 'El entorno actual sirve archivos estáticos sin backend Node/Express.' };
      }
      const data = await resp.json().catch(() => ({ ok: false, error: 'Respuesta inválida del servidor.' }));
      return Object.assign({ status: resp.status }, data);
    } catch (_) {
      return { ok: false, networkError: true, status: 0, error: 'No se pudo conectar con el servidor de autenticación.' };
    }
  }

  async function ensureCsrfToken(forceRefresh) {
    if (!AUTH.user) {
      AUTH.csrfToken = '';
      return '';
    }
    if (AUTH.csrfToken && !forceRefresh) return AUTH.csrfToken;
    const r = await api('/api/auth/csrf');
    if (r && r.ok && r.csrfToken) {
      AUTH.csrfToken = r.csrfToken;
      return r.csrfToken;
    }
    return '';
  }

  function clearAuthSessionMemory() {
    AUTH.user = null;
    AUTH.entitlements = null;
    AUTH.billing = null;
    AUTH.csrfToken = '';
    AUTH.cancelSubId = '';
  }

  function safeHttpsUrl(raw) {
    if (!raw || typeof raw !== 'string') return '';
    try {
      const u = new URL(raw);
      if (u.protocol !== 'https:' || u.username || u.password) return '';
      return u.toString();
    } catch (_) {
      return '';
    }
  }

  async function loadAuthState(forceCsrf) {
    const [prov, plansRes] = await Promise.all([
      api('/api/auth/providers'),
      api('/api/billing/plans')
    ]);
    if (prov && prov.ok) {
      AUTH.providers = prov;
    } else {
      AUTH.providers = null;
    }
    if (plansRes && plansRes.ok && plansRes.billing) {
      AUTH.publicBilling = plansRes.billing;
    } else {
      AUTH.publicBilling = null;
    }
    const me = await api('/api/auth/me');
    if (me && me.ok && me.user) {
      AUTH.user = me.user;
      await ensureCsrfToken(!!forceCsrf);
      const ent = await api('/api/auth/entitlements');
      AUTH.entitlements = (ent && ent.ok && ent.access) ? ent.access : null;
      if (me.user.orgId && (me.user.role === 'org_admin' || me.user.role === 'analista')) {
        const bill = await api(`/api/orgs/${encodeURIComponent(me.user.orgId)}/billing/status`);
        AUTH.billing = (bill && bill.org_id) ? bill : null;
      } else {
        AUTH.billing = null;
      }
    } else {
      clearAuthSessionMemory();
    }
    AUTH.loaded = true;
  }

  function clearPopupTimer() {
    if (AUTH.popupTimer) {
      clearInterval(AUTH.popupTimer);
      AUTH.popupTimer = null;
    }
    AUTH.popupRef = null;
  }

  /* Escucha de mensajes de ventana emergente OAuth (mismo origen estricto, cero tokens en postMessage) */
  window.addEventListener('message', async (event) => {
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.type !== 'OAUTH_AUTH_SUCCESS' && data.type !== 'OAUTH_AUTH_ERROR') return;
    clearPopupTimer();
    AUTH.busy = false;
    if (data.type === 'OAUTH_AUTH_SUCCESS') {
      await loadAuthState(true);
      if (data.code === 'VERIFY_EMAIL_REQUIRED') {
        AUTH.msg = 'Cuenta creada. Verificá tu correo electrónico antes de iniciar sesión.';
        AUTH.err = '';
        AUTH.tab = 'recuperar';
      } else if (data.code === 'LINKED') {
        AUTH.msg = 'Proveedor externo vinculado correctamente a tu cuenta.';
        AUTH.err = '';
        AUTH.tab = 'seguridad';
      } else {
        AUTH.msg = 'Sesión iniciada correctamente.';
        AUTH.err = '';
        AUTH.tab = 'seguridad';
      }
      notifyAuthChanged({ user: AUTH.user });
    } else {
      AUTH.err = data.error || 'No se pudo completar el acceso externo.';
      AUTH.msg = '';
    }
    renderCurrentAuthMount();
  });

  async function startOAuthPopup(provider, intent) {
    AUTH.err = '';
    AUTH.msg = '';
    AUTH.busy = true;
    renderCurrentAuthMount();

    const qs = intent === 'link' ? '?intent=link' : '';
    const res = await api(`/api/auth/oauth/${encodeURIComponent(provider)}/url${qs}`);
    if (!res || !res.ok || !res.url) {
      AUTH.busy = false;
      AUTH.err = (res && res.error) || 'Este proveedor aún no está disponible.';
      renderCurrentAuthMount();
      return;
    }

    const w = 520;
    const h = 650;
    const left = Math.max(0, Math.round(window.screenX + (window.outerWidth - w) / 2));
    const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - h) / 2));
    const popup = window.open(res.url, 'newar_oauth_popup', `width=${w},height=${h},left=${left},top=${top},resizable=yes,scrollbars=yes`);
    if (!popup) {
      AUTH.busy = false;
      AUTH.err = 'El navegador bloqueó la ventana emergente. Habilitá ventanas emergentes para este sitio o ingresá con correo y contraseña.';
      renderCurrentAuthMount();
      return;
    }
    AUTH.popupRef = popup;
    clearPopupTimer();
    AUTH.popupTimer = setInterval(async () => {
      if (popup.closed) {
        clearPopupTimer();
        AUTH.busy = false;
        await loadAuthState();
        notifyAuthChanged({ user: AUTH.user });
        renderCurrentAuthMount();
      }
    }, 600);
  }

  function providerLabel(p) {
    if (p === 'google') return 'Google';
    if (p === 'facebook') return 'Facebook (Meta)';
    return 'Correo y contraseña';
  }

  function googleIconSvg() {
    return `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09A6.97 6.97 0 015.49 12c0-.72.13-1.43.35-2.09V7.07H2.18A11 11 0 001 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>`;
  }

  function facebookIconSvg() {
    return `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.68.24 2.68.24v2.97h-1.51c-1.49 0-1.95.93-1.95 1.88v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07z"/></svg>`;
  }

  function renderOAuthButtons(intent) {
    const prov = AUTH.providers;
    const gOk = !!(prov && prov.google && prov.google.configured);
    const fOk = !!(prov && prov.facebook && prov.facebook.configured);
    const gLabel = intent === 'link' ? 'Vincular Google' : 'Continuar con Google';
    const fLabel = intent === 'link' ? 'Vincular Facebook' : 'Continuar con Facebook';
    return `<div class="au-oauth-stack">
      <button type="button" class="au-btn oauth" data-au-oauth="google" data-au-intent="${hEsc(intent)}"${AUTH.busy || !gOk ? ' disabled' : ''}>
        ${googleIconSvg()}<span>${hEsc(gLabel)}${!gOk ? ' (pendiente de configurar)' : ''}</span>
      </button>
      <button type="button" class="au-btn oauth" data-au-oauth="facebook" data-au-intent="${hEsc(intent)}"${AUTH.busy || !fOk ? ' disabled' : ''}>
        ${facebookIconSvg()}<span>${hEsc(fLabel)}${!fOk ? ' (pendiente de configurar)' : ''}</span>
      </button>
    </div>
    ${(!gOk || !fOk) ? `<p class="au-meta">Los accesos externos se habilitan automáticamente cuando el administrador define las credenciales OAuth del servidor.</p>` : ''}`;
  }

  function renderAccesoHtml() {
    if (!AUTH.loaded) {
      return `<div class="au-wrap"><div class="au-hero"><p class="empty" role="status">Verificando métodos de acceso…</p></div></div>`;
    }
    if (!AUTH.providers) {
      return `<div class="au-wrap"><div class="au-hero">
        <div class="au-meta">NEWAR · Acceso y Cuentas</div>
        <h2>Autenticación no disponible en modo estático</h2>
        <p class="au-sub">Por seguridad, NEWAR no almacena contraseñas ni simula inicios de sesión en el navegador. Iniciá el servidor backend (<code>node server.js</code>) para usar cuentas verificadas, sesiones seguras y OAuth.</p>
        <div class="au-row"><a class="au-btn" href="#/inicio">Volver al observatorio público</a></div>
      </div></div>`;
    }

    const activeTab = (AUTH.user && AUTH.tab === 'ingresar') ? 'seguridad' : AUTH.tab;
    const mailNote = AUTH.providers.mail_mode === 'manual'
      ? 'Modo de correo actual: manual (sin servicio SMTP pago). Los enlaces de verificación y recuperación se emiten por servidor y vencen rápido (24 h / 30 min).'
      : '';

    let bodyHtml = '';
    if (activeTab === 'ingresar') {
      bodyHtml = `<div class="au-grid">
        <section class="au-card">
          <h3>Ingresar a tu cuenta</h3>
          <p class="au-sub">Accedé con Google, Facebook o con tu correo y contraseña verificados. Tu sesión se protege con cookie segura HttpOnly.</p>
          ${renderOAuthButtons('login')}
          <div class="au-divider">o con correo</div>
          <form class="au-form" id="au-login-form">
            <label>Correo electrónico
              <input type="email" id="au-li-email" required autocomplete="username" placeholder="nombre@ejemplo.org" maxlength="120" />
            </label>
            <label>Contraseña
              <input type="password" id="au-li-pass" required autocomplete="current-password" />
            </label>
            <div class="au-row">
              <button type="submit" class="au-btn primary"${AUTH.busy ? ' disabled' : ''}>Ingresar</button>
              <button type="button" class="au-btn" data-au-goto="recuperar">Olvidé mi contraseña</button>
            </div>
          </form>
        </section>
        <section class="au-card">
          <h3>Cómo funciona el acceso en NEWAR</h3>
          <p class="au-sub"><b>1. Exploración libre:</b> el observatorio público sigue abierto sin iniciar sesión.</p>
          <p class="au-sub"><b>2. Cuenta individual ($0):</b> te permite guardar tu perfil privado y vincular Google, Facebook o contraseña bajo un único titular.</p>
          <p class="au-sub"><b>3. Organizaciones:</b> si pertenecés a una institución, después de ingresar vas a tu <a href="#/espacio-clientes">Espacio de Organización</a>.</p>
          <p class="au-sub"><b>Seguridad:</b> nunca vinculamos cuentas automáticamente solo por coincidir el correo; cualquier método nuevo requiere sesión verificada.</p>
          <div class="au-links">
            <button type="button" class="au-btn" data-au-goto="crear">Crear cuenta gratis</button>
            <a class="au-btn" href="#/planes">Comparar planes</a>
          </div>
        </section>
      </div>`;
    } else if (activeTab === 'crear') {
      bodyHtml = `<div class="au-grid">
        <section class="au-card">
          <h3>Crear cuenta individual gratuita</h3>
          <p class="au-sub">Esta alta crea únicamente una cuenta personal en plan <b>Ciudadano ($0)</b>. Nunca otorga permisos de administración ni acceso OWNER.</p>
          ${renderOAuthButtons('login')}
          <div class="au-divider">o registrate con correo</div>
          <form class="au-form" id="au-reg-form">
            <label>Nombre completo
              <input type="text" id="au-rg-name" required maxlength="80" autocomplete="name" placeholder="Tu nombre y apellido" />
            </label>
            <label>Correo electrónico
              <input type="email" id="au-rg-email" required maxlength="120" autocomplete="email" placeholder="nombre@ejemplo.org" />
            </label>
            <label>Contraseña (mínimo 10 caracteres)
              <input type="password" id="au-rg-pass" required minlength="10" maxlength="128" autocomplete="new-password" />
            </label>
            <label>Repetir contraseña
              <input type="password" id="au-rg-pass2" required minlength="10" maxlength="128" autocomplete="new-password" />
            </label>
            <button type="submit" class="au-btn primary"${AUTH.busy ? ' disabled' : ''}>Crear cuenta y verificar correo</button>
          </form>
        </section>
        <section class="au-card">
          <h3>Qué esperar al registrarte</h3>
          <p class="au-sub">• Las contraseñas se almacenan con hash seguro <code>scrypt</code> + sal aleatoria; nunca se guardan en texto plano.</p>
          <p class="au-sub">• Para proteger tu correo, no confirmamos públicamente si una dirección ya estaba registrada.</p>
          <p class="au-sub">• Una vez verificada tu dirección, vas a poder ingresar y vincular Google o Facebook desde <b>Seguridad</b>.</p>
          ${mailNote ? `<div class="au-alert warn">${hEsc(mailNote)}</div>` : ''}
          <div class="au-links">
            <a class="au-btn" href="#/planes">Ver qué ofrece cada plan</a>
          </div>
        </section>
      </div>`;
    } else if (activeTab === 'recuperar') {
      bodyHtml = `<div class="au-grid">
        <section class="au-card">
          <h3>Solicitar recuperación de contraseña</h3>
          <p class="au-sub">Si tu cuenta individual o de organización existe y está activa, emitiremos un enlace temporal válido por 30 minutos y de un solo uso.</p>
          <form class="au-form" id="au-forgot-form">
            <label>Correo electrónico
              <input type="email" id="au-fg-email" required maxlength="120" autocomplete="email" value="${hEsc(AUTH.pendingVerifyEmail)}" />
            </label>
            <button type="submit" class="au-btn primary"${AUTH.busy ? ' disabled' : ''}>Solicitar enlace de recuperación</button>
          </form>
          <div class="au-divider">¿no verificaste tu correo?</div>
          <form class="au-form" id="au-resend-form">
            <label>Reenviar verificación
              <input type="email" id="au-rs-email" required maxlength="120" autocomplete="email" value="${hEsc(AUTH.pendingVerifyEmail)}" placeholder="tu@correo.org" />
            </label>
            <button type="submit" class="au-btn"${AUTH.busy ? ' disabled' : ''}>Reenviar enlace de verificación</button>
          </form>
        </section>
        <section class="au-card">
          <h3>Confirmar código o enlace recibido</h3>
          <p class="au-sub">Si ya tenés un código temporal de recuperación o verificación, completalo acá:</p>
          <form class="au-form" id="au-reset-form">
            <label>Código de recuperación
              <input type="text" id="au-rt-token" required autocomplete="one-time-code" value="${hEsc(AUTH.resetTokenInput)}" placeholder="Pegá el código recibido" />
            </label>
            <label>Nueva contraseña (mínimo 10 caracteres)
              <input type="password" id="au-rt-pass" required minlength="10" maxlength="128" autocomplete="new-password" />
            </label>
            <button type="submit" class="au-btn primary"${AUTH.busy ? ' disabled' : ''}>Guardar nueva contraseña</button>
          </form>
          <div class="au-divider">verificar correo</div>
          <form class="au-form" id="au-verify-form">
            <label>Código de verificación de correo
              <input type="text" id="au-vf-token" required autocomplete="one-time-code" value="${hEsc(AUTH.verifyTokenInput)}" placeholder="Pegá el código de verificación" />
            </label>
            <button type="submit" class="au-btn"${AUTH.busy ? ' disabled' : ''}>Confirmar correo</button>
          </form>
        </section>
      </div>`;
    } else {
      // Tab seguridad / sesión activa
      const u = AUTH.user;
      if (!u) {
        bodyHtml = `<div class="au-card"><p class="au-sub">Iniciá sesión para administrar tus métodos de acceso y seguridad.</p>
          <button type="button" class="au-btn primary" data-au-goto="ingresar">Ir a Ingresar</button></div>`;
      } else {
        const list = Array.isArray(u.providers) ? u.providers : [];
        const hasGoogle = list.some((p) => p.provider === 'google');
        const hasFacebook = list.some((p) => p.provider === 'facebook');
        const hasPwd = list.some((p) => p.provider === 'email_password');
        const isOwner = u.role === 'owner' || u.userKind === 'owner';
        const ent = AUTH.entitlements;
        const bill = AUTH.billing;
        const pubBill = AUTH.publicBilling;
        const roleLabel = isOwner ? 'Propietario global (OWNER)' : (u.orgId ? `Organización · ${u.role}` : 'Cuenta individual (Ciudadano $0)');
        const planName = isOwner
          ? 'Fuera del catálogo comercial (OWNER)'
          : ((ent && ent.plan && ent.plan.etiqueta_display) || (bill && bill.org_plan) || 'Free (Ciudadano)');
        const subStatus = (bill && bill.org_subscription_status) || (ent && ent.subscription_status) || 'active';
        const subStateMeta = {
          active: { label: 'Activa', cls: 'ok', desc: 'Tu plan está habilitado según los límites vigentes.' },
          pending: { label: 'Pendiente de verificación', cls: 'warn', desc: 'La solicitud está pendiente: las funciones pagas se habilitan únicamente cuando el servidor confirma el pago.' },
          past_due: { label: 'Pago atrasado (en gracia)', cls: 'warn', desc: 'Tenés lectura y exportación habilitadas durante el período de gracia; la escritura queda restringida.' },
          canceled: { label: 'Cancelada', cls: 'warn', desc: 'No habrá renovaciones futuras. El acceso pago solo continúa hasta la fecha verificada (paid_through) y luego pasa a Ciudadano sin borrar datos.' },
          expired: { label: 'Vencida', cls: 'err', desc: 'El período pago venció. Tus datos se preservan intactos y la cuenta opera en modo Ciudadano (lectura y exportación).' },
          suspended: { label: 'Suspendida', cls: 'err', desc: 'Acceso operativo restringido por revisión administrativa o seguridad. Los datos permanecen protegidos.' }
        }[subStatus] || { label: String(subStatus || 'Sin definir'), cls: '', desc: 'Consultá el detalle actualizado en tu espacio de organización.' };
        const receiptsNote = (pubBill && pubBill.receipts_note)
          || 'Las facturas y recibos de cobro estarán disponibles únicamente cuando la integración oficial de Mercado Pago esté habilitada y los emita.';
        const paidThrough = (bill && bill.projection && bill.projection.paid_through) || (bill && bill.org_subscription_expires_at) || '';
        const latestPayment = (bill && Array.isArray(bill.payments) && bill.payments.length > 0) ? bill.payments[0] : null;
        const effectiveStateMap = {
          settled_approved: 'Aprobado',
          pending: 'Pendiente de confirmación',
          rejected: 'Rechazado',
          cancelled: 'Cancelado',
          partially_refunded_review: 'Reembolso parcial (en revisión)',
          disputed_mediation: 'En mediación',
          fully_refunded: 'Reembolsado total',
          chargeback_active: 'Contracargo activo',
          chargeback_reimbursed_review: 'Contracargo reintegrado (en revisión)'
        };
        const mpStatusMap = {
          approved: 'Aprobado',
          pending: 'Pendiente de confirmación',
          in_process: 'En revisión',
          in_mediation: 'En mediación',
          authorized: 'Autorizado (pendiente de acreditación)',
          rejected: 'Rechazado',
          cancelled: 'Cancelado',
          refunded: 'Reembolsado',
          charged_back: 'En contracargo'
        };
        const formatIsoDate = (iso) => {
          if (!iso) return '';
          const d = new Date(iso);
          if (Number.isNaN(d.getTime())) return '';
          try { return d.toLocaleDateString('es-AR', { year: 'numeric', month: '2-digit', day: '2-digit' }); } catch (_) { return String(iso).slice(0, 10); }
        };
        const formatPaymentSummary = (pay) => {
          if (!pay || typeof pay !== 'object') return 'Sin pagos registrados en Mercado Pago';
          const effKey = typeof pay.effective_financial_state === 'string' ? pay.effective_financial_state.trim().toLowerCase() : '';
          const mpKey = typeof pay.mp_status === 'string' ? pay.mp_status.trim().toLowerCase() : '';
          const detail = typeof pay.mp_status_detail === 'string' ? pay.mp_status_detail.trim() : '';
          const stateLabel = (effKey && effectiveStateMap[effKey]) || (mpKey && mpStatusMap[mpKey]) || 'Estado financiero no verificable';
          const approvedDate = formatIsoDate(pay.date_approved);
          const updatedDate = formatIsoDate(pay.updated_at);
          const periodEndDate = formatIsoDate(pay.period_end);
          const datePart = approvedDate
            ? `aprobado ${approvedDate}`
            : (periodEndDate ? `período hasta ${periodEndDate}` : (updatedDate ? `actualizado ${updatedDate}` : 'sin fecha verificable'));
          return detail ? `${stateLabel} · ${detail} (${datePart})` : `${stateLabel} (${datePart})`;
        };

        const receiptsAvailable = !!(pubBill && pubBill.receipts_available === true);
        const receiptsList = (receiptsAvailable && bill && Array.isArray(bill.receipts)) ? bill.receipts : [];
        const renderReceiptsHtml = () => {
          if (receiptsAvailable && receiptsList.length > 0) {
            return `<div class="au-divider">facturas y recibos</div>
              <ul class="au-list">${receiptsList.map((r) => {
                const href = safeHttpsUrl(r && r.url);
                const label = (r && r.label) || (r && r.id) || 'Comprobante';
                const dt = formatIsoDate(r && r.issued_at);
                return `<li class="au-item">
                  <div><b>${hEsc(label)}</b>${dt ? `<div class="au-meta au-num">${hEsc(dt)}</div>` : ''}</div>
                  ${href ? `<a class="au-btn" href="${hEsc(href)}" rel="noopener noreferrer">Descargar comprobante</a>` : `<span class="au-meta">Sin enlace disponible</span>`}
                </li>`;
              }).join('')}</ul>`;
          }
          return `<p class="au-meta" style="margin-top:.45rem"><b>Facturas y recibos:</b> ${hEsc(receiptsNote)}</p>`;
        };

        let subscriptionSectionHtml = '';
        if (!isOwner) {
          if (!u.orgId) {
            subscriptionSectionHtml = `<section class="au-card au-card-wide">
              <h3>Plan, pagos y comprobantes</h3>
              <div class="au-kv">
                <div><span>Plan actual</span><b>${hEsc(planName)}</b></div>
                <div><span>Importe</span><b class="au-num">$ 0 ARS</b></div>
                <div><span>Estado</span><span class="au-status-txt ok">Activa</span></div>
              </div>
              <p class="au-sub">Tu cuenta individual incluye acceso gratuito al observatorio público. Los planes pagos aplican a espacios organizacionales.</p>
              ${renderReceiptsHtml()}
              <div class="au-row" style="margin-top:.7rem">
                <a class="au-btn primary" href="#/planes">Comparar planes</a>
              </div>
            </section>`;
          } else if (u.role !== 'org_admin' && u.role !== 'analista') {
            subscriptionSectionHtml = `<section class="au-card au-card-wide">
              <h3>Plan, pagos y comprobantes</h3>
              <div class="au-kv">
                <div><span>Organización</span><b>${hEsc((ent && ent.org_name) || u.orgId)}</b></div>
                <div><span>Plan actual</span><b>${hEsc(planName)}</b></div>
                <div><span>Estado</span><span class="au-status-txt ${subStateMeta.cls}">${hEsc(subStateMeta.label)}</span></div>
              </div>
              <p class="au-sub">Tu rol (<code>${hEsc(u.role)}</code>) tiene acceso de solo lectura. La administración de suscripción y pagos corresponde a <code>org_admin</code>.</p>
              <div class="au-row">
                <a class="au-btn" href="#/planes">Comparar planes</a>
                <a class="au-btn" href="#/espacio-clientes">Abrir Espacio de Organización</a>
              </div>
            </section>`;
          } else {
            const originLabel = (bill && bill.assignment_mode === 'mercadopago') ? 'Mercado Pago (verificado en servidor)' : 'Asignado por administración';
            const payLine = formatPaymentSummary(latestPayment);
            const paidThroughLabel = formatIsoDate(paidThrough) || 'Sin vigencia registrada';
            const subs = (bill && Array.isArray(bill.subscriptions)) ? bill.subscriptions : [];
            const cancellableSub = (u.role === 'org_admin')
              ? subs.find((s) => ['pending', 'active', 'past_due'].includes(s.status) && !s.cancel_at_period_end)
              : null;
            const cancelTarget = AUTH.cancelSubId ? subs.find((s) => s.id === AUTH.cancelSubId) : null;
            const cancelDate = cancelTarget ? formatIsoDate(cancelTarget.paid_through) : '';

            subscriptionSectionHtml = `<section class="au-card au-card-wide">
              <h3>Suscripción, pagos y comprobantes</h3>
              <div class="au-kv">
                <div><span>Organización</span><b>${hEsc((ent && ent.org_name) || u.orgId)}</b></div>
                <div><span>Plan actual</span><b>${hEsc(planName)}</b></div>
                <div><span>Origen del plan</span><b>${hEsc(originLabel)}</b></div>
                <div><span>Estado de suscripción</span><span class="au-status-txt ${subStateMeta.cls}">${hEsc(subStateMeta.label)}</span></div>
                <div><span>Vigencia / renovación</span><b class="au-num">${hEsc(paidThroughLabel)}</b></div>
                <div><span>Último pago (estado financiero)</span><b>${hEsc(payLine)}</b></div>
              </div>
              <div class="au-alert ${subStateMeta.cls === 'err' ? 'err' : (subStateMeta.cls === 'warn' ? 'warn' : 'ok')}" role="status">${hEsc(subStateMeta.desc)}</div>
              ${(bill && bill.env === 'disabled') ? `<p class="au-meta">Cobros mediante Mercado Pago deshabilitados en este entorno (<code>MP_ENV=disabled</code>).</p>` : ''}
              ${renderReceiptsHtml()}
              ${cancelTarget ? `<div class="au-confirm" role="region" aria-label="Confirmar cancelación de suscripción">
                <h4>Confirmar cancelación de suscripción</h4>
                <p class="au-meta">Plan: <b>${hEsc(cancelTarget.plan_id || planName)}</b> · ${cancelDate ? `Vigencia pagada verificada hasta <b class="au-num">${hEsc(cancelDate)}</b>.` : 'Sin vigencia pagada verificada.'} Tus datos se preservan intactos.</p>
                <div class="au-row">
                  <button type="button" class="au-btn danger" id="au-cancel-confirm"${AUTH.busy ? ' disabled' : ''}>Confirmar cancelación</button>
                  <button type="button" class="au-btn" id="au-cancel-abort"${AUTH.busy ? ' disabled' : ''}>Mantener suscripción</button>
                </div>
              </div>` : ''}
              <div class="au-row" style="margin-top:.75rem">
                <a class="au-btn primary" href="#/espacio-clientes?tab=facturacion">Gestionar o cancelar suscripción</a>
                ${u.role === 'org_admin' && bill && bill.org_id ? `<button type="button" class="au-btn" id="au-reconcile-btn"${AUTH.busy ? ' disabled' : ''}>Verificar estado en servidor</button>` : ''}
                ${cancellableSub && !cancelTarget ? `<button type="button" class="au-btn danger" data-au-cancel-open="${hEsc(cancellableSub.id)}"${AUTH.busy ? ' disabled' : ''}>Solicitar cancelación</button>` : ''}
                <a class="au-btn" href="#/planes">Comparar planes</a>
              </div>
            </section>`;
          }
        }

        bodyHtml = `<div class="au-grid">
          <section class="au-card">
            <h3>Tu perfil y sesión activa</h3>
            <div style="margin:0 0 .85rem">
              <div style="font-weight:700;font-size:.95rem">${hEsc(u.nombre)}</div>
              <div class="au-meta">${hEsc(u.email)}</div>
              <div class="au-meta-line">
                <span class="au-status-txt${u.emailVerified ? ' ok' : ' warn'}">${u.emailVerified ? 'Correo verificado' : 'Verificación pendiente'}</span>
                <span>·</span>
                <span>${hEsc(roleLabel)}</span>
              </div>
            </div>
            <div class="au-kv">
              <div><span>Tipo de cuenta</span><b>${hEsc(isOwner ? 'OWNER global' : (u.orgId ? 'Organización' : 'Individual'))}</b></div>
              <div><span>Plan vigente</span><b>${hEsc(planName)}</b></div>
              ${u.orgId ? `<div><span>Organización</span><b>${hEsc((ent && ent.org_name) || u.orgId)}</b></div>` : ''}
            </div>
            <div class="au-row">
              ${isOwner ? `<a class="au-btn primary" href="#/owner">Abrir NEWAR OWNER</a>` : ''}
              ${u.orgId ? `<a class="au-btn primary" href="#/espacio-clientes">Abrir Espacio de Organización</a>` : ''}
              <a class="au-btn" href="#/planes">Planes</a>
              <a class="au-btn" href="#/workspace">Espacio de trabajo</a>
              <button type="button" class="au-btn danger" id="au-logout-btn">Cerrar sesión</button>
            </div>
            <div class="au-divider">métodos vinculados</div>
            <ul class="au-list">
              ${list.map((p) => `<li class="au-item">
                <div><b>${hEsc(providerLabel(p.provider))}</b><div class="au-meta">${hEsc(p.email || '')} ${p.verified ? '· verificado' : '· pendiente'}</div></div>
                ${(p.provider === 'google' || p.provider === 'facebook') ? `<button type="button" class="au-btn danger" data-au-unlink="${hEsc(p.provider)}"${list.length <= 1 || AUTH.busy ? ' disabled' : ''}>Desvincular</button>` : `<span class="au-meta">Principal</span>`}
              </li>`).join('')}
            </ul>
            ${list.length <= 1 ? `<p class="au-meta" style="margin-top:.55rem">Para evitar quedarte sin acceso, no podés desvincular tu único método hasta agregar otro o definir una contraseña.</p>` : ''}
          </section>
          <section class="au-card">
            <h3>Vincular otro método de acceso</h3>
            <p class="au-sub">Por seguridad, vincular o cambiar métodos exige haber iniciado sesión recientemente (últimos 10 minutos) y rota tu sesión actual.</p>
            ${(!hasGoogle || !hasFacebook) ? renderOAuthButtons('link') : `<p class="au-meta">Ya tenés Google y Facebook vinculados.</p>`}
            ${!isOwner ? `
              <div class="au-divider">${hasPwd ? 'cambiar contraseña' : 'establecer contraseña'}</div>
              <form class="au-form" id="au-pwd-form">
                ${hasPwd ? `<label>Contraseña actual<input type="password" id="au-pw-cur" required autocomplete="current-password" /></label>` : ''}
                <label>Nueva contraseña (mínimo 10 caracteres)<input type="password" id="au-pw-new" required minlength="10" maxlength="128" autocomplete="new-password" /></label>
                <button type="submit" class="au-btn primary"${AUTH.busy ? ' disabled' : ''}>${hasPwd ? 'Actualizar contraseña' : 'Agregar contraseña'}</button>
              </form>
            ` : `<p class="au-meta">La credencial OWNER se gestiona exclusivamente desde el entorno del propietario.</p>`}
          </section>
          ${subscriptionSectionHtml}
        </div>`;
      }
    }

    return `<div class="au-wrap">
      <header class="au-hero">
        <div class="au-meta">NEWAR · Identidad, Acceso y Seguridad</div>
        <h2>${AUTH.user ? 'Tu cuenta y métodos de acceso' : 'Ingresar o crear cuenta en NEWAR'}</h2>
        <p class="au-sub">Elegí cómo acceder: Google, Facebook o correo y contraseña con verificación y recuperación segura.</p>
        <div class="au-tabs" role="tablist">
          ${!AUTH.user ? `<button type="button" class="au-tab${activeTab === 'ingresar' ? ' on' : ''}" data-au-goto="ingresar">Ingresar</button>` : ''}
          ${!AUTH.user ? `<button type="button" class="au-tab${activeTab === 'crear' ? ' on' : ''}" data-au-goto="crear">Crear cuenta</button>` : ''}
          <button type="button" class="au-tab${activeTab === 'recuperar' ? ' on' : ''}" data-au-goto="recuperar">Recuperar / Verificar</button>
          ${AUTH.user ? `<button type="button" class="au-tab${activeTab === 'seguridad' ? ' on' : ''}" data-au-goto="seguridad">Seguridad y vínculos</button>` : ''}
        </div>
      </header>
      ${AUTH.err ? `<div class="au-alert err" role="alert">${hEsc(AUTH.err)}</div>` : ''}
      ${AUTH.msg ? `<div class="au-alert ok" role="status">${hEsc(AUTH.msg)}</div>` : ''}
      ${bodyHtml}
    </div>`;
  }

  function renderCurrentAuthMount() {
    const mount = Q('#au-root');
    if (!mount) return;
    mount.innerHTML = renderAccesoHtml();
    bindAuthHandlers();
  }

  function bindAuthHandlers() {
    QA('[data-au-goto]').forEach((btn) => {
      btn.addEventListener('click', () => {
        AUTH.tab = btn.dataset.auGoto;
        AUTH.err = '';
        AUTH.msg = '';
        renderCurrentAuthMount();
      });
    });

    QA('[data-au-oauth]').forEach((btn) => {
      btn.addEventListener('click', () => {
        startOAuthPopup(btn.dataset.auOauth, btn.dataset.auIntent || 'login');
      });
    });

    const loginForm = Q('#au-login-form');
    if (loginForm) loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      AUTH.busy = true;
      const email = (Q('#au-li-email') || {}).value || '';
      const password = (Q('#au-li-pass') || {}).value || '';
      renderCurrentAuthMount();
      const res = await api('/api/auth/login', {
        method: 'POST',
        body: { email, password }
      });
      AUTH.busy = false;
      if (!res.ok) {
        AUTH.err = res.error || 'No se pudo iniciar sesión.';
        if (res.code === 'EMAIL_NOT_VERIFIED') {
          AUTH.pendingVerifyEmail = email;
          AUTH.tab = 'recuperar';
        }
        return renderCurrentAuthMount();
      }
      AUTH.user = res.user;
      AUTH.csrfToken = res.csrfToken || '';
      await loadAuthState(false);
      AUTH.msg = 'Sesión iniciada correctamente.';
      AUTH.tab = 'seguridad';
      notifyAuthChanged({ user: AUTH.user, token: res.token, csrfToken: res.csrfToken });
      renderCurrentAuthMount();
    });

    const regForm = Q('#au-reg-form');
    if (regForm) regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const nombre = (Q('#au-rg-name') || {}).value || '';
      const email = (Q('#au-rg-email') || {}).value || '';
      const p1 = (Q('#au-rg-pass') || {}).value || '';
      const p2 = (Q('#au-rg-pass2') || {}).value || '';
      if (p1 !== p2) {
        AUTH.err = 'Las contraseñas ingresadas no coinciden.';
        return renderCurrentAuthMount();
      }
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/register', {
        method: 'POST',
        body: { nombre, email, password: p1 }
      });
      AUTH.busy = false;
      if (!res.ok) {
        AUTH.err = res.error || 'No se pudo completar el registro.';
        return renderCurrentAuthMount();
      }
      AUTH.pendingVerifyEmail = email;
      AUTH.msg = res.message || 'Revisá tu correo para verificar la cuenta.';
      AUTH.tab = 'recuperar';
      renderCurrentAuthMount();
    });

    const forgotForm = Q('#au-forgot-form');
    if (forgotForm) forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const email = (Q('#au-fg-email') || {}).value || '';
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/forgot-password', { method: 'POST', body: { email } });
      AUTH.busy = false;
      if (!res.ok) AUTH.err = res.error || 'No se pudo solicitar el enlace.';
      else AUTH.msg = res.message || 'Solicitud procesada.';
      renderCurrentAuthMount();
    });

    const resendForm = Q('#au-resend-form');
    if (resendForm) resendForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const email = (Q('#au-rs-email') || {}).value || '';
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/resend-verification', { method: 'POST', body: { email } });
      AUTH.busy = false;
      if (!res.ok) AUTH.err = res.error || 'No se pudo reenviar el enlace.';
      else AUTH.msg = res.message || 'Solicitud procesada.';
      renderCurrentAuthMount();
    });

    const resetForm = Q('#au-reset-form');
    if (resetForm) resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const token = (Q('#au-rt-token') || {}).value || '';
      const password = (Q('#au-rt-pass') || {}).value || '';
      AUTH.resetTokenInput = token;
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/reset-password', { method: 'POST', body: { token, password } });
      AUTH.busy = false;
      if (!res.ok) {
        AUTH.err = res.error || 'No se pudo restablecer la contraseña.';
        return renderCurrentAuthMount();
      }
      AUTH.resetTokenInput = '';
      clearAuthSessionMemory();
      AUTH.msg = res.message || 'Contraseña actualizada. Ya podés ingresar.';
      AUTH.tab = 'ingresar';
      notifyAuthChanged({ user: null });
      renderCurrentAuthMount();
    });

    const verifyForm = Q('#au-verify-form');
    if (verifyForm) verifyForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const token = (Q('#au-vf-token') || {}).value || '';
      AUTH.verifyTokenInput = token;
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/verify-email', { method: 'POST', body: { token } });
      AUTH.busy = false;
      if (!res.ok) {
        AUTH.err = res.error || 'No se pudo verificar el correo.';
        return renderCurrentAuthMount();
      }
      AUTH.verifyTokenInput = '';
      AUTH.msg = res.message || 'Correo verificado correctamente. Ya podés ingresar.';
      AUTH.tab = 'ingresar';
      renderCurrentAuthMount();
    });

    const logoutBtn = Q('#au-logout-btn');
    if (logoutBtn) logoutBtn.addEventListener('click', async () => {
      AUTH.busy = true;
      await api('/api/auth/logout', { method: 'POST' });
      AUTH.busy = false;
      clearAuthSessionMemory();
      AUTH.msg = 'Sesión cerrada correctamente.';
      AUTH.err = '';
      AUTH.tab = 'ingresar';
      notifyAuthChanged({ user: null, logout: true });
      renderCurrentAuthMount();
    });

    QA('[data-au-unlink]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const provider = btn.dataset.auUnlink;
        AUTH.err = '';
        AUTH.msg = '';
        AUTH.busy = true;
        renderCurrentAuthMount();
        const res = await api(`/api/auth/identity/${encodeURIComponent(provider)}`, { method: 'DELETE' });
        AUTH.busy = false;
        if (!res.ok) {
          AUTH.err = res.error || 'No se pudo desvincular el proveedor.';
        } else {
          AUTH.msg = res.message || 'Proveedor desvinculado.';
          await loadAuthState();
          notifyAuthChanged({ user: AUTH.user });
        }
        renderCurrentAuthMount();
      });
    });

    const pwdForm = Q('#au-pwd-form');
    if (pwdForm) pwdForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      AUTH.err = '';
      AUTH.msg = '';
      const curEl = Q('#au-pw-cur');
      const newPassword = (Q('#au-pw-new') || {}).value || '';
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api('/api/auth/identity/password', {
        method: 'POST',
        body: {
          current_password: curEl ? curEl.value : '',
          new_password: newPassword
        }
      });
      AUTH.busy = false;
      if (!res.ok) {
        AUTH.err = res.error || 'No se pudo guardar la contraseña.';
        return renderCurrentAuthMount();
      }
      AUTH.csrfToken = res.csrfToken || '';
      await loadAuthState();
      AUTH.msg = res.message || 'Contraseña actualizada y sesión rotada.';
      notifyAuthChanged({ user: AUTH.user, token: res.token, csrfToken: res.csrfToken });
      renderCurrentAuthMount();
    });

    QA('[data-au-cancel-open]').forEach((btn) => {
      btn.addEventListener('click', () => {
        AUTH.cancelSubId = btn.dataset.auCancelOpen || '';
        AUTH.err = '';
        AUTH.msg = '';
        renderCurrentAuthMount();
      });
    });

    const cancelAbort = Q('#au-cancel-abort');
    if (cancelAbort) cancelAbort.addEventListener('click', () => {
      AUTH.cancelSubId = '';
      renderCurrentAuthMount();
    });

    const cancelConfirm = Q('#au-cancel-confirm');
    if (cancelConfirm) cancelConfirm.addEventListener('click', async () => {
      if (!AUTH.user || !AUTH.user.orgId || !AUTH.cancelSubId) return;
      const subId = AUTH.cancelSubId;
      AUTH.err = '';
      AUTH.msg = '';
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api(`/api/orgs/${encodeURIComponent(AUTH.user.orgId)}/billing/subscriptions/cancel`, {
        method: 'POST',
        body: { subscription_id: subId }
      });
      AUTH.busy = false;
      AUTH.cancelSubId = '';
      if (!res || !res.ok) {
        AUTH.err = (res && res.error) || 'No se pudo cancelar la suscripción.';
      } else {
        await loadAuthState(false);
        AUTH.msg = res.message || 'Suscripción cancelada. Tus datos se preservan intactos.';
        notifyAuthChanged({ user: AUTH.user });
      }
      renderCurrentAuthMount();
    });

    const recBtn = Q('#au-reconcile-btn');
    if (recBtn) recBtn.addEventListener('click', async () => {
      if (!AUTH.user || !AUTH.user.orgId) return;
      AUTH.err = '';
      AUTH.msg = '';
      AUTH.busy = true;
      renderCurrentAuthMount();
      const res = await api(`/api/orgs/${encodeURIComponent(AUTH.user.orgId)}/billing/reconcile`, {
        method: 'POST',
        body: {}
      });
      AUTH.busy = false;
      if (!res || !res.ok) {
        AUTH.err = (res && res.error) || 'No se pudo verificar el estado en el servidor.';
      } else {
        await loadAuthState(false);
        AUTH.msg = res.note || 'Estado sincronizado con el libro financiero del servidor.';
        notifyAuthChanged({ user: AUTH.user });
      }
      renderCurrentAuthMount();
    });
  }

  function mountRoute(defaultTab) {
    const qs = parseHashQuery();
    const tok = qs.get('token') || '';
    if (defaultTab === 'verify' && tok) {
      AUTH.verifyTokenInput = tok;
      AUTH.tab = 'recuperar';
    } else if (defaultTab === 'reset' && tok) {
      AUTH.resetTokenInput = tok;
      AUTH.tab = 'recuperar';
    } else if (defaultTab === 'recuperar') {
      AUTH.tab = 'recuperar';
    }
    setTimeout(async () => {
      await loadAuthState();
      if (defaultTab === 'verify' && tok && AUTH.providers) {
        const res = await api('/api/auth/verify-email', { method: 'POST', body: { token: tok } });
        if (res.ok) {
          AUTH.verifyTokenInput = '';
          AUTH.msg = res.message || 'Correo verificado correctamente. Ya podés ingresar.';
          AUTH.err = '';
          AUTH.tab = AUTH.user ? 'seguridad' : 'ingresar';
        } else {
          AUTH.err = res.error || 'El enlace de verificación es inválido o expiró.';
          AUTH.tab = 'recuperar';
        }
      }
      renderCurrentAuthMount();
    }, 0);
    return `<div id="au-root"><div class="au-wrap"><div class="au-hero"><p class="empty" role="status">Cargando acceso…</p></div></div></div>`;
  }

  V.acceso = () => mountRoute('acceso');
  V['verificar-correo'] = () => mountRoute('verify');
  V.recuperar = () => mountRoute('reset');
})();
