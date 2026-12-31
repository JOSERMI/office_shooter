import {aliasCache,aliasText} from './scripts/alias-cache.js'
import {stateWriter,statePrefix,encodeRows} from './src/wire.js'
import {voiceRoom} from './src/voice-relay.js'
import {call} from './src/radio.js'
import {perspectives} from './src/view.js'
import {pathToFileURL} from 'node:url'
import {web,clock,start} from './src/host.js'
import {transport} from './src/transport.js'
import {normalizeName,sameName} from './src/names.js'
import {Room,RuleError,token} from './src/room.js'
import {serialize} from './src/sim.js'
import {usualMinutes} from './src/deathmatch.js'
import {ranking} from './src/ranking.js'

const check=(condition,message)=>{if(!condition)throw new RuleError(message)}
function send(ws,packet) {
  if(ws?.readyState===1)ws.send(serialize(packet))
}

export function lobby(options={}) {
  // One room for the whole office. It exists while somebody holds a seat.
  let room=null
  const peers=new Set(),record=ranking(options.ranking)
  const aliases=options.aliases??(options.nameLimit==null?null:aliasCache({limit:options.nameLimit}))
  const server=web({...options,memberAudio(uid){
    return room&&[...room.members.values()].find(m=>m.uid===uid)?.clip
  }})
  function prepareName(member,allowNew){
    if(!aliases||!aliasText(member.name))return
    const home=room
    member.nameAudio='pending'
    aliases.obtain(member.name,allowNew).then(clip=>{
      if(home.members.get(member.id)!==member)return
      member.clip=clip
      member.nameAudio=clip?.ext||'local'
      home.broadcast()
    })
  }
  const status=()=>({match:room?.summary()??null,ranking:record.top(10)})
  // Whoever is still typing a name sees the room appear, fill up or start playing.
  let shown=JSON.stringify(status())
  function announce(){
    const now=status(),key=JSON.stringify(now)
    if(key===shown)return
    shown=key
    for(const peer of peers)if(!peer.member)send(peer.ws,{type:'status',...now})
  }
  function open(){
    // Azotea, five minutes and ten seats, until its owner says otherwise.
    room=new Room(token().slice(0,8),{map:1,size:5,minutes:usualMinutes,tactical:true})
    const mine=room
    mine.broadcast=()=>{
      const phase=mine.game?.phase
      if(phase==='match'&&phase!==mine.lastPhase)record.save()
      mine.lastPhase=phase
      const packet={...mine.info(),ranking:record.top(10)}
      for(const x of mine.members.values())send(x.peer?.ws,{...packet,mine:record.of(x.name)})
      mine.voice?.sync()
      announce()
    }
    mine.scored=record.count
    mine.publish=event=>{
      for(const m of mine.members.values())send(m.peer?.ws,{type:'event',event})
    }
  }
  function closeEmpty(){
    if(!room||room.members.size)return
    room=null
    record.save()
    announce()
  }
  function connect(ws){
    const peer={ws,member:null,last:Date.now()}
    peers.add(peer)
    send(ws,{type:'welcome',maxTeamSize:5,recordNames:!!aliases?.enabled,...status()})
    function leave(reserve=false){
      const s=peer.member
      // The server may be closing, with every socket still on its way out.
      if(!s||!room)return
      peer.member=null
      if(reserve)room.reserve(s,Date.now())
      else room.disconnect(s)
      room.broadcast()
      closeEmpty()
    }
    ws.on('close',()=>{peers.delete(peer);leave(true)})
    function attach(member,recordName){
      if(recordName!==undefined)prepareName(member,recordName)
      member.encodeState=stateWriter(member.id);member.sent={};member.nextIdle=0
      peer.member=member;member.peer=peer;member.ticket=token()
      send(ws,{type:'seat',ticket:member.ticket,id:member.id,uid:member.uid})
      room.broadcast()
    }
    function enter(m){
      const name=normalizeName(m.name,'')
      check(name,'Escribí tu nombre: de 2 a 16 letras o números.')
      const same=room&&[...room.members.values()].find(x=>sameName(x.name,name))
      if(same?.until)return attach(room.restore(same))
      check(!same,'Ya hay alguien con ese nombre en la sala. Elegí otro.')
      if(!room)open()
      attach(room.join(name,-1,m.skin),m.recordName===true)
    }
    function handle(m){
      peer.last=Date.now()
      const s=peer.member,r=room
      if(m.type==='ping') {
        if(s&&Number.isFinite(m.rtt))s.ping=Math.min(999,Math.max(0,Math.round(m.rtt)))
        return send(ws,{type:'pong',at:Number(m.at)||0})
      }
      if(m.type==='leave'){leave();return send(ws,{type:'left'})}
      if(!s){
        if(m.type==='resume'){
          check(room,'La sala se cerró mientras estabas desconectado')
          return attach(room.resume(m.ticket,Date.now()))
        }
        check(m.type==='enter','Primero entrá a la sala')
        return enter(m)
      }
      if(m.type==='voiceSignal'||m.type==='voiceJoin')return r.voice?.receive(s,m)
      if(m.type==='radio')return call(r,s,m.index,Date.now(),(x,data)=>send(x.peer?.ws,data))
      if(m.type==='input'){
        if(!s.late&&r.game?.phase==='live'&&m.match===r.match&&m.round===r.game.round){
          if(r.minutes&&(!r.game.players[s.id].hp||m.tick<s.since))return
          check((m.tick===undefined||(Number.isSafeInteger(m.tick)&&m.tick>=s.since&&m.tick<=r.game.step))&&s.queue.push(m.frames,m.tick),'Entradas no válidas')
          stop.wake?.()
        }
        return
      }
      if(m.type==='stop'){
        s.queue.clear()
        if(r.game&&!s.late)r.game.players[s.id].u={}
        return
      }
      if(m.type==='skin'){
        if(!r.changeSkin(s,m.skin))return
      }else if(m.type==='settings'){
        r.setup(s,m.settings)
        const allowed=options.tls&&m.settings?.allowVoice
        if(allowed===true)r.voice??=voiceRoom(r,send)
        else if(allowed===false){
          r.voice=null
          for(const x of r.members.values())x.voice=null
        }
      }else if(m.type==='launch')r.launch(s)
      else if(m.type==='team')r.change(s,m.team)
      else if(m.type==='trade')r.trade(s,m.uid)
      else throw new RuleError('Acción desconocida')
      r.broadcast()
    }
    return m=>{
      try{handle(m)}catch(e){
        if(!(e instanceof RuleError))throw e
        send(ws,{type:'error',message:e.message})
      }
    }
  }
  transport(server,options,connect)
  // Save on the way out, without waiting for the last socket to hang up.
  const close=server.close.bind(server)
  server.close=done=>{record.save();return close(done)}
  const interval=options.sendEvery??3
  const deadlines=new WeakMap()
  const stop=(options.schedule??clock)((tick,now,remaining=0)=>{
    for(const peer of peers)if(now-peer.last>(options.idleMs??20000))peer.ws.terminate()
    const r=room
    if(!r)return
    r.tick(now)
    // The last reservation may have just expired.
    if(!r.members.size)return closeEmpty()
    r.voice?.sync()
    // Present a new game on the first complete step. Rejoin the regular
    // cadence after that, or after a delayed batch, without a one-tick burst.
    if(remaining||!r.game||tick<(deadlines.get(r.game)??1))return
    deadlines.set(r.game,tick+Math.max(Math.min(2,interval),interval-tick%interval))
    const idle=r.game.phase==='match'
    let viewFor,prefix
    for(const p of r.members.values()){
      const ws=p.peer?.ws
      if(ws?.readyState!==1||ws.bufferedAmount>=8192||idle&&tick<p.nextIdle||p.missed===r.match)continue
      p.nextIdle=idle?tick+60:0
      if(!viewFor){
        const snapshot=r.game.snapshot()
        viewFor=perspectives(r.game,snapshot)
        prefix=statePrefix(snapshot,tick,r.match)
      }
      const view=viewFor(p)
      const delta=p.encodeState({tick,match:r.match,round:view.round,players:view.players})
      ws.send(encodeRows(prefix,view,delta,p.queue.ack,p.sent))
    }
  })
  server.on('close',()=>{stop();room=null;peers.clear();aliases?.close()})
  return server
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)start(lobby)
