import {blocked,visible} from './maps.js'

export const durations=[1,3,5,7,9,10]
export const usualMinutes=5
export const respawnSeconds=4
const cells=new WeakMap()
function locations(map){
  if(cells.has(map))return cells.get(map)
  const points=[]
  const outerX=Math.floor(map.width/2-1),outerZ=Math.floor(map.depth/2-1)
  for(let x=-outerX;x<=outerX;x+=2)
    for(let z=-outerZ;z<=outerZ;z+=2)
      if(!blocked(map,x,z,.65))points.push({x,z})
  cells.set(map,points)
  return points
}

// Only on respawn. Keep the farthest fifth of the distance range,
// then prefer cover. A player restored earlier this tick already counts.
export function safeSpawn(g,player){
  const live=g.players.filter(p=>p!==player&&!p.off&&p.hp)
  const points=locations(g.map),ranks=[]
  let best=0
  for(const point of points){
    if(g.pickups.some(q=>(q.x-point.x)**2+(q.z-point.z)**2<2.25))continue
    let min=Infinity
    for(const p of live)min=Math.min(min,(point.x-p.x)**2+(point.z-p.z)**2)
    best=Math.max(min,best)
    ranks.push({point,min})
  }
  const far=ranks.filter(r=>r.min>=best*.64)
  const covered=far.filter(({point})=>!live.some(p=>p.team!==player.team&&visible(g.map,p,point)))
  const pool=covered.length?covered:far
  let n=g.seed^Math.imul(player.id+1,0x9e3779b1)^Math.imul(g.step,0x85ebca6b)
  n=Math.imul(n^(n>>>16),0x7feb352d)
  const {x,z}=pool[((n^(n>>>15))>>>0)%pool.length].point
  return {x,z,yaw:Math.atan2(-x,z)}
}
