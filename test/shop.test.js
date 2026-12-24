import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {order} from '../src/shop.js'
test('pedido único, reserva, preparación y tope de saldo',()=>{
  const r=new Room('test',{market:true})
  const s=r.join('Leo');s.ready=true;r.start()
  const p=r.game.players[0]
  assert.equal(p.weapon,0)
  assert.ok(order(r.game,p,4,1));assert.equal(p.balance,100)
  assert.ok(!order(r.game,p,1,1))
  s.ticket='a';r.reserve(s,0);r.resume('a',22);assert.equal(p.weapon,4);assert.equal(p.balance,100)
  r.game.phase='live';assert.ok(!order(r.game,p,2,2))
  for(let i=0;i<5;i++)r.game.spawn()
  assert.equal(p.balance,1800)
  const q=new Room('Q');q.join('Ana').ready=true;q.start()
  assert.ok(order(q.game,q.game.players[0],1,1));assert.equal(q.game.players[0].weapon,1)
})
