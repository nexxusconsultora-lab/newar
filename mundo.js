/* ===== NEWAR · Mundo (prensa internacional) · v3 =====
   Pestaña «Mundo»: titulares internacionales recolectados por scripts/internacional.py (data/news_internacional.json).
   Integrado con NewarTemporalCore: ventanas 6 h, 12 h, 24 h, 7 días, rango personalizado y Todo;
   modo de referencia «Último corte» vs «Tiempo real ahora»; exclusión estricta de notas antiguas
   capturadas tarde y fechas de publicación normalizadas a America/Argentina/Salta. */
(()=>{
if(typeof V==='undefined'||typeof TABS==='undefined'||window.NewarMundo)return;
const H=36e5;
const esc2=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fo=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const MQC={};const mq=q=>{q=String(q||'');if(MQC[q])return MQC[q];const f=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase(),re=w=>new RegExp('(^|[^a-z0-9])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?![a-z0-9])'),inc=[],exc=[];(q.match(/-?"[^"]*"|\S+/g)||[]).forEach(t=>{const neg=t.length>1&&t[0]==='-';if(neg)t=t.slice(1);const fr=/^".*"$/.test(t);t=f(t.replace(/"/g,'')).trim();if(!t)return;const alts=(!fr&&t.includes('|'))?t.split('|').filter(Boolean):[t];(neg?exc:inc).push(alts.map(w=>(fr||w.length>3)?{s:w}:{r:re(w)}))});const ok=(h,a)=>a.some(w=>w.s!==undefined?h.includes(w.s):w.r.test(h));return MQC[q]=txt=>{const h=f(txt);return inc.every(a=>ok(h,a))&&!exc.some(a=>ok(h,a))}};
const url=u=>typeof safe==='function'?safe(u):(/^https?:\/\//i.test(u||'')?u:'#');
const nf=n=>Number(n).toLocaleString('es-AR');
const cut=(s,n)=>{s=String(s);return s.length>n?s.slice(0,n-1)+'…':s};
const hace=(ts,ref)=>{const m=Math.max(0,Math.round((ref-ts)/6e4));return m<60?'hace '+m+' min':m<1440?'hace '+Math.round(m/60)+' h':'hace '+Math.round(m/1440)+' d'};
const fmtSaltaTS=v=>{const T=window.NewarTemporalCore;if(T&&T.formatSalta)return T.formatSalta(v);const d=v?new Date(v):null;return d&&!isNaN(d)?d.toLocaleString('es-AR',{timeZone:'America/Argentina/Salta',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}):'Fecha no disponible'};
const ts=n=>{const T=window.NewarTemporalCore;if(T&&T.extractTimestamps){const x=T.extractTimestamps(n);return x.primary_ms||0}return Date.parse(n.published_iso||n.published||'')||0};
const cmpMnd=(a,b,ord)=>{const T=window.NewarTemporalCore;if(T&&T.compareRecords)return T.compareRecords(a,b,ord||'desc');const ta=ts(a)||null,tb=ts(b)||null;if(ta==null&&tb!=null)return 1;if(ta!=null&&tb==null)return -1;if(ta!=null&&tb!=null&&ta!==tb)return ord==='asc'?ta-tb:tb-ta;return String(a.title||'').localeCompare(String(b.title||''),'es')};
try{SRC.mundo=['news_internacional',[],true];SRC.mundost=['internacional_status',{medios:{}},true]}catch(e){}
const REG=['Norteamérica','Latinoamérica','Europa','Eurasia','Medio Oriente','África','Asia-Pacífico','Oceanía','Global'];
const LANGN={en:'Inglés',es:'Español',pt:'Portugués',fr:'Francés',de:'Alemán',it:'Italiano',nl:'Neerlandés'};
const WIN_HOURS={'6h':6,'12h':12,'24h':24,'7d':168,'hist':9999};
const ST={win:'6h',h:6,refMode:'dataset',customFrom:'',customTo:'',ambito:'',lang:'',medio:'',q:'',tema:'',region:'',pais:'',tipo:'',dep:0,vista:'',ref:0,orden:'n',sort:'desc'};
const REF=new Set(['The New York Times','The Wall Street Journal','The Washington Post','Bloomberg','Financial Times','The Economist','BBC News','BBC Mundo','The Guardian','Reuters','Associated Press','Al Jazeera','Le Monde','El País (España)','DW (inglés)','DW Español','South China Morning Post','Nikkei Asia','CNN','NPR','Foreign Policy','France 24 (inglés)','The Hindu','Politico','Los Angeles Times','CNBC','Sky News','The Straits Times','CBC News','ABC News (Australia)']);
const STOPW=new Set(('that this with from have has had will would could about after before their there they them what when where which while into over under more most than then also been being were your you says said say new news year years first last week today amid just still back make makes made take takes like only some other dijo para como pero este esta estos estas esos esas sobre entre desde hasta tras ante donde cuando quien cual sino tambien ahora hoy ayer nuevo nueva primer segun contra cada otro otra porque puede tiene tienen hace hizo fueron sera video photos live update updates analysis opinion explained watch read how why what who week live blog newsletter podcast').split(' '));
const toks=t=>new Set(fo(t).replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(x=>x.length>=4&&!STOPW.has(x)));
const jac=(a,b)=>{let i=0;a.forEach(x=>{if(b.has(x))i++});return i?i/(a.size+b.size-i):0};
const TEMAS=[
 ['Deportes',/\b(football|soccer|futbol|fútbol|nba|nfl|mlb|nhl|tennis|tenis|formula 1|\bf1\b|grand prix|olympic|olimp[ií]c|world cup|mundial|champions league|premier league|la liga|messi|ronaldo|cricket|rugby|golf|marathon|medal|medalla|goleador|\bgol\b|torneo|playoffs?|boxing|boxeo|ufc|\bcopa\b)\b/i],
 ['Cultura y espectáculos',/\b(movie|film|pel[ií]cula|cine|oscar|emmy|grammy|cannes|netflix|disney\+?|box office|album|[aá]lbum|concert|concierto|festival|actor|actress|actriz|singer|cantante|celebrity|famoso|series|tv show|museum|museo|novel|novela|book|libro|theatre|theater|teatro|art exhibition|exposici[oó]n|fashion|moda)\b/i],
 ['Guerra y geopolítica',/\bwar\b|guerra|ukrain|russia|rusia|gaza|israel|hamas|hezbollah|iran\b|ir[aá]n\b|nato|otan|missile|misil|troops|tropas|ceasefire|alto el fuego|sanction|sanci[oó]n|military|militar|invasion|invasi[oó]n|drone|dron\b|putin|zelensk|xi jinping|north korea|corea del norte|taiwan|terror|houthi|conflict|conflicto|nuclear|peace talks|diplomat|embassy|embajada|\bun security council\b/i],
 ['Política de EE.UU.',/\btrump\b|\bbiden\b|congress|congreso de ee|senate|white house|casa blanca|republican|democrat|supreme court|corte suprema de ee|\bgop\b|vance|harris|capitol|pentagon|pent[aá]gono|\bfbi\b|\bdoj\b|\bice\b|washington/i],
 ['Economía y mercados',/econom|market|mercado|stock|bond|bono|inflation|inflaci|\bfed\b|interest rate|tasa de inter|dollar|d[oó]lar|tariff|arancel|\bimf\b|\bfmi\b|debt|deuda|\bgdp\b|\bpbi\b|recession|recesi[oó]n|bolsa|wall street|currency|moneda|central bank|banco central|jobs report|unemployment|desempleo|bitcoin|crypto|oil price|precio del petr|trade deal|acuerdo comercial|budget|presupuesto|rates?\b/i],
 ['Negocios y empresas',/\b(earnings|ganancias|shares|acciones|merger|fusi[oó]n|acquisition|adquisici[oó]n|ipo|ceo|startup|layoffs?|despidos|profit|revenue|ingresos|company|empresa|bank\b|banco|retail|airline|aerol[ií]nea|automaker|carmaker|supply chain|investor|inversor|billion|mil millones)\b/i],
 ['Tecnología e IA',/\bai\b|artificial intelligence|inteligencia artificial|openai|chatgpt|anthropic|nvidia|google|apple\b|microsoft|\bmeta\b|tesla|musk|chip|semiconductor|\btech\b|cyber|hack|software|robot|starlink|smartphone|iphone|quantum|cu[aá]ntic|data center|\bapp\b|algorithm|algoritmo|deepfake|spacex/i],
 ['Energía y clima',/climate|clima|energy|energ[ií]a|oil\b|petr[oó]leo|\bgas\b|lithium|litio|solar|renewable|renovable|emission|emisi|carbon|carbono|\bcop\d|hurricane|hurac[aá]n|wildfire|incendio forestal|flood|inundaci|drought|sequ[ií]a|earthquake|terremoto|sismo|typhoon|tif[oó]n|global warming|calentamiento|nuclear power|opec/i],
 ['Salud y ciencia',/health|salud|vaccine|vacuna|virus|outbreak|brote|cancer|c[aá]ncer|study|estudio|scientist|cient[ií]fic|\bnasa\b|space|espacio|astronaut|moon|luna\b|mars\b|marte|pandemic|pandemia|hospital|drug|f[aá]rmaco|medicine|medicina|\bwho\b|\boms\b|obesity|obesidad|dementia|genetic|gen[eé]tic|fossil|f[oó]sil|species|especie|pope|papa\b/i],
 ['Sociedad y justicia',/court|tribunal|juez|judge|trial|juicio|police|polic[ií]a|arrest|detenid|crime|crimen|murder|asesin|shooting|tiroteo|protest|protesta|migrant|migraci|immigra|refugee|refugiad|prison|c[aá]rcel|sentenc|condena|corruption|corrupci|strike\b|huelga|abuse|abuso|kidnap|secuestro|drugs?\b|narco|cartel|human rights|derechos humanos|racis|gender|g[eé]nero/i],
 ['Política y gobiernos',/election|elecci|president|presidente|prime minister|primer ministro|parliament|parlamento|minister|ministro|government|gobierno|vote|voto|coalition|coalici[oó]n|mayor\b|alcalde|campaign|campa[nñ]a|reform|reforma|cabinet|gabinete|opposition|oposici[oó]n|law\b|ley\b|referendum|sovereign|monarch|king\b|rey\b|queen\b/i]
];
const SEC2={'Economía':'Economía y mercados','Negocios':'Negocios y empresas','Tecnología':'Tecnología e IA','Ciencia':'Salud y ciencia','Salud':'Salud y ciencia','Clima':'Energía y clima','Deportes':'Deportes','Cultura':'Cultura y espectáculos','Política':'Política y gobiernos','Mundo':'Política y gobiernos'};
const temaTxt=(t,sec)=>{if(sec==='Deportes'||sec==='Cultura')return SEC2[sec];for(const[n,r]of TEMAS)if(r.test(t))return n;return SEC2[sec]||'Otros'};
const CT=new WeakMap();const temaDe=n=>{let v=CT.get(n);if(!v){v=temaTxt(n.title||'',n.sec);CT.set(n,v)}return v};
const LIVIANO=t=>t==='Deportes'||t==='Cultura y espectáculos';
const PESO={'Guerra y geopolítica':2,'Economía y mercados':2,'Política de EE.UU.':1.5,'Política y gobiernos':1,'Sociedad y justicia':.5,'Energía y clima':1,'Salud y ciencia':.5,'Tecnología e IA':.5,'Negocios y empresas':.5,'Deportes':-3,'Cultura y espectáculos':-3,'Otros':-1};
function agrupa(items){
 const cl=[],ix=new Map(),ord=items.slice().sort((a,b)=>cmpMnd(a,b,'asc'));
 ord.forEach(it=>{const T=toks(it.title);let best=null,bj=0;
  if(T.size>=3){const cand=new Map();T.forEach(w=>(ix.get(w)||[]).forEach(c=>{if(c.lang===it.lang)cand.set(c,(cand.get(c)||0)+1)}));
   cand.forEach((sh,c)=>{if(sh<3)return;if(ts(it)&&c.last&&ts(it)-c.last>72*H)return;const j=jac(T,c.T);if(j>=.3&&j>bj){bj=j;best=c}})}
  if(best){best.items.push(it);if(ts(it))best.last=Math.max(best.last||0,ts(it));best.med.add(it.source);if(it.region)best.reg.add(it.region)}
  else{const c={T,lang:it.lang,items:[it],last:ts(it)||null,med:new Set([it.source]),reg:new Set(it.region?[it.region]:[])};cl.push(c);T.forEach(w=>{if(!ix.has(w))ix.set(w,[]);ix.get(w).push(c)})}});
 cl.forEach(c=>{c.rep=c.items.slice().sort((a,b)=>(a.agg?1:0)-(b.agg?1:0)||(b.arg?1:0)-(a.arg?1:0)||cmpMnd(a,b,'desc'))[0];c.m=c.med.size;c.n=c.items.length;c.arg=c.items.some(x=>x.arg);c.lat=c.items.some(x=>x.lat);c.tema=temaDe(c.rep);c.r=c.reg.size});
 return cl}
const termsDe=l=>{const m=new Map();l.forEach(n=>{toks(n.title).forEach(w=>{const o=m.get(w)||{n:0,med:new Set};o.n++;o.med.add(n.source);m.set(w,o)})});return m};
const PAISES={'Estados Unidos':'united states|u s|estados unidos|ee uu|washington|trump|white house|casa blanca|pentagon|pentagono|biden',
'China':'china|chinese|chino|beijing|pekin|xi jinping','Rusia':'russia|rusia|russian|ruso|kremlin|moscow|moscu|putin','Ucrania':'ukrain|ucrania|kyiv|kiev|zelensk',
'Israel':'israel|israeli|tel aviv|netanyahu|jerusalem|jerusalen','Gaza y Palestina':'gaza|palestin|west bank|cisjordania|hamas','Irán':'iran|tehran|teheran','Líbano':'lebanon|libano|hezbollah|beirut',
'Siria':'syria|siria|damascus|damasco','Irak':'iraq|irak|baghdad|bagdad','Yemen':'yemen|houthi|huti','Arabia Saudita':'saudi|arabia saudita|riyadh|riad','Emiratos Árabes':'uae|emirates|emiratos|dubai|abu dhabi','Catar':'qatar|catar|doha',
'Turquía':'turkiye|turquia|turkish|ankara|erdogan|istanbul|estambul','Egipto':'egypt|egipto|cairo|el cairo','India':'india|indian|indio|modi|new delhi|nueva delhi','Pakistán':'pakistan|islamabad','Afganistán':'afghan|afganistan|taliban|kabul',
'Japón':'japan|japon|japanese|japones|tokyo|tokio','Corea del Sur':'south korea|corea del sur|seoul|seul','Corea del Norte':'north korea|corea del norte|pyongyang|kim jong','Taiwán':'taiwan','Indonesia':'indonesia|jakarta|prabowo','Filipinas':'philippines|filipinas|manila',
'Vietnam':'vietnam|hanoi','Tailandia':'thailand|tailandia|bangkok','Birmania':'myanmar|birmania','Australia':'australia|australian|australiano|canberra|sydney|melbourne','Nueva Zelanda':'new zealand|nueva zelanda|wellington|auckland',
'Reino Unido':'britain|british|united kingdom|reino unido|london|londres|starmer|uk','Francia':'france|francia|french|frances|paris|macron','Alemania':'germany|alemania|german|aleman|berlin|merz|scholz','Italia':'italy|italia|italian|italiano|meloni',
'España':'spain|espana|spanish|espanol|madrid|pedro sanchez','Portugal':'portugal|lisbon|lisboa','Países Bajos':'netherlands|dutch|paises bajos|holanda|amsterdam','Bélgica':'belgium|belgica|brussels|bruselas','Suiza':'switzerland|suiza|swiss|zurich|geneva|ginebra',
'Polonia':'poland|polonia|warsaw|varsovia','Grecia':'greece|greece|athens|atenas','Hungría':'hungary|hungria|orban|budapest','Suecia':'sweden|suecia|stockholm|estocolmo','Noruega':'norway|noruega|oslo','Irlanda':'ireland|irlanda|dublin',
'Canadá':'canada|canadian|canadiense|ottawa|carney|trudeau','México':'mexico|mexican|mexicano|sheinbaum','Brasil':'brazil|brasil|brazilian|brasileno|lula|brasilia','Argentina':'argentin|milei|buenos aires','Chile':'chile|chilean|chileno|santiago de chile|boric|kast',
'Colombia':'colombia|colombian|bogota|petro','Venezuela':'venezuela|maduro|caracas','Perú':'peru|peruvian|peruano|lima','Bolivia':'bolivia|la paz','Ecuador':'ecuador|quito|noboa','Uruguay':'uruguay|montevideo','Paraguay':'paraguay|asuncion','Cuba':'cuba|cuban|cubano|havana|la habana','Haití':'haiti',
'Nigeria':'nigeria|nigerian|abuja|lagos|tinubu','Sudáfrica':'south africa|sudafrica|ramaphosa|johannesburg|pretoria','Kenia':'kenya|kenia|nairobi','Etiopía':'ethiopia|etiopia|addis ababa','Sudán':'sudan|khartoum|jartum','Congo':'congo|kinshasa','Marruecos':'morocco|marruecos|rabat',
'Argelia':'algeria|argelia|algiers','Libia':'libya|libia|tripoli','Ghana':'ghana|accra','Senegal':'senegal|dakar','Somalia':'somalia|mogadishu','Zimbabue':'zimbabwe|zimbabue|harare'};
const PRX=Object.entries(PAISES).map(([n,k])=>[n,new RegExp('(?:^|[^a-z0-9])(?:'+k.replace(/ /g,'\\s')+')(?:$|[^a-z0-9])')]);
const CP=new WeakMap();const paisesDe=n=>{let v=CP.get(n);if(!v){const t=fo(n.title).replace(/[^a-z0-9 ]+/g,' ');v=PRX.filter(([k,r])=>r.test(t)).map(x=>x[0]);CP.set(n,v)}return v};
let CACHE=null;

const calc=()=>{
 const T=window.NewarTemporalCore;
 const raw=(typeof S!=='undefined'&&Array.isArray(S.mundo))?S.mundo:[];
 const horas=ST.win==='custom'?Math.max(1,Math.round(((Date.parse(ST.customTo)||Date.now())-(Date.parse(ST.customFrom)||(Date.now()-6*H)))/H)):(WIN_HOURS[ST.win]||6);
 ST.h=horas;
 const seen=new Set(),allDedup=raw.filter(n=>n&&n.id&&!seen.has(n.id)&&seen.add(n.id)&&n.title);
 const tmaxPre=allDedup.reduce((m,n)=>Math.max(m,ts(n)),0);
 const key=[raw.length,tmaxPre,ST.win,ST.refMode,ST.customFrom,ST.customTo,ST.dep,ST.ref,ST.tipo].join('|');
 if(CACHE&&CACHE.key===key)return CACHE.d;

 const inc=n=>(ST.dep||!LIVIANO(temaDe(n)))&&(!ST.ref||REF.has(n.source))&&(!ST.tipo||(ST.tipo==='estatal'?n.tipo==='estatal':ST.tipo==='ref'?REF.has(n.source):n.tipo!=='estatal'));
 const pool=allDedup.filter(inc);

 let base=[],tmax=tmaxPre||Date.now(),ini=tmax-horas*H,excludedOld=0,excludedNoPub=0,refObj={refMode:ST.refMode,anchorMs:tmax,hoursBehindRealtime:0};
 if(T&&typeof T.filterByWindow==='function'){
  const fw=T.filterByWindow(pool,{windowId:ST.win==='custom'?'custom':ST.win,customFrom:ST.customFrom,customTo:ST.customTo,refMode:ST.refMode,nowMs:Date.now(),sortOrder:'chronological_desc'});
  base=fw.items;
  tmax=fw.endMs||tmax;
  ini=fw.startMs!=null?fw.startMs:0;
  excludedOld=fw.excludedOldCapturedLate||0;
  excludedNoPub=fw.excludedNoPublishedDate||0;
  refObj=fw.ref||refObj;
 }else{
  base=ST.win==='hist'?pool:pool.filter(n=>ts(n)>=ini&&ts(n)<=tmax);
 }

 const prev=ST.win==='hist'?[]:pool.filter(n=>ts(n)>=ini-horas*H&&ts(n)<ini);
 const cl=agrupa(base),tm={},tp={};
 base.forEach(n=>{const t=temaDe(n);tm[t]=(tm[t]||0)+1});prev.forEach(n=>{const t=temaDe(n);tp[t]=(tp[t]||0)+1});
 const rg={};base.forEach(n=>{const r=n.region||'Global';const o=rg[r]||(rg[r]={n:0,m:new Set(),a:0});o.n++;o.m.add(n.source);if(n.arg)o.a++});
 const Tm=termsDe(base),TP=termsDe(prev);
 const terms=[...Tm.entries()].filter(([w,o])=>o.med.size>=3&&o.n>=4).map(([w,o])=>({w,n:o.n,m:o.med.size,p:(TP.get(w)||{n:0}).n})).sort((a,b)=>b.m-a.m||b.n-a.n).slice(0,16);
 const spanMs=Math.max(H,tmax-ini);
 const score=c=>{const fr=c.last?Math.max(0,1-(tmax-c.last)/spanMs):0;return Math.min(14,c.m*2)+Math.min(4,(c.r-1)*1.5)+(c.arg?3:0)+(c.lat?1.5:0)+(PESO[c.tema]||0)+fr*2};
 const top=cl.filter(c=>c.m>=2||c.arg).map(c=>({c,sc:score(c)})).sort((a,b)=>b.sc-a.sc).slice(0,9);
 const porRegion=REG.map(r=>{const l=cl.filter(c=>(c.rep.region||'Global')===r&&(c.m>=2||c.arg)).map(c=>({c,sc:score(c)})).sort((a,b)=>b.sc-a.sc);return[r,l[0]?l[0].c:null]}).filter(x=>x[1]);
 const d={all:allDedup,base,tmax,ini,prev,cl,tm,tp,rg,prevOk:prev.length>=Math.max(15,base.length*.25),terms,top,porRegion,medios:new Set(base.map(n=>n.source)).size,excludedOld,excludedNoPub,refObj,horas};
 CACHE={key,d};return d};

const filtrado=d=>d.base.filter(n=>(!ST.ambito||(ST.ambito==='arg'?n.arg:n.arg||n.lat))&&(!ST.lang||n.lang===ST.lang)&&(!ST.pais||paisesDe(n).includes(ST.pais))&&(!ST.medio||n.source===ST.medio)&&(!ST.region||(n.region||'Global')===ST.region)&&(!ST.tema||temaDe(n)===ST.tema)&&(!ST.q||mq(ST.q)(n.title))).sort((a,b)=>cmpMnd(a,b,ST.sort==='asc'?'asc':'desc'));

const CSS=`.mnd .tb{display:flex;flex-wrap:wrap;gap:.5rem .75rem;align-items:center;margin:.6rem 0 .9rem}
.mnd .seg{display:inline-flex;flex-wrap:wrap;border:1px solid var(--line)}.mnd .seg button{border:0;border-right:1px solid var(--line);background:var(--raised);color:var(--ink);padding:.4rem .7rem;font:inherit;cursor:pointer;min-height:2.2rem}.mnd .seg button:last-child{border-right:0}.mnd .seg button[aria-pressed=true]{background:var(--clay);color:var(--onclay,#fff);font-weight:600}
.mnd .bq,.mnd select{font:inherit;padding:.4rem .6rem;border:1px solid var(--line);background:var(--raised);color:var(--ink);min-height:2.2rem;min-width:10.5rem;max-width:100%}
.mnd .chips{display:flex;flex-wrap:wrap;gap:.35rem;margin:.2rem 0 1rem}.mnd .chips button{font:inherit;font-size:.78rem;padding:.25rem .6rem;border:1px solid var(--line);background:var(--raised);color:var(--soft);cursor:pointer}.mnd .chips button[aria-pressed=true]{color:var(--ink);border-color:var(--clay)}
.mnd .kp{display:grid;grid-template-columns:repeat(auto-fit,minmax(9rem,1fr));gap:.6rem;margin:.6rem 0 1rem}.mnd .kp>div{border:1px solid var(--line);background:var(--raised);padding:.6rem .8rem}.mnd .kp b{display:block;font-size:1.5rem}.mnd .kp span{font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--soft)}
.mnd .li{list-style:none;margin:0;padding:0}.mnd .li li{border-top:1px solid var(--line);padding:.6rem 0}.mnd .li a{color:var(--ink);text-decoration:none;font-weight:600;line-height:1.35}.mnd .li a:hover{text-decoration:underline}
.mnd .meta{display:flex;flex-wrap:wrap;gap:.3rem .7rem;font-size:.76rem;color:var(--soft);margin-top:.2rem}.mnd .tg{border:1px solid var(--line);padding:0 .4rem;font-size:.7rem;letter-spacing:.05em}.mnd .tg.a{border-color:var(--clay);color:var(--clay)}.mnd .tg.l{border-color:var(--indigo);color:var(--indigo)}.mnd .tg.e{border-color:#C9A227;color:#C9A227}
.mnd .cols>div{min-width:0}.mnd .nota{font-size:.8rem;color:var(--soft);margin:.5rem 0}.mnd .cols{display:grid;grid-template-columns:1fr 1fr;gap:1.4rem}@media(max-width:820px){.mnd .cols{grid-template-columns:1fr}}
.mnd table{width:100%;border-collapse:collapse;font-size:.85rem}.mnd td,.mnd th{padding:.4rem .3rem;border-top:1px solid var(--line);text-align:left}.mnd td.n{text-align:right;white-space:nowrap}.mnd .ok{color:var(--pos)}.mnd .er{color:var(--neg)}
.mnd .dl{font-size:.72rem;margin-left:.4rem;color:var(--soft)}.mnd .dl.up{color:var(--pos)}.mnd .dl.dn{color:var(--neg)}.mnd .bar{display:block;height:.35rem;background:var(--line);margin-top:.25rem}.mnd .bar i{display:block;height:100%;background:var(--indigo)}
.mnd .lead{display:grid;grid-template-columns:repeat(auto-fill,minmax(17rem,1fr));gap:.8rem;margin:.4rem 0 1rem}.mnd .card{border:1px solid var(--line);background:var(--raised);padding:.8rem .9rem;border-left:3px solid var(--indigo)}.mnd .card.a{border-left-color:var(--clay)}.mnd .card h4{margin:.1rem 0 .4rem;font-size:1rem;line-height:1.3}.mnd .card h4 a{color:var(--ink);text-decoration:none}.mnd .card h4 a:hover{text-decoration:underline}.mnd .card details{font-size:.8rem;color:var(--soft);margin-top:.4rem}.mnd .card summary{cursor:pointer}.mnd .card details a{color:var(--ink)}.mnd .card .why{font-size:.72rem;color:var(--soft);margin-top:.4rem}
.mnd .cp{font:inherit;border:1px solid var(--clay);background:var(--raised);color:var(--ink);padding:.4rem .8rem;cursor:pointer;min-height:2.2rem}.mnd .terms{display:flex;flex-wrap:wrap;gap:.35rem}.mnd .terms button{font:inherit;font-size:.8rem;border:1px solid var(--line);background:var(--raised);color:var(--ink);padding:.2rem .55rem;cursor:pointer}.mnd .terms button small{color:var(--soft);margin-left:.3rem}
.mnd label.i{display:inline-flex;gap:.35rem;align-items:center;font-size:.85rem}.mnd details.st summary{cursor:pointer;color:var(--soft);font-size:.85rem;margin:.4rem 0}
.mnd .vac{border:1px dashed var(--line);padding:1rem;color:var(--soft)}@media print{body *{visibility:hidden!important}#mnd,#mnd *{visibility:visible!important}#mnd{position:absolute;left:0;top:0;width:100%}.mnd .tb,.mnd .chips,.mnd .terms{display:none!important}}`;
let cssOk=false;const css=()=>{if(cssOk)return;cssOk=true;const s=document.createElement('style');s.textContent=CSS;document.head.appendChild(s)};
const dlt=(v,p)=>{const d=v-p;return d===0?'<span class="dl">=</span>':`<span class="dl ${d>0?'up':'dn'}" title="Frente a la ventana anterior de igual duración: ${p}">${d>0?'▲':'▼'} ${Math.abs(d)}</span>`};
const seg=(k,o)=>`<div class="seg" role="group" aria-label="${esc2(k)}">${o.map(x=>`<button type="button" data-mnd="${esc2(k)}:${esc2(x[0])}" aria-pressed="${String(ST[k])===String(x[0])}">${esc2(x[1])}</button>`).join('')}</div>`;
const tags=n=>`${REF.has(n.source)?'<span class="tg" title="Medio de referencia internacional">★</span>':''}${n.arg?'<span class="tg a">ARGENTINA</span>':n.lat?'<span class="tg l">LATAM</span>':''}${n.tipo==='estatal'?'<span class="tg e" title="Medio del Estado: refleja línea oficial">ESTATAL</span>':''}`;
const paisesTop=d=>{const m={};d.base.forEach(n=>paisesDe(n).forEach(p=>{m[p]=(m[p]||0)+1}));return Object.entries(m).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};

const bloques=d=>{
 const temas=Object.entries(d.tm).sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...temas.map(x=>x[1]));
 const card=({c,sc})=>{const ms=[...c.med].sort();return`<div class="card${c.arg?' a':''}"><div class="meta" style="margin:0 0 .2rem"><span>${esc2(c.tema)}</span>${tags(c.rep)}${c.lat&&!c.arg?'<span class="tg l">LATAM</span>':''}</div><h4><a href="${esc2(url(c.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(c.rep.title,150))}</a></h4><div class="meta"><span><b>${c.m}</b> diario${c.m===1?'':'s'}</span><span><b>${c.r}</b> región${c.r===1?'':'es'}</span><span>${esc2(fmtSaltaTS(c.last))}${c.last?' ('+hace(c.last,d.tmax)+')':''}</span></div>${c.n>1?`<details><summary>Quiénes la publicaron (${ms.length})</summary>${c.items.slice().sort((a,b)=>cmpMnd(a,b,'desc')).map(x=>`<div><a href="${esc2(url(x.link))}" target="_blank" rel="noopener noreferrer">${esc2(x.source)}</a> · ${esc2(fmtSaltaTS(ts(x)||x.published_iso))} · ${esc2(cut(x.title,85))}</div>`).join('')}</details>`:`<div class="meta">${esc2(c.rep.source)}</div>`}<div class="why">Puntaje ${sc.toFixed(1)} · criterios objetivos de cobertura y regiones</div></div>`};
 const reg=REG.map(r=>[r,d.rg[r]]).filter(x=>x[1]),mr=Math.max(1,...reg.map(x=>x[1].n));
 return`<h3 class="sh2">Lo más cubierto en el período</h3><div class="lead">${d.top.length?d.top.map(card).join(''):'<div class="vac">Sin novedades de múltiples diarios en esta ventana temporal.</div>'}</div>
 ${d.porRegion.length?`<h3 class="sh2">Por región</h3><div class="lead">${d.porRegion.map(([r,c])=>`<div class="card${c.arg?' a':''}"><div class="meta" style="margin:0 0 .2rem"><b>${esc2(r)}</b><span>${esc2(c.tema)}</span></div><h4><a href="${esc2(url(c.rep.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(c.rep.title,130))}</a></h4><div class="meta"><span>${esc2(c.rep.source)}</span><span>${esc2(fmtSaltaTS(c.last))}</span></div></div>`).join('')}</div>`:''}
 <div class="cols"><div><h3 class="sh2">Temas</h3><div style="overflow:auto"><table><tbody>${temas.map(([k,v])=>`<tr><td><a href="#/mundo" data-mnd="tema:${esc2(ST.tema===k?'':k)}" style="color:var(--ink);${ST.tema===k?'font-weight:700':''}">${esc2(k)}</a><span class="bar"><i style="width:${Math.round(v/mx*100)}%"></i></span></td><td class="n">${nf(v)}${d.prevOk?dlt(v,d.tp[k]||0):''}</td></tr>`).join('')}</tbody></table></div></div>
 <div><h3 class="sh2">Términos frecuentes</h3>${d.terms.length?`<div class="terms">${d.terms.map(t=>`<button type="button" data-mnd="q:${esc2(t.w)}">${esc2(t.w)}<small>${t.m}</small></button>`).join('')}</div>`:'<div class="vac">Sin términos repetidos en la ventana.</div>'}
 <h3 class="sh2">Cobertura regional</h3><div style="overflow:auto"><table><tbody>${reg.map(([r,o])=>`<tr><td><a href="#/mundo" data-mnd="region:${esc2(ST.region===r?'':r)}" style="color:var(--ink);${ST.region===r?'font-weight:700':''}">${esc2(r)}</a><span class="bar"><i style="width:${Math.round(o.n/mr*100)}%"></i></span></td><td class="n">${nf(o.n)} · ${o.m.size} diarios</td></tr>`).join('')}</tbody></table></div></div></div>`};

