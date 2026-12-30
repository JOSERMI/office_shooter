import {columns} from './board.js'
import {exportMatches} from './results.js'

const $=id=>document.getElementById(id)
const time=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export function sessionPanel(send){
  const box=$('session'),list=$('matchList')
  let matches=[]
  function reset(){
    matches=[]
    box.open=false
    list.replaceChildren()
    $('exportResults').hidden=true
    $('clearResults').disabled=true
    $('exportNames').checked=false
    $('confirmClear').hidden=true
  }
  box.ontoggle=()=>{
    if(box.open)send('results')
    else reset()
  }
  $('clearResults').onclick=()=>{$('confirmClear').hidden=false}
  $('cancelClear').onclick=()=>{$('confirmClear').hidden=true}
  $('doClear').onclick=()=>send('clearResults')
  $('saveResults').onclick=()=>{
    if(!matches.length||$('exportResults').hidden)return
    const rows=exportMatches(matches,$('exportNames').checked)
    const a=document.createElement('a')
    a.download='Cero-Tickets-sesion.json'
    a.href=URL.createObjectURL(new Blob([JSON.stringify(rows,null,2)],{type:'application/json'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),2000)
  }
  function show(data){
    if(!box.open||box.hidden)return
    matches=data.matches
    $('confirmClear').hidden=true
    $('clearResults').disabled=!matches.length
    $('exportResults').hidden=!data.allowExport||!matches.length
    $('exportNames').checked=false
    list.replaceChildren()
    if(!matches.length)list.textContent='Todavía no hay resultados guardados.'
    for(const m of matches){
      const details=document.createElement('details'),summary=document.createElement('summary')
      summary.textContent='#'+m.match+' · '+m.map+' / '+m.mode+' · '+time(m.seconds)+' · '+
        m.teams[0]+' '+m.score.join(' – ')+' '+m.teams[1]
      const table=document.createElement('table')
      const add=(cells,style)=>{
        const tr=table.insertRow()
        tr.className=style
        for(const value of cells)tr.insertCell().textContent=value
      }
      add(columns.slice(0,-1),'labels')
      for(const p of m.players)add([(p.team?'◆ ':'▲ ')+p.name+(p.bot?' · BOT':''),p.kills,
        p.deaths,p.assists,p.damage,p.goals,p.points],p.team?'redRow':'blueRow')
      details.append(summary,table)
      list.append(details)
    }
  }
  return {show,reset}
}
