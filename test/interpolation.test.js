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

test('195 ms entre estados suavizan solo posiciones remotas visibles y vigentes',()=>{
  const f=new RemoteFrames()
  const push=(tick,x,now,round=1,seen=true)=>f.push({tick,match:2,phase:'live',round,
    players:[{x,hp:100,z:0,yaw:0},seen?{x,z:0,seen,yaw:0}:{alive:true}]},now)
  push(3,1,50)
  assert.equal(push(12,2,245),true)
  assert.equal(f.sample(245,0).players[0].x,2)
  assert.equal(f.sample(245,0).players[1].x,1)
  const mid=f.sample(280,0).players[1].x
  assert.ok(mid>1&&mid<2)
  assert.equal(f.sample(330,0).players[1].x,2)
  push(21,3,440,2)
  assert.equal(f.sample(440,0).players[1].x,3)
  push(30,4,635,2,false)
  assert.equal(f.sample(635,0).players[1].x,undefined)
  push(39,5,830,2)
  assert.equal(f.sample(830,0).players[1].x,5)
})

test('una ráfaga tras 195 ms conserva la transición al estado más reciente',()=>{
  const f=new RemoteFrames()
  const push=(tick,x,now,round=1)=>f.push({tick,match:1,phase:'live',round,
    players:[{x,z:0,hp:100,yaw:0}]},now)
  push(3,1,50)
  push(12,2,245)
  push(15,2.2,246)
  push(18,2.4,247)
  assert.equal(f.frames.length,2)
  assert.ok(f.sample(247,1).players[0].x<1.1)
  assert.equal(f.sample(247,0).players[0].x,2.4)
  assert.equal(f.sample(330,1).players[0].x,2.4)
  push(27,3,442)
  push(30,4,443,2)
  assert.equal(f.sample(443,1).players[0].x,4)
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
