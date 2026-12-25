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

test('seis uniformes con igual esqueleto y geometría identificable',()=>{
 const keys=new Set()
 for(let team=0;team<2;team++)for(let style=0;style<3;style++){
   const o=operator(team,style,2)
   assert.equal(o.userData.style,style)
   assert.ok(new Box3().setFromObject(o).max.z<.38)
   let n=0;o.traverse(x=>{if(x.isMesh)n+=x.geometry.attributes.position.count})
   keys.add(n)
 }
 assert.ok(keys.size>=4)
})

test('cinco longitudes, cargador y retroceso al cambiar de arma',()=>{
 const lengths=new Set()
 for(let i=0;i<5;i++){
   const g=hands(i);lengths.add(g.muzzle)
   assert.equal(g.animate({ammo:0,reload:0}),0)
   assert.ok(g.animate({ammo:0,reload:.35,flash:.1})>0)
 }
 assert.equal(lengths.size,5)
})

import {grain} from '../src/swatch.js'
test('tejido compartido sin descarga, visor y pivote de cuello independientes',()=>{
  assert.equal(grain.image.data.length,256*256*4)
  assert.equal(grain.generateMipmaps,true)
  for(let k=0;k<4;k++){
    const data=grain.image.data.filter((_,i)=>i%4===k)
    assert.ok(new Set(data).size>=4)
  }
  const a=operator(1),b=operator(1)
  const face=a.bones.head.children[0],other=b.bones.head.children[0]
  assert.ok(face.geometry.attributes.insignia.array.includes(3))
  assert.equal(face.geometry,other.geometry)
  a.bones.head.rotation.x=.2
  assert.equal(Math.abs(b.bones.head.rotation.x),0)
  assert.ok(Math.abs(a.bones.head.getWorldPosition(new Vector3()).y-1.576)<.01)
})

test('las costuras de un bisel no separan las normales',async()=>{
  const {cushion}=await import('../src/shapes.js')
  const {Group}=await import('three')
  const {position,normal}=cushion(new Group(),0,0,0,0,1,1,1).geometry.attributes
  const seen=new Map()
  for(let i=0;i<position.count;i++){
    const k=new Vector3().fromBufferAttribute(position,i).toArray().join()
    const n=new Vector3().fromBufferAttribute(normal,i)
    if(seen.has(k))assert.ok(seen.get(k).distanceTo(n)<1e-6)
    seen.set(k,n)
  }
  assert.ok(seen.size<position.count)
})
