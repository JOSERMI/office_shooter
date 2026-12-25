// Versions change when a client would simulate incompatible movement or geometry.
export const VERSION='tc5/maps2/arms2/rows1'
export const HELLO={type:'hello',version:VERSION}
export function decode(value) {
  if(!Array.isArray(value)||value.length!==6||!value.every(Number.isFinite))return
  const [seq,f,r,yaw,pitch,bits]=value
  if(!Number.isSafeInteger(seq)||seq<1||Math.abs(f)>1||Math.abs(r)>1||
    Math.abs(yaw)>3.142||Math.abs(pitch)>1.31||!Number.isInteger(bits)||bits<0||bits>2047)return
  return {seq,f,r,yaw,pitch,fire:!!(bits&1),reload:!!(bits&2),slow:!!(bits&4),
    crouch:!!(bits&8),jump:!!(bits&16),aim:!!(bits&32),switchGun:!!(bits&64),take:!!(bits&128),utility:(bits>>8)&3,use:!!(bits&1024)}
}
export function encode(seq,u) {
  return [seq,u.f||0,u.r||0,Math.round(u.yaw*10000)/10000,Math.round(u.pitch*10000)/10000,
    +!!u.fire+2*!!u.reload+4*!!u.slow+8*!!u.crouch+16*!!u.jump+32*!!u.aim+64*!!u.switchGun+128*!!u.take+256*(u.utility||0)+1024*!!u.use]
}
export class InputQueue {
  ack=0
  pending=[]
  push(batch,tick){
    if(!Array.isArray(batch)||!batch.length||batch.length>8)return false
    let last=this.pending.at(-1)?.seq??this.ack
    const fresh=[]
    for(const value of batch) {
      const u=decode(value)
      if(!u)return false
      if(u.seq>last){if(tick!==undefined)u.tick=tick;fresh.push(u);last=u.seq}
    }
    this.pending.push(...fresh)
    if(this.pending.length>12)this.pending.splice(0,this.pending.length-12)
    return true
  }
  take(){
    const next=this.pending.shift()
    if(next)this.ack=next.seq
    return next
  }
  clear(){this.pending.length=0}
}
