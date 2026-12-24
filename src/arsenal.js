// index is a wire identifier. Distances in metres, intervals in seconds.
export const arms=[
  ['Bruma','Pistola','semi',12,48,.21,1.1,30,16,.009,.022,1,0],
  ['Rayo','Subfusil','burst',30,90,.075,1.45,22,12,.016,.031,1,450],
  ['Pulso','Fusil','auto',24,72,.12,1.55,34,29,.005,.033,1,750],
  ['Trueno','Escopeta','semi',6,24,.78,2.1,17,7,.079,.12,8,550],
  ['Faro','Precisión','semi',5,20,1.05,2.45,82,55,.002,.074,1,1100]
].map(([name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,price],id)=>
  ({name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,price,id}))
export const armor=[
  {name:'Sin protección',absorb:0,speed:1,price:0},
  {name:'Chaleco ligero',absorb:.2,speed:.97,price:150},
  {name:'Chaleco pesado',absorb:.4,speed:.87,price:400}
]
export function damage(w,zone,distance,vest=0){
  const scale=zone==='head'?3:zone==='legs'?.72:1-armor[vest].absorb
  return Math.round(w.power*scale*Math.max(.32,1-Math.max(0,distance-w.range)*.045))
}
export const supply=id=>({id,ammo:arms[id].mag,reserve:arms[id].stock})
export const kits=[[2,0],[1,1],[3,2]]

export function equip(p,id,vest=0){
  Object.assign(p,{weapon:id,vest,ammo:arms[id].mag,reserve:arms[id].stock,spare:supply(id===0?2:0),reload:0,heat:0,cd:0,swap:0,burst:0,held:false})
}
export function spreadFor(p,seed,pellet){
  let n=seed+Math.imul(7919,p.serial+1)+p.id*89+pellet*257
  const rand=()=>{n=Math.imul(n,1664525)+1013904223|0;return n/2147483648}
  const w=arms[p.weapon]
  const radius=p.bot?.125:p.y?.09:(p.moving?w.run:w.still)*(p.u.aim?.42:1)
  return [rand()*radius,rand()*radius+p.heat*.023]
}
export function cycle(p,drops,dt){
  const u=p.u,w=arms[p.weapon],press=u.fire&&!p.held
  if(!u.gap)p.held=!!u.fire
  p.cd=Math.max(0,p.cd-dt);p.heat=Math.max(0,p.heat-dt*.7)
  if(p.swap>0){p.swap=Math.max(0,p.swap-dt);return false}
  const i=u.take?drops.findIndex(d=>Math.hypot(d.x-p.x,d.z-p.z)<1.8):-1
  if(u.switchGun||i>=0){
    const old={id:p.weapon,ammo:p.ammo,reserve:p.reserve}
    const next=i>=0?drops[i]:p.spare
    if(i>=0)drops[i]={...old,x:p.x,z:p.z}
    else p.spare=old
    Object.assign(p,{weapon:next.id,ammo:next.ammo,reserve:next.reserve,swap:.38,reload:0,burst:0,heat:0})
    return false
  }
  if(p.reload>0){
    p.reload=Math.max(0,p.reload-dt)
    if(!p.reload){
      const n=Math.min(w.mag-p.ammo,p.reserve)
      p.reserve-=n;p.ammo+=n
    }
    return false
  }
  if((u.reload||!p.ammo)&&p.ammo<w.mag&&p.reserve){p.reload=w.reload;p.burst=0;return false}
  if(!p.ammo||p.cd>0)return false
  if(p.bot||w.mode==='auto')return !!u.fire
  if(w.mode==='semi')return !!press
  if(press&&!p.burst)p.burst=3
  if(!p.burst)return false
  p.burst--;return true
}
