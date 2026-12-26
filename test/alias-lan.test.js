import {test} from 'node:test'
import assert from 'node:assert/strict'
import {startHost,connect} from './peers.js'
import {playReport} from '../src/narration.js'
import {line} from '../src/report.js'
import {segments} from '../src/recordings.js'

test('los alias se resuelven después de entrar y se sirven solo mientras hay una plaza',async t=>{
  let finish
  const pending=new Promise(r=>{finish=r})
  const seen=[]
  const aliases={enabled:true,close(){},obtain(name,allowed){
    seen.push([name,allowed])
    return allowed?pending:Promise.resolve(null)
  }}
  const host=await startHost({aliases})
  t.after(()=>host.server.close())
  const a=await connect(host,true)
  assert.ok(a.welcome.recordNames)
  a.send('create',{name:'Rogelio',recordName:true})
  const seat=await a.next('seat')
  await a.next('room',m=>m.members[0].nameAudio==='pending')
  const url=host.origin+'/v4/alias/'+seat.uid
  assert.equal((await fetch(url+'.mp3')).status,404)
  const b=await connect(host)
  b.send('join',{code:seat.code,name:'Fentanilo',recordName:false})
  await b.next('seat')
  await b.next('room',m=>m.members[1]?.nameAudio==='local')
  assert.deepEqual(seen,[['Rogelio',true],['Fentanilo',false]])
  finish({ext:'mp3',bytes:Buffer.from('AUDIO')})
  for(const peer of [a,b])await peer.next('room',m=>m.members[0].nameAudio==='mp3')
  const hit=await fetch(url+'.mp3')
  assert.equal(hit.headers.get('content-type'),'audio/mpeg')
  assert.equal(await hit.text(),'AUDIO')
  for(const path of [url+'.wav',host.origin+'/v4/alias/Rogelio.mp3',host.origin+'/sound/voices']){
    assert.equal((await fetch(path)).status,404)
  }
  const c=await connect(host)
  c.send('join',{code:seat.code,name:'Nico',recordName:true})
  await c.next('room',m=>m.members[0].nameAudio==='mp3')
  assert.equal(seen.length,2)
  a.send('leave')
  await a.next('left')
  assert.equal((await fetch(url+'.mp3')).status,404)
})

test('una baja concatena dos clips de la sala y la frase original en una sola reproducción',()=>{
  const rate=1000,buffer=(size,value)=>({
    data:new Float32Array(size).fill(value),getChannelData(){return this.data},
    copyToChannel(src,_,at){this.data.set(src,at)}
  })
  const bank={aliases:new Map([['Rogelio',buffer(110,1)],['Fentanilo',buffer(150,3)]])}
  const cue=line('shot','Rogelio','Fentanilo')
  assert.equal(cue.parts.length,3)
  const {bank:key}=segments.get(cue.parts[1])
  bank[key]=buffer(90000,2)
  let result
  const ctx={sampleRate:rate,createBuffer:(_,n)=>buffer(n,0),
    createBufferSource:()=>({connect(){},start(){result=this.buffer.data}})}
  playReport(ctx,bank,{},cue,()=>{})
  assert.equal(result[0],1)
  assert.ok(result.includes(2))
  assert.equal(result.at(-1),3)
})
