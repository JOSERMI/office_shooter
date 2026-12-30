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
import {startHost,connect,enter} from './peers.js'
test('seis clientes mantienen su estado ante controles inválidos',async t=>{
  let step
  const host=await startHost({schedule:fn=>{step=fn;return ()=>{}},sendEvery:60})
  t.after(()=>host.server.close())
  const peers=[]
  for(let i=0;i<6;i++)peers.push(await enter(host,'Nro '+i,i?undefined:{size:3,minutes:0}))
  const [a]=peers
  a.send('launch')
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
test('una sola sala: la crea quien entra primero, y sólo esa persona la ajusta y la lanza',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  assert.equal((await fetch(host.origin+'/server.js')).status,404)
  const bad=new WebSocket('ws://'+host.base+'/play',{origin:'http://example.org'})
  await once(bad,'error')
  const waiting=await connect(host)
  assert.equal(waiting.welcome.match,null)
  for(const name of ['',' x ','<>','BOT 1',undefined,7]){
    waiting.send('enter',{name})
    assert.match((await waiting.next('error')).message,/nombre/)
  }
  const a=await enter(host,'Beto')
  // Whoever is still typing sees the room appear without asking.
  const shown=await waiting.next('status')
  assert.deepEqual(shown.match,{map:1,minutes:5,beacon:false,size:5,fill:true,playing:false,count:1,capacity:10})
  const first=await a.next('room')
  assert.deepEqual([first.phase,first.owner,first.playable],['lobby',a.seat.uid,true])
  assert.ok(!('code' in first)&&!('code' in a.seat)&&!('title' in first))
  const b=await enter(host,'Ana')
  assert.equal(b.seat.id,5)
  for(const [type,body] of [['settings',{settings:{map:0}}],['launch',{}]]){
    b.send(type,body)
    assert.match((await b.next('error')).message,/quien creó/)
  }
  for(const type of ['create','start','lock','kick','map','close','swap','results','ready']){
    a.send(type,{uid:b.seat.uid,map:0})
    assert.match((await a.next('error')).message,/desconocida/)
  }
  // Everybody follows the settings live.
  a.send('settings',{settings:{map:0,size:2,minutes:7,teams:['Norte','Sur']}})
  const room=await b.next('room',r=>r.size===2)
  assert.deepEqual([room.map,room.minutes,...room.teams],[0,7,'Norte','Sur'])
  assert.equal(room.members.find(m=>m.uid===b.seat.uid).id,3)
  assert.equal((await waiting.next('status',s=>s.match.size===2)).match.capacity,4)
  for(const settings of [{minutes:6},{minutes:'5'}]){
    a.send('settings',{settings})
    assert.match((await a.next('error')).message,/Duración/)
  }
  a.send('settings',{settings:null});a.send('settings')
  waiting.send('enter',{name:'  BETO '})
  assert.match((await waiting.next('error')).message,/Ya hay alguien/)
  await enter(host,'Tres');await enter(host,'Cuatro')
  waiting.send('enter',{name:'Quinto'})
  assert.match((await waiting.next('error')).message,/completa/)
  a.send('launch')
  await b.next('state')
  assert.ok((await waiting.next('status',s=>s.match.playing)).match.playing)
  // The owner leaves: the match goes on and the role passes on.
  a.send('leave');await a.next('left')
  assert.equal((await b.next('room',r=>r.owner!==a.seat.uid)).owner,b.seat.uid)
  // Arriving with the match running means playing right away.
  waiting.send('enter',{name:'Quinto'})
  assert.equal((await waiting.next('seat')).id,a.seat.id)
  assert.equal((await waiting.next('state')).phase,'ready')
})

test('al salir la última persona la sala se cierra y la siguiente crea otra desde cero',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  const a=await enter(host,'Uno',{map:0,size:1}),b=await enter(host,'Dos')
  a.send('leave');await a.next('left')
  assert.equal((await a.next('status')).match.count,1)
  b.send('leave');await b.next('left')
  assert.equal((await a.next('status',m=>!m.match)).match,null)
  a.send('resume',{ticket:b.seat.ticket})
  assert.match((await a.next('error')).message,/se cerró/)
  a.send('enter',{name:'Uno'})
  const {uid}=await a.next('seat')
  const room=await a.next('room',r=>r.owner===uid)
  assert.deepEqual([room.map,room.size,room.minutes],[1,5,5])
})

test('se reanuda una sola vez, y recargar la página con el mismo nombre devuelve la plaza y el rol',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  const a=await enter(host,'Sol',{size:1}),b=await enter(host,'Zoe')
  a.send('launch');await a.next('state')
  b.ws.terminate()
  await a.next('room',r=>r.members.some(m=>m.away))
  const c=await connect(host),d=await connect(host)
  c.send('resume',{ticket:b.seat.ticket})
  assert.equal((await c.next('seat')).uid,b.seat.uid)
  d.send('resume',{ticket:b.seat.ticket})
  await d.next('error')
  assert.equal((await c.next('state')).round,1)
  a.ws.terminate()
  await c.next('room',r=>r.members.some(m=>m.away))
  // No ticket this time: only the name. The side is still full.
  d.send('enter',{name:'sol'})
  assert.equal((await d.next('seat')).uid,a.seat.uid)
  assert.equal((await d.next('room')).owner,a.seat.uid)
})
