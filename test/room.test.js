import test from 'node:test'
import assert from 'node:assert/strict'
import {Room,restSeconds} from '../src/room.js'
test('al vencer en combate se invalida el ticket y la plaza se libera en el descanso',()=>{
  const r=new Room('R',{size:1,fill:false})
  const a=r.join('Jose'),b=r.join('Luna')
  r.start()
  b.ticket='ticket';r.reserve(b,100)
  r.game.phase='live';r.tick(30101)
  assert.throws(()=>r.resume('ticket',30102))
  assert.throws(()=>r.join('Reemplazo'))
  assert.equal(r.game.players[b.id].bot,false)
  r.game.left=0;r.tick(30103);r.tick(30104)
  assert.equal(r.join('Reemplazo').id,b.id)
})
test('alta tardía en rondas, séptima plaza y equipos parejos cuando alguien se va',()=>{
  const a=new Room('A')
  const x=a.join('José'),y=a.join('José')
  assert.equal(y.name,'José 2');assert.equal(a.team(y.id),1)
  a.start()
  a.game.score[0]=2
  const late=a.join('Otro')
  assert.ok(late.late)
  assert.ok(a.game.players[late.id].bot)
  for(let i=0;i<3;i++)a.join('Ana')
  assert.throws(()=>a.join('Séptimo'),/completa/)
  assert.deepEqual(a.game.score,[2,0])
  a.game.phase='end';a.game.left=0;a.tick(Date.now())
  assert.ok(!late.late)
  assert.equal(a.game.players[late.id].name,'Otro')
  // Two leave the same side. The next two arrivals fill that side back.
  const right=[...a.members.values()].filter(m=>a.team(m.id)===1)
  for(const m of right.slice(1))a.disconnect(m)
  for(let i=0;i<2;i++)assert.equal(a.team(a.join('Nueva').id),1)
})
test('arranca sola con la primera persona y encadena partidas tras el descanso',()=>{
  const r=new Room('R',{size:2,minutes:1})
  assert.equal(r.info().phase,'lobby')
  const seen=[]
  r.broadcast=()=>seen.push([r.match,r.game?.phase??'lobby',r.info().nextIn])
  r.tick(0);assert.equal(r.game,null)
  r.join('Tano');r.tick(1)
  assert.equal(r.match,1);assert.equal(r.game.phase,'ready')
  const g=r.game
  g.phase='live';g.players[0].kills=3;g.step=3599
  r.tick(1000)
  assert.equal(g.phase,'match')
  assert.deepEqual(seen.at(-1),[1,'match',restSeconds])
  r.tick(1000+restSeconds*1000-1);assert.equal(r.game,g)
  r.tick(1000+restSeconds*1000)
  assert.equal(r.match,2);assert.notEqual(r.game,g)
  assert.equal(r.game.players[0].name,'Tano');assert.equal(r.game.players[0].kills,0)
})
test('sin bots espera a que haya alguien de cada lado y vuelve a esperar si se queda sola',()=>{
  for(const size of [1,2,3]){
    const r=new Room('R',{size,fill:false,minutes:5})
    r.join('Primera');r.tick(1)
    assert.equal(r.game,null);assert.throws(()=>r.start())
    const b=r.join('Segunda');r.tick(2)
    assert.equal(r.game.players.filter(p=>p.hp).length,2)
    r.game.phase='live';r.game.step=5*3600-1;r.tick(3)
    assert.equal(r.game.phase,'match')
    r.disconnect(b)
    r.tick(4+restSeconds*1000)
    assert.equal(r.game,null);assert.equal(r.info().phase,'lobby')
    r.join('Tercera');r.tick(5+restSeconds*1000)
    assert.equal(r.match,2)
  }
})

test('reconectar con 2 a 1, sin vida, no altera ronda, puntos ni reloj',()=>{
  const r=new Room('R')
  const a=r.join('Jose'),b=r.join('Ana')
  r.start()
  const p=r.game.players[b.id]
  r.game.score=[2,1];r.game.left=47;p.hp=0;p.kills=2;p.ammo=7
  b.ticket='clave';r.reserve(b,100)
  assert.throws(()=>r.resume('clave',30101))
  assert.equal(r.resume('clave',101),b)
  assert.deepEqual([p.hp,p.kills,p.ammo,r.game.left,...r.game.score],[0,2,7,47,2,1])
})
