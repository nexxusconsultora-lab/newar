/* ===== NEWAR · Briefing v2 (incluido en el index, no depende de briefing.js) ===== */
/* ===== NEWAR · Briefing de noticias e inteligencia temporal (6 horas y multi-ventana) =====
   Pestaña «Briefing»: consolida últimas 6 h, 12 h, 24 h, 48 h, 7 días o rango personalizado.
   Separa modo de referencia: «Último corte recolectado» vs «Tiempo real ahora».
   Agrupa notas repetidas preservando todas las fuentes, titulares y horarios en America/Argentina/Salta.
   Cubre las 13 categorías temáticas obligatorias e indica explícitamente cuando un dominio no tuvo novedades. */
(()=>{
if(typeof V==='undefined'||typeof TABS==='undefined')return;
const H=36e5,LS='newar_briefing_abiertas';
const esc2=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fo=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const MQC={};const mq=q=>{q=String(q||'');if(MQC[q])return MQC[q];const f=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),re=w=>new RegExp('(^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z0-9])'),inc=[],exc=[];(q.match(/-?"[^"]*"|\S+/g)||[]).forEach(t=>{const neg=t.length>1&&t[0]==='-';if(neg)t=t.slice(1);const fr=/^".*"$/.test(t);t=f(t.replace(/"/g,'')).trim();if(!t)return;const alts=(!fr&&t.includes('|'))?t.split('|').filter(Boolean):[t];(neg?exc:inc).push(alts.map(w=>(fr||w.length>3)?{s:w}:{r:re(w)}))});const ok=(h,a)=>a.some(w=>w.s!==undefined?h.includes(w.s):w.r.test(h));return MQC[q]=txt=>{const h=f(txt);return inc.every(a=>ok(h,a))&&!exc.some(a=>ok(h,a))}};
const safe=u=>/^https?:\/\//i.test(u||'')?u:'#';
const nf=n=>Number(n).toLocaleString('es-AR');
const cut=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+'…':s};
const medio=n=>(typeof medioNombre==='function'?medioNombre(n.source||n.medio||n.fuente):String(n.source||n.medio||n.fuente||'').split(' - ')[0].trim())||'sin medio';
const sinMedio=n=>(typeof tituloSinMedio==='function'?tituloSinMedio(n):String(n.title||n.titulo||''));
const dlt=(v,p)=>{const d=v-p;return d===0?'<span class="dl">=</span>':`<span class="dl ${d>0?'up':'dn'}" title="Frente a la ventana anterior de igual duración: ${p}">${d>0?'▲':'▼'} ${Math.abs(d)}</span>`};
const fh=ts=>{const T=window.NewarTemporalCore;if(T&&T.formatSalta)return T.formatSalta(ts);const d=ts?new Date(ts):null;return d&&!isNaN(d)?d.toLocaleString('es-AR',{timeZone:'America/Argentina/Salta',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}):'Fecha no disponible'};
const hace=(ts,ref)=>{if(!ts||!ref)return'Fecha no disponible';const m=Math.max(0,Math.round((ref-ts)/6e4));return m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'hace '+Math.round(m/1440)+' d'};

/* ---------- Registro local de notas abiertas ---------- */
const lsGet=()=>{try{return JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){return{}}};
const lsSet=o=>{try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}};
let LK=null;
const linkMap=()=>{const n=(S.news||[]).length;if(LK&&LK.n===n)return LK.m;const m=new Map();(S.news||[]).forEach(x=>{if(x&&x.link)m.set(x.link,x)});LK={n,m};return m};
const reg=e=>{if(e.type==='auxclick'&&e.button!==1)return;const a=e.target&&e.target.closest&&e.target.closest('a[href^="http"]');if(!a)return;
 const x=linkMap().get(a.href)||linkMap().get(a.getAttribute('href'));if(!x)return;
 const o=lsGet(),k=x.id||a.href;const r=o[k]||{n:0};r.n++;r.t=Date.now();r.h=a.href;r.s=cut(sinMedio(x),140);r.m=medio(x);o[k]=r;
 const ks=Object.keys(o);if(ks.length>300){ks.sort((p,q)=>o[p].t-o[q].t).slice(0,ks.length-300).forEach(z=>delete o[z])}lsSet(o)};
document.addEventListener('click',reg,true);document.addEventListener('auxclick',reg,true);

/* ---------- Clasificación temática base ---------- */
const TEMAS=[
 ['Política y gobierno',/\b(gobiern\w*|gobernador\w*|president\w*|ministr\w*|gabinete|decreto|dnu|senad\w*|diputad\w*|congreso|legislatur\w*|concej\w*|intendent\w*|elecci\w*|candidat\w*|oficialismo|oposicion|casa rosada|milei|saenz|kicillof|bullrich|macri|kirchner\w*|libertarios?|peronis\w*|pj|lealtad|alianza|reforma|veto|ley|leyes|boleta|diplomatic\w*|embajad\w*)\b/],
 ['Sociedad y religión',/\b(papa (leon|francisco)|el papa|leon xiv|vaticano|misa|iglesia|obispos?|cardenal\w*|cottolengo|fieles|monsenor|catolic\w+|religios\w+|pontifice|peregrin\w+)\b/],
 ['Internacional',/\b(trump|eeuu|ee uu|estados unidos|brasil|chile|bolivia|venezuela|ucrania|rusia|china|israel|gaza|iran|espana|europa|francia|italia|alemania|mexico|peru|colombia|paraguay|uruguay|japon|reino unido|papa|vaticano|onu|otan|zelenski|putin|sanciones)\b/],
 ['Justicia',/\b(juez\w*|jueza\w*|fiscal\w*|corte suprema|justicia|juicio|imputad\w+|procesad\w+|sentencia|fallo|camarista\w*|tribunal\w*|causa|condena\w*|cuadernos|lijo|mpf)\b/],
 ['Economía',/\b(inflacion|dolar\w*|cepo|economi\w*|presupuesto|deuda|salari\w*|paritaria\w*|jubilacion\w*|tarifa\w*|impuest\w*|aranceles?|banco central|bcra|riesgo pais|bonos?|fmi|exportacion\w*|importacion\w*|precios?|mercados?|pbi|desempleo|empleo|pobreza|rigi|inversion\w*|ventas|costo de vida|arba)\b/],
 ['Seguridad',/\b(policia\w*|crimen\w*|homicidio\w*|robo\w*|narco\w*|asesinat\w*|detenid\w*|detuvieron|operativo|seguridad|balacera|ataque|muerto\w*|tragedia|avalancha|incendio)\b/],
 ['Clima y servicios',/\b(alerta (amarilla|naranja|roja)|tormentas?|temporal(es)?|lluvias? (intensas?|fuertes?)|vientos? fuertes?|ola de calor|granizo|inundaci\w+|paros?|subtes?|premetro|aeroparque|ezeiza|vuelos?|colectivos?|trenes?|cortes? de (luz|agua|ruta|energia)|transporte|servicio meteorologico|smn)\b/],
 ['Salud y educación',/\b(salud|hospital\w*|vacun\w*|dengue|universidad\w*|docentes?|escuela\w*|educacion|alumnos?|cirujano|cancer|operacion)\b/]
];
const NOPOL=new RegExp(String.raw`\b(futbol\w*|futbolistas?|gol|goles|goleada|hat trick|arquer[oa]s?|delanter[oa]s?|volantes?|defensores?|entrenador(es)?|director(es)? tecnic[oa]s?|tecnic[oa] de|jugador(es)?|campeon(es|a|as)?|subcampeon\w*|supercampeon\w*|clasico|minuto a minuto|donde ver|donde seguir|formaciones|por tv|primera division|primera nacional|liga profesional|copa argentina|supercopa|conmebol|turismo carretera|baja 1000|mundial gold|mundial de boxeo|argentino m-?\d+|pausa de hidratacion|entradas (en|del|para el) mundial|golead\w+|universidad de chile|colo colo|penarol|corinthians|fluminense|cruzeiro|atletico mineiro|chivas|cruz azul|vasco da gama|sueno de ascenso|lpf|campeonato|fecha fifa|coachella|lollapalooza|cine|copa del mundo|copa libertadores|copa sudamericana|libertadores|sudamericana|champions|premier league|la liga|serie a|bundesliga|mundial de clubes|eliminatorias|nations league|nations championship|torneo|boca(?! de urna)|(argentina|uruguay|brasil|chile|paraguay|colombia|ecuador|peru|bolivia|venezuela|espana|francia|italia|alemania|inglaterra|costa rica) (vs\.?|contra|ante) [a-z]+|river|racing|san lorenzo|velez|newell\w*|rosario central|central cordoba|lanus|banfield|gimnasia|godoy cruz|tristan suarez|defensa y justicia|argentinos juniors|aldosivi|riestra|atletico tucuman|juventud antoniana|independiente rivadavia|real madrid|manchester (united|city)|liverpool|chelsea|tottenham|psg|bayern|juventus|palmeiras|flamengo|seleccion(es)?|albiceleste|scaloni|messi|dibu|mbappe|haaland|pochettino|tuchel|amistosos?|los pumas|las leonas|los leones|rugby|basquet|voley|hockey|handball|golf|padel|tenis|atp|wta|roland garros|wimbledon|atletismo|ciclismo|natacion|boxeo|ufc|mma|nba|nfl|mlb|automovilismo|formula 1|f1|motogp|wrc|rally|lando norris|verstappen|colapinto|pilotos? de (f1|formula|moto|rally|carrera\w*)|deportes?|deportiv\w+|deportistas?|quini|farandula|famos[oa]s?|actriz|actrices|cantantes?|recital(es)?|concierto|latin grammys?|grammys?|oscars?|emmys?|festival(es)? (internacional de|de (cine|musica|danza|teatro|jazz|folklore|cosquin))|pelicula|estreno|netflix|reality|gran hermano|bailando|masterchef|pampita|horoscopo|receta\w*|feria del libro|shows?(?! (politic|mediatic))|actor(es)?(?! (politic|social|clave|principal|relevante)))\b`);
const DEP_AMB=new RegExp(String.raw`\b(talleres|belgrano|independiente|estudiantes|instituto|tigre|sarmiento|platense|huracan|barracas|colon|union|atletico|defensa|juventud)\b`);
const DEP_CTX=new RegExp(String.raw`\b(supercopa|final(es)?|campeon\w*|titulo|consagracion|dt|plantel|cuerpo tecnico|pretemporada|refuerzos?|mercado de pases|pases|hinchas?|partido|partidos|cancha|estadio|ascenso|descenso|vacaciones|goleador|festejos?|bono|octavos|cuartos|semifinal\w*|clasico|reducido|rival|jugar|jugaron|jugo|gano|perdio|empato|derrota|victoria|gol|goles|copa|torneo|liga|mercado|ascenso|goleado|goleados|derrota|hazana|arbitr\w+|indisciplina|entrenamiento\w*)\b`);
const DEP_FUENTE=new RegExp(String.raw`(\bole\b|tyc sports|espn|doble amarilla|bolavip|\bdepor\b|mundo deportivo|ovacion|diario deportivo)`);
const DEP_NO=new RegExp(String.raw`\b(papa|leon xiv|milei|gobierno|elecciones|congreso|senado|diputados|justicia)\b`);
const PRON=new RegExp(String.raw`(pronostico del (tiempo|clima)|^clima (hoy )?en |^clima hoy|como estara (el )?(tiempo|clima)|temperaturas? (maxima|minima)s?|probabilidad de lluvias?|conoce el pronostico|prevision meteorologica|prediccion del clima|conoce el clima|^clima:)`);
const esDep=(t,m)=>{const f=fo(t);return NOPOL.test(f)||(DEP_AMB.test(f)&&DEP_CTX.test(f))||(DEP_FUENTE.test(fo(m||''))&&!DEP_NO.test(f))};
const temaDe=(t,m)=>{const f=fo(t);if(esDep(t,m))return'Deportes y espectáculos';if(PRON.test(f))return'Pronóstico del tiempo';for(const[n,rx]of TEMAS)if(rx.test(f))return n;return'Otros'};
const BAJO=c=>c.tema==='Deportes y espectáculos'||c.tema==='Pronóstico del tiempo';

