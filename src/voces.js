// This lab uses the browser's own speech service. It has no game or LAN state.
'use strict'
const $=id=>document.getElementById(id)
const synth=window.speechSynthesis
const supported=!!(synth?.getVoices&&synth.speak&&synth.cancel&&window.SpeechSynthesisUtterance)
const canPause=!!(supported&&synth.pause&&synth.resume)
const browserName=()=>{
  for(const [name,pattern] of [['Edge',/Edg(?:A|iOS)?\/(\d+)/],['Opera',/OPR\/(\d+)/],
    ['Firefox',/(?:Firefox|FxiOS)\/(\d+)/],['Samsung Internet',/SamsungBrowser\/(\d+)/],
    ['Chrome',/(?:Chrome|CriOS)\/(\d+)/],['Safari',/Version\/(\d+).*Safari/]]){
    const m=navigator.userAgent.match(pattern)
    if(m)return name+' '+m[1]
  }
  return 'Este navegador'
}
const browser=browserName()
$('browser').textContent=browser+' · '+(supported?'TTS disponible':'Sin síntesis')
$('dot').classList.toggle('on',supported)
document.querySelector('.browser').onclick=()=>$('soporte').open=true
$('compat').textContent='Chrome  ·  Edge  ·  Firefox  ·  Safari  ·  Opera'
$('details').textContent=browser+(supported?' admite síntesis de voz. '+(canPause?'Hay controles de pausa y reanudación.':'Pausa y reanudación no disponibles.'):' no ofrece la API de síntesis de voz. Probá con Chrome o Edge actualizado.')


