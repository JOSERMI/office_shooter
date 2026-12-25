import {Traffic} from './metrics.js'
import {stateReader} from './wire.js'
import {teamVoice} from './voice.js'
import {sessionPanel} from './session.js'
import {HELLO} from './protocol.js'
import {maps} from './maps.js'
import {scoreboard} from './board.js'
import {Events} from './interpolation.js'

const $=id=>document.getElementById(id)
export const inviteCode=new URLSearchParams(location.search).get('s')||''
const secret=new URLSearchParams(location.hash.slice(1)).get('host')||''
export const invited=!!(inviteCode||secret)
const text=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e}
function button(label,click){
  const b=text('button',label);b.className='subtle';b.onclick=click;return b
}

export function network(handlers){
  const muted=new Set()
  const dialog=$('roomPanel')
  const events=new Events()
  let skin,socket,admin=false,room,seat,ping,retry,beat,expires=0,seen=0,showMenu=false
  const send=(type,body={})=>{
    if(socket?.readyState===1&&socket.bufferedAmount<8192)socket.send(JSON.stringify({...body,type}))
  }
  const results=sessionPanel(send)
  const voice=teamVoice(send,muted,handlers.keys)
  const notify=message=>{$('notice').textContent=message}
  const modal=()=>{if(!dialog.open)dialog.showModal()}
  const clean=()=>{
    clearInterval(beat);clearTimeout(retry)
    voice.stop();muted.clear();results.reset();$('flow').textContent=''
    $('results').replaceChildren();delete $('results').dataset.key
    if(socket){socket.onclose=null;socket.close();socket=null}
  }
  function quit(message=''){
    voice.stop()
    if(seat)send('leave')
    clean()
    seat=room=null;showMenu=false;events.serial=0
    dialog.close()
    handlers.home(message)
  }
  function rooms(list){
    $('rooms').replaceChildren(...list.map(r=>text('div',r.title+'   /   '+maps[r.map].name+'   ·   '+r.count+' de '+r.capacity+(r.locked?'   ·   Bloqueada':''))))
    if(!list.length)$('rooms').textContent='Todavía no hay salas abiertas.'
  }
  function paint(){
    if(!room)return
    const mine=room.members.find(x=>x.uid===seat.uid)
    if(!mine)return
    voice.configure(mine.id,room.voice)
    seat.id=mine.id
    const stride=Math.max(3,room.size)
    const waiting=['lobby','match'].includes(room.phase)
    $('joinPanel').hidden=true;$('inRoom').hidden=false
    $('roomTitle').textContent=room.title
    $('roomSummary').textContent=maps[room.map].name+'  /  '+room.size+' vs '+room.size+
      (room.beacon?'  ·  Baliza':'')+(room.tactical?'  ·  Táctico permitido':'  ·  Oficina')+(room.market?'  ·  Créditos':'  ·  Kits')+(room.fill?'  ·  Con bots':'  ·  Sin bots')+(room.locked?'  ·  Bloqueada':'')+(room.paused?'  ·  En pausa':'')
    handlers.briefing(room.map)
    $('roomCode').textContent=room.code
    $('inviteUrl').value=location.origin+'/?s='+room.code
    $('readyLine').hidden=!waiting
    $('ready').textContent=mine.ready?'Cancelar listo':'Estoy listo'
    $('ready').setAttribute('aria-pressed',String(mine.ready))
    $('startMatch').hidden=!admin
    $('startMatch').textContent=room.phase==='match'?'Revancha':'Iniciar'
    $('startMatch').disabled=!room.members.every(s=>s.ready&&!s.away)||(!room.fill&&room.members.length<room.size*2)
    $('backGame').hidden=waiting
    $('session').hidden=!admin
    $('hostBar').hidden=!admin
    $('trade').hidden=!admin||!waiting||room.members.length!==room.size*2
    if(!$('trade').hidden){
      for(const [team,id] of ['tradeA','tradeB'].entries()){
        const el=$(id),current=el.value
        const teamPlayers=room.members.filter(m=>Math.floor(m.id/stride)===team&&!m.away)
        el.replaceChildren(...teamPlayers.map(m=>new Option(m.name,m.uid)))
        if(teamPlayers.some(p=>p.uid===current))el.value=current
      }
    }
    $('editTeams').hidden=!admin||room.phase!=='lobby'
    $('lockRoom').textContent=room.locked?'Desbloquear':'Bloquear'
    $('changeMap').hidden=!waiting
    $('pauseRoom').hidden=waiting
    $('pauseRoom').disabled=!['ready','end'].includes(room.phase)
    $('pauseRoom').textContent=room.paused?'Reanudar':'Pausar'
    $('results').hidden=room.phase!=='match'
    $('squads').replaceChildren(...room.teams.map((name,t)=>{
      const card=document.createElement('article')
      card.append(text('h3',(t?'◆ ':'▲ ')+name))
      for(let j=0;j<room.size;j++){
        const x=room.members.find(m=>m.id===t*stride+j)
        const row=document.createElement('div');row.className='teamRow'
        row.append(text('span',x?x.name+(x.uid===seat.uid?' · Vos':''):room.fill?'Bot':'Libre'))
        const status=text('small',!x?'':x.away?'Reservado':x.late?'Espera':!waiting?'En juego':x.ready?'Listo':'Sin confirmar')
        if(x?.ready)status.className='ok'
        row.append(status)
        if(x&&x.uid!==seat.uid&&Math.floor(mine.id/stride)===t){
          const mute=button(muted.has(x.uid)?'Oír':'Silenciar',()=>{
            if(muted.has(x.uid))muted.delete(x.uid);else muted.add(x.uid)
            voice.mute(x.uid)
            paint()
          })
          row.append(mute)
        }
        if(admin&&x&&x.uid!==seat.uid){
          if(waiting){
            const move=button('⇄',()=>send('move',{uid:x.uid,team:1-t}))
            move.title='Mover al otro equipo';row.append(move)
          }
          const kick=button('×',()=>send('kick',{uid:x.uid}));kick.title='Liberar plaza';row.append(kick)
        }
        card.append(row)
      }
      if(waiting&&Math.floor(mine.id/stride)!==t){
        const btn=button('Cambiarme',()=>send('team',{team:t}));btn.classList.add('change')
        card.append(btn)
      }
      return card
    }))
  }
  function packet(m){
    seen=Date.now()
    if(m.type==='welcome'){
      admin=m.admin
      if(seat){send('resume',{code:seat.code,ticket:seat.ticket});return}
      $('connectInfo').textContent=admin?'Anfitrión · Creá una sala o ingresá con un código.':'Pedile el código al anfitrión o usá su enlace de invitación.'
      $('forms').hidden=false;$('createPanel').hidden=!admin
      rooms(m.rooms)
      return
    }
    if(m.type==='list')rooms(m.rooms)
    if(m.type==='pong')ping=Math.max(0,Math.round(performance.now()-m.at))
    if(m.type==='error'){
      if(expires)return quit(m.message)
      notify(m.message)
    }
    if(m.type==='closed')return quit(m.message)
    if(m.type==='seat'){
      seat=m;expires=0;notify('');$('inviteUrl').hidden=true
      handlers.reset()
    }
    if(m.type==='results'&&seat&&admin)results.show(m)
    if(m.type==='room'&&seat){
      if(room?.phase!==m.phase)results.reset()
      room=m;handlers.ceiling(m.tactical);paint()
      if(room.phase!=='live'||room.paused)voice.playing(false)
      if(room.phase==='lobby'){showMenu=false;handlers.lobby(room.map);modal()}
      else if(room.paused||showMenu){modal()}
      else if(room.phase!=='match')dialog.close()
    }
    if((m.type==='voicePeers'||m.type==='voiceSignal')&&seat)return voice.packet(m)
    if(m.type==='radio'&&!muted.has(m.uid))handlers.radio(m.text)
    if(m.type==='event'&&events.accept(m.event))handlers.event(m.event)
    if(m.type==='state'&&room&&seat){
      voice.playing(m.phase==='live'&&!m.observer&&!!m.players[seat.id].hp&&!room.paused)
      if(m.phase==='match'){
        if(handlers.active())handlers.lobby(room.map)
        showMenu=true
        modal()
        $('roomTitle').textContent='Ganó '+m.teams[m.winner]+' · '+m.score.join(' – ')
        scoreboard($('results'),m,seat.id)
        return
      }
      if(showMenu&&!room.paused&&!handlers.active()){
        showMenu=false;dialog.close()
      }
      if(!showMenu&&!room.paused)dialog.close()
      handlers.state(m,seat.id,room.map,ping??0)
    }
  }
  function connect(){
    clearInterval(beat)
    socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play')
    const current=socket
    seen=Date.now()
    socket.onopen=()=>{if(socket===current)send('hello',{...HELLO,host:secret||undefined})}
    const read=stateReader(),traffic=new Traffic()
    $('flow').textContent=''
    socket.onmessage=e=>{
      if(current!==socket)return
      const data=read(JSON.parse(e.data))
      if(!data)return
      const d=traffic.record(e.data,data,performance.now())
      if(d&&seat)$('flow').textContent=d.down.toFixed(1)+' kB/s ↓  ·  p95 '+(d.rtt==null?'–':Math.round(d.rtt))+' ms  ·  Δ '+Math.round(d.jitter)+' ms'
      packet(data)
    }
    socket.onclose=e=>{
      voice.stop();clearInterval(beat);results.reset()
      if(e.code===4000||e.code===4003||!seat)return quit(e.reason||'Servidor no disponible.')
      if(!expires)expires=Date.now()+30000
      if(Date.now()>=expires)return quit('Venció la reserva de 30 segundos.')
      handlers.lobby(room?.map??0)
      $('inRoom').hidden=true;$('joinPanel').hidden=true
      notify('Se cortó la red. Recuperando tu plaza…')
      modal()
      retry=setTimeout(connect,700)
    }
    beat=setInterval(()=>{
      if(Date.now()-seen>5800)current.close()
      else send('ping',{at:performance.now(),rtt:ping||0})
    },1500)
  }
  $('createGame').onclick=()=>send('create',{skin,allowVoice:$('allowVoice').checked,allowExport:$('allowExport').checked,tactical:$('allowTactical').checked,standard:$('standard').checked,name:$('playerName').value,title:$('roomName').value,
    skill:$('skill').selectedIndex,beacon:$('beacon').checked,market:$('market').checked,size:Number($('size').value),map:$('arena').selectedIndex,fill:$('fill').checked,
    teams:[$('teamA').value,$('teamB').value]})
  $('refresh').onclick=()=>send('list')
  $('joinGame').onclick=()=>send('join',{skin,name:$('playerName').value,code:$('code').value})
  $('inviteBtn').onclick=async()=>{
    const input=$('inviteUrl')
    input.hidden=false;input.select()
    try{await navigator.clipboard.writeText(input.value);notify('Enlace copiado')}
    catch{notify('Copiá el enlace seleccionado con Ctrl+C.')}
  }
  $('ready').onclick=()=>send('ready',{value:!room.members.find(x=>x.uid===seat.uid).ready})
  $('startMatch').onclick=()=>{showMenu=false;send('start')}
  $('lockRoom').onclick=()=>send('lock')
  $('editTeams').ontoggle=()=>{
    if(!$('editTeams').open||!room)return
    $('renameA').value=room.teams[0];$('renameB').value=room.teams[1]
  }
  $('swapSeats').onclick=()=>{
    send('swap',{a:$('tradeA').value,b:$('tradeB').value})
    $('trade').open=false
  }
  $('applyNames').onclick=()=>{
    send('rename',{teams:[$('renameA').value,$('renameB').value]})
    $('editTeams').open=false
  }
  $('endRoom').onclick=()=>send('close')
  $('changeMap').onclick=()=>send('map',{map:1-room.map})
  $('pauseRoom').onclick=()=>send('pause')
  $('leaveRoom').onclick=()=>quit()
  $('backGame').onclick=()=>{
    if(room.paused)return notify('Esperando que el anfitrión reanude la partida.')
    showMenu=false;dialog.close();handlers.resume()
  }
  dialog.oncancel=e=>{e.preventDefault();if(handlers.active())$('backGame').click();else if(!room)quit()}
  return {
    open(map,name,look){
      skin=look
      clean();notify('');ping=expires=0
      $('playerName').value=name;$('arena').selectedIndex=map
      $('code').value=inviteCode.toUpperCase()
      $('joinPanel').hidden=false;$('forms').hidden=$('inRoom').hidden=true
      $('connectInfo').textContent='Conectando…'
      modal();connect()
    },
    send,quit,talk:voice.transmit,menu(){showMenu=true;paint();modal()}
  }
}