const FIG=[['Javier Milei',/\bmilei\b/,/karina milei/g],['Karina Milei',/\bkarina milei\b/],['Luis Caputo',/\bcaputo\b/,/santiago caputo/g],['Santiago Caputo',/\bsantiago caputo\b/],
 ['Patricia Bullrich',/\bbullrich\b/],['Victoria Villarruel',/\bvillarruel\b/],['Axel Kicillof',/\bkicillof\b/],['Mauricio Macri',/\bmacri\b/,/jorge macri/g],['Jorge Macri',/\bjorge macri\b/],
 ['Cristina Kirchner',/\bcristina\b.{0,25}\bkirchner\b|\bcfk\b/],['Máximo Kirchner',/\bmaximo kirchner\b/],['Sergio Massa',/\bmassa\b/],['Martín Menem',/\bmenem\b/],['Diego Santilli',/\bsantilli\b/],
 ['Manuel Adorni',/\badorni\b/],['Federico Sturzenegger',/\bsturzenegger\b/],['Sandra Pettovello',/\bpettovello\b/],['Gustavo Sáenz',/\bsaenz\b/],['Martín Llaryora',/\bllaryora\b/],['Maximiliano Pullaro',/\bpullaro\b/],
 ['Raúl Jalil',/\bjalil\b/],['Carlos Sadir',/\bsadir\b/],['Rogelio Frigerio',/\bfrigerio\b/],['Donald Trump',/\btrump\b/],['Ricardo Lorenzetti',/\blorenzetti\b/]];
const figs=t=>{const f=' '+fo(t).replace(/[^a-z0-9 ]+/g,' ')+' ';const o=[];FIG.forEach(([n,rx,ex])=>{const g=ex?f.replace(ex,' '):f;if(rx.test(g))o.push(n)});return o};
const perId=l=>{try{const k=fo(l);const p=(personas||[]).find(x=>fo(x.nombre)===k);return p?p.id:''}catch(e){return''}};

/* ---------- Agrupamiento deduplicado de historias ---------- */
const STOP=new Set('para como pero este esta estos estas esos esas sobre entre desde hasta tras ante donde cuando quien cual sino tambien ahora hoy ayer nuevo nueva primer primera segundo anos ano dias dia mas muy casi todo toda todos todas luego aunque porque segun contra cada otro otra otros otras tiene tienen hacer hizo hace fue fueron sera seran puede pueden quedo dijo dice dicen'.split(' '));
const toks=t=>{const w=fo(t).replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(x=>x.length>=4&&!STOP.has(x));return new Set(w)};
const jac=(a,b)=>{let i=0;a.forEach(x=>{if(b.has(x))i++});return i?i/(a.size+b.size-i):0};
function agrupa(items,TH){TH=TH||.3;
 const T=window.NewarTemporalCore;
 const cl=[],ix=new Map(),ord=items.slice().sort((a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'asc',{getMs:x=>x.ts}):((a.ts||0)-(b.ts||0)));
 ord.forEach(it=>{
  const Tk=toks(it.t);let best=null,bj=0;
  if(Tk.size>=3){const cand=new Map();Tk.forEach(w=>(ix.get(w)||[]).forEach(c=>cand.set(c,(cand.get(c)||0)+1)));
   cand.forEach((sh,c)=>{if(sh<3&&!(sh>=2&&Tk.size<=4))return;if(it.ts&&c.last&&it.ts-c.last>72*H)return;const j=jac(Tk,c.T);if(j>=TH&&j>bj){bj=j;best=c}})}
  if(best){best.items.push(it);if(it.ts)best.last=Math.max(best.last||0,it.ts);if(it.ts)best.first=Math.min(best.first||it.ts,it.ts);best.med.add(it.mn);if(it.cat==='Nacional')best.nac++;else if(it.cat==='Provincial')best.sal++}
  else{const c={T:Tk,items:[it],last:it.ts||null,first:it.ts||null,med:new Set([it.mn]),nac:it.cat==='Nacional'?1:0,sal:it.cat==='Provincial'?1:0};cl.push(c);Tk.forEach(w=>{if(!ix.has(w))ix.set(w,[]);ix.get(w).push(c)})}
 });
 cl.forEach(c=>{
  let rep=c.items[0];if(c.items.length>1&&c.items.length<=14){let bs=-1;c.items.forEach(a=>{const ta=toks(a.t);let s=0;c.items.forEach(b=>{if(a!==b)s+=jac(ta,toks(b.t))});if(s>bs){bs=s;rep=a}})}
  c.rep=rep;c.tema=temaDe(c.rep.t,c.rep.mn);c.n=c.items.length;c.m=c.med.size;
 });
 return cl;
}

/* ---------- Datos de la ventana con sistema temporal compartido ---------- */
const LSV='newar_briefing_visto';let VISTO0=0;try{VISTO0=+localStorage.getItem(LSV)||0}catch(e){}
const ST={win:'6h',h:6,refMode:'dataset',customFrom:'',customTo:'',amb:'',tema:'',dom:'',per:'',q:'',deportes:0,ord:'rec',med:'',multi:0,cruce:0,pag:30};
const WIN_HOURS={'6h':6,'12h':12,'24h':24,'48h':48,'7d':168};
const filtra=c=>(!ST.tema||c.tema===ST.tema)&&(!ST.dom||(c.dominios&&c.dominios.includes(ST.dom)))&&(!ST.per||c.pers.includes(ST.per))&&(!ST.q||c.items.some(x=>mq(ST.q)(x.t)));
let CACHE=null;

