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
