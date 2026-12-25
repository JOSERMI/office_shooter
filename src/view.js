import {clear} from './utility.js'

// The scoreboard is public. Transform, vitals and loadout are private.
export function perspective(g,m,source=g.snapshot()) {
  const me=g.players[m.id]
  const eye=(!m.late&&me.hp?me:g.players.find(p=>p.team===me.team&&p.hp&&!p.off))
  const snapshot={...source}
  snapshot.observer=m.late
  snapshot.drops=snapshot.drops.filter(d=>eye&&clear(g,eye,d))
  snapshot.players=snapshot.players.map(p=>{
    if(p.team===me.team){
      if(p.id!==m.id||m.late){const {balance,receipt,spent,impact,...ally}=p;return ally}
      return p
    }
    const {id,team,name,bot,kills,deaths,assists,points,damage,goals,botKills,ping,off}=p
    const score={id,team,name,bot,kills,deaths,assists,points,damage,goals,botKills,ping,off,alive:!!p.hp}
    if(!p.hp||!eye||!clear(g,eye,p))return score
    return {...score,style:p.style,glove:p.glove,paint:p.paint,weapon:p.weapon,x:p.x,y:p.y,z:p.z,yaw:p.yaw,vx:p.vx,vz:p.vz,pitch:p.pitch,aim:p.aim,reload:!!p.reload,moving:p.moving,crouch:p.crouch,flash:p.flash,seen:true}
  })
  return snapshot
}
