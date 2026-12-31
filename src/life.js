import {eye,base} from './maps.js'

// Keep the last view direction. The eye falls vertically, never through a wall.
export function fallingEye(p,seconds,pitch,motion=1,map){
  const floor=base(p,map)-(p.y||0)+(p.floor||0)+.18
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
    this.pulse=this.peak=this.elapsed=this.burst=0
  }
  constructor(){this.reset()}
  receive(p,observer,yaw,pitch){
    const damage=observer?0:Math.max(0,(this.hp??p.hp)-p.hp)
    if(observer||(!this.hp&&p.hp))this.pulse=this.peak=this.elapsed=this.burst=0
    this.hp=observer?undefined:p.hp
    if(observer||p.hp)this.fall=null
    if(damage){
      this.elapsed=0
      this.pulse=this.peak=Math.min(1,.82+damage/120)
      // A short flash across the whole view, on top of the slower heartbeat.
      this.burst=Math.min(1,.62+damage/110)
      if(!p.hp)this.fall={yaw,pitch,seconds:0}
    }
    return damage
  }
  advance(dt,motion=1){
    if(this.fall)this.fall.seconds+=dt
    this.burst=Math.max(0,this.burst-dt/.3)
    if(!this.peak)return
    this.elapsed+=dt
    const t=this.elapsed
    if(t>=1.85){this.peak=this.pulse=0;return}
    // Two soft lub-dub beats. Keep the damage cue continuous between peaks.
    const beat=t%.85
    const wave=Math.max(0,1-beat/.19,1-Math.abs(beat-.29)/.16)
    const fade=1-Math.max(0,t-.96)/.89
    this.pulse=this.peak*fade*(1-motion*.56*(1-wave*wave))
  }
  get falling(){return !!this.fall&&this.fall.seconds<1.65}
}