const PAL=['#4E79A7','#F28E2B','#59A14F','#E15759','#B07AA1','#76B7B2','#EDC948','#9C755F','#FF9DA7','#8CD17D','#86BCB6','#BAB0AC'];
const colT=t=>PAL[Math.max(0,Object.keys(PESO).indexOf(t))%PAL.length];
const svgBars=(rows,fmt,ariaL)=>{const W=640,rh=26,pl=210,pr=60,Hh=rows.length*rh+8,mx=Math.max(1,...rows.map(r=>r.v));
 return`<svg class="ch" viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${esc2(ariaL)}" style="width:100%;height:auto">${rows.map((r,i)=>{const y=4+i*rh,w=(W-pl-pr)*r.v/mx;return`<text x="${pl-6}" y="${y+17}" text-anchor="end" font-size="13" fill="var(--ink)">${esc2(cut(r.l,28))}</text><rect x="${pl}" y="${y+3}" width="${Math.max(1,w)}" height="${rh-8}" fill="${r.c||'var(--indigo)'}"><title>${esc2(r.l)}: ${esc2(fmt(r.v))}</title></rect><text x="${pl+Math.max(1,w)+5}" y="${y+17}" font-size="12" fill="var(--soft)">${esc2(fmt(r.v))}</text>`}).join('')}</svg>`};

