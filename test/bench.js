import {distribution,report} from './report.js'
const maps=[]
import {lobby} from '../server.js'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {setTimeout as delay} from 'node:timers/promises'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const page=readFileSync(new URL('../dist/Turno-Cero.html',import.meta.url))
console.log('HTML',page.length,'bytes, gzip',gzipSync(page,{level:9}).length)
const server=lobby().listen(0,'127.0.0.1')
await once(server,'listening')
const host='127.0.0.1:'+server.address().port
try {
  for(const map of [0,1]) {
    const clients=[],gaps=[],rtts=[]
    let rx=0,tx=0,ticks=0,measuring=false
    for(let i=0;i<6;i++) {
      const ws=new WebSocket('ws://'+host+'/play/'+map,{origin:'http://'+host})
      let last=0
      ws.on('pong',d=>rtts.push(performance.now()-Number(d)))
      ws.on('message',d=>{if(measuring){
        const t=performance.now()
        if(last)gaps.push(t-last)
        if(!last || t-last>0 && ticks%17===0)ws.ping(String(t))
        last=t;rx+=d.length;ticks++
      }})
      await once(ws,'open')
      ws.send(JSON.stringify({name:'Player'+i}))
      clients.push(ws)
    }
    await delay(3250)
    measuring=true
    const start=performance.now()
    const send=setInterval(()=>{
      clients.forEach((ws,i)=>{
        const y=Math.sin((performance.now()-start)*.001+i)*.6+(i<3?0:Math.PI)
        const m=JSON.stringify([1,0,+y.toFixed(3),0,1,0,0])
        tx+=Buffer.byteLength(m);ws.send(m)
      })
    },25)
    await delay(8000)
    clearInterval(send)
    measuring=false
    const s=(performance.now()-start)/1000
    maps.push({map,rttMS:distribution(rtts),betweenMS:distribution(gaps),seconds:s,players:6,snapshotsPerSecond:ticks/6/s,bytesPerSnapshot:rx/ticks,
      downstreamKBpsPlayer:rx/6000/s,upstreamKBpsPlayer:tx/6000/s,serverOutboundMbps:rx*8/1e6/s})
    for(const c of clients)c.close()
  }
  console.table(maps)
  report('sockets',{maps,errors:[]})
} finally {server.close()}
