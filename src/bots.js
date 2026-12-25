import {eye,navigation} from './maps.js'
import {clear} from './utility.js'
const dist=(p,q)=>Math.hypot(q.x-p.x,q.z-p.z)
export function think(g,p){
 const b=g.beacon,role=p.id%g.stride%3
 const a=p.ai??={x:p.x,z:p.z,last:g.time,stuck:0,lane:(p.id+g.seed)%3}
 const noise=g.decoys.find(d=>dist(p,d)<12)||g.players.find(q=>q.team!==p.team&&q.flash&&dist(p,q)<15)
 if(noise)a.memory={x:Math.round(noise.x/3)*3,z:Math.round(noise.z/3)*3,until:g.time+1}
 const seen=g.players.filter(q=>q.hp&&q.team!==p.team&&clear(g,p,q)).sort((a,b)=>dist(p,a)-dist(p,b))[0]
 const use=b&&dist(p,b)<1.43&&((p.team===b.attack)!==b.active)
 if(use)return {use:true}
 if(seen){
   a.memory={x:seen.x,z:seen.z,until:g.time+2}
   if(p.target!==seen.id){
     p.target=seen.id;p.ready=g.time+[1.1,.68,.32][g.skill]+((g.seed+p.id*31+g.step)%21)/60
   }
   return {yaw:Math.atan2(seen.x-p.x,p.z-seen.z),pitch:Math.atan2(eye(seen)-eye(p),dist(p,seen)),fire:g.time>p.ready,r:Math.sin(g.time*2+p.id)*.36}
 }
 p.target=-1
 if(g.time-a.last>1.5){
   if(dist(p,a)<.32){a.stuck++;a.escape=g.time+.65;a.lane=(a.lane+1)%3}
   Object.assign(a,{x:p.x,z:p.z,last:g.time})
 }
 const side=g.sides[p.team]
 const lead=g.players[p.team*g.stride]
 let goal=g.map.spawns[(1-side)*3+(a.lane+Math.floor(g.time/8))%3]
 if(a.memory?.until>g.time)goal=a.memory
 else if(role===1&&lead.hp&&dist(p,lead)>3)goal=lead
 if(g.sudden)goal={x:0,z:3}
 if(b&&(role===0||b.active||!lead.hp||g.left<45))goal=b
 const next=navigation(g.map)(p,goal)||goal
 return {yaw:Math.atan2(next.x-p.x,p.z-next.z),pitch:0,f:1,r:a.escape>g.time?1:0,reload:p.ammo<6}
}
