import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
import {safeSpawn,durations} from '../src/deathmatch.js'
import {blocked} from '../src/maps.js'
import {arms} from '../src/arsenal.js'

function start(map=0,minutes=5){
  const g=new Game(map,173,true,5,minutes)
  for(const p of g.players)p.bot=false
  g.left=0;g.tick()
  assert.equal(g.beacon,null)
  return g
}
const kill=(g,p,v)=>{v.hp=1;g.applyHit(p,{victim:v,range:1})}

for(const minutes of durations)test('Deathmatch de '+minutes+' minutos, sin cortes ni desempate por vida',()=>{
  const g=start(1,minutes),p=g.players[0],v=g.players[5]
  assert.equal(g.left,minutes*60)
  for(const q of g.players.slice(5))kill(g,p,q)
  assert.deepEqual(g.score,[5,0])
  g.tick()
  assert.equal(g.phase,'live')
  g.step=minutes*3600-2
  g.tick()
  assert.equal(g.phase,'live')
  g.tick()
  assert.equal(g.winner,0)
  assert.equal(g.round,1)
  assert.equal(g.phase,'match')
  kill(g,v,p)
  assert.deepEqual(g.score,[5,0])
  const tie=start(0,minutes)
  tie.step=minutes*3600-1;tie.players[0].hp=1
  tie.tick()
  assert.equal(tie.winner,-1)
  assert.equal(tie.phase,'match')
})

test('reapariciones separadas, sin munición ni efectos heredados y con otra arma',()=>{
  const g=start(),[p,,,,,v,w]=g.players
  v.kills=2;v.boostUntil=500;v.blind=1;v.ammo=2
  const gun=v.weapon,other=w.weapon
  kill(g,p,v);kill(g,p,w)
  for(let i=0;i<239;i++)g.tick()
  assert.equal(v.hp,0)
  g.tick()
  assert.equal(v.hp,100);assert.equal(w.hp,100)
  // The dropped weapon keeps its rounds. The new one is another, and full.
  assert.deepEqual(g.drops.map(d=>[d.id,d.ammo]),[[gun,2],[other,arms[other].mag]])
  assert.notEqual(v.weapon,gun);assert.notEqual(w.weapon,other)
  assert.equal(v.ammo,arms[v.weapon].mag);assert.equal(v.reserve,arms[v.weapon].stock)
  assert.equal(v.stowed[0].id,0)
  assert.equal(v.kills,2);assert.equal(v.deaths,1)
  assert.equal(v.blind,0);assert.equal(v.boostUntil,undefined)
  assert.equal(g.damageLog[v.id].size,0)
  for(const q of g.players)if(q!==v)assert.ok(Math.hypot(q.x-v.x,q.z-v.z)>5)
})

test('dos mapas, posiciones aleatorias libres, lejos de vivos y fuera de consumibles',()=>{
  for(const map of [0,1]){
    const g=start(map),victim=g.players[0],samples=new Set()
    for(let step=0;step<100;step++){
      g.step=step
      const {x,z}=safeSpawn(g,victim)
      samples.add(x+'/'+z)
      assert.ok(!blocked(g.map,x,z,.65))
      assert.ok(g.pickups.every(q=>Math.hypot(q.x-x,q.z-z)>=1.5))
      assert.ok(g.players.every(q=>q===victim||Math.hypot(q.x-x,q.z-z)>6))
    }
    assert.ok(samples.size>=3)
  }
})

test('un reloj real completo solo conserva las bajas de los últimos diez segundos',()=>{
  const g=start()
  for(let i=0;i<18000;i++){
    if(!g.players[5].deathAt&&i%300===0)kill(g,g.players[0],g.players[5])
    g.tick()
  }
  assert.equal(g.phase,'match')
  assert.equal(g.score[0],60);assert.ok(g.drops.length<=2)
  assert.ok(g.drops.every(d=>d.expires>g.step))
})
