import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {mkdtemp,readFile,mkdir,writeFile,copyFile} from 'node:fs/promises'
import {studio} from '../scripts/voice-studio.js'

const sample='capturas/voces/relato.wav'
const mp3='assets/audio/locutor/demo.mp3'
const settings={description:'Otra voz argentina',style:'humor',seconds:4.8,note:'Con una sonrisa.',automatic:true}
async function open(t,options,connect,save){
  const server=studio(connect,save,options).listen(0,'127.0.0.1')
  await once(server,'listening')
  const close=async()=>{
    if(server.listening)await new Promise(resolve=>server.close(resolve))
  }
  t.after(close)
  const url='http://127.0.0.1:'+server.address().port
  const post=(path,body={},origin=url)=>fetch(url+'/sound/'+path,{
    method:'POST',headers:{origin,'content-type':'application/json','x-cero-tickets':'sound'},body:JSON.stringify(body)})
  const get=(path,extra={})=>fetch(url+path,{headers:{'sec-fetch-site':'same-origin',...extra}})
  return {post,get,close}
}
test('la toma persiste en disco tras reiniciar y se puede consultar sin conexión a Sound',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'tc-takes-')),options={dir,legacy:null}
  let calls=0
  const connect=async()=>({close(){},async call(method){
    if(method==='list_voices')return {structuredContent:{voices:[{voice_id:'privado',description:settings.description}]}}
    calls++
    return {content:['wav','dat'].map(ext=>({type:'resource_link',name:'clip.'+ext}))}
  }})
  const id=randomUUID()
  const a=await open(t,options,connect,async()=>({key:id,audio:{wav:sample,mp3}}))
  const {voices}=await (await a.post('voices')).json()
  const body={...settings,text:'¡Probando!',voice:voices[0].key,consent:'generate'}
  const {entry}=await (await a.post('render',body)).json()
  assert.equal(entry.settings.interpretation,'Con humor')
  assert.equal(entry.settings.automatic,true)
  assert.equal(entry.settings.note,body.note)
  assert.equal(entry.text,body.text)
  assert.equal(calls,1)
  await a.close()
  const b=await open(t,options,()=>{calls++;throw Error('sin conexión')})
  assert.equal((await b.post('history',{},'https://example.org')).status,403)
  const history=await (await b.post('history')).json()
  assert.deepEqual(history.entries,[entry])
  assert.doesNotMatch(JSON.stringify(history),/privado|voice_id|\.dat/)
  for(const [ext,file] of [['mp3',mp3],['wav',sample]]){
    const r=await b.get(entry.urls[ext])
    assert.deepEqual(Buffer.from(await r.arrayBuffer()),await readFile(file))
  }
  const range=await b.get(entry.urls.wav,{range:'bytes=0-3'})
  assert.equal(range.status,206)
  assert.equal(await range.text(),'RIFF')
  assert.equal((await b.get(entry.urls.wav,{'sec-fetch-site':'cross-site'})).status,403)
  for(const suffix of ['.json','.dat','/toma.json'])assert.equal((await b.get('/sound/take/'+id+suffix)).status,404)
  assert.equal(calls,1)
  const c=await open(t,options,connect)
  assert.equal((await (await c.post('voices')).json()).voices[0].key,entry.settings.voice)
})

test('la migración conserva los audios previos y solo admite completar ajustes faltantes',async t=>{
  const base=await mkdtemp(join(tmpdir(),'tc-migrate-'))
  const dir=join(base,'data'),legacy=join(base,'old'),key=randomUUID(),worker=randomUUID()
  for(const id of [key,worker]){
    await mkdir(join(legacy,id),{recursive:true})
    await copyFile(sample,join(legacy,id,'original.wav'))
  }
  await writeFile(join(legacy,worker,'corte.wav'),'alias')
  const damaged=join(dir,randomUUID())
  await mkdir(damaged,{recursive:true})
  await writeFile(join(damaged,'toma.json'),'incompleto')
  const connect=()=>{throw Error('offline')}
  const a=await open(t,{dir,legacy},connect)
  const {entries,skipped}=await (await a.post('history')).json()
  assert.equal(entries.length,1)
  assert.equal(entries[0].settings,null)
  assert.equal(skipped,1)
  const old={key,text:'Texto de muestra',settings}
  assert.equal((await a.post('recover',{...old,key:'../../etc'})).status,400)
  assert.equal((await a.post('recover',old,'null')).status,403)
  assert.equal((await a.post('recover',old)).status,200)
  await a.post('recover',{...old,text:'Cambio indebido'})
  await a.close()
  const b=await open(t,{dir,legacy:null},connect)
  const saved=await (await b.post('history')).json()
  assert.equal(saved.entries.length,1)
  assert.equal(saved.entries[0].text,old.text)
  assert.equal(saved.entries[0].settings.note,settings.note)
  assert.equal((await b.get(saved.entries[0].urls.wav)).status,200)
})
