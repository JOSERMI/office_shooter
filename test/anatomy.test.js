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
