import {mailbox} from '../src/receiver.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'

test('una pausa conserva el estado más nuevo sin saltar eventos o cambios de fase',()=>{
  const out=[],box=mailbox(e=>out.push(e.data.tick??e.data.type))
  const feed=(tick,phase='live')=>box.accept({data:{tick,phase,type:'state',round:1,match:1}})
  for(let i=0;i<=6;i++)feed(i)
  assert.deepEqual(out,[0])
  box.consumed()
  assert.deepEqual(out,[0,6])
  feed(7);feed(8,'end');feed(9,'end')
  box.accept({data:{type:'event'}})
  feed(10,'ready')
  assert.deepEqual(out,[0,6,7,9,'event'])
  for(let i=0;i<3;i++)box.consumed()
  assert.deepEqual(out,[0,6,7,9,'event',10])
})
