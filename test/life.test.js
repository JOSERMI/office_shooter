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
  assert.ok(s.falling&&!s.pulse)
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