function allSourceRecords(){
 const out=[];
 (S.news||[]).forEach(n=>{if(n&&n.id)out.push(Object.assign({},n,{_kind:'prensa'}))});
 ((S.of&&S.of.items)||[]).forEach((o,i)=>{if(o&&(o.titulo||o.title))out.push({id:'of-'+(o.id||i),title:(o.titulo||'')+(o.resumen?' — '+o.resumen:''),source:o.organismo||o.fuente||'Boletín / Oficial',link:o.url||o.link||'',category:'Provincial',published_iso:o.fecha_publicacion||null,collected_at:o.first_seen||null,_kind:'oficial',jurisdiccion:o.jurisdiccion||''})});
 ((S.elnot&&S.elnot.noticias)||[]).forEach((e,i)=>{if(e&&e.titulo)out.push({id:'el-'+(e.url||i),title:e.titulo,source:e.fuente||'Prensa electoral',link:e.url||'',category:e.nivel==='salta'?'Provincial':'Nacional',published_iso:e.fecha||null,collected_at:e.collected_at||null,_kind:'electoral'})});
 return out;
}

function base(){
 const T=window.NewarTemporalCore;
 const raw=allSourceRecords();
 const horas=ST.win==='custom'?Math.max(1,Math.round(((Date.parse(ST.customTo)||Date.now())-(Date.parse(ST.customFrom)||(Date.now()-6*H)))/H)):(WIN_HOURS[ST.win]||ST.h||6);
 ST.h=horas;
 if(T&&typeof T.resolveReferencePoint==='function'){
  const ref=T.resolveReferencePoint(raw,{refMode:ST.refMode,nowMs:Date.now()});
  return{tmax:ref.anchorMs,ref,raw,horas};
 }
 const ahora=Date.now();let tmax=0;
 raw.forEach(n=>{const ts=Date.parse(n.published_iso||'')||0;if(ts>tmax&&ts<=ahora+H)tmax=ts});
 return{tmax:tmax||ahora,ref:{refMode:'dataset',anchorMs:tmax||ahora,hoursBehindRealtime:0},raw,horas};
}

function calcula(){
 const T=window.NewarTemporalCore;
 const{tmax,ref,raw,horas}=base();
 const key=[raw.length,ST.win,ST.refMode,ST.customFrom,ST.customTo,ST.amb,tmax].join('|');
 if(CACHE&&CACHE.key===key)return CACHE;

 const ambFilter=raw.filter(n=>{
  if(!n||!n.id)return false;
  if(/ - temas - /i.test(n.title||''))return false;
  if(ST.amb==='sal'&&n.category!=='Provincial')return false;
  if(ST.amb==='nac'&&n.category!=='Nacional')return false;
  return true;
 });

 const seen=new Set(),dedupAmb=[];
 const ex={dup:0,pag:0,oldCapturedLate:0,noPublishedDate:0};
 ambFilter.forEach(n=>{
  if(seen.has(n.id)){ex.dup++;return}
  seen.add(n.id);
  dedupAmb.push(n);
 });

 let ini=tmax-horas*H,endMs=tmax,itemsRaw=[];
 if(T&&typeof T.filterByWindow==='function'){
  const fw=T.filterByWindow(dedupAmb,{windowId:ST.win==='custom'?'custom':ST.win,customFrom:ST.customFrom,customTo:ST.customTo,refMode:ST.refMode,nowMs:Date.now(),sortOrder:'chronological_desc'});
  itemsRaw=fw.items;
  ini=fw.startMs!=null?fw.startMs:(tmax-horas*H);
  endMs=fw.endMs!=null?fw.endMs:tmax;
  ex.oldCapturedLate=fw.excludedOldCapturedLate||0;
  ex.noPublishedDate=fw.excludedNoPublishedDate||0;
 }else{
  itemsRaw=dedupAmb.filter(n=>{const ts=Date.parse(n.published_iso||n.collected_at)||0;return ts>=ini&&ts<=endMs});
 }

 const items=itemsRaw.map(n=>{
  const ts=(n._ts&&n._ts.primary_ms)||Date.parse(n.published_iso||n.collected_at)||0;
  return{n,t:sinMedio(n),ts,mn:medio(n),cat:n.category||'Provincial',link:n.link,kind:n._kind||'prensa'};
 });

 const pm=new Map();try{if(typeof newsMen==='function')newsMen().forEach(m=>{if(!m.link)return;if(!pm.has(m.link))pm.set(m.link,new Set());pm.get(m.link).add(m._pid)})}catch(e){}
 const cl=agrupa(items);
 const abiertas=lsGet();
 const AREA={'Educación':'Salud y educación','Salud':'Salud y educación','Justicia':'Justicia','Economía':'Economía','Internacional':'Internacional'};
 const personasDe=c=>{
  const cnt=new Map(),lab=new Map();c.items.forEach(x=>{const un=new Map();(pm.get(x.link)||[]).forEach(p=>{const q=(typeof byId!=='undefined')&&byId[p];if(q)un.set(fo(q.nombre),q.nombre)});figs(x.t).forEach(l=>un.set(fo(l),l));un.forEach((l,k)=>{cnt.set(k,(cnt.get(k)||0)+1);lab.set(k,l)})});
  const enRep=new Set();(pm.get(c.rep.link)||[]).forEach(p=>{const q=(typeof byId!=='undefined')&&byId[p];if(q)enRep.add(fo(q.nombre))});figs(c.rep.t).forEach(l=>enRep.add(fo(l)));
  return [...cnt.entries()].filter(([k,v])=>enRep.has(k)||v>=2||c.items.length===1).sort((a,b)=>b[1]-a[1]).map(([k])=>lab.get(k));
 };
 const tema=c=>{if(c.tema==='Otros'){const a=AREA[(c.rep.n||{}).area];if(a)c.tema=a}};

 // Ventana anterior equivalente
 const dur=Math.max(H,endMs-ini),prevItems=[];
 dedupAmb.forEach(n=>{
  const tObj=T&&T.extractTimestamps?T.extractTimestamps(n):null;
  const ts=tObj?tObj.primary_ms:(Date.parse(n.published_iso||n.collected_at)||0);
  if(!ts||ts<ini-dur||ts>=ini)return;
  prevItems.push({n,t:sinMedio(n),ts,mn:medio(n),cat:n.category||'Provincial',link:n.link});
 });
 const prev={n:prevItems.length,ok:prevItems.length>=Math.max(10,items.length*0.25),tema:{},pers:{}};
 agrupa(prevItems).forEach(c=>{tema(c);prev.tema[c.tema]=(prev.tema[c.tema]||0)+c.n;personasDe(c).forEach(l=>{prev.pers[l]=(prev.pers[l]||0)+c.n})});

 cl.forEach(c=>{
  tema(c);c.pers=personasDe(c);
  c.cruce=c.nac>0&&c.sal>0;
  c.dominios=(T&&T.classifyBriefingDomains)?T.classifyBriefingDomains(c.rep.n):['argentina'];
  const pol=['Política y gobierno','Economía','Justicia','Seguridad','Internacional','Salud y educación','Sociedad y religión','Clima y servicios'].includes(c.tema);
  const frescura=Math.max(0,1-(endMs-c.last)/dur);
  c.puntos={cobertura:Math.min(10,c.m*2),personas:Math.min(4,c.pers.length*1.5),tema:pol?3:(BAJO(c)?-6:0),alcance:c.cruce?2:0,fresca:+(frescura*2).toFixed(1)};
  c.score=Object.values(c.puntos).reduce((a,b)=>a+b,0);
  c.abierta=c.items.reduce((a,x)=>a+((abiertas[x.n.id]||{}).n||0),0);
  c.isOficial=c.items.some(x=>x.kind==='oficial'||x.kind==='electoral');
 });

 const cats=(T&&T.BRIEFING_CATEGORIES)?T.BRIEFING_CATEGORIES:[];
 const porDominio=cats.map(cat=>({
  id:cat.id,
  label:cat.label,
  clusters:cl.filter(c=>!BAJO(c)&&c.dominios.includes(cat.id)).sort((a,b)=>b.last-a.last||b.score-a.score)
 }));

 CACHE={key,tmax:endMs,ini,horas,ref,items,cl,pm,prev,ex,porDominio,total:raw.length};
 return CACHE;
}

