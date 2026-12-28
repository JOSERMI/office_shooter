const fields=['kills','assists','deaths','damage','goals','points']
const row=({team,name,bot,...p})=>({team,name,bot,...Object.fromEntries(fields.map(k=>[k,p[k]]))})

// Copy counters before the seat changes hands. Even repeated substitutions
// have a fixed cost per match. Excess departures are grouped by team.
export class Results {
  constructor(allowExport=false){
    this.allowExport=allowExport===true
    this.matches=[]
    this.departures=[]
  }
  retire(p){
    if(p.off||!fields.some(k=>p[k]))return
    if(this.departures.length<16)return this.departures.push(row(p))
    let group=this.departures.find(q=>q.group&&q.team===p.team)
    if(!group){
      group={...row(p),name:'Otros relevos',group:true,bot:false}
      this.departures.push(group)
    }else for(const k of fields)group[k]+=p[k]
  }
  finish(g,match){
    if(this.departures.length)g.departures=this.departures.slice()
    this.matches.unshift({match,map:g.map.name,mode:g.minutes?'Deathmatch · '+g.minutes+' min':g.beacon?'Baliza':'Eliminación',
      teams:[...g.teams],score:[...g.score],seconds:g.minutes?g.minutes*60:Math.round(g.time),
      players:[...g.players.filter(p=>!p.off).map(row),...this.departures]})
    this.matches.splice(10)
    this.departures=[]
  }
  clear(){
    this.matches=[]
    this.departures=[]
  }
}

export function exportMatches(matches,withNames=false){
  return matches.map(m=>({...m,teams:withNames?m.teams:['Azul','Coral'],
    players:m.players.map((p,i)=>({...p,name:withNames?p.name:p.group?'Relevos':(p.bot?'Bot ':'Puesto ')+(i+1)}))}))
}
