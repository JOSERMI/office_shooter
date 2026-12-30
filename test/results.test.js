import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'

test('aportes de quien deja la partida y de quien lo reemplaza',()=>{
  const r=new Room('A',{size:1})
  const a=r.join('Mar');r.join('Sol')
  r.start()
  const g=r.game
  g.players[0].damage=41
  r.disconnect(a)
  g.phase='live';g.players[0].damage=13;g.players[3].hp=0;g.score=[3,0]
  r.tick(1)
  assert.equal(g.phase,'match')
  assert.equal(g.departures.find(p=>p.name==='Mar').damage,41)
  assert.equal(g.players[0].damage,13);assert.ok(g.players[0].bot)
  assert.doesNotMatch(JSON.stringify(g.departures),/uid|skin|ammo/)
  // Nothing carries over to the next match.
  assert.deepEqual(r.results.departures,[])
})
