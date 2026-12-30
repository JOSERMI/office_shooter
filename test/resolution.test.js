import test from 'node:test'
import assert from 'node:assert/strict'
import {profiles,quality,density} from '../src/graphics.js'
import {Resolution,AutoResolution,RefreshRate,distant,fpsTarget,targets} from '../src/resolution.js'
import {operator} from '../src/models.js'

test('presupuesto de píxeles y sombras según calidad',()=>{
  assert.equal(quality('__proto__'),'equilibrado')
  for(const config of Object.values(profiles)){
    assert.equal(Math.round(density(config,3840,2160,2)*2160),config.height)
  }
  assert.equal(density(profiles.ultra,1280,720,1),1.25)
  assert.equal(profiles.integrado.shadow,0)
  assert.deepEqual(Object.values(profiles).map(p=>p.hz),[0,0,15,15,30])
})
test('la resolución ignora tirones aislados y recupera con margen sostenido',()=>{
  const r=new Resolution()
  const run=(n,fps)=>{for(let i=0;i<n;i++)r.update(1/fps)}
  r.update(.12);run(100,60);assert.equal(r.scale,1)
  run(320,30);assert.equal(r.scale,.75)
  run(100,60);assert.equal(r.scale,.75)
  run(900,60);assert.equal(r.scale,1)
})
function sample(r,fps,seconds){
  for(let i=0;i<seconds*fps;i++)r.update(1/fps)
}
test('Automático reacciona a caídas sostenidas, con límites y recuperación gradual',()=>{
  for(const target of targets){
    const r=new AutoResolution(target)
    assert.equal(r.goal,target)
    sample(r,target,1)
    r.update(.244)
    sample(r,target,3)
    assert.equal(r.scale,.875)
    r.resetWindow()
    sample(r,target*.8,2)
    assert.equal(r.scale,.75)
    sample(r,6,7)
    assert.deepEqual([r.scale,r.near,r.hz],[.5,0,5])
    sample(r,target,6)
    assert.equal(r.scale,.5)
    sample(r,target,31)
    assert.deepEqual([r.scale,r.near,r.hz],[1,11,15])
  }
})
test('unas pocas pausas de compilación no bajan la resolución, una carga real sí',()=>{
  const r=new AutoResolution(60)
  for(let window=0;window<4;window++){
    for(const stall of [.09,.3,.2,.13])r.update(stall)
    sample(r,60,2)
  }
  assert.ok(r.scale>=.875,String(r.scale))
  sample(r,40,4)
  assert.ok(r.scale<.875)
})
test('un objetivo alto respeta el refresco observado y se recalcula en el menú',()=>{
  const display=new RefreshRate(),r=new AutoResolution(144,display)
  for(let n=0;n<30;n++)display.sample(1/60)
  assert.equal(r.goal,60)
  assert.equal(r.target,144)
  sample(r,60,8)
  assert.equal(r.scale,1)
  for(let n=0;n<30;n++)display.sample(1/120)
  assert.equal(r.goal,120)
  sample(r,60,2)
  assert.ok(r.scale<1)
  assert.equal(fpsTarget('90'),90)
  for(const invalid of [-1,0,59,NaN,{},'ultra',null,Infinity])assert.equal(fpsTarget(invalid),60)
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
