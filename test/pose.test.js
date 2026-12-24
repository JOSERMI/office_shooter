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
