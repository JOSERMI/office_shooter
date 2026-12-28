import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Box3} from 'three'
import {animateGuard} from '../src/guard.js'
import {dress} from '../src/outfitting.js'
import {operator} from '../src/models.js'
import {fitCostume} from '../src/costumes.js'
import {styles} from '../src/skin.js'

test('cada conjunto sirve en ambos bandos y mantiene las poses GLB y de reserva',async()=>{
  const file=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('assets/rig/guardia.glb')).buffer,'')
  const keys=new Set()
  for(const team of [0,1])for(const {kit} of styles){
    const {style,glove}=kit,o=operator(team,style,glove)
    const h=o.bones.head.children[0]
    assert.ok(!keys.has(h.geometry))
    keys.add(h.geometry)
    o.detail(true);o.equip(0,kit.paint);o.detail(false)
    assert.ok(new Box3().setFromObject(o).max.y>1.7)
    const human=dress(animateGuard(file),{team,...kit})
    fitCostume(human,team,style)
    const face=human.getObjectByName('Face')
    assert.ok(face?.isMesh)
    assert.equal(face.geometry,o.getObjectByName('Face').geometry)
    const {position,uv,normal}=face.geometry.attributes
    assert.ok(position.count>600)
    for(let i=0;i<position.count;i++){
      assert.equal(4*Math.floor((1-uv.getY(i))*4)+Math.floor(uv.getX(i)*4),style)
      assert.ok(Number.isFinite(position.getZ(i)+normal.getZ(i)))
    }
    assert.equal(human.getObjectByName('helmet').parent.name,'Head')
    if(style>=3){
      assert.equal(human.getObjectByName('Outfit').parent.name,'Chest')
      const tile=({3:0,4:1,8:2,10:3,11:4,12:5,13:6,7:7})[style]
      const shirt=human.getObjectByName('Cloth')
      if(tile===undefined)assert.equal(shirt,undefined)
      else{
        assert.equal(shirt.geometry,o.getObjectByName('Cloth').geometry)
        const {position,uv,normal,color}=shirt.geometry.attributes
        for(const attr of [position,uv,normal,color])assert.ok(attr.array.every(Number.isFinite))
        for(let i=0;i<uv.count;i++){
          assert.equal(3*Math.floor((1-uv.getY(i))*3)+Math.floor(uv.getX(i)*3),tile)
        }
      }
      let kept=0
      human.traverse(m=>{if(m.isSkinnedMesh)kept+=m.geometry.index.count})
      assert.ok(kept>1000)
    }
    human.advance({weapon:2,moving:true,vz:3},.016)
    assert.ok(human.socket.parent)
  }
})

test('materiales y costuras de P15 mantienen las posiciones originales',()=>{
  for(const style of [5,6,7,9,10,13]){
    const o=operator(0,style)
    const body=o.getObjectByName('Outfit').children[0]
    for(const a of Object.values(body.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
    if(style===7||style===9)assert.ok(body.geometry.attributes.insignia.array.includes(4))
    o.detail(true);o.detail(false)
    assert.equal(o.userData.style,style)
  }
  assert.equal(styles[7].name,'Doctor Doom')
  assert.equal(styles[9].name,'Gerencia')
})

test('el detalle lejano conserva las prendas con un presupuesto menor y recupera la malla cercana',()=>{
  let full=0,far=0
  for(const {kit:{style}} of styles){
    const actor=operator(0,style)
    actor.equip(2)
    const face=actor.getObjectByName('Face')
    const original=face.geometry
    const parts=[]
    for(const name of ['Outfit','helmet'])actor.getObjectByName(name)?.traverse(o=>{if(o.isMesh)parts.push(o)})
    const total=()=>parts.reduce((sum,m)=>sum+m.geometry.index.count/3,0)
    const near=total()
    full+=near
    actor.detail(true)
    assert.notEqual(face.geometry,original)
    assert.ok(total()<near*.62,style+' no ahorra geometría')
    far+=total()
    for(const mesh of parts){
      const geo=mesh.geometry
      for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite))
      assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count))
    }
    actor.detail(false)
    assert.equal(face.geometry,original)
    assert.equal(total(),near)
  }
  assert.ok(far<full*.35)
  console.log('14 atuendos, cabeza y torso en triángulos',full,'cerca,',far,'lejos')
})

import {expression} from '../src/heads.js'
test('párpados independientes, sin deformar anteojos, pelo ni capuchas',()=>{
  const a=operator(0,9),b=operator(0,9)
  const eye=a.getObjectByName('Face'),other=b.getObjectByName('Face')
  assert.equal(eye.geometry,other.geometry)
  expression(a,2.28,0)
  assert.equal(eye.morphTargetInfluences[0],1)
  assert.equal(other.morphTargetInfluences[0],0)
  const {position}=eye.geometry.attributes,delta=eye.geometry.morphAttributes.position[0]
  assert.ok(delta.array.some(n=>n!==0))
  for(let i=0;i<position.count;i++)if(position.getY(i)>.11||position.getZ(i)>0)assert.equal(delta.getY(i),0)
  a.detail(true);expression(a,3,0);a.detail(false)
  expression(a,3,0)
  assert.equal(eye.morphTargetInfluences[0],0)
  assert.ok(!operator(0,7).getObjectByName('Face').morphTargetInfluences)
})

test('mangas ajustadas al brazo comparten índices, preservan pesos y el panel usa su propia celda',async()=>{
  const file=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('assets/rig/guardia.glb')).buffer,'')
  const uniform=style=>dress(animateGuard(file),{team:0,style,glove:0}).getObjectByName('Guard_fabric').geometry
  const jersey=uniform(3),jacket=uniform(9)
  assert.equal(jersey.index,jacket.index)
  const {skinWeight:w,_zone:zone,position:p}=jersey.attributes
  let seam=0
  for(let i=0;i<p.count;i++)if(zone.getX(i)>=5){
    assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6)
    if(zone.getX(i)===7){
      assert.ok(p.getY(i)>1.1&&p.getY(i)<1.5)
      seam++
    }
  }
  assert.ok(seam>24)
  const panel=operator(1,9).getObjectByName('Satin')
  const uv=panel.geometry.attributes.uv
  for(let i=0;i<uv.count;i++)assert.ok(uv.getX(i)>2/3&&uv.getY(i)<1/3)
})
