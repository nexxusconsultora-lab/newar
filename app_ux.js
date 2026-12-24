/* efecto foco: la luz de las tarjetas sigue al mouse (solo decoración) */
(function(){var t=null;document.addEventListener('pointermove',function(e){if(e.pointerType==='touch'||t)return;var c=e.target.closest&&e.target.closest('.card,.trust li,.person,.pnl,.box');if(!c)return;t=requestAnimationFrame(function(){t=null;var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')})},{passive:true})})();
/* pantalla completa: el cursor se oculta tras 4 s sin moverlo (ideal para proyectar) */
(function(){var b=document.body,t;function w(){b.classList.remove('idle');clearTimeout(t);t=setTimeout(function(){if(b.classList.contains('hud'))b.classList.add('idle')},4000)}['pointermove','pointerdown','keydown','wheel'].forEach(function(n){document.addEventListener(n,w,{passive:true})});w()})();
/* guardia de contraste: si un rótulo quedara con letras del mismo tono que su fondo (blanco sobre blanco), se corrige solo */
(function(){var q=[],tm=null,SEL='span,i,b,em,strong,a,button,label,li,small,td,th,div';
function L(c){var m=c.match(/[\d.]+/g);if(!m||m.length<3)return null;if(m.length>3&&+m[3]<.5)return null;var f=function(v){v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)};return .2126*f(+m[0])+.7152*f(+m[1])+.0722*f(+m[2])}
function chk(el){if(el.nodeType!==1||el.getAttribute('data-cg'))return;var t=el.textContent;if(!t||t.length>60)return;var cs=getComputedStyle(el);if(cs.backgroundImage!=='none')return;var b=L(cs.backgroundColor);if(b==null)return;var f=L(cs.color);if(f==null)return;if(el.getAnimations&&el.getAnimations().length){setTimeout(function(){chk(el)},350);return}el.setAttribute('data-cg','1');if((Math.max(b,f)+.05)/(Math.min(b,f)+.05)<2.2){el.style.setProperty('color',b>.4?'#17191D':'#FFFFFF','important');el.setAttribute('data-cgc','1')}}
function scan(r){if(r.nodeType!==1)return;chk(r);var n=r.querySelectorAll(SEL);for(var i=0;i<n.length&&i<800;i++)chk(n[i])}
function reset(){document.querySelectorAll('[data-cgc]').forEach(function(e){e.style.removeProperty('color');e.removeAttribute('data-cgc')});document.querySelectorAll('[data-cg]').forEach(function(e){e.removeAttribute('data-cg')});scan(document.body)}
new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){q.push(n)})});if(!tm)tm=setTimeout(function(){tm=null;q.splice(0).forEach(scan)},120)}).observe(document.body,{childList:true,subtree:true});
new MutationObserver(function(){setTimeout(reset,60)}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
var ta=null;function again(){document.querySelectorAll('[data-cgc]').forEach(function(e){e.style.removeProperty('color');e.removeAttribute('data-cgc');e.removeAttribute('data-cg');chk(e)})}
new MutationObserver(function(){clearTimeout(ta);ta=setTimeout(again,250)}).observe(document.body,{attributes:true,attributeFilter:['class'],subtree:true});
setTimeout(function(){scan(document.body)},300)})();
/* NEWAR (arriba a la izquierda) lleva siempre al Inicio */
(function(){var h=document.querySelector('nav h1');if(!h)return;h.setAttribute('role','link');h.setAttribute('tabindex','0');h.setAttribute('aria-label','NEWAR: ir al inicio');
function go(){if(location.hash==='#/inicio'||location.hash===''||location.hash==='#/'){window.scrollTo({top:0,behavior:'smooth'})}else{location.hash='#/inicio'}}
h.addEventListener('click',go);h.addEventListener('keydown',function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}})})();
/* v9: barra de progreso, aviso sin conexión, atajos "g + letra", ayuda con "?", contadores en vivo del menú de la portada */
(function(){
var d=document;
var rp=d.createElement('div');rp.id='rp';rp.setAttribute('aria-hidden','true');d.body.appendChild(rp);
var tk=0;function prog(){if(tk)return;tk=requestAnimationFrame(function(){tk=0;var h=d.documentElement.scrollHeight-innerHeight;rp.style.width=(h>0?Math.min(100,scrollY/h*100):0)+'%'})}
addEventListener('scroll',prog,{passive:true});addEventListener('resize',prog);prog();
var off=null;function onOff(){if(off)return;off=d.createElement('div');off.id='offl';off.setAttribute('role','status');off.textContent='Sin conexión: estás viendo los últimos datos que se cargaron.';d.body.appendChild(off)}
function onOn(){if(off){off.remove();off=null}}
addEventListener('offline',onOff);addEventListener('online',onOn);if(navigator.onLine===false)onOff();
var G={i:['inicio','Inicio'],d:['diario','Diario'],e:['estrategia','Estrategia'],s:['sesiones','Sesiones'],p:['personas','Personas'],m:['menciones','Menciones'],t:['temas','Temas'],r:['red','Red'],f:['fuentes','Fuentes'],c:['calidad','Calidad de datos']};
var hint=d.createElement('div');hint.id='kbd';d.body.appendChild(hint);
var kb=d.createElement('div');kb.id='kbh';kb.setAttribute('role','dialog');kb.setAttribute('aria-modal','true');kb.setAttribute('aria-label','Atajos de teclado');
var rows=[['Ctrl + K','Buscar en toda la plataforma'],['/','También abre la búsqueda'],['Alt + N','Abrir el anotador'],['Alt + H','Sala de control (pantalla completa)'],['Esc','Cerrar lo que esté abierto'],['?','Mostrar esta ayuda'],['Y','Copiar el enlace de esta pantalla']];
Object.keys(G).forEach(function(k){rows.push(['G y luego '+k.toUpperCase(),'Ir a '+G[k][1]])});
kb.innerHTML='<div class="bx"><h3>Atajos de teclado</h3><dl>'+rows.map(function(r){return '<dt><kbd>'+r[0].replace(/ \+ /g,'</kbd> + <kbd>').replace(/G y luego (.)/,'G</kbd> y luego <kbd>$1')+'</kbd></dt><dd>'+r[1]+'</dd>'}).join('')+'</dl></div>';
d.body.appendChild(kb);
function shut(){kb.classList.remove('on')}
kb.addEventListener('click',function(e){if(e.target===kb)shut()});
var gp=false,gt=null;function gOff(){gp=false;hint.classList.remove('on');clearTimeout(gt)}
d.addEventListener('keydown',function(e){
 var t=e.target,ty=t&&t.tagName;if(e.key==='Escape'&&kb.classList.contains('on')){shut();return}
 if(e.ctrlKey||e.metaKey||e.altKey)return;
 if(ty==='INPUT'||ty==='TEXTAREA'||ty==='SELECT'||(t&&t.isContentEditable))return;
 if(e.key==='?'){e.preventDefault();kb.classList.toggle('on');return}
 var k=(e.key||'').toLowerCase();
 if(gp){var x=G[k];gOff();if(x){e.preventDefault();location.hash='#/'+x[0]}return}
 if(k==='g'&&!e.shiftKey){gp=true;hint.innerHTML='<kbd>G</kbd> … elegí una letra: I, D, E, S, P, M, T, R, F, C';hint.classList.add('on');gt=setTimeout(gOff,1600)}
});
/* contadores en vivo sobre los nodos de la portada (se leen de las tarjetas de cifras de la misma pantalla) */
var MAP=[[/^personas/,'personas'],[/menciones/,'menciones'],[/^temas/,'temas'],[/^eventos/,'eventos'],[/^noticias/,'medios']];
function NS(n){return d.createElementNS('http://www.w3.org/2000/svg',n)}
function hubUpd(){var hub=d.querySelector('.hub');if(!hub)return;var vals={};d.querySelectorAll('.grid .card').forEach(function(c){var n=c.querySelector('.n'),l=c.querySelector('.l');if(!n||!l)return;var v=n.textContent.trim(),lb=l.textContent.trim().toLowerCase();if(!/^[\d.,]+\s?[kKmM]?$/.test(v))return;MAP.forEach(function(m){if(m[0].test(lb)&&!(m[1] in vals))vals[m[1]]=v})});
 var sig=JSON.stringify(vals);if(hub.getAttribute('data-sig')===sig)return;hub.setAttribute('data-sig',sig);
 hub.querySelectorAll('.hb').forEach(function(e){e.remove()});
 hub.querySelectorAll('a.hn:not(.hcen)').forEach(function(a){var k=(a.getAttribute('href')||'').replace('#/','');if(!(k in vals))return;var c=a.querySelector('.hc');if(!c)return;var cx=+c.getAttribute('cx'),cy=+c.getAttribute('cy'),v=vals[k],w=v.length*7+12;var g=NS('g');g.setAttribute('class','hb');var ix=230-cx,iy=190-cy,il=Math.hypot(ix,iy)||1;g.setAttribute('transform','translate('+(cx+ix/il*38-w/2).toFixed(1)+','+(cy+iy/il*38-8.5).toFixed(1)+')');var r=NS('rect');r.setAttribute('width',w);r.setAttribute('height',17);r.setAttribute('rx',8.5);var tx=NS('text');tx.setAttribute('x',w/2);tx.setAttribute('y',12.5);tx.setAttribute('text-anchor','middle');tx.textContent=v;g.appendChild(r);g.appendChild(tx);a.appendChild(g)})}
var tm=null;new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;hubUpd()},250)}).observe(d.body,{childList:true,subtree:true});setTimeout(hubUpd,500);
})();
/* v10: pantallas vistas hace poco, copiar enlace (tecla Y) e instalar como app */
(function(){var d=document,LS='newar_recientes_v1';
function rd(){try{var a=JSON.parse(localStorage.getItem(LS)||'[]');return Array.isArray(a)?a:[]}catch(e){return[]}}
function wr(a){try{localStorage.setItem(LS,JSON.stringify(a.slice(0,6)))}catch(e){}}
function cur(){var m=(location.hash||'').match(/^#\/([a-z]+)/);return m?m[1]:null}
function track(){var c=cur();if(!c||c==='inicio')return;var a=rd().filter(function(x){return x!==c});a.unshift(c);wr(a)}
addEventListener('hashchange',track);track();
function lab(id){var a=d.querySelector('nav .tabs a[href="#/'+id+'"]');if(!a)return null;var em=getComputedStyle(a).getPropertyValue('--em').replace(/["']/g,'').trim();return {t:a.textContent.trim(),e:em}}
function rcnUpd(){if(cur()!=='inicio'&&location.hash!==''&&location.hash!=='#/')return;var tr=d.querySelector('.trust');if(!tr)return;var items=rd().map(function(id){var l=lab(id);return l?{id:id,l:l}:null}).filter(Boolean).slice(0,5);var ex=d.getElementById('rcn');
 if(!items.length){if(ex)ex.remove();return}
 var sig=items.map(function(i){return i.id}).join(',');if(ex&&ex.getAttribute('data-sig')===sig&&ex.previousElementSibling===tr)return;if(ex)ex.remove();
 var n=d.createElement('div');n.id='rcn';n.className='rcn';n.setAttribute('data-sig',sig);var sp=d.createElement('span');sp.textContent='Visto hace poco';n.appendChild(sp);
 items.forEach(function(i){var a=d.createElement('a');a.href='#/'+i.id;a.textContent=(i.l.e?i.l.e+' ':'')+i.l.t;n.appendChild(a)});tr.insertAdjacentElement('afterend',n)}
var tm=null;new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;rcnUpd()},250)}).observe(d.body,{childList:true,subtree:true});addEventListener('hashchange',function(){setTimeout(rcnUpd,400)});setTimeout(rcnUpd,600);
var tt=null;function toast(t){var e=d.getElementById('tst');if(!e){e=d.createElement('div');e.id='tst';e.setAttribute('role','status');d.body.appendChild(e)}e.textContent=t;e.style.display='block';clearTimeout(tt);tt=setTimeout(function(){e.style.display='none'},1800)}
function copy(){var u=location.href;function ok(){toast('Enlace copiado')}function fb(){var t=d.createElement('textarea');t.value=u;t.style.position='fixed';t.style.opacity='0';d.body.appendChild(t);t.select();try{d.execCommand('copy');ok()}catch(e){toast('No se pudo copiar')}t.remove()}
 if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(u).then(ok,fb)}else fb()}
d.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target,ty=t&&t.tagName;if(ty==='INPUT'||ty==='TEXTAREA'||ty==='SELECT'||(t&&t.isContentEditable))return;if((e.key||'').toLowerCase()==='y'){e.preventDefault();copy()}});
var dip=null,NO='newar_pwa_no';function no(){try{return localStorage.getItem(NO)==='1'}catch(e){return false}}
addEventListener('beforeinstallprompt',function(e){e.preventDefault();dip=e;if(no()||d.getElementById('pwa'))return;var b=d.createElement('div');b.id='pwa';b.setAttribute('role','region');b.setAttribute('aria-label','Instalar la aplicación');b.innerHTML='<span>📲 Instalá NEWAR como app en este dispositivo</span><button class="ok" type="button">Instalar</button><button type="button" aria-label="No mostrar de nuevo">✕</button>';
 b.querySelector('.ok').onclick=function(){b.remove();if(dip){dip.prompt();dip=null}};b.querySelectorAll('button')[1].onclick=function(){try{localStorage.setItem(NO,'1')}catch(x){}b.remove()};d.body.appendChild(b)});
