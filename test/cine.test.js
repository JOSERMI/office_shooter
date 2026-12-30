import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {S,story,when,duration,camera,shots,shotsFired,lastShot,dialogue,curve,montage,approach,closeup,EXTRA} from '../src/cine/guion.js'
import {neutral,mix,timeline,Actor} from '../src/cine/actor.js'
import {boss,friend,dev,places,release} from '../src/cine/elenco.js'

const steps=Array.from({length:427},(_,i)=>i*.05)
test('la historia avanza sin retroceder y queda congelada al final',()=>{
  for(let i=1;i<steps.length;i++)assert.ok(story(steps[i])>=story(steps[i-1])-1e-9,'t='+steps[i])
  assert.equal(story(duration),S.congela)
  assert.equal(story(duration+60),S.congela)
  for(const s of [S.impacto,S.tickets,S.fuego])assert.ok(Math.abs(story(when(s))-s)<1e-3)
})
test('los momentos respetan el orden pedido',()=>{
  const order=['misil','impacto','bajada','puerta','planta','tickets','saca','plomo','huida','fuego','congela'].map(k=>S[k])
  assert.deepEqual(order,[...order].sort((a,b)=>a-b))
  // El arma recién dispara cuando ya apuntó, y sigue tirando al congelar.
  assert.ok(shotsFired[0]>S.plomo)
  const age=S.congela-shotsFired[lastShot(S.congela)]
  assert.ok(age>=0&&age<.075,'el fogonazo tiene que verse en el cuadro final')
  assert.ok(release>S.huida&&release<S.congela)
})
test('la cámara no pega saltos y no atraviesa el piso',()=>{
  let last=camera(0)
  for(let t=.02;t<=duration;t+=.02){
    const now=camera(t),move=Math.hypot(...now.at.map((v,i)=>v-last.at[i]))
    assert.ok(move<2.1,'salto de '+move.toFixed(2)+' m en t='+t.toFixed(2))
    assert.ok(now.at[1]>.5&&now.fov>25&&now.fov<75)
    last=now
  }
  assert.equal(shots.at(-1).t,duration-EXTRA)
})
test('la toma del misil se inserta sin alterar el resto del montaje',()=>{
  for(const t of [0,1,closeup.from])assert.equal(montage(t),t)
  for(const t of [closeup.back,9,duration])assert.ok(Math.abs(montage(t)-(t-EXTRA))<1e-9)
  for(let t=.01;t<=duration;t+=.01)assert.ok(montage(t)>montage(t-.01),'retrocede en '+t.toFixed(2))
  // El rótulo se ve más de un segundo, con la caída en cámara lenta.
  assert.ok(closeup.hold-closeup.near>1.2)
  for(const t of [closeup.near,4.4,closeup.hold])assert.deepEqual(approach(t),{look:1,move:1})
  assert.ok(story(closeup.hold)-story(closeup.near)<.5)
  // La cámara vuelve antes del impacto.
  assert.deepEqual(approach(when(S.impacto)-.8),{look:0,move:0})
  assert.ok(story(closeup.near)>S.misil&&story(closeup.hold)<S.impacto)
})
test('los diálogos entran al preguntar, apuntar y huir sin pisarse',()=>{
  assert.ok(dialogue.tickets+1.4<dialogue.plomo)
  assert.ok(dialogue.plomo<when(S.fuego))
  assert.ok(dialogue.plomo+1.25<dialogue.huida)
  assert.ok(dialogue.huida+1.85<duration)
  assert.ok(boss(story(dialogue.tickets+.24)).pose.face.grito>.85)
  assert.ok(boss(story(dialogue.plomo+.64)).pose.face.grito>.85)
})
test('las poses se mezclan sin perder campos ni producir valores inválidos',()=>{
  const line=timeline([[0,neutral],[1,{...neutral,hip:[1,0,0],face:{grito:1}},.5]])
  assert.deepEqual(line(.2).hip,[0,0,0])
  assert.deepEqual(line(2).hip,[1,0,0])
  assert.equal(mix(neutral,line(2),.5).face.grito,.5)
  for(let s=0;s<=S.congela;s+=.05){
    const all=[boss(s).pose,dev(s).pose,...['valentina','camila','renata'].map(n=>friend(n,s))]
    for(const p of all)for(const k in neutral)for(const v of k==='face'?Object.values(p.face):[p[k]].flat())
      assert.ok(Number.isFinite(v),k+' en '+s.toFixed(2))
  }
})
test('la curva monótona no se pasa de sus claves',()=>{
  const f=curve([[0,0],[1,5],[2,5],[3,1]])
  for(let t=0;t<=3;t+=.01)assert.ok(f(t)>=-1e-9&&f(t)<=5+1e-9)
})
test('cada personaje trae esqueleto, gestos y pesos normalizados',()=>{
  for(const name of ['jefe','dev',...Object.keys(places).slice(1)]){
    const file=readFileSync('assets/cine/'+name+'.glb'),size=file.readUInt32LE(12)
    const doc=JSON.parse(file.subarray(20,20+size)),bin=file.subarray(28+size)
    const nodes=new Set(doc.nodes.map(n=>n.name))
    for(const bone of ['pelvis','spine_03','head','eye_l','upperarm_r','hand_l','index_03_r','foot_l','ball_r'])assert.ok(nodes.has(bone),name+' '+bone)
    const face=doc.meshes.find(m=>m.extras?.targetNames)
    for(const g of ['boca','grito','sonrisa','enojo','susto','parpadeo'])assert.ok(face.extras.targetNames.includes(g),name+' '+g)
    assert.ok(!face.weights||face.weights.every(w=>w===0),'los gestos arrancan en cero')
    let triangles=0
    for(const mesh of doc.meshes)for(const p of mesh.primitives){
      triangles+=doc.accessors[p.indices].count/3
      const a=doc.accessors[p.attributes.WEIGHTS_0],v=doc.bufferViews[a.bufferView]
      for(let i=0;i<a.count;i+=97){
        const at=v.byteOffset+i*4
        assert.equal(bin[at]+bin[at+1]+bin[at+2]+bin[at+3],255)
      }
    }
    assert.ok(triangles<95000,name+' '+triangles)
    assert.ok(file.length<2e6,name+' '+file.length)
  }
  assert.equal(typeof Actor,'function')
})
