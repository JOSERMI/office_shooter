import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Object3D} from 'three'
import {Game} from '../src/sim.js'
import {effects} from '../src/effects.js'
import {perspective} from '../src/view.js'
import {stateReader,stateWriter} from '../src/wire.js'

function fixture(){
  const g=new Game(),p=g.players[0]
  Object.assign(p,{x:0,z:5,bot:false})
  return {g,p}
}
test('metal, madera, concreto, suelo y cielo sin marca',()=>{
  const {g,p}=fixture()
  for(const [x,pitch,kind] of [[0,0,2],[-2,0,1],[-12,0,0],[0,-.7,0],[0,1,null]]){
    Object.assign(p,{x,pitch})
    g.trace(p)
    assert.equal(p.impact?.[6]??null,kind)
    if(kind!==null)assert.deepEqual(p.impact.slice(3,6),pitch?[0,1,0]:[0,0,1])
  }
})
test('el impacto es privado y no aparece detrás de jugadores ni humo',()=>{
  const {g,p}=fixture()
  g.shoot(p)
  const packet=perspective(g,{id:0})
  assert.deepEqual(stateReader()(stateWriter()({...packet,type:'state'})).players[0].impact,p.impact)
  for(const m of [{id:1},{id:3},{id:0,late:true}])assert.ok(!('impact' in perspective(g,m).players[0]))
  g.clouds=[{x:0,z:3,r:1}];g.trace(p)
  assert.equal(p.impact,null)
  g.clouds=[]
  Object.assign(g.players[1],{x:0,z:3})
  g.trace(p);assert.equal(p.impact,null)
})
test('efectos acotados, gravedad, movimiento reducido y limpieza de ronda',()=>{
  for(const budget of [1,2,4]){
    const {g,p}=fixture(),scene=new Scene(),fx=effects(budget===1,budget===4)
    const step=(motion=1,yaw=0)=>fx.step(scene,g,p,yaw,0,1/60,motion)
    step()
    const [marks,chips,cases,light]=scene.children[0].children
    const o=new Object3D()
    const height=()=>{cases.getMatrixAt(0,o.matrix);return o.matrix.elements[13]}
    g.shoot(p);step()
    assert.equal(marks.count,1)
    assert.equal(chips.count,budget*3)
    assert.equal(cases.count,1)
    const y=height()
    for(let i=0;i<8;i++)step()
    assert.ok(height()>y)
    for(let i=0;i<40;i++)step()
    assert.ok(height()<y&&height()>=.02)
    assert.equal(chips.count,0)
    for(let i=0;i<120;i++){g.shoot(p);step()}
    assert.equal(marks.count,10*budget)
    assert.equal(cases.count,5*budget)
    assert.ok(chips.count<=12*budget)
    assert.ok(step(1,.4).turn>0)
    assert.equal(step(0,.8).turn,0)
    assert.equal((light?.intensity||0)+cases.count+chips.count,0)
    g.spawn();step()
    assert.equal(marks.count,0)
    fx.reset();assert.equal(scene.children.length,0)
  }
})

import {maps} from '../src/maps.js'
test('gotas al recibir daño: una tanda por golpe, caen, manchan un rato y respetan cada superficie',()=>{
  for(const budget of [1,2,4]){
    const {g,p}=fixture(),v=g.players[3],scene=new Scene(),fx=effects(budget===1,budget===4)
    Object.assign(v,{x:0,z:2,y:0,floor:0,hurt:0})
    const step=(gore=true,motion=1)=>fx.step(scene,g,p,0,0,1/60,motion,maps[0],gore)
    step()
    const blood=scene.children[0].children.at(-1),o=new Object3D()
    const heights=()=>Array.from({length:blood.count},(_,i)=>{blood.getMatrixAt(i,o.matrix);return o.matrix.elements[13]})
    v.hurt=.28;step()
    const burst=blood.count
    assert.ok(burst>=5&&burst<=13)
    assert.ok(heights().every(y=>y>.8&&y<1.6),'salen del cuerpo')
    // The same hit fading is not a new one. Another one before it ends is.
    v.hurt=.2;step();v.hurt=.1;step();assert.equal(blood.count,burst)
    v.hurt=.28;step();assert.equal(blood.count,Math.min(30*budget,burst*2))
    v.hurt=0
    for(let i=0;i<100;i++)step()
    assert.ok(blood.count&&heights().every(y=>y<.03),'quedan en el piso')
    for(let i=0;i<200;i++)step()
    assert.equal(blood.count,0,'y se van solas')
    // A kill from out of sight bodies too, once.
    Object.assign(v,{hp:0,deathAt:7,x:0,z:2});step()
    assert.ok(blood.count>burst);const fatal=blood.count
    step();assert.equal(blood.count,fatal)
    for(let i=0;i<400;i++){v.hurt=i%2?.28:0;step()}
    assert.ok(blood.count<=30*budget)
    // Off, without motion, in the gallery and for someone unseen: nothing.
    step(false);assert.equal(blood.count,0)
    v.hurt=0;step();v.hurt=.28;step(true,0);assert.equal(blood.count,0)
    g.range=true;v.hurt=0;step();v.hurt=.28;step();assert.equal(blood.count,0);g.range=false
    v.hurt=0;step();v.x=undefined;v.hurt=.28;step();assert.equal(blood.count,0)
    fx.reset()
  }
})
test('en un techo las gotas quedan en el techo y las que se pasan del borde siguen hasta el piso',()=>{
  const {g,p}=fixture(),v=g.players[3],scene=new Scene(),fx=effects(false,true)
  Object.assign(p,{x:-13,z:-1.6,y:5.6,floor:5.6})
  Object.assign(v,{x:-10.3,z:-3.5,y:5.6,floor:5.6,hurt:0})
  const step=()=>fx.step(scene,g,p,0,0,1/60,1,maps[0],true)
  step()
  for(let n=0;n<4;n++){v.hurt=.28;step();v.hurt=0;step()}
  for(let i=0;i<110;i++)step()
  const blood=scene.children[0].children.at(-1),o=new Object3D(),seen=new Set()
  for(let i=0;i<blood.count;i++){blood.getMatrixAt(i,o.matrix);seen.add(Math.round(o.matrix.elements[13]*10)/10)}
  // The machine room on that roof is one more surface to land on.
  assert.ok(seen.has(0)&&seen.has(5.6)&&[...seen].every(y=>[0,5.6,6.3].includes(y)),[...seen].join())
})
test('el golpe a un rival se ve sólo si el rival está a la vista',()=>{
  const {g,p}=fixture(),v=g.players[3]
  Object.assign(p,{x:0,z:9});Object.assign(v,{x:0,z:4,hurt:.28})
  assert.equal(perspective(g,{id:0}).players[3].hurt,.28)
  Object.assign(v,{x:0,z:-9})
  assert.ok(!('hurt' in perspective(g,{id:0}).players[3]))
})
