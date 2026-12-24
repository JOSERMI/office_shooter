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

import {Game} from '../src/sim.js'
import {cycle,equip,spreadFor} from '../src/arsenal.js'
test('100 dispersiones repetibles, cambio durante recarga y bloqueo',()=>{
  const a=new Game(),b=new Game()
  for(let i=0;i<100;i++){
    for(const g of [a,b]){g.players[0].serial=i;g.players[0].bot=false}
    assert.deepEqual(spreadFor(a.players[0],a.seed,0),spreadFor(b.players[0],b.seed,0))
  }
  const p=a.players[0]
  p.ammo=9;p.reload=.01;p.u={switchGun:true,fire:true}
  assert.equal(cycle(p,[],1/60),false);assert.equal(p.spare.ammo,9)
  assert.equal(p.weapon,0);assert.equal(cycle(p,[],1/60),false)
  for(const w of arms){
    equip(p,w.id);p.u={fire:true}
    let n=0
    for(let j=0;j<60;j++)if(cycle(p,[],1/60)){a.shoot(p,null);n++}
    assert.equal(n,w.mode==='auto'?8:w.mode==='semi'?1:3)
  }
})
