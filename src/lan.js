import {portrait,roomLooks} from './closet.js'
import {styles} from './skin.js'
import {validTeams} from './names.js'
import {link} from './link.js'
import {teamVoice} from './voice.js'
import {sessionPanel} from './session.js'
import {HELLO,inputPacket} from './protocol.js'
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
  let skin,socket,admin=false,room,seat,ping,retry,beat,expires=0,showMenu=false
  const send=(type,body={})=>{
    socket?.({type:'send',raw:JSON.stringify(type==='input'?inputPacket(body):{...body,type})})
  }
  const showLooks=roomLooks(send,(kit,team,apply)=>{
    send('ready',{value:false})
    handlers.editLook(kit,team,apply)
  })
  const results=sessionPanel(send)
  const voice=teamVoice(send,muted,handlers.keys)
  const notify=message=>{$('notice').textContent=message}
  const modal=()=>{if(!dialog.open)dialog.showModal()}
  const clean=()=>{
    clearInterval(beat);clearTimeout(retry)
    voice.stop();muted.clear();results.reset();$('flow').textContent=''
    $('results').replaceChildren();delete $('results').dataset.key
    if(socket){socket({type:'close'});socket=null}
  }
  const demo=document.createElement('audio')
  $('hearName').onclick=()=>{
    demo.currentTime=0
    demo.play().catch(()=>notify('No se pudo escuchar el alias.'))
  }
  function quit(message=''){
    voice.stop()
    if(seat)send('leave')
    clean()
    demo.pause();demo.removeAttribute('src')
    handlers.aliases([])
    seat=room=null;showMenu=false;events.serial=0
    $('dressing').close()
    dialog.close()
    handlers.home(message)
  }
  function rooms(list){
    $('rooms').replaceChildren(...list.map(r=>text('div',r.title+'   /   '+maps[r.map].name+(r.minutes?' · Deathmatch '+r.minutes+' min':' · Rondas')+'   ·   '+r.count+' de '+r.capacity+(r.locked?'   ·   Bloqueada':''))))
    if(!list.length)$('rooms').textContent='Todavía no hay salas abiertas.'
  }
  let preparing,prepared,finishAt=0
  function stage(id,initial){
    if(id===prepared||id===preparing)return
    preparing=id
    const ready=$('ready')
    ready.disabled=true
    ready.textContent='Preparando mapa…'
    let limit
    Promise.race([handlers.prepare(id,initial,()=>room?.map===id&&seat?{members:room.members,size:room.size,local:seat.id}:null),new Promise(resolve=>{limit=setTimeout(resolve,4500)})])
      .catch(err=>console.warn('Preparación de mapa',err))
      .finally(()=>{
        clearTimeout(limit)
        if(preparing!==id)return
        prepared=id;preparing=undefined
        ready.disabled=false
        ready.textContent=ready.getAttribute('aria-pressed')==='true'?'Cancelar listo':'Estoy listo'
      })
  }
  function paint(){
    if(!room)return
    const mine=room.members.find(x=>x.uid===seat.uid)
    if(!mine)return
    voice.configure(mine.id,room.voice)
    const recorded=['mp3','wav'].includes(mine.nameAudio)
    $('nameStatus').hidden=!mine.nameAudio
    $('nameMessage').textContent=recorded?'Tu alias ya está grabado.':
      mine.nameAudio==='pending'?'Preparando tu alias. Ya podés jugar.':'Se usará la voz local o el deletreo.'
    $('hearName').hidden=!recorded
    if(recorded){
      const url='/v4/alias/'+mine.uid+'.'+mine.nameAudio
      if(demo.getAttribute('src')!==url){demo.preload='none';demo.src=url}
    }
    if(room.phase==='live')demo.pause()
    seat.id=mine.id
    const stride=Math.max(3,room.size)
    const waiting=['lobby','match'].includes(room.phase)
    $('joinPanel').hidden=true;$('inRoom').hidden=false
    $('roomTitle').textContent=room.title
    $('roomSummary').textContent=maps[room.map].name+'  /  '+room.size+' vs '+room.size+
      (room.minutes?'  ·  Deathmatch '+room.minutes+' min':'  ·  Rondas'+(room.beacon?' / Baliza':''))+(room.tactical?'  ·  Táctico permitido':'  ·  Oficina')+(room.market?'  ·  Créditos':'  ·  Kits')+(room.fill?'  ·  Con bots':'  ·  Sin bots')+(room.locked?'  ·  Bloqueada':'')+(room.paused?'  ·  En pausa':'')
    handlers.briefing(room.map,waiting?room.members:null,stride,mine.id)
    $('roomCode').textContent=room.code
    $('inviteUrl').value=location.origin+'/?s='+room.code
    $('readyLine').hidden=!waiting
    showLooks(mine,skin,Math.floor(mine.id/stride),waiting,room.standard)
    if(waiting)stage(room.map,mine.skin)
    const count=room.members.filter(m=>m.ready&&!m.away).length
    $('readySummary').textContent=count+' de '+room.members.length+' listos · '+(!room.fill&&room.members.length<room.size*2?'Faltan jugadores':admin?'Vos iniciás la partida':'Inicia el anfitrión')
    $('ready').textContent=preparing===room.map?'Preparando mapa…':mine.ready?'Cancelar listo':'Estoy listo'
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
      const occupied=room.members.filter(m=>Math.floor(m.id/stride)===t).length
      const label=text('h3',(t?'◆ ':'▲ ')+name)
      label.append(text('small',occupied+' / '+room.size));card.append(label)
      for(let j=0;j<room.size;j++){
        const x=room.members.find(m=>m.id===t*stride+j)
        const row=document.createElement('div');row.className='teamRow'
        const id=x?x.skin?.style??0:room.fill?14:15
        row.append(portrait(id))
        const who=text('span',x?x.name+(x.uid===seat.uid?' · Vos':''):room.fill?'Bot':'Libre')
        if(x)who.append(text('em',styles[id].name))
        else row.classList.add('unclaimed')
        row.append(who)
        const status=text('small',!x?'':x.away?'Reservado':x.late?'Espera':!waiting?'En juego':x.trade?'Pide cambio':x.ready?'Listo':'Sin confirmar')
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
        const offer=room.members.find(x=>x.trade&&!x.away&&Math.floor(x.id/stride)===t)
        if(offer||occupied>=room.size||mine.trade){
          btn.textContent=offer?'Intercambiar con '+offer.name:mine.trade?'Cancelar pedido':'Pedir intercambio'
          btn.onclick=()=>send('trade',{uid:offer?.uid})
        }
        card.append(btn)
      }
      return card
    }))
  }
  function packet(m){
    if(m.type==='welcome'){
      admin=m.admin
      $('namePolicy').hidden=!m.recordNames
      if(seat){send('resume',{code:seat.code,ticket:seat.ticket});return}
      $('connectInfo').textContent=admin?'Anfitrión · Creá una sala o ingresá con un código.':'Pedile el código al anfitrión o usá su enlace de invitación.'
      $('forms').hidden=false;$('createPanel').hidden=!admin
      rooms(m.rooms)
      return
    }
    if(m.type==='list')rooms(m.rooms)
    if(m.type==='error'){
      if(expires)return quit(m.message)
      notify(m.message)
    }
    if(m.type==='closed')return quit(m.message)
    if(m.type==='seat'){
      dialog.scrollTop=0
      seat=m;expires=0;notify('');$('inviteUrl').hidden=true
      handlers.reset()
    }
    if(m.type==='results'&&seat&&admin)results.show(m)
    if(m.type==='room'&&seat){
      if(room?.phase!==m.phase)results.reset()
      handlers.aliases(m.members)
      const entered=$('inRoom').hidden
      room=m;handlers.ceiling(m.tactical);paint()
      if(entered)dialog.scrollTop=0
      if(room.phase!=='live'||room.paused)voice.playing(false)
      if(room.phase==='lobby'){showMenu=false;handlers.lobby(room.map);modal()}
      else if(room.paused||showMenu){modal()}
      // Keep the dialog over the menu until the first world state. Avoid
      // presenting an unrelated menu frame while switching to the HUD.
      else if(room.phase!=='match'&&handlers.active())dialog.close()
    }
    if((m.type==='voicePeers'||m.type==='voiceSignal')&&seat)return voice.packet(m)
    if(m.type==='radio'&&!muted.has(m.uid))handlers.radio(m.text)
    if(m.type==='event'&&events.accept(m.event))handlers.event(m.event)
    if(m.type==='state'&&room&&seat){
      voice.playing(m.phase==='live'&&!m.observer&&!!m.players[seat.id].hp&&!room.paused)
      // Let the final impact and fall play before showing the match results.
      if(m.phase!=='match')finishAt=0
      if(m.phase==='match'&&handlers.active()&&!showMenu&&!finishAt)finishAt=performance.now()+1550
      // Give the last multi-kill time to finish, even if another cue was playing.
      const finished=m.phase==='match'&&performance.now()>=finishAt&&(!handlers.pendingCall()||performance.now()>=finishAt+4600)
      if(m.phase==='match'&&(!handlers.active()||showMenu||finished)){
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
      handlers.state(m,seat.id,room.map,ping??'–')
    }
  }
  function connect(){
    clearInterval(beat)
    $('flow').textContent=''
    let wait=0
    const url=(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play'
    const current=link(url,e=>{
      if(current!==socket)return
      if(e.type==='open')send('hello',{...HELLO,host:secret||undefined})
      if(e.type==='closed')return disconnected(e)
      if(e.type==='stats'){
        const d=e.stats
        if(seat)$('flow').textContent=d.down.toFixed(1)+' kB/s ↓  ·  p95 '+(d.rtt==null?'–':Math.round(d.rtt))+
          ' ms  ·  Δ '+Math.round(d.jitter)+' ms  ·  UI '+Math.round(wait)+' ms'
        wait=0
      }
      if(e.type==='packet'){
        wait=Math.max(wait,performance.timeOrigin+performance.now()-e.received)
        ping=e.ping
        packet(e.data)
        if(e.data.type==='state')current({type:'consume'})
      }
    })
    socket=current
    beat=setInterval(()=>current({type:'beat'}),1500)
    function disconnected(e){
      socket=null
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
  }
  $('createGame').onclick=()=>{
    const teams=[$('teamA').value,$('teamB').value]
    if(!validTeams(teams)){
      const field=$(teams[0].trim().length<2?'teamA':'teamB')
      field.focus()
      field.setCustomValidity('Escribí dos nombres distintos de 2 a 16 caracteres. Usá letras, números, espacios o guiones.')
      field.reportValidity();field.setCustomValidity('')
      return
    }
    notify('')
    send('create',{skin,recordName:$('recordName').checked,allowVoice:$('allowVoice').checked,allowExport:$('allowExport').checked,tactical:$('allowTactical').checked,standard:$('standard').checked,name:$('playerName').value,title:$('roomName').value,
    minutes:$('roomMode').value==='dm'?Number($('roomMinutes').value):0,skill:$('skill').selectedIndex,beacon:$('beacon').checked,market:$('market').checked,size:Number($('size').value),map:$('arena').selectedIndex,fill:$('fill').checked,
    teams})
  }
  $('refresh').onclick=()=>send('list')
  $('joinGame').onclick=()=>send('join',{skin,recordName:$('recordName').checked,name:$('playerName').value,code:$('code').value})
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
    send,quit,talk:voice.transmit,speaking:voice.speaking,menu(){showMenu=true;paint();modal()}
  }
}
