import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {mkdtemp} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {studio} from '../scripts/voice-studio.js'
import {render,direction} from '../scripts/sound-clips.js'

const input={text:'¡Rogelio hizo puré a Fentanilo!',seconds:4.8,style:'relato',consent:'generate'}
const files={content:['wav','dat'].map(ext=>({type:'resource_link',name:'take.'+ext}))}

test('Sound usa el guion y el tiempo elegidos, sin interpretar el texto como órdenes',()=>{
  const params=direction({...input,note:'Entusiasta.'},'voice')
  assert.equal(params.voice_id,'voice')
  assert.equal(params.transcript[0].text,input.text)
  assert.ok(params.transcript[0].end<params.seconds)
  assert.match(params.caption.description,/Entusiasta/)
  for(const patch of [{text:' '},{text:'x'.repeat(501)},{text:'[test]'},{style:'constructor'},{seconds:61},{seconds:-1}]){
    assert.throws(()=>direction({...input,...patch},'voice'))
  }
})

test('un recibo incierto permite una consulta de estado y nunca repite la generación',async()=>{
  const calls=[]
  const client={async call(action){
    calls.push(action)
    return calls.length===1?{structuredContent:{status:'unknown',task_id:'test'}}:files
  }}
  const pair=await render(client,{},pair=>pair)
  assert.ok(pair.wav&&pair.dat)
  assert.deepEqual(calls,['extend_audio','get_audio_result'])
  let count=0
  await assert.rejects(render({call:async()=>{count++;return {structuredContent:{status:'blocked'}}}},{}))
  assert.equal(count,1)
})

test('el estudio solo acepta su propio origen y nunca publica datos privados de Sound',async t=>{
  const events=[]
  const handle={close(){},async call(method,args){
    events.push(method)
    if(method==='list_voices')return {structuredContent:{voices:[{voice_id:'private',description:'Voz original ficticia de locutor deportivo argentino'}]}}
    if(method==='create_voice')return {structuredContent:{voice_id:'private-add'}}
    assert.equal(args.voice_id,'private')
    return files
  }}
  const dir=await mkdtemp(join(tmpdir(),'tc-studio-'))
  const key='12345678-abcd-4abc-9123-0123456789ab'
  const server=studio(async()=>handle,async()=>({key,audio:{wav:'capturas/voces/relato.wav',mp3:'assets/audio/locutor/demo.mp3'}}),{dir,legacy:null})
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>server.close())
  const url='http://127.0.0.1:'+server.address().port
  const post=(name,body,origin=url)=>fetch(url+'/sound/'+name,{method:'POST',headers:{origin,'content-type':'application/json','x-cero-tickets':'sound'},body:JSON.stringify(body)})
  assert.equal((await post('voices',{},'null')).status,403)
  assert.equal((await post('render',input,'https://example.org')).status,403)
  assert.equal((await post('other',{})).status,404)
  assert.equal(events.length,0)
  const r=await (await post('voices',{})).json()
  assert.ok(r.voices[0].original)
  assert.ok(!JSON.stringify(r).includes('private'))
  const voice=r.voices[0].key
  assert.equal((await post('render',{...input,voice:'private'})).status,400)
  assert.equal((await post('render',{...input,voice,consent:''})).status,400)
  const take=await (await post('render',{...input,voice})).json()
  assert.deepEqual(take.urls,{wav:'/sound/take/'+key+'.wav',mp3:'/sound/take/'+key+'.mp3'})
  assert.equal((await fetch(url+'/sound/take/'+key+'.dat')).status,404)
  assert.equal((await post('create',{description:'test'})).status,400)
  assert.deepEqual(events,['list_voices','extend_audio'])
  const created=await (await post('create',{consent:'save-one-private-voice',description:'Relator de prueba',sample:'La tarde está tranquila y el partido recién comienza, pero en cualquier momento puede llegar la jugada que cambie la historia.'})).json()
  assert.equal(created.voices.length,2)
  assert.ok(!JSON.stringify(created).includes('private-add'))
})
