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
// Una placa al límite: los FPS dependen de los píxeles que dibuja.
function fill(r,full,seconds){
  const used=[]
  for(let t=0;t<seconds;){
    const dt=1/Math.min(r.goal,full/r.scale**2)
    r.update(dt);t+=dt;used.push(r.scale)
  }
  return used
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
    fill(r,target*.8*.875**2,2)
    assert.equal(r.scale,.75)
    fill(r,target*.12,20)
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
  fill(r,30,4)
  assert.ok(r.scale<.875)
})
test('si bajar la resolución no suma FPS, la devuelve y espacia los intentos',()=>{
  const r=new AutoResolution(60)
  let low=0,changes=0,last=r.scale
  // Dos minutos con un tope ajeno a los píxeles, como un navegador a 30 Hz.
  for(let i=0;i<30*120;i++){
    r.update(1/30)
    low+=r.scale<.875
    changes+=r.scale!==last
    last=r.scale
  }
  assert.equal(r.scale,.875)
  assert.ok(low/(30*120)<.05,'tiempo con menos resolución '+low/36+' %')
  assert.ok(changes<=6,'cambios '+changes)
  // Si la carga empeora de verdad, vuelve a probar sin esperar.
  fill(r,14,12)
  assert.ok(r.scale<.875)
  // Y cuando la placa alcanza, recupera la calidad.
  sample(r,60,40)
  assert.equal(r.scale,1)
})
test('con la placa al límite encuentra una resolución que sostiene el objetivo',()=>{
  const r=new AutoResolution(60)
  const used=fill(r,30,40)
  assert.ok(Math.min(60,30/r.scale**2)>=54,'escala '+r.scale)
  assert.ok(new Set(used.slice(-600)).size<=2)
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
