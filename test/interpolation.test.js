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
