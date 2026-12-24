import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {outfit} from '../src/skin.js'
test('vestuario permitido, desconocido y estándar sin ventaja',()=>{
 const skin={style:1,glove:2,paint:1}
 assert.deepEqual(outfit({paint:901,style:'1',glove:-1}),outfit())
 const stats=[]
 for(const standard of [false,true]){
   const r=new Room('code',{standard}),m=r.join('Sol',-1,skin)
   m.ready=true;r.start()
   const p=r.game.players[0]
   assert.deepEqual(outfit(p),standard?outfit():skin)
   stats.push([p.hp,p.weapon,p.ammo,p.x,p.z])
 }
 assert.deepEqual(stats[0],stats[1])
})
