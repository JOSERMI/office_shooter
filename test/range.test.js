import test from 'node:test'
import assert from 'node:assert/strict'
import {Range} from '../src/range.js'
import {arms} from '../src/arsenal.js'
test('cinco armas contra blanco fijo y reinicio de galería',()=>{
  for(const w of arms){
    const g=new Range(w.id)
    assert.equal(g.total,0)
    const p=g.players[0];assert.equal(p.ammo,w.mag)
    p.u={fire:true};g.tick();assert.ok(g.total>0)
    assert.match(g.summary(),/mrad/);assert.deepEqual(g.score,[0,0])
  }
})
