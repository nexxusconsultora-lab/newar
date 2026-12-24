/* Guardia anti-frame y tema inicial (sin script inline para cumplir CSP script-src 'self') */
(function(){
  try{
    document.documentElement.setAttribute('data-theme',localStorage.getItem('newar_tema_v1')==='light'?'light':'dark');
    if(localStorage.getItem('newar_menu_cerrado')==='1')document.documentElement.classList.add('sbc');
  }catch(e){
    document.documentElement.setAttribute('data-theme','dark');
  }
  /* Anti-clickjacking: permite localhost/127.0.0.1/[::1] y orígenes autorizados de vista previa/producción */
  try{
    if(window.top!==window.self){
      var anc='';
      try{
        if(location.ancestorOrigins&&location.ancestorOrigins.length){
          anc=new URL(location.ancestorOrigins[0]).hostname;
        }
      }catch(e){}
      if(!anc&&document.referrer){
        try{anc=new URL(document.referrer).hostname}catch(e){}
      }
      if(!anc&&/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(location.hostname||'')){
        anc=location.hostname;
      }
      var ok=/^(localhost|127\.0\.0\.1|\[::1\]|.*\.aistudio\.google\.com|.*\.googleusercontent\.com|.*\.web\.app|.*\.firebaseapp\.com|nexxusconsultora-lab\.github\.io)$/i.test(anc||'');
      if(!ok){
        document.documentElement.setAttribute('data-frame-blocked','1');
        try{window.top.location=window.self.location.href}catch(e2){}
      }
    }
  }catch(e){}
  document.addEventListener('DOMContentLoaded',function(){
    var b=document.getElementById('thb');
    if(!b)return;
    b.addEventListener('click',function(){
      var t=document.documentElement.getAttribute('data-theme')==='light'?'dark':'light';
      document.documentElement.setAttribute('data-theme',t);
      try{localStorage.setItem('newar_tema_v1',t)}catch(e){}
    });
  });
})();
