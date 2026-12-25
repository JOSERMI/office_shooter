import {web} from '../src/host.js'
import {once} from 'node:events'
import {get} from 'node:http'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {report} from './report.js'

const version=JSON.parse(readFileSync('package.json')).version
const load=name=>JSON.parse(readFileSync('reports/'+name+'.json'))
const profiles=load('perfiles')
const net=load(version+'-sockets')
const server=web().listen(0,'127.0.0.1')
await once(server,'listening')
function size(path){
  return new Promise((resolve,reject)=>{
    get({host:'127.0.0.1',port:server.address().port,path,headers:{'Accept-Encoding':'gzip'}},res=>{
      let bytes=0
      res.on('data',data=>bytes+=data.length)
      res.on('error',reject)
      res.on('end',()=>{
        if(res.statusCode!==200)return reject(Error('HTTP '+res.statusCode+' '+path))
        resolve({bytes,cache:res.headers['cache-control']})
      })
    }).on('error',reject)
  })
}
try{
  const html=await size('/')
  assert.equal(html.bytes,net.gzip,'Repetir npm run bench para este HTML')
  const manifest=JSON.parse(readFileSync('dist/manifest.json'))
  const shared={}
  for(const file of manifest.shared){
    shared[file]=await size('/'+file)
    assert.match(shared[file].cache,/immutable/)
  }
  const audio=(await size('/'+manifest.audio)).bytes
  const initial=html.bytes+Object.values(shared).reduce((sum,s)=>sum+s.bytes,0)
  const worker=await size('/'+manifest.worker)
  assert.match(worker.cache,/immutable/)
  const catalog=(await size('/v4/catalog.json')).bytes
  const rigs={}
  for(const file of manifest.rigs){
    rigs[file]=await size('/'+file)
    assert.match(rigs[file].cache,/immutable/)
  }
  const withModels=initial+catalog+Object.values(rigs).reduce((sum,s)=>sum+s.bytes,0)
  const optional={}
  for(const folder of ['models','pbr'])for(const file of readdirSync('assets/'+folder)){
    optional[file]=await size('/v3/'+file)
    assert.match(optional[file].cache,/max-age=3600/)
  }
  const capacity=load(version+'-capacity')
  const ten=capacity.maps.filter(m=>m.players===10)
  assert.equal(ten.length,2)
  const maps=ten.map(({map,downstreamKBpsPlayer,rttMS,server})=>{
    const items=Object.entries(optional).filter(([key])=>key.endsWith('.webp')&&(!map||key.startsWith('concrete')))
    const textures=items.reduce((sum,[,file])=>sum+file.bytes,0)
    const beacon=optional['baliza'+map+'.glb'].bytes
    const cold=withModels+worker.bytes+audio+textures+beacon
    const samples=profiles.filter(v=>v.map===map)
    assert.equal(new Set(samples.map(v=>v.profile+'-'+v.width)).size,8)
    const render=samples.map(v=>({
      profile:v.profile,width:v.width,render:[v.stats.renderWidth,v.stats.renderHeight],
      fps:v.fps,frameP95MS:v.p95,framePeakMS:v.peakMS,gpuP95MS:v.gpuP95,jsPeakBytes:v.heapPeak
    }))
    const integrated=render.find(v=>v.width===1280&&v.profile==='integrado')
    return {map,players:10,textures,beacon,cold,ifCached:html.bytes+catalog,downstreamKBpsPlayer,loopbackP95MS:rttMS.p95,
      server,render,goals:{separate:html.bytes<initial&&Object.keys(shared).length>0,cold:cold<=8e6,frame:integrated.frameP95MS<33.3,
        fps:Math.round(integrated.fps)>=60,downstream:downstreamKBpsPlayer<50,physicalLanP95:null}}
  })
  report('budget',{html,shared,initial,worker,catalog,rigs,withModels,audio,unit:'Bytes de cuerpo HTTP con gzip. El primer acceso incluye página, motor, juego y estilos. El total en frío suma worker, catálogo, seis GLB, audio, baliza y texturas. Caché ideal de recursos compartidos y opcionales. Sin cabeceras ni voz.',
    browserGPU:profiles[0].gpu,optional,maps})
  console.table(maps.map(m=>({map:m.map,cold:m.cold,...m.goals})))
}finally{server.close()}
