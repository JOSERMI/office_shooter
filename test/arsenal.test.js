import test from 'node:test'
import assert from 'node:assert/strict'
import {arms,supply,damage} from '../src/arsenal.js'
for(const w of arms)test(w.name+' · inventario, cadencia y daño',()=>{
  assert.deepEqual(supply(w.id),{id:w.id,ammo:w.mag,reserve:w.stock})
  assert.ok(w.interval>=.07&&w.reload>w.interval&&w.stock>=w.mag)
  const hit=zone=>damage(w,zone,3)
  assert.ok(hit('head')>hit('body')&&hit('legs')<hit('body'))
  assert.ok(damage(w,'body',w.range+12)<w.power)
})

import {Game} from '../src/sim.js'
import {cycle,equip,spreadFor,draw,primaries} from '../src/arsenal.js'
test('100 dispersiones repetibles, cambio durante recarga y bloqueo',()=>{
  const a=new Game(),b=new Game()
  for(let i=0;i<100;i++){
    for(const g of [a,b]){g.players[0].serial=i;g.players[0].bot=false}
    assert.deepEqual(spreadFor(a.players[0],a.seed,0),spreadFor(b.players[0],b.seed,0))
  }
  const p=a.players[0]
  equip(p,2);p.ammo=9;p.reload=.01;p.u={switchGun:true,fire:true}
  assert.equal(cycle(p,[],1/60),false);assert.equal(p.spare.ammo,9)
  assert.equal(p.weapon,0);assert.equal(cycle(p,[],1/60),false)
  for(const w of arms){
    equip(p,w.id);p.u={fire:true}
    let n=0
    for(let j=0;j<60;j++)if(cycle(p,[],1/60)){a.shoot(p,null);n++}
    assert.equal(n,w.mode==='auto'?8:w.mode==='semi'?1:3)
  }
})

test('sorteo repetible y parejo: las cuatro armas largas, nunca dos veces la misma seguida',()=>{
  const seen=[0,0,0,0,0]
  for(const id of [0,4,9]){
    let last
    for(let deal=0;deal<4000;deal++){
      const gun=draw(771+id,id,deal,last)
      assert.equal(gun,draw(771+id,id,deal,last))
      assert.ok(primaries.includes(gun));assert.notEqual(gun,last)
      seen[gun]++;last=gun
    }
  }
  assert.equal(seen[0],0)
  for(const id of primaries)assert.ok(Math.abs(seen[id]/12000-.25)<.02,seen.join())
})
test('cada ronda reparte de nuevo, Bruma queda de secundaria y los bots también sortean',()=>{
  const g=new Game(0,5,false,5),before=g.players.map(p=>p.weapon)
  assert.ok(new Set(before).size>2)
  g.spawn()
  for(const [i,p] of g.players.entries()){
    assert.notEqual(p.weapon,before[i]);assert.equal(p.spare.id,0)
  }
  // What each one was dealt stays on the server.
  assert.ok(!JSON.stringify(g.snapshot()).includes('dealt'))
})
