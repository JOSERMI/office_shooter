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
export function distant(distance,previous,limit){
  return distance>limit+(previous?-.55:.55)
}
