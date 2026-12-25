import assert from 'node:assert/strict'
import test from 'node:test'
import {operator,hands} from '../src/models.js'
import {reloadTime} from '../src/arsenal.js'

test('cambiar entre las cinco armas conserva una pose y un arma por operador',()=>{
  const a=operator(1,1,2)
  for(const id of [0,2,1,3,0,4,0,1]){
    a.detail(id%2===0)
    a.equip(id,2)
    assert.equal(a.bones.shoulders.children.length,2)
    const h=hands(id)
    const [hand,mag,bolt]=h.children.slice(-3)
    h.animate({ammo:1,reload:reloadTime(id)*.5})
    assert.equal(mag.visible,false)
    assert.ok(Math.abs(hand.rotation.z)>.18)
    assert.equal(bolt.visible,true)
    h.animate({ammo:1,reload:0,flash:.05})
    assert.equal(mag.visible,id!==3)
    assert.equal(bolt.visible,id!==3)
    if(id===4)assert.ok(bolt.rotation.z>.5)
  }
})
