import {sectors,sector} from './maps.js'
export const commands=['Cubrime','Reagrupar','Necesito ayuda','Al objetivo']
export function call(room,s,index,now,deliver){
 const g=room.game
 if(!g||g.phase!=='live'||s.late||!Number.isInteger(index)||!commands[index]||now<(s.nextCall||0))return
 s.nextCall=now+1800
 const p=g.players[s.id]
 const where=sectors[room.map][sector(index===3&&g.beacon?g.beacon.x:p.x)]
 const data={type:'radio',uid:s.uid,text:(p.hp?'':'Observador · ')+p.name+' · '+commands[index]+' / '+where}
 for(const x of room.members.values()){
   const q=g.players[x.id]
   if(!x.late&&q.team===p.team&&!!q.hp===!!p.hp)deliver(x,data)
 }
}
