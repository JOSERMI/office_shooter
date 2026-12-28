import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,move,DT} from '../src/sim.js'
import {statePrefix,encodeRows,stateReader,stateWriter} from '../src/wire.js'
import {perspectives} from '../src/view.js'
import {Predictor} from '../src/prediction.js'
import {decode,encode} from '../src/protocol.js'

test('5v5 · cada equipo comparte sus existencias y el aviso queda en el jugador',()=>{
  const g=new Game(1,2,false,false,5)
  for(const p of g.players)p.bot=false
  g.phase='live';g.left=75
  const links=g.players.map(()=>({write:stateWriter(),read:stateReader(),cache:{}}))
  function send(tick,changed){
    const source=g.snapshot(),view=perspectives(g,source)
    const prefix=statePrefix(source,tick,1)
    assert.ok(!prefix.shared.includes('pickups'))
    return links.map(({write,read,cache},id)=>{
      const seat=view({id,late:false})
      const packet=JSON.parse(encodeRows(prefix,seat,write({...seat,tick,match:1}),tick,cache))
      assert.equal('pickups' in packet,changed||tick===1||tick===61)
      const state=read(packet)
      assert.deepEqual(state.pickups,seat.pickups)
      assert.ok(state.pickups.every(q=>q.team===state.players[id].team))
      return state
    })
  }
  const first=send(1,true)
  send(4,false)
  for(let team=0;team<2;team++)for(const q of g.pickups.filter(q=>q.team===team)){
    const p=g.players[team*5+['pill','cola','sandwich'].indexOf(q.kind)]
    Object.assign(p,{x:q.x,z:q.z,hp:55})
  }
  g.tick()
  const after=send(7,true)
  for(const [i,s] of after.entries()){
    assert.deepEqual(s.pickups,[])
    assert.equal(first[i].pickups.length,3)
    for(const p of s.players){
      assert.equal(!!p.pickup,p.id===i&&i%5<3)
      assert.equal(!!p.boostUntil,p.id===i&&i%5===0)
    }
  }
  send(10,false);send(61,false)
  g.spawn()
  assert.equal(send(64,true)[0].pickups.length,3)
})

test('la predicción y la repetición de entradas vencen al mismo paso que el servidor',()=>{
  const g=new Game(),predict=new Predictor(),p=g.players[0]
  p.bot=false;p.boostUntil=4
  g.phase='live';g.step=1
  const sync=ack=>predict.sync(g.map,{...g.snapshot(),ack},0)
  sync(0)
  const u={f:1,yaw:0,pitch:0}
  for(let i=0;i<6;i++)predict.step(u)
  for(let i=1;i<=6;i++){
    move(g.map,p,u,DT,++g.step)
    if(i===2)sync(i)
  }
  assert.equal(p.z,predict.player.z)
  assert.equal(p.vz,predict.player.vz)
  assert.equal(decode(encode(1,{...u,boostUntil:9999})).boostUntil,undefined)
})