function initial(id){
  return {source:'local',filter:'',voice:'',lang:'',rate:id==='A'?1:1.16,pitch:1,volume:id==='A'?90:75,repeat:1,gap:500}
}
const profiles={A:initial('A'),B:initial('B')}
let tab='A',voices=[],ready=false,job=null
const current=()=>profiles[tab]
const other=()=>tab==='A'?'B':'A'
function notify(msg=''){
  $('notice').hidden=!msg
  $('notice').textContent=msg
}
const voiceKey=v=>JSON.stringify([v.voiceURI,v.name,v.lang,v.localService])
const local=v=>v.localService===true
function eligible(c){
  return voices.filter(v=>local(v)===(c.source==='local')&&(!c.filter||v.lang===c.filter))
}
const selected=c=>eligible(c).find(v=>voiceKey(v)===c.voice)
const prefer=v=>/^es[-_]ar$/i.test(v.lang)?0:/^es\b/i.test(v.lang)?1:v.default?2:3
function reconcile(c){
  const list=eligible(c)
  if(!selected(c))c.voice=list.length?voiceKey(list[0]):''
}
function langLabel(tag){
  try{return new Intl.DisplayNames(['es'],{type:'language'}).of(tag.replace('_','-'))+' · '+tag}
  catch{return tag}
}
function refresh(){
  if(!supported)return render()
  try{
    voices=synth.getVoices().slice().sort((a,b)=>prefer(a)-prefer(b)||a.name.localeCompare(b.name,'es'))
    for(const c of Object.values(profiles))reconcile(c)
  }catch{voices=[];ready=true}
  render()
}
function options(select,entries,choice){
  select.replaceChildren(...entries.map(([value,label])=>new Option(label,value)))
  select.value=choice
}
function showCatalog(){
  const c=current()
  $('source').value=c.source
  const langs=[...new Set(voices.filter(v=>local(v)===(c.source==='local')).map(v=>v.lang))].sort()
  if(c.filter&&!langs.includes(c.filter))langs.push(c.filter)
  options($('filter'),[['','Todos'],...langs.map(l=>[l,langLabel(l)])],c.filter)
  const list=eligible(c)
  const entries=list.map(v=>[voiceKey(v),v.name+' · '+v.lang])
  options($('voice'),entries.length?entries:[['','Sin voces disponibles']],c.voice)
  $('voice').disabled=!list.length
  const n=voices.filter(local).length,m=voices.length-n
  $('counts').textContent=!supported?'Síntesis no disponible en este navegador':
    !ready&&!voices.length?'Buscando voces…':(n===1?'1 voz local':n+' voces locales')+'  ·  '+m+' en línea  ·  '+browser
  const v=selected(c)
  $('voice').title=v?v.name+' · '+v.lang:''
  $('hint').classList.toggle('alert',c.source==='remote'||!v)
  $('hint').textContent=!supported?'Abrí esta página en un navegador compatible.':
    !v?(c.filter?'No hay voces con este filtro. Elegí Todos.':
      c.source==='remote'?'El navegador no ofrece voces en línea.':!ready?'Buscando voces locales…':'Instalá una voz en el sistema o cambiá el origen y actualizá la lista.'):
    local(v)?'Local · '+langLabel(v.lang)+(v.default?' · Predeterminada':''):
      'En línea · El proveedor puede recibir el texto. Usá datos ficticios.'
}
const knobs=[
  ['rate','Velocidad',.1,10,.01,'×'],['pitch','Tono',0,2,.01,''],['volume','Volumen',0,100,1,'%']
]
function paintKnob(id,value){
  const range=$(id)
  range.value=value
  range.style.setProperty('--pos',(value-range.min)/(range.max-range.min)*100+'%')
  range.setAttribute('aria-valuetext',value+(id==='rate'?' veces':id==='volume'?' por ciento':''))
}
for(const [id,label,min,max,step,unit] of knobs){
  const div=document.createElement('div')
  div.innerHTML='<div class="knob"><label for="'+id+'">'+label+'</label><div><input type="number" id="'+id+'Number" aria-label="'+label+' (valor)">'+unit+'</div></div><input type="range" id="'+id+'">'
  $('knobs').append(div)
  const range=$(id),number=$(id+'Number')
  for(const input of [range,number])Object.assign(input,{min,max,step})
  function adjust(value){
    current()[id]=value
    paintKnob(id,value)
    if(!job)idleText()
    notify()
  }
  range.oninput=()=>{number.value=range.value;adjust(range.valueAsNumber)}
  number.oninput=()=>{if(number.value&&number.validity.valid)adjust(number.valueAsNumber)}
  number.onchange=()=>{
    const val=number.value?Math.max(min,Math.min(max,number.valueAsNumber)):current()[id]
    adjust(Number((Math.round(val/step)*step).toFixed(2)))
    number.value=range.value
  }
}
function render(){
  showCatalog()
  const c=current()
  for(const id of ['a','b'])$(id).setAttribute('aria-pressed',String(id.toUpperCase()===tab))
  $('which').textContent=tab
  $('copy').textContent='Copiar '+tab+' en '+other()
  $('reset').textContent='Restablecer '+tab
  for(const key of ['repeat','gap','lang'])$(key).value=c[key]
  for(const [key] of knobs){
    paintKnob(key,c[key])
    $(key+'Number').value=c[key]
  }
  controls()
}
for(const id of ['a','b'])$(id).onclick=()=>{tab=id.toUpperCase();notify();render()}
$('copy').onclick=()=>{profiles[other()]={...current()};render();notify('Se copiaron los ajustes de '+tab+' en '+other()+'.')}
$('reset').onclick=()=>{profiles[tab]=initial(tab);reconcile(current());notify();render()}
$('source').onchange=()=>{
  const c=current()
  c.source=$('source').value;c.filter='';c.voice=''
  reconcile(c);notify();render()
}
$('filter').onchange=()=>{current().filter=$('filter').value;reconcile(current());notify();render()}
$('voice').onchange=()=>{current().voice=$('voice').value;notify();render()}
$('lang').oninput=()=>{current().lang=$('lang').value;notify()}
for(const key of ['repeat','gap'])$(key).onchange=()=>{current()[key]=Number($(key).value)}
$('refresh').onclick=()=>{notify();refresh();setTimeout(refresh,450)}
function updateText(){
  const str=$('text').value
  $('count').textContent=str.length+' / 500'
  for(const btn of document.querySelectorAll('[data-line]'))btn.classList.toggle('chosen',btn.dataset.line===str)
  controls()
  draw()
}
$('text').oninput=()=>{notify();updateText()}
for(const btn of document.querySelectorAll('[data-line]'))btn.onclick=()=>{
  $('text').value=btn.dataset.line;notify();updateText()
}
$('clear').onclick=()=>{$('text').value='';$('text').focus();notify();updateText()}
function idleText(){
  const v=selected(current())
  $('playing').textContent=v?tab+'  ·  '+v.name:'Sin voz seleccionada'
  $('pass').textContent=v?.lang||''
}
function controls(){
  const text=$('text').value.trim()
  $('play').disabled=!supported||!text||!selected(current())
  $('compare').disabled=!supported||!text||!selected(profiles.A)||!selected(profiles.B)
  $('stop').disabled=!job
  $('pause').disabled=!canPause||!job?.started
  $('pause').querySelector('span').textContent=job?.paused?'Seguir':'Pausar'
  $('pause').querySelector('use').setAttribute('href',job?.paused?'#playIcon':'#pauseIcon')
  if(!job)idleText()
}

