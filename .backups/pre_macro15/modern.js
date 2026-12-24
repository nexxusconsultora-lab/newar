/* modern.js — Ajustes institucionales para listas, tarjetas, etiquetas y HUD.
   Alineado al sistema visual oficial de NEWAR:
   Azul noche (#142B49), Naranja institucional (#F36B21), Blanco (#FFFFFF) y Grafito (#17191D).
   No toca index.html; evita degradados decorativos, neones y sombras excesivas. */
(function () {
  const css = `

/* ============================================================
   CHIPS DE MEDIO Y ETIQUETAS: sobriedad institucional
   ============================================================ */
.med {
  font-size: .73rem !important;
  padding: .18rem .6rem !important;
  font-weight: 700 !important;
  letter-spacing: .02em;
  border-radius: 4px !important;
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
  font-weight: 600 !important;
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
  border-left-width: 3px !important;
  padding-left: .75rem !important;
}
.art:hover { background: var(--hov); border-radius: 6px; }

/* ============================================================
   ETIQUETAS DE TONO Y ESTADO
   ============================================================ */
.tag {
  border-radius: 4px !important;
  padding: .16rem .56rem !important;
  font-size: .68rem !important;
  font-weight: 700 !important;
  letter-spacing: .04em !important;
  text-transform: uppercase !important;
}
.tag.positivo, .tag.vigente { background: var(--pos) !important; color: #FFFFFF !important; }
.tag.negativo { background: var(--neg) !important; color: #FFFFFF !important; }
.tag.neutral  { background: var(--soft) !important; color: #FFFFFF !important; }
.tag.no-vigente { background: var(--neu) !important; color: #FFFFFF !important; }

/* ============================================================
   SEPARADORES DE DÍA
   ============================================================ */
.day {
  font-size: .75rem !important;
  font-weight: 800 !important;
  letter-spacing: .08em !important;
  text-transform: uppercase !important;
  color: var(--claytx, var(--clay)) !important;
  border-bottom: 1px solid var(--line) !important;
  padding-bottom: .3rem !important;
  margin: 1.5rem 0 .6rem !important;
}

/* ============================================================
   FILAS DE LISTA
   ============================================================ */
a.row2:hover {
  padding-left: .85rem !important;
  background: var(--hov) !important;
}
.row2 { transition: padding .12s, background .12s; }

/* ============================================================
   TARJETAS DE CIFRAS: borde superior institucional sin degradado de texto
   ============================================================ */
.grid .card {
  border-top: 2px solid var(--line) !important;
  transition: border-color .15s, background .15s !important;
}
.grid .card:hover { border-top-color: var(--clay) !important; }
.grid .card .n {
  background: none !important;
  -webkit-background-clip: border-box !important;
  background-clip: border-box !important;
  color: var(--ink) !important;
}
@media (min-width: 960px) {
  .grid.mosaic .card:nth-child(1) .n {
    color: #FFFFFF !important;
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
   BOTONES DE CONTROL Y CHIPS
   ============================================================ */
.ctl button.on {
  background: var(--btn-on, var(--indigo)) !important;
  border-color: var(--clay) !important;
  color: #FFFFFF !important;
  box-shadow: none !important;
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
   CITAS Y ADVERTENCIAS
   ============================================================ */
.quote {
  border-left-color: var(--clay) !important;
  background: var(--raised) !important;
  border-radius: 0 6px 6px 0 !important;
  padding: .55rem 1rem !important;
}
.warn {
  border-left-color: var(--clay) !important;
  background: var(--warn) !important;
}
.ctl select:focus, .ctl input:focus {
  border-color: var(--clay) !important;
  box-shadow: 0 0 0 2px rgba(243, 107, 33, .22) !important;
}

/* ============================================================
   MENÚ LATERAL Y TABLAS
   ============================================================ */
nav .tabs a.on {
  background: rgba(243, 107, 33, .2) !important;
  box-shadow: inset 3px 0 0 #F36B21 !important;
  color: #FFFFFF !important;
}
.hmw table tbody tr:nth-child(even) { background: rgba(20, 43, 73, .04); }
:root[data-theme=dark] .hmw table tbody tr:nth-child(even) { background: rgba(255, 255, 255, .03); }

/* ============================================================
   BARRA DE SEGUIMIENTO (HUD)
   ============================================================ */
#hudbar .hl i { background: #F36B21 !important; box-shadow: none !important; }
#hudbar { border-top-color: #F36B21 !important; }
`;

  if (!document.getElementById('modern-css')) {
    const st = document.createElement('style');
    st.id = 'modern-css';
    st.textContent = css;
    document.head.appendChild(st);
  }
})();
