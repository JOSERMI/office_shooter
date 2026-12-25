import {connect} from './peers.js'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {encode} from '../src/protocol.js'
import {distribution,report} from './report.js'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

const capacity=process.argv.includes('--capacity')
const child=fork(new URL('./bench-host.js',import.meta.url))
const [host]=await once(child,'message')
const measure=async action=>{
  const response=once(child,'message')
  child.send(action)
  return (await response)[0]
}
const maps=[],errors=[]
try{
  for(const count of (capacity?[6,8,10]:[6]))for(const map of [0,1]){
    const clients=[],gaps=[],pings=[]
    let rx=0,tx=0,ticks=0,code,measuring=false
    for(let i=0;i<count;i++){
      const c=await connect(host,i===0)
      c.send(i?'join':'create',{code,map,size:count/2,fill:false,name:'Player'+i})
      code=(await c.next('seat')).code
      c.send('ready',{value:true})
      let last=0
      c.ws.on('message',d=>{
        const state=JSON.parse(d)
        if(state.type==='error')errors.push(state.message)
        if(state.type==='state')c.step=state.step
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
    await owner.next('room',r=>r.members.length===count&&r.members.every(m=>m.ready))
    owner.send('start')
    const first=await owner.next('state',m=>m.phase==='live')
    assert.equal(first.players.length,count)
    await measure('begin')
    const loop=monitorEventLoopDelay({resolution:5})
    loop.enable()
    const start=performance.now()
    let seq=0
    measuring=true
    while(performance.now()-start<8000){
      seq++
      const t=performance.now()
      clients.forEach((c,i)=>{
        const yaw=Math.sin((t-start)*.001+i)*.6+(i%2?2.5:0)
        const m=JSON.stringify({type:'input',match:1,round:1,tick:c.step??0,frames:[encode(seq,{f:1,yaw,pitch:0,fire:true})]})
        tx+=Buffer.byteLength(m);c.ws.send(m)
        if(seq%12===1)c.ws.ping(String(t))
      })
      await delay(Math.max(0,start+seq*1000/60-performance.now()))
    }
    measuring=false
    const s=(performance.now()-start)/1000
    loop.disable()
    const server=await measure('end')
    maps.push({map,server,clientLoopP95MS:loop.percentile(95)/1e6,clientLoopMaxMS:loop.max/1e6,rttMS:distribution(pings),betweenMS:distribution(gaps),seconds:s,players:count,
      snapshotsPerSecond:ticks/count/s,bytesPerSnapshot:rx/ticks,
      downstreamKBpsPlayer:rx/(count*1000)/s,upstreamKBpsPlayer:tx/(count*1000)/s,serverOutboundMbps:rx*8/1e6/s})
    owner.send('close');await owner.next('closed')
    for(const c of clients)c.ws.close()
  }
  console.table(maps)
  report(capacity?'capacity':'sockets',{maps,errors})
  assert.deepEqual(errors,[])
  if(capacity){
    report('sockets',{maps:maps.filter(m=>m.players===6),errors})
    for(const row of maps){
      assert.ok(row.snapshotsPerSecond>=19,'Menos de 19 estados por segundo')
      assert.ok(row.downstreamKBpsPlayer<50,'Se excedió la bajada por jugador')
    }
  }
}finally{child.disconnect()}
