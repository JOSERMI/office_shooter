import test from 'node:test'
import assert from 'node:assert/strict'
import {climb} from './heights.js'
import {maps,blocked,support} from '../src/maps.js'
import {Game,DT,move} from '../src/sim.js'
import {Predictor} from '../src/prediction.js'
import {encode} from '../src/protocol.js'
import {equip} from '../src/arsenal.js'
import {rifles} from './rifles.js'

for(const map of maps.slice(0,2))test(map.name+' · se sube de caja a contenedor o ventilación, y de ahí a los techos',()=>{
  const {best,list}=climb(map)
  for(const b of list){
    const way=best.get(b)
    assert.ok(way,'sin forma de subir a '+b.kind+' '+[b.x,b.z])
    // No pixel-perfect jumps: most timings from the nearest edge have to work.
    assert.ok(way.ease>=.6,b.kind+' '+[b.x,b.z]+' '+way.ease)
  }
  const levels=new Set([...best.values()].map(w=>w.level))
  for(const n of [1,2,3])assert.ok(levels.has(n),'nivel '+n)
  // Nobody jumps from the floor straight to a container or a roof.
  for(const [b,{level}] of best)if(b.top>2.05)assert.ok(level>1)
  // Both sides get the same way up.
  for(const b of map.blocks)assert.ok(map.blocks.some(q=>q.top===b.top&&q.w===b.w&&q.d===b.d&&
    Math.abs(q.x+b.x)<1e-9&&Math.abs(q.z+b.z)<1e-9),b.kind+' '+[b.x,b.z])
  // What stands on something raised never sticks out over the floor.
  for(const b of map.blocks.filter(b=>['stack','roof'].includes(b.kind)))
    assert.ok(map.blocks.some(q=>q!==b&&q.top<b.top&&b.left>=q.left&&b.right<=q.right&&b.near>=q.near&&b.far<=q.far),b.kind)
})

test('el doble salto rinde lo mismo desde el piso y desde un techo, y no se acumula al caer',()=>{
  const map=maps[0]
  const peak=(start,second)=>{
    const p={...start,floor:start.y,yaw:0};let top=p.y
    for(let i=0;i<120;i++){move(map,p,{jump:i===0||i===second},DT);top=Math.max(top,p.y)}
    return top-start.y
  }
  const floor={x:0,z:15,y:0},roof={x:-15.4,z:-3.5,y:5.6}
  assert.equal(support(map,roof.x,roof.z),5.6)
  for(const second of [2,9,16,24])assert.ok(Math.abs(peak(floor,second)-peak(roof,second))<1e-9)
  assert.ok(peak(roof,9)>1.98&&peak(roof,9)<2.1)
  // Jump off the roof and press again way below: a normal push, not a rocket.
  const p={...roof,floor:5.6,yaw:-Math.PI/2};let low=99,after=0
  for(let i=0;i<140;i++){
    move(map,p,{f:1,jump:i===0||i===45},DT)
    if(i<45)low=Math.min(low,p.y);else after=Math.max(after,p.y)
  }
  assert.ok(low<5.6&&after-low<1.45,[low,after].join())
  assert.equal(p.y,0)
})

test('subir, disparar desde el techo, caer y soltar el arma arriba, igual en el servidor y en la predicción',()=>{
  const g=rifles(new Game(1,5,false,3,5)),p=g.players[0],v=g.players[3]
  for(const q of g.players)q.bot=false
  g.phase='live';g.left=300
  // Crate, low house, tall house.
  Object.assign(p,{x:-10,z:2.8,y:1.86,floor:1.86})
  const client=new Predictor(),state=()=>({match:1,round:1,phase:'live',step:g.step,ack:0,players:g.players.map(q=>({...q}))})
  client.sync(maps[1],state(),0,true)
  const route=[[-12.5,4.3,3.4],[-6.9,2.6,4.6]]
  for(const [x,z,y] of route){
    for(let i=0;i<110;i++){
      const far=Math.hypot(x-p.x,z-p.z)>.15
      const u={f:far?1:0,yaw:Math.atan2(x-p.x,p.z-z),pitch:0,jump:i===8||i===26}
      client.step(u)
      p.u={...u,yaw:Math.round(u.yaw*10000)/10000};g.tick()
    }
    assert.equal(p.y,y);assert.equal(p.floor,y)
    assert.ok(Math.hypot(client.player.x-p.x,client.player.z-p.z,client.player.y-p.y)<.01)
  }
  // From up there it is a clear shot down, and also the other way around.
  Object.assign(v,{x:-12,z:9,y:0})
  p.u={};v.u={}
  const aim=(a,b)=>({yaw:Math.atan2(b.x-a.x,a.z-b.z),pitch:Math.atan2(b.y+1.2-(a.y+1.55),Math.hypot(b.x-a.x,b.z-a.z))})
  p.x=-7.2;p.z=3.2
  Object.assign(p,aim(p,v));assert.equal(g.trace(p)?.victim,v)
  Object.assign(v,aim(v,p));assert.equal(g.trace(v)?.victim,p)
  p.hp=1;g.applyHit(v,{victim:p,range:9})
  assert.equal(g.drops.at(-1).y,4.6)
  const mate=g.players[1]
  equip(mate,1);Object.assign(mate,{x:p.x,z:p.z,y:0,floor:0});g.tick()
  assert.equal(g.drops.length,1,'desde abajo no se alcanza')
  Object.assign(mate,{y:4.6,floor:4.6});g.tick()
  assert.equal(g.drops.length,0)
})

test('los bots siguen en el piso, no se traban y le disparan a quien está en un techo',()=>{
  for(const [id,x,z,y] of [[0,-15.4,-1.6,5.6],[1,-6.8,3,4.6]]){
    const g=new Game(id,77,false,5,5),me=g.players[0]
    me.bot=false;g.phase='live';g.left=300
    let hurt=0,moved=0
    const last=new Map()
    for(let i=0;i<60*60;i++){
      if(me.hp){hurt+=100-me.hp;Object.assign(me,{x,z,y,floor:y,vy:0,hp:100,u:{}})}
      g.tick()
      if(i%120===0)for(const q of g.players)if(q.bot&&q.hp){
        assert.ok(q.y<.01,'un bot subió')
        assert.ok(!blocked(g.map,q.x,q.z))
        const was=last.get(q.id)
        if(was)moved+=Math.hypot(q.x-was[0],q.z-was[1])
        last.set(q.id,[q.x,q.z])
      }
    }
    assert.ok(hurt>60,maps[id].name+' daño recibido '+hurt)
    assert.ok(moved>250,maps[id].name+' movimiento '+moved)
  }
})
