import {move,DT} from './sim.js'
import {blocked,headroom} from './maps.js'
import {encode,decode} from './protocol.js'

// Local fixed-step movement and correction of unacknowledged input.
export function frameSeconds(elapsed,lan){
  return lan&&elapsed>150?DT:Math.max(0,Math.min(.12,elapsed/1000))
}
export class Predictor {
  seq=0
  pending=[]
  offset=[0,0]
  sync(map,state,id,reset=false){
    const p=state.players[id],key=[state.match,state.round,id,state.phase,p.hp>0].join('/')
    const prev=this.player
    this.player={...p}
    this.map=map
    this.stepNo=state.step??0
    if(reset||this.key!==key){
      this.pending=[];this.offset=[0,0];this.key=key
      return
    }
    this.pending=this.pending.filter(u=>u.seq>state.ack)
    for(const u of this.pending)move(map,this.player,u,DT,++this.stepNo)
    const dx=prev.x-this.player.x,dz=prev.z-this.player.z
    if(Math.hypot(dx,dz)<.45)this.offset=[dx,dz]
    else this.offset=[0,0]
  }
  step(u){
    const frame=encode(++this.seq,u)
    const action=decode(frame)
    if(!action)throw Error('Control fuera de rango')
    this.pending.push(action)
    if(this.pending.length>60)this.pending.shift()
    move(this.map,this.player,action,DT,++this.stepNo)
    return frame
  }
  current(dt){
    const p={...this.player}
    this.offset=this.offset.map(v=>v*Math.exp(-dt*22))
    const x=p.x+this.offset[0],z=p.z+this.offset[1]
    if(!blocked(this.map,x,z,undefined,p.y)&&p.y+1.91<=headroom(this.map,x,z)){p.x=x;p.z=z}
    return p
  }
}
