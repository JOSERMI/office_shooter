import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,encode,InputQueue} from '../src/protocol.js'

test('protocolo de entradas acotadas, idempotentes y secuenciadas',()=>{
  const q=new InputQueue(),u=encode(1,{f:1,yaw:1,pitch:0,jump:true})
  assert.equal(decode(u).jump,true)
  for(const bad of [{hp:500},[0],u.concat(1),[1,1,1,2,Infinity,0],[1,0,3,0,0,0]])
    assert.equal(q.push([u,bad]),false)
  assert.equal(q.take(),undefined)
  q.push([u,u])
  assert.equal(q.take().seq,1)
  assert.equal(q.take(),undefined)
  for(let i=2;i<100;i++)q.push([[i,0,0,0,0,0]])
  assert.equal(q.pending.length,12)
})
import {web} from '../src/host.js'
import {transport} from '../src/transport.js'
import {HELLO} from '../src/protocol.js'
import {once} from 'node:events'
import {WebSocket} from 'ws'
test('no reserva una plaza antes de verificar versión',async t=>{
  const s=web()
  let joined=0
  transport(s,{},ws=>{joined++;ws.send('ok');return ()=>{}})
  s.listen(0,'127.0.0.1')
  await once(s,'listening')
  t.after(()=>s.close())
  const host='127.0.0.1:'+s.address().port
  for(const hello of [{type:'hello',version:'anterior'},HELLO]){
    const c=new WebSocket('ws://'+host+'/play',{origin:'http://'+host})
    await once(c,'open')
    c.send(JSON.stringify(hello))
    if(hello===HELLO){await once(c,'message');assert.equal(joined,1);c.close()}
    else {assert.equal((await once(c,'close'))[0],4003);assert.equal(joined,0)}
  }
})
