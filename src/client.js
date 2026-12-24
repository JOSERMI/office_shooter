import {scoreboard} from './board.js'
import {renderer} from './render.js'
import {maps} from './maps.js'
import {Game,DT,clamp,angle} from './sim.js'
import shot from '../assets/pulso.mp3'

const $=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('.maps button')]
const canvas=$('game'),menu=$('menu'),hud=$('hud'),pause=$('pause'),play=$('play')
let scene
try {scene=renderer(canvas)} catch(e) {
  $('error').textContent='No se pudo iniciar WebGL 2. Revisá la aceleración gráfica del navegador.'
  play.disabled=true
  throw e
}
const param=new URLSearchParams(location.search).get('lan')
let map=param==='1'?1:0,lan=param!==null,active=false,local,ws,state,myId=0,round=-1
let yaw=0,pitch=0,firing=false,aim=false,tap=false,timer=0,ping=0,rtt=0,previous,since=0
let accum=0,last=performance.now(),locked=false,drag=false,reloadTap=false
let sampleAt=0,frames=0,fps=0
let sound=false,audio,buffer
const previousAmmo=[]
// Keep the office preview quiet until a player explicitly enables it.
$('sound').onclick=async()=>{
  sound=!sound
  $('sound').setAttribute('aria-pressed',String(sound))
  $('sound').title=(sound?'Silenciar':'Activar sonido')+' (M)'
  $('wave').setAttribute('d',sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'m16 9 6 6m0-6-6 6')
  if(!sound) return
  audio??=new AudioContext()
  await audio.resume()
  buffer??=await audio.decodeAudioData(Uint8Array.from(atob(shot.split(',')[1]),c=>c.charCodeAt(0)).buffer)
}
function effects(players,listener) {
  for(const q of players) {
    if(sound && buffer && q.ammo<previousAmmo[q.id] && q.flash>0) {
      const src=audio.createBufferSource(),volume=audio.createGain()
      src.buffer=buffer
      volume.gain.value=q===listener?.21:.13/(1+.17*Math.hypot(q.x-listener.x,q.z-listener.z))
      src.connect(volume).connect(audio.destination)
      src.start()
    }
    previousAmmo[q.id]=q.ammo
  }
}
const keys=new Set()
const colors=['#65e3ff','#ff7859']
const teams=['Marea','Forja']
const ctx=$('radar').getContext('2d')
function select(i) {
  map=i
  cards.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
  $('sceneLabel').textContent='0'+(i+1)+'  /  '+maps[i].name.toUpperCase()
  scene.panorama(i)
}
cards.forEach((b,i)=>{
  b.firstElementChild.src=scene.thumbnails[i]
  b.onclick=()=>select(i)
})
function mode(isLan) {
  lan=isLan
  $('network').setAttribute('aria-pressed',String(lan))
  $('practice').setAttribute('aria-pressed',String(!lan))
  $('modeInfo').textContent=lan?'Hasta 6 jugadores':'1 jugador + 5 bots'
  $('identity').hidden=!lan
  play.firstElementChild.textContent=lan?'Unirme a la partida':'Jugar ahora'
  $('error').textContent=lan && location.protocol==='file:'?'Para la LAN, abrí el enlace del servidor. El archivo local permite practicar sin red.':''
  play.disabled=lan && location.protocol==='file:'
}
$('practice').onclick=()=>mode(false)
$('network').onclick=()=>mode(true)
$('controls').onclick=()=>$('help').showModal()
$('closeHelp').onclick=()=>$('help').close()
$('fullscreen').onclick=async()=>{
  try{await (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}
  catch{$('error').textContent='El navegador bloqueó la pantalla completa. Probá con F11.'}
}
select(map);mode(lan)
window.onresize=()=>{scene.resize();if(!active) scene.panorama(map)}
function reset() {keys.clear();firing=aim=drag=tap=reloadTap=false}
function leave(message='') {
  active=false; locked=false;reset()
  clearInterval(timer)
  if(ws) {ws.onclose=null;ws.close();ws=null}
  if(document.pointerLockElement) document.exitPointerLock()
  pause.close();hud.hidden=true;menu.hidden=false
  mode(lan);select(map);$('error').textContent=message
}
function lock() {
  locked=false
  try {canvas.requestPointerLock()?.catch(()=>{})} catch {}
}
function stop() {
  if(!active || pause.open) return
  reset();locked=false
  if(document.pointerLockElement) document.exitPointerLock()
  $('pauseTitle').textContent=lan?'En partida':'Pausa'
  $('pauseText').textContent=lan?'La ronda sigue en la red mientras mirás este menú.':'WASD para moverte · Clic para disparar · R para recargar'
  pause.showModal()
}
$('resume').onclick=()=>{pause.close();reset();lock()}
$('exit').onclick=()=>leave()
pause.oncancel=e=>e.preventDefault()
document.onpointerlockchange=()=>{
  if(document.pointerLockElement===canvas) locked=true
  else if(locked) stop()
}
window.onblur=()=>{reset(); if(!lan) stop()}
window.onkeydown=e=>{
  if(!active || pause.open) return
  if(e.code==='Escape') {e.preventDefault();stop();return}
  if(e.code==='KeyM' && !e.repeat) $('sound').click()
  if(e.code==='KeyR') reloadTap=true
  if(e.code==='Tab'||e.code.startsWith('Arrow')) e.preventDefault()
  keys.add(e.code)
}
window.onkeyup=e=>keys.delete(e.code)
document.oncontextmenu=e=>{if(active)e.preventDefault()}
canvas.onmousedown=e=>{
  if(!active||pause.open) return
  drag=true
  if(!locked) lock()
  if(e.button===0) firing=tap=true
  if(e.button===2) aim=true
}
window.onmouseup=e=>{
  drag=false
  if(e.button===0) firing=false
  if(e.button===2) aim=false
}
document.onmousemove=e=>{
  if(!active||pause.open||(!locked&&!drag)) return
  const sens=Number($('sensitivity').value)*.00016*(aim?.64:1)
  yaw=angle(yaw+e.movementX*sens);pitch=clamp(pitch-e.movementY*sens,-1.3,1.3)
}
const held=x=>Number(keys.has(x))
function read() {
  const action={f:held('KeyW')-held('KeyS'),r:held('KeyD')-held('KeyA'),yaw,pitch,
    fire:firing||tap||keys.has('KeyF'),reload:reloadTap||keys.has('KeyR'),slow:aim||keys.has('ShiftLeft')||keys.has('ShiftRight')}
  tap=reloadTap=false
  return action
}
function receive(next) {
  if(next.round!==round || (next.phase==='ready' && state?.phase!=='ready')) {
    const p=next.players[myId]
    yaw=p.yaw;pitch=p.pitch;round=next.round;previous=null
  } else previous=state
  state=next
  since=performance.now()
}
function network() {
  const socket=ws=new WebSocket('ws://'+location.host+'/play/'+map)
  const timeout=setTimeout(()=>{if(ws===socket && !state) leave('No responde el servidor LAN.')},5500)
  socket.onclose=e=>{
    if(ws===socket) leave(e.code===4001?'La sala ya tiene seis jugadores.':'Se perdió la conexión con el servidor LAN.')
  }
  socket.onopen=()=>socket.send(JSON.stringify({name:$('alias').value}))
  socket.onmessage=e=>{
    if(ws!==socket) return
    const data=JSON.parse(e.data)
    if(data==='pong') {rtt=Math.round(performance.now()-ping);return}
    if(data.id!==undefined) {myId=data.id;return}
    clearTimeout(timeout);receive(data)
  }
  timer=setInterval(()=>{
    if(!state || socket.readyState!==WebSocket.OPEN || socket.bufferedAmount>4096) return
    const u=read()
    socket.send(JSON.stringify([u.f,u.r,u.yaw,u.pitch,+u.fire,+u.reload,+u.slow]))
    if(performance.now()-ping>1500) {ping=performance.now();socket.send('"ping"')}
  },1000/40)
}
play.onclick=()=>{
  active=true;menu.hidden=true;hud.hidden=false
  previousAmmo.length=0
  set('timer','—')
  reset();lock();round=-1;accum=0;state=previous=null;last=sampleAt=performance.now()
  frames=fps=ping=rtt=0
  $('banner').textContent='Conectando…'
  if(lan) {try{network()}catch{leave('No se pudo abrir la conexión LAN.')}} else {
    local=new Game(map)
    myId=local.join('Vos');receive(local)
  }
}
function radar(g,p,yaw) {
  const m=maps[map],c=ctx
  c.setTransform(1,0,0,1,0,0);c.fillStyle='#06111eef';c.fillRect(0,0,300,300)
  c.translate(150,150);c.scale(7.6,7.6)
  c.fillStyle='#253548'; c.fillRect(-m.width/2,-m.depth/2,m.width,m.depth)
  c.fillStyle='#72879c'
  for(const b of m.blocks) c.fillRect(b.left,b.near,b.w,b.d)
  if(g.sudden){c.fillStyle='#ffca2766';c.beginPath();c.arc(0,0,4.5,0,7);c.fill()}
  for(const q of g.players) if(q.hp && q.team===p.team && q!==p) {
    c.fillStyle=colors[p.team];c.beginPath();c.arc(q.x,q.z,.72,0,7);c.fill()
  }
  c.translate(p.x,p.z);c.rotate(yaw);c.fillStyle='#ffce3c'
  c.beginPath();c.moveTo(0,-1.52);c.lineTo(1.02,1);c.lineTo(0,.57);c.lineTo(-1.02,1);c.fill()
}
function set(id,text) {if($(id).textContent!==text) $(id).textContent=text}
function renderHud(g,p,me,dir) {
  const seconds=Math.ceil(g.left),ready=g.phase==='ready'
  set('round','RONDA '+g.round)
  set('timer',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
  for(const i of [0,1]){
    const name=g.teams[i],total=g.players.filter(q=>!q.off&&q.team===i&&(q.alive??q.hp>0)).length
    const side=g.sides[i]?'Norte':'Sur',b=$(i?'red':'blue')
    const label=(i?'◆ ':'▲ ')+name
    const desc=side+' · '+total+' en pie'
    const key=label+desc+g.score[i]
    if(b.dataset.key!==key){
      b.dataset.key=key
      const small=document.createElement('small'),span=document.createElement('span')
      small.textContent=label;span.textContent=desc;small.append(span)
      b.replaceChildren(small,String(g.score[i]))
    }
  }
  set('status',g.teams[me.team]+'  /  '+(lan?'LAN · '+rtt+' ms':'PRÁCTICA')+' · '+(fps||'–')+' FPS')
  $('status').style.color=colors[me.team]
  set('banner',ready?'Equipo '+g.teams[me.team]+'  ·  '+seconds:g.phase==='live'?'':g.winner<0?'Empate':
    (me.team===g.winner?'Ganaste':'Perdiste')+(g.phase==='match'?' la partida':' la ronda')+' · '+g.reason)
  set('spectate',!me.hp?(p.hp?'Observando a '+p.name:'Eliminado'):p.reload?'Recargando…':!p.ammo&&!p.reserve?'Sin munición':'')
  set('hp','+  '+p.hp)
  $('hp').style.borderColor=colors[p.team]
  $('hp').style.color=p.hp<35?'#ff7654':'white'
  const ammo=p.ammo+' <small>/ '+p.reserve+'</small>'
  if($('ammo').innerHTML!==ammo) $('ammo').innerHTML=ammo
  $('hit').hidden=!p.hit
  hud.style.boxShadow=p.hurt?'inset 0 0 120px #ff3322aa':'none'
  $('cross').hidden=!p.hp
  const feed=g.feed.filter(f=>g.time-f[3]<5)
  const key=JSON.stringify(feed)
  if($('feed').dataset.key!==key) {
    $('feed').dataset.key=key
    $('feed').replaceChildren(...feed.map(([a,b,t,,head])=>{
      const line=document.createElement('div')
      line.textContent=a+'  ·  Fusil '+(head?'◎ ':'')+'▸  '+b;line.style.borderLeft='3px solid '+colors[t];return line
    }))
  }
  $('board').hidden=!keys.has('Tab')
  if(!$('board').hidden)scoreboard($('board'),g,myId)
  radar(g,p,dir)
  set('tips',locked?'R   Recarga   ·   TAB   Marcador   ·   ESC   Menú':'Flechas   Mirar   ·   F   Disparar   ·   ESC   Menú')
}
function animate(now) {
  requestAnimationFrame(animate)
  const dt=Math.max(0,Math.min(.12,(now-last)/1000));last=now
  if(!active || !state || pause.open) return
  frames++
  if(now-sampleAt>=1000) {
    fps=Math.round(1000*frames/(now-sampleAt));sampleAt=now;frames=0
  }
  yaw=angle(yaw+(held('ArrowRight')-held('ArrowLeft'))*dt*1.95)
  pitch=clamp(pitch+(held('ArrowUp')-held('ArrowDown'))*dt*1.26,-1.3,1.3)
  let g=state
  if(!lan) {
    accum+=dt
    while(accum>=DT) {
      local.players[myId].u=read()
      local.tick();accum-=DT
      if(local.round!==round) receive(local)
    }
  } else if(previous) {
    const a=clamp((now-since)/50,0,1)
    g={...state,players:state.players.map((p,i)=>{
      const q=previous.players[i]
      return {...p,x:q.x+(p.x-q.x)*a,z:q.z+(p.z-q.z)*a,yaw:q.yaw+angle(p.yaw-q.yaw)*a}
    })}
  }
  const me=g.players[myId]
  const p=me.hp?me:g.players.find(q=>q.team===me.team&&q.hp)||me
  const dir=me.hp?yaw:p.yaw
  effects(g.players,p)
  scene.frame(map,g,p.id,dir,me.hp?pitch:p.pitch,aim&&me.hp,dt)
  renderHud(g,p,me,dir)
}
requestAnimationFrame(animate)
