import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
import {perspective} from '../src/view.js'
test('sin posición tras cobertura, sin vida ni munición al asomar, espectador aliado',()=>{
  const g=new Game(),p=g.players[0],foe=g.players[3]
  const rival=()=>perspective(g,p).players[3]
  assert.equal(rival().x,undefined)
  Object.assign(foe,{x:0,z:12})
  assert.equal(rival().z,12)
  assert.equal(rival().hp,undefined)
  assert.equal(rival().ammo,undefined)
  assert.equal(perspective(g,foe).players[3].hp,100)
  p.hp=0;g.players[1].hp=g.players[2].hp=0
  assert.equal(rival().z,undefined)
})

import {stateReader,stateWriter} from '../src/wire.js'
test('la animación de apuntado viaja solo mientras el rival es visible',()=>{
  const g=new Game(),foe=g.players[3],viewer=g.players[0]
  const write=stateWriter(),read=stateReader()
  const enemy=tick=>read(write({type:'state',tick,match:1,...perspective(g,viewer)})).players[3]
  const {x,z}=foe
  foe.u={aim:true}
  assert.equal(enemy(3).aim,undefined)
  Object.assign(foe,{x:0,z:12})
  assert.equal(enemy(6).aim,true)
  foe.u.aim=false
  assert.equal(enemy(9).aim,false)
  Object.assign(foe,{x,z})
  assert.equal(enemy(12).aim,undefined)
})
