/* ===== Sala de control (HUD): pantalla completa futurista, con barra de titulares en vivo y reloj ===== */
(()=>{
const HUD={on:false,how:'',noAuto:false,fse:false,iv:0,rt:0};
const fsAhora=()=>!!document.fullscreenElement||(matchMedia('(hover:hover) and (pointer:fine)').matches&&innerWidth>=screen.width-1&&innerHeight>=screen.height-1);
const reloj=()=>{const e=document.getElementById('hudclock');if(!e)return;const n=new Date(),o={timeZone:'America/Argentina/Salta'};e.innerHTML='<b>'+n.toLocaleTimeString('es-AR',Object.assign({hour12:false},o))+'</b><span>'+n.toLocaleDateString('es-AR',Object.assign({weekday:'short',day:'2-digit',month:'short'},o))+'</span>'};
const kpis=()=>{const e=document.getElementById('hudk');if(!e)return;const T=window.NewarTemporalCore,now=Date.now(),n=(S.news||[]).filter(x=>{const d=T&&T.toMs?T.toMs(x.published_iso||x.published):pd(x.published_iso);return d&&now-d<864e5&&d<=now+36e5}),md=new Set(n.map(x=>medioKey(x.source))),mm=(typeof MEN!=='undefined'?MEN:[]).filter(m=>m._d&&now-m._d<864e5).length;e.innerHTML='<b>24 H</b>'+n.length+' notas · '+md.size+' medios · '+mm+' menciones'};
const ticker=()=>{const el=document.getElementById('hudtk');if(!el)return;kpis();const T=window.NewarTemporalCore,l=(S.news||[]).slice().sort((a,b)=>T&&T.compareRecords?T.compareRecords(a,b,'desc'):((pd(b.published_iso)||0)-(pd(a.published_iso)||0))).slice(0,16);
 if(!l.length){el.innerHTML='<span>Esperando datos…</span>';return}
 const it=l.map(n=>`<a href="${esc(safe(n.link))}" target="_blank" rel="noopener noreferrer"><i style="background:${medioColor(n.source)}"></i><b>${esc(medioNombre(n.source))}</b>${esc(tituloSinMedio(n))}</a>`).join('');
 el.innerHTML=`<div class="tkt" style="animation-duration:${Math.max(80,Math.round(l.reduce((a,n)=>a+String(n.title||'').length,0)/5))}s">${it}${it}</div>`};
const ROT=['pulso','inicio','diario','estadisticas','mapa','red','medios','hemiciclo'];
const rotSec=()=>{let s=25;try{s=+localStorage.getItem('newar_hud_sec_v1')||25}catch(e){}return Math.max(5,s)};
let idle=0,t0=0;
['pointerdown','keydown','wheel','touchstart'].forEach(ev=>document.addEventListener(ev,e=>{if(HUD.rot&&!(e.target.closest&&e.target.closest('#hudrot')))idle=Date.now()},{passive:true}));
const rotTick=()=>{if(!HUD.rot)return;const now=Date.now(),p=document.getElementById('hudprog');
 if(now-idle<45000){t0=now;if(p)p.style.width='0';return}
 const f=Math.min(1,(now-t0)/(rotSec()*1000));if(p)p.style.width=(f*100)+'%';
 if(f>=1){t0=now;const cur=(location.hash.replace(/^#\/?/,'')||'inicio').split('/')[0],i=ROT.indexOf(cur);location.hash='#/'+ROT[(i+1)%ROT.length]}};
const rotApply=on=>{HUD.rot=!!on;const b=document.getElementById('hudrot');if(b){b.classList.toggle('on',!!on);b.setAttribute('aria-pressed',!!on);b.textContent=on?'❚❚ Rotar':'▶ Rotar'}
 clearInterval(HUD.ri);let p=document.getElementById('hudprog');
 if(on){if(!p){p=document.createElement('div');p.id='hudprog';document.body.appendChild(p)}t0=Date.now();idle=0;HUD.ri=setInterval(rotTick,500)}else if(p)p.remove()};
addEventListener('hashchange',()=>{t0=Date.now()});
const set=(on,how)=>{if(on===HUD.on)return;HUD.on=on;HUD.how=on?how:'';document.body.classList.toggle('hud',on);
 const b=document.getElementById('hudb');if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)}
 let bar=document.getElementById('hudbar');
 if(on){if(!bar){bar=document.createElement('div');bar.id='hudbar';bar.setAttribute('role','status');bar.setAttribute('aria-label','Barra de estado de la sala de control');bar.innerHTML='<span class="hl"><i></i>MONITOR</span><span id="hudk"></span><div class="tk" id="hudtk"></div><button type="button" id="hudrot" aria-pressed="false" title="Rota solo entre las pantallas principales cada pocos segundos; se pausa si tocás algo">▶ Rotar</button><span class="hc" id="hudclock"></span>';document.body.appendChild(bar)}
  reloj();clearInterval(HUD.iv);HUD.iv=setInterval(reloj,1000);{let pr=false;try{pr=localStorage.getItem('newar_hud_rot_v1')==='1'}catch(e){}rotApply(pr)}ticker();need('news').then(ticker).catch(()=>{});clearInterval(HUD.rt);HUD.rt=setInterval(ticker,3e5)}
 else{clearInterval(HUD.iv);clearInterval(HUD.rt);rotApply(false);if(bar)bar.remove()}};
NX_HUD=window.NX_HUD={set,state:HUD};
const btn=document.getElementById('thb');
if(btn&&!document.getElementById('hudb'))btn.insertAdjacentHTML('afterend','<button class="lv" id="hudb" type="button" aria-pressed="false" aria-label="Sala de control: pantalla completa futurista" title="Sala de control (Alt+H): pantalla completa con estilo HUD">◈</button>');
const toggle=()=>{if(HUD.on){if(fsAhora())HUD.noAuto=true;if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});set(false)}
 else{set(true,'api');try{const r=document.documentElement.requestFullscreen;if(r)r.call(document.documentElement).catch(()=>{})}catch(e){}}};
document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('#hudb'))toggle();else if(e.target.closest&&e.target.closest('#hudrot')){const on=!HUD.rot;rotApply(on);try{localStorage.setItem('newar_hud_rot_v1',on?'1':'0')}catch(x){}aviso(on?'Rotación automática: cambia de pantalla cada '+rotSec()+' s y se pausa si tocás algo.':'Rotación detenida.')}});
document.addEventListener('keydown',e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&(e.code==='KeyH'||e.key==='h'||e.key==='H')){e.preventDefault();toggle()}});
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===document.documentElement){HUD.fse=true;if(!HUD.on)set(true,'api')}else if(HUD.fse){HUD.fse=false;if(HUD.on&&HUD.how==='api')set(false)}});
const auto=()=>{const f=fsAhora();if(!f)HUD.noAuto=false;let off=false;try{off=localStorage.getItem('newar_hud_auto_v1')==='0'}catch(e){}
 if(f&&!HUD.on&&!HUD.noAuto&&!off)set(true,'auto');else if(!f&&HUD.on&&HUD.how==='auto')set(false)};
addEventListener('resize',auto);setTimeout(auto,900);
})();
