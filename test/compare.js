// Run the same 10 client workload against P3 and P4, in opposite
// order on the two maps. Use only our verified previous local ZIP.
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {connect} from './peers.js'
import {report} from './report.js'
import {encode} from '../src/protocol.js'
import assert from 'node:assert/strict'
const results=[]
const delayed=process.argv.includes('--repeat')
function stats(a){
  a.sort((a,b)=>a-b)
  const at=p=>a[Math.ceil(a.length*p)-1]
  return {n:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)}
}
for(const map of [0,1])for(const previous of (Boolean(map)!==delayed?[false,true]:[true,false])){
  const child=fork(new URL('./bench-host.js',import.meta.url),previous?['--previous']:[])
  const peers=[],times=[],ages=[],rtt=[],gaps=[],errors=[]
  const [h]=await once(child,'message')
  try{
    let code,active=false
    for(let i=0;i<10;i++){
      const c=await connect(h,!i)
      c.send(i?'join':'create',{code,map,size:5,name:'P'+i,fill:false})
      code=(await c.next('seat')).code
      peers.push(c)
      c.send('ready',{value:true})
      c.frames=[]
      let last
      c.ws.on('packet',m=>{
        if(m.type==='error')errors.push(m.message)
        if(m.type!=='state')return
        c.step=m.step
        if(!active||!m.ack)return
        const now=performance.now()
        ages.push(now-times[m.ack])
        if(last)gaps.push(now-last)
        last=now
      })
      c.ws.on('pong',b=>rtt.push(performance.now()-Number(b)))
    }
    const owner=peers[0]
    await owner.next('room',r=>r.members.length===10&&r.members.every(m=>m.ready))
    owner.send('start')
    await owner.next('state',m=>m.phase==='live')
    const measure=async message=>{
      const reply=once(child,'message')
      child.send(message)
      return (await reply)[0]
    }
    await measure('begin')
    const loop=monitorEventLoopDelay({resolution:5})
    loop.enable()
    active=true
    const start=performance.now()
    for(let seq=1;seq<=480;seq++){
      times[seq]=performance.now()
      for(const [i,c] of peers.entries()){
        c.frames.push(encode(seq,{yaw:Math.sin(seq/50+i)*.5+(i%2?2.5:0),pitch:0,f:1,fire:true}))
        const phase=(seq+7*i+38)%120
        if(phase>=30&&phase<36)continue
        c.send('input',{match:1,round:1,tick:c.step??0,frames:c.frames})
        c.frames=[]
        if(seq%6===1)c.ws.ping(String(performance.now()))
      }
      await delay(Math.max(0,start+seq*1000/60-performance.now()))
    }
    active=false
    loop.disable()
    const server=await measure('end')
    assert.deepEqual(errors,[])
    assert.ok(ages.length>1350&&rtt.length>650)
    results.push({map,server,clientLoopMaxMS:loop.max/1e6,clientLoopP95MS:loop.percentile(95)/1e6,version:previous?'0.5.0':'0.6.0',lastAckMS:stats(ages),rttMS:stats(rtt),gapMS:stats(gaps)})
    console.log(results.at(-1))
  }finally{
    for(const c of peers)c.ws.terminate()
    child.disconnect()
  }
}
report(delayed?'compare-reverse':'compare',{results,method:'Dos procesos locales. 10 jugadores, 8 s por mapa y versión, movimiento y disparos, entradas retenidas seis pasos cada dos segundos por cliente. Edad de la última entrada confirmada al recibir cada estado en el cliente, ping WS y separación entre estados.'})
