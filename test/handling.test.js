import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Game,DT} from '../src/sim.js'
import {arms,cycle,equip,handlingFor,spreadFor} from '../src/arsenal.js'

test('Trueno inserta cartuchos y se puede interrumpir sin duplicar munición',()=>{
  const g=new Game(),p=g.players[0]
  p.bot=false
  equip(p,3);p.ammo=0;p.reserve=3;p.u={}
  for(let i=0;i<35;i++)assert.equal(cycle(p,[],DT),false)
  assert.equal(p.ammo,1);assert.equal(p.reserve,2)
  p.u={fire:true}
  assert.ok(cycle(p,[],DT))
  g.shoot(p,null)
  assert.equal(p.reload,0);assert.equal(p.ammo,0)
  p.u={}
  for(let i=0;i<80;i++)cycle(p,[],DT)
  assert.equal(p.ammo,2);assert.equal(p.reserve,0)
})
test('dispersión y recuperación por arma con apoyo, movimiento y salto',()=>{
 const g=new Game(),p=g.players[0]
 p.bot=false
 assert.equal(new Set(arms.map(w=>handlingFor(w.id).impulse)).size,5)
 for(const w of arms){
   equip(p,w.id)
   const radius=()=>Math.hypot(...spreadFor(p,53,0))
   Object.assign(p,{crouch:false,u:{},vx:4,y:0})
   const moving=radius()
   p.vx=0;const still=radius()
   p.u.aim=true;p.crouch=true
   assert.ok(radius()<still&&still<moving)
   g.shoot(p,null);assert.equal(p.heat,handlingFor(w.id).impulse)
   for(let n=0;n<90;n++)cycle(p,[],DT)
   assert.equal(p.heat,0)
 }
})
