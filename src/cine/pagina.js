import {cinematic} from './cine.js'

// Vista 3D interactiva. El menú usa el video exportado desde esta misma escena.
const $=id=>document.getElementById(id),query=new URLSearchParams(location.search)
const canvas=$('film')
let film,frame=query.has('menu')?.22:0
const level=['bajo','medio','alto'].includes(query.get('nivel'))?query.get('nivel'):'alto'
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
function ended(){
  document.documentElement.dataset.intro='congelada'
  $('skip').hidden=true
  for(const id of ['again','shift','save'])$(id).hidden=false
}
function play(){
  document.documentElement.dataset.intro='en-curso'
  $('start').hidden=true;$('skip').hidden=false
  for(const id of ['again','shift','save'])$(id).hidden=true
  film.sound().catch(()=>{})
  film.play()
}
try{
  film=await cinematic(canvas,{level,encuadre:frame,reduced,onfreeze:ended,
    onprogress:k=>{$('bar').style.transform='scaleX('+k+')'}})
  $('shift').setAttribute('aria-pressed',String(frame>0))
  $('wait').className='off';$('tools').hidden=false
  window.intro=film
  document.documentElement.dataset.intro='lista'
  // Con movimiento reducido se muestra directamente el cuadro final.
  if(reduced||query.has('final')){$('start').hidden=true;film.skip()}
  else film.seek(0)
}catch(err){
  console.error(err)
  document.documentElement.dataset.intro='error'
  $('state').textContent='No se pudo cargar la intro. Revisá la aceleración gráfica del navegador.'
}
$('start').onclick=play
$('again').onclick=play
$('skip').onclick=()=>film.skip()
$('shift').onclick=()=>{
  frame=frame?0:.22
  film.encuadrar(frame)
  $('shift').setAttribute('aria-pressed',String(frame>0))
}
$('save').onclick=()=>{
  const a=document.createElement('a')
  a.href=film.still();a.download='cero-tickets-fondo.webp';a.click()
}
addEventListener('resize',()=>{if(film?.frozen)film.seek(film.duration+film.settle)})
addEventListener('keydown',e=>{if(e.key==='Escape'&&film&&!film.frozen)film.skip()})
