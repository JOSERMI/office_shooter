import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
test('al vencer en combate se invalida el ticket y la plaza se libera en el descanso',()=>{
  const r=new Room('R',{size:1,fill:false})
  const a=r.join('Jose'),b=r.join('Luna')
  a.ready=b.ready=true;r.start()
  b.ticket='ticket';r.reserve(b,100)
  r.game.phase='live';r.tick(30101)
  assert.throws(()=>r.resume('ticket',30102))
  assert.throws(()=>r.join('Reemplazo'))
  assert.equal(r.game.players[b.id].bot,false)
  r.game.left=0;r.tick(30103);r.tick(30104)
  assert.equal(r.join('Reemplazo').id,b.id)
})
test('dos salas en el mismo mapa, nombres, listo, séptima plaza y alta tardía',()=>{
  const a=new Room('A'),b=new Room('B')
  const x=a.join('José'),y=a.join('José')
  assert.equal(y.name,'José 2')
  assert.throws(()=>a.start())
  x.ready=y.ready=true;a.start()
  a.game.score[0]=2
  const late=a.join('Otro')
  assert.ok(late.late)
  assert.ok(a.game.players[late.id].bot)
  for(let i=0;i<3;i++)a.join('Ana')
  assert.throws(()=>a.join('Séptimo'))
  assert.equal(b.members.size,0)
  assert.deepEqual(a.game.score,[2,0])
  a.game.phase='end';a.game.left=0;a.tick(Date.now())
  assert.ok(!late.late)
  assert.equal(a.game.players[late.id].name,'Otro')
})
test('sin bots se necesitan ambas plantillas',()=>{
  for(const size of [1,2,3]){
    const r=new Room('R',{size,fill:false})
    r.join('Jugador').ready=true
    assert.throws(()=>r.start())
    while(r.members.size<size*2)r.join('Jugador').ready=true
    r.start()
    assert.equal(r.game.players.filter(p=>p.hp).length,size*2)
  }
})

test('reconectar con 2 a 1, sin vida, no altera ronda, puntos ni reloj',()=>{
  const r=new Room('R')
  const a=r.join('Jose'),b=r.join('Ana')
  a.ready=b.ready=true;r.start()
  const p=r.game.players[b.id]
  r.game.score=[2,1];r.game.left=47;p.hp=0;p.kills=2;p.ammo=7
  b.ticket='clave';r.reserve(b,100)
  assert.throws(()=>r.resume('clave',30101))
  assert.equal(r.resume('clave',101),b)
  assert.deepEqual([p.hp,p.kills,p.ammo,r.game.left,...r.game.score],[0,2,7,47,2,1])
})
