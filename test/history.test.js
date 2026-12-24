import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
test('blanco móvil, límite, conexión y ronda',()=>{
  const g=new Game(),p=g.players[0],q=g.players[3]
  p.bot=false;p.z=7;q.z=4
  g.step=100;g.record();q.x=3
  p.u={tick:100}
  g.step=106
  assert.equal(g.trace(p).victim,q)
  g.step=107;assert.equal(g.trace(p),null)
  g.step=99;assert.equal(g.trace(p),null)
  g.step=103;q.uid='nuevo';assert.equal(g.trace(p),null)
  g.spawn();assert.equal(g.history.length,0)
})
