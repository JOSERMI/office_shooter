import {test} from 'node:test'
import assert from 'node:assert/strict'
import {rifles} from './rifles.js'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {Game,DT,MAG,move,hitTest,lineupSeconds} from '../src/sim.js'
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
  const g=rifles(new Game()),p=g.players[g.join('A')]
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
import {startHost,connect} from './peers.js'
test('seis clientes mantienen su estado ante controles inválidos',async t=>{
  let step
  const host=await startHost({schedule:fn=>{step=fn;return ()=>{}},sendEvery:60})
  t.after(()=>host.server.close())
  const a=await connect(host,true),peers=[a]
  a.send('create')
  const {code}=await a.next('seat')
  for(let i=1;i<6;i++){
    const c=await connect(host)
    c.send('join',{code})
    await c.next('seat')
    peers.push(c)
  }
  for(const c of peers)c.send('ready',{value:true})
  await a.next('room',r=>r.members.length===6&&r.members.every(s=>s.ready))
  a.send('start')
  await a.next('room',r=>r.phase==='ready')
  let tick=0
  async function sample(seconds){
    const target=tick+seconds*60
    const results=peers.map(c=>c.next('state',m=>m.tick===target))
    while(tick<target)step(++tick,Date.now())
    return Promise.all(results)
  }
  const before=await sample(4+Math.ceil(lineupSeconds))
  assert.ok(before.every(s=>s.phase==='live'))
  for(const frames of [[{hp:500}],[[1,1,0,0,0,1,0]],[[1,80,0,0,0,1]]]){
    a.send('input',{match:1,round:1,frames,x:500,hp:500,score:[4,0]})
    assert.match((await a.next('error')).message,/Entradas/)
  }
  const after=await sample(1)
  for(const [i,s] of after.entries()){
    assert.deepEqual(s.score,[0,0])
    assert.deepEqual(s.players,before[i].players)
    assert.equal(s.ack,0)
  }
})
test('HTTP y WebSocket · administración, invitación, límite y aislamiento',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  assert.equal((await fetch(host.origin+'/server.js')).status,404)
  const bad=new WebSocket('ws://'+host.base+'/play',{origin:'http://example.org'})
  await once(bad,'error')
  const a=await connect(host,true),b=await connect(host),other=await connect(host,true)
  b.send('create')
  assert.match((await b.next('error')).message,/anfitrión/)
  a.send('create',{name:'Beto'})
  const {code}=await a.next('seat')
  b.send('join',{name:'Beto',code})
  const id=await b.next('seat')
  assert.equal(id.id,3)
  const room=await b.next('room')
  assert.equal(room.members[1].name,'Beto 2')
  b.send('close');await b.next('error')
  other.send('create')
  assert.notEqual((await other.next('seat')).code,code)
  assert.equal((await other.next('room')).members.length,1)
  other.send('map',{map:1})
  await other.next('room',r=>r.map===1)
  other.send('lock')
  await other.next('room',r=>r.locked)
  for(let i=0;i<4;i++){
    const c=await connect(host)
    c.send('join',{code});await c.next('seat')
  }
  const d=await connect(host)
  d.send('join',{code})
  assert.match((await d.next('error')).message,/plazas/)
  a.send('kick',{uid:id.uid});await b.next('closed')
  a.ws.close()
  other.send('close');await other.next('closed')
})

test('sala vacía expira y no admite la invitación anterior',async t=>{
  const host=await startHost({emptyMs:50})
  t.after(()=>host.server.close())
  const a=await connect(host,true)
  a.send('create')
  const {code}=await a.next('seat')
  a.send('leave');await a.next('left')
  await new Promise(resolve=>setTimeout(resolve,160))
  a.send('join',{code})
  assert.match((await a.next('error')).message,/vencido/)
})

test('se reanuda una sola vez y se mantiene la misma plaza',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  const a=await connect(host,true),b=await connect(host)
  a.send('create',{size:1});const {code}=await a.next('seat')
  b.send('join',{code,name:'Zoe'});const s=await b.next('seat')
  a.send('ready',{value:true});b.send('ready',{value:true})
  await a.next('room',r=>r.members.length===2&&r.members.every(m=>m.ready))
  a.send('start');await a.next('state')
  b.ws.terminate()
  await a.next('room',r=>r.members.some(m=>m.away))
  const c=await connect(host),d=await connect(host)
  c.send('resume',{code,ticket:s.ticket})
  assert.equal((await c.next('seat')).uid,s.uid)
  d.send('resume',{code,ticket:s.ticket})
  await d.next('error')
  assert.equal((await c.next('state')).round,1)
})
