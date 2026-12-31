import {eye,base} from './maps.js'

// Keep the last view direction. The eye falls vertically, never through a wall.
export function fallingEye(p,seconds,pitch,motion=1,map){
  const floor=base(p,map)-(p.y||0)+.18
  const height=eye(p,map)-floor
  const duration=Math.sqrt(2*height/9.81)
  const t=motion?Math.min(1,seconds/duration):1
  const after=Math.max(0,seconds-duration)
  const bounce=motion*.047*Math.sin(Math.PI*Math.min(1,after/.16))
  const settle=t*t*(3-2*t)
  return {height:floor+height*(1-t*t)+bounce,
    roll:motion*(.98*settle+.1*Math.sin(19*after)*Math.exp(-9*after)),
    pitch:pitch*(1-settle)-.045*settle-.16*motion*Math.sin(Math.PI*t)}
}

// In ticks so every client drops a body before the four-second respawn.
export const bodyTicks=210
export const bodyPresent=(q,step)=>q.deathAt!=null&&step-q.deathAt<bodyTicks&&
  step>=q.deathAt&&(q.alive===false||q.hp===0)&&!q.off

// Compare authoritative health even when several snapshots arrive per frame.
// The last shot may end a round and clear the simulator's hurt timer.
export class Life {
  reset(){
    this.hp=undefined
    this.fall=null
    this.pulse=0
  }
  constructor(){this.reset()}
  receive(p,observer,yaw,pitch){
    const damage=observer?0:Math.max(0,(this.hp??p.hp)-p.hp)
    this.hp=observer?undefined:p.hp
    if(observer||p.hp)this.fall=null
    if(damage){
      this.pulse=Math.min(1,.62+damage/110)
      if(!p.hp)this.fall={yaw,pitch,seconds:0}
    }
    return damage
  }
  advance(dt){
    if(this.fall)this.fall.seconds+=dt
    this.pulse=Math.max(0,this.pulse-dt*1.9)
  }
  get falling(){return !!this.fall&&this.fall.seconds<1.65}
}
