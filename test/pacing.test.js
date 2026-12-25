import test from 'node:test'
import assert from 'node:assert/strict'
import {advanceClock} from '../src/host.js'
import {InputQueue,encode} from '../src/protocol.js'
import {stateWriter,stateReader,statePrefix,encodeRows} from '../src/wire.js'
import {Game,serialize} from '../src/sim.js'
import {perspective} from '../src/view.js'

const frame=(seq,u)=>encode(seq,{yaw:0,pitch:0,f:1,...u})
test('una pausa no arrastra órdenes viejas ni borra acciones',()=>{
  const q=new InputQueue()
  q.push([frame(1),frame(2,{fire:true}),frame(3),frame(4,{utility:2}),
    frame(5,{jump:true}),frame(6),frame(7)],12)
  assert.equal(q.take().seq,1)
  q.push([frame(8)],13)
  const got=[]
  while(q.pending.length)got.push(q.take())
  assert.deepEqual(got.map(u=>u.seq),[2,3,4,5,6,8])
  assert.equal(q.ack,8)
  assert.equal(got[0].tick,12)
  q.push([frame(8),frame(9)],14)
  assert.equal(q.take().seq,9)
  assert.equal(q.take(),undefined)
})
test('sin solapamiento no se recorta el movimiento a pocos FPS',()=>{
  const q=new InputQueue()
  for(let i=0;i<10;i++){
    const batch=Array.from({length:6},(_,j)=>frame(6*i+j+1))
    q.push(batch,i*6)
    for(const [seq] of batch)assert.equal(q.take().seq,seq)
  }
})
test('el reloj recupera cada paso y señala cuánto falta antes de publicar',()=>{
  const steps=[]
  const rest=advanceClock(108,n=>steps.push(n))
  assert.deepEqual(steps,[5,4,3,2,1,0])
  assert.ok(rest>=7.99&&rest<=8.01)
})
test('cabecera común y datos privados equivalen a las diez vistas',()=>{
  const g=new Game(1,17,true,true,5)
  g.drops=[{x:0,z:12,id:4},{x:0,z:-12,id:2}]
  g.teams=['A "uno"','B \\ dos']
  const writers=g.players.map(()=>stateWriter()),readers=g.players.map(()=>stateReader())
  for(let i=0;i<12;i++){
    g.tick()
    const source=g.snapshot(),header=statePrefix(source,i,1)
    for(const {id} of g.players){
      const v=perspective(g,{id,late:id===2},source)
      const delta=writers[id]({...v,tick:i,match:1})
      const raw=encodeRows(header,v,delta,32)
      assert.deepEqual(readers[id](JSON.parse(raw)),JSON.parse(serialize({type:'state',tick:i,match:1,ack:32,...v})))
    }
  }
})

import {startHost,connect} from './peers.js'
test('seis pasos juntos publican una sola vista actual y conservan el siguiente delta',async t=>{
  let step
  const h=await startHost({schedule:fn=>{step=fn;return ()=>{}}})
  const a=await connect(h,true)
  t.after(()=>{a.ws.terminate();h.server.close()})
  a.send('create',{map:0,size:5,fill:true})
  await a.next('seat')
  a.send('ready',{value:true})
  await a.next('room',r=>r.members[0].ready)
  a.send('start')
  await a.next('room',r=>r.phase==='ready')
  const seen=[]
  a.ws.on('packet',m=>{if(m.type==='state')seen.push(m.tick)})
  const ready=a.next('state',m=>m.tick===9)
  for(let i=1;i<=6;i++)step(i,Date.now(),6-i)
  for(let i=7;i<=9;i++)step(i,Date.now())
  assert.equal((await ready).players.length,10)
  assert.deepEqual(seen,[6,9])
})
