/* ===== NEWAR · Macro 13 — Interfaz de Demo Guiada Profesional (#/demo) =====
   Provee una experiencia demostrable y repetible (Recorrido A Ciudadano, Recorrido B Profesional,
   Recorrido C Institucional) sobre el producto real, con ejemplos sintéticos explícitamente rotulados
   como DEMO y botón "Reiniciar demo" aislado en localStorage['newar_demo_v1']. */
(() => {
  'use strict';
  if (typeof V === 'undefined' || typeof TABS === 'undefined' || typeof window.NewarDemoCore === 'undefined') return;

  const DC = window.NewarDemoCore;
  const hEsc = s => (typeof esc === 'function')
    ? esc(s)
    : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  if (!TABS.some(t => t[0] === 'demo')) {
    const idx = TABS.findIndex(t => t[0] === 'briefing');
    TABS.splice(idx >= 0 ? idx + 1 : 1, 0, ['demo', 'Demo guiada']);
  }
  try {
    if (typeof TGRP !== 'undefined' && TGRP[0] && !TGRP[0][1].includes('demo')) {
      TGRP[0][1].splice(1, 0, 'demo');
    }
  } catch (_) {}
  if (typeof NEEDS !== 'undefined') {
    NEEDS.demo = ['news', 'of', 'elec', 'bcra'];
  }

  function safeStorage() {
    try { return window.localStorage; } catch (_) { return null; }
  }

  function renderDemo() {
    const mount = document.getElementById('nw-demo-root');
    if (!mount) return;

    const st = DC.loadDemoState(safeStorage());
    const track = DC.getTrack(st.trackId);
    const step = track.pasos[st.stepIndex] || track.pasos[0];
    const samples = DC.getDemoSampleItems(track.id);
    const totalDone = track.pasos.filter(p => st.completedSteps.includes(p.id)).length;
    const isLocalHost = Boolean(typeof location !== 'undefined' && location.protocol !== 'file:');

    const realCounts = {
      personas: (typeof personas !== 'undefined' && Array.isArray(personas)) ? personas.length : 0,
      noticias: (typeof S !== 'undefined' && Array.isArray(S.news)) ? S.news.length : 0,
      oficiales: (typeof S !== 'undefined' && S.of && Array.isArray(S.of.items)) ? S.of.items.length : 0
    };

    const epiClass = epi => epi === 'Confirmado'
      ? 'e10-ep-confirmado'
      : (epi === 'Hipótesis' ? 'e10-ep-pendiente_verificacion' : 'e10-ep-posible_relacion');

    mount.innerHTML = `
      <div class="nw-demo-hero">
        <div class="traz-ficha-head">
          <div>
            <span class="nw-demo-badge">DEMO GUIADA · 3 RECORRIDOS REPETIBLES</span>
            <h2 class="sec" style="margin:.45rem 0 .25rem;border:0;padding:0">Demostración guiada de NEWAR</h2>
            <p class="meta" style="margin:0">Recorrido interactivo paso a paso sobre vistas reales de NEWAR. Los ejemplos ilustrativos están rotulados como <b>DEMO</b> y tu avance se guarda solo en este navegador, sin modificar datos oficiales ni tu espacio de trabajo.</p>
          </div>
          <div class="e10-chip-row">
            <button type="button" class="nw-cta-primary" id="nw-demo-start">${st.active ? 'Continuar paso actual' : 'Iniciar demo'}</button>
            <button type="button" class="nw-cta-secondary" id="nw-demo-reset">Reiniciar demo</button>
          </div>
        </div>
        <div class="ws-kpi-row" style="margin-top:.85rem">
          <div class="ws-kpi"><b>${realCounts.personas.toLocaleString('es-AR')}</b><span>Personas en nómina real</span></div>
          <div class="ws-kpi"><b>${realCounts.noticias.toLocaleString('es-AR')}</b><span>Noticias reales indexadas</span></div>
          <div class="ws-kpi"><b>${realCounts.oficiales.toLocaleString('es-AR')}</b><span>Publicaciones oficiales</span></div>
          <div class="ws-kpi"><b>${totalDone} / ${track.pasos.length}</b><span>Pasos completados (${hEsc(track.codigo)})</span></div>
        </div>
      </div>

      <section aria-label="Elegir recorrido de demostración">
        <h3 class="sh">1. Elegí un recorrido según el perfil de evaluación</h3>
        <div class="nw-demo-tracks" role="tablist" aria-label="Recorridos de demostración">
          ${DC.DEMO_TRACKS.map(t => `<button type="button" role="tab" aria-selected="${t.id === track.id}" class="nw-demo-track${t.id === track.id ? ' on' : ''}" data-demo-track="${hEsc(t.id)}">
            <span class="nw-area-kicker">${hEsc(t.codigo)} · ${hEsc(t.duracion)}</span>
            <span class="nw-area-title">${hEsc(t.titulo)}</span>
            <span class="nw-area-desc">${hEsc(t.subtitulo)}</span>
            <span class="meta">Público: ${hEsc(t.perfil)}</span>
          </button>`).join('')}
        </div>
      </section>

      <section aria-label="Paso a paso del recorrido activo">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">2. Guion paso a paso · ${hEsc(track.titulo)}</h3>
          <div class="e10-chip-row">
            <button type="button" class="e10-btn" id="nw-demo-prev"${st.stepIndex <= 0 ? ' disabled' : ''}>← Paso anterior</button>
            <button type="button" class="e10-btn on" id="nw-demo-next"${st.stepIndex >= track.pasos.length - 1 ? ' disabled' : ''}>Siguiente paso →</button>
          </div>
        </div>

        <div class="e10-card" id="nw-demo-active-card" style="margin:.65rem 0;border-left:3px solid var(--clay)">
          <div class="traz-ficha-head">
            <div>
              <span class="tag ind">Paso ${st.stepIndex + 1} de ${track.pasos.length}</span>
              ${st.completedSteps.includes(step.id) ? '<span class="tag vigente">Revisado</span>' : ''}
              <h4 style="margin:.35rem 0 .2rem">${hEsc(step.titulo)}</h4>
            </div>
            <div class="e10-chip-row">
              <button type="button" class="e10-btn" id="nw-demo-done" data-step-id="${hEsc(step.id)}">Marcar paso revisado</button>
              <a class="nw-cta-primary" href="${hEsc(step.ruta)}">Abrir vista real ↗</a>
            </div>
          </div>
          <p style="margin:.35rem 0"><b>Qué mostrar:</b> ${hEsc(step.accion)}</p>
          <p class="meta" style="margin:.25rem 0"><b>Qué resuelve:</b> ${hEsc(step.objetivo)}</p>
          <p class="meta" style="margin:.25rem 0"><b>Verificación en vivo:</b> ${hEsc(step.verificacion)}</p>
        </div>

        <div class="nw-demo-step-list">
          ${track.pasos.map((p, idx) => `<div class="nw-demo-step${idx === st.stepIndex ? ' on' : ''}">
            <div class="traz-ficha-head">
              <div>
                <b>Paso ${idx + 1}: ${hEsc(p.titulo)}</b>
                ${st.completedSteps.includes(p.id) ? ' <span class="tag vigente">OK</span>' : ''}
                <div class="meta">${hEsc(p.accion)}</div>
              </div>
              <div class="e10-chip-row">
                <button type="button" class="e10-btn" data-demo-jump="${idx}">Seleccionar</button>
                <a class="e10-btn" href="${hEsc(p.ruta)}">Ir a ${hEsc(p.ruta)}</a>
              </div>
            </div>
          </div>`).join('')}
        </div>
      </section>

      <section aria-label="Ejemplos ilustrativos aislados">
        <div class="traz-ficha-head">
          <h3 class="sh" style="margin:0">3. Ejemplos ilustrativos separados (rotulados como DEMO)</h3>
          <button type="button" class="e10-btn" id="nw-demo-toggle-ex">${st.showExamples ? 'Ocultar ejemplos DEMO' : 'Mostrar ejemplos DEMO'}</button>
        </div>
        <p class="note">Estos ejemplos sirven para explicar cómo NEWAR separa hechos confirmados de inferencias e hipótesis sin alterar ni contaminar los datos reales de Salta.</p>
        ${st.showExamples ? `<div class="e10-grid" id="nw-demo-samples">
          ${samples.map(item => `<article class="e10-card">
            <div class="nw-hoy-top">
              <span class="nw-demo-badge">${hEsc(item.badge)}</span>
              <span class="e10-badge ${epiClass(item.epistemic_status)}">${hEsc(item.epistemic_status)}</span>
            </div>
            <h4 style="margin:.45rem 0 .25rem">${hEsc(item.titulo)}</h4>
            <p class="meta" style="margin:.2rem 0">${hEsc(item.fuente)}</p>
            <p style="font-size:.86rem;margin:.35rem 0 0">${hEsc(item.resumen)}</p>
          </article>`).join('')}
        </div>` : ''}
      </section>

      <section class="e10-card" style="margin:.9rem 0" aria-label="Notas de sesión de demo">
        <h4 style="margin-top:0">Notas rápidas de la demostración (aisladas en esta demo)</h4>
        <p class="meta">Anotá observaciones de clientes o preguntas de validación; al tocar «Reiniciar demo» se limpia solo este bloc sin afectar tus dossiers reales.</p>
        <textarea id="nw-demo-note" rows="2" style="width:100%;padding:.5rem .65rem;border:1px solid var(--field,var(--line));border-radius:10px;background:var(--paper);color:var(--ink);font:inherit" placeholder="Ej. Pregunta del cliente sobre seguimiento municipal en Orán…">${hEsc(st.note)}</textarea>
      </section>

      <section aria-label="Alcance real y límites declarados">
        <h3 class="sh">4. Transparencia comercial: qué hace hoy NEWAR vs. límites declarados</h3>
        <div class="e10-dos-grid">
          <div class="e10-dos-card">
            <h4>Capacidades operativas verificadas hoy</h4>
            <ul style="margin:.4rem 0;padding-left:1.15rem">
              ${DC.DEMO_HONESTY_CHECKLIST.hace_hoy.map(tx => `<li class="meta" style="margin:.3rem 0">${hEsc(tx)}</li>`).join('')}
            </ul>
          </div>
          <div class="e10-dos-card">
            <h4>Límites actuales declarados (${isLocalHost ? 'entorno activo' : 'modo local'})</h4>
            <ul style="margin:.4rem 0;padding-left:1.15rem">
              ${DC.DEMO_HONESTY_CHECKLIST.limites_declarados.map(tx => `<li class="meta" style="margin:.3rem 0">${hEsc(tx)}</li>`).join('')}
            </ul>
          </div>
        </div>
      </section>
    `;

    const saveAndPaint = nextState => {
      DC.saveDemoState(safeStorage(), nextState);
      renderDemo();
    };

    const startBtn = document.getElementById('nw-demo-start');
    if (startBtn) startBtn.addEventListener('click', () => {
      saveAndPaint(Object.assign({}, st, { active: true }));
      const card = document.getElementById('nw-demo-active-card');
      if (card && card.scrollIntoView) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    const resetBtn = document.getElementById('nw-demo-reset');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      DC.resetDemoState(safeStorage());
      renderDemo();
      if (typeof toast === 'function') toast('Demo reiniciada. Tus datos reales y dossiers permanecen intactos.');
    });

    Array.from(mount.querySelectorAll('[data-demo-track]')).forEach(btn => {
      btn.addEventListener('click', () => {
        saveAndPaint(DC.setDemoTrack(st, btn.dataset.demoTrack));
      });
    });

    const prevBtn = document.getElementById('nw-demo-prev');
    if (prevBtn) prevBtn.addEventListener('click', () => saveAndPaint(DC.advanceDemoStep(st, -1)));

    const nextBtn = document.getElementById('nw-demo-next');
    if (nextBtn) nextBtn.addEventListener('click', () => saveAndPaint(DC.advanceDemoStep(st, 1)));

    const doneBtn = document.getElementById('nw-demo-done');
    if (doneBtn) doneBtn.addEventListener('click', () => {
      const updated = DC.markStepCompleted(st, doneBtn.dataset.stepId);
      saveAndPaint(updated);
    });

    Array.from(mount.querySelectorAll('[data-demo-jump]')).forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.demoJump);
        saveAndPaint(Object.assign({}, st, { active: true, stepIndex: idx }));
      });
    });

    const toggleEx = document.getElementById('nw-demo-toggle-ex');
    if (toggleEx) toggleEx.addEventListener('click', () => {
      saveAndPaint(Object.assign({}, st, { showExamples: !st.showExamples }));
    });

    const noteEl = document.getElementById('nw-demo-note');
    if (noteEl) noteEl.addEventListener('change', () => {
      DC.saveDemoState(safeStorage(), Object.assign({}, DC.loadDemoState(safeStorage()), { note: noteEl.value }));
    });
  }

  V.demo = () => {
    setTimeout(() => {
      need('news', 'of', 'elec', 'bcra').then(renderDemo).catch(renderDemo);
    }, 0);
    return '<div id="nw-demo-root"><p class="empty" role="status">Cargando demo guiada…</p></div>';
  };
})();
