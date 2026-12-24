import test from 'node:test'
import assert from 'node:assert/strict'
import {detailCache} from '../src/detail.js'
import {web} from '../src/host.js'
import {once} from 'node:events'
test('20 cambios mantienen dos cargas y hay sustitución por error',async t=>{
 let n=0
 const load=detailCache(id=>{n++;if(id)throw Error();return {scene:0}})
 for(let i=0;i<20;i++)assert.deepEqual(await load(i%2),i%2?null:{scene:0})
 assert.equal(n,2)
 const s=web().listen(0,'127.0.0.1');await once(s,'listening');t.after(()=>s.close())
 const root='http://127.0.0.1:'+s.address().port+'/v3/'
 for(const path of ['baliza0.glb','baliza1.glb','concrete_floor_worn_02_diff_1k.webp','original/industrial_sunset.jpg','server.js']){
   const r=await fetch(root+path)
   assert.equal(r.status,path.endsWith('glb')||path.endsWith('webp')?200:404)
   if(path.endsWith('glb'))assert.equal(Buffer.from(await r.arrayBuffer()).subarray(0,4).toString(),'glTF')
 }
})
