import {durations,usualMinutes,respawnSeconds} from './deathmatch.js'
import {lineup} from './lineup.js'
import {HEAL,SPEED,DAMAGE,DURATION} from './pickups.js'
import {radarArt,radarScale} from './radar.js'
import {weaponRack} from './weapon-rack.js'
import {weapons as arms,KNIFE} from './arsenal.js'
import {premiere} from './cine/estreno.js'
import {intro} from './intro.js'
import {outcome} from './outcome.js'
import {scoreboard} from './board.js'
import {renderer} from './render.js'
import {maps,sectors} from './maps.js'
import {Game,DT,clamp,angle} from './sim.js'
import {mixer} from './sound.js'
import {Announcer} from './announcer.js'
import {Reporter} from './report.js'
import {normalizeName} from './names.js'
import {setupBooth} from './booth.js'

const $=id=>document.getElementById(id)
const cards=[...document.querySelectorAll('.maps button')]
const canvas=$('game'),menu=$('menu'),hud=$('hud'),pause=$('pause'),play=$('play')
const prefs=loadPreferences()
const rack=weaponRack($('weaponRack'),prefs)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
import {quality,profiles} from './graphics.js'
import {fpsTarget,targets} from './resolution.js'
// Keep manual profiles, including an explicit opt-out from adaptive rendering.
const initialQuality=quality(prefs.quality??(prefs.adaptive===false?'equilibrado':'automatico'))
const auto=initialQuality==='automatico'
prefs.fpsTarget=fpsTarget(prefs.fpsTarget)
$('quality').value=initialQuality
for(const fps of targets)$('fpsTarget').add(new Option(fps+' FPS',fps))
$('fpsTarget').value=prefs.fpsTarget
$('adaptive').checked=prefs.adaptive!==false
function showGraphics(){
  const chosen=$('quality').value,dynamic=chosen==='automatico'
  const b=scene.budget()
  $('targetField').hidden=!dynamic
  $('adaptiveField').hidden=dynamic
  $('qualityHint').textContent=profiles[chosen].hint+
    (dynamic&&auto&&b.goal<b.target?' El navegador ronda los '+b.goal+' Hz. Usamos ese objetivo mientras juegues.':'')
  $('renderBudget').textContent=b.renderWidth+' × '+b.renderHeight+' · '+Math.round(b.scale*100)+' %'
  $('qualityChange').hidden=chosen===initialQuality
  $('qualityNote').textContent=active?'Perfil guardado. Volvé a abrir el juego después de la partida para aplicarlo.':'Perfil guardado. Se aplica al recargar.'
  $('applyQuality').hidden=active
}
function openSettings(){
  showGraphics()
  $('help').showModal()
}
$('applyQuality').onclick=()=>{if(!active)location.reload()}
$('quality').onchange=()=>{
  prefs.quality=$('quality').value
  savePreferences(prefs)
  showGraphics()
}
$('adaptive').onchange=$('fpsTarget').onchange=()=>{
  prefs.adaptive=$('adaptive').checked
  prefs.fpsTarget=fpsTarget($('fpsTarget').value)
  savePreferences(prefs)
  if($('quality').value===initialQuality){
    scene.adapt(prefs.adaptive,prefs.fpsTarget)
    if(!active)scene.panorama(map)
  }
  showGraphics()
}
import dock from '../assets/maps/arena0.webp'
import roof from '../assets/maps/arena1.webp'
import office from '../assets/maps/arena2.webp'
const thumbnails=[dock,roof,office]
const opening=intro(thumbnails,prefs)
let scene
try {scene=renderer(canvas,initialQuality);scene.adapt($('adaptive').checked,prefs.fpsTarget)} catch(e) {
  $('error').textContent='No se pudo iniciar WebGL 2. Revisá la aceleración gráfica del navegador.'
  $('loading').hidden=true
  play.disabled=true
  throw e
}
import {loadPreferences,keyLabel,savePreferences} from './bindings.js'
import {settings,turn} from './aim.js'
import {listen} from './inputs.js'
import {RemoteFrames} from './interpolation.js'
import {Predictor,frameSeconds} from './prediction.js'
import {network,served} from './lan.js'

