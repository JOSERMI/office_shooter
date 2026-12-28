export const columns=['Player','Kills','Deaths','Assists','Damage','Objectives','Points','Ping (ms)']
const unit=(count,noun)=>' '+noun+(count===1?'':'s')

export function standings(g,me){
  const final=g.phase==='match'
  const roster=final&&g.departures?[...g.players,...g.departures]:g.players
  const teams=g.teams.map((name,i)=>{
    const players=roster.filter(p=>p.team===i&&!p.off).sort((a,b)=>b.points-a.points||a.id-b.id)
    const alive=players.filter(p=>p.alive??(p.hp>0)).length
    return {name,alive,kills:players.reduce((n,p)=>n+p.kills,0),side:g.sides[i]?'Norte':'Sur',score:g.score[i],players}
  })
  const best=teams.flatMap(t=>t.players).sort((a,b)=>b.points-a.points)[0]
  const rows=teams.map((t,i)=>({
    label:(i?'◆ ':'▲ ')+t.name+'  ·  '+t.score+unit(t.score,g.minutes?'Kill':'Round')+
      (final?(g.minutes?'':'  /  '+t.kills+unit(t.kills,'Kill')):'  /  '+(g.minutes?'':t.side+'  ·  ')+t.alive+' en pie'),
    values:t.players.map(p=>[
      p.name+(p.bot?' · BOT':p.id===me&&!g.observer?' · VOS':''),
      p.kills,p.deaths,p.assists,p.damage,p.goals,p.points,p.bot||p.id==null?'—':p.ping??0
    ])
  }))
  return {rows,best:best?.points?best.name+'  ·  '+best.points+' pts':'Sin contribuciones'}
}
export function scoreboard(el,g,me){
  const data=standings(g,me),key=JSON.stringify(data)
  if(el.dataset.key===key)return
  el.dataset.key=key
  const table=document.createElement('table')
  const add=(values,css)=>{
    const tr=table.insertRow()
    tr.className=css
    for(const v of values) {
      const td=tr.insertCell()
      td.textContent=v
      if(values.length===1)td.colSpan=8
    }
  }
  add(columns,'labels')
  data.rows.forEach(({label,values},i)=>{
    add([label],i?'redRow':'blueRow')
    for(const row of values)add(row,'scoreRow')
  })
  if(g.phase==='match')add(['Destacado  ·  '+data.best],'starRow')
  el.replaceChildren(table)
}
