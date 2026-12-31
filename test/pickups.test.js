import test from 'node:test'
import assert from 'node:assert/strict'
import {rifles} from './rifles.js'
import {Game,move,DT} from '../src/sim.js'
import {Range} from '../src/range.js'
import {blocked,navigation,sector,maps,spawnAt} from '../src/maps.js'
import {distribute} from '../src/pickups.js'

function match(){
  const g=new Game(0,817,false,5)
  g.phase='live';g.left=75
  for(const p of g.players)p.bot=false
  return g
}
function place(g,p,kind,team=p.team){
  const {x,z}=g.pickups.find(q=>q.kind===kind&&q.team===team)
  Object.assign(p,{x,z,vx:0,vz:0})
}

for(const map of maps)test(map.name+' · posiciones accesibles, simétricas y variadas al cambiar de lado',()=>{
  const route=navigation(map),samples=new Set()
  for(let seed=0;seed<256;seed++){
    const sides=seed%2?[1,0]:[0,1]
    const items=distribute(map,seed,4,sides)
    samples.add(JSON.stringify(items))
    assert.deepEqual(items,distribute(map,seed,4,sides))
    for(const team of [0,1]){
      const own=items.filter(q=>q.team===team)
      assert.deepEqual(own.map(q=>q.kind).sort(),['cola','pill','sandwich'])
      assert.deepEqual(own.map(q=>sector(q.x)).sort(),[0,1,2])
      for(const p of own){
        assert.ok(!blocked(map,p.x,p.z,1))
        assert.equal(p.z<0,!!sides[team])
        assert.ok(items.some(q=>q.team!==team&&p.kind===q.kind&&p.x===(map.indoor?q.x:-q.x)&&p.z===-q.z))
        assert.ok(items.every(q=>q===p||Math.hypot(q.x-p.x,q.z-p.z)>=3.5))
        let pos=spawnAt(map,sides[team],0)
        for(let i=0;i<100&&pos!==p;i++)pos=route(pos,p)
        assert.equal(pos,p)
      }
    }
  }
  assert.ok(samples.size>230)
})

test('la comida se reserva a heridos del equipo, gana el más cercano y se limita a 100',()=>{
  const g=match(),[full,far,near,dead,air,enemy]=g.players
  for(const p of [full,far,near,dead,air,enemy])place(g,p,'cola',0)
  enemy.hp=air.hp=20;dead.hp=0;air.y=1
  g.tick()
  assert.equal(g.pickups.length,6)
  far.x+=.7;near.x+=.25;far.hp=near.hp=53
  g.tick();g.tick()
  assert.equal(near.hp,73)
  assert.deepEqual(near.pickup,[2,'cola',20])
  assert.equal(far.hp,53);assert.equal(enemy.hp,20)
  assert.equal(g.pickups.length,5)
  near.hp=94;place(g,near,'sandwich')
  g.tick()
  assert.equal(near.hp,100);assert.deepEqual(near.pickup,[4,'sandwich',6])
  assert.equal(g.pickups.length,4)
})

test('potencia por 1200 pasos desde la recogida, sin apilar, con daño y velocidad reales',()=>{
  const g=rifles(match()),p=g.players[0],v=g.players[5]
  place(g,p,'pill')
  const pill=g.pickups.find(q=>!q.team&&q.kind==='pill')
  g.tick()
  assert.equal(p.boostUntil,1201)
  const slow={...p,boostUntil:undefined}
  for(const q of [slow,p])move(g.map,q,{f:1},DT,2)
  assert.ok(Math.abs(p.vz/slow.vz-1.1)<1e-8)
  g.pickups.push(pill);g.tick()
  assert.equal(g.pickups.length,6);assert.equal(p.boostUntil,1201)
  g.pickups.pop()
  g.applyHit(p,{victim:v,range:3})
  assert.equal(v.hp,61)
  while(g.step<1200)g.tick()
  assert.equal(p.boostUntil,1201)
  g.tick()
  assert.equal(p.boostUntil,undefined)
  g.applyHit(p,{victim:v,range:3})
  assert.equal(v.hp,27)
})

test('sin consumo en preparación ni en polígono, sin ventajas entre vidas o rondas',()=>{
  const g=match(),p=g.players[0],v=g.players[5],before=g.snapshot()
  g.phase='ready';place(g,p,'pill');g.tick()
  assert.equal(g.pickups.length,6)
  g.phase='live';g.tick()
  assert.equal(before.pickups.length,6)
  p.hp=1;g.applyHit(v,{victim:p});g.tick()
  assert.equal(p.boostUntil,undefined)
  place(g,v,'pill');g.tick()
  assert.ok(v.boostUntil)
  g.left=0;g.tick()
  assert.equal(v.boostUntil,undefined)
  g.score=[3,0];g.spawn()
  assert.equal(g.pickups.length,6)
  assert.ok(g.pickups.every(q=>q.team===0?q.z<0:q.z>0))
  assert.notDeepEqual(g.pickups,before.pickups)
  assert.deepEqual(new Range(0).pickups,[])
})
