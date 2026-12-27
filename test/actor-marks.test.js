import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PlaneGeometry,MeshBasicMaterial,Matrix4,Vector3} from 'three'
import {actorMarks} from '../src/actor-marks.js'

test('contactos e indicadores respetan salto, ocultamiento y cambio de arena',()=>{
  const scene=new Group(),other=new Group()
  const marks=actorMarks(new PlaneGeometry(),new MeshBasicMaterial())
  const slots=Array.from({length:10},(_,i)=>{
    const actor=new Group()
    scene.add(actor)
    actor.position.set(i,.5,-2)
    actor.rotation.y=i*.2
    return {actor,groundY:.032-.5,ally:i<5}
  })
  slots[0].actor.visible=false
  marks.update(scene,slots)
  assert.equal(marks.contacts.count,9)
  assert.equal(marks.allies.count,4)
  const matrix=new Matrix4(),point=new Vector3()
  marks.contacts.getMatrixAt(0,matrix)
  point.setFromMatrixPosition(matrix)
  assert.ok(point.distanceTo(new Vector3(1,.032,-2))<1e-6)
  slots[1].actor.visible=false
  slots[2].ally=false
  marks.update(scene,slots)
  assert.equal(marks.contacts.count,8)
  assert.equal(marks.allies.count,2)
  marks.allies.getMatrixAt(0,matrix)
  assert.ok(point.setFromMatrixPosition(matrix).distanceTo(new Vector3(3,2.69,-2))<1e-6)
  marks.hide()
  assert.equal(marks.allies.visible,false)
  marks.update(other,slots)
  assert.equal(marks.contacts.count,0)
  assert.equal(marks.allies.count,0)
  assert.equal(marks.contacts.parent,other)
})
