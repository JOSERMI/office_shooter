export const station=(map,round)=>({x:0,z:map.name==='Dársena'?4.3:3.4,...map.station,attack:(round-1)%2,active:false,progress:0,user:-1})
export function resolve(g,alive){
  const b=g.beacon,t=b.active?1-b.attack:b.attack
  const p=g.players.find(p=>p.team===t&&p.hp&&p.u.use&&Math.hypot(p.x-b.x,p.z-b.z)<=1.55)
  b.progress=p?(b.user===p.id?b.progress+1:1):0
  b.user=p?.id??-1
  const result=(winner,reason,id)=>{
    if(id>=0)g.objective(g.players[id],'baliza')
    return {winner,reason}
  }
  // A completed hold wins a tie with the clock on this step.
  if(b.progress>=(b.active?180:120)){
    if(b.active)return result(t,'Baliza detenida',p.id)
    b.active=true;b.by=p.id;b.user=-1;b.progress=0;g.left=25
    g.emit?.('active',{team:t})
  }
  if(!alive[1-b.attack])return result(b.attack,'Defensa eliminada',b.active?b.by:-1)
  if(b.active)return g.left<=0?result(b.attack,'Baliza completada',b.by):null
  if(!alive[b.attack]||g.left<=0)return result(1-b.attack,'Baliza protegida',-1)
  return null
}
