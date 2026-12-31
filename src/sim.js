import {durations,safeSpawn,respawnSeconds} from './deathmatch.js'
import {distribute,collect,SPEED,DAMAGE} from './pickups.js'
import {think} from './bots.js'
import {station,resolve} from './beacon.js'
import {utility,clear} from './utility.js'
import {initialDrops,collectWeapons} from './floor-weapons.js'
import {weapons,KNIFE,botInterval,draw,handlingFor,damage as power,equip,cycle,spreadFor} from './arsenal.js'
import {teamNames} from './names.js'
import {maps, spawnAt, blocked, support, headroom, contact, eye, base, ray, wallDistance} from './maps.js'

const HZ=60
export const DT=1/HZ, MAG=24, GOAL=4
const totals=()=>({kills:0,deaths:0,points:0,assists:0,damage:0,goals:0,botKills:0})
const bots=['Vega','Nexo','Luz','Atlas','Lima','Roco','Delta','Mora','Río','Sur']
export const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
export const angle=x=>Math.atan2(Math.sin(x),Math.cos(x))
export const distance=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)

const playerLabel=p=>p.bot?'BOT · '+p.name:p.name

export function move(m,p,u,dt,step=0) {
  const f=u.f||0,r=u.r||0,yaw=u.yaw??p.yaw
  p.crouch=!!u.crouch
  p.y=p.y||0
  p.vy=p.vy||0
  p.floor=p.floor||0
  p.groundDelay=Math.max(0,(p.groundDelay||0)-dt)
  // Two distinct presses. Walking off an edge never grants an extra launch.
  if(u.jump&&!p.jumpHeld&&!p.crouch){
    if(p.y===p.floor&&!p.groundDelay){
      p.vy=4.7
      // Remember where it started: the second push completes the same height
      // from the floor, a crate or a roof.
      p.airJump=1+p.y
    }else if(p.airJump&&p.y>p.floor){
      // Keep even a quick double tap high enough to clear the tall crates.
      const risen=p.y-(p.airJump-1)
      p.vy=Math.sqrt(32*(risen<0?1.36:Math.max(1.36,2.05-risen)))
      p.airJump=0
    }
  }
  p.jumpHeld=!!u.jump
  if(p.y>p.floor||p.vy){
    p.vy-=16*dt
    const highest=headroom(m,p.x,p.z)-1.91
    p.y+=p.vy*dt
    if(p.y>=highest){p.y=highest;p.vy=0;p.airJump=0}
    if(p.y<=p.floor){
      p.y=p.floor;p.vy=0;p.airJump=0;p.groundDelay=.28
    }
  }
  const speed=(p.crouch?1.9:p.bot?3.15:u.slow||u.aim?2.65:5.5)*(p.boostUntil>=step?1+SPEED/100:1)/Math.max(1,Math.hypot(f,r))
  const gain=Math.min(1,dt*(p.y>p.floor?8:24))
  const approach=(v,goal)=>{const n=(v||0)*(1-gain)+goal*gain;return Math.abs(n)<.005?0:n}
  p.vx=approach(p.vx,speed*(Math.sin(yaw)*f+Math.cos(yaw)*r))
  p.vz=approach(p.vz,speed*(-Math.cos(yaw)*f+Math.sin(yaw)*r))
  const open=(x,z)=>!blocked(m,x,z,undefined,p.y)&&(!p.y||p.y+1.91<=headroom(m,x,z))
  if(open(p.x+p.vx*dt,p.z))p.x+=p.vx*dt
  else p.vx=0
  if(open(p.x,p.z+p.vz*dt))p.z+=p.vz*dt
  else p.vz=0
  p.floor=p.y?support(m,p.x,p.z):0
  p.moving=!!(p.vx||p.vz)
}

export function hitTest(m,players,p,yaw,pitch,onMiss) {
  const dx=Math.sin(yaw),dz=-Math.cos(yaw),slope=Math.tan(pitch)
  let t=wallDistance(m,p,dx,dz,slope), victim=null
  for(const v of players) {
    if(v===p || v.hp<=0) continue
    const d=ray(p.x,p.z,dx,dz,slope,v.x-.34,v.x+.34,v.z-.34,v.z+.34,base(v,m)+(v.crouch?1.26:1.9),eye(p,m),base(v,m))
    if(d<t) { t=d; victim=v }
  }
  if(!victim)onMiss?.(dx,dz,slope,t)
  return victim && victim.team!==p.team ? {victim,range:t,legs:eye(p,m)+slope*t<base(victim,m)+(victim.crouch?.38:.68),head:eye(p,m)+slope*t>=base(victim,m)+(victim.crouch?1.03:1.63)} : null
}

