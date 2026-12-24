import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,supply,damage} from '../src/arsenal.js'
for(const w of arms)test(w.name+' · inventario, cadencia y protección',()=>{
  assert.deepEqual(supply(w.id),{id:w.id,ammo:w.mag,reserve:w.stock})
  assert.ok(w.interval>=.07&&w.reload>w.interval&&w.stock>=w.mag)
  const hit=(zone,v=0)=>damage(w,zone,3,v)
  assert.ok(hit('head')>hit('body')&&hit('legs')<hit('body'))
  assert.ok(hit('body')>hit('body',1)&&hit('body',1)>hit('body',2))
  assert.ok(damage(w,'body',w.range+12)<w.power)
})
