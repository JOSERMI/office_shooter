import test from 'node:test'
import assert from 'node:assert/strict'
import {Room,closingSeconds} from '../src/room.js'
import {styles} from '../src/skin.js'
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
test('espera en la sala, lanza quien la creó y al terminar vuelve a la espera',()=>{
  const r=new Room('R',{size:2,minutes:1}),seen=[]
  r.broadcast=()=>seen.push([r.match,r.game?.phase??'lobby'])
  const a=r.join('Tano'),b=r.join('Luna')
  for(let i=0;i<9;i++)r.tick(i*60000)
  assert.equal(r.game,null,'nadie la lanzó')
  assert.throws(()=>r.launch(b),/quien creó/)
  assert.throws(()=>r.setup(b,{map:1}),/quien creó/)
  r.setup(a,{minutes:5});r.launch(a)
  assert.equal(r.match,1);assert.equal(r.game.phase,'ready');assert.equal(r.game.minutes,5)
  assert.throws(()=>r.setup(a,{map:1}),/final/);assert.throws(()=>r.launch(a),/en curso/)
  const g=r.game
  g.phase='live';g.players[0].kills=3;g.step=5*3600-1
  r.tick(1000)
  assert.equal(g.phase,'match')
  assert.throws(()=>r.change(b,0),/final/)
  // Everybody has the result by the time the room opens again.
  r.tick(1000+closingSeconds*1000-1);assert.equal(r.game,g)
  r.tick(1000+closingSeconds*1000);assert.equal(r.game,null)
  assert.deepEqual(seen,[[1,'match'],[1,'lobby']])
  r.change(b,0);r.launch(a)
  assert.equal(r.match,2);assert.equal(r.game.players[0].kills,0)
  assert.equal(r.game.players[b.id].name,'Luna')
})
test('sin bots no se lanza hasta que haya una persona de cada lado',()=>{
  for(const size of [1,2,3]){
    const r=new Room('R',{size,fill:false,minutes:5}),a=r.join('Primera')
    assert.equal(r.info().playable,false);assert.throws(()=>r.launch(a),/cada lado/)
    const b=r.join('Segunda')
    assert.ok(r.info().playable);r.launch(a)
    assert.equal(r.game.players.filter(p=>p.hp).length,2)
    r.game.phase='live';r.game.step=5*3600-1;r.tick(3)
    r.disconnect(b)
    r.tick(3+closingSeconds*1000)
    assert.equal(r.game,null);assert.throws(()=>r.launch(a),/cada lado/)
  }
})
test('si se va quien creó la sala, sigue quien lleva más tiempo y está conectado',()=>{
  const r=new Room('R',{size:3}),[a,b,c]=['Ana','Beto','Cata'].map(n=>r.join(n))
  assert.equal(r.owner,a.uid)
  // Changing sides does not cost anyone their place in line.
  r.change(b,0);r.reserve(b,0)
  r.reserve(a,0);assert.equal(r.owner,a.uid,'una reconexión no quita el rol')
  r.restore(a);assert.equal(r.owner,a.uid)
  r.disconnect(a);assert.equal(r.owner,c.uid)
  r.restore(b);r.disconnect(c);assert.equal(r.owner,b.uid)
  r.disconnect(b);assert.equal(r.owner,null)
  assert.equal(r.join('Dora').uid,r.owner)
})
test('los ajustes se cambian de a uno, y achicar el formato no deja a nadie afuera',()=>{
  const r=new Room('R',{size:5,map:1,minutes:5,teams:['Sur','Norte']})
  const people=Array.from({length:5},(_,i)=>r.join('Nro '+i,-1,styles[i].kit)),[a]=people
  for(const m of people.slice(1))if(r.team(m.id))r.change(m,0)
  assert.equal(people.filter(m=>r.team(m.id)===0).length,5)
  const before=r.info()
  r.setup(a,{skill:2,map:9,size:'x',fill:'no',beacon:1})
  assert.deepEqual({...r.info(),skill:1},before,'lo que no vale no cambia nada')
  assert.throws(()=>r.setup(a,{minutes:6}),/Duración/)
  assert.throws(()=>r.setup(a,{size:2}),/5 personas/)
  r.setup(a,{size:3})
  assert.deepEqual([0,1].map(t=>people.filter(m=>r.team(m.id)===t).length),[3,2])
  assert.equal(new Set(people.map(m=>m.id)).size,5)
  assert.ok(people.every(m=>r.members.get(m.id)===m&&r.seats.includes(m.id)))
  assert.deepEqual([r.map,r.minutes,...r.teams],[1,5,'Sur','Norte'])
  // Standard outfits are only lent while the setting is on.
  r.setup(a,{standard:true});assert.ok(people.every(m=>m.skin.style===0))
  r.setup(a,{standard:false});assert.deepEqual(people.map(m=>m.skin.style),[0,1,2,3,4])
  r.setup(a,{minutes:0,beacon:true});assert.ok(r.beacon)
  r.setup(a,{minutes:7});assert.ok(!r.beacon)
  r.launch(a);assert.equal(r.game.players.length,6)
})
test('quien llega en los últimos segundos no recibe un resultado ajeno',()=>{
  const r=new Room('R',{size:2,minutes:1}),a=r.join('Ana')
  r.launch(a);r.game.phase='live';r.game.step=3599;r.tick(1)
  const b=r.join('Beto')
  assert.equal(b.missed,r.match);assert.equal(b.late,false);assert.equal(a.missed,undefined)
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