// Before the first countdown only. The server and practice use one clock.
export const lineupSeconds=2.6
export const readySeconds=3
export class Game {
  constructor(mapId=0,seed=771,beacon=false,stride=3,minutes=0) {
    this.minutes=durations.includes(minutes)?minutes:0
    if(this.minutes)beacon=false
    this.stride=stride
    this.mode=beacon;this.skill=1
    this.seed=seed
    this.deals=0;this.dealt=[]
    this.map=maps[mapId]
    this.time=0
    this.teams=teamNames()
    this.score=[0,0]
    this.draws=0
    this.round=0
    this.players=bots.slice(0,this.stride*2).map((name,id)=>({id,team:Math.floor(id/this.stride),name,bot:true,...totals()}))
    this.spawn()
  }
  spawnPoint(p){
    const side=this.sides[p.team],index=p.id%this.stride
    return spawnAt(this.map,side,index)
  }
  spawn() {
    this.history=[]
    this.step=0;this.clouds=[];this.decoys=[]
    this.drops=initialDrops(this.map)
    this.refills=[]
    this.round++
    this.beacon=this.mode?station(this.map,this.round):null
    this.sides=!this.minutes&&this.score[0]+this.score[1]>=3?[1,0]:[0,1]
    this.pickups=distribute(this.map,this.seed,this.round,this.sides)
    this.reason=''
    this.zone=[0,0]
    this.sudden=this.draws>=2
    this.phase='ready'
    this.left=readySeconds+(this.round===1?lineupSeconds:0)
    this.winner=-1
    this.feed=[];this.eliminations=0;this.chains=new Map()
    this.awarded=new Set()
    this.damageLog=this.players.map(()=>new Map())
    for(const p of this.players){
      this.resetPlayer(p,this.spawnPoint(p))
    }
  }
  resetPlayer(p,position){
    Object.assign(p,position,{
      deathAt:undefined,
      boostUntil:undefined,pickup:undefined,used:0,blind:0,serial:0,impact:null,
      hp:100,y:0,vy:0,vx:0,vz:0,crouch:false,floor:0,airJump:0,jumpHeld:false,groundDelay:0, pitch:0, u:{}, target:-1,
      ai:null,thinkAt:0,flash:0,hit:0, hurt:0, moving:false
    })
    this.damageLog[p.id].clear()
    equip(p,this.dealt[p.id]=draw(this.seed,p.id,this.deals++,this.dealt[p.id]))
  }
  respawn(p){
    this.resetPlayer(p,safeSpawn(this,p))
  }
  finish(){
    this.phase=this.minutes||Math.max(...this.score)>=GOAL?'match':'end'
    this.left=this.phase==='match'?6:3.5
    this.emit?.('result',{winner:this.winner,round:this.round,score:[...this.score]})
    for(const q of this.players){q.flash=q.hurt=q.hit=0;q.moving=false;q.boostUntil=q.pickup=undefined}
  }
  join(name) {
    // Balance seats, replacing a bot without spawning a new life in an active round.
    const id=Array.from({length:this.stride},(_,i)=>[i,this.stride+i]).flat().find(i=>this.players[i].bot)
    if(id===undefined) return -1
    const p=this.players[id]
    Object.assign(p,{name,bot:false,u:{},pickup:undefined,boostUntil:undefined,...totals()})
    return id
  }
  leave(id) {
    Object.assign(this.players[id],{name:bots[id],bot:true,...totals(),pickup:undefined,boostUntil:undefined,u:{},target:-1,thinkAt:0})
  }
  objective(p,id){
    if(this.awarded.has(id))return
    this.awarded.add(id)
    p.goals++;p.points+=150
  }
  record(){
    this.history[this.step%7]={at:this.step,poses:this.players.map(({id,uid,x,y,z,crouch,hp,team})=>({id,uid,x,y,z,crouch,hp,team}))}
  }
  trace(p,pellet=0){
    if(!pellet)p.impact=null
    // Use current positions for a swing. Never rewind a target past a wall.
    if(p.weapon===KNIFE){
      const hit=hitTest(this.map,this.players,p,p.yaw,p.pitch)
      if(!hit||hit.range>weapons[KNIFE].range*Math.cos(p.pitch))return null
      return {...hit,head:false,legs:false}
    }
    const t=p.u.tick??this.step
    if(!Number.isSafeInteger(t)||t>this.step||t<this.step-6)return null
    const past=this.history[t%7]
    if(t!==this.step&&past?.at!==t)return null
    const players=t===this.step?this.players:past.poses.map((q,i)=>i===p.id?p:q)

    const [dx,dy]=spreadFor(p,this.seed+this.round*811,pellet)
    const onMiss=pellet||p.bot?null:(x,z,slope,t)=>{
      const mark=contact(this.map,p,x,z,slope,t)
      if(mark&&clear(this,p,{x:mark[0],z:mark[2],y:mark[1]-1.55}))p.impact=mark
    }
    const hit=hitTest(this.map,players,p,p.yaw+dx,p.pitch+dy,onMiss)
    if(!hit)return null
    const victim=this.players[hit.victim.id]
    return victim.hp&&victim.uid===hit.victim.uid?{...hit,victim}:null
  }
  shoot(p,hit=this.trace(p)) {
    p.serial++
    if(p.weapon===KNIFE){
      p.swing=p.cd=weapons[KNIFE].interval
      p.flash=0
    }else{
      p.ammo--;p.heat=Math.min(1,p.heat+handlingFor(p.weapon).impulse)
      p.cd=p.bot?botInterval[p.weapon]:weapons[p.weapon].interval
      p.flash=.105
    }
    for(const h of Array.isArray(hit)?hit:[hit])this.applyHit(p,h)
  }
  applyHit(p,hit){
    if(!hit||!hit.victim.hp||this.phase==='end'||this.phase==='match')return
    const v=hit.victim
    if(v.team===p.team)return
    const damage=Math.min(v.hp,power(weapons[p.weapon],hit.head?'head':hit.legs?'legs':'body',hit.range||0,p.boostUntil>=this.step?1+DAMAGE/100:1))
    const ledger=this.damageLog[v.id]
    const key=p.uid||p.id
    ledger.set(key,(ledger.get(key)||0)+damage)
    p.damage+=damage
    v.hp-=damage
    v.hurt=.28
    p.hit=.18
    if(!v.hp) {
      v.deathAt=this.step
      if(this.minutes){
        this.score[p.team]++
        this.chains.delete(v.uid||v.id)
      }
      if(v.weapon!==KNIFE)this.drops.push({id:v.weapon,ammo:v.ammo,reserve:v.reserve,x:v.x,z:v.z,y:v.floor||0,expires:this.step+10*HZ})
      p.kills++;p.points+=100;v.deaths++
      this.tally?.(p,v)
      if(v.bot)p.botKills++
      for(const q of this.players)if(q!==p&&q.team===p.team&&(ledger.get(q.uid||q.id)||0)>=25){
        q.assists++;q.points+=40
      }
      const from=playerLabel(p),to=playerLabel(v)
      this.emit?.('kill',{from,to,team:p.team,head:hit.head})
      const last=this.chains.get(key)
      const count=last&&this.time-last.time<=10?last.count+1:1
      this.chains.set(key,{time:this.time,count})
      const wipe=!this.players.some(q=>q.team===v.team&&!q.off&&q.hp)
      this.feed.unshift([from,to,p.team,this.time,hit.head,p.weapon,++this.eliminations,count,wipe])
      this.feed.length=Math.min(3,this.feed.length)
    }
  }
  tick() {
    this.time+=DT
    this.left-=DT
    if(this.phase==='end' || this.phase==='match') {
      if(this.left<=0) {
        if(this.phase==='match') {
          this.score=[0,0]; this.round=0; this.draws=0
          for(const q of this.players)Object.assign(q,totals())
        }
        this.spawn()
      }
      return
    }
    if(this.phase==='ready') {
      if(this.left<=0){
        this.phase='live'
        this.left=this.minutes?this.minutes*60:this.sudden?25:75
      }
      return
    }
    this.clouds=this.clouds.filter(c=>c.end>this.time)
    this.decoys=this.decoys.filter(c=>c.end>this.time)
    this.step++
    if(this.minutes){
      this.left=Math.max(0,this.minutes*60-this.step*DT)
      for(const p of this.players)if(!p.off&&!p.hp&&this.step-p.deathAt>=HZ*respawnSeconds)this.respawn(p)
    }
    this.record()
    const firing=[]
    for(const p of this.players) {
      if(p.swing)p.swing=Math.max(0,p.swing-DT)
      p.flash=Math.max(0,p.flash-DT); p.hit=Math.max(0,p.hit-DT); p.hurt=Math.max(0,p.hurt-DT)
      if(!p.hp) continue
      if(p.bot && p.thinkAt<=this.time) {p.u=think(this,p); p.thinkAt=this.time+.12}
      const u=p.u
      p.yaw=u.yaw??p.yaw
      p.pitch=u.pitch??p.pitch
      p.blind=Math.max(0,p.blind-DT)
      if(u.utility)utility(this,p,u.utility)
      p.moving=!!(u.f||u.r)
      move(this.map,p,u,DT,this.step)
      if(cycle(p,DT))firing.push(p)
    }
    collectWeapons(this,HZ)
    // Decide which shots hit against a single frame before resolving any eliminations.
    const shots=firing.map(p=>[p,Array.from({length:weapons[p.weapon].pellets},(_,j)=>this.trace(p,j))])
    for(const [p,hit] of shots)this.shoot(p,hit)
    collect(this,HZ)
    if(this.minutes){
      if(this.left===0){
        const [a,b]=this.score
        this.winner=a===b?-1:a>b?0:1
        this.reason='Bajas por equipo'
        this.finish()
      }
      return
    }
    const alive=[0,1].map(t=>this.players.filter(q=>q.team===t&&q.hp).length)
    if(this.sudden){
      const inside=[0,1].map(t=>this.players.some(p=>p.hp&&p.team===t&&Math.hypot(p.x,p.z)<=4.5))
      if(inside[0]!==inside[1]){
        const team=inside[0]?0:1
        if(++this.zone[team]===180)this.objective(this.players.find(p=>p.hp&&p.team===team&&Math.hypot(p.x,p.z)<=4.5),'center')
      }
    }
    const captured=this.sudden&&Math.max(...this.zone)>=180
    const outcome=this.beacon&&resolve(this,alive)
    if(this.beacon?outcome:this.left<=0||!alive[0]||!alive[1]||captured){
      const compare=(a,b)=>a===b?-1:a>b?0:1
      this.winner=compare(...alive)
      this.reason=alive.includes(0)?'Eliminación':'Supervivientes'
      if(this.sudden&&!alive.includes(0)&&this.zone[0]!==this.zone[1]){
        this.winner=compare(...this.zone);this.reason='Control del centro'
      }
      if(this.winner<0){
        const total=[0,1].map(t=>this.players.reduce((n,p)=>n+(p.team===t?p.hp:0),0))
        this.winner=compare(...total);this.reason='Vida restante'
      }
      if(outcome)Object.assign(this,outcome)
      if(this.winner<0){this.draws++;this.reason='Empate · se repite'}
      else {this.draws=0;this.score[this.winner]++}
      this.finish()
    }
  }
  snapshot() {
    return {departures:this.departures,minutes:this.minutes,beacon:this.beacon,clouds:this.clouds,decoys:this.decoys,drops:this.drops,pickups:this.pickups.slice(),step:this.step,sudden:this.sudden,zone:this.zone,reason:this.reason,teams:this.teams,sides:this.sides,time:this.time,round:this.round,left:this.left,phase:this.phase,
      score:this.score,winner:this.winner,feed:this.feed.filter(row=>this.time-row[3]<5),
      players:this.players.map(({u,ai,cd,thinkAt,target,ready,held,burst,stowed,nextSlot,...p})=>({...p,aim:!!u?.aim}))}
  }
}

export const serialize=state=>JSON.stringify(state,(_,v)=>typeof v==='number'?Math.round(v*1000)/1000:v)
