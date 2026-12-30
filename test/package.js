// Exercise only the modules shipped to the office host, on a loopback port.
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {get as https} from 'node:https'
import {get as http} from 'node:http'
import {gunzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const [, ,folder,cert,key]=process.argv
const root=resolve(folder)
import {execFileSync} from 'node:child_process'
execFileSync(process.execPath,['diagnose.js','--check'],{cwd:root,stdio:'inherit'})
const entry=pathToFileURL(join(root,'server.js'))
const fromZip=createRequire(entry)
assert.equal(fromZip.resolve('ws'),join(root,'node_modules','ws','index.js'))
const {WebSocket}=fromZip('ws')
const {lobby}=await import(entry)
const {HELLO}=await import(new URL('./src/protocol.js',entry))
const tls=cert?{cert:readFileSync(cert),key:readFileSync(key)}:null
const server=lobby({tls}).listen(0,'127.0.0.1')
await once(server,'listening')
const base='127.0.0.1:'+server.address().port
const origin=(tls?'https://':'http://')+base
const ca=tls?.cert
try {
  const request=tls?https:http
  const req=request(origin+'/?s=TEST',{ca,headers:{'Accept-Encoding':'gzip'}})
  const [res]=await once(req,'response')
  assert.equal(res.statusCode,200)
  assert.equal(res.headers['content-encoding'],'gzip')
  const chunks=[]
  for await(const block of res)chunks.push(block)
  assert.ok(gunzipSync(Buffer.concat(chunks)).equals(readFileSync(new URL('../dist/Cero-Tickets.html',import.meta.url))))
  if(!tls){
    for(const file of ['baliza0.glb','baliza1.glb','rusty_metal_06_diff_1k.webp']){
      const result=await fetch(origin+'/v3/'+file)
      assert.equal(result.status,200)
      assert.ok((await result.arrayBuffer()).byteLength>50)
    }
  }
  const client=new WebSocket((tls?'wss://':'ws://')+base+'/play',{ca,origin})
  const receive=async()=>JSON.parse((await once(client,'message',{signal:AbortSignal.timeout(4000)}))[0])
  await once(client,'open')
  client.send(JSON.stringify({...HELLO,host:server.admin}))
  assert.equal((await receive()).admin,true)
  const joined=new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Sin sala 5v5')),5000)
    client.on('message',raw=>{
      const m=JSON.parse(raw)
      if(m.type==='room'){clearTimeout(timer);resolve(m)}
    })
  })
  client.send(JSON.stringify({type:'create',map:1,size:5,teams:['Marea','Forja']}))
  assert.equal((await receive()).type,'seat')
  assert.equal((await joined).size,5)
  client.close()
  await once(client,'close')
  console.log('ZIP verificado · HTML gzip, ws local y creación de sala · '+(tls?'HTTPS/WSS':'HTTP/WS'))
} finally {
  server.close()
}
