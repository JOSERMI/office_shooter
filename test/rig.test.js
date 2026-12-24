import {operator,hands} from '../src/models.js'
import {Box3,Vector3} from 'three'
import test from 'node:test'
import assert from 'node:assert/strict'
test('operadores adultos con articulaciones equivalentes y cámara separada',()=>{
 const a=operator(0),b=operator(1)
 for(const o of [a,b]){
   const size=new Box3().setFromObject(o).getSize(new Vector3())
   assert.ok(size.y>1.78&&size.y<2)
   assert.ok(o.bones.left&&o.bones.right&&o.bones.upper)
 }
 assert.deepEqual(Object.keys(a.bones),Object.keys(b.bones))
 assert.equal(hands().getObjectByName('head'),undefined)
})
