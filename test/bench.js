import {connect} from './peers.js'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {encode} from '../src/protocol.js'
import {distribution,report} from './report.js'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const child=fork(new URL('./bench-host.js',import.meta.url))
const [host]=await once(child,'message')
const measure=async action=>{
  const response=once(child,'message')
  child.send(action)
  return (await response)[0]
}
const maps=[],errors=[]
try{
  for(const map of [0,1]){
    const clients=[],gaps=[],pings=[]
    let rx=0,tx=0,ticks=0,code,measuring=false
    for(let i=0;i<6;i++){
      const c=await connect(host,i===0)
      c.send(i?'join':'create',{code,map,name:'Player'+i})
      code=(await c.next('seat')).code
      c.send('ready',{value:true})
      let last=0
      c.ws.on('message',d=>{
        const state=JSON.parse(d)
        if(state.type==='error')errors.push(state.message)
        if(!measuring)return
        rx+=d.length
        if(state.type!=='state')return
        const now=performance.now()
        if(last)gaps.push(now-last)
        last=now;ticks++
      })
      c.ws.on('pong',v=>pings.push(performance.now()-Number(v)))
      clients.push(c)
    }
    const owner=clients[0]
    await owner.next('room',r=>r.members.length===6&&r.members.every(m=>m.ready))
    owner.send('start')
    await owner.next('state',m=>m.phase==='live')
    await measure('begin')
    const start=performance.now()
    let seq=0
    measuring=true
    while(performance.now()-start<8000){
      seq++
      const t=performance.now()
      clients.forEach((c,i)=>{
        const yaw=Math.sin((t-start)*.001+i)*.6+(i%2?2.5:0)
        const m=JSON.stringify({type:'input',match:1,round:1,frames:[encode(seq,{f:1,yaw,pitch:0,fire:true})]})
        tx+=Buffer.byteLength(m);c.ws.send(m)
        if(seq%12===1)c.ws.ping(String(t))
      })
      await delay(Math.max(0,start+seq*1000/60-performance.now()))
    }
    measuring=false
    const s=(performance.now()-start)/1000
    const server=await measure('end')
    maps.push({map,server,rttMS:distribution(pings),betweenMS:distribution(gaps),seconds:s,players:6,
      snapshotsPerSecond:ticks/6/s,bytesPerSnapshot:rx/ticks,
      downstreamKBpsPlayer:rx/6000/s,upstreamKBpsPlayer:tx/6000/s,serverOutboundMbps:rx*8/1e6/s})
    owner.send('close');await owner.next('closed')
    for(const c of clients)c.ws.close()
  }
  console.table(maps)
  report('sockets',{maps,errors})
  assert.deepEqual(errors,[])
}finally{child.disconnect()}
