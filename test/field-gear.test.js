import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,DT,move} from '../src/sim.js'
import {maps,blocked} from '../src/maps.js'
import {equip,supply,cycle} from '../src/arsenal.js'
import {Buttons} from '../src/inputs.js'
import {defaults} from '../src/bindings.js'
import {encode,decode,InputQueue} from '../src/protocol.js'
import {perspective} from '../src/view.js'
import {Life} from '../src/life.js'
import {startHost,enter} from './peers.js'

function office(){
  const g=new Game(2,10,false,5,5)
  for(const p of g.players)p.bot=false
  g.left=0;g.tick()
  return g
}

test('Cada puesto se repone una vez, 30 s exactos desde su recogida',()=>{
  const g=office(),p=g.players[0],original=g.drops.slice()
  g.step=2020;g.tick()
  assert.deepEqual(g.drops,original)
  assert.equal(g.refills.length,0)
  equip(p,3)
  for(const [i,d] of [original[0],original[2]].entries()){
    p.x=d.x;p.z=d.z
    g.tick()
    assert.equal(g.drops.length,7-i)
    assert.equal(g.refills.length,i+1)
    assert.equal(g.refills[i].due,g.step+1800)
  }
  Object.assign(p,g.spawnPoint(p))
  g.step+=1797;g.tick()
  assert.equal(g.drops.length,6)
  g.tick()
  assert.ok(g.drops.includes(original[0]))
  assert.ok(!g.drops.includes(original[2]))
  g.tick()
  assert.equal(g.drops.length,8)
  assert.equal(g.refills.length,0)
  g.step+=3600;g.tick()
  assert.equal(new Set(g.drops).size,8)
  assert.equal(g.drops.length,8)
})

test('Una baja deja el arma durante 600 pasos y nunca la vuelve a generar',()=>{
  const g=office(),p=g.players[0],v=g.players[5]
  g.step=47
  v.hp=1
  g.applyHit(p,{victim:v,range:2})
  const d=g.drops.at(-1)
  assert.equal(d.expires,647)
  g.step=645;g.tick()
  assert.ok(g.drops.includes(d))
  g.tick()
  assert.ok(!g.drops.includes(d))
  assert.equal(g.refills.length,0)
  g.step+=1800;g.tick()
  assert.equal(g.drops.length,8)
})

test('La persona más cercana recoge sin G y mantiene su arma en mano, con inventario privado',()=>{
  const g=office(),[p,q]=g.players
  for(const player of [p,q])equip(player,2)
  const gun={...supply(4),ammo:2,x:3.5,z:21.7,expires:600}
  g.drops=[gun]
  Object.assign(p,{x:2.3,z:21.7})
  Object.assign(q,{x:3.3,z:21.7})
  g.tick()
  assert.equal(g.drops.length,0)
  assert.equal(q.weapon,2)
  assert.equal(q.stowed[4].ammo,2)
  assert.equal(p.stowed[4],undefined)
  assert.equal(perspective(g,p).players[q.id].inventory,undefined)
  assert.equal(perspective(g,q).players[q.id].inventory,53)
  assert.ok(!JSON.stringify(g.snapshot()).includes('stowed'))
  q.u={slot:5};g.tick()
  assert.equal(q.weapon,4)
  assert.equal(q.ammo,2)
  g.respawn(q)
  assert.equal(q.inventory,33|(1<<q.weapon))
  assert.equal(q.found,undefined)
})

test('Un puesto se recoge aun con reserva llena y se repone 30 s después',()=>{
  const g=office(),p=g.players[0],d=g.drops[0]
  equip(p,d.id)
  p.x=d.x;p.z=d.z
  p.ammo--
  const before=[p.weapon,p.ammo,p.reserve,p.inventory]
  g.tick()
  assert.ok(!g.drops.includes(d))
  assert.deepEqual([p.weapon,p.ammo,p.reserve,p.inventory],before)
  assert.deepEqual(p.found,[g.step,d.id,false])
  assert.deepEqual(g.refills,[{weapon:d,due:g.step+1800}])
  p.reserve-=4
  g.step+=1799
  g.tick()
  assert.equal(g.drops.length,7)
  assert.equal(p.reserve,d.reserve)
  assert.deepEqual(p.found,[g.step,d.id,true])
  assert.deepEqual(g.refills,[{weapon:d,due:g.step+1800}])
})

