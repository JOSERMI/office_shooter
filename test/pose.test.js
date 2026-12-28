import {pose} from '../src/pose.js'
import {operator} from '../src/models.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('veinte estados por segundo, caída una sola vez y vuelta a pie',()=>{
 const a=operator(0),p={vx:3,yaw:0,y:0,moving:true}
 for(let j=0;j<20;j++)pose(a,p,.05,false,false)
 assert.ok(a.bones.left.rotation.z!==0)
 for(let j=0;j<12;j++)pose(a,p,.05,false,true)
 assert.equal(pose(a,p,.05,false,true),false)
 pose(a,p,.05,false,false);assert.equal(a.motion.fall,0)
})

test('el cuello sigue la vista, el codo gira durante la recarga y vuelve al arma',()=>{
 const a=operator(1),b=a.bones
 const p={yaw:0,pitch:.46,weapon:2,reload:.775}
 for(let i=0;i<20;i++)pose(a,p,.016,false,false)
 assert.ok(b.head.rotation.x<0&&b.support.rotation.x<-.45)
 for(const id of [0,2]){
   a.equip(id)
   a.detail(true)
   assert.equal(b.support.visible,false)
   a.detail(false)
   assert.equal(b.support.visible,true)
   assert.equal(b.support.parent.parent,b.shoulders)
 }
 for(let i=0;i<30;i++)pose(a,{...p,reload:0},.016,false,false)
 assert.ok(b.head.rotation.x>.26&&Math.abs(b.support.rotation.x)<.002)
})
test('las poses estables coinciden a 20 y 120 Hz',()=>{
 const height=hz=>{
   const a=operator(0)
   for(let i=0;i<hz;i++)pose(a,{yaw:0,crouch:true},1/hz,false,false)
   return a.bones.left.position.y
 }
 assert.ok(Math.abs(height(120)-height(20))<1e-6)
})

test('la boca acompaña al arma al apuntar hacia arriba',()=>{
 const a=operator(0)
 const target=a.position.clone()
 const y=a.muzzle(target).y
 pose(a,{pitch:.46},.05,false,false)
 assert.ok(a.muzzle(target).y>y+.1)
})

import {follow} from '../src/movement.js'
test('girar sobre el límite angular y frenar no acumula inclinación',()=>{
 const a={},p={vx:4,vz:0,yaw:Math.PI-.005}
 follow(a,p,.02,false)
 const f=follow(a,{vx:0,yaw:-Math.PI+.005},.02,false)
 assert.ok(Math.abs(f.twist)<.01&&Math.abs(f.roll)>.01)
 const b=follow({},p,.02,false)
 assert.notEqual(f,b)
 for(let i=0;i<90;i++)follow(a,{yaw:-Math.PI+.005},1/60,false)
 assert.ok(Math.abs(f.roll)+Math.abs(f.pitch)+Math.abs(f.twist)<.0001)
 follow(a,p,.05,true)
 assert.equal(f.twist,0)
})
