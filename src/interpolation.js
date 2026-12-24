import {angle,clamp} from './sim.js'

export class RemoteFrames {
  frames=[]
  delay=55
  jitter=0
  push(state,now){
    const last=this.frames.at(-1)
    if(last&&state.tick<=last.state.tick)return
    if(last&&last.state.match===state.match&&last.state.round===state.round){
      this.jitter=.9*this.jitter+.1*Math.abs(now-last.now-50)
      this.delay=clamp(50+this.jitter*1.6,50,145)
    }else this.frames=[]
    this.frames.push({state,now})
    if(this.frames.length>7)this.frames.shift()
  }
  sample(now,local){
    const last=this.frames.at(-1)
    if(!last)return
    const g=last.state
    const t=now-this.delay
    let a=this.frames[0],b=last
    for(const f of this.frames){
      if(f.now<=t)a=f
      else {b=f;break}
    }
    const k=clamp((t-a.now)/Math.max(1,b.now-a.now),0,1)
    const players=g.players.map((p,i)=>{
      const u=a.state.players[i],v=b.state.players[i]
      if(i===local||!(p.hp||p.seen)||!(u.hp||u.seen)||!(v.hp||v.seen)||Math.hypot(u.x-v.x,u.z-v.z)>3)return p
      return {...p,x:u.x+(v.x-u.x)*k,z:u.z+(v.z-u.z)*k,y:(u.y||0)+((v.y||0)-(u.y||0))*k,
        yaw:u.yaw+angle(v.yaw-u.yaw)*k}
    })
    return {...g,players}
  }
}
export class Events {
  serial=0
  log=[]
  add(type,data){
    const event={serial:++this.serial,type,...data}
    this.log.push(event)
    if(this.log.length>24)this.log.shift()
    return event
  }
  accept(event){
    if(event.serial<=this.serial)return false
    this.serial=event.serial;return true
  }
}
