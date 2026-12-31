// Versions change when a client would simulate incompatible movement or geometry.
export const VERSION='tc6/maps5/arms4/rows5/looks1/pickups1/dm1'
export const HELLO={type:'hello',version:VERSION}
// Compact only the frequent input envelope. Frames still go through decode
// and the same server-side match, round, tick and queue checks.
export function inputPacket({match,round,tick,frames}){
  return ['i',match,round,tick,frames]
}
export function expandInput(packet){
  if(!Array.isArray(packet))return packet
  if(packet.length!==5||packet[0]!=='i')return
  const [,match,round,tick,frames]=packet
  return {type:'input',match,round,tick,frames}
}
// Bits 11–13 hold 0 (unchanged) or one of the five numbered slots.
const slotBit=1<<11
export function decode(value) {
  if(!Array.isArray(value)||value.length!==6||!value.every(Number.isFinite))return
  const [seq,f,r,yaw,pitch,bits]=value
  if(!Number.isSafeInteger(seq)||seq<1||Math.abs(f)>1||Math.abs(r)>1||
    Math.abs(yaw)>3.142||Math.abs(pitch)>1.31||!Number.isInteger(bits)||bits<0||bits>=6*slotBit||(bits&128))return
  return {seq,f,r,yaw,pitch,fire:!!(bits&1),reload:!!(bits&2),slow:!!(bits&4),
    crouch:!!(bits&8),jump:!!(bits&16),aim:!!(bits&32),switchGun:!!(bits&64),slot:bits>>11,utility:(bits>>8)&3,use:!!(bits&1024)}
}
export function encode(seq,u) {
  return [seq,u.f||0,u.r||0,Math.round(u.yaw*10000)/10000,Math.round(u.pitch*10000)/10000,
    +!!u.fire+2*!!u.reload+4*!!u.slow+8*!!u.crouch+16*!!u.jump+32*!!u.aim+64*!!u.switchGun+slotBit*(u.slot||0)+256*(u.utility||0)+1024*!!u.use]
}
export class InputQueue {
  ack=0
  applied=null
  pending=[]
  silent=0
  batchSize=0
  recovering=false
  push(batch,tick){
    if(!Array.isArray(batch)||!batch.length||batch.length>8)return false
    let last=this.pending.at(-1)?.seq??this.ack
    const fresh=[]
    for(const value of batch) {
      const u=decode(value)
      if(!u)return false
      if(u.seq>last){if(tick!==undefined)u.tick=tick;fresh.push(u);last=u.seq}
    }
    if(!fresh.length)return true
    // Only reclaim slots already missed by a normally responsive client.
    // Keep the last direction, the exact shot pose and all one-shot actions.
    // A regular low-FPS sender must still get one simulation step per frame.
    const late=tick!==undefined&&this.silent>=3&&this.batchSize>0&&this.batchSize<=2
    this.batchSize=fresh.length
    this.silent=0
    if(tick!==undefined&&(late||this.recovering||this.pending.length>1)){
      const lastFrame=fresh.at(-1)
      if(late)this.pending.push(...fresh.splice(0,fresh.length-1))
      let before=this.applied
      this.pending=this.pending.filter((u,i,all)=>{
        const next=all[i+1]??lastFrame
        const edge=k=>u[k]!==!!before?.[k]&&(!(late||this.recovering)||u[k]||next[k])
        const preserve=u.switchGun||u.slot||u.utility||u.reload||
          edge('fire')||u.jump!==!!before?.jump||edge('use')
        if(preserve)before=u
        return preserve
      })
    }
    this.recovering=late
    this.pending.push(...fresh)
    if(this.pending.length>12)this.pending.splice(0,this.pending.length-12)
    return true
  }
  take(){
    const next=this.pending.shift()
    if(next){this.ack=next.seq;this.applied=next}
    else this.silent=Math.min(8,this.silent+1)
    return next
  }
  clear(){this.pending.length=0;this.applied=null;this.recovering=false;this.silent=this.batchSize=0}
}
