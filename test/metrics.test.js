import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Traffic} from '../src/metrics.js'
import {Room} from '../src/room.js'
import {perspective} from '../src/view.js'

test('métricas de bajada UTF-8, latencia y variación',()=>{
  const stats=new Traffic(),state={phase:'live',type:'state',round:1}
  stats.record('Á',{...state,tick:1},0)
  stats.record('a',{...state,tick:4},56)
  const d=stats.record('z',{type:'pong',at:974},1000)
  assert.deepEqual(d,{down:.004,rtt:26,jitter:6})
})
test('la vista compartida no pierde el impacto del dueño ni lo muestra al aliado',()=>{
  const r=new Room('T')
  r.join('Río').ready=true;r.start()
  const g=r.game
  g.players[0].impact=[1,2,3]
  const s=g.snapshot()
  assert.equal(perspective(g,{id:1},s).players[0].impact,undefined)
  assert.deepEqual(perspective(g,{id:0},s).players[0].impact,[1,2,3])
})
test('una entrada demorada evalúa el tiro en el presente sin ampliar el historial',()=>{
  const r=new Room('R',{size:1,fill:false}),a=r.join('Mar')
  a.ready=true;r.join('Sol').ready=true;r.start()
  const g=r.game,[p,,,q]=g.players
  g.phase='live';g.left=60;g.step=160
  p.z=7;q.z=4
  a.queue.push([[1,0,0,0,0,1]],100)
  r.tick(0)
  assert.ok(q.hp<100)
  assert.equal(p.u.tick,undefined)
})
