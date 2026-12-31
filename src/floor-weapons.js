import {level,ray} from './maps.js'
import {arms,primaries,supply} from './arsenal.js'

export function initialDrops(map){
  return (map.arsenal??[]).flatMap(([x,z],i)=>
    [z,-z].map(side=>({...supply(primaries[i]),x,z:side,station:true})))
}

// Glass blocks hands even when the weapon is visible. A high jump
// must not vacuum up the floor below. Use a segment parameter in [0,1].
export function pickupDistance(map,p,d){
  const dx=d.x-p.x,dz=d.z-p.z,r2=dx*dx+dz*dz
  if(r2>1.35**2)return Infinity
  const y=(p.y||0)+level(p.x,p.z,map),dy=(d.y||0)+level(d.x,d.z,map)-y
  if(Math.abs(dy)>.72)return Infinity
  // Both may be on the same table. Its taller monitor hitbox isn't a wall.
  if(r2&&map.blocks.some(b=>{
    if(b.top&&b.top<=Math.min(y,y+dy))return false
    return ray(p.x,p.z,dx,dz,dy,b.left,b.right,b.near,b.far,b.h,y+.42)<1
  }))return Infinity
  return r2+dy*dy
}

// Resolve claims once per tick, after everyone has moved. The closest
// eligible player wins, with stable seat order for exact ties.
export function collectWeapons({drops,refills,step,map,players},hz){
  for(let i=refills.length-1;i>=0;i--){
    if(step<refills[i].due)continue
    drops.push(refills[i].weapon)
    refills.splice(i,1)
  }
  for(const p of players)if(p.found&&step-p.found[0]>=hz*1.6)p.found=undefined
  for(let i=drops.length-1;i>=0;i--){
    const d=drops[i],id=d.id
    if(d.expires!=null&&step>=d.expires){drops.splice(i,1);continue}
    let owner,best=Infinity
    for(const p of players){
      if(!p.hp||p.off)continue
      const item=p.weapon===id?p:p.stowed[id]
      if(item&&(item.reserve>=arms[id].stock||!(d.ammo+d.reserve)))continue
      const distance=pickupDistance(map,p,d)
      if(distance<best){owner=p;best=distance}
    }
    if(!owner)continue
    const item=owner.weapon===id?owner:owner.stowed[id]
    if(item)item.reserve=Math.min(arms[id].stock,item.reserve+d.ammo+d.reserve)
    else{
      owner.stowed[id]={id,ammo:d.ammo,reserve:d.reserve}
      owner.inventory|=1<<id
    }
    owner.found=[step,id,!!item]
    drops.splice(i,1)
    if(d.station)refills.push({weapon:d,due:step+30*hz})
  }
}
