import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
import {distribution,report} from './report.js'
import {readFileSync} from 'node:fs'

const version=JSON.parse(readFileSync('package.json')).version
const routesOnly=process.argv.includes('--routes')
const {maps}=routesOnly?{maps:[]}:JSON.parse(readFileSync('reports/'+version+'-capacity.json'))
const groups=[]
for(const size of [3,4,5])for(const map of [0,1]){
  const rounds=[],cpu=process.cpuUsage()
  let ticks=0
  for(let i=0;i<12;i++){
    const g=new Game(map,80+i,false,!!(i%2),size)
    g.skill=1
    if(i%4>1){g.score=[2,1];g.spawn()}
    let contact=null
    while(g.phase!=='end'&&g.time<110){
      g.tick()
      ticks++
      if(contact===null&&g.players.some(p=>p.target>=0))contact=g.step/60
    }
    assert.equal(g.phase,'end')
    rounds.push({seed:80+i,mode:g.mode?'baliza':'eliminación',contact,side:g.sides[0],
      winner:g.winner,reason:g.reason,seconds:g.time,stalls:g.players.reduce((n,p)=>n+(p.ai?.stuck||0),0)})
  }
  const {user,system}=process.cpuUsage(cpu)
  const count=2*size
  const net=maps.find(m=>m.players===count&&m.map===map)
  if(!routesOnly)assert.ok(net&&net.snapshotsPerSecond>17)
  const area=new Game(map).map
  const totalArea=area.width*area.depth
  const bytes=net?.downstreamKBpsPlayer
  groups.push({map:area.name,players:count,areaM2:totalArea,grossM2PerSeat:totalArea/count,
    simulationCPUPercentOneCore:(user+system)*60/(ticks*10000),ticks,
    contactSeconds:distribution(rounds.map(r=>r.contact).filter(Number.isFinite)),
    stallsPerSeatPerRound:rounds.reduce((n,r)=>n+r.stalls,0)/(count*rounds.length),
    draws:rounds.filter(r=>r.winner<0).length,downstreamKBpsPlayer:bytes,under50:net?bytes<50:undefined,rounds})
}
report(routesOnly?'routes':'capacity-bots',{method:'12 rondas de bots por grupo, semillas 80 a 91, dos lados y dos modos. CPU de simulación sin sockets.',
  groups})
console.table(groups.map(({map,players,grossM2PerSeat,simulationCPUPercentOneCore,stallsPerSeatPerRound,draws,under50})=>
  ({map,players,grossM2PerSeat,simulationCPUPercentOneCore,stallsPerSeatPerRound,draws,under50})))
