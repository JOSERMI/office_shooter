import test from 'node:test'
import assert from 'node:assert/strict'
import {maps,blocked,visible,navigation} from '../src/maps.js'
import {Game,hitTest,move,DT} from '../src/sim.js'
import {pickupDistance} from '../src/floor-weapons.js'
import {equip,primaries} from '../src/arsenal.js'
import {startHost,enter} from './peers.js'

const map=maps[2]
function walk(x,z,yaw){
  const p={x,z,yaw}
  for(let i=0;i<100;i++)move(map,p,{f:1},DT)
  return p
}

test('Sector 7G · una sola boca desde Conexión y dos paredes transversales completas',()=>{
  assert.equal(map.name,'Sector 7G')
  for(const side of [-1,1]){
    for(let x=-4.8;x<=2.8;x+=.25){
      assert.ok(blocked(map,x,3.5*side,.01))
      assert.ok(!blocked(map,x,3*side,.01))
    }
    assert.ok(Math.abs(walk(-1,0,side===1?Math.PI:0).z)<3.5)
    assert.ok(blocked(map,-5,8*side))
    assert.ok(!blocked(map,-7.5,8*side))
    assert.ok(blocked(map,3,2.9*side))
    for(const z of [3.8,8.25,12.25])assert.ok(!blocked(map,7.5,z*side))
  }
  const end=walk(-8,0,Math.PI/2)
  assert.ok(end.x>0&&end.x<3)
  assert.ok(!visible(map,end,{x:5,z:0}))
})

test('Sector 7G · se ve a través del vidrio pero bloquea disparos, pasos e intercambios',()=>{
  const p={x:-15.6,z:17.9,hp:100,team:0},q={x:-14.4,z:17.9,hp:100,team:1}
  assert.ok(visible(map,p,q))
  assert.ok(blocked(map,-15,p.z))
  assert.equal(hitTest(map,[p,q],p,Math.PI/2,0),null)
  assert.equal(pickupDistance(map,p,q),Infinity)
  q.z=p.z=19.55
  assert.equal(hitTest(map,[p,q],p,Math.PI/2,0).victim,q)
  assert.ok(Number.isFinite(pickupDistance(map,p,q)))
})

test('Sector 7G · cuatro armas accesibles por ala, recogida automática y reposición al cambiar de ronda',()=>{
  const g=new Game(2,349,false,5),start=g.drops.slice(),route=navigation(map)
  g.phase='live';g.left=75
  for(const p of g.players)p.bot=false
  assert.equal(start.length,8)
  for(const team of [0,1]){
    const p=g.players[team*g.stride],sign=team?-1:1
    const own=start.filter(d=>d.z*sign>14)
    assert.deepEqual(own.map(d=>d.id),primaries)
    for(const d of own){
      let pos=g.spawnPoint(p)
      for(let i=0;i<100&&pos!==d;i++){
        pos=route(pos,d)
        assert.ok(pos&&!blocked(map,pos.x,pos.z))
      }
      assert.equal(pos,d)
      assert.ok(start.some(q=>q.id===d.id&&q.x===d.x&&q.z===-d.z))
      assert.ok(g.pickups.every(q=>Math.hypot(q.x-d.x,q.z-d.z)>=2))
      equip(p,d.id===1?2:1)
      const active=p.weapon
      Object.assign(p,{x:d.x,z:d.z,u:{}})
      g.tick()
      assert.equal(p.weapon,active)
      assert.ok(!g.drops.includes(d))
      assert.ok(p.inventory&(1<<d.id))
      p.u={slot:d.id+1}
      g.tick()
      assert.deepEqual([p.weapon,p.ammo,p.reserve],[d.id,d.ammo,d.reserve])
      p.u={}
    }
  }
  g.score[0]=3;g.spawn()
  assert.deepEqual(g.drops,start)
  for(const q of g.pickups)assert.ok(q.z*(q.team?1:-1)>14)
})

test('Sector 7G · en Deathmatch las bajas no desplazan el arsenal inicial',()=>{
  const g=new Game(2,117,false,5,5),start=g.drops.slice()
  const p=g.players[0],victim=g.players[5]
  g.phase='live'
  for(let i=0;i<23;i++){
    victim.hp=1
    g.applyHit(p,{victim,range:1})
    g.respawn(victim)
    assert.ok(!blocked(map,victim.x,victim.z))
  }
  assert.equal(g.drops.length,start.length+23)
  assert.deepEqual(g.drops.slice(0,start.length),start)
})

test('Sector 7G · ambos equipos de bots avanzan al verse desde los extremos de Conexión',()=>{
  const g=new Game(2,507,false,5,1),teams=new Set()
  for(let i=0;i<60*30;i++){
    g.tick()
    for(const p of g.players)if(Math.abs(p.z)<12&&p.x< -5)teams.add(p.team)
  }
  assert.equal(teams.size,2)
  assert.ok(g.score[0]+g.score[1]>0)
})

test('Sector 7G · diez clientes LAN reciben su ala, sus consumibles y las armas visibles',async t=>{
  let step
  const host=await startHost({schedule:fn=>{step=fn;return ()=>{}},sendEvery:60})
  const clients=[]
  t.after(()=>{for(const c of clients)c.ws.terminate();host.server.close()})
  for(let i=0;i<10;i++)clients.push(await enter(host,'Oficina '+i,i?undefined:{map:2,size:5,minutes:5}))
  clients[0].send('launch')
  await clients[0].next('room',r=>r.phase==='ready'&&r.map===2)
  const states=clients.map(c=>c.next('state',s=>s.phase==='live'))
  for(let tick=1;tick<=420;tick++)step(tick,Date.now())
  for(const s of await Promise.all(states)){
    assert.equal(s.players.length,10)
    assert.equal(s.pickups.length,3)
    const sign=s.pickups[0].team?-1:1
    assert.ok(s.pickups.every(q=>q.z*sign>14))
    assert.ok(s.drops.length>0&&s.drops.every(q=>q.z*sign>14))
  }
})
