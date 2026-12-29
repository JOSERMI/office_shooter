import {aliasCache,aliasText} from './scripts/alias-cache.js'
import {stateWriter,statePrefix,encodeRows} from './src/wire.js'
import {voiceRoom} from './src/voice-relay.js'
import {call} from './src/radio.js'
import {order} from './src/shop.js'
import {perspectives} from './src/view.js'
import {pathToFileURL} from 'node:url'
import {web,clock,start} from './src/host.js'
import {transport} from './src/transport.js'
import {validTeams} from './src/names.js'
import {Room,RuleError,token,roomCode} from './src/room.js'
import {serialize} from './src/sim.js'

const check=(condition,message)=>{if(!condition)throw new RuleError(message)}
function send(ws,packet) {
  if(ws?.readyState===1)ws.send(serialize(packet))
}

export function lobby(options={}) {
  const rooms=new Map(),peers=new Set()
  const aliases=options.aliases??(options.nameLimit==null?null:aliasCache({limit:options.nameLimit}))
  const server=web({...options,memberAudio(uid){
    for(const r of rooms.values())for(const member of r.members.values()){
      if(member.uid===uid)return member.clip
    }
  }})
  function prepareName(room,member,allowNew){
    if(!aliases||!aliasText(member.name))return
    member.nameAudio='pending'
    aliases.obtain(member.name,allowNew).then(clip=>{
      if(room.members.get(member.id)!==member)return
      member.clip=clip
      member.nameAudio=clip?.ext||'local'
      room.broadcast()
    })
  }
  server.admin=token()
  const list=()=>[...rooms.values()].map(r=>({
    title:r.title,minutes:r.minutes,map:r.map,count:r.members.size,capacity:2*r.size,locked:r.locked
  }))
  function dispose(r){
    rooms.delete(r.code)
    r.results.clear()
    for(const peer of peers)if(peer.room===r){
      peer.room=peer.member=null
      send(peer.ws,{type:'closed',message:'El anfitrión cerró la sala'})
    }
    r.members.clear()
  }
  function connect(ws,hello){
    const peer={ws,admin:hello.host===server.admin,room:null,member:null,last:Date.now()}
    peers.add(peer)
    send(ws,{type:'welcome',admin:peer.admin,maxTeamSize:5,recordNames:!!aliases?.enabled,rooms:list()})
    function leave(reserve=false){
      const r=peer.room
      if(!r)return
      peer.room=null
      if(reserve)r.reserve(peer.member,Date.now())
      else r.disconnect(peer.member)
      peer.member=null
      r.broadcast()
    }
    ws.on('close',()=>{peers.delete(peer);leave(true)})
    const attach=(room,member,recordName)=>{
      if(recordName!==undefined)prepareName(room,member,recordName)
      member.encodeState=stateWriter(member.id);member.sent={};member.nextIdle=0
      peer.room=room;peer.member=member;member.peer=peer;member.ticket=token()
      send(ws,{type:'seat',ticket:member.ticket,id:member.id,uid:member.uid,code:room.code})
      room.broadcast()
    }
    function handle(m){
      peer.last=Date.now()
      if(peer.room)peer.room.lastActive=peer.last
      const {room:r,member:s}=peer
      if(m.type==='ping') {
        if(s&&Number.isFinite(m.rtt))s.ping=Math.min(999,Math.max(0,Math.round(m.rtt)))
        return send(ws,{type:'pong',at:Number(m.at)||0})
      }
      if(m.type==='list')return send(ws,{type:'list',rooms:list()})
      if(m.type==='leave'){leave();return send(ws,{type:'left'})}
      if((m.type==='create'||m.type==='rename')&&peer.admin)
        check(validTeams(m.teams),'Elegí dos nombres distintos de 2 a 16 caracteres. Usá letras, números, espacios o guiones.')
      if(!r){
        if(m.type==='create'){
          check(peer.admin,'Solo el anfitrión crea salas')
          check(rooms.size<(options.limit||4),'Se alcanzó el límite de salas')
          const room=new Room(roomCode(rooms),m)
          if(options.tls&&m.allowVoice===true)room.voice=voiceRoom(room,send)
          room.broadcast=()=>{
            const packet=room.info()
            for(const x of room.members.values())send(x.peer?.ws,packet)
            room.voice?.sync()
          }
          room.publish=event=>{
            for(const m of room.members.values())send(m.peer?.ws,{type:'event',event})
          }
          rooms.set(room.code,room)
          return attach(room,room.join(m.name,-1,m.skin),m.recordName===true)
        }
        check(['join','resume'].includes(m.type),'Elegí una sala')
        const found=typeof m.code==='string'&&rooms.get(m.code.trim().toUpperCase())
        check(found,'Código de sala incorrecto o vencido')
        if(m.type==='resume')return attach(found,found.resume(m.ticket,Date.now()))
        return attach(found,found.join(m.name,-1,m.skin),m.recordName===true)
      }
      if(m.type==='voiceSignal'||m.type==='voiceJoin')return r.voice?.receive(s,m)
      if(m.type==='radio')return call(r,s,m.index,Date.now(),(x,data)=>send(x.peer?.ws,data))
      if(m.type==='order'){
        if(!s.late&&r.game&&m.round===r.game.round&&m.match===r.match)
          order(r.game,r.game.players[s.id],m.id,m.seq)
        return
      }
      if(m.type==='input'){
        if(!s.late&&r.game?.phase==='live'&&m.match===r.match&&m.round===r.game.round&&!r.paused){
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
      if(m.type==='ready'){
        check(r.waiting,'Partida en curso')
        s.ready=m.value===true
        if(s.ready)s.trade=false
      } else if(m.type==='skin'){
        if(!r.changeSkin(s,m.skin))return
      } else if(m.type==='team')r.change(s,m.team)
      else if(m.type==='trade')r.trade(s,m.uid)
      else {
        check(peer.admin,'Solo el anfitrión administra la sala')
        if(m.type==='results'||m.type==='clearResults'){
          if(m.type==='clearResults')r.results.clear()
          const data={type:'results',matches:r.results.matches,allowExport:r.results.allowExport}
          for(const x of r.members.values())if(x.peer?.admin&&(x===s||m.type==='clearResults'))send(x.peer.ws,data)
          return
        }
        if(m.type==='start')r.start()
        else if(m.type==='swap')r.swap(m.a,m.b)
        else if(m.type==='rename')r.rename(m.teams)
        else if(m.type==='lock')r.locked=!r.locked
        else if(m.type==='pause'){
          check(['end','ready'].includes(r.game?.phase),'Solo en preparación o descanso')
          r.paused=!r.paused
        } else if(m.type==='map'){
          check(r.waiting&&[0,1].includes(m.map),'Cambio de mapa fuera de partida')
          r.map=m.map;r.game=null
          for(const x of r.members.values())x.ready=false
        } else if(m.type==='kick'||m.type==='move'){
          const x=[...r.members.values()].find(p=>p.uid===m.uid)
          check(x&&x!==s,'Jugador no disponible')
          if(m.type==='move')r.change(x,m.team)
          else {
            if(x.peer){
              send(x.peer.ws,{type:'closed',message:'El anfitrión liberó tu plaza'})
              x.peer.member=x.peer.room=null
            }
            r.disconnect(x)
          }
        } else if(m.type==='close')return dispose(r)
        else throw new RuleError('Acción desconocida')
      }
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
  const interval=options.sendEvery??3
  const deadlines=new WeakMap()
  const stop=(options.schedule??clock)((tick,now,remaining=0)=>{
    for(const peer of peers)if(now-peer.last>(options.idleMs??20000))peer.ws.terminate()
    for(const r of rooms.values()){
      if(!r.members.size&&now-r.lastActive>(options.emptyMs??60000)){dispose(r);continue}
      r.tick(now)
      r.voice?.sync()
      // Present a new game on the first complete step. Rejoin the regular
      // cadence after that, or after a delayed batch, without a one-tick burst.
      if(remaining||!r.game||tick<(deadlines.get(r.game)??1))continue
      deadlines.set(r.game,tick+Math.max(Math.min(2,interval),interval-tick%interval))
      const idle=r.paused||r.game.phase==='match'
      let viewFor,prefix
      for(const p of r.members.values()){
        const ws=p.peer?.ws
        if(ws?.readyState!==1||ws.bufferedAmount>=8192||idle&&tick<p.nextIdle)continue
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
    }
  })
  server.on('close',()=>{stop();rooms.clear();peers.clear();aliases?.close()})
  return server
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href)start(lobby)
