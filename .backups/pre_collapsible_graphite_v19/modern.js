/* modern.js — Estética original Diseño v19 con paleta institucional NEWAR
   (#142B49 Azul noche, #F36B21 Naranja institucional, #FFFFFF Blanco, #17191D Grafito).
   Restaura píldoras, degradado numérico de tarjetas, citas tintadas y barras HUD v19. */
(function () {
  const css = `

/* ============================================================
   CHIPS DE MEDIO: píldoras v19 con color del medio
   ============================================================ */
.med {
  font-size: .73rem !important;
  padding: .2rem .68rem !important;
  font-weight: 700 !important;
  letter-spacing: .02em;
  border-radius: 99px !important;
  color: #FFFFFF !important;
  background: var(--mc, var(--neu)) !important;
  border: none !important;
  vertical-align: middle;
  display: inline-block;
}

/* ============================================================
   ARTÍCULOS Y MENCIONES: jerarquía visual clara
   ============================================================ */
.art {
  padding: .75rem 0;
  gap: .9rem;
}
.art .t {
  font-size: 1rem !important;
  line-height: 1.4 !important;
  font-weight: 650 !important;
  margin: .3rem 0 .2rem !important;
}
.art .meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .35rem;
  font-size: .78rem !important;
  color: var(--soft);
}
.art.mc {
  border-left-width: 4px !important;
  padding-left: .75rem !important;
}
.art:hover { background: var(--hov); border-radius: 10px; }

/* ============================================================
   ETIQUETAS DE TONO Y ESTADO: estilo píldora v19
   ============================================================ */
.tag {
  border-radius: 99px !important;
  padding: .2rem .68rem !important;
  font-size: .68rem !important;
  font-weight: 800 !important;
  letter-spacing: .05em !important;
  text-transform: uppercase !important;
}
.tag.positivo, .tag.vigente { background: var(--pos) !important; color: #FFFFFF !important; }
.tag.negativo { background: var(--neg) !important; color: #FFFFFF !important; }
.tag.neutral  { background: var(--soft) !important; color: #FFFFFF !important; }
.tag.no-vigente { background: var(--neu) !important; color: #FFFFFF !important; }

/* ============================================================
   SEPARADORES DE DÍA: acento naranja institucional
   ============================================================ */
.day {
  font-size: .75rem !important;
  font-weight: 800 !important;
  letter-spacing: .1em !important;
  text-transform: uppercase !important;
  color: var(--claytx, var(--clay)) !important;
  border-bottom: 1px solid color-mix(in srgb, var(--clay) 30%, var(--line)) !important;
  padding-bottom: .3rem !important;
  margin: 1.6rem 0 .6rem !important;
}

/* ============================================================
   FILAS DE LISTA (row2): hover con deslizamiento v19
   ============================================================ */
a.row2:hover {
  padding-left: 1rem !important;
  background: var(--hov) !important;
}
.row2 { transition: padding .12s, background .12s; }

/* ============================================================
   TARJETAS DE CIFRAS: borde superior naranja + gradiente tipográfico v19
   (con protección blanca para la tarjeta 1 del mosaico Azul noche)
   ============================================================ */
.grid .card {
  border-top: 2px solid color-mix(in srgb, var(--clay) 35%, var(--line)) !important;
  transition: border-top-color .15s, transform .18s, box-shadow .18s !important;
}
.grid .card:hover { border-top-color: var(--clay) !important; }
.grid .card .n {
  background: linear-gradient(135deg, var(--ink), var(--clay)) !important;
  -webkit-background-clip: text !important;
  background-clip: text !important;
  color: transparent !important;
}
@media (min-width: 960px) {
  .grid.mosaic .card:nth-child(1) .n {
    background: none !important;
    -webkit-background-clip: border-box !important;
    background-clip: border-box !important;
    color: #FFFFFF !important;
    -webkit-text-fill-color: #FFFFFF !important;
  }
}

/* ============================================================
   BARRA DE MENCIONES
   ============================================================ */
.bars i { border-radius: 3px 3px 0 0 !important; }

/* ============================================================
   PERSONA Y CARGOS
   ============================================================ */
.person h2 {
  letter-spacing: -.01em;
}
.cargo {
  border-left-color: var(--clay) !important;
}

/* ============================================================
   BOTONES DE CONTROL Y CHIPS (v19)
   ============================================================ */
.ctl button.on {
  background: var(--btn-on, var(--indigo)) !important;
  border-color: var(--clay) !important;
  color: #FFFFFF !important;
  box-shadow: 0 4px 14px -6px var(--glow) !important;
}
.chips button:hover, .esn button:hover, .pill:hover {
  border-color: var(--clay) !important;
  color: var(--claytx, var(--clay)) !important;
}
.chips button.on {
  background: var(--clay) !important;
  border-color: var(--clay) !important;
  color: var(--onclay) !important;
}

/* ============================================================
   CITAS Y ADVERTENCIAS (v19)
   ============================================================ */
.quote {
  border-left-color: var(--clay) !important;
  background: color-mix(in srgb, var(--clay) 7%, var(--raised)) !important;
  border-radius: 0 10px 10px 0 !important;
  padding: .55rem 1rem !important;
}
.warn {
  border-left-color: var(--clay) !important;
  background: color-mix(in srgb, var(--clay) 8%, var(--raised)) !important;
}
.ctl select:focus, .ctl input:focus {
  border-color: var(--clay) !important;
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--clay) 25%, transparent) !important;
}

/* ============================================================
   BARRA SUPERIOR Y MENÚ LATERAL (v19 institucional)
   ============================================================ */
nav.top::after {
  background: linear-gradient(90deg, transparent 0%, var(--clay) 30%, var(--gold) 70%, transparent 100%) !important;
  opacity: .88;
}
@media (min-width: 900px) {
  nav .tabs a.on {
    background: linear-gradient(90deg, rgba(243, 107, 33, .22), rgba(243, 107, 33, .04)) !important;
    box-shadow: inset 3px 0 0 #F36B21 !important;
    color: #FFFFFF !important;
  }
}
@media (max-width: 899px) {
  nav .tabs a.on {
    background: rgba(243, 107, 33, .20) !important;
    box-shadow: none !important;
    border-bottom: 2px solid #F36B21 !important;
    border-radius: 8px 8px 2px 2px !important;
    color: #FFFFFF !important;
  }
}
nav .tabs a:hover::before {
  transform: scale(1.04) !important;
  opacity: 1 !important;
}

/* ============================================================
   TABLAS Y BARRA DE SEGUIMIENTO (HUD v19)
   ============================================================ */
.hmw table tbody tr:nth-child(even) { background: color-mix(in srgb, var(--clay) 4%, transparent); }
#hudbar .hl i { background: #F36B21 !important; box-shadow: 0 0 10px #F36B21 !important; }
#hudbar { border-top-color: #F36B21 !important; }
`;

  if (!document.getElementById('modern-css')) {
    const st = document.createElement('style');
    st.id = 'modern-css';
    st.textContent = css;
    document.head.appendChild(st);
  }
})();
