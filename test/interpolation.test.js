import {RemoteFrames,Events} from '../src/interpolation.js'
import assert from 'node:assert/strict'
import test from 'node:test'
test('interpolación acotada ante retrasos, eventos sin duplicados',()=>{
  const stream=new RemoteFrames()
  for(let tick=1;tick<200;tick++)stream.push({tick,round:1,players:[{x:tick,z:0,yaw:0,hp:100}]},tick*50+(tick%3)*8)
  stream.push({tick:4},11000)
  assert.equal(stream.frames.length,7)
  assert.equal(stream.sample(12000,1).players[0].x,199)
  assert.equal(stream.sample(9900,0).players[0].x,199)
  const e=new Events(),receiver=new Events()
  for(let i=0;i<50;i++){
    const v=e.add('kill',{})
    assert.ok(receiver.accept(v));assert.ok(!receiver.accept(v))
  }
  assert.equal(e.log.length,24)
})

import {Predictor,frameSeconds} from '../src/prediction.js'
import {maps} from '../src/maps.js'
test('428 ms sin cuadros descartan posiciones viejas y limitan la deuda de entrada LAN',()=>{
  const frames=new RemoteFrames(),p=new Predictor()
  const update=(tick,x,now,seen=true)=>{
    const state={tick,match:1,round:1,phase:'live',ack:0,
      players:[{x:0,y:0,z:6,yaw:0,hp:100,vx:0,vz:0},seen?{x,z:2,yaw:0,seen}:{alive:true}]}
    p.sync(maps[0],state,0,frames.push(state,now))
  }
  update(1,1,0)
  update(4,1.1,50)
  p.step({f:1,yaw:0,pitch:0})
  update(7,2,478)
  assert.equal(p.pending.length,0)
  assert.equal(p.seq,1)
  assert.equal(frames.sample(478,0).players[1].x,2)
  update(10,2.1,479)
  update(13,2.2,480)
  assert.equal(frames.sample(480,0).players[1].x,2.2)
  assert.equal(frames.delay,50)
  update(16,0,530,false)
  assert.equal(frames.sample(530,0).players[1].x,undefined)
  assert.equal(frameSeconds(428,true),1/60)
  assert.equal(frameSeconds(100,true),.1)
  assert.equal(frameSeconds(428,false),.12)
})
