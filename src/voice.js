import {localCandidate,audioDescription} from './voice-signal.js'
import {keyLabel} from './bindings.js'

const $=id=>document.getElementById(id)
export function teamVoice(send,muted,keys){
  const secure=location.protocol==='https:'&&window.isSecureContext
  const available=secure&&!!navigator.mediaDevices?.getUserMedia&&!!window.RTCPeerConnection
  const join=$('voiceJoin'),hint=$('voiceHint'),hud=$('voiceActive')
  const links=new Map()
  let chatBusy=false
  let track,self,seat,allowed=false,pending=false,attempt=0,live=false,talking=false
  $('allowVoice').disabled=!secure
  if(!secure)$('voicePolicy').textContent='Voz disponible en HTTPS · La radio funciona sin micrófono'
  function update(message){
    join.disabled=!available||!allowed
    join.textContent=track?'Desconectar micrófono':pending?'Cancelar solicitud':'Aceptar y conectar micrófono'
    join.setAttribute('aria-pressed',String(!!track))
    const peers=[...links.values()]
    const connected=peers.filter(p=>p.pc.connectionState==='connected')
    const active=connected.filter(p=>p.speaking&&!muted.has(p.uid)).map(p=>p.name)
    if(talking)active.unshift('Transmitiendo')
    chatBusy=active.length>0
    hud.textContent=active.length?'VOZ  /  '+active.join(' · '):''
    hint.textContent=message||(!available?'Se necesita HTTPS y micrófono. Usá T para la radio.':
      !allowed?'Quien creó la partida dejó la voz apagada. Usá T para la radio.':
      pending?'Esperando permiso del navegador…':
      track?'En ronda mantené '+keyLabel(keys().talk.find(Boolean))+' · '+connected.length+(connected.length===1?' compañero conectado':' compañeros conectados'):
      'Opcional · Audio directo entre compañeros. Sin grabación. Puede compartir tu IP local.')
  }
  function signal(p,kind,value){
    if(links.get(p.key)===p)send('voiceSignal',{self,to:p.key,kind,value})
  }
  function transmit(on){
    on=!!(on&&track&&live&&!document.hidden&&[...links.values()].some(p=>p.pc.connectionState==='connected'))
    if(talking===on)return
    talking=on
    if(track)track.enabled=on
    for(const p of links.values()){
      if(!p.sender||on&&p.pc.connectionState!=='connected')continue
      p.sender.replaceTrack(on?track:null).catch(()=>failed(p))
      signal(p,'talk',on)
    }
    update()
  }
  function drop(p){
    links.delete(p.key)
    p.pc.close()
    p.audio.pause()
    p.audio.srcObject=null
    if(!links.size)transmit(false)
  }
  function failed(p){
    if(links.get(p.key)!==p)return
    drop(p)
    update('Voz sin conexión. Usá la radio o volvé a conectar el micrófono.')
  }
  function stop(){
    attempt++;pending=false
    transmit(false)
    if(track){
      track.stop();track=null
      send('voiceJoin',{enabled:false})
    }
    for(const p of links.values())drop(p)
    self=null
    update()
  }
  function configure(id,enabled){
    if(seat!==id||!enabled&&allowed)stop()
    allowed=enabled;seat=id
    join.hidden=!enabled||!available
    if(!pending&&!track)update()
  }
  join.onclick=async()=>{
    if(pending||track)return stop()
    if(!allowed||!available)return
    const id=++attempt
    pending=true;update()
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true},video:false})
      if(id!==attempt){
        stream.getTracks().forEach(t=>t.stop())
        return
      }
      const [mic]=stream.getAudioTracks()
      mic.enabled=false
      track=mic
      mic.onended=()=>{if(mic===track)stop()}
      pending=false
      send('voiceJoin',{enabled:true,seat})
      update()
    }catch{
      if(id!==attempt)return
      pending=false
      update('Micrófono no disponible o sin permiso. La radio sigue en T.')
    }
  }
  function task(p,fn){
    p.queue=p.queue.then(()=>links.get(p.key)===p&&fn()).catch(()=>failed(p))
  }
  async function describe(p,desc){
    if(!audioDescription(desc.sdp))throw Error('Audio inválido')
    await p.pc.setLocalDescription(desc)
    signal(p,desc.type,desc.sdp)
  }
  function add(info){
    const pc=new RTCPeerConnection({iceServers:[],bundlePolicy:'max-bundle'})
    const audio=new Audio()
    const p={...info,pc,audio,ice:[],queue:Promise.resolve()}
    links.set(p.key,p)
    audio.muted=muted.has(p.uid)
    pc.onconnectionstatechange=()=>{
      if(pc.connectionState==='failed')return failed(p)
      if(pc.connectionState==='disconnected')transmit(false)
      update()
    }
    pc.ontrack=e=>{
      if(links.get(p.key)!==p)return
      audio.srcObject=new MediaStream([e.track])
      audio.play().catch(()=>failed(p))
    }
    pc.onicecandidate=e=>{
      if(localCandidate(e.candidate?.candidate))signal(p,'ice',e.candidate.candidate)
    }
    if(self<p.key)task(p,async()=>{
      p.sender=pc.addTransceiver('audio',{direction:'sendrecv'}).sender
      await describe(p,await pc.createOffer())
    })
  }
  function packet(m){
    if(!track)return
    if(m.type==='voicePeers'){
      self=m.self
      for(const p of links.values())if(!m.peers.some(x=>x.key===p.key))drop(p)
      try{
        for(const info of m.peers)if(!links.has(info.key))add(info)
        update()
      }catch{stop();update('WebRTC no disponible. Usá la radio.')}
      return
    }
    const p=links.get(m.from)
    if(!p||m.to!==self)return
    const {pc}=p
    task(p,async()=>{
      if(m.kind==='talk'){
        p.speaking=m.value;update()
      }else if(m.kind==='ice'){
        if(!localCandidate(m.value))return
        const c={candidate:m.value,sdpMLineIndex:0}
        if(pc.remoteDescription)await pc.addIceCandidate(c)
        else p.ice.push(c)
      }else if(audioDescription(m.value)){
        await pc.setRemoteDescription({type:m.kind,sdp:m.value})
        for(const c of p.ice.splice(0))await pc.addIceCandidate(c)
        if(m.kind==='offer'){
          const audio=pc.getTransceivers()[0]
          audio.direction='sendrecv';p.sender=audio.sender
          await describe(p,await pc.createAnswer())
        }
      }
    })
  }
  window.addEventListener('pagehide',stop)
  window.addEventListener('blur',()=>transmit(false))
  document.addEventListener('visibilitychange',()=>{if(document.hidden)transmit(false)})
  return {stop,configure,packet,transmit,speaking:()=>chatBusy,
    playing(value){
      if(live===value)return
      live=value
      if(!live){
        transmit(false)
        for(const p of links.values())p.speaking=false
        hud.textContent=''
      }
    },
    mute(uid){
      for(const p of links.values())if(p.uid===uid)p.audio.muted=muted.has(uid)
      update()
    }
  }
}
