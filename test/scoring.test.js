import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {Game} from '../src/sim.js'

test('Marea sigue arriba 2 a 1 al cambiar de lado, aun con otros nombres',()=>{
  const r=new Room('X',{teams:['Sur','Norte']})
  r.join('Jugador').ready=true;r.start()
  const g=r.game,p=g.players[0]
  const z=p.z
  p.kills=3;g.score=[2,1];g.spawn()
  assert.equal(p.z,-z)
  assert.deepEqual(g.snapshot().teams,['Sur','Norte'])
  assert.equal(g.score[p.team],2)
  assert.equal(p.kills,3)
})