const estadisticas=d=>{
 const items=d.base,por={};
 d.cl.forEach(c=>{c.items.forEach(x=>{const o=por[x.source]||(por[x.source]={l:x.source,n:0,a:0,rep:0,t:{},tipo:x.tipo});o.n++;if(x.arg)o.a++;if(c.m>=2)o.rep++;o.t[temaDe(x)]=(o.t[temaDe(x)]||0)+1})});
 const meds=Object.values(por).map(o=>Object.assign(o,{ref:REF.has(o.l),pa:o.n?o.a/o.n:0,pr:o.n?o.rep/o.n:0}));
 const rank=meds.slice().sort((a,b)=>b.n-a.n).slice(0,20);
 return`<div class="cols"><div><h3 class="sh2">Medios en esta ventana</h3>${rank.length?svgBars(rank.map(o=>({l:o.l+(o.ref?' ★':''),v:o.n,c:o.tipo==='estatal'?'#C9A227':o.ref?'var(--clay)':'var(--indigo)'})),v=>nf(v)+' tit.','Ranking de medios'):'<div class="vac">Sin datos en esta ventana.</div>'}</div>
 <div><h3 class="sh2">Cobertura sobre Argentina</h3>${meds.some(o=>o.a>0)?svgBars(meds.filter(o=>o.a>0).sort((a,b)=>b.a-a.a).slice(0,12).map(o=>({l:o.l,v:o.a,c:'var(--clay)'})),v=>nf(v)+' tit.','Medios que cubren Argentina'):'<div class="vac">Sin menciones a Argentina en esta ventana.</div>'}</div></div>`;
};

