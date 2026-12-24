import test from 'node:test'
import assert from 'node:assert/strict'
import {locationMix} from '../src/spatial.js'
import {maps} from '../src/maps.js'
test('panorama y distancia a ambos lados al girar',()=>{
 const listen=(x,yaw=0)=>locationMix(maps[0],{x:0,z:9,yaw},{x,z:9})
 assert.ok(listen(-2).pan<0&&listen(2).pan>0&&listen(2,Math.PI).pan<0)
 assert.ok(listen(1).gain>listen(5).gain)
})
