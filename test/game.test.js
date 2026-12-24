import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {Game,DT,MAG,move,hitTest,input} from '../src/sim.js'
import {maps,blocked,navigation,visible} from '../src/maps.js'
import {lobby} from '../server.js'

for(const m of maps) {
  test(m.name+' · spawns válidos, sin tiro directo y conectados',()=>{
    const next=navigation(m)
    for(const p of m.spawns) {
      assert.equal(blocked(m,p.x,p.z),false)
      for(const q of m.spawns) {
        if(q.z===p.z)continue
        assert.equal(visible(m,p,q),false,'línea directa '+JSON.stringify([p,q]))
        let at=p
        for(let i=0;i<100&&at!==q;i++) {
          at=next(at,q)
          assert.ok(at)
          assert.equal(blocked(m,at.x,at.z),false)
        }
        assert.equal(at,q)
      }
    }
  })
  test(m.name+' · el movimiento no puede atravesar el centro',()=>{
    const p={...m.spawns[0]}
    for(let i=0;i<600;i++)move(m,p,{f:1},DT)
    assert.ok(p.z>0&&p.z<m.depth/2-2)
    assert.equal(blocked(m,p.x,p.z),false)
  })
}
test('La primera cobertura y los compañeros bloquean el tiro. El impacto alto se distingue.',()=>{
  const p={x:0,z:7,team:0,hp:100},v={x:0,z:3,team:1,hp:100}
  const fire=angle=>hitTest(maps[0],[p,v],p,0,angle)
  assert.equal(fire(0).victim,v)
  assert.equal(fire(0).head,false)
  assert.equal(fire(.05).head,true)
  assert.equal(fire(.42),null)
  v.team=0;assert.equal(fire(0),null)
  v.team=1;v.z=-4;assert.equal(fire(0),null)
})
test('Cadencia, recarga y reserva',()=>{
  const g=new Game(),p=g.players[g.join('A')]
  g.phase='live';g.left=75;p.u={fire:true}
  for(let i=0;i<6;i++)g.tick()
  assert.equal(p.ammo,MAG-1)
  p.u={reload:true}
  for(let i=0;i<100;i++)g.tick()
  assert.equal(p.ammo,MAG);assert.equal(p.reserve,MAG*3-1)
})
test('Victoria por eliminación, empate por tiempo y reinicio de partida',()=>{
  const g=new Game()
  g.phase='live';g.left=0;g.tick()
  assert.equal(g.winner,-1)
  g.spawn();g.phase='live';g.score[0]=3
  for(const p of g.players.slice(3))p.hp=0
  g.tick()
  assert.equal(g.phase,'match')
  assert.equal(g.score[0],4)
  for(let i=0;i<370;i++)g.tick()
  assert.equal(g.phase,'ready')
  assert.equal(g.round,1);assert.deepEqual(g.score,[0,0])
})
test('Seis plazas balanceadas y vuelta del bot tras salir',()=>{
  const g=new Game()
  assert.deepEqual(Array.from({length:7},(_,i)=>g.join('P'+i)),[0,3,1,4,2,5,-1])
  g.leave(4);assert.ok(g.players[4].bot);assert.equal(g.join('Ana'),4)
})
test('El protocolo solo admite controles numéricos acotados',()=>{
  assert.deepEqual(input({hp:500}),{})
  assert.deepEqual(input([1,1,Infinity,0,0,0,0]),{})
  const u=input([300,0,0,100,1,0,0])
  assert.equal(u.f,1);assert.equal(u.pitch,1.3);assert.equal(u.fire,true)
})
test('HTTP y WebSocket · aislamiento de arenas, límite y validación del origen',async t=>{
  const server=lobby().listen(0,'127.0.0.1')
  await once(server,'listening')
  const host='127.0.0.1:'+server.address().port
  const clients=[]
  t.after(()=>{for(const c of clients)c.terminate();server.close()})
  assert.equal((await fetch('http://'+host+'/server.js')).status,404)
  const connect=(map,origin='http://'+host)=>{
    const c=new WebSocket('ws://'+host+'/play/'+map,{origin})
    clients.push(c);return c
  }
  const bad=connect(0,'http://example.org')
  await once(bad,'error')
  for(let i=0;i<6;i++) {
    const c=connect(0)
    const [first]=await once(c,'message')
    assert.equal(JSON.parse(first).id,[0,3,1,4,2,5][i])
  }
  const [code]=await once(connect(0),'close')
  assert.equal(code,4001)
  const [first]=await once(connect(1),'message')
  assert.equal(JSON.parse(first).id,0)
})
