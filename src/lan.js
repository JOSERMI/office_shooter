import {portrait,roomLooks} from './closet.js'
import {styles} from './skin.js'
import {normalizeName} from './names.js'
import {link} from './link.js'
import {teamVoice} from './voice.js'
import {HELLO,inputPacket} from './protocol.js'
import {maps} from './maps.js'
import {Events} from './interpolation.js'

const $=id=>document.getElementById(id)
// Opened from another PC's address: there is a room to join there. The host
// itself may also come in through localhost and practice alone.
export const served=location.protocol!=='file:'&&!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)
const text=(tag,value)=>{const e=document.createElement(tag);e.textContent=value;return e}
function button(label,click){
  const b=text('button',label);b.className='subtle';b.onclick=click;return b
}

export function network(handlers){
  const muted=new Set()
  const dialog=$('roomPanel')
  const events=new Events()
  let skin,socket,room,seat,ping,retry,beat,expires=0,showMenu=false
  let open=null,entering=false
  const send=(type,body={})=>{
    socket?.({type:'send',raw:JSON.stringify(type==='input'?inputPacket(body):{...body,type})})
  }
  const showLooks=roomLooks(send,handlers.editLook)
  const voice=teamVoice(send,muted,handlers.keys)
  const notify=message=>{$('notice').textContent=message}
  const modal=()=>{if(!dialog.open)dialog.showModal()}
  const clean=()=>{
    clearInterval(beat);clearTimeout(retry)
    voice.stop();muted.clear();$('flow').textContent=''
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
    $('standing').hidden=true
    seat=room=open=null;showMenu=entering=false;events.serial=0
    $('dressing').close()
    dialog.close()
    handlers.home(message)
  }
  const describe=r=>maps[r.map].name+'  ·  '+(r.minutes?'Deathmatch '+r.minutes+' min':r.beacon?'Rondas con baliza':'Rondas')+
    '  ·  '+r.size+' vs '+r.size+(r.fill?'':'  ·  Sin bots')
  // Load the arena while people wait: once launched, everybody is playing.
  // The room starts at Azotea, so that one is ready before it even exists.
  let preparing,prepared
  function stage(){
    const id=room?.map??open?.map??1
    if(id===prepared||id===preparing)return
    preparing=id
    let limit
    Promise.race([handlers.prepare(id),new Promise(resolve=>{limit=setTimeout(resolve,6000)})])
      .catch(err=>console.warn('Preparación de mapa',err))
      .finally(()=>{
        clearTimeout(limit)
        if(preparing!==id)return
        prepared=id;preparing=undefined
        door();bar()
      })
  }
  // Only a name to get in. The first one creates the room by entering.
  function door(){
    if(seat)return
    stage()
    const full=!!open&&open.count>=open.capacity,button=$('enterMatch')
    $('connectInfo').textContent=open?(open.playing?'Partida en curso':'Sala de espera')+'  ·  '+describe(open)+'  ·  '+people(open.count,open.capacity):
      'Todavía no hay nadie. Al entrar se crea la sala y vos elegís cómo se juega.'
    button.disabled=full||entering||preparing!==undefined
    button.textContent=full?'Sala completa':preparing!==undefined?'Preparando mapa…':entering?'Entrando…':
      !open?'Crear la sala':open.playing?'Unirme a la partida':'Unirme a la sala'
  }
  const people=(count,capacity)=>count+' de '+capacity+' personas'
  // Settings belong to the owner. Send only what changed: the room keeps the
  // rest and answers with the whole set for everybody.
  const minutes=()=>({minutes:$('roomMode').value==='dm'?Number($('roomMinutes').value):0})
  const names=()=>({teams:[$('teamA').value,$('teamB').value]})
  const fields={
    arena:()=>({map:Number($('arena').value)}),size:()=>({size:Number($('size').value)}),
    roomMode:minutes,roomMinutes:minutes,teamA:names,teamB:names,skill:()=>({skill:$('skill').selectedIndex}),
    ...Object.fromEntries(Object.entries({fill:'fill',beacon:'beacon',standard:'standard',allowTactical:'tactical',allowVoice:'allowVoice'})
      .map(([id,key])=>[id,()=>({[key]:$(id).checked})]))
  }
  $('settings').addEventListener('change',e=>{
    const read=fields[e.target.id]
    if(read&&room?.phase==='lobby')send('settings',{settings:read()})
  })
  function settings(){
    const box=$('settings')
    box.hidden=room.owner!==seat.uid||room.phase!=='lobby'
    if(box.hidden)return
    const values={arena:room.map,size:room.size,roomMode:room.minutes?'dm':'rounds',teamA:room.teams[0],teamB:room.teams[1]}
    if(room.minutes)values.roomMinutes=room.minutes
    for(const [id,value] of Object.entries(values))if(document.activeElement!==$(id)||$(id).tagName==='SELECT')$(id).value=String(value)
    $('skill').selectedIndex=room.skill
    for(const [id,on] of Object.entries({fill:room.fill,beacon:room.beacon,standard:room.standard,allowTactical:room.tactical,allowVoice:room.voice}))$(id).checked=on
    // Show the fields that belong to the chosen mode.
    $('roomMode').onchange()
  }
  function bar(){
    if(!room||!seat)return
    const lobby=room.phase==='lobby',boss=room.owner===seat.uid,button=$('launch')
    $('launchBar').hidden=!['lobby','match'].includes(room.phase)
    button.hidden=!boss
    button.disabled=!lobby||!room.playable||preparing!==undefined
    button.textContent=preparing!==undefined?'Preparando mapa…':'Lanzar partida'
    const owner=room.members.find(x=>x.uid===room.owner)
    const missing='Sin bots hace falta al menos una persona de cada lado.'
    $('waitText').textContent=!boss?(room.playable?'':missing+' ')+'Esperando a que '+(owner?.name??'alguien')+' lance la partida.':
      !room.playable?missing:room.members.length<2?'Podés esperar a que entre más gente o lanzar ahora con bots.':'Cuando estén todos, lanzá la partida.'
  }
  function board(rows,mine){
    $('ranking').hidden=false
    const all=mine&&mine.place>rows.length?[...rows,mine]:rows
    $('rankingRows').replaceChildren(...all.map(p=>{
      const li=text('li','')
      li.value=p.place
      const own=mine?.name===p.name
      if(own)li.className='own'
      li.append(text('i',p.place),text('b',p.name),text('span',p.kills+' / '+p.deaths))
      return li
    }))
    if(!rows.length)$('rankingRows').replaceChildren(text('p','Todavía no hay bajas entre personas.'))
    // The final screen only has room for one line about you.
    const line=$('standing')
    line.hidden=!mine
    if(mine)line.textContent='Ranking histórico · vas '+mine.place+'.º con '+mine.kills+(mine.kills===1?' baja':' bajas')+' y '+mine.deaths+(mine.deaths===1?' muerte':' muertes')
  }
  function paint(){
    if(!room)return
    const mine=room.members.find(x=>x.uid===seat.uid)
    if(!mine)return
    voice.configure(mine.id,room.voice)
    const recorded=['mp3','wav'].includes(mine.nameAudio)
    $('nameStatus').hidden=!mine.nameAudio
    $('nameMessage').textContent=recorded?'Tu nombre ya está grabado.':
      mine.nameAudio==='pending'?'El locutor está preparando tu nombre. Podés jugar mientras tanto.':
      'Tu nombre se verá en pantalla. El locutor usará frases sin tu nombre.'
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
    $('roomHeading').textContent=waiting?'Sala de espera':'Partida en curso'
    $('roomSummary').textContent=describe(room)+'  ·  '+people(room.members.length,2*room.size)
    $('voiceBar').hidden=!room.voice
    settings();bar()
    handlers.briefing(room.map,waiting?room.members:null,stride,mine.id)
    showLooks(mine,skin,Math.floor(mine.id/stride),waiting,room.standard)
    $('backGame').hidden=waiting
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
        const status=text('small',!x?'':x.away?'Reservado':x.late?'Espera':!waiting?'En juego':x.trade?'Pide cambio':x.uid===room.owner?'Creó la sala':'')
        if(x?.uid===room.owner)status.className='ok'
        row.append(status)
        if(x&&x.uid!==seat.uid&&Math.floor(mine.id/stride)===t){
          const mute=button(muted.has(x.uid)?'Oír':'Silenciar',()=>{
            if(muted.has(x.uid))muted.delete(x.uid);else muted.add(x.uid)
            voice.mute(x.uid)
            paint()
          })
          row.append(mute)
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
  function wait(){
    showMenu=false
    stage();bar()
    handlers.lobby(room.map);modal()
  }
  function packet(m){
    if(m.type==='welcome'||m.type==='status'){
      open=m.match
      board(m.ranking)
      if(m.type==='welcome'){
        $('namePolicy').hidden=!m.recordNames
        if(seat){send('resume',{ticket:seat.ticket});return}
        $('forms').hidden=false
      }
      door()
      return
    }
    if(m.type==='error'){
      if(expires)return quit(m.message)
      entering=false
      door()
      // A rejected setting goes back to what the room really has.
      if(room&&seat)settings()
      notify(m.message)
    }
    if(m.type==='closed')return quit(m.message)
    if(m.type==='seat'){
      dialog.scrollTop=0
      seat=m;expires=0;entering=false;notify('')
      handlers.reset()
    }
    if(m.type==='room'&&seat){
      handlers.aliases(m.members)
      const entered=$('inRoom').hidden
      room=m;handlers.ceiling(m.tactical);paint();board(m.ranking,m.mine)
      if(entered)dialog.scrollTop=0
      if(room.phase!=='live')voice.playing(false)
      // Everyone goes back to the waiting room at their own pace: whoever is
      // reading the result stays there until they ask to play again.
      if(room.phase==='lobby'){if(!handlers.reviewing())wait()}
      else if(showMenu)modal()
      // Keep the dialog over the menu until the first world state. Avoid
      // presenting an unrelated menu frame while switching to the HUD.
      else if(room.phase!=='match'&&handlers.active())dialog.close()
    }
    if((m.type==='voicePeers'||m.type==='voiceSignal')&&seat)return voice.packet(m)
    if(m.type==='radio'&&!muted.has(m.uid))handlers.radio(m.text)
    if(m.type==='event'&&events.accept(m.event))handlers.event(m.event)
    if(m.type==='state'&&room&&seat){
      voice.playing(m.phase==='live'&&!m.observer&&!!m.players[seat.id].hp)
      if(m.phase==='match'){
        // Once a player returns to the lobby, periodic final packets must
        // never open the results dialog again.
        if(showMenu&&!handlers.active())return
        dialog.close()
        handlers.state(m,seat.id,room.map,ping??'–',room.members)
        return
      }
      if(showMenu&&!handlers.active())showMenu=false
      if(!showMenu)dialog.close()
      handlers.state(m,seat.id,room.map,ping??'–',room.members)
    }
  }
  function connect(){
    clearInterval(beat)
    $('flow').textContent=''
    let wait=0
    const url=(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/play'
    const current=link(url,e=>{
      if(current!==socket)return
      if(e.type==='open')send('hello',HELLO)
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
      voice.stop();clearInterval(beat)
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
  $('forms').onsubmit=e=>{
    e.preventDefault()
    if($('enterMatch').disabled)return
    const field=$('playerName'),name=normalizeName(field.value,'')
    if(!name){
      notify('Escribí tu nombre: de 2 a 16 letras o números.')
      return field.focus()
    }
    field.value=name;handlers.named(name)
    notify('');entering=true;door()
    send('enter',{name,skin,recordName:!$('namePolicy').hidden&&$('recordName').checked})
  }
  $('launch').onclick=()=>{notify('');send('launch')}
  $('leaveRoom').onclick=()=>quit()
  $('backGame').onclick=()=>{
    showMenu=false;dialog.close();handlers.resume()
  }
  dialog.oncancel=e=>{e.preventDefault();if(handlers.active())$('backGame').click();else if(!room)quit()}
  return {
    open(name,look){
      skin=look
      clean();notify('');ping=expires=0;open=null;entering=false
      $('playerName').value=name
      $('joinPanel').hidden=false;$('forms').hidden=$('inRoom').hidden=true
      $('connectInfo').textContent='Conectando…'
      modal();connect()
    },
    // From the result back to the waiting room.
    lounge(){
      if(!room||!seat)return
      if(room.phase==='lobby')wait()
      else{showMenu=true;handlers.lobby(room.map);modal()}
      paint()
    },
    get id(){return room?.id},
    send,quit,talk:voice.transmit,speaking:voice.speaking,menu(){showMenu=true;paint();modal()}
  }
}
