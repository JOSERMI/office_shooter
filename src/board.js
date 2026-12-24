export function standings(g,me){
  const teams=g.teams.map((name,i)=>{
    const players=g.players.filter(p=>p.team===i&&!p.off).sort((a,b)=>b.points-a.points||a.id-b.id)
    const alive=players.filter(p=>p.alive??(p.hp>0)).length
    return {name,alive,side:g.sides[i]?'Norte':'Sur',score:g.score[i],players}
  })
  const best=teams.flatMap(t=>t.players).sort((a,b)=>b.points-a.points)[0]
  const rows=teams.map((t,i)=>({
    label:(i?'◆ ':'▲ ')+t.name+'  ·  '+t.score+'  /  '+t.side+'  ·  '+t.alive+' en pie',
    values:t.players.map(p=>[
      p.name+(p.bot?' · BOT':p.id===me&&!g.observer?' · VOS':''),
      p.kills,p.assists,p.deaths,p.damage,p.goals,p.points,p.bot?'—':p.ping??0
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
  add(['JUGADOR','BAJ','ASI','MUE','DAÑO','OBJ','PTS','MS'],'labels')
  data.rows.forEach(({label,values},i)=>{
    add([label],i?'redRow':'blueRow')
    for(const row of values)add(row,'scoreRow')
  })
  if(g.phase==='match')add(['Destacado  ·  '+data.best],'starRow')
  el.replaceChildren(table)
}
