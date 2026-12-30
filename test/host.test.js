import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {config,web} from '../src/host.js'

test('Host local por defecto, administra el puerto sin escuchar fuera de loopback',async()=>{
  assert.deepEqual(config([],{}),{address:'127.0.0.1',port:8787,limit:4})
  assert.throws(()=>config(['--lan','--bind','example.org'],{}))
  assert.throws(()=>config([],{ROOMS:0.25}))
  let port=0
  for(let run=0;run<2;run++) {
    const host=web().listen(port,'127.0.0.1')
    try {
    await once(host,'listening')
    port=host.address().port
    const other=web().listen(port,'127.0.0.1')
    assert.equal((await once(other,'error'))[0].code,'EADDRINUSE')
    const r=await fetch('http://127.0.0.1:'+port+'/',{headers:{Connection:'close'}})
    assert.match(await r.text(),/Cero Tickets/)
    } finally {
    host.close()
    await once(host,'close')
    }
  }
})