// Decorative waveform keyed to the text and play state. Web Speech exposes
// synthesis events, not microphone input or an audio stream.
const canvas=$('wave'),ctx=canvas.getContext('2d')
let frame
function elapsed(){
  return job?.since!=null?(job.pausedAt??performance.now())-job.since:0
}
function draw(){
  const w=canvas.clientWidth,h=canvas.clientHeight,d=Math.min(2,devicePixelRatio||1)
  if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  }
  ctx.setTransform(d,0,0,d,0,0)
  ctx.clearRect(0,0,w,h)
  ctx.fillStyle='#192d3b'
  for(let j=0;j<w;j+=28)ctx.fillRect(j,0,1,h)
  for(let j=0;j<5;j++)ctx.fillRect(0,Math.floor(j*h/4),w,1)
  const n=Math.floor(w/5),time=elapsed(),live=job?.started
  const text=(job?.text??$('text').value).trim()
  const motion=live&&!matchMedia('(prefers-reduced-motion: reduce)').matches?time/200:0
  for(let j=0;j<n;j++){
    const t=j/n,k=text.charCodeAt(Math.floor(t*text.length))||0
    const wave=.52+.28*Math.sin(39*t+motion)+.19*Math.cos(95*t-motion)
    const height=text?Math.min(h-6,3+h*wave*(.3+.63*Math.abs(Math.sin(j*13.52+k)))):2
    ctx.fillStyle=live?'#ffcd43':'#57d5e7'
    ctx.fillRect(5*j+1,Math.floor((h-height)/2),3,Math.round(height))
  }
  if(!job)return
  const clock=[Math.floor(time/60000),Math.floor(time/1000)%60].map(n=>String(n).padStart(2,'0')).join(':')
  $('clock').textContent=clock+'.'+Math.floor(time/100)%10
}
function tick(){
  draw()
  if(job&&!job.paused)frame=requestAnimationFrame(tick)
}
function finish(msg,cancel=false){
  const last=job
  if(!last)return
  draw()
  job=null
  cancelAnimationFrame(frame)
  clearTimeout(last.timer)
  if(cancel){
    synth.cancel()
    if(synth.paused)synth.resume()
  }
  $('status').textContent=msg
  controls();draw()
}
function fail(msg){
  finish('No se pudo leer',true)
  notify(msg)
  $('result').textContent=msg
}
const errors={
  'not-allowed':'El navegador bloqueó el audio. Habilitá el sonido del sitio y pulsá Escuchar.',
  'audio-busy':'El dispositivo de audio está ocupado.',
  'audio-hardware':'Revisá el dispositivo de salida de audio.',
  'language-unavailable':'No se pudo usar ese idioma con la voz elegida.',
  'voice-unavailable':'La voz dejó de estar disponible. Actualizá la lista.',
  'text-too-long':'El motor pide un texto más corto.',
  'network':'Falló la conexión con la voz remota. Probá una voz local.'
}
function speak(){
  const task=job
  const step=task.queue.shift()
  const u=new SpeechSynthesisUtterance(task.text)
  task.utterance=u
  const active=()=>task===job&&task.utterance===u
  u.voice=step.voice;u.lang=step.lang;u.rate=step.rate;u.pitch=step.pitch;u.volume=step.volume/100
  $('playing').textContent=step.id+'  ·  '+u.voice.name
  $('pass').textContent=++task.index+' / '+task.total
  $('status').textContent='Preparando voz…'
  task.timer=setTimeout(()=>{if(active())fail('La voz no respondió. Actualizá la lista o elegí otra voz.')},12000)
  u.onstart=()=>{
    if(!active())return
    clearTimeout(task.timer)
    task.started=true
    $('status').textContent='Leyendo '+step.id+(step.volume?'':' · Sin volumen')
    controls()
  }
  u.onerror=e=>{if(active())fail(errors[e.error]||'No se pudo reproducir la voz ('+e.error+'). Probá otra configuración.')}
  u.onend=()=>{
    if(!active())return
    clearTimeout(task.timer)
    task.utterance=null;task.started=false
    if(task.paused)resume()
    $('result').textContent='Lectura completada por '+u.voice.name+' ('+u.lang+').'
    if(!task.queue.length){finish('Lectura completa');return}
    $('status').textContent='Entre lecturas'
    controls()
    task.timer=setTimeout(()=>{if(job===task)speak()},step.gap)
  }
  try{synth.speak(u)}catch{fail('El navegador rechazó la lectura. Probá otra voz.')}
}
function play(ids){
  const text=$('text').value.trim()
  if(!supported||!text)return
  const queue=[]
  for(const id of ids){
    const c=profiles[id],voice=selected(c)
    if(!voice){notify('Falta elegir una voz disponible en '+id+'.');return}
    let lang=voice.lang
    if(c.lang.trim()){
      try{lang=Intl.getCanonicalLocales(c.lang.trim())[0]}
      catch{notify('El idioma de lectura de '+id+' no es válido. Usá, por ejemplo, es-AR.');return}
    }
    for(let n=0;n<c.repeat;n++)queue.push({...c,id,voice,lang})
  }
  if(queue.some(step=>!local(step.voice))&&!confirm('Esta prueba usa una voz en línea. El proveedor podría recibir el texto completo. ¿Querés continuar?'))return
  finish('Detenido',true)
  notify()
  if(synth.paused)synth.resume()
  job={text,queue,total:queue.length,index:0,since:performance.now()}
  controls();tick();speak()
}
function resume(){
  job.since+=performance.now()-job.pausedAt
  job.paused=false;job.pausedAt=null
  synth.resume();tick()
}
$('play').onclick=()=>play([tab])
$('compare').onclick=()=>play(['A','B'])
$('pause').onclick=()=>{
  if(!job?.started)return
  if(job.paused){
    resume()
    $('status').textContent='Leyendo'
  }else{
    job.paused=true;job.pausedAt=performance.now()
    cancelAnimationFrame(frame)
    $('status').textContent='En pausa'
    synth.pause()
  }
  controls()
}
$('stop').onclick=()=>finish('Detenido',true)
window.addEventListener('pagehide',()=>finish('Detenido',true))
document.addEventListener('keydown',e=>{
  if(e.repeat||document.body.classList.contains('sound'))return
  if(e.key==='Escape'&&job)$('stop').click()
  if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('play').click()}
})
if(supported){
  synth.addEventListener?.('voiceschanged',refresh)
  for(const ms of [250,1000,2500])setTimeout(()=>{if(ms===2500)ready=true;refresh()},ms)
}
window.addEventListener('resize',draw)
if(window.ResizeObserver)new ResizeObserver(draw).observe(canvas)
$('status').textContent=supported?'Listo para escuchar':'Sin síntesis de voz'
refresh()
updateText()
