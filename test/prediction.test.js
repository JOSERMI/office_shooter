import test from 'node:test'
import assert from 'node:assert/strict'
import {Predictor} from '../src/prediction.js'
import {move,DT} from '../src/sim.js'
import {maps,blocked} from '../src/maps.js'
import {decode} from '../src/protocol.js'
test('predicción y reconciliación a 20, 50 y 100 ms, sin cruzar coberturas',()=>{
  for(const lag of [20,50,100]){
    const p={hp:100,x:0,z:15,yaw:0},local=new Predictor(),map=maps[0],q=[]
    const sample={match:1,phase:'live',round:1,players:[p],ack:0}
    local.sync(map,sample,0)
    for(let i=0;i<240;i++){
      q.push(decode(local.step({f:i<190?1:0,r:0,yaw:0,pitch:0})))
      if(q.length>Math.ceil(lag/1000/DT)){
        const u=q.shift()
        move(map,p,u,DT);sample.ack=u.seq
        if(i%3===0)local.sync(map,sample,0)
      }
      assert.ok(!blocked(map,local.player.x,local.player.z))
    }
    for(const u of q){move(map,p,u,DT);sample.ack=u.seq}
    local.sync(map,sample,0)
    assert.equal(local.current(1).z,p.z)
    assert.ok(p.z>0)
    assert.equal(local.pending.length,0)
  }
})

import {hitTest} from '../src/sim.js'
import {eye} from '../src/maps.js'
test('la misma secuencia de pasos fijos a 30, 60 y 120 FPS llega al mismo punto',()=>{
  const result=[]
  for(const fps of [30,60,120]){
    const p={x:0,z:15,yaw:0}
    let step=0
    for(let frame=1;frame<=fps*2;frame++){
      while(step<Math.floor(frame*60/fps)){
        move(maps[0],p,{f:1,jump:step===10},DT)
        if(step===20)assert.ok(p.y>0)
        step++
      }
    }
    assert.equal(p.y,0);result.push(p.z)
  }
  assert.ok(Math.max(...result)-Math.min(...result)<.05)
})
test('al agacharse bajan la cámara y la zona de daño',()=>{
  const a={x:0,z:9,team:0,hp:100},v={x:0,z:4,team:1,hp:100}
  assert.ok(hitTest(maps[0],[a,v],a,0,0))
  v.crouch=true;assert.equal(hitTest(maps[0],[a,v],a,0,0),null)
  a.crouch=true;assert.ok(eye(a)<1)
  assert.ok(hitTest(maps[0],[a,v],a,0,0))
})