/* ---------- Estilos ---------- */
const CSS=`.brf{--bl:var(--line,#D4DCE6)}.brf *{box-sizing:border-box}
.brf .tb{display:flex;flex-wrap:wrap;gap:.5rem .7rem;align-items:center;margin:.6rem 0 1rem}.brf .seg{display:inline-flex;flex-wrap:wrap;border:1px solid var(--bl);border-radius:10px;overflow:hidden}.brf .seg button{border:0;border-right:1px solid var(--bl);background:var(--raised);color:var(--ink);padding:.4rem .7rem;font:inherit;cursor:pointer;min-height:2.2rem}.brf .seg button:last-child{border-right:0}.brf .seg button[aria-pressed=true]{background:var(--clay);color:var(--onclay,#17191D);font-weight:700}
.brf .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:.6rem;margin:.4rem 0 1.2rem}.brf .kp div{border:1px solid var(--bl);background:var(--raised);padding:.55rem .75rem;border-radius:12px}.brf .kp b{display:block;font-size:1.5rem;font-variant-numeric:tabular-nums;line-height:1.1}.brf .kp span{font-size:.72rem;letter-spacing:.06em;text-transform:uppercase;color:var(--soft)}
.brf h3.sh2{font-size:.8rem;letter-spacing:.12em;text-transform:uppercase;color:var(--soft);border-bottom:1px solid var(--bl);padding-bottom:.35rem;margin:1.6rem 0 .8rem}
.brf .lead{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));gap:.8rem}
.brf .domg{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:.75rem;margin:.5rem 0 1rem}
.brf .domc{border:1px solid var(--bl);background:var(--raised);padding:.7rem .85rem;border-radius:16px}.brf .domc h4{margin:0 0 .35rem;font-size:.9rem;display:flex;justify-content:space-between;align-items:center}.brf .domc ul{margin:0;padding-left:1rem;font-size:.84rem}.brf .domc li{margin:.25rem 0}
.brf .st{border:1px solid var(--bl);background:var(--raised);padding:.8rem .95rem;position:relative;display:flex;flex-direction:column;gap:.45rem;border-radius:16px}.brf .st.p1{border-left:4px solid var(--clay)}
.brf .st .rk{position:absolute;top:.5rem;right:.7rem;font-size:1.6rem;font-weight:700;color:var(--bl);font-variant-numeric:tabular-nums;line-height:1}
.brf .st h4{margin:0;padding-right:2rem;font-size:1.02rem;line-height:1.3;font-weight:600}.brf .st h4 a{color:inherit;text-decoration:none}.brf .st h4 a:hover{text-decoration:underline}
.brf .meta{font-size:.78rem;color:var(--soft);display:flex;flex-wrap:wrap;gap:.2rem .7rem}.brf .tg{display:inline-block;font-size:.7rem;font-weight:600;padding:.05rem .5rem;border:1px solid currentColor;border-radius:99px;margin-right:.25rem;white-space:nowrap}
.brf .tg.sal{color:var(--pos,#1E6B47)}.brf .tg.nac{color:var(--indtx,var(--indigo,#142B49))}.brf .tg.cru{color:var(--claytx,var(--clay,#F36B21))}.brf .tg.tm{color:var(--soft)}
.brf details{font-size:.83rem}.brf details summary{cursor:pointer;color:var(--soft)}.brf details ul{margin:.3rem 0 0 1rem;padding:0}.brf details li{margin:.15rem 0}
.brf .why{font-size:.74rem;color:var(--soft)}
.brf .cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr));gap:1.2rem}
.brf table{width:100%;border-collapse:collapse;font-size:.86rem}.brf td,.brf th{padding:.4rem .4rem;border-bottom:1px solid var(--bl);text-align:left;vertical-align:top}.brf th{font-size:.7rem;letter-spacing:.06em;text-transform:uppercase;color:var(--soft);font-weight:600}.brf td.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.brf .bar{display:block;height:.5rem;background:var(--bl);margin-top:.25rem}.brf .bar i{display:block;height:100%;background:var(--clay)}
.brf .tw{overflow-x:auto}.brf .vac{padding:.9rem 1rem;border:1px dashed var(--soft);color:var(--soft);font-size:.9rem}
.brf a{color:var(--ink)}.brf button.cp{font:inherit;border:1px solid var(--ink);background:var(--raised);color:var(--ink);padding:.4rem .8rem;cursor:pointer;min-height:2.2rem}
.brf .nota{font-size:.8rem;color:var(--soft);margin:.5rem 0}.brf .chips{gap:.35rem;flex-wrap:wrap}.brf .chips button{font:inherit;font-size:.78rem;padding:.25rem .6rem;border:1px solid var(--line);background:var(--raised);color:var(--soft);cursor:pointer}.brf .chips button[aria-pressed=true]{color:var(--ink);border-color:var(--clay)}.brf td .pfb{font:inherit;font-size:.72rem;margin-right:.4rem;padding:.1rem .45rem;border:1px solid var(--line);background:var(--raised);color:var(--soft);cursor:pointer}.brf td .pfb[aria-pressed=true]{border-color:var(--clay);color:var(--ink)}.brf .bq{font:inherit;padding:.4rem .6rem;border:1px solid var(--line);background:var(--raised);color:var(--ink);min-height:2.2rem;min-width:12rem}
.brf .mli{list-style:none;margin:0;padding:0}.brf .mli li{border-top:1px solid var(--line);padding:.5rem 0}.brf .mli a{color:var(--ink);font-weight:600;text-decoration:none}.brf .mli a:hover{text-decoration:underline}.brf .mli .meta{display:flex;gap:.7rem;font-size:.76rem;color:var(--soft);margin-top:.15rem}.brf .rex{border-left:3px solid var(--clay);padding:.2rem 0 .2rem 1rem;margin:1rem 0}.brf .rex p{margin:.3rem 0;line-height:1.55}.brf .lg{display:inline-block;width:.7rem;height:.7rem;margin:0 .2rem 0 .6rem;vertical-align:-1px}.brf .tono{display:flex;height:.5rem;margin-top:.3rem;background:var(--line);max-width:100%}.brf .tono i{display:block;height:100%}
.brf .fx{list-style:none;border-bottom:1px solid var(--bl);padding:.6rem 0}.brf ol.fl{margin:0;padding:0}.brf .fxt a{font-weight:600}.brf .fxl{margin:.4rem 0;padding-left:1.1rem;font-size:.88rem}
.brf .xt{display:flex;flex-wrap:wrap;gap:.5rem .9rem;align-items:center;margin:.4rem 0 .8rem}.brf .xt select{max-width:100%;padding:.4rem .5rem;border:1px solid var(--bl);background:var(--raised);color:var(--ink);font:inherit}
.brf .more{display:block;margin:.9rem auto;padding:.55rem 1.4rem;border:1px solid var(--bl);background:var(--raised);color:var(--ink);font:inherit;cursor:pointer}.brf .more:hover{border-color:var(--clay)}
.brf .kp div[data-kp]{cursor:pointer}.brf .kp div[data-kp]:hover,.brf .kp div[data-kp]:focus-visible{border-color:var(--clay);outline:none}
.brf details.mt{margin:1.6rem 0;border:1px solid var(--bl);background:var(--raised);padding:.6rem .9rem}.brf details.mt summary{cursor:pointer;font-weight:700}
@media print{body *{visibility:hidden!important}#brf,#brf *{visibility:visible!important}#brf{position:absolute;left:0;top:0;width:100%}.brf .tb,.brf .chips,.brf .vbar{display:none!important}}`;
function css(){if(document.getElementById('brf-css'))return;const s=document.createElement('style');s.id='brf-css';s.textContent=CSS;document.head.appendChild(s)}

