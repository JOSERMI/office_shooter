import test from 'node:test'
import assert from 'node:assert/strict'
import {call} from '../src/radio.js'
import {Room} from '../src/room.js'
test('radio privada sin coordenadas ni repetición, separa observadores',()=>{
 const r=new Room('T')
 for(let i=0;i<6;i++)r.join('Sol').ready=true
 r.start();r.game.phase='live';r.game.players[1].hp=0
 const to=[],send=(x,m)=>{to.push(x.id);assert.ok(!('x' in m)&&m.text.includes('Cubrime'))}
 for(const tick of [1,2])call(r,r.members.get(0),0,tick,send)
 assert.deepEqual(to,[0,2])
 call(r,r.members.get(1),0,10,send);assert.deepEqual(to,[0,2,1])
})
