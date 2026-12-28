import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {operator} from '../src/models.js'
import {styles} from '../src/skin.js'

const guard=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('assets/rig/guardia.glb')).buffer,'')

test('la pelvis se articula entre columna y cadera sin modificar el esqueleto',()=>{
  const body=guard.scene.getObjectByName('Guard_rubber')
  const {skinWeight:w,skinIndex:j}=body.geometry.attributes
  const names=body.skeleton.bones.map(b=>b.name)
  assert.equal(names.length,24)
  let blended=0
  for(let i=0;i<w.count;i++){
    if(names[j.getX(i)]==='Hips'&&names[j.getY(i)]==='Spine'&&w.getY(i)>0&&w.getX(i)>0)blended++
  }
  assert.ok(blended>=36)
})

test('la cintura del modelo ligero cubre el comienzo de ambas piernas en los dos niveles',()=>{
  for(const {kit} of styles){
    const guy=operator(0,kit.style,kit.glove)
    guy.equip(2,kit.paint)
    for(const far of [false,true,false]){
      guy.detail(far)
      const vest=guy.bones.upper.children[0]
      guy.updateMatrixWorld(true)
      let seam=0
      vest.traverse(m=>{
        if(!m.isMesh)return
        const p=m.geometry.attributes.position
        for(let i=0;i<p.count;i++){
          const height=p.getY(i)+m.matrixWorld.elements[13]
          if(height<.89&&height>.77&&Math.abs(p.getX(i))<.18)seam++
        }
      })
      assert.ok(seam>3,'estilo '+kit.style+' a distancia '+far)
    }
  }
})

import * as T from 'three'
import {grip} from '../src/grip.js'
import {bake,distanceDetail} from '../src/shapes.js'

test('pulgar y cuatro dedos envuelven el arma y se simplifican a distancia',()=>{
  for(const right of [false,true]){
    const hand=new T.Group(),digits=new T.Group()
    hand.add(digits)
    grip(hand,digits,0x414347,right,0,0,0)
    let fingers=0,thumbs=0
    hand.traverse(part=>{
      if(!part.userData.nearOnly)return
      if(part.parent.parent===digits)fingers++
      else thumbs++
      const {position,normal}=part.geometry.attributes
      assert.ok(position.array.every(Number.isFinite))
      for(let i=0;i<normal.count;i++)assert.ok(Math.abs(new T.Vector3().fromBufferAttribute(normal,i).length()-1)<.001)
    })
    assert.equal(fingers,4)
    assert.equal(thumbs,1)
    const mesh=bake(hand,false,true).children[0],near=mesh.geometry
    distanceDetail(mesh,true)
    assert.ok(mesh.geometry.index.count<near.index.count/3)
    distanceDetail(mesh,false)
    assert.equal(mesh.geometry,near)
  }
})

import {trousers,cargo,kneePad} from '../src/trousers.js'

test('el pantalón conserva la silueta, los colores y la flexión de cadera y rodilla',()=>{
  for(const side of [-1,1]){
    const g=new T.Group()
    trousers(g,0x555555,side)
    kneePad(g,side);cargo(g,side)
    const mesh=bake(g,false,true).children[0]
    const original=mesh.geometry
    distanceDetail(mesh,true)
    assert.ok(mesh.geometry.index.count<original.index.count*.45)
    for(const geo of [original,mesh.geometry]){
      geo.computeBoundingBox()
      assert.ok(geo.boundingBox.max.y>.94&&geo.boundingBox.min.y<.15)
      assert.ok(geo.attributes.color.array.every(Number.isFinite))
    }
  }
  const mesh=guard.scene.getObjectByName('Guard_fabric')
  const {skinIndex:j,skinWeight:w}=mesh.geometry.attributes
  const pairs=new Set()
  for(let i=0;i<j.count;i++)if(w.getX(i)*w.getY(i)>0){
    pairs.add([j.getX(i),j.getY(i)].map(n=>mesh.skeleton.bones[n].name).join('-'))
  }
  for(const s of ['L','R']){
    assert.ok(pairs.has('Calf'+s+'-Thigh'+s))
    assert.ok(pairs.has('Thigh'+s+'-Hips'))
  }
})

import {pose} from '../src/pose.js'

test('las suelas apoyan en los seis ciclos GLB y los dedos flexionan al despegar',()=>{
  const mixer=new T.AnimationMixer(guard.scene)
  const shoe=guard.scene.getObjectByName('Guard_rubber')
  const {position:p,skinIndex:j,skinWeight:w}=shoe.geometry.attributes
  const points=[]
  let toes=0
  for(let i=0;i<p.count;i++)if(shoe.skeleton.bones[j.getX(i)].name.startsWith('Foot')){
    if(p.getY(i)<.008)points.push(i)
    if(w.getY(i)>.5&&shoe.skeleton.bones[j.getY(i)].name.startsWith('Toe'))toes++
  }
  assert.ok(points.length>=100&&toes>=40)
  const v=new T.Vector3()
  for(const name of ['Idle','Walk','Run','Strafe','Crouch','Sneak']){
    const clip=guard.animations.find(c=>c.name===name)
    const action=mixer.clipAction(clip).play()
    let error=0
    for(let i=0;i<80;i++){
      mixer.setTime(i*clip.duration/80)
      guard.scene.updateMatrixWorld(true)
      let min=Infinity
      for(const index of points){
        shoe.getVertexPosition(index,v)
        min=Math.min(min,v.y)
      }
      error=Math.max(error,Math.abs(min))
    }
    console.log(name,'máximo de apoyo en mm',Math.round(error*1000))
    assert.ok(error<.012,name+' '+error)
    action.stop()
  }
})

test('al dar un paso o agacharse el modelo ligero mantiene una suela nivelada',()=>{
  const guy=operator(1,3)
  guy.equip()
  for(let i=0;i<120;i++){
    pose(guy,{vx:i<60?3:0,vz:2,moving:true,crouch:i>60},1/60,false,false)
    guy.updateMatrixWorld(true)
    const height=ankle=>new T.Vector3(0,-.106,0).applyMatrix4(ankle.matrixWorld).y
    const y=Math.min(height(guy.bones.ankleL),height(guy.bones.ankleR))
    assert.ok(Math.abs(y)<.0001,'error de apoyo '+y)
  }
})

test('las piernas ligeras comparten una malla, con seis articulaciones propias por jugador',()=>{
  const a=operator(0,3),b=operator(0,3)
  a.equip(2);b.equip(2)
  const legs=a.getObjectByName('Legs'),other=b.getObjectByName('Legs')
  assert.equal(legs.skeleton.bones.length,6)
  assert.equal(legs.geometry,other.geometry)
  assert.notEqual(legs.skeleton,other.skeleton)
  for(const far of [true,false]){
    a.detail(far)
    a.position.set(9,0,4)
    a.rotation.y=.8
    pose(a,{vx:2,vz:1,moving:true},.05,false,false)
    a.updateMatrixWorld(true)
    const {skinIndex:j,position:p}=legs.geometry.attributes
    const used=new Set()
    let low=1
    for(let i=0;i<p.count;i++){
      const v=legs.getVertexPosition(i,new T.Vector3())
      used.add(j.getX(i))
      low=Math.min(low,v.y)
      assert.ok(v.length()<1.2)
    }
    assert.equal(used.size,6)
    assert.ok(Math.abs(low)<.018)
  }
})
