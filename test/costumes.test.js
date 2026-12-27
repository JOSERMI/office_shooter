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
    if(style>=3){
      fitCostume(human,team,style)
      assert.equal(human.getObjectByName('helmet').parent.name,'Head')
      assert.equal(human.getObjectByName('Outfit').parent.name,'Chest')
      let kept=0
      human.traverse(m=>{if(m.isSkinnedMesh)kept+=m.geometry.index.count})
      assert.ok(kept>1000)
    }
    human.advance({weapon:2,moving:true,vz:3},.016)
    assert.ok(human.socket.parent)
  }
})
