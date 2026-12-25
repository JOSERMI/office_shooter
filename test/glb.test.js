import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3,Vector3} from 'three'
export async function readRig(name){
  const file=readFileSync('assets/rig/'+name+'.glb')
  assert.equal(file.toString('ascii',0,4),'glTF')
  assert.equal(file.readUInt32LE(4),2)
  assert.equal(file.readUInt32LE(8),file.length)
  return new GLTFLoader().parseAsync(Uint8Array.from(file).buffer,'')
}
test('GLB original con articulaciones, pesos normalizados y escala del operador',async()=>{
  const {scene}=await readRig('guardia')
  let weighted=0,meshes=0
  scene.traverse(o=>{
    if(!o.isSkinnedMesh)return
    meshes++
    assert.ok(o.material.isMeshStandardMaterial)
    const {skinWeight:w,skinIndex:j,_zone}=o.geometry.attributes
    assert.equal(w.count,_zone.count)
    for(let i=0;i<w.count;i++){
      assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6)
      assert.ok(j.getX(i)<o.skeleton.bones.length&&j.getY(i)<o.skeleton.bones.length)
      if(w.getX(i)*w.getY(i)>0)weighted++
    }
  })
  assert.equal(meshes,4)
  assert.ok(weighted>600)
  const socket=scene.getObjectByName('Socket')
  assert.ok(socket.isBone&&socket.parent.name==='Carry')
  const size=new Box3().setFromObject(scene,true).getSize(new Vector3())
  assert.ok(size.y>1.8&&size.y<1.9&&size.x<.9)
})