const seg=(k,opts)=>`<div class="seg" role="group" aria-label="${esc2(k)}">${opts.map(o=>`<button type="button" data-brf="${esc2(k)}:${esc2(o[0])}" aria-pressed="${String(ST[k])===String(o[0])}">${esc2(o[1])}</button>`).join('')}</div>`;
const tagCat=c=>c.isOficial?'<span class="tg cru">Oficial / Electoral</span>':(c.cruce?'<span class="tg cru">Nación + Salta</span>':c.sal?'<span class="tg sal">Salta</span>':'<span class="tg nac">Nación</span>');
function cardHist(c,i,ref,top){
 const pers=c.pers.slice(0,4).map(l=>{const id=perId(l);return id?`<a class="tg tm" href="#/persona/${encodeURIComponent(id)}">${esc2(l)}</a>`:`<a class="tg tm" href="#/conexiones/${encodeURIComponent(l)}" title="Ver conexiones">${esc2(l)}</a>`}).join('');
 const T=window.NewarTemporalCore;
 const src=c.items.slice().sort((a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'desc',{getMs:x=>x.ts}):((!a.ts&&b.ts)?1:(a.ts&&!b.ts)?-1:((b.ts||0)-(a.ts||0))));
 const ms=[...c.med];
 return `<article class="st${i===0&&top?' p1':''}">${top?`<span class="rk" aria-hidden="true">${i+1}</span>`:''}
 <div>${tagCat(c)}<span class="tg tm">${esc2(c.tema)}</span></div>
 <h4><a href="${esc2(safe(c.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(c.rep.t,170))}</a></h4>
 <div class="meta"><span><b>${c.m}</b> medio${c.m===1?'':'s'}</span><span>${c.n} nota${c.n===1?'':'s'}</span><span>Pub. (Salta): ${esc2(fh(c.last))} · ${hace(c.last,ref)}</span>${c.abierta?`<span>abierta ${c.abierta}×</span>`:''}</div>
 ${pers?`<div>${pers}</div>`:''}
 <details><summary>Todas las fuentes y horarios originales (${src.length})</summary><ul>${src.slice(0,15).map(x=>`<li><a href="${esc2(safe(x.link))}" target="_blank" rel="noopener noreferrer">${esc2(x.mn)}</a> <span class="why">· ${esc2(fh(x.ts))} — «${esc2(cut(x.t,110))}»</span></li>`).join('')}${src.length>15?`<li class="why">y ${src.length-15} más</li>`:''}</ul></details>
 ${top?`<div class="why">Criterio: cobertura ${c.puntos.cobertura}${c.puntos.personas?` · personas ${c.puntos.personas}`:''}${c.puntos.tema?` · tema ${c.puntos.tema>0?'+':''}${c.puntos.tema}`:''}${c.puntos.alcance?` · Nación y Salta +${c.puntos.alcance}`:''} · frescura ${c.puntos.fresca}</div>`:''}
 </article>`}

function resumenTexto(d){
 const L=['NEWAR · Briefing ('+ST.win+' · '+ST.refMode+') · '+fh(d.ini)+' a '+fh(d.tmax),''];
 L.push('PRINCIPALES HECHOS DETECTADOS');
 top(d).slice(0,6).forEach((c,i)=>L.push((i+1)+'. '+cut(c.rep.t,150)+' ('+c.m+' medio'+(c.m===1?'':'s')+' · '+fh(c.last)+')'));
 L.push('','COBERTURA POR 13 DOMINIOS');
 (d.porDominio||[]).forEach(dom=>L.push('- '+dom.label+': '+(dom.clusters.length?dom.clusters.length+' hecho(s) — '+cut(dom.clusters[0].rep.t,110):'Sin novedades verificadas en ese período')));
 L.push('','Aviso: agrupamiento automático deduplicado por fecha real de publicación en America/Argentina/Salta.');
 return L.join('\n')}
const top=d=>d.cl.filter(filtra).filter(c=>c.tema!=='Pronóstico del tiempo'&&(ST.deportes||c.tema!=='Deportes y espectáculos')).slice().sort((a,b)=>b.score-a.score||b.last-a.last).slice(0,9);
const cubiertas=d=>d.cl.filter(filtra).filter(c=>c.tema!=='Pronóstico del tiempo'&&(ST.deportes||c.tema!=='Deportes y espectáculos')).slice().sort((a,b)=>b.m-a.m||b.n-a.n||b.last-a.last);

const listaTodas=d=>{
 let l=d.cl.filter(filtra).filter(c=>ST.deportes||c.tema!=='Deportes y espectáculos');
 if(ST.med)l=l.filter(c=>c.med.has(ST.med));
 if(ST.multi)l=l.filter(c=>c.m>=2);
 if(ST.cruce)l=l.filter(c=>c.cruce);
 const o=ST.ord;
 const T=window.NewarTemporalCore;
 const cmpDesc=(a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'desc',{getMs:x=>x.last}):((!a.last&&b.last)?1:(a.last&&!b.last)?-1:((b.last||0)-(a.last||0)));
 const cmpAsc=(a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'asc',{getMs:x=>x.last}):((!a.last&&b.last)?1:(a.last&&!b.last)?-1:((a.last||0)-(b.last||0)));
 return l.slice().sort(
  o==='asc'?(a,b)=>cmpAsc(a,b)||b.m-a.m
  :o==='cob'?(a,b)=>b.m-a.m||b.n-a.n||cmpDesc(a,b)
  :o==='imp'?(a,b)=>b.score-a.score||cmpDesc(a,b)
  :(a,b)=>cmpDesc(a,b)||b.m-a.m
 );
};
const filaHist=(c,ref)=>{
 const T=window.NewarTemporalCore;
 const src=c.items.slice().sort((a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'desc',{getMs:x=>x.ts}):((!a.ts&&b.ts)?1:(a.ts&&!b.ts)?-1:((b.ts||0)-(a.ts||0))));
 return`<li class="fx"><div class="fxt">${tagCat(c)}<span class="tg tm">${esc2(c.tema)}</span> <a href="${esc2(safe(c.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(c.rep.t,180))}</a></div>
 <div class="meta"><span><b>${c.m}</b> fuente${c.m===1?'':'s'}</span><span>${c.n} nota${c.n===1?'':'s'}</span><span>Pub. (Salta): ${esc2(fh(c.last))} (${hace(c.last,ref)})</span>${c.pers.length?`<span>${esc2(c.pers.slice(0,3).join(', '))}</span>`:''}</div>
 <details><summary>Trazabilidad: ${c.n} publicación${c.n===1?'':'es'} de ${c.m} fuente${c.m===1?'':'s'}</summary><ul class="fxl">${src.slice(0,40).map(x=>`<li><a href="${esc2(safe(x.link))}" target="_blank" rel="noopener noreferrer">${esc2(x.mn)}</a> <span class="why">· ${esc2(fh(x.ts))}</span>${x.t!==c.rep.t?`<div class="why">«${esc2(cut(x.t,150))}»</div>`:''}</li>`).join('')}${src.length>40?`<li class="why">y ${src.length-40} más</li>`:''}</ul></details></li>`};
const explorador=d=>{
 const l=listaTodas(d),ref=d.tmax,pag=Math.min(ST.pag,l.length),notas=l.reduce((a,c)=>a+c.n,0);
 const ocultas=ST.deportes?0:d.cl.filter(filtra).filter(c=>c.tema==='Deportes y espectáculos'&&(!ST.med||c.med.has(ST.med))&&(!ST.multi||c.m>=2)&&(!ST.cruce||c.cruce)).length;
 const medios=[...d.items.reduce((m,x)=>m.set(x.mn,(m.get(x.mn)||0)+1),new Map())].sort((a,b)=>b[1]-a[1]);
 return`<div class="xt">${seg('ord',[['rec','Más recientes'],['asc','Cronológico (antiguo → nuevo)'],['cob','Más cubiertas'],['imp','Importancia']])}<select data-brf-med aria-label="Filtrar por medio"><option value="">Todos los medios (${nf(medios.length)})</option>${medios.map(([k,v])=>`<option value="${esc2(k)}"${ST.med===k?' selected':''}>${esc2(cut(k,34))} (${nf(v)})</option>`).join('')}</select><label class="i" style="display:inline-flex;gap:.35rem;align-items:center;font-size:.85rem"><input type="checkbox" data-brf-multi ${ST.multi?'checked':''}> Solo con 2+ fuentes</label><label class="i" style="display:inline-flex;gap:.35rem;align-items:center;font-size:.85rem"><input type="checkbox" data-brf-cruce ${ST.cruce?'checked':''}> Solo Nación y Salta</label><button type="button" class="cp" data-brf-csv>Descargar CSV</button></div>
 <p class="nota" role="status">Mostrando <b>${nf(pag)}</b> de <b>${nf(l.length)}</b> hechos únicos (${nf(notas)} publicaciones)${ST.med?' de '+esc2(ST.med):''}.${ocultas?' Hay '+nf(ocultas)+' de deportes ocultas.':''}</p>
 ${l.length?`<ol class="fl">${l.slice(0,pag).map(c=>filaHist(c,ref)).join('')}</ol>${l.length>pag?`<button type="button" class="more" data-brf-mas>Ver ${nf(Math.min(40,l.length-pag))} más (quedan ${nf(l.length-pag)})</button>`:''}`:'<div class="vac">Sin novedades verificadas con estos filtros en el período seleccionado.</div>'}`};