test('El más cercano retira duplicados guardados y vacíos aunque otro necesite el arma',()=>{
  const g=office(),[p,q]=g.players
  equip(p,2);equip(q,3)
  Object.assign(p,{x:3.3,z:21.7})
  Object.assign(q,{x:2.5,z:21.7})
  p.stowed[4]=supply(4);p.inventory|=1<<4
  const before=structuredClone(p.stowed)
  for(const gun of [supply(4),{id:4,ammo:0,reserve:0}]){
    g.drops=[{...gun,x:3.5,z:21.7,expires:g.step+600}]
    g.tick()
    assert.equal(g.drops.length,0)
    assert.deepEqual(p.found,[g.step,4,false])
    assert.deepEqual(p.stowed,before)
    assert.equal(p.weapon,2)
    assert.equal(q.stowed[4],undefined)
    assert.equal(g.refills.length,0)
  }
})

test('La recogida automática no cruza el vidrio ni alcanza otro piso',()=>{
  const g=office(),p=g.players[0]
  equip(p,3)
  Object.assign(p,{x:-15.6,z:17.9})
  g.drops=[{...supply(3),x:-14.4,z:17.9},{...supply(3),x:p.x,z:p.z,y:1.5}]
  g.tick()
  assert.equal(g.drops.length,2)
  assert.equal(p.found,undefined)
})

test('Las seis teclas y el teclado numérico viajan por red. Se ignoran armas ausentes',()=>{
  const buttons=new Buttons(defaults())
  for(const prefix of ['Digit','Numpad'])for(let n=1;n<=6;n++){
    const key=prefix+n
    buttons.down(key)
    const action=decode(encode(n,buttons.read(0,0)))
    assert.equal(action.slot,[6,1,2,3,4,5][n-1])
    assert.equal(buttons.read(0,0).slot,0)
    buttons.up(key)
  }
  assert.equal(decode([3,0,0,0,0,7<<11]),undefined)
  const p=office().players[0]
  equip(p,3)
  p.u={slot:5};cycle(p,DT)
  assert.equal(p.weapon,3)
  p.ammo=3;p.u={slot:1};cycle(p,DT)
  assert.equal(p.weapon,0)
  p.u={slot:4};cycle(p,DT)
  p.u={}
  for(let i=0;i<25;i++)cycle(p,DT)
  assert.equal(p.weapon,3)
  assert.equal(p.ammo,3)
})

test('Dos pulsaciones dan un salto doble. Mantener o pulsar una tercera vez no agrega impulso',()=>{
  function arc(pressed){
    const p={x:0,z:15,yaw:0}
    const heights=[]
    for(let i=0;i<110;i++){
      move(maps[0],p,{jump:pressed(i)},DT)
      heights.push(p.y)
    }
    return heights
  }
  const once=arc(()=>true),twice=arc(i=>i===0||i===9)
  assert.ok(Math.max(...once)<.75)
  assert.ok(Math.max(...twice)>1.86)
  assert.deepEqual(arc(i=>i===0||i===9||i===18),twice)
  assert.equal(twice.at(-1),0)
})

test('Se puede aterrizar en el escritorio, sillón, cajas y bajar al piso. Vidrios y dinteles siguen sólidos',()=>{
  for(const [id,x,z,h] of [[2,-6,21.5,.78],[2,10,16.1,.58],[0,2.6,-8.4,1.85],[1,4.8,10.5,1.85]]){
    const map=maps[id],p={x,z,yaw:0}
    assert.ok(!blocked(map,x,z))
    for(let i=0;i<95;i++)move(map,p,{f:i<26?1:0,jump:i===0||i===6},DT)
    assert.equal(p.y,h)
    assert.equal(p.floor,h)
    for(let i=0;i<80;i++)move(map,p,{f:i<32?-1:0},DT)
    assert.equal(p.y,0)
    assert.equal(p.floor,0)
  }
  const p={x:-15.6,z:17.9,yaw:Math.PI/2},door={x:-7,z:14,yaw:0}
  for(let i=0;i<60;i++){
    move(maps[2],p,{jump:i===0||i===6,f:1},DT)
    move(maps[2],door,{jump:i===0||i===6},DT)
    assert.ok(p.x< -15&&p.y<=1.541)
    assert.ok(door.y<=.641)
  }
})

