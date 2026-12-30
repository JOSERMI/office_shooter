const fields=['kills','assists','deaths','damage','goals','points']
const row=({team,name,bot,...p})=>({team,name,bot,...Object.fromEntries(fields.map(k=>[k,p[k]]))})

// Copy counters before the seat changes hands. Even repeated substitutions
// have a fixed cost per match. Excess departures are grouped by team.
export class Results {
  departures=[]
  retire(p){
    if(p.off||!fields.some(k=>p[k]))return
    if(this.departures.length<16)return this.departures.push(row(p))
    let group=this.departures.find(q=>q.group&&q.team===p.team)
    if(!group){
      group={...row(p),name:'Otros relevos',group:true,bot:false}
      this.departures.push(group)
    }else for(const k of fields)group[k]+=p[k]
  }
  finish(g){
    if(this.departures.length)g.departures=this.departures.slice()
    this.departures=[]
  }
}
