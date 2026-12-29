import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {Texture} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {weave} from '../scripts/rig/weave.js'
import {tailor} from '../src/textiles.js'
import {styles} from '../src/skin.js'
import {fitCostume} from '../src/costumes.js'
import {animateGuard} from '../src/guard.js'
import {dress} from '../src/outfitting.js'

const guard=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('assets/rig/guardia.glb')).buffer,'')
const pack=await weave()
const apply=tailor(pack.patterns,[new Texture(),new Texture(),new Texture()])
function soldier(team,kit){
  const actor=dress(animateGuard(guard),{team,...kit})
  fitCostume(actor,team,kit.style)
  return actor
}
test('tejidos • el corte de El Topo conserva 25.628 triángulos y cada buffer de animación',()=>{
  const actor=soldier(0,styles[13].kit),original=new Map()
  let triangles=0
  actor.traverseVisible(mesh=>{
    if(!mesh.isMesh)return
    original.set(mesh,mesh.geometry)
    triangles+=mesh.geometry.index.count/3
  })
  assert.equal(triangles,25628)
  apply(actor,13,2)
  for(const [mesh,before] of original){
    const after=mesh.geometry
    if(!pack.patterns[mesh.name])assert.equal(after,before)
    else assert.notEqual(after.attributes.uv,before.attributes.uv)
    assert.equal(after.index,before.index)
    for(const key of ['position','normal','skinIndex','skinWeight','_zone']){
      assert.equal(after.attributes[key],before.attributes[key])
    }
    assert.equal(after.attributes.uv.count,before.attributes.position.count)
  }
})

test('tejidos • las 14 prendas comparten material y conservan insignias, piel y siluetas en ambos equipos',()=>{
  const materials=new Set()
  for(const team of [0,1])for(const {kit} of styles){
    const actor=soldier(team,kit),second=soldier(team,kit)
    const shirt=actor.getObjectByName('Cloth')?.geometry
    const before=['Guard_fabric','Guard_rubber'].map(name=>actor.getObjectByName(name))
      .map(mesh=>({mesh,geo:mesh.geometry}))
    apply(actor,kit.style,kit.glove)
    apply(second,kit.style,kit.glove)
    if(kit.style!==13)assert.equal(actor.getObjectByName('Cloth')?.geometry,shirt)
    for(const {mesh,geo} of before){
      const attr=mesh.geometry.attributes
      assert.equal(mesh.geometry,second.getObjectByName(mesh.name).geometry)
      assert.equal(mesh.geometry.index,geo.index)
      for(const key of ['position','normal','skinIndex','skinWeight'])assert.equal(attr[key],geo.attributes[key])
      assert.notEqual(attr.uv,geo.attributes.uv)
      materials.add(mesh.material)
      for(const i of new Set(geo.index.array)){
        const id=attr._zone.getX(i)
        const skin=(kit.style===5||kit.style===6)&&(id===1||id>=5)||
          (kit.style===3||kit.style===4)&&id>=5
        if(id!==2&&!skin)continue
        for(let j=0;j<3;j++)assert.equal(attr.color.getComponent(i,j),geo.attributes.color.getComponent(i,j))
        if(skin)assert.ok(Math.abs(attr.uv.getX(i)-632/1280)<.00001)
      }
    }
  }
  assert.equal(materials.size,1)
})

test('tejidos • las tres opciones de guante siguen siendo distintas',()=>{
  const tones=new Set()
  for(const glove of [0,1,2]){
    const actor=soldier(0,{style:13,glove})
    apply(actor,13,glove)
    const {attributes:{color,_zone},index}=actor.getObjectByName('Guard_rubber').geometry
    const i=index.array.find(v=>_zone.getX(v)===3)
    assert.ok(i>=0)
    tones.add([color.getX(i),color.getY(i),color.getZ(i)].join())
  }
  assert.equal(tones.size,3)
})