test('Dos toques en un mismo cuadro se conservan incluso al recuperar una pausa LAN',()=>{
  const b=new Buttons(defaults()),queue=new InputQueue()
  queue.push([encode(1,b.read(0,0))],1)
  queue.take()
  for(let i=0;i<4;i++)queue.take()
  for(let i=0;i<2;i++){b.down('Space');b.up('Space')}
  queue.push(Array.from({length:6},(_,i)=>encode(i+2,b.read(0,0))),2)
  const jumps=[]
  while(queue.pending.length)jumps.push(queue.take().jump)
  assert.deepEqual(jumps.slice(0,3),[true,false,true])
})

test('El arma de una baja en un escritorio se puede recoger desde la misma superficie',()=>{
  const g=office(),p=g.players[0],v=g.players[5]
  equip(p,1);equip(v,3)
  Object.assign(p,{x:-6,z:19.2,y:.78,floor:.78})
  Object.assign(v,{x:-6,z:18.4,y:.78,floor:.78,hp:1})
  g.applyHit(p,{victim:v,range:1})
  assert.equal(g.drops.at(-1).y,.78)
  g.tick()
  assert.ok(p.stowed[3])
  assert.equal(g.drops.length,8)
})

test('LAN 5v5 · caminar hasta Faro, recoger sin órdenes y seleccionar con 6',async t=>{
  let pump,tick=0,seq=0
  const h=await startHost({schedule:fn=>{pump=fn;return ()=>{}},sendEvery:6}),clients=[]
  t.after(()=>{for(const c of clients)c.ws.terminate();h.server.close()})
  for(let i=0;i<10;i++)clients.push(await enter(h,'Equipo '+i,i?undefined:{map:2,size:5,minutes:5}))
  const a=clients[0]
  a.send('launch')
  await a.next('room',r=>r.phase==='ready')
  async function advance(n,u){
    const target=tick+n
    const result=a.next('state',s=>s.tick===target)
    while(tick<target){
      if(u){
        const frames=Array.from({length:6},(_,i)=>encode(++seq,{yaw:0,pitch:0,...u,slot:i?0:u.slot}))
        a.send('input',{match:1,round:1,frames})
        a.send('ping',{at:tick})
        await a.next('pong',m=>m.at===tick)
      }
      for(let j=0;j<6;j++)pump(++tick,Date.now())
      await new Promise(resolve=>setImmediate(resolve))
    }
    return (await result).players[a.seat.id]
  }
  // Even a player who spawned with a full Faro must collect this station.
  await advance(360)
  const buttons=new Buttons(defaults())
  buttons.down('Digit2')
  await advance(6,buttons.read(0,0))
  await advance(66,{f:1})
  await advance(66,{r:1})
  const received=await advance(12,{})
  assert.equal(received.weapon,0)
  assert.ok(received.inventory&16)
  assert.equal(received.found[1],4)
  buttons.down('Digit6')
  assert.equal((await advance(6,buttons.read(0,0))).weapon,4)
})

test('El borde late dos veces y se desvanece en 1,85 s. Sin movimiento solo se desvanece',()=>{
  function pulse(motion){
    const life=new Life()
    life.receive({hp:100},false)
    life.receive({hp:88},false)
    return [.17,.12,.32,.24,.44,.57].map(dt=>{life.advance(dt,motion);return life.pulse})
  }
  const [a,b,c,d,e,f]=pulse(1)
  assert.ok(b>a&&d>c&&e>0)
  assert.equal(f,0)
  const reduced=pulse(0)
  assert.ok(reduced.every((n,i)=>!i||n<=reduced[i-1]))
})
