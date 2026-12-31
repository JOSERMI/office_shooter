import {maps,blocked} from '../src/maps.js'
import {move,DT} from '../src/sim.js'

// What a person can really do: run off an edge, jump once and jump again.
// Every attempt goes through the same movement code as the match.
const runs=[[0,16],[0,10],[0,22],[2,18],[4,24],[6,14]]
function attempt(map,from,to,[first,second]){
  const p={x:from.x,z:from.z,y:from.y,floor:from.y,yaw:0}
  for(let i=0;i<150;i++){
    const left=Math.hypot(to.x-p.x,to.z-p.z)
    move(map,p,{f:left>.12?1:0,yaw:Math.atan2(to.x-p.x,p.z-to.z),jump:i===first||i===first+second},DT)
    if(i<=first+second||p.y!==p.floor)continue
    if(Math.abs(p.y-to.y)<1e-9)return true
    if(i>first+second+6)return false
  }
  return false
}
// Standing spots around the edge of a surface and in its middle.
function spots(map,b,inset=.12){
  const list=[]
  for(const u of [-1,-.5,0,.5,1])for(const v of [-1,-.5,0,.5,1]){
    const x=b.x+u*(b.w/2-inset),z=b.z+v*(b.d/2-inset)
    if(!blocked(map,x,z,undefined,b.top)&&!map.platforms.some(q=>q!==b&&q.top>b.top&&x>q.left-.36&&x<q.right+.36&&z>q.near-.36&&z<q.far+.36))list.push({x,z,y:b.top})
  }
  return list
}
function ground(map,b){
  const list=[]
  for(let u=-1;u<=1;u+=.25)for(const s of [-1,1])for(const gap of [.5,1.2]){
    for(const [x,z] of [[b.x+u*b.w/2,b.z+s*(b.d/2+gap)],[b.x+s*(b.w/2+gap),b.z+u*b.d/2]])
      if(!blocked(map,x,z))list.push({x,z,y:0})
  }
  return list
}
// How forgiving a jump is: the share of start spots and timings that make it.
function ease(map,a,b){
  const start=a?spots(map,a):ground(map,b),end=spots(map,b)
  const pairs=start.map(p=>end.map(q=>[p,q,Math.hypot(p.x-q.x,p.z-q.z)]).sort((x,y)=>x[2]-y[2])[0])
    .filter(Boolean).sort((x,y)=>x[2]-y[2]).slice(0,6)
  if(!pairs.length)return 0
  let hits=0
  for(const [p,q] of pairs)for(const run of runs)if(attempt(map,p,q,run))hits++
  return hits/pairs.length/runs.length
}
// Climb from the floor. Level 1 is a crate, 2 what you reach from one, and so on.
export function climb(map){
  const list=map.platforms.filter(b=>spots(map,b).length),best=new Map()
  for(const b of list)if(b.top<=2.05){
    const e=ease(map,null,b)
    if(e)best.set(b,{level:1,from:null,ease:e})
  }
  for(let changed=true;changed;){
    changed=false
    for(const [a,{level}] of [...best])for(const b of list){
      if(a===b||b.top<2.05||b.top-a.top>2.05)continue
      const gap=Math.hypot(Math.max(0,b.left-a.right,a.left-b.right),Math.max(0,b.near-a.far,a.near-b.far))
      if(gap>6)continue
      const next=level+(b.top>a.top+.3?1:0),known=best.get(b)
      if(known&&known.level<=next&&known.tried?.has(a))continue
      const e=ease(map,a,b)
      if(known){(known.tried??=new Set()).add(a);if(!e||e<=known.ease)continue}
      if(!e)continue
      best.set(b,{level:known?Math.min(known.level,next):next,from:a,ease:e,tried:new Set([a,...known?.tried??[]])});changed=true
    }
  }
  return {best,list}
}
if(process.argv[1]?.endsWith('heights.js'))for(const map of maps.slice(0,2)){
  const {best,list}=climb(map),name=b=>b.kind+' ['+b.x+', '+b.z+'] '+b.top+' m'
  console.log('== '+map.name)
  for(const b of list.sort((a,b)=>(best.get(a)?.level??99)-(best.get(b)?.level??99)||a.top-b.top)){
    const r=best.get(b)
    console.log(r?r.level+'  '+String(Math.round(100*r.ease)).padStart(3)+' %':'—       ',name(b),r?.from?'desde '+name(r.from):'')
  }
}