addEventListener('appinstalled',function(){var b=d.getElementById('pwa');if(b)b.remove();toast('NEWAR instalada')});
})();
/* v11: ajustes guardados en el dispositivo, acciones rápidas, saltar al contenido, ahorro de batería y aviso amable de errores */
(function(){var d=document,H=d.documentElement,K='newar_ajustes_v1';
var def={dens:0,grain:1,anim:1,hc:0};
function load(){try{var o=JSON.parse(localStorage.getItem(K)||'{}');return Object.assign({},def,o)}catch(e){return Object.assign({},def)}}
function save(o){try{localStorage.setItem(K,JSON.stringify(o))}catch(e){}}
var A=load();
function apply(){H.classList.toggle('dens',!!A.dens);H.classList.toggle('no-grain',!A.grain);H.classList.toggle('no-anim',!A.anim);H.classList.toggle('hc',!!A.hc)}apply();
var kb=d.getElementById('kbh');if(!kb)return;var bx=kb.querySelector('.bx');if(!bx)return;
bx.querySelector('h3').textContent='Atajos y ajustes';
var x=d.createElement('button');x.className='x';x.type='button';x.setAttribute('aria-label','Cerrar');x.textContent='✕';x.onclick=function(){kb.classList.remove('on')};bx.insertBefore(x,bx.firstChild);
var top=d.createElement('div');
top.innerHTML='<h4>Acciones rápidas</h4><div class="acts"><button type="button" data-a="copy">🔗 Copiar enlace</button><button type="button" data-a="print">🖨️ Imprimir o guardar PDF</button><button type="button" data-a="full">🖥️ Pantalla completa</button>'+(navigator.share?'<button type="button" data-a="share">📤 Compartir</button>':'')+'</div>'
 +'<h4>Ajustes</h4><div class="set">'
 +'<label><input type="checkbox" data-k="dens"><span>Vista compacta<small>Menos espacio entre elementos, entra más en pantalla.</small></span></label>'
 +'<label><input type="checkbox" data-k="grain"><span>Textura de fondo<small>Apagala si tu dispositivo va lento.</small></span></label>'
 +'<label><input type="checkbox" data-k="anim"><span>Animaciones<small>Apagadas, la página se mueve menos.</small></span></label>'
 +'<label><input type="checkbox" data-k="hc"><span>Alto contraste<small>Bordes y textos secundarios más marcados.</small></span></label>'
 +'</div><button type="button" class="rst">Restablecer ajustes</button><h4>Atajos de teclado</h4>';
var h3=bx.querySelector('h3');h3.insertAdjacentElement('afterend',top);
function sync(){top.querySelectorAll('input[data-k]').forEach(function(i){i.checked=!!A[i.getAttribute('data-k')]})}sync();
top.addEventListener('change',function(e){var k=e.target.getAttribute&&e.target.getAttribute('data-k');if(!k)return;A[k]=e.target.checked?1:0;save(A);apply()});
top.querySelector('.rst').onclick=function(){A=Object.assign({},def);save(A);apply();sync()};
top.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-a]');if(!b)return;var a=b.getAttribute('data-a');
 if(a==='copy'){d.dispatchEvent(new KeyboardEvent('keydown',{key:'y',bubbles:true}));return}
 if(a==='print'){kb.classList.remove('on');setTimeout(function(){print()},150);return}
 if(a==='full'){kb.classList.remove('on');var h=d.getElementById('hudb');if(h)h.click();return}
 if(a==='share'){navigator.share({title:d.title,url:location.href}).catch(function(){})}});
