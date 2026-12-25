import assert from 'node:assert/strict'
import test from 'node:test'
import {assignment,think} from '../src/bots.js'
import {Game} from '../src/sim.js'
import {blocked} from '../src/maps.js'

for(const id of [0,1])test('flancos independientes sin conocimiento de rivales ocultos · '+id,()=>{
 const g=new Game(id,110,false,true,5)
 for(const team of [0,1]){
   const roles=g.players.filter(p=>p.team===team).map(p=>assignment(g,p))
   assert.equal(new Set(roles.map(a=>a.role)).size,5)
   assert.equal(roles[3].route.x,-roles[4].route.x)
   for(const {route} of roles.slice(3))assert.ok(!blocked(g.map,route.x,route.z))
 }
 const p=g.players[0],a=think(g,p)
 g.players[5].x+=.2
 assert.deepEqual(think(g,p),a)
 g.phase='live';g.left=75
 for(let n=0;n<600;n++)g.tick()
 for(const q of g.players)assert.ok(!blocked(g.map,q.x,q.z))
})
