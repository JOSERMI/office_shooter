import test from 'node:test'
import assert from 'node:assert/strict'
import {clear,utility} from '../src/utility.js'
import {perspective} from '../src/view.js'
import {Game} from '../src/sim.js'
test('humo común, inventario y duración de destello',()=>{
 const g=new Game(),a=g.players[0],b=g.players[3]
 a.z=12;b.z=4;g.phase='live';g.left=30
 assert.ok(clear(g,a,b));utility(g,a,1);utility(g,a,1)
 assert.equal(g.clouds.length,1)
 for(const id of [0,3])assert.ok(!('x' in perspective(g,{id}).players[3-id]))
 g.time=10;g.tick();assert.ok(clear(g,a,b))
 utility(g,a,2);assert.ok(b.blind>0)
 utility(g,a,3);assert.equal(g.decoys.length,1)
})