/* entrada visible en el pie de página */
function addFt(){d.querySelectorAll('footer').forEach(function(f){if(f.querySelector('.ftl'))return;var fb=d.createElement('button');fb.type='button';fb.className='ftl';fb.textContent='⌨️ Atajos y ajustes';fb.onclick=function(){kb.classList.add('on')};f.appendChild(fb)})}
var ft=null;new MutationObserver(function(){if(ft)return;ft=setTimeout(function(){ft=null;addFt()},200)}).observe(d.body,{childList:true,subtree:true});addFt();
/* saltar al contenido (accesibilidad con teclado) */
var sk=d.createElement('button');sk.type='button';sk.className='skip';sk.textContent='Saltar al contenido';sk.onclick=function(){var w=d.querySelector('.wrap');if(w){w.setAttribute('tabindex','-1');w.focus();w.scrollIntoView()}};d.body.insertBefore(sk,d.body.firstChild);
/* ahorro de batería: pausar las animaciones del menú de la portada cuando la pestaña no se ve */
d.addEventListener('visibilitychange',function(){var s=d.querySelector('.hub');if(!s||!s.pauseAnimations)return;if(d.hidden)s.pauseAnimations();else s.unpauseAnimations()});
/* si algo falla, avisar sin asustar (máximo una vez cada 20 s) */
var last=0;function warn(){var n=Date.now();if(n-last<20000)return;last=n;var e=d.getElementById('tst');if(!e){e=d.createElement('div');e.id='tst';e.setAttribute('role','status');d.body.appendChild(e)}e.textContent='Algo no se cargó bien. Probá actualizar con el botón ↻.';e.style.display='block';setTimeout(function(){e.style.display='none'},4000)}
addEventListener('error',function(ev){if(ev instanceof ErrorEvent)warn()});addEventListener('unhandledrejection',warn);
})();
/* v12: mapa de Salta a pantalla completa: ✕ para salir, 🎨 para cambiar qué se pinta, teclas + - 0 y pantalla completa real del navegador */
(function(){var d=document,mc=false,ours=false,tm=null;
function g(){return d.querySelector('.mgrid.mfs')}
function prep(){var G=g();if(!G){if(d.fullscreenElement&&ours){ours=false;d.exitFullscreen&&d.exitFullscreen().catch(function(){})}return}
 G.classList.toggle('mc',mc);var sv=G.querySelector('svg.mg');if(sv&&sv.viewBox&&sv.viewBox.baseVal&&sv.viewBox.baseVal.height){G.style.setProperty('--mr',(sv.viewBox.baseVal.width/sv.viewBox.baseVal.height).toFixed(4))}
 var z=G.querySelector('.mz');if(!z)return;var x=z.querySelector('button[data-act="mapaFS"]');if(x&&x.textContent!=='✕'){x.textContent='✕';x.title='Salir de pantalla completa (Esc)';x.setAttribute('aria-label','Salir de pantalla completa')}
 if(!z.querySelector('#mzc')&&G.querySelector('.ctl')){var b=d.createElement('button');b.type='button';b.id='mzc';b.textContent='🎨';b.title='Cambiar qué se pinta en el mapa';b.setAttribute('aria-label','Cambiar qué se pinta en el mapa');b.onclick=function(){mc=!mc;G.classList.toggle('mc',mc)};z.appendChild(b)}
 var w=G.querySelector('.mapa-w');if(w&&!w.querySelector('.mzh')){var h=d.createElement('div');h.className='mzh';h.textContent='Arrastrá para mover · rueda o pellizco para acercar · Esc para salir';w.appendChild(h)}}
new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;prep()},60)}).observe(d.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
d.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('.mz button[data-act="mapaFS"]');if(!b)return;setTimeout(function(){var on=!!g();if(on&&!d.fullscreenElement&&d.documentElement.requestFullscreen){ours=true;d.documentElement.requestFullscreen().catch(function(){ours=false})}else if(!on&&d.fullscreenElement&&ours){ours=false;d.exitFullscreen().catch(function(){})}},80)});
d.addEventListener('fullscreenchange',function(){if(!d.fullscreenElement&&ours){ours=false;if(g()&&window.mapaFS)mapaFS()}});
d.addEventListener('keydown',function(e){if(e.ctrlKey||e.metaKey||e.altKey)return;var t=e.target,ty=t&&t.tagName;if(ty==='INPUT'||ty==='TEXTAREA'||ty==='SELECT'||(t&&t.isContentEditable))return;if(!d.querySelector('svg.mg')||!window.mapaZoom)return;var k=e.key;if(k==='+'||k==='='){mapaZoom(.7);e.preventDefault()}else if(k==='-'||k==='_'){mapaZoom(1.4);e.preventDefault()}else if(k==='0'){mapaReset();e.preventDefault()}});
})();
/* v13: los textos "Cargando…" muestran una barrita animada para que se note que la página está trabajando */
(function(){var d=document,tm=null;function mk(){d.querySelectorAll('p.empty,p.note').forEach(function(p){if(!p.classList.contains('ld')&&/^Cargando/i.test(p.textContent.trim()))p.classList.add('ld')})}
new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;mk()},120)}).observe(d.body,{childList:true,subtree:true});mk()})();
/* v15: el mosaico de cifras solo se aplica a la cuadrícula principal de Inicio (no a otras pantallas) */
(function(){var d=document,tm=null;function mk(){var t=d.querySelector('.trust');if(!t)return;var n=t.nextElementSibling;while(n){if(n.classList&&n.classList.contains('grid')){if(!n.classList.contains('mosaic'))n.classList.add('mosaic');return}n=n.nextElementSibling}}
new MutationObserver(function(){if(tm)return;tm=setTimeout(function(){tm=null;mk()},100)}).observe(d.body,{childList:true,subtree:true});mk()})();
/* Menú lateral plegable estilo panel (se recuerda si quedó contraído y avisa con "newar-menu") */
(function(){
var d=document,h=d.documentElement,K='newar_menu_cerrado';
function ls(f){try{return f()}catch(e){return null}}
function abierto(){return !h.classList.contains('sbc')}
var SVG_COLLAPSE='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="M15.5 9.5L13 12l2.5 2.5"/></svg>';
var SVG_EXPAND='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16"/><path d="M13.5 9.5L16 12l-2.5 2.5"/></svg>';
function pintar(){
 var b=d.getElementById('sbt');if(!b)return;
 var a=abierto();
 b.setAttribute('aria-pressed',a?'false':'true');
 b.setAttribute('aria-expanded',a?'true':'false');
 b.setAttribute('aria-controls','tabs');
 b.setAttribute('aria-label',a?'Contraer barra lateral (Alt+B)':'Desplegar barra lateral (Alt+B)');
 b.title=a?'Contraer barra lateral (Alt+B)':'Desplegar barra lateral (Alt+B)';
 b.innerHTML=a?SVG_COLLAPSE:SVG_EXPAND;
}
var tip=null;
function hideTip(){if(tip)tip.classList.remove('on')}
function showTip(a){
 if(abierto()||window.innerWidth<900)return;
 var lb=(a.getAttribute('data-label')||a.textContent||'').trim();if(!lb)return;
 if(!tip){tip=d.createElement('div');tip.id='sbt-tip';tip.setAttribute('role','tooltip');d.body.appendChild(tip)}
 var r=a.getBoundingClientRect();
 tip.textContent=lb;
 tip.style.top=Math.round(r.top+r.height/2)+'px';
 tip.classList.add('on');
}
function syncTabsA11y(){
 d.querySelectorAll('#tabs a').forEach(function(a){
  var lb=(a.textContent||'').replace(/\s+/g,' ').trim();
  if(!lb)return;
  a.setAttribute('data-label',lb);
  a.setAttribute('title',lb);
  a.setAttribute('aria-label',lb);
 });
}
function alternar(){
 h.classList.toggle('sbc');
 ls(function(){localStorage.setItem(K,abierto()?'0':'1')});
 hideTip();
 pintar();
 try{window.dispatchEvent(new Event('newar-menu'))}catch(e){}
}
window.NewarMenu={alternar:alternar,abierto:abierto};
if(ls(function(){return localStorage.getItem(K)})==='1')h.classList.add('sbc');
var row=d.querySelector('nav.top .row'),brand=row&&row.querySelector('h1');
if(brand&&!d.getElementById('sbt')){
 brand.insertAdjacentHTML('beforebegin','<button class="lv" id="sbt" type="button" aria-pressed="false" aria-expanded="true"></button>');
}else if(!d.getElementById('sbt')){
 var g=d.getElementById('gsb');
 if(g)g.insertAdjacentHTML('beforebegin','<button class="lv" id="sbt" type="button" aria-pressed="false" aria-expanded="true"></button>');
}
var b=d.getElementById('sbt');if(b)b.addEventListener('click',alternar);
pintar();
syncTabsA11y();
var tabsEl=d.getElementById('tabs');
if(tabsEl){
 new MutationObserver(syncTabsA11y).observe(tabsEl,{childList:true,subtree:true});
 tabsEl.addEventListener('pointerover',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');if(a)showTip(a)});
 tabsEl.addEventListener('pointerout',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');if(a&&(!e.relatedTarget||!a.contains(e.relatedTarget)))hideTip()});
 tabsEl.addEventListener('focusin',function(e){var a=e.target&&e.target.closest&&e.target.closest('a');if(a)showTip(a)});
 tabsEl.addEventListener('focusout',hideTip);
 tabsEl.addEventListener('scroll',hideTip,{passive:true});
 tabsEl.addEventListener('click',hideTip);
}
d.addEventListener('keydown',function(e){if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.code==='KeyB'||e.key==='b'||e.key==='B')&&!/INPUT|SELECT|TEXTAREA/.test((e.target&&e.target.tagName)||'')){e.preventDefault();alternar()}});
})();