import {Range} from './range.js'
import {outfit,styles} from './skin.js'
import {closet} from './closet.js'
let look=outfit(prefs)
const editLook=closet(scene,()=>map,()=>look,kit=>{
  look=kit;warm(look);Object.assign(prefs,look);savePreferences(prefs)
})
let series=0,previous=''
for(const [i,id] of ['gunA','gunB'].entries()){
  for(const a of arms)$(id).add(new Option(a.name+' · '+a.type,a.id))
  $(id).value=String(prefs[id]??(i?0:2))
  $(id).onchange=()=>{prefs[id]=Number($(id).value);savePreferences(prefs)}
}
$('training').onclick=()=>$('rangeMenu').showModal()
$('cancelRange').onclick=()=>$('rangeMenu').close()
// The gallery always runs at the dock. Remember the arena picked in the menu.
let pickedMap=null
function train(i){
  pickedMap??=map
  previous=active&&local?.range?local.summary():''
  $('rangeMenu').close();series=i;mode(false)
  resetNetwork();local=new Range(Number($(i?'gunB':'gunA').value))
  receive(local,0,0,0);lock()
}
$('startRange').onclick=()=>train(0)
window.addEventListener('keydown',e=>{
  if(!running()||lan||!local?.range||e.repeat)return
  if(e.code==='Enter'||e.code==='BracketLeft'||e.code==='BracketRight')train(e.code==='Enter'?series:+(e.code==='BracketRight'))
})
settings($('help'),prefs)
// The LAN page skips the cover. Any other address of the host only preselects it.
const direct=!!document.documentElement.dataset.lan||location.search.includes('lan=')
let map=1,lan=direct||served,active=false,local,state,myId=0
let yaw=0,pitch=0,round=-1,match=-1,locked=false,rtt=0,accum=0,last=performance.now()
let remote,predictor,alive=false,drawnUntil=0
import {Life} from './life.js'
import {feedback,filters} from './feedback.js'
const life=new Life(),injury=$('injury')
function resetLife(){
  life.reset();injury.style.opacity='0'
  document.body.classList.remove('fallen','falling')
}
const soundscape=mixer(prefs),caller=new Announcer(),reporter=new Reporter()
const describe=cue=>reporter.report(cue,prefs.sayNames)
function clearCalls(){
  caller.reset()
  soundscape.silenceCall()
  set('commentary','')
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearCalls()})
const react=feedback($('feedback'),soundscape,prefs)
let allowed=false
let sampleAt=0,frames=0,fps=0
let sound=prefs.sound!==false,starting
function showSound(){
  $('sound').setAttribute('aria-pressed',String(sound))
  $('soundLabel').textContent=sound?'Silenciar':'Activar sonido'
  $('sound').title=$('soundLabel').textContent+' (M)'
  $('wave').setAttribute('d',sound?'M16 8q4 4 0 8m3-11q7 7 0 14':'m16 9 6 6m0-6-6 6')
}
function startSound(){
  if(starting)return starting
  const ready=soundscape.enable(true).catch(()=>{
    if(starting!==ready)return
    starting=null
    sound=false
    soundscape.enable(false)
    showSound()
    $('sound').title='No se pudo activar el sonido. Revisá los archivos locales e intentá de nuevo.'
  })
  return starting=ready
}
function setSound(on){
  sound=prefs.sound=on
  savePreferences(prefs)
  showSound()
  if(on)return startSound()
  starting=null
  clearCalls()
  return soundscape.enable(false)
}
// Resume Web Audio inside the first gesture, on the way down rather than when
// the button comes back up. A first click on mute must stay silent, and the
// film brings its own sound: that button waits for the full click.
function unlockSound(event){
  if(!event.isTrusted||event.ctrlKey||event.metaKey||event.altKey||event.key==='Escape')return
  if(event.type==='pointerdown'&&$('startFilm').contains(event.target))return
  for(const type of gestures)window.removeEventListener(type,unlockSound,true)
  if(sound&&!$('sound').contains(event.target)&&!$('filmSound').contains(event.target))startSound()
}
const gestures=['pointerdown','click','keydown']
showSound()
if(sound){
  for(const type of gestures)window.addEventListener(type,unlockSound,true)
  soundscape.preload().then(trusted=>{if(trusted&&sound)startSound()})
}
$('sound').onclick=()=>setSound(!sound)
const ensureSound=()=>sound?startSound():setSound(true)
setupBooth(prefs,soundscape,ensureSound)
$('testAudio').onclick=async()=>{
  await ensureSound()
  soundscape.play('metal0',-.95,1)
  setTimeout(()=>soundscape.play('metal1',.95,.33),650)
}
const colors=['#65e3ff','#ff7859']
import {notices} from './notices.js'
const showNotices=notices($('feed'),$('medal'),colors)
// The 300 px radar is redrawn at a low cadence. Prefer a CPU canvas so its
// first fill and labels don't queue GPU raster pipelines in front of WebGL.
const ctx=$('radar').getContext('2d',{willReadFrequently:true})
const art=radarArt()
document.fonts.ready.then(()=>art.reset())
function select(i) {
  map=i
  cards.forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.map)===i)))
  $('sceneLabel').textContent='0'+(cards.findIndex(b=>Number(b.dataset.map)===i)+1)+'  /  '+maps[i].name.toUpperCase()
  scene.panorama(i)
}
// The cards follow the order on the page. Arena ids never change. Someone
// browsing the arenas gets an instant answer, and the rehearsal waits.
let settled
cards.forEach(b=>{
  const i=Number(b.dataset.map)
  b.firstElementChild.src=thumbnails[i]
  b.onclick=()=>{select(i);clearTimeout(settled);settled=setTimeout(rehearse,600)}
})
function configureRules(prefix,beacon){
  const choice=$(prefix+'Mode'),duration=$(prefix+'Minutes')
  for(const n of durations)duration.add(new Option(n+' min',n,n===usualMinutes,n===usualMinutes))
  const update=()=>{
    const timed=choice.value==='dm'
    duration.parentElement.hidden=!timed
    $(beacon).disabled=timed
    $(beacon).parentElement.hidden=timed
    if(prefix==='practice')document.querySelector('.subtitle').textContent=lan?'Una sola sala   /   Hasta 10 personas':timed?
      'Una sola ronda   /   Gana el equipo con más bajas':'Eliminación y baliza   /   Gana quien llegue a 4'
  }
  choice.onchange=update
  update()
  return update
}
const practiceRules=configureRules('practice','practiceBeacon')
configureRules('room','beacon')
function mode(isLan) {
  lan=isLan
  $('practiceRules').hidden=document.querySelector('.maps').hidden=document.querySelector('main>.row').hidden=lan
  practiceRules()
  $('network').setAttribute('aria-pressed',String(lan))
  $('practice').setAttribute('aria-pressed',String(!lan))
  $('modeInfo').textContent='1 jugador + 5 bots'
  play.firstElementChild.textContent=lan?'Crear o unirse a la sala':'Jugar ahora'
  $('error').textContent=lan && location.protocol==='file:'?'Para la LAN, abrí el enlace del servidor. El archivo local permite practicar sin red.':''
  play.disabled=lan && location.protocol==='file:'
}
$('practice').onclick=()=>mode(false)
$('network').onclick=()=>mode(true)
$('controls').onclick=openSettings
$('closeHelp').onclick=()=>$('help').close()
$('fullscreen').onclick=async()=>{
  try{await (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())}
  catch{$('error').textContent='El navegador bloqueó la pantalla completa. Probá con F11.'}
}
select(map);mode(lan);scene.preview(map,0,look)
const screening=premiere({lan:direct,prefs,setSound})
$('loading').remove()
// Let the menu settle and take its first clicks before warming anything up.
// Whoever presses play sooner starts the rehearsal right there.
setTimeout(()=>{
  warm(look)
  if(!direct&&!active&&!settled)rehearse()
},1500)
function warm(skin,id=0){
  if(id>=arms.length||!window.requestIdleCallback)return
  requestIdleCallback(async deadline=>{
    await scene.quiet()
    if(skin!==look||active)return
    if(deadline.didTimeout||deadline.timeRemaining()>=0)scene.warm(id++,skin)
    warm(skin,id)
  })
}
window.onresize=()=>{scene.resize();if(!active) scene.panorama(map)}
import {commands} from './radio.js'
let signalTimer
function announce(text){
  $('signal').textContent=text
  clearTimeout(signalTimer)
  signalTimer=setTimeout(()=>$('signal').textContent='',3400)
  soundscape.play('radio',0,.8,1,'radio')
}
commands.forEach((txt,index)=>{
  const b=document.createElement('button');b.textContent=txt
  b.onclick=()=>{connection.send('radio',{index});$('wheel').close();resume()}
  $('wheel').append(b)
})
$('wheel').oncancel=()=>buttons.reset()
function running(){return !$('outcome').open&&!$('wheel').open&&active&&!pause.open&&!$('roomPanel').open&&!$('help').open}
function unlock(){
  locked=false
  if(document.pointerLockElement===canvas)document.exitPointerLock()
}
function lock() {
  if(!running())return
  try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
const finalScreen=outcome(label=>{
  soundscape.menuMusic()
  $('outcome').classList.toggle('still',prefs.motion===0)
  if(label==='Victoria')soundscape.victory()
  else clearCalls()
  neutral();unlock();buttons.reset()
  for(const id of ['pause','help','wheel','roomPanel'])$(id).close()
  hud.hidden=true
  resetLife()
},()=>lan?connection.lounge():startPractice(),()=>lan?connection.quit():lobbyScreen(map))
function resetNetwork() {
  opening.reset()
  finalScreen.close()
  clearCalls()
  remote=new RemoteFrames();predictor=new Predictor()
  state=null;round=match=-1;alive=false
  frames=fps=0;last=sampleAt=performance.now();accum=0;nextRadar=nextBoard=0
  resetLife();soundscape.reset()
}
function lobbyScreen(i){
  if(pickedMap!==null){i=pickedMap;pickedMap=null}
  soundscape.menuMusic()
  opening.reset()
  finalScreen.close()
  if(!active&&i===map&&!menu.hidden)return
  $('wheel').close();$('signal').textContent=''
  resetLife()
  clearCalls()
  allowed=false;$('feedback').replaceChildren()
  active=false;unlock();buttons.reset();pause.close()
  hud.hidden=true;menu.hidden=false
  select(i)
}
function receive(g,id,arena,ping,members){
  if((!active||match!==g.match)&&g.phase!=='match')soundscape.matchMusic(lan?connection.id:null,g.match)
  if(!active){
    if($('dressing').open)$('dressing').close()
    map=arena;myId=id;active=true;menu.hidden=true;hud.hidden=false
    last=sampleAt=performance.now();accum=0;nextRadar=nextBoard=frames=0
  }
  myId=id;rtt=ping
  const p=g.players[id]
  // Launching the next LAN match takes along whoever is still reading results.
  if(match!==g.match&&g.phase!=='match'&&finalScreen.showing){
    finalScreen.close();hud.hidden=false;soundscape.matchMusic(connection.id,g.match);lock()
  }
  if(g.minutes&&!alive&&p.hp&&!g.observer&&round===g.round&&match===g.match){
    resetLife();yaw=p.yaw;pitch=0;buttons.reset();accum=0
    drawnUntil=performance.now()+2600
  }
  if(round!==g.round||match!==g.match){
    resetLife();soundscape.reset()
    round=g.round;match=g.match;yaw=p.yaw;pitch=p.pitch
    buttons.reset();accum=0
  }
  opening.update(g,id,arena,members)
  const audible=sound&&prefs.announcer>0&&running()&&!document.hidden
  caller.read(g,p,performance.now(),audible,prefs.highlights)
  const damage=life.receive(p,g.observer,yaw,pitch)
  if(damage&&running())soundscape.wound(damage,!p.hp)
  const nowAlive=!!p.hp&&!g.observer
  if(alive&&!nowAlive)neutral()
  alive=nowAlive
  if(lan){
    const reset=remote.push(g,performance.now())
    predictor.sync(maps[map],g,id,reset)
  }
  state=g
  if(g.phase==='match'&&!g.range)finalScreen.show(g,id,map,lan)
}
function resume(){pause.close();buttons.reset();lock()}
const stageLooks=lineup(scene.ready,scene.warmLook,()=>active)
const connection=network({
  keys:()=>prefs.keys,
  editLook,
  prepare:(id,skin,roster)=>scene.prepare(id,skin??look,roster),
  briefing(id,members,stride,local){
    stageLooks(members,stride,local)
    if(members)art.prepare(maps[id],members)
    $('brief').querySelector('img').src=thumbnails[id]
    $('brief').querySelector('b').textContent=sectors[id].join('   /   ')
  },
  aliases:members=>soundscape.roster(members),
  radio:announce,ceiling(value){allowed=value===true},reset:resetNetwork,lobby:lobbyScreen,resume,active:()=>active,reviewing:()=>finalScreen.showing,state:receive,
  named(name){prefs.nickname=$('callAlias').value=name;savePreferences(prefs)},
  home(message){stageLooks(null);lobbyScreen(map);mode(true);$('error').textContent=message},
  event(e){if(e.type==='result')buttons.reset()}
})
function stop(){
  if(!running())return
  neutral();unlock()
  $('roomMenu').hidden=!lan
  $('pauseTitle').textContent=lan?'En partida':'Pausa'
  $('pauseText').textContent=lan?'La partida sigue en red. En la sala ves los equipos, silenciás compañeros y conectás la voz.':'Revisá los controles o volvé al juego.'
  pause.showModal()
}
const {buttons,neutral}=listen(canvas,prefs,{
  active:running,lock,pause:stop,
  look(dx,dy){[yaw,pitch]=turn(prefs,yaw,pitch,dx,dy,buttons.aim)},
  radio(){
    if(lan&&state?.phase==='live'){neutral();unlock();$('wheel').showModal()}
  },
  mute(){$('sound').click()},
  talk(on){if(lan)connection.talk(on)},
  neutral(){if(lan&&active){connection.talk(false);connection.send('stop')}}
})
$('resume').onclick=resume
$('roomMenu').onclick=()=>{pause.close();connection.menu()}
$('pauseSettings').onclick=openSettings
$('exit').onclick=()=>lan?connection.quit():lobbyScreen(map)
pause.oncancel=e=>e.preventDefault()
document.onpointerlockchange=()=>{
  if(document.pointerLockElement===canvas){
    if(running())locked=true
    else unlock()
  } else if(locked)stop()
}
play.onclick=()=>{
  if(lan){connection.open(normalizeName(prefs.nickname,''),look);return}
  startPractice()
}
// Practice gets the same rehearsal as a LAN room. It starts in the menu, so
// the wait after the click only exists for someone who plays right away.
function rehearse(){
  return scene.ready.then(()=>scene.prepare(map,look)).catch(err=>console.warn('Preparación de mapa',err))
}
let entering=false
async function startPractice(){
  if(entering)return
  entering=true
  const busy=active
  const label=play.firstElementChild,title=label.textContent
  const notice=setTimeout(()=>{label.textContent='Preparando…'},120)
  clearTimeout(settled);scene.rush(true)
  await Promise.race([rehearse(),new Promise(resolve=>setTimeout(resolve,6000))])
  clearTimeout(notice);label.textContent=title;entering=false;scene.rush(false)
  // Someone may have opened the gallery or a LAN room while waiting.
  if(lan||active&&!busy)return
  active=false
  resetNetwork()
  local=new Game(map,Math.floor(Math.random()*2**32),$('practiceBeacon').checked,3,
    $('practiceMode').value==='dm'?Number($('practiceMinutes').value):0)
  local.skill=$('practiceSkill').selectedIndex
  const id=local.join(normalizeName(prefs.nickname,'Tano'))
  // Match the practice portraits to the outfits worn in the arena.
  for(const p of local.players)if(p.bot)Object.assign(p,styles[(look.style+p.id*3)%styles.length].kit)
  Object.assign(local.players[id],look)
  receive(local,id,map,0);lock()
}
function radar(g,p,yaw) {
  const m=maps[map],c=ctx,scale=radarScale(m)
  c.setTransform(1,0,0,1,0,0)
  c.clearRect(0,0,300,300);c.drawImage(art.background(m),0,0)
  c.translate(150,150);c.scale(scale,scale)
  if(g.beacon){c.fillStyle='#ffcb27';c.fillRect(g.beacon.x-.65,g.beacon.z-.65,1.3,1.3)}
  if(g.sudden){c.fillStyle='#ffca2766';c.beginPath();c.arc(0,0,4.5,0,7);c.fill()}
  for(const item of g.pickups??[]){
    if(item.team!==p.team)continue
    const {x,z}=item
    c.fillStyle='#071629';c.beginPath();c.arc(x,z,1.22,0,7);c.fill()
    if(item.kind==='pill'){
      c.fillStyle='#56d6ff';c.beginPath();c.moveTo(x+.1,z-1.08);c.lineTo(x-.71,z+.1)
      c.lineTo(x-.14,z+.1);c.lineTo(x-.26,z+1.08);c.lineTo(x+.76,z-.27);c.lineTo(x+.1,z-.27);c.fill()
    }else{
      c.fillStyle='#7eff9e';c.fillRect(x-.25,z-.87,.5,1.74);c.fillRect(x-.87,z-.25,1.74,.5)
    }
  }
  const labels=[]
  for(const q of g.players) if(q.hp && q.team===p.team && q!==p) {
    c.fillStyle=colors[p.team];c.beginPath();c.arc(q.x,q.z,.72,0,7);c.fill()
    const name=(q.bot?'BOT · ':'')+q.name
    const x=clamp(q.x*scale, -80,80),z=q.z*scale
    const lanes=[20,-14,42,-36,64,-58,86,-80,108,-102]
    const y=lanes.map(d=>z+d).find(v=>v>=-130&&v<=144&&
      !labels.some(t=>Math.abs(t.x-x)<138&&Math.abs(t.y-v)<21))
    if(y!==undefined)labels.push({x,y,name})
  }
  c.save();c.scale(1/scale,1/scale)
  for(const {x,y,name} of labels)art.draw(c,name,x,y)
  c.restore()
  c.translate(p.x,p.z);c.rotate(yaw);c.fillStyle='#ffce3c'
  c.beginPath();c.moveTo(0,-1.52);c.lineTo(1.02,1);c.lineTo(0,.57);c.lineTo(-1.02,1);c.fill()
}
function set(id,text) {if($(id).textContent!==text) $(id).textContent=text}
let nextRadar=0,nextBoard=0
function renderHud(g,p,me,dir) {
  const seconds=g.phase==='match'?0:Math.ceil(g.left),ready=g.phase==='ready'
  $('guide').hidden=!ready
  if(ready&&$('guide').dataset.map!==String(map)){
    $('guide').dataset.map=map
    $('guide').querySelector('span').textContent=sectors[map].join('   /   ')+'     ·     1–6 Armas   ·   Recogida automática   ·   Doble salto'
    const [healthHint,pillHint]=$('guide').querySelectorAll('small b')
    healthHint.textContent='Cruz verde  ·  +'+HEAL+' vida al pasar'
    pillHint.textContent='Rayo azul  ·  +'+SPEED+'% velocidad / +'+DAMAGE+'% daño por '+DURATION+' s'
  }
  const b=g.beacon
  set('mission',b?(b.active?'BALIZA ACTIVA':'BALIZA')+' · '+((b.attack===me.team)!==b.active?'Mantené E para '+(b.active?'detener':'activar'):'Defendé la zona')+'  '+Math.floor(100*b.progress/(b.active?180:120))+'%':'')
  // The draw changes the weapon in hand on every life. Say which one it is.
  set('supply',!g.range&&!g.observer&&me.hp&&(ready||performance.now()<drawnUntil)?
    'Te tocó  '+arms[me.weapon].name+'  ·  '+arms[me.weapon].type:'')
  set('round',g.range?'GALERÍA':g.minutes?'DM':'RONDA '+g.round)
  set('timer',Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))
  for(const i of [0,1]){
    const name=g.teams[i],total=g.players.filter(q=>!q.off&&q.team===i&&(q.alive??q.hp>0)).length
    const side=g.sides[i]?'Norte':'Sur',b=$(i?'red':'blue')
    const label=(i?'◆ ':'▲ ')+name
    const desc=(g.minutes?'KILLS':side)+' · '+total+' en pie'
    const key=label+desc+g.score[i]
    if(b.dataset.key!==key){
      b.dataset.key=key
      const small=document.createElement('small'),span=document.createElement('span')
      small.textContent=label;span.textContent=desc;small.append(span)
      b.replaceChildren(small,String(g.score[i]))
    }
  }
  set('status',(fps||'–')+' FPS')
  $('status').dataset.play=lan?'lan':'practica'
  $('status').style.color=colors[me.team]
  set('banner',g.phase==='match'?'':ready?'Equipo '+g.teams[me.team]+'  ·  '+seconds:g.phase==='live'?'':g.winner<0?'Empate':
    (me.team===g.winner?'Ganaste':'Perdiste')+' la ronda'+' · '+g.reason)
  const wait=g.minutes&&!alive&&g.phase==='live'&&me.deathAt!=null?Math.ceil(respawnSeconds-(g.step-me.deathAt)*DT):0
  set('spectate',wait>0?'Reaparecés en '+wait+' s':!alive?(p.hp?'Observando a '+(p.bot?'BOT · ':'')+p.name:'Eliminado'):p.swap?'Equipando…':p.reload?(p.weapon===3?'Cargando · '+p.ammo+' / 6':'Recargando…'):p.weapon!==KNIFE&&!p.ammo&&!p.reserve?'Sin munición':'')
  const active=alive&&g.phase==='live',receipt=active&&me.pickup
  rack(me,active&&!g.observer&&!buttons.has('board'))
  if(active&&me.found&&!p.swap&&!p.reload){
    const [,id,ammoOnly]=me.found
    set('spectate',(ammoOnly?'Munición · ':'Recogiste ')+arms[id].name)
  }
  const secondsLeft=active&&me.boostUntil?Math.ceil((me.boostUntil-g.step)*DT):0
  const nearFood=active&&me.hp===100&&g.pickups?.some(q=>q.team===me.team&&q.kind!=='pill'&&(q.x-me.x)**2+(q.z-me.z)**2<2.25)
  set('heal',receipt?.[2]?(receipt[1]==='cola'?'Coca-Cola':'Sándwich')+'  ·  +'+receipt[2]+' vida':
    nearFood?'Vida al máximo':'')
  set('boost',secondsLeft>0?
    'Rayo azul  ·  +'+SPEED+'% velocidad  /  +'+DAMAGE+'% daño  ·  '+secondsLeft+' s':'')
  set('hp','+  '+p.hp)
  $('hp').style.borderColor=colors[p.team]
  $('hp').style.color=p.hp<35?'#ff7654':'white'
  const ammo=p.weapon===KNIFE?'∞ <small>CUCHILLO</small>':p.ammo+' <small>/ '+p.reserve+'</small>'
  if($('ammo').innerHTML!==ammo) $('ammo').innerHTML=ammo
  $('hit').hidden=!p.hit
  injury.style.opacity=String(life.pulse)
  // Still a flash without motion, only softer for whoever turned it down.
  injury.style.setProperty('--burst',(life.burst**1.5*(.5+.5*prefs.motion/100)).toFixed(3))
  const scoped=alive&&buttons.aim&&p.weapon===4&&!p.reload&&!p.swap
  $('scope').hidden=!scoped
  $('cross').hidden=!p.hp||scoped
  $('cross').style.setProperty('--bloom',1+(p.heat||0)*.76+(p.moving?.18:0))
  showNotices(g)
  const now=performance.now(),board=$('board')
  if(buttons.has('board')&&(board.hidden||now>=nextBoard)){
    scoreboard(board,g,myId);nextBoard=now+100
  }
  board.hidden=!buttons.has('board')
  if(now>=nextRadar){radar(g,p,dir);nextRadar=now+1000/30}
  if(prefs.subtitles&&p.blind>0)set('spectate','Desorientación')
  if(g.range){
    $('banner').classList.add('rangeReadout')
    set('timer',g.time.toFixed(1))
    set('banner',g.summary());set('spectate',previous?'Anterior · '+previous:'Blanco fijo y móvil')
    set('tips','[  Serie A    ·    ]  Serie B    ·    Enter  Reiniciar    ·    Esc  Menú')
    return
  }
  $('banner').classList.remove('rangeReadout')
  if(g.sudden&&g.phase==='live')set('spectate','Controlá el centro · '+g.zone.map(x=>(x/60).toFixed(1)).join(' / ')+' s')
  const action=p.weapon===KNIFE?keyLabel(prefs.keys.fire.find(Boolean))+'  Atacar':keyLabel(prefs.keys.reload.find(Boolean))+'  Recarga'
  set('tips',arms[p.weapon].name+'  ·  '+(locked?action+'   ·   '+keyLabel(prefs.keys.board.find(Boolean))+'  Marcador   ·   '+keyLabel(prefs.keys.mute.find(Boolean))+'  Sonido   ·   ESC  Menú':'Clic para capturar el mouse   ·   ESC  Menú'))
}
function animate(now) {
  requestAnimationFrame(animate)
  const frameTime=(now-last)/1000
  const dt=frameSeconds(now-last,lan);last=now
  const playing=running()&&state
  const chat=lan&&connection.speaking()
  soundscape.music(screening.playing?'cine':playing?state.phase:active&&!$('outcome').open?'pause':'menu',chat)
  if(!playing||document.hidden){
    scene.idle(frameTime,prefs.motion/100)
    // Let the final call finish over the result dialog.
    if(!$('outcome').open&&!soundscape.previewing&&(caller.pending||soundscape.speaking))clearCalls()
    if(!playing)return
  }
  frames++
  if(now-sampleAt>=1000){fps=Math.round(1000*frames/(now-sampleAt));sampleAt=now;frames=0}
  yaw=angle(yaw+(buttons.has('lookR')-buttons.has('lookL'))*dt*1.95)
  pitch=clamp(pitch+(buttons.has('lookU')-buttons.has('lookD'))*dt*1.26,-1.3,1.3)
  accum+=dt
  const batch=[]
  while(accum>=DT){
    accum-=DT
    const u=buttons.read(yaw,pitch)
    if(lan){
      if(alive&&state.phase==='live')batch.push(predictor.step(u))
    }else{
      if(local.phase==='match')break
      local.players[myId].u=u;local.tick()
      receive(local,myId,map,0)
    }
  }
  if(batch.length)connection.send('input',{match,round,tick:state.step,frames:batch})
  const g=lan?remote.sample(now,myId):local
  if(lan&&alive&&g.phase==='live')g.players[myId]=predictor.current(dt)
  const me=g.players[myId]
  const p=alive||life.falling?me:g.players.find(q=>q.team===me.team&&q.hp&&!q.off)||me
  const fall=p===me?life.fall:null
  document.body.classList.toggle('fallen',!!life.fall)
  document.body.classList.toggle('falling',!!fall)
  const dir=alive?yaw:fall?.yaw??p.yaw
  hud.style.setProperty('--veil',Math.min(.98,(p.blind||0)*2))
  const line=caller.take(now,!!soundscape.speaking,describe)
  if(line)soundscape.say(line,false,chat)
  set('commentary',prefs.subtitles?soundscape.speaking||'':'')
  soundscape.frame(g,p,map,dir)
  react(g,me,!lan||allowed,alive)
  scene.gore(filters(!lan||allowed,prefs).blood)
  scene.frame(map,g,p.id,dir,alive?pitch:fall?.pitch??p.pitch,buttons.aim&&alive,dt,prefs.fov,prefs.motion/100,fall,frameTime)
  renderHud(g,p,me,dir)
  life.advance(dt,reducedMotion.matches?0:prefs.motion/100)
}
requestAnimationFrame(animate)
