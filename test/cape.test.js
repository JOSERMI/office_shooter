import test from 'node:test'
import assert from 'node:assert/strict'
import {operator} from '../src/models.js'
import {cape,hangCape} from '../src/cape.js'

function sample(fabric){
  const p=fabric.mesh.geometry.attributes.position
  return Array.from(p.array)
}
function distance(a,b){
  return Math.max(...a.map((n,i)=>Math.abs(n-b[i])))
}
const run={vz:-5.1,yaw:0}
test('hombros fijos, inercia propia y caída según la tela',()=>{
  const swing=[]
  for(const id of [7,10,13]){
    const a=cape(id,0),b=cape(id,0)
    const start=sample(a)
    assert.equal(a.mesh.material,b.mesh.material)
    assert.notEqual(a.mesh.geometry,b.mesh.geometry)
    for(let i=0;i<60;i++)a.advance(run,1/60)
    const moving=sample(a)
    assert.deepEqual(start,sample(b))
    assert.deepEqual(start.slice(0,75),moving.slice(0,75))
    assert.ok(distance(start,moving)>.16)
    swing.push(moving.at(-1))
    for(let i=0;i<150;i++)a.advance({},1/60,false,0)
    assert.ok(distance(start,sample(a))<.003)
    assert.ok(a.mesh.geometry.attributes.normal.array.every(Number.isFinite))
  }
  assert.ok(swing[1]>swing[0]&&swing[0]>swing[2])
})
test('capa continua entre niveles, sin estado compartido ni recursos colgados al cambiarse',()=>{
  const a=operator(1,13),b=operator(1,13)
  const f=hangCape(null,a,4)
  f.advance(run,.08)
  const before=sample(f)
  assert.equal(hangCape(f,b,4),f)
  assert.deepEqual(before,sample(f))
  assert.ok(b.getObjectByName('Cape'))
  assert.ok(!a.getObjectByName('Cape'))
  let disposed=false
  f.mesh.geometry.addEventListener('dispose',()=>{disposed=true})
  assert.equal(hangCape(f,operator(1,5),4),null)
  assert.ok(disposed&&!b.getObjectByName('Cape'))
})
test('la capa tolera saltos del reloj, cambios de dirección, agacharse y caer',()=>{
  const result=hz=>{
    const f=cape(7,1)
    for(let i=0;i<hz*2;i++){
      f.advance({vx:2,vz:-3,yaw:i/hz*.9},1/hz)
    }
    return sample(f)
  }
  assert.ok(distance(result(30),result(144))<.024)
  const f=cape(10,1)
  const start=sample(f)
  for(let i=0;i<90;i++)f.advance({crouch:true},1/60)
  assert.ok(distance(start,sample(f))>.15)
  for(let i=0;i<200;i++){
    f.advance({y:i%2?1:0,yaw:i%2?-3.14:3.14,vx:7},i%3?1/20:3,i>160)
    const xyz=sample(f)
    assert.ok(xyz.every(n=>Number.isFinite(n)&&Math.abs(n)<1.4))
  }
  f.reset();f.advance({},0,false,0)
  assert.deepEqual(start,sample(f))
})
