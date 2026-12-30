import {enter} from './peers.js'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {fork} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {once} from 'node:events'
import {encode,inputPacket,VERSION} from '../src/protocol.js'
import {distribution,report} from './report.js'
import {setTimeout as delay} from 'node:timers/promises'
import assert from 'node:assert/strict'

import {distribute} from '../src/pickups.js'
import {Room} from '../src/room.js'
import {perspectives} from '../src/view.js'
import {serialize} from '../src/sim.js'
import {statePrefix,encodeRows,stateWriter,stateReader} from '../src/wire.js'

// Repeat exactly the same inputs independent of OS scheduling. Validate every
// decoded perspective against what the server authorized at that instant.
function replay(map){
  const room=new Room('AC',{size:5,map,beacon:true})
  const links=Array.from({length:10},(_,i)=>{
    const seat=room.join('Player'+i)
    seat.uid=String(i).padStart(12,'0')
    return {seat,write:stateWriter(seat.id),read:stateReader(),cache:{}}
  })
  room.start()
  const g=room.game,bytes=[],bursts=[]
  g.seed=771;g.pickups=distribute(g.map,g.seed,g.round,g.sides)
  g.phase='live';g.left=75
  for(let tick=1;tick<=480;tick++){
    for(const p of g.players)p.u={f:1,yaw:Math.sin(tick/60+p.id)*.6+p.team*2.5,fire:true}
    g.tick()
    if(tick%3)continue
    const snapshot=g.snapshot(),prefix=statePrefix(snapshot,tick,1)
    const viewFor=perspectives(g,snapshot)
    let total=0
    for(const {seat,write,read,cache} of links){
      const view=viewFor(seat)
      const delta=write({tick,match:1,round:view.round,players:view.players})
      const raw=encodeRows(prefix,view,delta,tick,cache)
      const expected={type:'state',tick,match:1,...view,ack:tick}
      assert.deepEqual(read(JSON.parse(raw)),JSON.parse(serialize(expected)))
      bytes.push(Buffer.byteLength(raw))
      total+=bytes.at(-1)
    }
    bursts.push(total)
  }
  return {map,totalBytes:bursts.reduce((a,b)=>a+b,0),packetBytes:distribution(bytes),burstBytes:distribution(bursts)}
}

