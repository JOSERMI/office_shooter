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
