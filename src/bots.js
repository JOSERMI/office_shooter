import {eye,navigation,blocked,spawnAt,visible} from './maps.js'
import {clear} from './utility.js'
import {weapons,KNIFE} from './arsenal.js'
const dist=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
// Find a point ahead on the same walkable route. Testing the segment at
// capsule radius avoids clipping the inside corner of a container.
function steer(map,p,dst){
 const next=navigation(map)
 let aim=next(p,dst)||dst
 for(let i=0;i<3&&aim!==dst;i++){
   const t=next(aim,dst)
   if(!t||t===aim)break
   const steps=Math.ceil(dist(p,t)/.22)
   let open=true
   for(let k=1;k<=steps;k++){
     if(blocked(map,p.x+(t.x-p.x)*k/steps,p.z+(t.z-p.z)*k/steps,.37)){open=false;break}
   }
   if(!open)break
   aim=t
 }
 return aim
}

export function assignment(g,p){
 const slot=p.id%g.stride,side=g.sides[p.team]?-1:1
 const lane=(g.seed+slot)%3
 const point=g.map.routes?.[slot-3]
 const route=slot<3?null:point?{x:point.x,z:point.z*side}:{x:side*(slot===3?-13:13),z:side*7}
 return {lane,route,role:['punta','apoyo','centro','flanco izquierdo','flanco derecho'][slot]}
}
export function think(g,p){
 const b=g.beacon,role=p.id%g.stride
 const a=p.ai??={x:p.x,z:p.z,last:g.time,stuck:0,...assignment(g,p)}
 const noise=g.decoys.find(d=>dist(p,d)<12)||g.players.find(q=>q.team!==p.team&&q.flash&&dist(p,q)<15)
 if(noise)a.memory={x:Math.round(noise.x/3)*3,z:Math.round(noise.z/3)*3,until:g.time+1}
 const seen=g.players.filter(q=>q.hp&&q.team!==p.team&&clear(g,p,q)&&(!g.map.indoor||visible(g.map,p,q,false))).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 const use=b&&dist(p,b)<1.43&&((p.team===b.attack)!==b.active)
 if(use)return {use:true}
 if(seen){
   a.memory={x:seen.x,z:seen.z,until:g.time+2}
   if(p.target!==seen.id){
     p.target=seen.id;p.ready=g.time+[1.1,.68,.32][g.skill]+((g.seed+p.id*31+g.step)%21)/60
   }
   const yaw=Math.atan2(seen.x-p.x,p.z-seen.z),range=dist(p,seen)
   // At the ends of the long corridor both teams can see each other
   // well before reaching the objective. Advance in separate files.
   const advance=range>(p.weapon===KNIFE?1:p.weapon===3?8:g.map.indoor?11:Infinity)
   let r=Math.sin(g.time*2+p.id)*.36
   if(advance&&g.map.indoor)r+=spacing(g,p,yaw)
   return {yaw,pitch:Math.atan2(eye(seen,g.map)-eye(p,g.map),range),fire:g.time>p.ready,
     f:advance?1:0,r}
 }
 p.target=-1
 if(g.time-a.last>1.5){
   if(dist(p,a)<.32){a.stuck++;a.escape=g.time+.65;a.lane=(a.lane+1)%3}
   Object.assign(a,{x:p.x,z:p.z,last:g.time})
 }
 const side=g.sides[p.team]
 const lead=g.players[p.team*g.stride]
 let goal=spawnAt(g.map,1-side,(a.lane+Math.floor(g.time/8))%3)
 // Patrol through the shared center after a sweep, instead of camping
 // an empty spawn while the other squad searches the opposite end.
 if(!b&&(dist(p,goal)<1.8||g.step>60*18))a.regroup=true
 if(a.regroup)goal=g.map.station??{x:0,z:(g.seed%4<2?-1:1)*3.6}
 if(a.memory?.until>g.time)goal=a.memory
 else if(!a.regroup&&role===1&&lead.hp&&dist(p,lead)>3)goal=lead
 if(g.sudden)goal=g.map.station??{x:0,z:3}
 if(b&&(role===0||b.active||!lead.hp||g.left<45))goal=b
 if(a.route){
   if(dist(p,a.route)<1||g.step>60*6||b?.active||g.sudden)a.route=null
   else if(!(a.memory?.until>g.time))goal=a.route
 }
 const next=steer(g.map,p,goal)
 const yaw=Math.atan2(next.x-p.x,p.z-next.z)
 const r=a.escape>g.time?(a.stuck%2?1:-1):spacing(g,p,yaw)
 const free=!blocked(g.map,p.x+Math.cos(yaw)*r*.45,p.z+Math.sin(yaw)*r*.45)
 return {yaw,pitch:0,f:1,r:free?r:0,reload:p.ammo<Math.min(6,weapons[p.weapon].mag/2)}
}
function spacing(g,p,yaw){
 let lateral=0
 for(const q of g.players){
   if(q===p||q.team!==p.team||!q.hp||dist(p,q)>1.28)continue
   const side=(p.x-q.x)*Math.cos(yaw)+(p.z-q.z)*Math.sin(yaw)
   lateral+=.46*Math.sign(side||p.id-q.id)
 }
 return Math.max(-.75,Math.min(.75,lateral))
}
