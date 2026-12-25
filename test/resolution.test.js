import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles,quality,density} from '../src/graphics.js'
import {Resolution,distant} from '../src/resolution.js'
import {operator} from '../src/models.js'

test('presupuesto de píxeles y sombras según calidad',()=>{
  assert.equal(quality('__proto__'),'equilibrado')
  for(const config of Object.values(profiles)){
    assert.equal(Math.round(density(config,3840,2160,2)*2160),config.height)
  }
  assert.equal(density(profiles.ultra,1280,720,1),1.25)
  assert.equal(profiles.integrado.shadow,0)
  assert.deepEqual(Object.values(profiles).map(p=>p.hz),[0,0,15,30])
})
test('la resolución ignora tirones aislados y recupera con margen sostenido',()=>{
  const r=new Resolution()
  const run=(n,fps)=>{for(let i=0;i<n;i++)r.update(1/fps)}
  r.update(.12);run(100,60);assert.equal(r.scale,1)
  run(320,30);assert.equal(r.scale,.75)
  run(100,60);assert.equal(r.scale,.75)
  run(900,60);assert.equal(r.scale,1)
})
test('detalle reversible por distancia incluso al cambiar de arma',()=>{
  assert.equal(distant(5.1,false,5),false)
  assert.equal(distant(4.9,true,5),true)
  for(const team of [0,1]){
    const o=operator(team)
    const count=()=>{
      let total=0
      o.traverse(x=>{if(x.isMesh)total+=x.geometry.index.count})
      return total
    }
    const before=count()
    o.detail(true)
    assert.ok(count()<before*.72)
    o.equip(4)
    const far=count()
    o.detail(false)
    assert.ok(far<count())
    o.equip(2);assert.equal(before,count())
  }
})
