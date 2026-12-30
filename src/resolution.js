// Hold each scale long enough to avoid resizes on individual hitches.
export class Resolution {
  scale=1
  elapsed=0
  count=0
  headroom=0
  update(dt){
    if(dt<=0||dt>=.11)return false
    this.elapsed+=dt;this.count++
    if(this.elapsed<1.5)return false
    const fps=this.count/this.elapsed,old=this.scale
    this.elapsed=this.count=0
    this.headroom=fps>57?this.headroom+1:0
    if(fps<45)this.scale=Math.max(.75,old-.125)
    else if(this.headroom>=4){this.scale=Math.min(1,old+.125);this.headroom=0}
    return this.scale!==old
  }
}
export const targets=[30,60,90,120,144]
export const fpsTarget=value=>targets.includes(Number(value))?Number(value):60

// Estimate the browser's refresh ceiling in menus, away from the 3D load.
// A 60 Hz browser cannot satisfy a 144 FPS request by shrinking the canvas.
export class RefreshRate {
  frames=[]
  sample(dt){
    if(!(dt>0&&dt<.05)){this.frames.length=0;return}
    this.frames.push(dt)
    if(this.frames.length<30)return
    this.frames.sort((a,b)=>a-b)
    this.hz=Math.max(60,Math.round(1/this.frames[7]))
    this.frames.length=0
  }
}

// Each step changes the rendering budget only. Smoke coverage, the HUD and
// the authoritative simulation are independent of these settings.
const levels=[
  {scale:.5,near:0,hz:5},
  {scale:.625,near:3.8,hz:6},
  {scale:.75,near:5,hz:8},
  {scale:.875,near:7,hz:10},
  {scale:1,near:11,hz:15}
]
export class AutoResolution {
  level=3
  headroom=0
  cooldown=0
  // Every reduction is a trial. When the next window is no faster, pixels are
  // not the bottleneck (a capped browser, a busy CPU), so give them back and
  // wait before asking again: 30 s at first, then twice as long each time.
  trial=null
  limit=0
  rest=0
  patience=20
  constructor(target,refresh){
    this.target=fpsTarget(target)
    this.refresh=refresh
    this.resetWindow()
  }
  get goal(){return Math.min(this.target,this.refresh?.hz??this.target)}
  get scale(){return levels[this.level].scale}
  get near(){return levels[this.level].near}
  get hz(){return levels[this.level].hz}
  resetWindow(){this.elapsed=this.count=this.worst=0;this.frames=[]}
  update(dt){
    if(!(dt>0)||!Number.isFinite(dt))return false
    // Discount the slowest frames, at most one in twenty. A handful of shader
    // or UI hitches is not a load that fewer pixels could relieve.
    dt=Math.min(dt,.5)
    this.count++
    this.worst=Math.max(this.worst,dt)
    this.elapsed+=dt
    this.frames.push(dt)
    if(this.elapsed-this.worst<1.5)return false
    const skip=Math.max(1,Math.floor(this.count*.05))
    const steady=this.elapsed-this.frames.sort((a,b)=>b-a).slice(0,skip).reduce((sum,x)=>sum+x,0)
    if(steady<1.5)return false
    const fps=(this.count-skip)/steady,old=this.level
    this.resetWindow()
    const {trial}=this
    this.trial=null
    if(trial){
      if(fps<this.goal*.9&&fps<trial.fps*1.08){
        this.level=trial.from
        this.limit=Math.max(fps,trial.fps)
        this.rest=this.patience
        this.patience=Math.min(160,this.patience*2)
        this.headroom=this.cooldown=0
        return old!==this.level
      }
      this.patience=20
    }
    if(fps<this.goal*.9){
      this.headroom=0
      // Known limit. A clearly heavier load deserves a new trial at once.
      if(this.rest>0&&fps>=this.limit*.8){this.rest--;return false}
      this.rest=0
      this.level=Math.max(0,old-(fps<this.goal*.65?2:1))
      this.cooldown=2
      if(this.level!==old)this.trial={from:old,fps}
    }else if(this.cooldown){
      this.cooldown--
    }else{
      this.headroom=fps>=this.goal*.97?this.headroom+1:0
      if(this.headroom>=4){
        this.level=Math.min(levels.length-1,old+1)
        this.headroom=0
      }
    }
    return old!==this.level
  }
}
export function distant(distance,previous,limit){
  return distance>limit+(previous?-.55:.55)
}
