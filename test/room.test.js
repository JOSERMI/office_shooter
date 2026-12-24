import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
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
