import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
import {Buttons} from '../src/inputs.js'
import {defaults} from '../src/bindings.js'
import {Range} from '../src/range.js'
import {KNIFE,equip} from '../src/arsenal.js'
import {hands,operator} from '../src/models.js'
import {Vector3} from 'three'
import {knifeModel} from '../src/knife.js'

test('La hoja sigue el eje del mango tanto en reposo como en el golpe',()=>{
  for(const first of [true,false]){
    const model=knifeModel(0x333333,0,first)
    const shaft=model.getObjectByName('Shaft'),blade=model.getObjectByName('Blade')
    for(const swing of [0,.25,.5]){
      model.animate({swing},.016)
      const axis=shaft.localToWorld(new Vector3(0,.317,0))
      const center=blade.localToWorld(new Vector3(0,.31,0))
      assert.ok(axis.distanceTo(center)<1e-6)
      const junction=shaft.worldToLocal(blade.getWorldPosition(new Vector3()))
      assert.ok(Math.hypot(junction.x,junction.z)<1e-6 && junction.y<.013)
    }
  }
})

function ready(){
  const g=new Game(2,187,false,5,5)
  for(const p of g.players)p.bot=false
  g.left=0;g.tick()
  return g
}

test('Cuchillo permanente en todos los mapas, nuevas rondas y reapariciones',()=>{
  for(const id of [0,1,2]){
    const g=new Game(id,13,false,5)
    for(const p of g.players){
      assert.ok(p.inventory&(1<<KNIFE))
      g.respawn(p)
      assert.equal(p.stowed[KNIFE].id,KNIFE)
    }
    g.spawn()
    assert.ok(g.players.every(p=>p.inventory&(1<<KNIFE)))
    assert.ok(!g.drops.some(d=>d.id===KNIFE))
  }
})

test('Con cargadores vacíos se equipa con 1, ataca, respeta la cadencia y nunca cae al piso',()=>{
  const g=ready(),p=g.players[0],v=g.players[5]
  const controls=new Buttons(defaults())
  controls.down('Digit1')
  Object.assign(p,{x:-7,z:4,yaw:0,ammo:0,reserve:0,u:controls.read(0,0)})
  Object.assign(v,{x:-7,z:2.65})
  equip(v,KNIFE)
  g.tick()
  assert.equal(p.weapon,KNIFE)
  p.u={fire:true,reload:true}
  for(let i=0;i<28;i++)g.tick()
  assert.equal(v.hp,50)
  assert.equal(p.flash,0)
  assert.ok(p.swing>0)
  assert.equal(p.reload,0)
  assert.equal(p.ammo,0)
  for(let i=0;i<34;i++)g.tick()
  assert.equal(v.hp,0)
  assert.equal(g.feed[0][5],KNIFE)
  assert.equal(g.drops.length,8)
  assert.equal(p.ammo,0)
  assert.equal(p.reserve,0)
  controls.down('Numpad2')
  p.u=controls.read(0,0);g.tick()
  assert.equal(p.weapon,0)
})

test('La hoja respeta distancia, dirección, aliados, paredes y mamparas',()=>{
  const g=ready(),p=g.players[0],q=g.players[5]
  equip(p,KNIFE)
  Object.assign(p,{x:-15.6,z:17.9,yaw:Math.PI/2})
  Object.assign(q,{x:-14.4,z:17.9})
  assert.equal(g.trace(p),null)
  p.z=q.z=19.55
  assert.equal(g.trace(p).victim,q)
  p.yaw=-Math.PI/2
  assert.equal(g.trace(p),null)
  p.yaw=Math.PI/2;q.x=-12.6
  assert.equal(g.trace(p),null)
  q.x=-14.4;q.team=p.team
  assert.equal(g.trace(p),null)
  q.team=1
  Object.assign(p,{x:-5.6,z:8})
  Object.assign(q,{x:-4.4,z:8})
  assert.equal(g.trace(p),null)
})

test('La galería y el modelo ligero admiten el cuchillo sin efectos de disparo',()=>{
  const g=new Range(KNIFE),p=g.players[0]
  p.u={fire:true}
  g.tick()
  assert.match(g.summary(),/Cuchillo/)
  const model=hands(KNIFE)
  model.animate(p,0)
  const before=model.tip.getWorldPosition(new Vector3())
  model.animate({swing:.3},.1)
  assert.ok(model.tip.getWorldPosition(new Vector3()).distanceTo(before)>.1)
  assert.equal(model.kick,0)
  const actor=operator(0)
  actor.equip(KNIFE)
  assert.ok(actor.blade)
  actor.equip(2)
  assert.equal(actor.blade,null)
})
