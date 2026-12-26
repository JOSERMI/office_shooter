// Keep client serialization and timers out of the host CPU and memory sample.
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {tracePauses} from './pauses.js'
import {startHost} from './peers.js'

async function reference(){
  const {lobby}=await import('../.tmp/p10-reference/server.js')
  const server=lobby().listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  const base='127.0.0.1:'+server.address().port
  return {server,base,origin:'http://'+base}
}
const {server,base,origin}=await (process.argv.includes('--previous')?reference():startHost())
const loop=monitorEventLoopDelay({resolution:5})
let trace,cpu,started,timer,peak
function sample(){
  const {heapUsed,rss}=process.memoryUsage()
  peak.heap=Math.max(peak.heap,heapUsed)
  peak.rss=Math.max(peak.rss,rss)
}
process.on('message',message=>{
  if(message==='begin'){
    trace=tracePauses()
    peak={heap:0,rss:0}
    sample()
    timer=setInterval(sample,100)
    loop.reset();loop.enable()
    cpu=process.cpuUsage()
    started=performance.now()
    process.send('ok')
  }else if(message==='stall'){
    // Only a test process is blocked. Never add this hook to the game host.
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,428)
  }else if(message==='end'){
    clearInterval(timer)
    const {user,system}=process.cpuUsage(cpu)
    const ms=performance.now()-started
    sample()
    loop.disable()
    process.send({pauses:trace(),loopP95MS:loop.percentile(95)/1e6,loopMaxMS:loop.max/1e6,userUS:user,systemUS:system,percentOneCore:(user+system)/(10*ms),peakBytes:peak})
  }
})
process.on('disconnect',()=>{clearInterval(timer);server.close()})
process.send({base,origin,server:{admin:server.admin}})
