import test from 'node:test'
import assert from 'node:assert/strict'
import {maps,navigation,blocked,level} from '../src/maps.js'
import {station} from '../src/beacon.js'
for(const m of maps)test('dos accesos a la baliza y flancos '+m.name,()=>{
 const goal=station(m,1)
 assert.ok(!blocked(m,goal.x,goal.z))
 for(const sign of [-1,1]){
  let at=m.spawns[sign<0?1:2]
  for(const dst of [{x:sign*13,z:7},goal]){
   for(let i=0;i<120&&at!==dst;i++){
      at=navigation(m)(at,dst)
      assert.ok(at&&!blocked(m,at.x,at.z))
   }
   assert.equal(at,dst)
  }
  assert.ok(level(sign*13,7)>.1)
 }
})
