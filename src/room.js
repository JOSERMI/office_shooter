import {durations} from './deathmatch.js'
import {Results} from './results.js'
import {outfit,sameLook} from './skin.js'
import {Events} from './interpolation.js'
import {randomBytes} from 'node:crypto'
import {Game} from './sim.js'
import {maps} from './maps.js'
import {teamNames,normalizeName} from './names.js'
import {InputQueue} from './protocol.js'

export const token=()=>randomBytes(24).toString('base64url')
// Every screen gets the final state before the match leaves the server.
export const closingSeconds=3
const requireRule=(ok,msg)=>{if(!ok)throw new RuleError(msg)}
export class RuleError extends Error {}
const flag=(value,now)=>typeof value==='boolean'?value:now
const pick=(options,value,now)=>options.includes(value)?value:now
// The server runs a single one. The first person in creates it and becomes its
// owner: they choose how to play and launch each match. Everybody waits here
// between matches. It closes when the last one leaves.
export class Room {
  constructor(id,options={}) {
    this.id=id
    this.members=new Map()
    this.owner=null
    this.arrivals=0
    this.match=0
    this.results=new Results()
    this.events=new Events()
    this.game=null
    this.closeAt=0
    this.configure(options)
  }
  // Anything missing or out of range keeps its current value.
  configure(options={}){
    const {minutes}=options,size=pick([1,2,3,4,5],options.size,this.size??3)
    requireRule(minutes==null||minutes===0||durations.includes(minutes),'Duración inválida')
    requireRule(this.members.size<=2*size,'Hay '+this.members.size+' personas en la sala. Elegí un formato más grande.')
    this.map=pick(maps.map((_,id)=>id),options.map,this.map??0)
    this.skill=pick([0,1,2],options.skill,this.skill??1)
    this.minutes=minutes??this.minutes??0
    this.beacon=!this.minutes&&flag(options.beacon,this.beacon??false)
    this.fill=flag(options.fill,this.fill??true)
    this.tactical=flag(options.tactical,this.tactical??false)
    this.standard=flag(options.standard,this.standard??false)
    if(options.teams||!this.teams)this.teams=teamNames(options.teams)
    if(size!==this.size)this.resize(size)
    for(const m of this.members.values())m.skin=outfit(this.standard?null:m.wish)
  }
  resize(size){
    const sides=[0,1].map(t=>[...this.members.values()].filter(m=>this.team(m.id)===t).sort((a,b)=>a.id-b.id))
    this.size=size
    this.stride=Math.max(3,size)
    this.seats=Array.from({length:size},(_,i)=>[i,i+this.stride]).flat()
    // Whoever no longer fits on their side crosses over. Nobody loses the room.
    for(const t of [0,1])while(sides[t].length>size)sides[1-t].push(sides[t].pop())
    this.members.clear()
    for(const t of [0,1])for(const [i,m] of sides[t].entries()){
      const id=t*this.stride+i
      if(m.id!==id){m.id=id;m.voice=null;m.trade=false}
      this.members.set(id,m)
    }
  }
  get waiting(){return !this.game || this.game.phase==='match'}
  // Teams, looks and settings only move with nobody reading a final state.
  settled(){requireRule(!this.game,'Esperá al final de la partida')}
  get sides(){return this.game?.sides??[0,1]}
  team(id){return Math.floor(id/this.stride)}
  // Fill the shorter side first. Ties go to the lowest seat.
  available(team=-1) {
    const taken=[0,0]
    for(const id of this.members.keys())taken[this.team(id)]++
    const free=this.seats.filter(i=>!this.members.has(i)&&(team===-1||this.team(i)===team))
    return free.find(i=>taken[this.team(i)]<=taken[1-this.team(i)])??free[0]
  }
  join(raw,team=-1,skin){
    const id=this.available(team)
    requireRule(id!==undefined,'La sala está completa. Probá de nuevo en un rato.')
    const name=normalizeName(raw,'P'+(id+1),[...this.members.values()].map(s=>s.name))
    const m={id,name,wish:skin,skin:outfit(this.standard?null:skin),uid:token().slice(0,12),queue:new InputQueue(),late:!this.waiting,ping:0,
      arrived:++this.arrivals}
    // Someone who shows up during the last seconds has no result to read.
    if(this.game&&this.waiting)m.missed=this.match
    if(this.minutes&&m.late){
      // A single round has no later preparation window. Inherit the
      // current life (including a pending respawn), but never bot stats.
      const g=this.game,p=g.players[id]
      this.results.retire(p)
      if(p.off&&!p.hp)p.deathAt=g.step
      Object.assign(p,m.skin,{uid:m.uid,bot:false,name:m.name,u:{},off:false,
        kills:0,deaths:0,assists:0,points:0,goals:0,damage:0,botKills:0})
      m.late=false;m.since=g.step
    }
    this.members.set(id,m)
    this.owner??=m.uid
    return m
  }
  // The owner left for good. The person who has been here the longest follows.
  promote(){
    const [next]=[...this.members.values()].sort((a,b)=>!!a.until-!!b.until||a.arrived-b.arrived)
    this.owner=next?.uid??null
  }
  setup(m,options){
    requireRule(m.uid===this.owner,'Los ajustes los cambia quien creó la sala')
    this.settled()
    this.configure(options&&typeof options==='object'?options:{})
  }
  launch(m){
    requireRule(m.uid===this.owner,'La partida la lanza quien creó la sala')
    this.start()
  }
  changeSkin(m,raw){
    this.settled()
    requireRule(!this.standard,'La partida usa uniformes estándar')
    const skin=outfit(raw)
    requireRule(raw&&sameLook(raw,skin),'Vestuario inválido')
    if(sameLook(m.skin,skin))return false
    m.skin=m.wish=skin
    return true
  }
  change(m,team){
    this.settled()
    requireRule(team===0||team===1,'Equipo inválido')
    if(this.team(m.id)===team)return
    const id=this.available(team)
    requireRule(id!==undefined,'Equipo completo')
    this.members.delete(m.id)
    m.voice=null;m.id=id;m.trade=false
    this.members.set(id,m)
  }
  trade(m,uid){
    this.settled()
    if(uid){
      const other=[...this.members.values()].find(x=>x.uid===uid)
      requireRule(other?.trade,'Ya no está disponible ese cambio')
      return this.swap(m.uid,uid)
    }
    m.trade=!m.trade
  }
  swap(a,b){
    this.settled()
    const find=uid=>[...this.members.values()].find(p=>p.uid===uid&&!p.until)
    const x=find(a),y=find(b)
    requireRule(x&&y&&this.team(x.id)!==this.team(y.id),'Elegí dos rivales conectados')
    const id=x.id
    x.id=y.id;y.id=id
    for(const p of [x,y]){
      p.trade=false;p.voice=null;p.queue.clear()
      this.members.set(p.id,p)
    }
  }
  // What someone needs to know before taking a seat.
  summary(){
    return {map:this.map,minutes:this.minutes,beacon:this.beacon,size:this.size,fill:this.fill,playing:!this.waiting,
      count:this.members.size,capacity:this.size*2}
  }
  info(){
    return {type:'room',id:this.id,owner:this.owner,playable:this.playable,skill:this.skill,minutes:this.minutes,voice:!!this.voice,size:this.size,beacon:this.beacon,map:this.map,fill:this.fill,
      standard:this.standard,tactical:this.tactical,teams:this.teams,phase:this.game?.phase||'lobby',match:this.match,
      members:[...this.members.values()].map(({id,name,uid,skin,late,trade,until,nameAudio})=>
        ({id,name,uid,skin:{...skin},late,trade:!!trade,away:!!until,...(nameAudio?{nameAudio}:{})}))}
  }
  // Bots cover any gap. Without them both sides need somebody.
  get playable(){
    const sides=new Set([...this.members.values()].filter(m=>!m.until).map(m=>this.team(m.id)))
    return this.fill?sides.size>0:sides.size===2
  }
  start(){
    requireRule(!this.game,'Ya hay una partida en curso')
    requireRule(this.playable,'Sin bots hace falta al menos una persona de cada lado')
    this.match++
    this.results=new Results()
    this.game=new Game(this.map,randomBytes(4).readUInt32LE(),this.beacon,this.stride,this.minutes)
    this.game.teams=this.teams
    this.game.skill=this.skill
    this.game.emit=(type,data)=>this.publish?.(this.events.add(type,{match:this.match,...data}))
    // Only people on both ends, and nobody whose connection just dropped.
    this.game.tally=(killer,victim)=>{
      const [a,b]=[killer,victim].map(p=>p.bot?null:this.members.get(p.id))
      if(a&&b&&!a.until&&!b.until)this.scored?.(a.name,b.name)
    }
    this.seatPlayers()
  }
  seatPlayers(){
    for(const p of this.game.players){
      const m=this.members.get(p.id)
      const enabled=this.seats.includes(p.id)
      if(m){
        m.since=0;m.late=false
        m.queue=new InputQueue()
        if(p.uid!==m.uid&&this.game.round>1)this.results.retire(p)
        if(p.uid!==m.uid)Object.assign(p,{kills:0,deaths:0,assists:0,botKills:0,points:0,damage:0,goals:0})
        Object.assign(p,m.skin,{name:m.name,uid:m.uid,bot:false,u:{}})
      }
      p.off=!enabled||(!m&&!this.fill)
      if(p.off)p.hp=0
    }
  }
  reserve(m,now){
    m.trade=false;m.voice=null;m.peer=null;m.queue.clear();m.until=now+30000
    if(this.game&&!m.late)this.game.players[m.id].u={}
  }
  resume(key,now){
    const m=[...this.members.values()].find(x=>x.ticket===key&&x.until>now&&!x.peer)
    requireRule(m&&key,'La reserva venció o ya está en uso')
    return this.restore(m)
  }
  // A reload loses the ticket. The same name takes back its reserved seat.
  restore(m){
    m.since=this.game?.step||0;m.until=0;m.queue=new InputQueue()
    return m
  }
  disconnect(m){
    this.members.delete(m.id)
    if(m.uid===this.owner)this.promote()
    if(this.game && !m.late&&!this.waiting){
      this.results.retire(this.game.players[m.id])
      this.game.leave(m.id)
      const p=this.game.players[m.id]
      p.uid=null
      if(!this.fill){p.hp=0;p.off=true}
    }
  }
  tick(now){
    // An expired ticket cannot resume. Release the slot between rounds so
    // a timeout never hands a bot control of a player during a firefight.
    for(const m of this.members.values())if(m.until&&now>=m.until&&(this.minutes||this.game?.phase!=='live')){
      this.disconnect(m);this.broadcast?.()
    }
    const g=this.game
    if(!g)return
    if(g.phase==='match'){
      if(now<this.closeAt)return
      // Back to the waiting room. The owner launches the next one.
      this.game=null
      for(const m of this.members.values())m.late=false
      return this.broadcast?.()
    }
    const round=g.round,phase=g.phase
    for(const m of this.members.values()){
      if(m.late)continue
      const p=g.players[m.id]
      if(this.minutes&&!p.hp){m.queue.clear();m.since=g.step;p.u={};continue}
      const cmd=m.queue.take()
      // A stale input still fires, but can never extend the rewind window.
      if(cmd?.tick!==undefined&&g.step+1-cmd.tick>6)delete cmd.tick
      p.ping=m.ping
      // A brief scheduling gap should not cancel an uninterrupted hold.
      // Never replay a shot, a reload or a movement command.
      m.gap=cmd?0:(m.gap||0)+1
      p.u=p.hp&&cmd?cmd:{use:!!(p.hp&&p.u.use&&m.gap<=5),gap:true}
    }
    g.tick()
    if(g.phase==='match'){this.results.finish(g);this.closeAt=now+closingSeconds*1000}
    if(round!==g.round)this.seatPlayers()
    if(phase!==g.phase||round!==g.round)this.broadcast?.()
  }
}