function pintaExpl(){const e=document.getElementById('brf-expl');if(!e)return;try{e.innerHTML=explorador(calcula())}catch(x){}}
const csvTodas=l=>{const q=v=>'"'+String(v==null?'':v).replace(/"/g,'""')+'"';const rows=[['hecho','tema','ambito','fuentes_count','publicaciones_count','ultima_publicacion_salta','fuentes_lista','enlace']];
 l.forEach(c=>rows.push([c.rep.t,c.tema,c.cruce?'Nación + Salta':c.sal?'Salta':'Nación',c.m,c.n,fh(c.last),[...c.med].join(' | '),c.rep.link]));
 return'\ufeff'+rows.map(r=>r.map(q).join(',')).join('\r\n')};
const mediosHTML=d=>{
 const cnt=d.items.reduce((m,x)=>m.set(x.mn,(m.get(x.mn)||0)+1),new Map()),topM=[...cnt].sort((a,b)=>b[1]-a[1]).slice(0,12),mx=Math.max(1,...topM.map(x=>x[1]));
 return`<h3 class="sh2" id="brf-medios">Fuentes y medios que publicaron</h3><div class="tw"><table><tbody>${topM.map(([k,v])=>`<tr><td>${esc2(k)}<span class="bar"><i style="width:${Math.round(v/mx*100)}%"></i></span></td><td class="n"><button type="button" class="pfb" data-brf-medsel="${esc2(k)}" title="Ver solo este medio">ver</button> ${nf(v)} nota${v===1?'':'s'}</td></tr>`).join('')}</tbody></table></div>`};
const metodo=d=>{
 let dep=0,depN=0,pr=0,prN=0;d.cl.forEach(c=>{if(c.tema==='Deportes y espectáculos'){dep++;depN+=c.n}else if(c.tema==='Pronóstico del tiempo'){pr++;prN+=c.n}});
 return`<details class="mt"><summary>Criterio temporal, anti-contaminación y trazabilidad</summary>
 <ul class="fxl"><li><b>Ventana efectiva:</b> ${esc2(fh(d.ini))} a ${esc2(fh(d.tmax))} (zona horaria <code>America/Argentina/Salta</code>, modo de referencia: <b>${ST.refMode==='realtime'?'Tiempo real ahora':'Último corte recolectado'}</b>).</li>
 <li><b>Regla anti-contaminación de captura tardía:</b> las notas cuyo <code>published_at</code> es anterior a la ventana quedan excluidas aunque <code>collected_at</code> sea reciente (<b>${nf(d.ex.oldCapturedLate)}</b> notas antiguas excluidas; <b>${nf(d.ex.noPublishedDate)}</b> sin fecha de publicación verificada excluidas).</li>
 <li><b>Deduplicación por hecho único:</b> ${nf(d.items.length)} publicaciones deduplicadas en ${nf(d.cl.length)} hechos únicos preservando todas las fuentes, titulares y horarios.</li>
 <li><b>Fuentes sin ejecución permanente:</b> en entorno estático los archivos <code>data/*.json</code> reflejan el último corte guardado y no simulan recolección continua 24/7.</li></ul></details>`};

function dominiosHTML(d){
 const list=d.porDominio||[];
 if(!list.length)return'';
 return`<h3 class="sh2">Cobertura por los 13 dominios estratégicos</h3>
 <p class="nota">Se muestran todos los dominios en el período elegido. Si un dominio no registró notas o actos con fecha dentro de la ventana, se informa explícitamente.</p>
 <div class="domg">${list.map(dom=>{
  const acts=dom.clusters.slice(0,4);
  const activo=ST.dom===dom.id;
  return`<section class="domc" aria-label="${esc2(dom.label)}">
   <h4><span>${esc2(dom.label)}</span><button type="button" class="pfb" data-brf="dom:${activo?'':esc2(dom.id)}" aria-pressed="${activo}">${dom.clusters.length} hecho${dom.clusters.length===1?'':'s'}</button></h4>
   ${acts.length?`<ul>${acts.map(c=>`<li><a href="${esc2(safe(c.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(c.rep.t,105))}</a> <span class="why">(${esc2(c.rep.mn)} · ${esc2(fh(c.last))}${c.m>1?` · ${c.m} fuentes`:''})</span></li>`).join('')}</ul>`:`<p class="nota" style="margin:.2rem 0">Sin novedades verificadas en ese período.</p>`}
  </section>`;
 }).join('')}</div>`;
}

V.briefing=()=>{css();setTimeout(pinta,0);return`<h2 class="sec">Briefing temporal · Últimas 6 horas y comparativo</h2><div class="brf" id="brf"><p class="vac" role="status">Calculando ventana temporal…</p></div>`};
const resumenEj=(d,temas,pers,medios,pS,cub)=>{
 const P=[];const n=d.items.length;
 P.push(`Entre <b>${esc2(fh(d.ini))}</b> y <b>${esc2(fh(d.tmax))}</b> se registraron <b>${nf(n)} publicaciones</b> de <b>${nf(medios)} fuentes</b>, consolidadas en <b>${nf(d.cl.length)} hechos únicos</b> (${n?Math.round(pS/n*100):0}% ámbito Salta).`);
 const t0=temas.find(x=>x[0]!=='Otros');
 if(t0){const dd=d.prev.ok?t0[1]-(d.prev.tema[t0[0]]||0):null;P.push(`El eje con mayor volumen es <b>${esc2(t0[0])}</b> (${nf(t0[1])})${dd===null?'':dd>0?`, +${nf(dd)} frente a la ventana equivalente anterior`:dd<0?`, ${nf(dd)} frente a la ventana anterior`:', sin variación'}.`)}
 if(pers[0])P.push(`Persona más mencionada: <b>${esc2(pers[0][0])}</b> (${nf(pers[0][1])}).`);
 if(cub&&cub[0])P.push(`Hecho con más fuentes: «${esc2(cut(cub[0].rep.t,110))}» (${cub[0].m} fuentes).`);
 return`<div class="rex"><h3 class="sh2">Síntesis del período</h3><p>${P.join(' ')}</p></div>`};

const actividad=d=>{
 const B=d.horas>48?24*H:H,nb=Math.max(1,Math.min(48,Math.ceil((d.tmax-d.ini)/B))),arr=Array.from({length:nb},()=>({n:0,s:0}));
 d.items.forEach(x=>{let i=Math.min(nb-1,Math.max(0,Math.floor((x.ts-d.ini)/B)));if(x.cat==='Nacional')arr[i].n++;else arr[i].s++});
 const mx=Math.max(1,...arr.map(a=>a.n+a.s)),W=640,Hh=170,pl=34,pb=26,pt=10,bw=(W-pl-8)/nb,gh=Hh-pb-pt;
 const lab=i=>{const t=new Date(d.ini+i*B);return d.horas>48?t.toLocaleDateString('es-AR',{timeZone:'America/Argentina/Salta',day:'numeric',month:'short'}):t.toLocaleTimeString('es-AR',{timeZone:'America/Argentina/Salta',hour:'2-digit',hour12:false})+'h'};
 const every=Math.max(1,Math.ceil(nb/8));
 let g='';[0,.5,1].forEach(f=>{const y=pt+gh*(1-f);g+=`<line x1="${pl}" x2="${W-8}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width="1"/><text x="${pl-5}" y="${y+4}" text-anchor="end" font-size="10" fill="var(--soft)">${Math.round(mx*f)}</text>`});
 arr.forEach((a,i)=>{const x=pl+i*bw+bw*.12,w=bw*.76,hn=a.n/mx*gh,hs=a.s/mx*gh;
  g+=`<rect x="${x}" y="${pt+gh-hn}" width="${w}" height="${hn}" fill="var(--indigo)"><title>${esc2(lab(i))}: ${a.n} Nación</title></rect><rect x="${x}" y="${pt+gh-hn-hs}" width="${w}" height="${hs}" fill="var(--clay)"><title>${esc2(lab(i))}: ${a.s} Salta / Oficial</title></rect>`;
  if(i%every===0)g+=`<text x="${x+w/2}" y="${Hh-8}" text-anchor="middle" font-size="10" fill="var(--soft)">${esc2(lab(i))}</text>`});
 return`<svg class="ch" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Distribución horaria en America/Argentina/Salta" style="width:100%;height:auto">${g}</svg><p class="nota"><span class="lg" style="background:var(--indigo)"></span> Nación <span class="lg" style="background:var(--clay)"></span> Salta / Oficiales · hora de Salta.</p>`};

const tono=d=>{
 const m={};d.cl.forEach(c=>{if(!ST.deportes&&c.tema==='Deportes y espectáculos')return;const o=m[c.tema]||(m[c.tema]={p:0,u:0,n:0});c.items.forEach(x=>{const l=(x.n&&x.n.sentiment_label)||'';if(l==='positivo')o.p++;else if(l==='negativo')o.n++;else o.u++})});
 const r=Object.entries(m).map(([k,o])=>[k,o,o.p+o.u+o.n]).sort((a,b)=>b[2]-a[2]).slice(0,7);
 return`<div class="tw"><table><tbody>${r.map(([k,o,t])=>`<tr><td>${esc2(k)}<span class="tono" title="Positivo ${o.p} · Neutral ${o.u} · Negativo ${o.n}"><i style="width:${o.p/t*100}%;background:var(--pos)"></i><i style="width:${o.u/t*100}%;background:var(--neu)"></i><i style="width:${o.n/t*100}%;background:var(--neg)"></i></span></td><td class="n">${Math.round(o.n/t*100)}% neg.</td></tr>`).join('')}</tbody></table></div>`};

const ARG_FUERTE=new RegExp(String.raw`\b(argentin\w*|milei|kicillof|bullrich|caputo|kirchner\w*|buenos aires|malvinas|falkland\w*|mercosur|vaca muerta|bcra)\b|\b(en|de|desde|provincia de|province of) salta\b|salta (province|provincia)`);
const REL_EN=/\b(milei|president|government|economy|economic|imf|peso|inflation|election|court|bond|debt|tariff|trade|kirchner|cristina|congress|senate|minister|reform|protest|strike|currency|investors?)\b/;
const mundoBloque=d=>{
 const m=(typeof S!=='undefined'&&Array.isArray(S.mundo))?S.mundo:[];if(!m.length)return'';
 const T=window.NewarTemporalCore;
 const ts=n=>T&&T.toMs?(T.toMs(n.published_iso||n.published)||0):(Date.parse(n.published_iso||n.published||'')||0);
 const ini=d.ini,tm=d.tmax;
 const all=m.filter(n=>n.arg&&ts(n)>=ini&&ts(n)<=tm);
 const propios=all.filter(n=>n.country==='Argentina'),fuera=all.filter(n=>n.country!=='Argentina');
 const dep=fuera.filter(n=>esDep(n.title,n.source)),ok=fuera.filter(n=>!esDep(n.title,n.source)&&ARG_FUERTE.test(fo(n.title)));
 const peso=n=>{const t=temaDe(n.title,n.source);return(['Política y gobierno','Economía','Justicia','Internacional'].includes(t)||REL_EN.test(String(n.title).toLowerCase()))?2:t==='Otros'?0:1};
 const l=ok.slice().sort((a,b)=>peso(b)-peso(a)||(T&&T.compareRecords?T.compareRecords(a,b,'desc',{getMs:ts}):(ts(b)-ts(a))));
 return`<h3 class="sh2">Argentina en prensa internacional (en la misma ventana)</h3>${l.length?`<ul class="mli">${l.slice(0,6).map(n=>`<li><a href="${esc2(safe(n.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(n.title,170))}</a><div class="meta"><span>${esc2(n.source)}</span><span>${esc2(n.country||'')}</span><span>${esc2(fh(ts(n)))}</span></div></li>`).join('')}</ul>`:`<p class="nota">Sin novedades verificadas de diarios extranjeros sobre Argentina en esa ventana (${propios.length} propios y ${dep.length} de deportes descartados). <a href="#/mundo">Abrir Mundo →</a></p>`}`};

function barra(){
 return`<div class="tb">${seg('win',[['6h','6 h'],['12h','12 h'],['24h','24 h'],['48h','48 h'],['7d','7 días'],['custom','Personalizado']])}${seg('refMode',[['dataset','Ref: Último corte'],['realtime','Ref: Tiempo real']])}${seg('amb',[['','Todo'],['sal','Salta'],['nac','Nación']])}</div>`
 +(ST.win==='custom'?`<div class="tb"><label class="nota">Desde <input type="datetime-local" id="brf-cf" value="${esc2(ST.customFrom)}"></label><label class="nota">Hasta <input type="datetime-local" id="brf-ct" value="${esc2(ST.customTo)}"></label><button type="button" class="cp" data-brf-apply>Aplicar rango</button></div>`:'');
}

async function pinta(){
 const el=document.getElementById('brf');if(!el)return;
 try{if(typeof need==='function'&&typeof S!=='undefined'){await need('news','of','elnot');if(typeof SRC!=='undefined'&&SRC.mundo&&!('mundo' in S))await need('mundo')}}catch(e){}
 if(!document.getElementById('brf'))return;
 const d=calcula(),ref=d.tmax,gen=(typeof GEN!=='undefined'&&GEN)?GEN:0;
 const cp=new Map();d.cl.forEach(g=>g.pers.forEach(p=>cp.set(p,(cp.get(p)||0)+g.n)));
 const pers=[...cp.entries()].sort((a,b)=>b[1]-a[1]).slice(0,8),maxP=Math.max(1,...pers.map(x=>x[1]));
 const ct={};d.cl.forEach(g=>{ct[g.tema]=(ct[g.tema]||0)+g.n});const temas=Object.entries(ct).filter(x=>x[0]!=='Pronóstico del tiempo'&&(ST.deportes||x[0]!=='Deportes y espectáculos')).sort((a,b)=>b[1]-a[1]),maxT=Math.max(1,...temas.map(x=>x[1]));
 const t=top(d),c=cubiertas(d),ab=Object.entries(lsGet()).map(([k,v])=>Object.assign({k},v)).sort((a,b)=>b.n-a.n||b.t-a.t).slice(0,6);
 const medios=new Set(d.items.map(x=>x.mn)),pS=d.items.filter(x=>x.cat!=='Nacional').length;
 const refTxt=ST.refMode==='realtime'?'respecto al reloj actual':'respecto al último corte recolectado ('+fh(d.ref.maxPublishedMs||d.tmax)+')';
 const delayMsg=(d.ref&&d.ref.hoursBehindRealtime>6)?` El último corte de datos está ${d.ref.hoursBehindRealtime} h detrás de la hora actual.`:'';

 if(!d.items.length){
  el.innerHTML=`<p class="lede">Ventana analizada ${esc2(refTxt)}: <b>${esc2(fh(d.ini))}</b> a <b>${esc2(fh(d.tmax))}</b>.${esc2(delayMsg)}</p>${barra()}<div class="vac" role="status"><b>Sin novedades verificadas en ese período</b> (${esc2(fh(d.ini))} – ${esc2(fh(d.tmax))}).${d.ex.oldCapturedLate?` Se excluyeron ${d.ex.oldCapturedLate} publicaciones antiguas capturadas tarde.`:''} Probá cambiar a «Ref: Último corte» o ampliar la ventana a 12 h / 24 h / 7 días.</div>${dominiosHTML(d)}${metodo(d)}`;
  return;
 }

 try{if(d.tmax>VISTO0)localStorage.setItem(LSV,String(d.tmax))}catch(e){}
 el.innerHTML=
 `<p class="lede">Briefing de las últimas <b>${esc2(ST.win==='custom'?(d.horas+' h personalizadas'):ST.win)}</b> ${esc2(refTxt)} (<b>${esc2(fh(d.ini))}</b> a <b>${esc2(fh(d.tmax))}</b>, <code>America/Argentina/Salta</code>).${esc2(delayMsg)}</p>
 ${barra()}
 <div class="tb"><label class="i" style="display:inline-flex;gap:.35rem;align-items:center;font-size:.85rem"><input type="checkbox" data-brf-dep ${ST.deportes?'checked':''}> Incluir deportes</label><button type="button" class="cp" data-brf-copy>Copiar resumen</button><button type="button" class="cp" data-brf-print>Imprimir informe</button><input type="search" id="brfq" class="bq" placeholder="Buscar en titulares… (\"frase\", -excluir, a|b)" aria-label="Buscar palabra en titulares" value="${esc2(ST.q)}"></div>
 <div class="tb chips" role="group" aria-label="Filtrar por tema o persona"><span class="nota" style="margin:0">Temas:</span><button type="button" data-brf="tema:" aria-pressed="${!ST.tema}">Todos</button>${temas.map(x=>`<button type="button" data-brf="tema:${esc2(x[0])}" aria-pressed="${ST.tema===x[0]}">${esc2(x[0])}</button>`).join('')}${ST.dom?`<button type="button" data-brf="dom:" aria-pressed="true">Dominio: ${esc2(ST.dom)} ✕</button>`:''}${ST.per?`<button type="button" data-brf="per:" aria-pressed="true">Persona: ${esc2(ST.per)} ✕</button>`:''}</div>
 <div class="kp"><div data-kp="expl" role="button" tabindex="0"><b>${nf(d.items.length)}</b><span>publicaciones${d.prev.ok?dlt(d.items.length,d.prev.n):''}</span></div><div data-kp="expl" role="button" tabindex="0"><b>${nf(d.cl.length)}</b><span>hechos únicos</span></div><div data-kp="med" role="button" tabindex="0"><b>${nf(medios.size)}</b><span>fuentes</span></div><div data-kp="sal" role="button" tabindex="0"><b>${d.items.length?Math.round(pS/d.items.length*100):0}%</b><span>ámbito Salta</span></div><div><b>${nf(d.ex.oldCapturedLate)}</b><span>viejas excluidas</span></div></div>
 ${resumenEj(d,temas,pers,medios.size,pS,c)}
 ${dominiosHTML(d)}
 <h3 class="sh2">Principales hechos de la ventana</h3>
 <div class="lead">${t.slice(0,6).map((g,i)=>cardHist(g,i,ref,true)).join('')||'<div class="vac">Sin novedades verificadas con ese filtro.</div>'}</div>
 <h3 class="sh2" id="brf-expl-t">Todas las noticias y hechos en orden</h3>
 <div id="brf-expl">${explorador(d)}</div>
 <div class="cols">
  <div><h3 class="sh2">Más cubiertas (múltiples fuentes)</h3><div class="tw"><table><thead><tr><th>#</th><th>Hecho</th><th>Fuentes</th></tr></thead><tbody>${c.slice(0,10).map((g,i)=>`<tr><td class="n">${i+1}</td><td><a href="${esc2(safe(g.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(g.rep.t,110))}</a><div class="meta"><span>${esc2(g.tema)}</span><span>${esc2(fh(g.last))}</span></div></td><td class="n"><b>${g.m}</b><span class="bar"><i style="width:${Math.round(g.m/Math.max(1,c[0].m)*100)}%"></i></span></td></tr>`).join('')}</tbody></table></div></div>
  <div><h3 class="sh2">Más abiertas en este dispositivo</h3>${ab.length?`<div class="tw"><table><thead><tr><th>Nota</th><th>Veces</th></tr></thead><tbody>${ab.map(x=>`<tr><td><a href="${esc2(safe(x.h))}" target="_blank" rel="noopener noreferrer">${esc2(cut(x.s,100))}</a><div class="meta"><span>${esc2(x.m||'')}</span></div></td><td class="n">${x.n}</td></tr>`).join('')}</tbody></table></div>`:'<div class="vac">Sin aperturas locales todavía.</div>'}</div>
 </div>
 <div class="cols">
  <div><h3 class="sh2">Personas en el centro</h3>${pers.length?`<div class="tw"><table><tbody>${pers.map(([id,n])=>`<tr><td><a href="${perId(id)?'#/persona/'+encodeURIComponent(perId(id)):'#/conexiones/'+encodeURIComponent(id)}">${esc2(id)}</a><span class="bar"><i style="width:${Math.round(n/maxP*100)}%"></i></span></td><td class="n"><button type="button" class="pfb" data-brf="per:${esc2(id)}" aria-pressed="${ST.per===id}">filtrar</button> ${n} nota${n===1?'':'s'}${d.prev.ok?dlt(n,d.prev.pers[id]||0):''}</td></tr>`).join('')}</tbody></table></div>`:'<div class="vac">Sin figuras de nómina en esta ventana.</div>'}</div>
  <div><h3 class="sh2">Temas dominantes</h3><div class="tw"><table><tbody>${temas.map(([n,v])=>`<tr><td>${esc2(n)}<span class="bar"><i style="width:${Math.round(v/maxT*100)}%"></i></span></td><td class="n">${nf(v)}${d.prev.ok?dlt(v,d.prev.tema[n]||0):''}</td></tr>`).join('')}</tbody></table></div></div>
 </div>
 ${mediosHTML(d)}
 <div class="cols"><div><h3 class="sh2">Actividad</h3>${actividad(d)}</div><div><h3 class="sh2">Tono por tema</h3>${tono(d)}</div></div>
 ${mundoBloque(d)}
 ${metodo(d)}
 ${gen?`<p class="nota">Último corte global registrado: ${esc2(fh(gen))}.</p>`:''}`;
}

document.addEventListener('click',e=>{
 const b=e.target.closest&&e.target.closest('#brf [data-brf]');
 if(b){const a=b.getAttribute('data-brf'),i=a.indexOf(':'),k=a.slice(0,i);let v=a.slice(i+1);if((k==='per'&&v===ST.per)||(k==='dom'&&v===ST.dom))v='';ST[k]=v;if(k==='ord'){ST.pag=30;pintaExpl();return}ST.pag=30;pinta();return}
 if(e.target.closest&&e.target.closest('#brf [data-brf-apply]')){
  const cf=document.getElementById('brf-cf'),ct=document.getElementById('brf-ct');
  if(cf)ST.customFrom=cf.value;if(ct)ST.customTo=ct.value;ST.win='custom';ST.pag=30;pinta();return;
 }
 const irA=id=>{const x=document.getElementById(id);if(x&&x.scrollIntoView)x.scrollIntoView({behavior:'smooth',block:'start'})};
 const kp=e.target.closest&&e.target.closest('#brf [data-kp]');
 if(kp){const k=kp.getAttribute('data-kp');if(k==='sal'){ST.amb=ST.amb==='sal'?'':'sal';ST.pag=30;pinta();return}if(k==='cruce'){ST.cruce=ST.cruce?0:1;ST.pag=30;pintaExpl();irA('brf-expl-t');return}if(k==='med'){irA('brf-medios');return}irA('brf-expl-t');return}
 const ms=e.target.closest&&e.target.closest('#brf [data-brf-medsel]');
 if(ms){ST.med=ms.getAttribute('data-brf-medsel');ST.pag=30;pintaExpl();irA('brf-expl-t');return}
 if(e.target.closest&&e.target.closest('#brf [data-brf-mas]')){ST.pag+=40;pintaExpl();return}
 if(e.target.closest&&e.target.closest('#brf [data-brf-csv]')){try{const d=calcula(),l=listaTodas(d),bl=new Blob([csvTodas(l)],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download='newar-briefing-'+ST.win+'-'+new Date().toISOString().slice(0,10)+'.csv';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000)}catch(x){}return}
 if(e.target.closest&&e.target.closest('#brf [data-brf-print]')){window.print();return}
 const c=e.target.closest&&e.target.closest('#brf [data-brf-copy]');
 if(c){const tx=resumenTexto(calcula());const ok=m=>{const t=c.textContent;c.textContent=m;setTimeout(()=>{if(c.isConnected)c.textContent=t},1800)};
  try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(tx).then(()=>ok('Copiado'),()=>ok('No se pudo copiar'));return}}catch(x){}
  try{const ta=document.createElement('textarea');ta.value=tx;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();const r=document.execCommand('copy');ta.remove();ok(r?'Copiado':'No se pudo copiar')}catch(x){ok('No se pudo copiar')}}
});
let tq=null;document.addEventListener('input',e=>{const i=e.target;if(!i||i.id!=='brfq')return;clearTimeout(tq);tq=setTimeout(async()=>{ST.q=i.value.trim();await pinta();const n=document.getElementById('brfq');if(n){n.focus();const l=n.value.length;try{n.setSelectionRange(l,l)}catch(x){}}},300)});
document.addEventListener('change',e=>{const t=e.target;if(!t||!t.hasAttribute)return;if(t.hasAttribute('data-brf-dep')){ST.deportes=t.checked?1:0;ST.pag=30;pinta();return}if(t.hasAttribute('data-brf-med')){ST.med=t.value;ST.pag=30;pintaExpl();return}if(t.hasAttribute('data-brf-multi')){ST.multi=t.checked?1:0;ST.pag=30;pintaExpl();return}if(t.hasAttribute('data-brf-cruce')){ST.cruce=t.checked?1:0;ST.pag=30;pintaExpl()}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target&&e.target.getAttribute&&e.target.getAttribute('data-kp')){e.preventDefault();e.target.click()}});

if(!TABS.some(t=>t[0]==='briefing'))TABS.splice(1,0,['briefing','Briefing']);
try{if(typeof TGRP!=='undefined'&&TGRP[0]&&!TGRP[0][1].includes('briefing'))TGRP[0][1].splice(1,0,'briefing')}catch(e){}
try{if(typeof NEEDS!=='undefined')NEEDS.briefing=['news','of','elnot']}catch(e){}
window.NewarBriefing={agrupa,temaDe,toks,jac,calcula,top,cubiertas,estado:ST};
try{if(!window.NewarMundo&&!document.querySelector('script[src="mundo.js"]')){const m=document.createElement('script');m.src='mundo.js';document.head.appendChild(m)}}catch(e){}
})();
