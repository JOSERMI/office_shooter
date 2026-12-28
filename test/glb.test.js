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

import {animateGuard} from '../src/guard.js'
test('mezcla de locomoción y recarga sobre instancias GLB independientes',async()=>{
  const file=await readRig('guardia'),a=animateGuard(file),b=animateGuard(file)
  assert.equal(file.animations.length,17)
  const bone=(o,name)=>o.getObjectByName(name)
  const state={weapon:2,moving:true,vz:-4,yaw:0,pitch:.2,reload:.775}
  for(let i=0;i<12;i++)a.advance(state,1/60)
  assert.ok(Math.abs(bone(a,'ThighL').rotation.x)>.24)
  assert.ok(bone(a,'ForeL').rotation.x<-.35)
  assert.equal(Math.abs(bone(b,'ForeL').rotation.x),0)
  assert.notEqual(bone(a,'Guard_fabric').skeleton,bone(b,'Guard_fabric').skeleton)
  const palettes=new Set()
  a.traverse(m=>{if(m.isSkinnedMesh)palettes.add(m.skeleton)})
  assert.equal(palettes.size,1)
  assert.equal(bone(a,'Guard_fabric').geometry,bone(b,'Guard_fabric').geometry)
  for(let i=0;i<24;i++)a.advance({y:0,crouch:true},.04)
  assert.ok(bone(a,'Hips').position.y<.6)
  for(let i=0;i<24;i++)a.advance({},.04,false,true)
  assert.equal(a.advance({},.02,false,true),false)
  assert.equal(a.advance({},.02),true)
  assert.ok(bone(a,'Hips').position.y>.9)
  for(const anim of file.animations)for(const track of anim.tracks)assert.ok(track.values.every(Number.isFinite))
})

import {animatedArm} from '../src/weapon-rig.js'
import {arms,reloadTime} from '../src/arsenal.js'
test('cinco GLB comparten las piezas animadas entre primera y tercera persona',async()=>{
  for(const {name,id} of arms){
    const file=await readRig(name.toLowerCase())
    assert.deepEqual(file.animations.map(a=>a.name),['Cycle','Reload','Equip'])
    const a=animatedArm(file,id),b=animatedArm(file,id,false)
    assert.ok(a.tip.position.z<-.35)
    assert.equal(a.getObjectByName('SupportHand').visible,true)
    assert.equal(b.getObjectByName('SupportHand').visible,false)
    for(let i=0;i<60;i++)a.animate({},1/60)
    const action=a.getObjectByName(id===3?'pump':'Action')
    a.animate({serial:1,flash:.105},.01)
    a.animate({serial:1,flash:0},id>=3?.32:.055)
    assert.ok(Math.abs(action.position.z)>.02,name)
    const hand=a.getObjectByName('SupportHand')
    a.animate({ammo:1,reload:reloadTime(id)/2},.01)
    assert.ok(hand.position.y<-.08)
    assert.ok(a.getObjectByName('Magazine').scale.x<.01)
    a.animate({ammo:1,reload:0,swap:.19},1)
    assert.ok(a.getObjectByName('Receiver').position.y<-.19)
    a.animate({},1)
    a.animate({},1/60)
    assert.ok(Math.abs(a.getObjectByName('Receiver').position.y)<1e-6)
    assert.ok(Math.abs(b.getObjectByName('Receiver').position.y)<1e-6)
  }
})

import {dress,reflections} from '../src/outfitting.js'
test('las variantes PBR conservan buffers y cambian tela, equipo y metal',async()=>{
  const file=await readRig('guardia')
  const a=dress(animateGuard(file)),b=dress(animateGuard(file),{team:1,style:2,glove:1})
  const fabric=a.getObjectByName('Guard_fabric'),red=b.getObjectByName('Guard_fabric')
  assert.equal(fabric.geometry.index,red.geometry.index)
  assert.notDeepEqual(fabric.geometry.attributes.color.array,red.geometry.attributes.color.array)
  assert.notEqual(fabric.material.map,red.material.map)
  assert.equal(fabric.material.metalnessMap,fabric.material.roughnessMap)
  assert.ok(fabric.material.normalMap.isDataTexture)
  assert.ok(a.getObjectByName('Guard_glass').material.roughness<.2)
  const arm=await readRig('pulso')
  const gun=paint=>dress(animatedArm(arm,2),{paint}).getObjectByName('Receiver').children[0]
  const x=gun(0),y=gun(1)
  assert.ok(x.material.isMeshStandardMaterial)
  assert.notDeepEqual(x.geometry.attributes.color.array,y.geometry.attributes.color.array)
  assert.equal(x.material,y.material)
  assert.ok(reflections().image.data.some(v=>v>1))
})

// Sample the complete exported repertoire. Reject tracks that silently lost
// their target when a rig node was renamed and keys outside the clip.
test('32 clips GLB con pistas reproducibles y enlaces válidos',async()=>{
  let count=0
  for(const name of ['guardia',...arms.map(a=>a.name.toLowerCase())]){
    const {scene,animations}=await readRig(name)
    for(const clip of animations){
      assert.ok(clip.duration>0&&clip.validate(),name+' / '+clip.name)
      for(const track of clip.tracks){
        const [node,key]=track.name.split('.')
        const target=scene.getObjectByName(node)
        assert.ok(target?.[key],track.name)
        assert.ok(track.times[0]>=0&&track.times.at(-1)<=clip.duration+1e-5)
        const sample=track.createInterpolant()
        for(let i=0;i<=12;i++){
          const values=sample.evaluate(i*clip.duration/12)
          assert.ok(values.every(Number.isFinite))
          if(key==='quaternion')assert.ok(Math.abs(1-Math.hypot(...values))<1e-4)
        }
      }
      count++
    }
  }
  assert.equal(count,32)
})

test('el visor sigue el apuntado prolongado sin acumular giro sobre los clips',async()=>{
  const op=animateGuard(await readRig('guardia'))
  const look={aim:true,pitch:.55}
  for(let i=0;i<80;i++)op.advance(look,1/60)
  const head=op.getObjectByName('Head'),q=head.quaternion.clone()
  for(let i=0;i<300;i++)op.advance(look,1/60)
  assert.ok(head.quaternion.angleTo(q)<.001)
  op.advance({pitch:-.55},1/60)
  assert.ok(head.quaternion.angleTo(q)>.5)
})

test('las diagonales se mezclan sin saltar al cruzar 45 grados y el pecho se recupera',async()=>{
  const file=await readRig('guardia')
  const a=animateGuard(file),b=animateGuard(file)
  for(let i=0;i<18;i++){
    for(const [actor,vx] of [[a,3.001],[b,2.999]])actor.advance({vx,vz:-3,moving:true},1/60)
  }
  const joint=(o,id)=>o.getObjectByName(id).rotation
  assert.ok(Math.abs(joint(a,'ThighL').z-joint(b,'ThighL').z)<.004)
  a.advance({yaw:.5},.05)
  assert.ok(Math.abs(joint(a,'Chest').y)>.02)
  for(let i=0;i<120;i++)a.advance({yaw:.5},1/60)
  assert.ok(Math.abs(joint(a,'Chest').y)<.001&&Math.abs(joint(a,'Chest').x)<.015)
})
