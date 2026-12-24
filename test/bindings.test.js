import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,assign,pointerCode} from '../src/bindings.js'
test('dos perfiles, duplicados, tecla de salida y mouse',()=>{
  const keys=preset(true)
  assert.equal(keys.forward[0],'KeyI')
  assert.match(assign(keys,'aim',1,'KeyI'),/uso/)
  assert.match(assign(keys,'fire',0,'Escape'),/reservada/)
  assert.equal(assign(keys,'jump',1,'Mouse3'),'')
  assert.equal(pointerCode({type:'wheel',deltaY:-5}),'WheelUp')
  assert.equal(preset().forward[0],'KeyW')
})

import {Buttons} from '../src/inputs.js'
test('tap antes de un tick, recarga una vez y estado neutro al perder el foco',()=>{
  const b=new Buttons({keys:preset(),toggle:true})
  b.down('KeyR');b.down('KeyR');b.up('KeyR')
  b.down('Mouse2');b.up('Mouse2')
  b.down('Mouse0');b.up('Mouse0')
  const u=b.read(0,0)
  assert.ok(u.reload&&u.fire&&u.aim)
  const v=b.read(0,0)
  assert.ok(!v.reload&&!v.fire&&v.aim)
  b.down('Mouse0');b.down('KeyW');b.reset()
  const q=b.read(0,0)
  assert.ok(!q.aim&&!q.fire&&!q.f)
})

import {turn} from '../src/aim.js'
import {defaults} from '../src/bindings.js'
test('la sensibilidad angular depende de los deltas, no de la resolución',()=>{
  const p=defaults()
  const [yaw,pitch]=turn(p,0,0,100,50,false)
  const half=turn(p,0,0,50,25,false)
  const full=turn(p,...half,50,25,false)
  assert.ok(Math.abs(yaw-full[0])<1e-5)
  assert.ok(pitch<0)
  p.vertical=true
  assert.ok(turn(p,0,0,100,50,true)[1]>0)
  assert.ok(turn(p,0,0,100,50,true)[0]<yaw)
})
