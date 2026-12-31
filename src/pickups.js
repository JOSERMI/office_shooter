import {blocked,sector} from './maps.js'

export const HEAL=20, DURATION=20, SPEED=10, DAMAGE=15
const kinds=['cola','sandwich','pill']
const cache=new WeakMap()

// One clear metre around the centre keeps collection on the same side
// of every wall. Use flat ground outside spawns, ramps and objectives.
function lanes(map){
  if(cache.has(map))return cache.get(map)
  const paths=[[],[],[]]
  for(let x=1.5-Math.floor(map.width/2);x<Math.floor(map.width/2)-1;x++)for(let z=map.indoor?15.5:2.5;z<map.depth/2-4;z++){
    if(Math.hypot(x,z)<5||Math.hypot(x,z-4.3)<3)continue
    if(Math.abs(Math.abs(x)-13)<2.5&&Math.abs(z-7)<2.5)continue
    if(map.arsenal?.some(([a,b])=>Math.hypot(x-a,z-b)<2.1))continue
    if(!blocked(map,x,z,1)&&!blocked(map,map.indoor?x:-x,-z,1))paths[sector(x)].push({x,z})
  }
  cache.set(map,paths)
  return paths
}

export function distribute(map,seed,round,sides){
  // Both teams share one draw, reflected indoors and rotated outdoors.
  let n=seed^Math.imul(round,0x9e3779b1)
  // Small indoor lanes need high bits that vary even for adjacent seeds.
  if(map.indoor)n=Math.imul(n^(n>>>16),0x85ebca6b)
  const draw=list=>{
    n=(Math.imul(n,1664525)+1013904223)>>>0
    return list[Math.floor(n*list.length/4294967296)]
  }
  const spots=[],available=kinds.slice()
  for(const lane of lanes(map)){
    const point=draw(lane.filter(q=>spots.every(p=>Math.hypot(p.x-q.x,p.z-q.z)>=3.5)))
    const kind=draw(available)
    available.splice(available.indexOf(kind),1)
    spots.push({...point,kind})
  }
  return sides.flatMap((side,team)=>spots.map(({kind,x,z})=>
    ({team,kind,x:side&&!map.indoor?-x:x,z:side?-z:z})))
}

// Run after the simultaneous volleys. A pickup takes effect from the
// next simulation step. Paused rooms do not advance the clock.
export function collect(game,hz){
  const {step,players,pickups}=game
  for(const p of players){
    if(!p.hp||p.boostUntil<=step)p.boostUntil=undefined
    if(!p.hp||p.pickup&&step-p.pickup[0]>=2*hz)p.pickup=undefined
  }
  for(let i=pickups.length-1;i>=0;i--){
    const item=pickups[i],pill=item.kind==='pill'
    let winner,best=1
    for(const p of players){
      if(p.team!==item.team||!p.hp||p.off||p.y>.45)continue
      if(pill?p.boostUntil:p.hp>=100)continue
      const d=(p.x-item.x)**2+(p.z-item.z)**2
      if(d<best){winner=p;best=d}
    }
    if(!winner)continue
    const gain=pill?0:Math.min(HEAL,100-winner.hp)
    if(pill)winner.boostUntil=step+DURATION*hz
    else winner.hp+=gain
    winner.pickup=[step,item.kind,gain]
    pickups.splice(i,1)
  }
}
