import {bodyPresent} from './life.js'
import {clear} from './utility.js'

// These three versions never include a player's personal impacts or pickups.
// Reuse them only within one immutable snapshot. Visibility is per observer.
function variants(p){
  const {impact,pickup,boostUntil,inventory,found,...ally}=p
  const {id,team,name,bot,kills,deaths,assists,points,damage,goals,botKills,ping,off}=p
  const score={id,team,name,bot,kills,deaths,assists,points,damage,goals,botKills,ping,off,deathAt:p.deathAt,alive:!!p.hp}
  const seen={...score,style:p.style,glove:p.glove,paint:p.paint,weapon:p.weapon,x:p.x,y:p.y,z:p.z,floor:p.floor,yaw:p.yaw,vx:p.vx,vz:p.vz,pitch:p.pitch,aim:p.aim,reload:!!p.reload,moving:p.moving,crouch:p.crouch,flash:p.flash,swing:p.swing,hurt:p.hurt,seen:true}
  const body=p.hp?null:{...score,x:p.x,z:p.z,yaw:p.yaw,style:p.style,floor:p.floor,glove:p.glove,paint:p.paint,weapon:p.weapon}
  return {ally,score,seen,body}
}

export function perspectives(g,source=g.snapshot()){
  const rows=source.players.map(variants)
  const supplies=[0,1].map(team=>source.pickups.filter(item=>item.team===team))
  return m=>{
    const me=g.players[m.id]
    const eye=!m.late&&me.hp?me:g.players.find(p=>p.team===me.team&&p.hp&&!p.off)
    const drops=source.drops.filter(d=>eye&&clear(g,eye,d))
    const players=source.players.map((p,i)=>{
      if(p.team===me.team)return p.id===m.id&&!m.late?p:rows[i].ally
      if(eye&&bodyPresent(p,source.step)&&clear(g,eye,{x:p.x,z:p.z,y:(p.floor||0)-1.34}))return rows[i].body
      return p.hp&&eye&&clear(g,eye,p)?rows[i].seen:rows[i].score
    })
    return {...source,observer:m.late,drops,pickups:supplies[me.team],players}
  }
}

export function perspective(g,m,source){
  return perspectives(g,source)(m)
}
