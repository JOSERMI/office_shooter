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

import {mechanism} from '../src/models.js'
test('un disparo genera un solo impulso aunque se repita el snapshot',()=>{
  const p={serial:8,flash:.105}
  const sample=mechanism(3)
  const first=sample(p,.016)
  assert.ok(first.kick>.1)
  assert.ok(sample(p,.09).kick<.01)
  assert.ok(sample(p,.22).pump>.95)
  assert.equal(sample(p,.4).pump,0)
  assert.equal(sample({...p,serial:9},.02,0).kick,0)
  assert.equal(sample({...p,serial:10},.02).kick,first.kick)
})
test('cambios de cargador y corredera por cartucho vuelven a la pose inicial',()=>{
  for(let id=0;id<5;id++){
    const model=hands(id),[support,mag,slide]=model.children.slice(-3)
    for(let i=0;i<=120;i++){
      model.animate({serial:0,ammo:1,reload:reloadTime(id)*(1-i/120)},.01)
      for(const piece of [mag,slide,support])assert.ok(piece.position.toArray().every(Number.isFinite))
    }
    assert.equal(mag.visible,id!==3)
    assert.equal(slide.visible,id!==3)
    assert.ok(Math.abs(support.rotation.x)<1e-6)
  }
})
