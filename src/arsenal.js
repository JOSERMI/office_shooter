import {ray} from './maps.js'

// index is a wire identifier. Distances in metres, intervals in seconds.
export const arms=[
  ['Bruma','Pistola','semi',12,48,.21,1.1,30,16,.009,.022,1],
  ['Rayo','Subfusil','burst',30,90,.075,1.45,22,12,.016,.031,1],
  ['Pulso','Fusil','auto',24,72,.12,1.55,34,29,.005,.033,1],
  ['Trueno','Escopeta','semi',6,24,.78,2.1,17,7,.079,.12,8],
  ['Faro','Precisión','semi',5,20,1.05,2.45,82,55,.002,.074,1]
].map(([name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets],id)=>
  ({name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,id}))
// Tuned in radians for this simulation. Heat accumulates with rapid fire.
const handling=[
  [.27,1.6,.038,.74],[.14,1.1,.025,.73],[.21,.83,.031,.64],
  [.49,1.1,.058,.79],[.62,.94,.046,.29]
]
export function handlingFor(id){
  const [impulse,cooling,rise,zoom]=handling[id]
  return {impulse,cooling,rise,zoom}
}
export const reloadTime=id=>id===3?.56:arms[id].reload
export function damage(w,zone,distance,multiplier=1){
  const scale=zone==='head'?3:zone==='legs'?.72:1
  return Math.round(w.power*scale*multiplier*Math.max(.32,1-Math.max(0,distance-w.range)*.045))
}
export const supply=id=>({id,ammo:arms[id].mag,reserve:arms[id].stock})
// Bruma is everyone's sidearm. The other four are drawn on every life, never
// the same one twice in a row, so all five weapons are always in play.
export const primaries=[1,2,3,4]
export function draw(seed,id,deal,previous){
  let n=seed^Math.imul(id+1,0x9e3779b1)^Math.imul(deal+1,0x85ebca6b)
  n=Math.imul(n^(n>>>16),0x7feb352d);n=Math.imul(n^(n>>>15),0x846ca68b)
  const pool=primaries.filter(w=>w!==previous)
  return pool[((n^(n>>>16))>>>0)%pool.length]
}
// Bots hold the trigger and aim loosely. With these intervals each weapon gets
// between 2 and 3 bot kills a minute, so no draw decides a match.
export const botInterval=[.47,.24,.47,1.6,1.05]

export function equip(p,id){
  Object.assign(p,{weapon:id,ammo:arms[id].mag,reserve:arms[id].stock,spare:supply(id===0?2:0),reload:0,heat:0,cd:0,swap:0,burst:0,held:false})
}
export function spreadFor(p,seed,pellet){
  let n=seed+Math.imul(7919,p.serial+1)+p.id*89+pellet*257
  const rand=()=>{n=Math.imul(n,1664525)+1013904223|0;return n/2147483648}
  const w=arms[p.weapon]
  const moving=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/4)
  const brace=p.crouch&&!p.y?.72:1
  const radius=p.bot?.125+w.still:p.y?.09:(w.still+(w.run-w.still)*moving)*(p.u.aim?.42:1)*brace
  const lift=p.heat*handlingFor(w.id).rise*brace
  const drift=Math.sin(p.serial*1.71)*lift*.34
  return [rand()*radius+drift,rand()*radius+lift]
}
// Reach is horizontal. A pane may be transparent but never allows a swap through it.
export function reachableDrop(p,drops,map){
  let best=1.8,index=-1
  for(const [i,d] of drops.entries()){
    const dx=d.x-p.x,dz=d.z-p.z,r=Math.hypot(dx,dz)
    if(r>=best)continue
    if(map&&r>0&&map.blocks.some(b=>ray(p.x,p.z,dx/r,dz/r,0,b.left,b.right,b.near,b.far,b.h,.4)<r))continue
    best=r;index=i
  }
  return index
}
export function cycle(p,drops,dt,map){
  const u=p.u,w=arms[p.weapon],press=u.fire&&!p.held
  if(!u.gap)p.held=!!u.fire
  p.cd=Math.max(0,p.cd-dt);p.heat=Math.max(0,p.heat-dt*handlingFor(p.weapon).cooling)
  if(p.swap>0){p.swap=Math.max(0,p.swap-dt);return false}
  const i=u.take?reachableDrop(p,drops,map):-1
  if(u.switchGun||i>=0){
    const old={id:p.weapon,ammo:p.ammo,reserve:p.reserve}
    const next=i>=0?drops[i]:p.spare
    if(i>=0)drops[i]={...old,x:p.x,z:p.z}
    else p.spare=old
    Object.assign(p,{weapon:next.id,ammo:next.ammo,reserve:next.reserve,swap:.38,reload:0,burst:0,heat:0})
    return false
  }
  // A chambered shell can be fired while loading. Unfinished inserts
  // are abandoned, never deducted from reserve.
  if(p.weapon===3&&p.reload&&p.ammo&&press&&!p.cd)p.reload=0
  if(p.reload>0){
    p.reload=Math.max(0,p.reload-dt)
    if(!p.reload){
      const n=Math.min(w.mag-p.ammo,p.reserve,p.weapon===3?1:w.mag)
      p.reserve-=n;p.ammo+=n
      if(p.weapon===3&&p.reserve&&p.ammo<w.mag)p.reload=reloadTime(3)
    }
    return false
  }
  if(((u.reload&&!press)||!p.ammo)&&p.ammo<w.mag&&p.reserve){p.reload=reloadTime(p.weapon);p.burst=0;return false}
  if(!p.ammo||p.cd>0)return false
  if(p.bot||w.mode==='auto')return !!u.fire
  if(w.mode==='semi')return !!press
  if(press&&!p.burst)p.burst=3
  if(!p.burst)return false
  p.burst--;return true
}
