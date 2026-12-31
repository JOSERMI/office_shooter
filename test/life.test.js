import test from 'node:test'
import assert from 'node:assert/strict'
import {Life,fallingEye} from '../src/life.js'
import {eye,base} from '../src/maps.js'

test('golpes seguidos, estado repetido, golpe final, otra ronda y espectador tardío',()=>{
  const s=new Life(),p={hp:100}
  assert.equal(s.receive(p,false),0)
  p.hp=81;assert.equal(s.receive(p,false),19)
  s.advance(.22)
  const low=s.pulse
  assert.equal(s.receive(p,false),0)
  p.hp=50;assert.equal(s.receive(p,false),31)
  assert.ok(s.pulse>low)
  p.hp=0;assert.equal(s.receive(p,false,1,.3),50)
  s.advance(.65);s.receive(p,false,0,0)
  assert.deepEqual(s.fall,{seconds:.65,yaw:1,pitch:.3})
  assert.ok(s.falling&&s.pulse>0)
  s.advance(1.1);assert.ok(!s.falling)
  s.reset();s.receive(p,false)
  assert.equal(s.fall,null)
  p.hp=100;s.receive(p,false)
  p.hp=0;assert.equal(s.receive(p,true),0)
  assert.equal(s.fall,null)
})
test('caída desde agachado, parado y en el aire con tope en el suelo y movimiento reducido',()=>{
  for(const [y,crouch] of [[0,true],[0,false],[.7,false]]){
    const p={x:0,z:0,y,crouch},floor=base(p)-y+.18
    const initial=fallingEye(p,0,.2)
    assert.equal(initial.height,eye(p))
    assert.equal(initial.pitch,.2)
    assert.equal(initial.roll,0)
    for(let i=0;i<=120;i++)assert.ok(fallingEye(p,i/60,0).height>=floor)
    assert.ok(Math.abs(fallingEye(p,2,0).height-floor)<1e-6)
    assert.ok(fallingEye(p,2,0).roll>.9)
    assert.equal(fallingEye(p,0,.2,0).roll,0)
  }
})

import {Game} from '../src/sim.js'
import {perspective} from '../src/view.js'
import {bodyPresent,bodyTicks} from '../src/life.js'
test('cuerpos por 3,5 s en los dos modos, sin exponer rivales detrás de cobertura',()=>{
  for(const minutes of [0,5]){
    const g=new Game(0,518,false,3,minutes)
    const a=g.players[0],v=g.players[3]
    g.phase='live';g.step=10
    Object.assign(a,{x:0,z:10})
    Object.assign(v,{x:0,z:6,hp:1})
    g.applyHit(a,{victim:v})
    const other=()=>perspective(g,{id:0}).players[3]
    assert.equal(other().x,0)
    assert.ok(!other().seen&&!other().alive)
    a.z=-6
    assert.equal(other().x,undefined)
    a.z=10
    g.step+=bodyTicks-1
    assert.ok(bodyPresent(other(),g.step))
    g.step++
    assert.equal(other().x,undefined)
    assert.ok(!bodyPresent(other(),g.step))
  }
})

test('el destello arranca fuerte con cada impacto, dura menos que el latido y no deja rastro',()=>{
  const s=new Life(),p={hp:100}
  s.receive(p,false);assert.equal(s.burst,0)
  p.hp=90;s.receive(p,false)
  const light=s.burst;assert.ok(light>=.62&&s.pulse>=.82)
  s.advance(.1);assert.ok(s.burst<light&&s.burst>0)
  p.hp=20;s.receive(p,false);assert.ok(s.burst>light)
  for(let i=0;i<20;i++)s.advance(1/60)
  assert.equal(s.burst,0);assert.ok(s.pulse>0)
  for(let i=0;i<120;i++)s.advance(1/60)
  assert.equal(s.pulse,0)
  p.hp=10;s.receive(p,true);assert.equal(s.burst,0)
})
