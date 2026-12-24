import {visible,blocked} from './maps.js'
export function clear(g,a,b){
  if(a.blind>.2||!visible(g.map,a,b))return false
  const dx=b.x-a.x,dz=b.z-a.z
  return !g.clouds.some(c=>{
    const k=Math.min(1,Math.max(0,((c.x-a.x)*dx+(c.z-a.z)*dz)/(dx*dx+dz*dz||1)))
    return Math.hypot(a.x+dx*k-c.x,a.z+dz*k-c.z)<c.r
  })
}
export function utility(g,p,kind){
  if(![1,2,3].includes(kind)||p.used&(1<<kind)||!p.hp||g.phase!=='live')return
  p.used|=1<<kind
  let x=p.x,z=p.z
  for(let i=0;i<28;i++){
    const nx=x+.25*Math.sin(p.yaw),nz=z-.25*Math.cos(p.yaw)
    if(blocked(g.map,nx,nz,.15))break
    x=nx;z=nz
  }
  if(kind===1)g.clouds.push({x,z,r:2.6,end:g.time+8})
  if(kind===2)for(const q of g.players){
    const d=Math.hypot(q.x-x,q.z-z)
    if(!q.hp||d>=10||!clear(g,q,{x,z}))continue
    const facing=(x-q.x)*Math.sin(q.yaw)-(z-q.z)*Math.cos(q.yaw)
    q.blind=Math.max(q.blind,(1-d/10)*(facing>0?3:1.2))
  }
  if(kind===3)g.decoys.push({x:Math.round(x),z:Math.round(z),end:g.time+5})
}
