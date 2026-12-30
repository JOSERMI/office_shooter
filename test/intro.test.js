import test from 'node:test'
import assert from 'node:assert/strict'
import {Game,DT,lineupSeconds,readySeconds} from '../src/sim.js'

for(const minutes of [0,5]){
  test('La presentación no descuenta tiempo de juego o de cuenta regresiva · '+minutes,()=>{
    const g=new Game(0,17,false,5,minutes)
    assert.equal(g.left,lineupSeconds+3)
    const p=g.players[0],start=p.z
    p.u={f:1,fire:true}
    for(let i=0;i<Math.round(lineupSeconds/DT);i++)g.tick()
    assert.equal(g.phase,'ready')
    assert.ok(Math.abs(g.left-readySeconds)<.001)
    assert.equal(p.z,start)
    while(g.phase==='ready')g.tick()
    assert.equal(g.left,minutes?minutes*60:75)
    assert.equal(g.step,0)
    if(!minutes){
      g.spawn()
      assert.equal(g.left,3)
    }
  })
}
