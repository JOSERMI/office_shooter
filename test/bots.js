import {Game} from '../src/sim.js'
import {think} from '../src/bots.js'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const rows=[]
for(let map=0;map<2;map++){
 const g=new Game(map)
 const p=g.players[0],before=think(g,p)
 g.players[3].x+=.25
 assert.deepEqual(think(g,p),before)
 for(let i=0;i<100;i++){
   const beacon=!!(i%2),s=new Game(map,17+i,false,beacon)
   s.skill=i%3
   if(i%4>1){s.score=[2,1];s.spawn()}
   let contact
   while(!['match','end'].includes(s.phase)&&s.step<4700){
     s.tick()
     if(!contact&&s.players.some(q=>q.target>=0))contact=s.step
   }
   assert.equal(s.phase,'end')
   rows.push({map,seed:s.seed,beacon,side:s.sides[0],winner:s.winner,reason:s.reason,contact,
      ticks:s.step,lanes:s.players.map(q=>q.ai?.lane),stuck:s.players.reduce((n,q)=>n+(q.ai?.stuck||0),0)})
 }
}
writeFileSync('reports/bots.json',JSON.stringify(rows)+'\n')
for(const map of [0,1])for(const beacon of [false,true]){
 const sample=rows.filter(r=>r.map===map&&r.beacon===beacon)
 console.log({map,beacon,decided:sample.filter(r=>r.winner>=0).length,stuck:sample.reduce((n,r)=>n+r.stuck,0)})
 assert.ok(sample.some(r=>r.winner>=0))
}

const series=[0,1].flatMap(map=>[0,1].map(side=>{
 const r=rows.filter(x=>x.map===map&&x.side===side)
 const contacts=r.map(x=>x.contact).filter(Number.isFinite)
 return {map,side,rounds:r.length,wins:r.filter(x=>x.winner===0).length,draws:r.filter(x=>x.winner<0).length,
   contactSeconds:contacts.reduce((a,b)=>a+b,0)/contacts.length/60}
}))
writeFileSync('reports/rutas.json',JSON.stringify(series,null,2)+'\n')
