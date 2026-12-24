/* ===== NEWAR · Elecciones (Parte 1) =====
   Pestaña «Elecciones», siempre visible, con tres subsecciones que se completan solas según la época:
   Próximas (calendario y cuenta regresiva), Candidatos (se habilitan por defecto 60 días antes de la elección) y
   Resultados (el día de la votación y hasta 7 días después) y Noticias (titulares y boletines oficiales sobre elecciones,
   separados por Salta y Argentina, que se renuevan solos). Cada elección tiene además su página de detalle.
   Datos: data/elecciones.json (calendario, candidatos con fuente, dónde está el conteo) y, para los resultados,
   el archivo que indica 'resultados_url' (lo llena el recolector de la Parte 2). Con #/elecciones/demo se ve una
   elección de EJEMPLO inventada (data/elecciones_demo.json).
   Reglas que respeta: un candidato sin fuente se muestra marcado como «no confirmado»; los resultados no se muestran
   antes de la hora de publicación (por defecto 21:00 de Argentina del día de la elección); el conteo provisorio se
   rotula siempre como provisorio y sin valor legal. No hace proyecciones: eso es la Parte 3.
   Se carga como argentina.js: no toca el resto de index.html. */
(()=>{
if(typeof V==='undefined'||typeof TABS==='undefined')return;
const DIA=864e5,ARG=3*36e5,CADA=30000,ACT=['candidatos','jornada','post'];
const E={cfg:null,err:'',res:{},resErr:{},hist:{},ult:{},timer:0,tick:0,not:null,notErr:'',timerN:0,filtro:'todo',win:'todo',ord:'desc',refMode:'dataset'};
const hoyAR=()=>new Date(Date.now()-ARG).toISOString().slice(0,10); /* Argentina es UTC-3 todo el año */
const ms=s=>Date.parse(s+'T00:00:00Z');
const suma=(s,n)=>new Date(ms(s)+n*DIA).toISOString().slice(0,10);
const fechaOk=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(ms(s));
const dia=s=>new Date(ms(s)).toLocaleDateString('es-AR',{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
const hora=t=>new Date(t).toLocaleTimeString('es-AR',{timeZone:'America/Argentina/Buenos_Aires',hour:'2-digit',minute:'2-digit'});
const num=n=>(+n).toLocaleString('es-AR');
const pc=(n,d)=>d>0?(n/d*100).toLocaleString('es-AR',{minimumFractionDigits:1,maximumFractionDigits:2}):'—';
const plegar=s=>String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const urlOk=u=>/^https?:\/\//i.test(u||'');
const enlace=(u,t)=>urlOk(u)?`<a href="${esc(safe(u))}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`:esc(t);
const fmtSaltaTS=v=>{const T=window.NewarTemporalCore;if(T&&T.formatSaltaDateTime)return T.formatSaltaDateTime(v);const ts=Date.parse(v);return isNaN(ts)?'Fecha no disponible':new Date(ts).toLocaleString('es-AR',{timeZone:'America/Argentina/Salta',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})};

function estado(e,hoy){
 if(e.forzar_estado)return e.forzar_estado;
 if(!fechaOk(e.fecha))return'sin_fecha';
 const desde=fechaOk(e.candidatos_desde)?e.candidatos_desde:suma(e.fecha,-60);
 const hasta=suma(e.fecha,e.dias_post==null?7:+e.dias_post);
 if(hoy<desde)return'proxima';
 if(hoy<e.fecha)return'candidatos';
 if(hoy===e.fecha)return'jornada';
 if(hoy<=hasta)return'post';
 return'terminada'}

const CSS=`
.el-card{background:var(--raised);border:1px solid var(--line);border-radius:16px;padding:.85rem 1rem;margin:.6rem 0}
.el-card h4{margin:0 0 .25rem;font-size:1.05rem;font-family:Inter,system-ui,sans-serif}.el-card .meta{font-size:.82rem;color:var(--soft)}
.el-st{display:inline-block;font-size:.7rem;font-weight:700;letter-spacing:.04em;text-transform:uppercase;padding:.12rem .55rem;border-radius:99px;background:var(--neu);color:#fff;margin-right:.4rem}
.el-st.on{background:var(--clay);color:var(--onclay,#17191D)}
.el-grid{display:grid;gap:.65rem;grid-template-columns:repeat(auto-fill,minmax(15rem,1fr))}
.el-cand{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:.65rem .85rem}
.el-cand b{display:block}.el-cand .meta{font-size:.8rem;color:var(--soft);margin:.15rem 0}
.el-nosrc{font-size:.78rem;color:var(--negtx);font-weight:600}
.el-bar{height:.75rem;background:var(--line);border-radius:99px;overflow:hidden;margin:.2rem 0 .5rem}.el-bar i{display:block;height:100%;background:var(--btn-on,var(--indigo))}.el-bar i.l{background:var(--clay)}
.el-row{display:flex;justify-content:space-between;gap:.6rem;font-variant-numeric:tabular-nums}.el-row span:first-child{min-width:0;overflow-wrap:anywhere}
.el-fr{font-size:.86rem;font-weight:600;margin:.3rem 0}.el-fr.ok{color:var(--postx,var(--pos))}.el-fr.mid{color:var(--claytx,var(--clay))}.el-fr.bad{color:var(--negtx)}
.el-sub{display:flex;gap:.4rem;flex-wrap:wrap;margin:.4rem 0 .9rem}.el-sub a{padding:.34rem .82rem;border:1px solid var(--line);border-radius:10px;text-decoration:none;color:var(--ink);font-size:.88rem;background:var(--raised)}.el-sub a.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay);font-weight:600}
.el-cuenta{font-size:1.25rem;font-weight:700;font-family:Inter,system-ui,sans-serif;margin:.1rem 0}.el-claves{margin:.4rem 0;padding-left:1.1rem;font-size:.88rem}
.el-fil{padding:.32rem .75rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);font:inherit;font-size:.86rem;cursor:pointer;margin:0 .35rem .35rem 0}.el-fil.on{background:var(--btn-on,var(--indigo));color:var(--onind);border-color:var(--clay);font-weight:600}
.el-item{border-bottom:1px solid var(--line);padding:.5rem 0}.el-item a{font-weight:600}.el-item .meta{margin:.15rem 0 0;font-size:.8rem;color:var(--soft)}
.el-prog{height:.9rem;background:var(--line);border-radius:99px;overflow:hidden;margin:.3rem 0}.el-prog i{display:block;height:100%;background:var(--pos)}
.el-demo{background:var(--clay);color:var(--onclay,#fff);padding:.5rem .8rem;border-radius:12px;font-weight:700;margin:.5rem 0}
.el-q{width:100%;max-width:24rem;padding:.45rem .6rem;border:1px solid var(--line);border-radius:10px;background:var(--paper);color:var(--ink);font:inherit;margin:.3rem 0 .6rem}
`;
{const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s)}

async function cargar(demo){
 const u=demo==='simulacro'?'data/elecciones_simulacro.json':demo?'data/elecciones_demo.json':'data/elecciones.json';
 try{const r=await fetch(u+'?t='+Math.floor(Date.now()/6e4),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();if(!j||!Array.isArray(j.elecciones))throw new Error('el archivo no tiene la lista «elecciones»');return{cfg:j,err:''}}
 catch(x){return{cfg:null,err:String(x&&x.message||x)}}}

async function traerHist(e){
 if(e.historial_inline){E.hist[e.id]=e.historial_inline;return}
 const u=e.resultados_url;
 if(!u||!/^data\/[a-z0-9_-]+\.json$/.test(u))return;
 try{const r=await fetch(u.replace(/\.json$/,'_historial.json')+'?t='+Date.now(),{cache:'no-store'});if(r.ok){const h=await r.json();if(h&&h.eleccion_id===e.id)E.hist[e.id]=h}}catch(_){}}
async function traerRes(e){
 if(e.resultados_inline){E.res[e.id]=e.resultados_inline;E.resErr[e.id]='';await traerHist(e);return}
 const u=e.resultados_url;
 if(!u||!/^(https:\/\/|data\/)/.test(u)){E.resErr[e.id]='Esta elección no tiene una «resultados_url» válida en data/elecciones.json.';return}
 try{const r=await fetch(u+(u.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);E.res[e.id]=await r.json();E.ult[e.id]=Date.now();E.resErr[e.id]=''}
 catch(x){E.resErr[e.id]=String(x&&x.message||x)}
 await traerHist(e)}

/* ---------- pantallas ---------- */
const ETQ={sin_fecha:['Fecha sin confirmar',0],proxima:['Próxima',0],candidatos:['En campaña · candidatos',1],jornada:['Hoy se vota',1],post:['Resultados',1],terminada:['Finalizada',0]};

function tarjeta(x,link){
 const{e,st}=x,t=ETQ[st]||['',0];
 const f=fechaOk(e.fecha)?dia(e.fecha):(e.fecha_estimada||'Fecha sin definir');
 let extra='';
 if(st==='proxima'){const n=Math.round((ms(e.fecha)-ms(hoyAR()))/DIA),d=fechaOk(e.candidatos_desde)?e.candidatos_desde:suma(e.fecha,-60);extra=` · faltan ${num(n)} días · los candidatos se habilitan el ${dia(d)}`}
 return`<div class="el-card"><h4>${link?`<a href="#/elecciones/${encodeURIComponent(e.id)}">${esc(e.nombre)}</a>`:esc(e.nombre)}</h4>
 <p class="meta"><span class="el-st${t[1]?' on':''}">${esc(t[0])}</span>${esc(e.ambito||'')}${e.distrito?' · '+esc(e.distrito):''} · ${esc(f)}${extra}</p>
 ${e.nota_fecha?`<p class="note">${esc(e.nota_fecha)}</p>`:''}</div>`}

function cuenta(e,st){
 if(st==='jornada')return'Hoy se vota';
 if(!fechaOk(e.fecha))return'Fecha sin confirmar';
 const n=Math.round((ms(e.fecha)-ms(hoyAR()))/DIA);
 return n>1?'Faltan '+num(n)+' días':n===1?'Es mañana':n===0?'Es hoy':'Fue hace '+num(-n)+' días'}

function claves(e){
 const f=fechaOk(e.fecha),d=f?(fechaOk(e.candidatos_desde)?e.candidatos_desde:suma(e.fecha,-60)):null;
 const rh=e.no_publicar_antes&&!isNaN(Date.parse(e.no_publicar_antes))?hora(Date.parse(e.no_publicar_antes)):'21:00';
 return`<ul class="el-claves"><li><b>Elección:</b> ${esc(f?dia(e.fecha):(e.fecha_estimada||'fecha sin definir'))}</li>${Array.isArray(e.cargos)&&e.cargos.length?'<li><b>Qué se vota:</b> '+e.cargos.map(esc).join('; ')+'</li>':''}<li><b>Candidatos visibles desde:</b> ${d?esc(dia(d)):'cuando se confirme la fecha'}</li><li><b>Resultados en vivo:</b> ${f?'el día de la elección, desde las '+rh+' (hora de Argentina)':'el día de la elección'}</li></ul>`}

function tarjetaPro(x){
 const{e,st}=x,t=ETQ[st]||['',0];
 return`<div class="el-card"><h4><a href="#/elecciones/${encodeURIComponent(e.id)}">${esc(e.nombre)}</a></h4><p class="el-cuenta">${esc(cuenta(e,st))}</p><p class="meta"><span class="el-st${t[1]?' on':''}">${esc(t[0])}</span>${esc(e.ambito||'')}${e.distrito?' · '+esc(e.distrito):''}</p>${claves(e)}${e.nota_fecha?`<p class="note">${esc(e.nota_fecha)}</p>`:''}${e.cargos_nota?`<p class="note">${esc(e.cargos_nota)}</p>`:''}</div>`}

const SUBS=[['proximas','Próximas'],['candidatos','Candidatos'],['resultados','Resultados'],['noticias','Noticias'],['escenarios','Escenarios D’Hondt']];
function pastillas(sel,demo,simu){
 return`<nav class="el-sub" aria-label="Secciones de Elecciones">`+SUBS.map(([k,t])=>`<a href="#/elecciones${k==='proximas'?'':'/'+k}"${sel===k?' class="on" aria-current="page"':''}>${t}</a>`).join('')+(demo?`<a href="#/elecciones/demo" class="on" aria-current="page">Ejemplo</a>`:'')+(simu?`<a href="#/elecciones/simulacro" class="on" aria-current="page">Simulacro</a>`:'')+`</nav>`}

const orden=lista=>[...lista].sort((a,b)=>{const ra=ACT.includes(a.st)?0:1,rb=ACT.includes(b.st)?0:1;if(ra!==rb)return ra-rb;const fa=fechaOk(a.e.fecha)?a.e.fecha:'9999',fb=fechaOk(b.e.fecha)?b.e.fecha:'9999';return fa<fb?-1:fa>fb?1:0});
const vigentes=lista=>orden(lista).filter(x=>x.st!=='terminada');

function hitosHTML(hitos){
 const hoy=hoyAR();
 return(Array.isArray(hitos)?hitos:[]).filter(h=>h&&h.titulo&&(!fechaOk(h.desde)||hoy>=h.desde)&&(!fechaOk(h.hasta)||hoy<=h.hasta)).map(h=>{
  const n=fechaOk(h.hasta)?Math.round((ms(h.hasta)-ms(hoy))/DIA):null;
  const fs=(h.fuentes||[]).filter(f=>f&&urlOk(f.url)).map(f=>enlace(f.url,f.titulo||f.url)).join(' · ');
  return`<div class="el-card" role="status" style="border-color:var(--clay)"><h4 style="margin:0">${esc(h.titulo)}</h4>${n!=null?`<p class="el-cuenta">${n>1?'Vigente hasta el '+esc(dia(h.hasta))+' (faltan '+num(n)+' días)':n===1?'Último día mañana: '+esc(dia(h.hasta)):'Último día: hoy'}</p>`:''}<p style="margin:.2rem 0">${esc(h.detalle||'')}</p>${urlOk(h.url)?`<p style="margin:.3rem 0"><a href="${esc(safe(h.url))}" target="_blank" rel="noopener noreferrer"><b>${esc(h.enlace_texto||'Ver más')}</b></a></p>`:''}${fs?`<p class="note">Fuentes: ${fs}</p>`:''}</div>`}).join('')}

function getSaltaCenterData(){
 const ESC=window.NewarElectoralSaltaCore;
 if(!ESC||typeof ESC.buildSaltaElectoralCenter!=='function')return null;
 return ESC.buildSaltaElectoralCenter({
  elecciones:E.cfg||(typeof S!=='undefined'&&S.elec)||null,
  eleccionesNoticias:E.not||(typeof S!=='undefined'&&S.elnot)||null,
  oficiales:typeof S!=='undefined'&&S.of?S.of.items:[],
  encuestas:typeof S!=='undefined'?S.en:null,
  politicians:typeof S!=='undefined'?S.pol:[],
  mentions:typeof MEN!=='undefined'?MEN:[],
  fuentesIndex:typeof S!=='undefined'?S.fidx:null
 });
}

function centroSaltaHTML(){
 const sc=getSaltaCenterData();
 if(!sc)return'';
 const c=sc.conciliacion;
 const auth=sc.autoridad_electoral||{};
 const decl=sc.declaraciones.slice(0,8);
 const encNac=sc.encuestas.nacionales.slice(0,8);
 return`<section class="el-card" id="el-centro-salta" style="border-left:4px solid var(--clay)">
  <div class="meta"><span class="el-st on">Prioridad 1 · Elecciones Salta 2027</span><span>Fecha oficial verificada · Cero predicciones ni rankings</span></div>
  <h3 class="sh" style="margin:.35rem 0 .25rem">Centro Electoral Provincial y Municipal de Salta — 16 de mayo de 2027</h3>
  <p class="el-cuenta">${c.dias_restantes!=null?('Faltan '+num(c.dias_restantes)+' días · '+esc(dia(c.fecha_oficial_conciliada).replace(/^./,ch=>ch.toUpperCase()))):'16 de mayo de 2027'}</p>
  <p style="margin:.3rem 0"><b>Conciliación documental:</b> ${esc(c.resumen_conciliacion)}</p>
  <p class="meta"><b>Autoridad electoral:</b> ${esc(auth.organismo||'Tribunal Electoral de Salta')} (${esc(auth.periodo_integracion||'2026-2028')}) · <b>Sistema:</b> ${esc(auth.sistema_votacion||'Boleta Única Electrónica (BUE), sin PASO provinciales')} · ${auth.sitio_web?enlace(auth.sitio_web,'Portal Tribunal Electoral'):''}</p>

  ${sc.alertas.length?`<div style="margin:.6rem 0"><b>Alertas objetivas de calendario y actos (${sc.alertas.length}):</b><div class="el-grid" style="margin-top:.35rem">${sc.alertas.map(a=>`<div class="el-cand"><span class="el-st${a.severidad==='alta'?' on':''}">${esc(a.tipo)}</span><b>${esc(a.titulo)}</b><p class="meta">${esc(a.detalle)}</p>${a.url?`<p style="margin:.2rem 0">${enlace(a.url,'Documento / referencia')}</p>`:''}</div>`).join('')}</div></div>`:''}

  <details open style="margin:.6rem 0"><summary><b>1. Actos oficiales verificados y conciliación de fecha / discrepancias (${c.documentos_respaldo.length} actos · ${c.discrepancias_resueltas.length} notas de auditoría)</b></summary>
   <ul class="el-claves">${c.documentos_respaldo.map(a=>`<li><b>${esc(a.fecha_referencia||'Sin fecha')}</b> — ${enlace(a.url,a.titulo)} <span class="meta">(${esc(a.organismo)})</span></li>`).join('')}</ul>
   <ul class="el-claves">${c.discrepancias_resueltas.map(d=>`<li><b>${esc(d.tipo)}:</b> ${esc(d.detalle)} → <i>${esc(d.resolucion)}</i></li>`).join('')}</ul>
  </details>

  <details style="margin:.6rem 0"><summary><b>2. Cronograma electoral y hitos (${sc.cronograma.length})</b></summary>
   <div style="overflow-x:auto;margin-top:.4rem"><table class="hm" style="width:100%"><thead><tr><th>Hito</th><th>Fecha</th><th>Estado epistémico</th><th>Fuente</th></tr></thead><tbody>
   ${sc.cronograma.map(h=>`<tr><td style="text-align:left"><b>${esc(h.titulo)}</b>${h.nota?`<br><span class="meta">${esc(h.nota)}</span>`:''}</td><td>${h.fecha?esc(h.fecha):'Pendiente de verificación'}</td><td>${esc(h.estado)}</td><td>${h.fuente_url?enlace(h.fuente_url,'Ver fuente'):'—'}</td></tr>`).join('')}
   </tbody></table></div>
  </details>

  <details style="margin:.6rem 0"><summary><b>3. Cargos en disputa (${sc.territorio_salta.departamentos_total} departamentos · ${sc.territorio_salta.municipios_total} municipios) y bloques actuales (${sc.bloques_y_espacios_actuales.length})</b></summary>
   <ul class="el-claves">${sc.cargos_en_disputa.map(cg=>`<li><b>${esc(cg.categoria)}</b> (${esc(cg.ambito)}): ${esc(cg.alcance)}</li>`).join('')}</ul>
   <p class="note"><b>Bloques y espacios vigentes en nómina institucional actual (no implica lista oficializada 2027; oficializadas en <code>data/elecciones.json</code>: ${sc.candidaturas_estado.oficializadas_count}):</b></p>
   <div class="el-grid">${sc.bloques_y_espacios_actuales.slice(0,12).map(b=>`<div class="el-cand"><b>${esc(b.nombre)}</b><p class="meta">${b.representantes_actuales} autoridad(es) vigentes · ${esc(b.camaras.join(', '))}</p><p class="meta">Referentes en nómina: ${b.referentes.map(r=>esc(r.nombre)).join(', ')}</p></div>`).join('')}</div>
  </details>

  <details style="margin:.6rem 0"><summary><b>4. Encuestas y estudios de opinión (Salta: ${sc.encuestas.salta_count} · Nacionales separadas: ${sc.encuestas.nacional_count})</b></summary>
   <p class="warn" role="status" style="margin:.4rem 0"><b>Estado en Salta:</b> ${esc(sc.encuestas.advertencia_salta)}</p>
   <p class="note">${esc(sc.encuestas.advertencia_metodologica)}</p>
   ${encNac.length?`<div class="el-grid">${encNac.map(f=>`<div class="el-cand"><b>${esc(f.sujeto)} · ${esc(f.medida)}: ${f.valor_pct!=null?esc(String(f.valor_pct))+'%':'s/d'}</b><p class="meta">${esc(f.encuestadora)} · ${esc(f.ambito)} · ${esc(fmtSaltaTS(f.fecha_nota))} · ${f.cobertura_medios} medio(s)</p><p class="meta"><i>Ficha técnica:</i> ${esc(f.ficha_tecnica.trabajo_de_campo)}</p>${f.url_fuente?`<p style="margin:.2rem 0">${enlace(f.url_fuente,f.fuente_periodistica||'Nota fuente')}</p>`:''}</div>`).join('')}</div>`:'<p class="empty">Sin encuestas cargadas en data/encuestas.json.</p>'}
  </details>

  <details style="margin:.6rem 0"><summary><b>5. Declaraciones atribuidas sobre agenda electoral (${sc.declaraciones.length}) y procesos separados (${sc.procesos_relacionados_separados.length})</b></summary>
   ${sc.procesos_relacionados_separados.map(pr=>`<p class="note"><b>Proceso separado:</b> ${esc(pr.nombre)} — ${esc(pr.detalle)} ${pr.fuente_url?enlace(pr.fuente_url,'Fuente oficial'):''}</p>`).join('')}
   ${decl.length?decl.map(d=>`<div class="el-item"><b>${d.politico_id?`<a href="#/persona/${encodeURIComponent(d.politico_id)}">${esc(d.nombre)}</a>`:esc(d.nombre)}</b>: «${esc(d.cita)}»<p class="meta">${esc(d.medio)} · ${esc(fmtSaltaTS(d.fecha_publicacion))} · Estado: declaración atribuida ${d.url?'· '+enlace(d.url,'nota'):''}</p></div>`).join(''):'<p class="empty">Sin declaraciones atribuidas filtradas en este corte.</p>'}
  </details>

  <details style="margin:.6rem 0"><summary><b>6. Trazabilidad documental completa de 10 campos (${sc.trazabilidad.length} registros)</b></summary>
   <div style="overflow-x:auto;margin-top:.4rem"><table class="hm" style="width:100%"><thead><tr><th>Tipo</th><th>Proceso</th><th>Ámbito</th><th>Fuente</th><th>Fecha hecho</th><th>Publicación</th><th>Captura</th><th>Estado epistémico</th><th>Observación</th><th>Enlace</th></tr></thead><tbody>
   ${sc.trazabilidad.map(t=>`<tr><td>${esc(t.tipo_dato)}</td><td>${esc(t.entidad_o_proceso)}</td><td>${esc(t.ambito_territorial)}</td><td>${esc(t.fuente_primaria_o_secundaria)}</td><td>${esc(t.fecha_hecho_o_acto)}</td><td>${esc(t.fecha_publicacion)}</td><td>${esc(t.fecha_captura)}</td><td><code>${esc(t.estado_epistemico)}</code></td><td style="text-align:left">${esc(t.observacion_discrepancia)}</td><td>${t.url_original?enlace(t.url_original,'Original'):'—'}</td></tr>`).join('')}
   </tbody></table></div>
  </details>
 </section>`;
}

function inteligenciaElectoralHTML(){
 const CORE=window.NewarConsultaCore;
 if(!CORE||typeof CORE.buildElectoralIntelligence!=='function')return'';
 const ds={
  elecciones:E.cfg||(typeof S!=='undefined'&&S.elec)||null,
  eleccionesNoticias:E.not||(typeof S!=='undefined'&&S.elnot)||null,
  personas:typeof personas!=='undefined'?personas:[],
  fuentesIndex:typeof S!=='undefined'?S.fidx:null,
  obrasSalta:typeof S!=='undefined'?S.obr:null,
  menciones:typeof MEN!=='undefined'?MEN:[]
 };
 const info=CORE.buildElectoralIntelligence(ds);
 const acts=(info.actores_vinculados||[]).slice(0,12);
 const terr=(info.territorios||[]).slice(0,10);
 return`<section class="el-card" aria-label="Inteligencia electoral y territorial agregada" style="margin-top:1rem">
  <h3 class="sh" style="margin-top:0">Inteligencia electoral, declaraciones y territorio</h3>
  <p class="meta"><b>Estado real verificado:</b> ${info.elecciones_configuradas} procesos configurados · <b>${info.candidatos_oficializados}</b> candidatos oficializados en <code>data/elecciones.json</code> · ${info.resultados_oficiales_disponibles?'resultados cargados':'<b>sin resultados oficiales ni provisorios cargados</b>'} · ${info.noticias_electorales_total} noticias/boletines electorales indexados.</p>
  <p class="note">${esc(info.garantia_etica)}</p>
  ${acts.length?`<h4 style="margin:.7rem 0 .35rem">Actores mencionados en agenda electoral y declaraciones (${acts.length})</h4>
   <div class="el-grid">${acts.map(a=>`<div class="el-cand"><b>${a.politico_id?`<a href="#/persona/${encodeURIComponent(a.politico_id)}">${esc(a.nombre)}</a>`:esc(a.nombre)}</b><p class="meta">${esc(a.cargo_postulado||'Sin cargo registrado')}</p><p class="meta">${esc(a.estado_candidatura)}</p><p class="meta">${a.noticias_electorales} cobertura(s) electoral(es) · ${a.declaraciones_citadas} cita(s) en prensa sobre agenda electoral</p></div>`).join('')}</div>`
   :'<p class="note">Sin actores de nómina cruzados con cobertura electoral reciente.</p>'}
  ${terr.length?`<h4 style="margin:.85rem 0 .35rem">Cobertura institucional y territorial agregada por departamento (Salta)</h4>
   <p class="note">Indicadores agregados públicos de municipios, portales propios y obras CKAN. No incluye ni deduce preferencias individuales de voto.</p>
   <div style="overflow-x:auto"><table class="hm" style="width:100%"><thead><tr><th>Departamento</th><th>Municipios</th><th>Portal ejec. propio</th><th>Obras CKAN</th><th>Autoridades en nómina</th><th>Explorar</th></tr></thead><tbody>${terr.map(t=>`<tr><td style="text-align:left"><b>${esc(t.departamento)}</b></td><td>${t.municipios}</td><td>${t.ejecutivo_propio}</td><td>${t.obras_publicas}</td><td>${t.autoridades_en_nomina}</td><td><a href="#/mapa/depto:${encodeURIComponent(t.depto_key)}">Mapa →</a></td></tr>`).join('')}</tbody></table></div>`:''}
 </section>`}

function proximasHTML(lista,hitos){
 const v=vigentes(lista),fin=lista.filter(x=>x.st==='terminada'),act=v.filter(x=>ACT.includes(x.st));
 return centroSaltaHTML()+convBanner()+hitosHTML(hitos)+`<p class="lede">Las próximas elecciones de Salta y la Argentina: cuánto falta, cuándo se habilitan los candidatos oficializados y cuándo se habilitan resultados en vivo.</p>`
 +(act.length?`<p class="note"><b>Hay una elección en curso:</b> mirá <a href="#/elecciones/${act.some(x=>x.st==='candidatos')?'candidatos':'resultados'}">${act.some(x=>x.st==='candidatos')?'los candidatos':'los resultados'}</a>.</p>`:'')
 +(v.length?v.map(tarjetaPro).join(''):'<p class="empty">No hay elecciones cargadas.</p>')
 +(fin.length?`<h3 class="sh">Finalizadas</h3>`+fin.map(tarjetaPro).join(''):'')
 +inteligenciaElectoralHTML()}

function candidatosHTML(lista){
 const v=vigentes(lista);
 return centroSaltaHTML()+`<p class="lede">Candidatos oficializados, partidos, precandidaturas y detalles de cada elección. Un dato sin fuente primaria verificada se marca explícitamente como no confirmado.</p>`
 +v.map((x,k)=>{const{e,st}=x;
  if(ACT.includes(st))return`<h3 class="sh">${esc(e.nombre)}</h3>`+candBloque(e,k);
  const d=fechaOk(e.fecha)?(fechaOk(e.candidatos_desde)?e.candidatos_desde:suma(e.fecha,-60)):null;
  return`<h3 class="sh">${esc(e.nombre)}</h3><div class="el-card"><p style="margin:0"><b>Todavía no se habilitó el registro oficial de listas.</b> ${d?'Las candidaturas oficializadas se habilitan desde el '+esc(dia(d))+' ('+(cuenta(e,st).toLowerCase())+' para la elección).':'Se habilita cuando se confirme la fecha de la elección.'}</p><p class="note">Se cargan a medida que el Tribunal Electoral de Salta o la Justicia Nacional Electoral oficializan listas con vínculo documental.</p></div>`}).join('')
 +inteligenciaElectoralHTML()}

function resultadosHTML(lista){
 const v=vigentes(lista),act=v.filter(x=>x.st==='jornada'||x.st==='post');
 let h=`<p class="lede">Resultados oficiales en vivo el día de la elección y en los días siguientes. Los provisorios no tienen valor legal.</p>`;
 if(act.length===1)h+=`<h3 class="sh">${esc(act[0].e.nombre)}</h3><div id="elres" aria-live="polite"><p class="empty" role="status">Cargando resultados…</p></div>`+fuentesRes(act[0].e);
 else if(act.length>1)h+=`<p class="note">Hay varias elecciones con resultados. Elegí una:</p>`+act.map(x=>`<div class="el-card"><h4><a href="#/elecciones/${encodeURIComponent(x.e.id)}">${esc(x.e.nombre)}</a></h4></div>`).join('');
 else h+=`<p class="empty">Hoy no hay ninguna elección con conteo en curso.</p>`+v.map(x=>`<div class="el-card"><h4>${esc(x.e.nombre)}</h4><p style="margin:0">${esc(cuenta(x.e,x.st))}. Los resultados aparecen acá el día de la elección${fechaOk(x.e.fecha)?', desde las '+(x.e.no_publicar_antes&&!isNaN(Date.parse(x.e.no_publicar_antes))?hora(Date.parse(x.e.no_publicar_antes)):'21:00')+' (hora de Argentina)':''}.</p>${fuentesRes(x.e)}</div>`).join('');
 return h+inteligenciaElectoralHTML()}
const fuentesRes=e=>e.fuente_resultados&&urlOk(e.fuente_resultados.url)?`<p class="note">Fuente oficial de los resultados: ${enlace(e.fuente_resultados.url,e.fuente_resultados.nombre||e.fuente_resultados.url)}.</p>`:'';

async function traerNot(){
 try{const r=await fetch('data/elecciones_noticias.json?t='+Math.floor(Date.now()/3e4),{cache:'no-store'});if(!r.ok)throw new Error('HTTP '+r.status);
  const j=await r.json();if(!j||!Array.isArray(j.noticias))throw new Error('formato inesperado');E.not=j;E.notErr=''}
 catch(x){E.notErr=String(x&&x.message||x)}}

const haceL=x=>x>=172800?Math.round(x/86400)+' días':hace(x);

function convBanner(){
 const c=((E.not&&E.not.convocatorias)||[]).slice(0,3);if(!c.length)return'';
 return`<div class="el-card" role="status" style="border-color:var(--clay)"><p style="margin:0"><b>Posible convocatoria a elecciones en un boletín oficial.</b> Confirmala en el documento y cargá la fecha en <code>data/elecciones.json</code>:</p>`
  +c.map(x=>`<p style="margin:.3rem 0">${enlace(x.url,x.titulo)}<br><span class="note">${esc(x.jurisdiccion||'')} · publicado el ${esc(x.fecha)}${fechaOk(x.fecha_detectada)?' · fecha de votación que figura en el texto: <b>'+esc(dia(x.fecha_detectada))+'</b>':''}</span></p>`).join('')+`</div>`}

function pintarNot(){
 const el=document.getElementById('elnot');if(!el)return;
 const d=E.not;
 if(!d){el.innerHTML=E.notErr?`<p class="empty">Todavía no hay noticias electorales cargadas (<code>${esc(E.notErr)}</code>). Se generan solas cada ~10 minutos una vez subidos los archivos.</p>`:'<p class="empty" role="status">Cargando…</p>';return}
 const T=window.NewarTemporalCore;
 const f=E.filtro,ok=x=>f==='todo'||x.nivel===f;
 let rawNs=(d.noticias||[]).filter(ok),rawOs=(d.oficiales||[]).filter(ok);
 const gen=Date.parse(d.generado);
 let winNotice='';
 if(T&&E.win!=='todo'&&rawNs.length){
  const res=T.filterByWindow(rawNs,{windowId:E.win,refMode:E.refMode,sortOrder:E.ord==='asc'?'chronological_asc':'chronological_desc',nowMs:Date.now()});
  rawNs=res.items;
  const wDef=(T.WINDOWS||[]).find(w=>w.id===res.windowId)||{label:E.win};
  winNotice=`Ventana temporal (${esc(wDef.label)} · ref ${res.ref.refMode==='realtime'?'reloj actual':'corte '+fmtSaltaTS(res.ref.anchorMs)}): ${res.items.length} titulares publicados dentro del período${res.excludedOldCapturedLate?`, ${res.excludedOldCapturedLate} antiguos capturados tarde excluidos`:''}.`;
 }
 const dirSort=(a,b)=>{if(T&&T.compareRecords)return T.compareRecords(a,b,E.ord==='asc'?'asc':'desc');const ta=Date.parse(a.fecha||a.published_iso||''),tb=Date.parse(b.fecha||b.published_iso||'');const va=!isNaN(ta),vb=!isNaN(tb);if(!va&&vb)return 1;if(va&&!vb)return -1;if(va&&vb&&ta!==tb)return E.ord==='asc'?(ta-tb):(tb-ta);return String(a.titulo||'').localeCompare(String(b.titulo||''),'es')};
 const ns=rawNs.slice().sort(dirSort),os=rawOs.slice().sort(dirSort);
 const cnt=k=>(d.noticias||[]).filter(x=>k==='todo'||x.nivel===k).length+(d.oficiales||[]).filter(x=>k==='todo'||x.nivel===k).length;
 const tag=x=>x.nivel==='salta'?'<span class="el-st on">Salta</span>':'<span class="el-st">Argentina</span>';
 const it=(x,of)=>`<div class="el-item"><a href="${esc(safe(x.url))}" target="_blank" rel="noopener noreferrer">${esc(x.titulo)}</a><p class="meta">${tag(x)}${esc(x.fuente||'')}${of&&x.jurisdiccion?' · '+esc(x.jurisdiccion):''} · Publicación (Salta): ${esc(fmtSaltaTS(x.fecha))}${x.convocatoria?' · <b>posible convocatoria</b>':''}</p></div>`;
 el.innerHTML=convBanner()
  +`<div role="group" aria-label="Filtrar por nivel" style="margin-bottom:.35rem">`+[['todo','Todo'],['salta','Salta'],['argentina','Argentina']].map(([k,t])=>`<button type="button" class="el-fil${f===k?' on':''}" data-f="${k}" aria-pressed="${f===k}">${t} (${cnt(k)})</button>`).join('')+`</div>`
  +`<div role="group" aria-label="Ventana temporal y orden" style="margin-bottom:.5rem">`
  +[['6h','Últimas 6 h'],['12h','12 h'],['24h','24 h'],['7d','7 días'],['todo','Todo el corte']].map(([k,t])=>`<button type="button" class="el-fil${E.win===k?' on':''}" data-el-win="${k}" aria-pressed="${E.win===k}">${t}</button>`).join('')
  +`<button type="button" class="el-fil${E.ord==='desc'?' on':''}" data-el-ord="desc">Más recientes</button>`
  +`<button type="button" class="el-fil${E.ord==='asc'?' on':''}" data-el-ord="asc">Más antiguos</button>`
  +`<button type="button" class="el-fil${E.refMode==='realtime'?' on':''}" data-el-ref="${E.refMode==='dataset'?'realtime':'dataset'}">${E.refMode==='realtime'?'Ref: Tiempo real':'Ref: Último corte'}</button>`
  +`</div>`
  +(winNotice?`<p class="note">${winNotice}</p>`:'')
  +(os.length?`<h3 class="sh">Publicaciones oficiales</h3>`+os.slice(0,12).map(x=>it(x,1)).join(''):'')
  +`<h3 class="sh">Titulares</h3>`+(ns.length?ns.slice(0,40).map(x=>it(x,0)).join(''):`<p class="empty">Sin novedades verificadas en ese período${f==='todo'?'':' para este ámbito'}.</p>`)
  +`<p class="note">${isNaN(gen)?'':'Corte de datos: '+esc(fmtSaltaTS(gen))+' (America/Argentina/Salta). '}${esc(d.criterio||'')}</p>`;
 el.querySelectorAll('.el-fil[data-f]').forEach(b=>{b.onclick=()=>{E.filtro=b.getAttribute('data-f');pintarNot()}});
 el.querySelectorAll('.el-fil[data-el-win]').forEach(b=>{b.onclick=()=>{E.win=b.getAttribute('data-el-win');pintarNot()}});
 el.querySelectorAll('.el-fil[data-el-ord]').forEach(b=>{b.onclick=()=>{E.ord=b.getAttribute('data-el-ord');pintarNot()}});
 el.querySelectorAll('.el-fil[data-el-ref]').forEach(b=>{b.onclick=()=>{E.refMode=b.getAttribute('data-el-ref');pintarNot()}})}

function noticiasHTML(){
 return`<p class="lede">Lo último que publicaron los medios y los boletines oficiales sobre elecciones, separado por Salta y por Argentina, con filtro de 6 horas, orden cronológico y trazabilidad horaria en America/Argentina/Salta.</p><div id="elnot" aria-live="polite"></div>`}

const SCEN_PRESETS={
 dip30:{nombre:'Ejercicio teórico · Cuerpo plurinominal (30 bancas, piso 1,5%)',bancasTotal:30,umbralPct:1.5,votosEnBlanco:25000,incluirBlancoEnBase:false,listas:[{nombre:'Lista A (ejemplo)',votos:210000},{nombre:'Lista B (ejemplo)',votos:155000},{nombre:'Lista C (ejemplo)',votos:98000},{nombre:'Lista D (ejemplo)',votos:42000},{nombre:'Lista E (ejemplo)',votos:7500}]},
 hcd21:{nombre:'Ejercicio teórico · Concejo Deliberante (21 bancas, piso 5%)',bancasTotal:21,umbralPct:5,votosEnBlanco:12000,incluirBlancoEnBase:false,listas:[{nombre:'Frente 1 (ejemplo)',votos:115000},{nombre:'Frente 2 (ejemplo)',votos:89000},{nombre:'Frente 3 (ejemplo)',votos:52000},{nombre:'Lista 4 (ejemplo)',votos:14000}]},
 nac3:{nombre:'Ejercicio teórico · Cámara Nacional (3 bancas en juego, piso 3%)',bancasTotal:3,umbralPct:3,votosEnBlanco:18000,incluirBlancoEnBase:true,listas:[{nombre:'Espacio 1 (ejemplo)',votos:240000},{nombre:'Espacio 2 (ejemplo)',votos:195000},{nombre:'Espacio 3 (ejemplo)',votos:130000}]}
};
const SCEN_ST={
 nombreEscenario:SCEN_PRESETS.dip30.nombre,
 bancasTotal:SCEN_PRESETS.dip30.bancasTotal,
 umbralPct:SCEN_PRESETS.dip30.umbralPct,
 votosEnBlanco:SCEN_PRESETS.dip30.votosEnBlanco,
 incluirBlancoEnBase:SCEN_PRESETS.dip30.incluirBlancoEnBase,
 listas:SCEN_PRESETS.dip30.listas.map(x=>Object.assign({},x)),
 swingListaIdx:0,
 swingPct:0
};

function escenariosHTML(){
 return`<p class="lede">Calculadora matemática transparente de reparto proporcional D’Hondt, umbral legal, cocientes de asignación, margen a la última banca e índice de desproporcionalidad de Gallagher.</p>
  <p class="warn" role="note"><b>Simulación matemática explícita (NO es predicción ni encuesta):</b> esta herramienta aplica estrictamente la fórmula D’Hondt sobre las cifras que ingreses manualmente o sobre ejemplos teóricos editables. En <code>data/elecciones.json</code> los comicios futuros de 2027 aún no tienen listas oficializadas ni resultados. Recordá que cuerpos uninominales (como el Senado provincial de Salta por departamento) no reparten por D’Hondt.</p>
  <div class="el-card">
   <div class="ctl" style="display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin-bottom:.6rem">
    <span class="meta"><b>Plantillas teóricas modificables:</b></span>
    <button type="button" class="el-fil" data-el-preset="dip30">30 bancas · piso 1,5%</button>
    <button type="button" class="el-fil" data-el-preset="hcd21">21 bancas · piso 5%</button>
    <button type="button" class="el-fil" data-el-preset="nac3">3 bancas · piso 3% (base c/blanco)</button>
   </div>
   <div class="el-grid">
    <label class="meta">Nombre del escenario<input type="text" id="el-sc-nom" class="el-q" style="max-width:100%" value="${esc(SCEN_ST.nombreEscenario)}"></label>
    <label class="meta">Bancas en juego (1–257)<input type="number" id="el-sc-ban" class="el-q" min="1" max="257" value="${SCEN_ST.bancasTotal}"></label>
    <label class="meta">Piso / umbral legal (%)<input type="number" id="el-sc-umb" class="el-q" min="0" max="20" step="0.1" value="${SCEN_ST.umbralPct}"></label>
    <label class="meta">Votos en blanco<input type="number" id="el-sc-bla" class="el-q" min="0" value="${SCEN_ST.votosEnBlanco}"></label>
   </div>
   <label class="meta" style="display:inline-flex;align-items:center;gap:.4rem;margin:.3rem 0 .6rem"><input type="checkbox" id="el-sc-incb"${SCEN_ST.incluirBlancoEnBase?' checked':''}> Incluir votos en blanco en la base del umbral legal</label>
   <h4 style="margin:.6rem 0 .35rem">Listas y votos ingresados</h4>
   <div id="el-sc-rows"></div>
   <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin:.55rem 0">
    <button type="button" class="el-fil" id="el-sc-add">+ Agregar lista</button>
    <label class="meta">Sensibilidad (variación sobre lista): <select id="el-sc-swi" aria-label="Lista para sensibilidad"></select></label>
    <label class="meta">Variación (% sobre votos positivos): <input type="number" id="el-sc-swp" step="0.5" min="-30" max="30" value="${SCEN_ST.swingPct}" style="width:5.5rem"></label>
   </div>
  </div>
  <div id="el-sc-out" aria-live="polite"></div>`}

function renderEscenarios(){
 const outEl=document.getElementById('el-sc-out');
 const rowsEl=document.getElementById('el-sc-rows');
 const swSel=document.getElementById('el-sc-swi');
 const CORE=window.NewarConsultaCore;
 if(!outEl||!rowsEl)return;

 rowsEl.innerHTML=SCEN_ST.listas.map((l,idx)=>`<div class="el-row" style="align-items:center;margin:.3rem 0;gap:.5rem">
  <input type="text" data-sc-name="${idx}" value="${esc(l.nombre)}" aria-label="Nombre lista ${idx+1}" style="flex:2;min-width:10rem;padding:.35rem .5rem">
  <input type="number" data-sc-votes="${idx}" min="0" value="${l.votos}" aria-label="Votos lista ${idx+1}" style="flex:1;min-width:7rem;padding:.35rem .5rem">
  <button type="button" class="el-fil" data-sc-del="${idx}" aria-label="Quitar lista ${idx+1}">✕</button>
 </div>`).join('');

 if(swSel){
  swSel.innerHTML=SCEN_ST.listas.map((l,idx)=>`<option value="${idx}"${Number(SCEN_ST.swingListaIdx)===idx?' selected':''}>${esc(l.nombre)}</option>`).join('');
 }

 if(!CORE||typeof CORE.computeElectoralScenarioMath!=='function'){
  outEl.innerHTML='<p class="warn">Motor matemático D’Hondt no disponible.</p>';
  return;
 }
 const res=CORE.computeElectoralScenarioMath(SCEN_ST);
 const b=res.resultados;
 const altMap={};
 if(res.escenario_alternativo&&res.escenario_alternativo.resultado){
  res.escenario_alternativo.resultado.asignadas.forEach(a=>{altMap[a.nombre]=a.bancas});
 }
 const m=b.margen_ultima_banca;
 outEl.innerHTML=`<div class="el-card">
  <h3 class="sh" style="margin-top:0">Resultado del cálculo: ${esc(res.nombre_escenario)}</h3>
  <p class="meta"><b>Fórmula aplicada:</b> ${esc(res.formula_aplicada)}</p>
  <p class="meta"><b>Votos afirmativos totales:</b> ${num(b.sum_positivos)} · <b>Base del umbral:</b> ${num(b.base_umbral)} · <b>Piso mínimo de votos:</b> ${num(b.umbral_votos)} · <b>Índice Gallagher:</b> ${b.desproporcionalidad_gallagher}</p>
  ${m?`<p class="note"><b>Margen de disputa de la última banca (${res.variables_usadas.bancas_en_juego}ª):</b> quedó para <b>${esc(m.ultima_banca_lista)}</b> (cociente ${num(m.ultima_banca_cociente)}). El primer cociente sin banca fue de <b>${esc(m.siguiente_competidor)}</b> (${num(m.siguiente_cociente)}), que requeriría <b>${num(m.votos_adicionales_para_disputar)}</b> votos adicionales constantes los demás factores.</p>`:''}
  <div style="overflow-x:auto"><table class="hm" style="width:100%">
   <thead><tr><th>Lista / Fuerza</th><th>Votos</th><th>% Afirmativos</th><th>Bancas asignadas</th><th>% Bancas</th>${res.escenario_alternativo?'<th>Escenario c/ variación</th>':''}</tr></thead>
   <tbody>${b.asignadas.map(a=>{
    const ab=altMap[a.nombre];
    const diff=ab!=null?ab-a.bancas:0;
    return`<tr><td style="text-align:left"><b>${esc(a.nombre)}</b></td><td>${num(a.votos)}</td><td>${dos(a.pct_votos_positivos)}%</td><td><b>${a.bancas}</b></td><td>${dos(a.pct_bancas)}%</td>${res.escenario_alternativo?`<td><b>${ab!=null?ab:'—'}</b>${diff?` (${diff>0?'+':''}${diff})`:''}</td>`:''}</tr>`;
   }).join('')}</tbody>
  </table></div>
  ${b.excluidas.length?`<p class="note" style="margin-top:.5rem"><b>Listas excluidas por umbral (${b.excluidas.length}):</b> ${b.excluidas.map(x=>`${esc(x.nombre)} (${num(x.votos)} votos · ${dos(x.pct_positivos)}% · ${esc(x.motivo)})`).join(' · ')}</p>`:''}
  ${res.escenario_alternativo?`<p class="note"><b>Escenario de sensibilidad:</b> ${esc(res.escenario_alternativo.descripcion)}</p>`:''}
  <details style="margin-top:.6rem"><summary class="meta"><b>Ver tabla de cocientes D’Hondt (${b.cocientes_top.length} principales hasta la última banca y corte)</b></summary>
   <div style="overflow-x:auto;margin-top:.4rem"><table class="hm" style="width:100%">
    <thead><tr><th>#</th><th>Lista</th><th>Divisor</th><th>Cociente</th><th>Estado</th></tr></thead>
    <tbody>${b.cocientes_top.map(q=>`<tr><td>${q.orden}</td><td style="text-align:left">${esc(q.lista)}</td><td>÷ ${q.divisor}</td><td>${num(q.cociente_redondeado)}</td><td>${q.asignado?'<b>Banca asignada</b>':'Corte / no asignada'}</td></tr>`).join('')}</tbody>
   </table></div>
  </details>
  <details style="margin-top:.5rem"><summary class="meta"><b>Supuestos y límites matemáticos declarados</b></summary>
   <ul class="meta">${res.supuestos.concat(res.limites_matematicos).map(s=>`<li>${esc(s)}</li>`).join('')}</ul>
  </details>
 </div>`}

function wireEscenarios(){
 const box=document.getElementById('elapp');
 if(!box)return;
 renderEscenarios();
 if(box._elScenWired)return;
 box._elScenWired=true;
 box.addEventListener('click',e=>{
  const pre=e.target.closest&&e.target.closest('[data-el-preset]');
  if(pre&&SCEN_PRESETS[pre.dataset.elPreset]){
   const p=SCEN_PRESETS[pre.dataset.elPreset];
   SCEN_ST.nombreEscenario=p.nombre;
   SCEN_ST.bancasTotal=p.bancasTotal;
   SCEN_ST.umbralPct=p.umbralPct;
   SCEN_ST.votosEnBlanco=p.votosEnBlanco;
   SCEN_ST.incluirBlancoEnBase=p.incluirBlancoEnBase;
   SCEN_ST.listas=p.listas.map(x=>Object.assign({},x));
   SCEN_ST.swingListaIdx=0;
   const setV=(id,v,chk)=>{const el=document.getElementById(id);if(!el)return;if(chk)el.checked=!!v;else el.value=v};
   setV('el-sc-nom',SCEN_ST.nombreEscenario);
   setV('el-sc-ban',SCEN_ST.bancasTotal);
   setV('el-sc-umb',SCEN_ST.umbralPct);
   setV('el-sc-bla',SCEN_ST.votosEnBlanco);
   setV('el-sc-incb',SCEN_ST.incluirBlancoEnBase,true);
   renderEscenarios();
   return;
  }
  const del=e.target.closest&&e.target.closest('[data-sc-del]');
  if(del&&SCEN_ST.listas.length>2){
   const idx=parseInt(del.dataset.scDel,10);
   if(!isNaN(idx)){SCEN_ST.listas.splice(idx,1);if(SCEN_ST.swingListaIdx>=SCEN_ST.listas.length)SCEN_ST.swingListaIdx=0;renderEscenarios();}
   return;
  }
  if(e.target.id==='el-sc-add'){
   SCEN_ST.listas.push({nombre:'Nueva lista '+(SCEN_ST.listas.length+1),votos:25000});
   renderEscenarios();
  }
 });
 box.addEventListener('input',e=>{
  const t=e.target;
  if(!t)return;
  if(t.id==='el-sc-nom')SCEN_ST.nombreEscenario=t.value;
  else if(t.id==='el-sc-ban')SCEN_ST.bancasTotal=Math.max(1,Math.min(257,parseInt(t.value,10)||1));
  else if(t.id==='el-sc-umb')SCEN_ST.umbralPct=Math.max(0,Math.min(20,parseFloat(t.value)||0));
  else if(t.id==='el-sc-bla')SCEN_ST.votosEnBlanco=Math.max(0,parseInt(t.value,10)||0);
  else if(t.id==='el-sc-swp')SCEN_ST.swingPct=parseFloat(t.value)||0;
  else if(t.dataset&&t.dataset.scName!=null){const i=+t.dataset.scName;if(SCEN_ST.listas[i])SCEN_ST.listas[i].nombre=t.value;}
  else if(t.dataset&&t.dataset.scVotes!=null){const i=+t.dataset.scVotes;if(SCEN_ST.listas[i])SCEN_ST.listas[i].votos=Math.max(0,parseInt(t.value,10)||0);}
  else return;
  if(t.dataset&&(t.dataset.scName!=null||t.dataset.scVotes!=null)){
   const outEl=document.getElementById('el-sc-out');
   const CORE=window.NewarConsultaCore;
   if(outEl&&CORE&&typeof CORE.computeElectoralScenarioMath==='function'){
    const prevRows=document.getElementById('el-sc-rows');
    const savedFocus=t.dataset.scName!=null?['data-sc-name',t.dataset.scName,t.selectionStart]:['data-sc-votes',t.dataset.scVotes,t.selectionStart];
    renderEscenarios();
    if(prevRows){
     const nf=document.querySelector(`[${savedFocus[0]}="${savedFocus[1]}"]`);
     if(nf){nf.focus();try{if(savedFocus[2]!=null)nf.setSelectionRange(savedFocus[2],savedFocus[2])}catch(_){}}
    }
    return;
   }
  }
  renderEscenarios();
 });
 box.addEventListener('change',e=>{
  const t=e.target;
  if(!t)return;
  if(t.id==='el-sc-incb'){SCEN_ST.incluirBlancoEnBase=!!t.checked;renderEscenarios();}
  else if(t.id==='el-sc-swi'){SCEN_ST.swingListaIdx=parseInt(t.value,10)||0;renderEscenarios();}
 });
}

function candItem(c){
 const per=(typeof byId!=='undefined'&&c.politico_id&&byId[c.politico_id])||null;
 const nom=per?`<a href="#/persona/${encodeURIComponent(c.politico_id)}">${esc(c.nombre)}</a>`:esc(c.nombre);
 const meta=[c.partido,c.alianza,c.numero_lista?'Lista '+c.numero_lista:'',c.estado].filter(Boolean).map(esc).join(' · ');
 const fu=urlOk(c.fuente_url)?`<a href="${esc(safe(c.fuente_url))}" target="_blank" rel="noopener noreferrer">Fuente</a>${c.verificado_en?` <span class="note">(verificado el ${esc(c.verificado_en)})</span>`:''}`:`<span class="el-nosrc">Sin fuente: dato no confirmado</span>`;
 return`<div class="el-cand"><b>${nom}</b><p class="meta">${meta}</p>${c.detalle?`<p style="margin:.2rem 0;font-size:.86rem">${esc(c.detalle)}</p>`:''}<p style="margin:.2rem 0">${fu}</p></div>`}

function listaCand(cs,q){
 const k=plegar(q).trim(),f=k?cs.filter(c=>plegar([c.nombre,c.partido,c.alianza,c.cargo,c.distrito].join(' ')).includes(k)):cs;
 if(!f.length)return'<p class="empty">Ningún candidato coincide con la búsqueda.</p>';
 const g=new Map();f.forEach(c=>{const kk=(c.cargo||'Sin cargo indicado')+(c.distrito?' · '+c.distrito:'');if(!g.has(kk))g.set(kk,[]);g.get(kk).push(c)});
 return[...g].map(([t,l])=>`<h4 style="margin:1rem 0 .4rem">${esc(t)} <span class="note">(${l.length})</span></h4><div class="el-grid">${l.map(candItem).join('')}</div>`).join('')}

function candBloque(e,k=''){
 const cs=Array.isArray(e.candidatos)?e.candidatos:[];
 if(!cs.length)return`<h3 class="sh">Candidatos</h3><p class="empty">Todavía no hay candidatos cargados para esta elección. Se cargan en <code>data/elecciones.json</code> a medida que la Justicia Electoral oficializa las listas. Un candidato sin fuente se muestra como «no confirmado».</p>`;
 return`<h3 class="sh">Candidatos <span class="meta">(${cs.length})</span></h3><input type="search" id="elq${k}" class="el-q" placeholder="Buscar por nombre, partido o cargo" aria-label="Buscar candidatos"><div id="elcl${k}">${listaCand(cs,'')}</div>`}

function fuentesBloque(e){
 const fs=(e.fuentes||[]).filter(f=>f&&urlOk(f.url)).map(f=>`<li>${enlace(f.url,f.titulo||f.url)}</li>`).join('');
 const fr=e.fuente_resultados&&urlOk(e.fuente_resultados.url)?`<p>Resultados oficiales: ${enlace(e.fuente_resultados.url,e.fuente_resultados.nombre||e.fuente_resultados.url)}. Si hay diferencias con esta pantalla, vale lo que publique el organismo oficial.</p>`:'';
 return`<h3 class="sh">Fechas y fuentes</h3>${tarjeta({e,st:estado(e,hoyAR())},false)}${fr}${fs?`<p class="note">De dónde salen las fechas:</p><ul>${fs}</ul>`:''}`}

function detalle(e,st,demo){
 let h=(demo?`<p class="el-demo" role="note">DATOS DE EJEMPLO, TOTALMENTE INVENTADOS. Esta elección no existe.</p>`:'')+(e.simulacro?`<p class="el-demo" role="note">SIMULACRO: ensayo general con datos inventados que el sistema genera solo. Esta elección no existe.</p>`:'')+`<p><a href="#/elecciones">← Volver a Elecciones</a></p><h2 class="sec" style="margin-top:.5rem">${esc(e.nombre)}</h2>`;
 if(ACT.includes(st)){h+=candBloque(e)}
 else h+=`<p class="warn" role="status">Esta elección todavía no está habilitada: los candidatos y los resultados se muestran cuando falte poco para la votación.</p>`;
 if(st==='jornada'||st==='post')h+=`<h3 class="sh">Resultados</h3><div id="elres" aria-live="polite"><p class="empty" role="status">Cargando resultados…</p></div>`;
 return h+fuentesBloque(e)}

function embargo(e,st,demo){
 if(demo||e.simulacro||st!=='jornada')return 0;
 const t=e.no_publicar_antes?Date.parse(e.no_publicar_antes):(fechaOk(e.fecha)?Date.parse(e.fecha+'T21:00:00-03:00'):0);
 return t&&Date.now()<t?t:0}

function catHTML(c,top){
 const ls=(c.listas||[]).filter(l=>l&&isFinite(+l.votos)&&+l.votos>=0).map(l=>({n:l.nombre||'(sin nombre)',p:l.partido||'',v:+l.votos})).sort((a,b)=>b.v-a.v);
 const sm=ls.reduce((s,l)=>s+l.v,0),declarada=+c.votos_validos>0,base=declarada?+c.votos_validos:sm;
 const tit=`<h4 style="margin:0 0 .4rem">${esc(c.nombre||'Categoría')}${c.distrito?` <span class="note">· ${esc(c.distrito)}</span>`:''}</h4>`;
 if(!ls.length||!base)return`<div class="el-card">${tit}<p class="empty">Todavía no hay votos cargados en esta categoría.</p></div>`;
 const warn=declarada&&sm>base?`<p class="warn" role="alert">Dato inconsistente: la suma de las listas (${num(sm)}) supera los votos válidos informados (${num(base)}). Los porcentajes no son confiables.</p>`:'';
 const filas=ls.map((l,i)=>{const p=Math.min(100,l.v/base*100);return`<div><div class="el-row"><span><b>${esc(l.n)}</b>${l.p&&l.p!==l.n?` <span class="note">${esc(l.p)}</span>`:''}</span><span><b>${pc(l.v,base)}%</b> · ${num(l.v)}</span></div><div class="el-bar"><i${i===0?' class="l"':''} style="width:${p.toFixed(2)}%"></i></div></div>`}).join('');
 const mc=c.mesas&&+c.mesas.total>0&&top&&(+c.mesas.escrutadas!==+top.escrutadas||+c.mesas.total!==+top.total)?`<p class="note">Mesas de esta categoría: ${num(c.mesas.escrutadas)} de ${num(c.mesas.total)} (${pc(c.mesas.escrutadas,c.mesas.total)}%).</p>`:'';
 const bn=[c.en_blanco!=null&&isFinite(+c.en_blanco)?'En blanco: '+num(c.en_blanco):'',c.nulos!=null&&isFinite(+c.nulos)?'Nulos: '+num(c.nulos):''].filter(Boolean).join(' · ');
 const mg=ls.length>1?`<p class="note">Diferencia entre el primero y el segundo: <b>${pc(ls[0].v-ls[1].v,base)} puntos</b> (${num(ls[0].v-ls[1].v)} votos).</p>`:'';
 return`<div class="el-card">${tit}${warn}${mc}${filas}${mg}<p class="note">Porcentajes sobre ${c.base_nombre?'los '+esc(c.base_nombre):declarada?'los votos válidos informados':'la suma de las listas cargadas'} (${num(base)}).${bn?' '+esc(bn)+'.':''}</p></div>`}

const hace=x=>{x=Math.max(0,Math.round(x));return x<60?x+' s':x<600?Math.floor(x/60)+' min '+(x%60)+' s':x<3600?Math.round(x/60)+' min':Math.floor(x/3600)+' h '+Math.round(x%3600/60)+' min'};
const mins=x=>x<1?'menos de 1 min':x<60?Math.round(x)+' min':Math.floor(x/60)+' h '+Math.round(x%60)+' min';
const dos=n=>(+n).toLocaleString('es-AR',{maximumFractionDigits:2});
const top2=c=>(c&&c.listas||[]).filter(l=>l&&isFinite(+l.votos)&&+l.votos>=0).map(l=>({n:String(l.nombre||''),v:+l.votos})).sort((a,b)=>b.v-a.v);

function frescura(e,st,demo){
 const el=document.getElementById('elfr');if(!el)return;
 const j=E.res[e.id],t=j?Date.parse(j.actualizado):NaN;
 if(isNaN(t)||demo){el.textContent='';return}
 const edad=Math.max(0,(Date.now()-t)/1000),cl=st==='jornada'?(edad>900?'bad':edad>300?'mid':'ok'):'ok';
 el.className='el-fr '+cl;
 el.textContent='Dato oficial de las '+hora(t)+' (hace '+hace(edad)+')'+(E.ult[e.id]?' · consultado hace '+hace((Date.now()-E.ult[e.id])/1000):'')}

function ritmo(h){
 const a=(h&&Array.isArray(h.muestras)?h.muestras:[]).filter(x=>x&&isFinite(Date.parse(x.t))&&isFinite(+x.m)&&isFinite(+x.n));
 if(a.length<2)return null;
 const u=a[a.length-1];let i=a.length-2;
 while(i>0&&Date.parse(u.t)-Date.parse(a[i].t)<15*6e4)i--;
 const dt=(Date.parse(u.t)-Date.parse(a[i].t))/6e4,dm=+u.m-+a[i].m;
 return dt>=3&&dm>=0?{xMin:dm/dt,dt:Math.round(dt)}:null}

function evolSVG(h,c){
 if(!h||!Array.isArray(h.muestras)||!c)return'';
 const ls=top2(c);if(ls.length<2)return'';
 const A=ls[0].n,B=ls[1].n,pts=[];
 h.muestras.forEach(s=>{
  const k=(s.c||[]).find(x=>String(x.id)===String(c.id))||(s.c||[])[0];
  if(!k||!(+k.b>0)||!(+s.n>0))return;
  const a=(k.v||[]).find(x=>x[0]===A.slice(0,40)),b=(k.v||[]).find(x=>x[0]===B.slice(0,40));
  if(a&&b)pts.push([+s.m/+s.n,(+a[1]-+b[1])/+k.b*100])});
 if(pts.length<3)return'';
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys,0),y1=Math.max(...ys,0.0001);
 const W=300,H=70,px=x=>x1>x0?4+(x-x0)/(x1-x0)*(W-8):W/2,py=y=>H-6-(y-y0)/((y1-y0)||1)*(H-12);
 const d=pts.map(p=>px(p[0]).toFixed(1)+','+py(p[1]).toFixed(1)).join(' '),ult=ys[ys.length-1];
 const txt='Diferencia entre '+A+' y '+B+' a medida que se cuentan las mesas: hoy '+dos(ult)+' puntos, entre '+dos(Math.min(...ys))+' y '+dos(Math.max(...ys));
 return`<div class="el-card"><p class="note" style="margin:0 0 .3rem"><b>Cómo evoluciona la diferencia</b> entre ${esc(A)} y ${esc(B)} mientras se cuentan las mesas (de ${pc(x0,1)}% a ${pc(x1,1)}%): hoy ${dos(ult)} puntos; mínimo ${dos(Math.min(...ys))}, máximo ${dos(Math.max(...ys))}.</p><svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(txt)}" style="max-height:5rem"><line x1="0" x2="${W}" y1="${py(0).toFixed(1)}" y2="${py(0).toFixed(1)}" stroke="var(--line)" stroke-dasharray="3 3"/><polyline points="${d}" fill="none" stroke="var(--clay)" stroke-width="2"/></svg></div>`}

function pintarRes(e,st,demo){
 const el=document.getElementById('elres');if(!el)return;
 const emb=embargo(e,st,demo);
 if(emb){el.innerHTML=`<p class="warn" role="status"><b>Todavía no se muestran resultados.</b> Se publican desde las ${esc(hora(emb))} (hora de Argentina), cuando la Justicia Electoral habilita la difusión. Esta pantalla no muestra nada antes de esa hora.</p>`;return}
 const j=E.res[e.id];
 if(!j){el.innerHTML=E.resErr[e.id]?`<p class="warn" role="alert">No se pudieron leer los resultados: <code>${esc(E.resErr[e.id])}</code>. Todavía puede no haber un archivo cargado.</p>`:'<p class="empty">Todavía no hay resultados cargados.</p>';return}
 if(!j.eleccion_id){el.innerHTML='<p class="empty">Todavía no hay resultados cargados. Aparecen acá apenas los publique la fuente oficial.</p>';return}
 if(j.eleccion_id!==e.id){el.innerHTML='<p class="empty">Todavía no hay resultados cargados de esta elección (el archivo guardado es de otra).</p>';return}
 const t=Date.parse(j.actualizado),m=j.mesas||{},tot=+m.total,esc_=+m.escrutadas,mOk=tot>0&&esc_>=0&&esc_<=tot,def=j.tipo==='definitivo',hs=E.hist[e.id],cats=j.categorias||[];
 let h=`<p><span class="el-st on">${def?'Escrutinio definitivo':'Escrutinio provisorio'}</span> ${def?'':'<span class="note">Sin valor legal: el escrutinio definitivo lo hace la Justicia Electoral.</span>'}</p>`;
 if(!demo)h+=`<p class="el-fr" id="elfr" role="status"></p>${j.fuente&&j.fuente.nombre?`<p class="note">Fuente: ${enlace(j.fuente.url,j.fuente.nombre)}.</p>`:''}`;
 if(!demo&&st==='jornada'&&(isNaN(t)||Date.now()-t>15*6e4))h+=`<p class="warn" role="status"><b>Estos datos pueden estar atrasados.</b> ${isNaN(t)?'El archivo no informa cuándo se actualizó.':'No se actualizan desde hace más de 15 minutos.'} Puede ser que la fuente no haya publicado nada nuevo o que el recolector esté demorado: mirá el sitio oficial.</p>`;
 (Array.isArray(j.avisos)?j.avisos:[]).slice(0,6).forEach(a=>{h+=`<p class="warn" role="status"><b>Control de coherencia:</b> ${esc(a)}</p>`});
 if(m.total!=null)h+=mOk?`<div class="el-card"><div class="el-row"><span><b>Mesas escrutadas</b></span><span><b>${pc(esc_,tot)}%</b> · ${num(esc_)} de ${num(tot)}</span></div><div class="el-prog"><i style="width:${Math.min(100,esc_/tot*100).toFixed(1)}%"></i></div>${esc_<tot?`<p class="note">Falta contar el ${pc(tot-esc_,tot)}% de las mesas: el resultado puede cambiar. Esto no es una proyección.</p>`:''}`+(()=>{const r=mOk&&esc_<tot?ritmo(hs):null;if(!r||!(r.xMin>0))return'';const eta=(tot-esc_)/r.xMin;return eta<1440?`<p class="note">Ritmo de los últimos ${r.dt} min: ${r.xMin.toLocaleString('es-AR',{maximumFractionDigits:1})} mesas por minuto. Si se mantiene, el conteo completo llegaría en unos ${mins(eta)}. Es orientativo: el ritmo suele bajar al final.</p>`:''})()+`</div>`:`<p class="warn" role="alert">Dato inconsistente en las mesas escrutadas (${esc(m.escrutadas)} de ${esc(m.total)}).</p>`;
 if(j.participacion_pct!=null&&+j.participacion_pct>=0&&+j.participacion_pct<=100)h+=`<p>Participación informada: <b>${dos(j.participacion_pct)}%</b></p>`;
 const c0=cats.find(c=>top2(c).length>1),l0=top2(c0);
 if(c0&&mOk&&esc_>0&&esc_<tot&&+j.votantes>0){const marg=l0[0].v-l0[1].v,pend=Math.round((tot-esc_)*(+j.votantes/esc_));h+=`<div class="el-card"><p style="margin:0"><b>Votos que faltan contar:</b> unos ${num(pend)} (estimación con el promedio de votantes por mesa).</p><p class="note">La diferencia actual entre el primero y el segundo (${num(marg)} votos) equivale al ${pc(marg,pend)}% de esa cantidad. Las mesas que faltan pueden ser distintas de las ya contadas (otras zonas), así que esto no es una proyección.</p></div>`}
 h+=evolSVG(hs,c0);
 h+=cats.map(c=>catHTML(c,m)).join('')||'<p class="empty">El archivo no trae categorías todavía.</p>';
 el.innerHTML=h;frescura(e,st,demo)}

async function arrancarRes(e,st,demo){
 await traerRes(e);pintarRes(e,st,demo);
 if(demo)return;
 clearInterval(E.timer);clearInterval(E.tick);
 E.tick=setInterval(()=>{if(!document.getElementById('elres')){clearInterval(E.tick);return}frescura(e,st,demo)},1000);
 E.timer=setInterval(async()=>{if(!document.getElementById('elres')){clearInterval(E.timer);clearInterval(E.tick);return}await traerRes(e);pintarRes(e,st,demo)},CADA)}

async function pintar(id){
 const box=document.getElementById('elapp');if(!box)return;
 clearInterval(E.timer);clearInterval(E.tick);clearInterval(E.timerN);
 const demo=id==='demo',simu=id==='simulacro';let c;
 if(demo||simu){const r=await cargar(simu?'simulacro':true);c=r.cfg;if(!c){box.innerHTML=`<p class="warn" role="alert">No se pudo leer <code>data/elecciones_${simu?'simulacro':'demo'}.json</code> (${esc(r.err)}). ¿Lo subiste a la carpeta data?</p>`;return}}
 else{if(!E.cfg){const r=await cargar(false);E.cfg=r.cfg;E.err=r.err}c=E.cfg;
  if(!c){box.innerHTML=`<p class="warn" role="alert">No se pudo leer <code>data/elecciones.json</code> (${esc(E.err)}). Revisá que el archivo exista en la carpeta data y que no tenga errores de comas o comillas.</p>`;return}}
 if(!document.getElementById('elapp'))return;
 document.title='NEWAR — Elecciones';
 const hoy=hoyAR(),lista=c.elecciones.filter(e=>e&&e.id).map(e=>({e,st:estado(e,hoy)}));
 const sub=['','proximas','candidatos','resultados','noticias','escenarios'].includes(id)?(id||'proximas'):null;
 const sel=(demo||simu)?lista[0]:(sub?null:lista.find(x=>x.e.id===id));
 const cablear=(l)=>l.forEach((x,k)=>{const q=document.getElementById('elq'+k);if(q)q.oninput=()=>{document.getElementById('elcl'+k).innerHTML=listaCand(x.e.candidatos,q.value)}});
 if(sel){box.innerHTML=pastillas('',demo,simu)+detalle(sel.e,sel.st,demo);
  const q=document.getElementById('elq');if(q)q.oninput=()=>{document.getElementById('elcl').innerHTML=listaCand(sel.e.candidatos,q.value)};
  if(sel.st==='jornada'||sel.st==='post')arrancarRes(sel.e,sel.st,demo)}
 else if(sub){
  const v=vigentes(lista);
  if(sub==='proximas')await traerNot();
  box.innerHTML=pastillas(sub)+(sub==='proximas'?proximasHTML(lista,c.hitos):sub==='candidatos'?candidatosHTML(lista):sub==='noticias'?noticiasHTML():sub==='escenarios'?escenariosHTML():resultadosHTML(lista));
  if(sub==='noticias'){await traerNot();pintarNot();clearInterval(E.timerN);E.timerN=setInterval(async()=>{if(!document.getElementById('elnot')){clearInterval(E.timerN);return}await traerNot();pintarNot()},60000)}
  if(sub==='escenarios')wireEscenarios();
  if(sub==='candidatos')cablear(v);
  if(sub==='resultados'){const a=v.filter(x=>x.st==='jornada'||x.st==='post');if(a.length===1)arrancarRes(a[0].e,a[0].st,false)}}
 else box.innerHTML=pastillas('proximas')+`<p class="warn" role="status">No existe una elección con el código «${esc(id)}».</p>`+proximasHTML(lista,c.hitos)}

V.elecciones=id=>{setTimeout(()=>pintar(id||''),0);return'<h2 class="sec">Elecciones</h2><div id="elapp"><p class="empty" role="status" aria-busy="true">Cargando…</p></div>'};
NEEDS.elecciones=['pol','men','fidx','obr','sck','of','odd','ev','elnot','en'];

/* La pestaña «Elecciones» está siempre visible */
function refrescarNav(){
 const t=document.getElementById('tabs');if(!t||!t.children.length||typeof navTabs!=='function')return;
 const k=(location.hash.replace(/^#\/?/,'')||'inicio').split('/')[0];
 t.innerHTML=navTabs(k==='persona'?'personas':k==='tema'?'temas':k==='palabra'?'palabras':k)}
if(!TABS.some(t=>t[0]==='elecciones'))TABS.splice(Math.min(2,TABS.length),0,['elecciones','Elecciones']);
try{if(!TGRP[0][1].includes('elecciones'))TGRP[0][1].push('elecciones')}catch(_){}
setTimeout(refrescarNav,0);
cargar(false).then(r=>{E.cfg=r.cfg;E.err=r.err});

window.NEWAR_ELECCIONES={estado,hoyAR};
})();