const five=process.argv.includes('--five')
const freeze=five&&process.argv.includes('--pause195')
const capacity=process.argv.includes('--capacity')
if(five&&process.argv.includes('--baseline'))throw Error('La referencia de P11 se mide en el commit de F25-P01')
const child=fork(new URL('./bench-host.js',import.meta.url),freeze?['--timeline']:[])
const [host]=await once(child,'message')
const measure=async action=>{
  const response=once(child,'message')
  child.send(action)
  return (await response)[0]
}
const maps=[],errors=[]
try{
  for(const count of (five?[10]:capacity?[6,8,10]:[6]))for(const map of [0,1]){
    const clients=[],gaps=[],pings=[],recovery=[]
    let rx=0,tx=0,ticks=0,measuring=false
    for(let i=0;i<count;i++){
      const c=await enter(host,'Player'+i,i?undefined:{map,size:count/2,fill:false,minutes:0})
      let last=0
      c.arrivals=[]
      c.ws.on('message',d=>{
        const state=JSON.parse(d)
        if(state.type==='error')errors.push(state.message)
        if(state.type==='state')c.step=state.step
        if(!measuring)return
        rx+=d.length
        if(state.type!=='state')return
        const now=performance.now()
        if(last)gaps.push(now-last)
        if(freeze)c.arrivals.push({epoch:Date.now(),at:now,tick:state.tick})
        last=now;ticks++
      })
      c.ws.on('pong',v=>pings.push(performance.now()-Number(v)))
      clients.push(c)
    }
    const owner=clients[0]
    await owner.next('room',r=>r.members.length===count)
    owner.send('launch')
    // Teams on screen for 2.6 s and the countdown, before anyone can move.
    await delay(3000)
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
      if(freeze&&seq===180)child.send('pause195')
      const t=performance.now()
      clients.forEach((c,i)=>{
        const yaw=Math.sin((t-start)*.001+i)*.6+(i%2?2.5:0)
        const m=JSON.stringify(inputPacket({match:1,round:1,tick:c.step??0,frames:[encode(seq,{f:1,yaw,pitch:0,fire:true})]}))
        tx+=Buffer.byteLength(m);c.ws.send(m)
        if(seq%12===1)c.ws.ping(String(t))
      })
      await delay(Math.max(0,start+seq*1000/60-performance.now()))
    }
    measuring=false
    const s=(performance.now()-start)/1000
    loop.disable()
    const server=await measure('end')
    if(freeze){
      const [from,to]=server.stall
      assert.ok(to-from>=190)
      const resumed=server.timeline.find(sample=>sample.epoch>=to)
      assert.ok(resumed,'Sin publicación después de la pausa')
      delete server.timeline
      for(const {arrivals} of clients){
        const i=arrivals.findIndex(sample=>sample.tick===resumed.tick)
        assert.ok(i>0&&i+4<arrivals.length)
        assert.ok(arrivals.slice(i+1,i+5).every((s,j)=>s.tick-arrivals[i+j].tick>=2))
        const first=arrivals[i],prev=arrivals[i-1]
        const next=arrivals.slice(i+1,i+5).map((sample,j)=>sample.at-arrivals[i+j].at)
        recovery.push({gapMS:first.at-prev.at,steps:first.tick-prev.tick,afterResumeMS:first.epoch-to,nextMS:next})
      }
      assert.equal(recovery.length,10)
      assert.ok(recovery.every(r=>r.steps>=9&&r.nextMS.every(ms=>ms>=0)))
    }
    maps.push({map,server,recovery:freeze?recovery:undefined,clientLoopP95MS:loop.percentile(95)/1e6,clientLoopMaxMS:loop.max/1e6,rttMS:distribution(pings),betweenMS:distribution(gaps),seconds:s,players:count,
      snapshotsPerSecond:ticks/count/s,bytesPerSnapshot:rx/ticks,
      downstreamKBpsPlayer:rx/(count*1000)/s,upstreamKBpsPlayer:tx/(count*1000)/s,serverOutboundMbps:rx*8/1e6/s})
    // The room closes with its last player. The next map starts a new one.
    for(const c of clients)c.send('leave')
    await Promise.all(clients.map(c=>c.next('left')))
    for(const c of clients)c.ws.close()
  }
  console.table(maps)
  if(five){
    const reference=[0,1].map(replay)
    const series=process.argv.includes('--p19')?'p19':'p13'
    report(series+(freeze?'-recovery':'-five'),{protocol:VERSION,maps,errors,reference})
    console.table(reference)
    const baseline=JSON.parse(readFileSync(new URL('../reports/0.12.0-p11-before.json',import.meta.url)))
    for(const result of reference){
      const before=baseline.reference[result.map]
      assert.equal(result.packetBytes.samples,before.packetBytes.samples)
      assert.ok(result.totalBytes<before.totalBytes*.8,'La repetición debe ahorrar al menos 20 % de bytes')
      assert.ok(result.burstBytes.p95<before.burstBytes.p95*.5,'Revisar la distribución de refrescos')
    }
  }else report(capacity?'capacity':'sockets',{maps,errors})
  assert.deepEqual(errors,[])
  if(five||capacity){
    if(!five)report('sockets',{maps:maps.filter(m=>m.players===6),errors})
    for(const row of maps){
      assert.ok(row.snapshotsPerSecond>=19,'Menos de 19 estados por segundo')
      assert.ok(row.downstreamKBpsPlayer<50,'Se excedió la bajada por jugador')
    }
  }
}finally{child.disconnect()}
