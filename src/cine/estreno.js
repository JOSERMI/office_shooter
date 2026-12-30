// La intro de arranque usa un video de la escena 3D. No hay un segundo
// renderer WebGL en la portada ni quedan decodificadores en combate.
export function premiere({lan,prefs,setSound}){
  const $=id=>document.getElementById(id)
  const panel=$('premiere'),video=$('movie'),menu=$('menu')
  const start=$('startFilm'),skip=$('skipFilm'),sound=$('filmSound')
  const key='cero-tickets:intro-v1'
  const choice=new URLSearchParams(location.search).get('intro')
  let seen=false,run=0,timer
  try{seen=sessionStorage.getItem(key)==='1'}catch{}
  function volume(){
    const enabled=prefs.sound!==false
    video.muted=!enabled
    video.volume=Math.min(1,prefs.effects/56)
    sound.textContent=enabled?'Silenciar':'Activar sonido'
    sound.setAttribute('aria-pressed',String(enabled))
  }
  function show(){
    menu.inert=true
    panel.hidden=false
    $('premiereCopy').hidden=$('filmTools').hidden=false
    volume()
    start.focus({preventScroll:true})
  }
  function end(failed=false){
    if(panel.hidden)return
    run++
    clearTimeout(timer)
    panel.hidden=true
    menu.inert=false
    video.pause()
    video.hidden=true
    video.removeAttribute('src')
    video.load()
    $('filmStatus').textContent=''
    try{sessionStorage.setItem(key,'1')}catch{}
    if(failed)$('error').textContent='No se pudo reproducir la intro. Podés volver a intentarlo desde Ver intro.'
    if(prefs.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
      for(const el of menu.children)el.animate([{opacity:0},{opacity:1}],{duration:400,easing:'ease-out'})
    }
    $('play').focus({preventScroll:true})
  }
  function loading(){
    if(video.hidden)return
    $('filmStatus').textContent='Cargando…'
    clearTimeout(timer)
    timer=setTimeout(()=>end(true),12000)
  }
  function play(){
    const id=++run
    // Pantalla limpia durante la película. Siguen Esc para saltar y M para el sonido.
    $('premiereCopy').hidden=$('filmTools').hidden=true
    panel.focus({preventScroll:true})
    video.hidden=false
    video.src=video.dataset.src
    loading()
    video.play().catch(()=>{if(run===id)end(true)})
  }
  video.onwaiting=loading
  video.onplaying=()=>{clearTimeout(timer);$('filmStatus').textContent=''}
  video.onended=()=>end()
  video.onerror=()=>{if(!video.hidden)end(true)}
  skip.onclick=()=>end()
  start.onclick=play
  sound.onclick=()=>{setSound(prefs.sound===false);volume()}
  $('watchFilm').onclick=()=>{show();play()}
  window.addEventListener('keydown',e=>{
    if(panel.hidden||e.repeat)return
    if(e.key==='Escape'){e.preventDefault();end()}
    if(e.code==='KeyM'&&!e.ctrlKey&&!e.altKey&&!e.metaKey){e.preventDefault();sound.click()}
  })
  const reduced=prefs.motion===0||matchMedia('(prefers-reduced-motion: reduce)').matches
  if(choice==='1'||(!lan&&!reduced&&!seen&&choice!=='0'))show()
  return {get playing(){return !panel.hidden&&!video.hidden}}
}
