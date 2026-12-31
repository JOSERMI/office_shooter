// index is a wire identifier. Distances in metres, intervals in seconds.
export const arms=[
  ['Bruma','Pistola','semi',12,48,.21,1.1,30,16,.009,.022,1],
  ['Rayo','Subfusil','burst',30,90,.075,1.45,22,12,.016,.031,1],
  ['Pulso','Fusil','auto',24,72,.12,1.55,34,29,.005,.033,1],
  ['Trueno','Escopeta','semi',6,24,.78,2.1,17,7,.079,.12,8],
  ['Faro','Precisión','semi',5,20,1.05,2.45,82,55,.002,.074,1]
].map(([name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets],id)=>
  ({name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,id}))
// Firearm ids 0–4 also address GLB and sound banks. Melee has its own model.
export const KNIFE=5
export const weapons=[...arms,{id:KNIFE,name:'Cuchillo',type:'Cuerpo a cuerpo',mode:'melee',
  power:50,range:1.65,interval:.52,pellets:1,mag:0,stock:0,reload:0}]
// Display order is independent of the persistent gun ids used by the server.
export const weaponSlots=[weapons[KNIFE],...arms]
// Tuned in radians for this simulation. Heat accumulates with rapid fire.
const handling=[
  [.27,1.6,.038,.74],[.14,1.1,.025,.73],[.21,.83,.031,.64],
  [.49,1.1,.058,.79],[.62,.94,.046,.29],[0,0,0,1]
]
export function handlingFor(id){
  const [impulse,cooling,rise,zoom]=handling[id]
  return {impulse,cooling,rise,zoom}
}
export const reloadTime=id=>id===3?.56:weapons[id].reload
export function damage(w,zone,distance,multiplier=1){
  const scale=zone==='head'?3:zone==='legs'?.72:1
  return Math.round(w.power*scale*multiplier*Math.max(.32,1-Math.max(0,distance-w.range)*.045))
}
export const supply=id=>({id,ammo:weapons[id].mag,reserve:weapons[id].stock})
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
  const secondary=id===0?2:0
  const stowed={[secondary]:supply(secondary)}
  if(id!==KNIFE)stowed[KNIFE]=supply(KNIFE)
  // The active magazine lives on the player. Other guns stay server-side.
  Object.assign(p,{weapon:id,ammo:weapons[id].mag,reserve:weapons[id].stock,
    inventory:(1<<id)|(1<<secondary)|(1<<KNIFE),stowed,swing:0,
    nextSlot:0,found:undefined,reload:0,heat:0,cd:0,swap:0,burst:0,held:false})
}
export function spreadFor(p,seed,pellet){
  if(p.weapon===KNIFE)return [0,0]
  let n=seed+Math.imul(7919,p.serial+1)+p.id*89+pellet*257
  const rand=()=>{n=Math.imul(n,1664525)+1013904223|0;return n/2147483648}
  const w=arms[p.weapon]
  const moving=Math.min(1,Math.hypot(p.vx||0,p.vz||0)/4)
  const airborne=(p.y||0)>(p.floor||0)+.01
  const brace=p.crouch&&!airborne?.72:1
  const radius=p.bot?.125+w.still:airborne?.09:(w.still+(w.run-w.still)*moving)*(p.u.aim?.42:1)*brace
  const lift=p.heat*handlingFor(w.id).rise*brace
  const drift=Math.sin(p.serial*1.71)*lift*.34
  return [rand()*radius+drift,rand()*radius+lift]
}
export function cycle(p,dt){
  const u=p.u,w=weapons[p.weapon],press=u.fire&&!p.held
  if(!u.gap)p.held=!!u.fire
  p.cd=Math.max(0,p.cd-dt);p.heat=Math.max(0,p.heat-dt*handlingFor(p.weapon).cooling)
  if(u.slot&&(p.inventory&(1<<(u.slot-1))))p.nextSlot=u.slot
  else if(u.switchGun){
    let id=p.weapon
    do{id=(id+1)%weapons.length}while(!(p.inventory&(1<<id)))
    p.nextSlot=id+1
  }
  if(p.swap>0){p.swap=Math.max(0,p.swap-dt);return false}
  const next=p.stowed[p.nextSlot-1]
  p.nextSlot=0
  if(next){
    p.stowed[p.weapon]={id:p.weapon,ammo:p.ammo,reserve:p.reserve}
    delete p.stowed[next.id]
    Object.assign(p,{weapon:next.id,ammo:next.ammo,reserve:next.reserve,swap:.38,reload:0,burst:0,heat:0,swing:0,flash:0})
    return false
  }
  if(p.weapon===KNIFE)return !!u.fire&&!p.cd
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