const resumenTxt=d=>{const L=['NEWAR · Mundo ('+ST.win+' · '+ST.refMode+') · '+fmtSaltaTS(d.ini)+' a '+fmtSaltaTS(d.tmax),''];d.top.forEach(({c},i)=>L.push((i+1)+'. '+c.rep.title+' ('+c.m+' diario(s), '+fmtSaltaTS(c.last)+')'));L.push('','Argentina en prensa internacional:',...d.base.filter(n=>n.arg).sort((a,b)=>cmpMnd(a,b,'desc')).slice(0,10).map(n=>'· '+n.source+' ['+fmtSaltaTS(ts(n)||n.published_iso)+']: '+n.title+' '+n.link));return L.join('\n')};

async function pinta(){
 const el=document.getElementById('mnd');if(!el)return;
 try{await need('mundo','mundost')}catch(e){}
 if(!document.getElementById('mnd'))return;
 const d=calc(),st=((typeof S!=='undefined'&&S.mundost)||{}).medios||{};
 if(!d.all.length){el.innerHTML=`<div class="vac" role="status"><b>Todavía no hay titulares internacionales cargados.</b></div>`;return}
 const medios=Object.entries(d.base.reduce((a,n)=>{a[n.source]=(a[n.source]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
 const f=filtrado(d),lista=f.slice(0,80);
 const arg=d.base.filter(n=>n.arg).sort((a,b)=>cmpMnd(a,b,'desc')),lat=d.base.filter(n=>n.lat&&!n.arg);
 const tr=n=>`<li><a href="${esc2(url(n.link))}" target="_blank" rel="noopener noreferrer">${esc2(cut(n.title,200))}</a><div class="meta"><span>${esc2(n.source)}</span><span>${esc2(n.country||'')}</span><span>${esc2((n.lang||'').toUpperCase())}</span><span>${esc2(temaDe(n))}</span><span>Pub. (Salta): ${esc2(fmtSaltaTS(ts(n)||n.published_iso))}</span>${n.collected_at?`<span>Captura: ${esc2(fmtSaltaTS(n.collected_at))}</span>`:''}${tags(n)}</div></li>`;
 const ok=Object.values(st).filter(v=>v.state==='ok').length,mal=Object.entries(st).filter(([k,v])=>v.state!=='ok');
 const filtros=!!(ST.medio||ST.ambito||ST.q||ST.lang||ST.tema||ST.region||ST.pais||ST.tipo);
 const refTxt=ST.refMode==='realtime'?'referencia tiempo real':'último corte recolectado ('+fmtSaltaTS(d.tmax)+')';

 el.innerHTML=
 `<p class="lede">Prensa internacional con ventana de <b>${esc2(ST.win==='hist'?'Todo el historial':ST.win)}</b> (${esc2(refTxt)}, hora <code>America/Argentina/Salta</code>). ${d.excludedOld?`<b>${nf(d.excludedOld)}</b> notas antiguas capturadas tarde excluidas.`:''}</p>
 <div class="tb">${seg('vista',[['','Panorama'],['est','Estadísticas']])}${seg('win',[['6h','6 h'],['12h','12 h'],['24h','24 h'],['7d','7 días'],['custom','Personalizado'],['hist','Todo']])}${seg('refMode',[['dataset','Ref: Último corte'],['realtime','Ref: Tiempo real']])}${seg('sort',[['desc','Más recientes'],['asc','Cronológico (antiguo → nuevo)']])}</div>
 ${ST.win==='custom'?`<div class="tb"><label class="nota">Desde <input type="datetime-local" id="mnd-cf" value="${esc2(ST.customFrom)}"></label><label class="nota">Hasta <input type="datetime-local" id="mnd-ct" value="${esc2(ST.customTo)}"></label><button type="button" class="cp" data-mnd-apply>Aplicar rango</button></div>`:''}
 <div class="tb">${seg('ambito',[['','Todo'],['arg','Argentina'],['lat','Argentina + Latam']])}${seg('tipo',[['','Todo tipo'],['ref','Referencia ★'],['estatal','Estatales'],['otros','Indep. / otros']])}<label class="i"><input type="checkbox" data-mnd-dep ${ST.dep?'checked':''}> Incluir deportes</label></div>
 <div class="tb"><select id="mndm" aria-label="Filtrar por diario"><option value="">Todos los diarios (${nf(medios.length)})</option>${medios.map(([k,v])=>`<option value="${esc2(k)}"${ST.medio===k?' selected':''}>${esc2(k)} · ${v}</option>`).join('')}</select><select id="mndr" aria-label="Filtrar por región"><option value="">Todas las regiones</option>${REG.filter(r=>d.rg[r]).map(r=>`<option value="${esc2(r)}"${ST.region===r?' selected':''}>${esc2(r)} · ${d.rg[r].n}</option>`).join('')}</select><select id="mndl" aria-label="Filtrar por idioma"><option value="">Todos los idiomas</option>${Object.entries(d.base.reduce((a,n)=>{a[n.lang]=(a[n.lang]||0)+1;return a},{})).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<option value="${esc2(k)}"${ST.lang===k?' selected':''}>${esc2(LANGN[k]||k)} · ${v}</option>`).join('')}</select><select id="mndp" aria-label="Titulares sobre un país"><option value="">Sobre cualquier país</option>${paisesTop(d).map(([k,v])=>`<option value="${esc2(k)}"${ST.pais===k?' selected':''}>Sobre ${esc2(k)} · ${v}</option>`).join('')}</select><select id="mndt" aria-label="Filtrar por tema"><option value="">Todos los temas</option>${Object.keys(d.tm).sort().map(t=>`<option value="${esc2(t)}"${ST.tema===t?' selected':''}>${esc2(t)}</option>`).join('')}</select><input type="search" id="mndq" class="bq" placeholder="Buscar en titulares… (\"frase\", -excluir)" aria-label="Buscar en titulares" value="${esc2(ST.q)}"><button type="button" class="cp" data-mnd-copy>Copiar resumen</button><button type="button" class="cp" data-mnd-print>Imprimir</button>${filtros?'<button type="button" class="cp" data-mnd-clear>Quitar filtros</button>':''}</div>
 <div class="kp"><div><b>${nf(d.base.length)}</b><span>titulares${d.prevOk?dlt(d.base.length,d.prev.length):''}</span></div><div><b>${nf(d.medios)}</b><span>diarios</span></div><div><b>${nf(Object.keys(d.rg).length)}</b><span>regiones</span></div><div><b>${nf(arg.length)}</b><span>sobre Argentina</span></div><div><b>${nf(d.excludedOld)}</b><span>viejas excluidas</span></div></div>
 ${ST.vista==='est'?estadisticas(d):bloques(d)}
 <div class="cols" ${ST.vista==='est'?'style="display:none"':''}><div><h3 class="sh2">${filtros?'Titulares filtrados':'Titulares del período'} (${nf(f.length)})</h3>${lista.length?`<ul class="li">${lista.map(tr).join('')}</ul>${f.length>lista.length?`<p class="nota">Se muestran los ${lista.length} primeros según el orden elegido.</p>`:''}`:'<div class="vac">Sin novedades verificadas en ese período o con esos filtros.</div>'}</div>
 <div><h3 class="sh2">Argentina en la prensa internacional</h3>${arg.length?`<ul class="li">${arg.slice(0,10).map(tr).join('')}</ul>`:'<div class="vac">Sin titulares extranjeros sobre Argentina en este período.</div>'}
 <h3 class="sh2">Estado de fuentes internacionales</h3><p class="nota"><b>${ok}</b> de <b>${Object.keys(st).length}</b> fuentes respondieron en el último corte.</p>${mal.length?`<details class="st"><summary>Ver ${mal.length} fuentes con error o sin resultados</summary><div style="overflow:auto"><table><tbody>${mal.map(([k,v])=>`<tr><td>${esc2(k)}</td><td class="er">${esc2(v.state==='error'?'con error':'sin resultados')}</td></tr>`).join('')}</tbody></table></div></details>`:''}</div></div>`;
}
V.mundo=()=>{css();setTimeout(pinta,0);return`<h2 class="sec">Mundo · prensa internacional</h2><div class="mnd" id="mnd"><p class="vac" role="status">Cargando titulares…</p></div>`};
try{if(!TABS.some(t=>t[0]==='mundo'))TABS.splice(2,0,['mundo','Mundo'])}catch(e){}
try{if(typeof TGRP!=='undefined'&&TGRP[0]&&!TGRP[0][1].includes('mundo'))TGRP[0][1].splice(2,0,'mundo')}catch(e){}
try{NEEDS.mundo=['mundo','mundost']}catch(e){}
document.addEventListener('click',e=>{
 const t=e.target;if(!t||!t.closest)return;
 const cp=t.closest('#mnd [data-mnd-copy]');
 if(cp){const tx=resumenTxt(calc());const ok=m=>{const x=cp.textContent;cp.textContent=m;setTimeout(()=>{if(cp.isConnected)cp.textContent=x},1800)};try{if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(tx).then(()=>ok('Copiado'),()=>ok('No se pudo copiar'));return}}catch(x){}try{const ta=document.createElement('textarea');ta.value=tx;ta.style.cssText='position:fixed;opacity:0';document.body.appendChild(ta);ta.select();const r=document.execCommand('copy');ta.remove();ok(r?'Copiado':'No se pudo copiar')}catch(x){ok('No se pudo copiar')}return}
 if(t.closest('#mnd [data-mnd-print]')){window.print();return}
 if(t.closest('#mnd [data-mnd-clear]')){ST.medio=ST.ambito=ST.q=ST.lang=ST.tema=ST.region=ST.pais=ST.tipo='';pinta();return}
 if(t.closest('#mnd [data-mnd-apply]')){const cf=document.getElementById('mnd-cf'),ct=document.getElementById('mnd-ct');if(cf)ST.customFrom=cf.value;if(ct)ST.customTo=ct.value;ST.win='custom';pinta();return}
 const b=t.closest('#mnd [data-mnd]');if(!b)return;e.preventDefault();const a=b.getAttribute('data-mnd'),i=a.indexOf(':'),k=a.slice(0,i),v=a.slice(i+1);ST[k]=v;pinta()});
document.addEventListener('change',e=>{const i=e.target;if(!i||!i.closest||!i.closest('#mnd'))return;
 if(i.id==='mndm')ST.medio=i.value;else if(i.id==='mndr')ST.region=i.value;else if(i.id==='mndt')ST.tema=i.value;else if(i.id==='mndl')ST.lang=i.value;else if(i.id==='mndp')ST.pais=i.value;else if(i.id==='mndo')ST.orden=i.value;else if(i.hasAttribute('data-mnd-dep'))ST.dep=i.checked?1:0;else if(i.hasAttribute('data-mnd-ref'))ST.ref=i.checked?1:0;else return;pinta()});
let tq=null;document.addEventListener('input',e=>{const i=e.target;if(!i||i.id!=='mndq')return;clearTimeout(tq);tq=setTimeout(async()=>{ST.q=i.value.trim();await pinta();const n=document.getElementById('mndq');if(n){n.focus();const l=n.value.length;try{n.setSelectionRange(l,l)}catch(x){}}},300)});
window.NewarMundo={calc,agrupa,temaDe,estado:ST};
})();
