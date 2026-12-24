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
    user: null,
    status: null,
    statusChecked: false,
    ownerTab: 'resumen',
    ownerData: null,
    ownerMsg: '',
    ownerErr: '',
    clientTab: 'dossiers',
    clientOrgId: '',
    clientData: null,
    clientMsg: '',
    clientErr: ''
  };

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
@media(max-width:640px){
  .pf-head,.pf-card{padding:.75rem .85rem}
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
    if (o.body !== undefined && typeof o.body !== 'string') {
      headers['Content-Type'] = 'application/json';
      o.body = JSON.stringify(o.body);
    }
    let resp;
    try {
      resp = await fetch(url, Object.assign({}, o, { headers, cache: 'no-store' }));
    } catch (err) {
      return { ok: false, networkError: true, status: 0, error: 'Sin servidor backend activo (modo estático).' };
    }
    const ct = resp.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return { ok: false, staticMode: true, status: resp.status, error: 'El entorno actual sirve archivos estáticos sin backend Node/Express.' };
    }
    const data = await resp.json().catch(() => ({ ok: false, error: 'Respuesta JSON inválida.' }));
    if (resp.status === 401 && MEM.token) {
      MEM.token = '';
      MEM.user = null;
    }
    return Object.assign({ status: resp.status }, data);
  }

  async function refreshStatus() {
    const r = await apiCall('/api/platform/status');
    MEM.statusChecked = true;
    if (r && r.ok && r.mode === 'server') {
      MEM.status = r;
      if (r.session) MEM.user = r.session;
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

  function currentRouteSlug() {
    return String(location.hash || '#/inicio').replace(/^#\/?/, '').split('/')[0] || 'inicio';
  }

  /* ---------- Decorador NEWAR PUBLIC (entorno + estado de módulos + publicidad aislada si está habilitada) ---------- */
  function injectPublicBoundaryUI() {
    const app = Q('#app');
    if (!app) return;
    const slug = currentRouteSlug();
    if (slug === 'owner' || slug === 'espacio-clientes') return;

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
        ? `Sesión activa: ${MEM.user.nombre} (${MEM.user.role})`
        : 'Entorno NEWAR PUBLIC · Acceso ciudadano abierto';
      bar.innerHTML = `<span><b>NEWAR PUBLIC</b> · ${hEsc(privNotice)}</span><span class="pf-meta">${hEsc(userInfo)} · <a href="#/espacio-clientes">Espacios Clientes</a> · <a href="#/owner">Consola Owner</a></span>`;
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
    const isOwner = MEM.user && MEM.user.role === 'owner' && MEM.token;

    if (!isOwner) {
      const claimRequired = !!authMeta.claim_required;
      const alreadyClient = MEM.user && MEM.user.role !== 'owner';
      mount.innerHTML = `<div class="pf-shell">
        <div class="pf-head">
          <div class="pf-meta">NEWAR OWNER · Acceso Exclusivo del Propietario · Control de Servidor</div>
          <h2 class="sec" style="margin:.35rem 0">${claimRequired ? 'Configuración inicial de NEWAR OWNER' : 'Ingreso privado a NEWAR OWNER'}</h2>
          <p class="lede">${claimRequired
            ? 'Todavía no se configuró la clave maestra del propietario en el servidor. Podés definirla una sola vez aquí o mediante la variable de entorno del servidor.'
            : 'Ingresá con la credencial del propietario verificada en el servidor. Ningún usuario de organización cliente ni visitante público puede acceder a esta consola.'}</p>
        </div>
        ${alreadyClient ? `<div class="pf-alert err">Tu sesión actual corresponde a <b>${hEsc(MEM.user.role)}</b> (${hEsc(MEM.user.email)}). El acceso a NEWAR OWNER está bloqueado por RBAC para cuentas de clientes.</div>` : ''}
        ${MEM.ownerErr ? `<div class="pf-alert err" role="alert">${hEsc(MEM.ownerErr)}</div>` : ''}
        ${MEM.ownerMsg ? `<div class="pf-alert ok" role="status">${hEsc(MEM.ownerMsg)}</div>` : ''}
        <div class="pf-card">
          ${claimRequired ? `
            <h3>Reclamar acceso único de propietario</h3>
            <form class="pf-form" id="pf-owner-claim-form">
              <label>Nombre del propietario<input type="text" id="pf-oc-name" required value="Propietario NEWAR"></label>
              <label>Correo institucional<input type="email" id="pf-oc-email" required placeholder="owner@consultora.org"></label>
              <label>Clave maestra (mínimo 10 caracteres)<input type="password" id="pf-oc-pass" required minlength="10" autocomplete="new-password"></label>
              <label>Confirmar clave maestra<input type="password" id="pf-oc-pass2" required minlength="10" autocomplete="new-password"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Guardar clave e ingresar a NEWAR OWNER</button></div>
            </form>
          ` : `
            <h3>Autenticación del propietario</h3>
            <form class="pf-form" id="pf-owner-login-form">
              <label>Clave del propietario<input type="password" id="pf-ol-pass" required autocomplete="current-password" placeholder="Ingresá la clave maestra"></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Ingresar a Consola Owner</button></div>
            </form>
            <p class="meta">Modo configurado en servidor: <code>${hEsc(authMeta.mode || 'scrypt')}</code>. La sesión vive únicamente en memoria durante esta pestaña.</p>
          `}
        </div>
      </div>`;

      const claimForm = Q('#pf-owner-claim-form');
      if (claimForm) {
        claimForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          MEM.ownerErr = '';
          const p1 = (Q('#pf-oc-pass') || {}).value || '';
          const p2 = (Q('#pf-oc-pass2') || {}).value || '';
          if (p1 !== p2) {
            MEM.ownerErr = 'Las claves ingresadas no coinciden.';
            return renderOwnerView();
          }
          const res = await apiCall('/api/auth/owner/claim', {
            method: 'POST',
            body: {
              nombre: (Q('#pf-oc-name') || {}).value || 'Propietario NEWAR',
              email: (Q('#pf-oc-email') || {}).value || '',
              passcode: p1
            }
          });
          if (!res.ok) {
            MEM.ownerErr = res.error || 'No se pudo configurar el acceso.';
            return renderOwnerView();
          }
          MEM.token = res.token;
          MEM.user = res.user;
          MEM.ownerMsg = 'Acceso de propietario configurado y verificado en servidor.';
          await loadOwnerDashboard();
        });
      }

      const loginForm = Q('#pf-owner-login-form');
      if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          MEM.ownerErr = '';
          const res = await apiCall('/api/auth/login', {
            method: 'POST',
            body: { kind: 'owner', passcode: (Q('#pf-ol-pass') || {}).value || '' }
          });
          if (!res.ok) {
            MEM.ownerErr = res.error || 'Acceso rechazado.';
            return renderOwnerView();
          }
          MEM.token = res.token;
          MEM.user = res.user;
          MEM.ownerMsg = 'Sesión OWNER iniciada correctamente.';
          await loadOwnerDashboard();
        });
      }
      return;
    }

    const d = MEM.ownerData;
    if (!d) {
      mount.innerHTML = `<p class="empty" role="status">Cargando consola NEWAR OWNER…</p>`;
      loadOwnerDashboard();
      return;
    }

    const tab = MEM.ownerTab || 'resumen';
    const tabs = [
      ['resumen', 'Resumen e Infraestructura'],
      ['versiones', 'Versiones y Publicación'],
      ['nucleo', 'Núcleo, Fuentes y Agentes'],
      ['clientes', 'Organizaciones y Usuarios'],
      ['planes', 'Planes y Publicidad'],
      ['seguridad', 'Respaldos e Integridad'],
      ['auditoria', 'Auditoría de Seguridad']
    ];

    let bodyHtml = '';
    if (tab === 'resumen') {
      bodyHtml = `
        <div class="pf-kpis">
          <div class="pf-kpi"><b>${hEsc(d.version)}</b><span>Versión activa</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.orgs))}</b><span>Organizaciones clientes</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.users))}</b><span>Usuarios registrados</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.org_dossiers))}</b><span>Dossiers privados org.</span></div>
          <div class="pf-kpi"><b>${hEsc(String(d.counts.active_sessions))}</b><span>Sesiones activas</span></div>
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
            <thead><tr><th>Organización</th><th>Plan</th><th>Uso</th><th>Estado</th><th>Acciones</th></tr></thead>
            <tbody>${(d.orgs || []).map(o => `<tr>
              <td><b>${hEsc(o.nombre)}</b><br><span class="pf-meta">ID: ${hEsc(o.id)} · ${hEsc(o.sector)}</span></td>
              <td>${hEsc(o.plan)}</td>
              <td class="pf-num">${o.members_count} usuarios · ${o.dossiers_count} dossiers · ${o.follows_count} seg.</td>
              <td>${o.active ? 'Activa' : 'Suspendida'}</td>
              <td><button type="button" class="pf-btn" data-pf-org-toggle="${hEsc(o.id)}" data-pf-next="${o.active ? '0' : '1'}">${o.active ? 'Suspender' : 'Activar'}</button></td>
            </tr>`).join('') || '<tr><td colspan="5">Todavía no hay organizaciones creadas.</td></tr>'}</tbody>
          </table></div>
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
      bodyHtml = `
        <section class="pf-card">
          <h3>Arquitectura de Planes Comerciales (Sin cobros ni proveedores de pago activos)</h3>
          <p class="meta">Definición operativa de límites por organización. La habilitación de cobros o proveedores de pago externos requiere autorización expresa.</p>
          ${renderPlansMatrixHtml(d.plans)}
          <form class="pf-form" id="pf-plan-edit-form" style="margin-top:.75rem">
            <label>Ajustar límites de un plan
              <select id="pf-pe-id">${(d.plans || []).map(p => `<option value="${hEsc(p.id)}">${hEsc(p.nombre)}</option>`).join('')}</select>
            </label>
            <label>Máximo de usuarios<input type="number" id="pf-pe-users" min="1" max="1000" value="${hEsc(String(d.plans[0].cantidad_usuarios.max))}"></label>
            <label>Máximo de dossiers<input type="number" id="pf-pe-dossiers" min="1" max="50000" value="${hEsc(String(d.plans[0].capacidad_almacenamiento.max_dossiers))}"></label>
            <label>Almacenamiento (MB)<input type="number" id="pf-pe-mb" min="1" max="10000" value="${hEsc(String(d.plans[0].capacidad_almacenamiento.storage_mb))}"></label>
            <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Actualizar límites del plan</button></div>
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
      bodyHtml = `
        <div class="pf-grid">
          <section class="pf-card">
            <h3>Copias de Seguridad y Recuperación Controlada</h3>
            <p class="meta">Toda restauración valida esquema, checksum SHA-256 y consistencia antes de aplicarse, y guarda automáticamente una copia previa reversible en el servidor.</p>
            <div class="pf-row-actions">
              <button type="button" class="pf-btn primary" id="pf-bk-export">Exportar respaldo completo (.json + SHA-256)</button>
            </div>
            <form class="pf-form" id="pf-bk-restore-form" style="margin-top:.85rem">
              <label>Restaurar desde respaldo verificado (.json)<input type="file" id="pf-bk-file" accept=".json,application/json" required></label>
              <div class="pf-row-actions"><button type="submit" class="pf-btn">Validar y restaurar (crea copia previa)</button></div>
            </form>
            ${(d.pre_restore_snapshots || []).length ? `<h4 style="margin-top:.9rem">Copias previas disponibles para reversión</h4>
              ${d.pre_restore_snapshots.slice(0, 5).map(s => `<div class="pf-row-actions" style="justify-content:space-between;border-top:1px solid var(--line);padding:.35rem 0">
                <span class="pf-meta">${hEsc(s.id)} · ${Math.round(s.size / 1024)} KB</span>
                <button type="button" class="pf-btn" data-pf-rollback="${hEsc(s.id)}">Revertir a este punto</button>
              </div>`).join('')}` : '<p class="meta">Aún no se realizaron restauraciones; las copias previas aparecerán aquí.</p>'}
          </section>
          <section class="pf-card">
            <h3>Control de Integridad del Producto</h3>
            <div class="pf-kpis">
              <div class="pf-kpi"><b>${hEsc(String(rep.files_checked || 0))}</b><span>Archivos críticos</span></div>
              <div class="pf-kpi"><b>${hEsc(String((rep.changed_files || []).length))}</b><span>Modificados vs base</span></div>
              <div class="pf-kpi"><b>${rep.json_consistency_ok ? 'OK' : 'ERROR'}</b><span>Consistencia JSON</span></div>
              <div class="pf-kpi"><b>${rep.ad_isolation_verified ? 'OK' : 'ALERTA'}</b><span>Aislamiento publicitario</span></div>
            </div>
            <p class="meta">Línea base SHA-256: <b>${rep.has_baseline ? hEsc(rep.baseline_at) : 'Sin capturar aún'}</b></p>
            <div class="pf-row-actions"><button type="button" class="pf-btn primary" id="pf-int-baseline">Capturar línea base SHA-256 actual</button></div>
            ${(rep.changed_files || []).length ? `<div class="pf-alert warn">Archivos modificados respecto de la línea base: ${rep.changed_files.map(f => hEsc(f.file)).join(', ')}</div>` : ''}
          </section>
        </div>`;
    } else if (tab === 'auditoria') {
      bodyHtml = `
        <section class="pf-card">
          <h3>Bitácora de Auditoría de Seguridad y Acciones Sensibles (${(d.audit_log || []).length})</h3>
          <div class="pf-tbl-wrap"><table class="pf-tbl">
            <thead><tr><th>Fecha UTC</th><th>Acción</th><th>Actor</th><th>Rol</th><th>Org.</th><th>Estado</th><th>Detalle</th></tr></thead>
            <tbody>${(d.audit_log || []).map(a => `<tr>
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
    } else {
      MEM.ownerErr = (res && res.error) || 'No se pudo cargar la consola.';
    }
    renderOwnerView();
  }

  function bindOwnerHandlers() {
    QA('[data-pf-otab]').forEach(b => b.addEventListener('click', () => {
      MEM.ownerTab = b.dataset.pfOtab;
      MEM.ownerErr = '';
      MEM.ownerMsg = '';
      renderOwnerView();
    }));

    const outBtn = Q('#pf-owner-logout');
    if (outBtn) outBtn.addEventListener('click', async () => {
      await apiCall('/api/auth/logout', { method: 'POST' });
      MEM.token = '';
      MEM.user = null;
      MEM.ownerData = null;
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
      const r = await apiCall('/api/owner/orgs/' + encodeURIComponent(b.dataset.pfOrgToggle), {
        method: 'PATCH',
        body: { active: b.dataset.pfNext === '1' }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Estado de organización actualizado.';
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

    const peForm = Q('#pf-plan-edit-form');
    if (peForm) peForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const r = await apiCall('/api/owner/plans', {
        method: 'PUT',
        body: {
          plan_id: (Q('#pf-pe-id') || {}).value,
          max_users: (Q('#pf-pe-users') || {}).value,
          max_dossiers: (Q('#pf-pe-dossiers') || {}).value,
          storage_mb: (Q('#pf-pe-mb') || {}).value
        }
      });
      if (!r.ok) MEM.ownerErr = r.error;
      else MEM.ownerMsg = 'Límites del plan actualizados.';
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
    if (!MEM.token || !MEM.user || !activeOrgId) {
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
              <div class="pf-row-actions"><button type="submit" class="pf-btn primary">Ingresar al espacio privado</button></div>
            </form>
            <p class="meta">¿Necesitás habilitar una organización o usuario? El propietario puede darlos de alta desde <a href="#/owner">NEWAR OWNER</a>.</p>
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
        </nav>
      </header>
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
      ` : `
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
      `}
    </div>`;

    bindClientHandlers();
  }

  async function loadClientWorkspace() {
    const orgId = (MEM.user && MEM.user.orgId) || MEM.clientOrgId;
    if (!orgId) return renderClientWorkspaceView();
    const res = await apiCall('/api/orgs/' + encodeURIComponent(orgId) + '/workspace');
    if (res && res.ok) {
      MEM.clientData = res;
      MEM.clientErr = '';
    } else {
      MEM.clientErr = (res && res.error) || 'No se pudo abrir el espacio organizacional.';
    }
    renderClientWorkspaceView();
  }

  function bindClientHandlers() {
    QA('[data-pf-ctab]').forEach(b => b.addEventListener('click', () => {
      MEM.clientTab = b.dataset.pfCtab;
      renderClientWorkspaceView();
    }));

    const outBtn = Q('#pf-cl-logout');
    if (outBtn) outBtn.addEventListener('click', async () => {
      await apiCall('/api/auth/logout', { method: 'POST' });
      MEM.token = '';
      MEM.user = null;
      MEM.clientOrgId = '';
      MEM.clientData = null;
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
