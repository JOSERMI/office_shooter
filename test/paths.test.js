import test from 'node:test'
import assert from 'node:assert/strict'
import {maps,navigation,blocked,level} from '../src/maps.js'
import {station} from '../src/beacon.js'
import {radarScale} from '../src/radar.js'

for(const [i,[width,depth]] of [[32,36],[34,30]].entries()){
 const map=maps[i]
 test(map.name+' · perímetro ampliado, radar y caminos por los dos flancos',()=>{
  assert.equal(map.width,width*13/10)
  assert.equal(map.depth,depth*13/10)
  assert.equal(map.spawns.length,10)
  assert.ok(Math.max(map.width,map.depth)*radarScale(map)<=275)
  const next=navigation(map)
  for(const sign of [-1,1]){
   const x=sign*(map.width/2-1),z=map.depth/2-1
   assert.ok(blocked(map,x+sign,z))
   assert.ok(blocked(map,x,z+1))
   assert.ok(!blocked(map,x,z))
   assert.ok(!blocked(map,x,-z))
   let pos={x,z}
   const goal={x,z:-z}
   for(let n=0;n<80&&pos!==goal;n++){
    pos=next(pos,goal)
    assert.ok(pos&&!blocked(map,pos.x,pos.z))
    assert.ok(sign*pos.x>width/2,'El corredor lateral debe cruzar el mapa por fuera del borde anterior')
   }
   assert.equal(pos,goal)
  }
 })
}

for(const m of maps)test('dos accesos a la baliza y flancos '+m.name,()=>{
 const goal=station(m,1)
 assert.ok(!blocked(m,goal.x,goal.z))
 for(const sign of [-1,1]){
  let at=m.spawns[sign<0?1:2]
  for(const dst of [m.routes?.[sign<0?0:1]??{x:sign*13,z:7},goal]){
   for(let i=0;i<120&&at!==dst;i++){
      at=navigation(m)(at,dst)
      assert.ok(at&&!blocked(m,at.x,at.z))
   }
   assert.equal(at,dst)
  }
  if(m.indoor)assert.equal(level(sign*13,7,m),0)
  else assert.ok(level(sign*13,7,m)>.1)
 }
})
