// Keep client serialization and timers out of the host CPU and memory sample.
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {tracePauses} from './pauses.js'
import {WebSocket} from 'ws'
import {startHost} from './peers.js'

async function reference(){
  const {lobby}=await import('../.tmp/p10-reference/server.js')
  const server=lobby().listen(0,'127.0.0.1')
  await new Promise(resolve=>server.once('listening',resolve))
  const base='127.0.0.1:'+server.address().port
  return {server,base,origin:'http://'+base}
}
const {server,base,origin,release}=await (process.argv.includes('--previous')?reference():startHost({held:true}))
// Only in the separate test process. Observe the first seat at ws.send,
// before any buffering or scheduling on the receiving computer.
let timeline,seat
if(process.argv.includes('--timeline')){
  const send=WebSocket.prototype.send
  WebSocket.prototype.send=function(data,...args){
    if(timeline&&(!seat||seat===this)&&typeof data==='string'&&data.startsWith('{"type":"state","tick":')){
      seat=this
      timeline.push({tick:parseInt(data.slice('{"type":"state","tick":'.length),10),at:performance.now(),epoch:Date.now()})
    }
    return send.call(this,data,...args)
  }
}
const loop=monitorEventLoopDelay({resolution:5})
let trace,cpu,started,timer,peak,stall
function sample(){
  const {heapUsed,rss}=process.memoryUsage()
  peak.heap=Math.max(peak.heap,heapUsed)
  peak.rss=Math.max(peak.rss,rss)
}
process.on('message',message=>{
  if(message==='release')release()
  else if(message==='begin'){
    if(process.argv.includes('--timeline')){timeline=[];seat=null}
    stall=undefined
    trace=tracePauses()
    peak={heap:0,rss:0}
    sample()
    timer=setInterval(sample,100)
    loop.reset();loop.enable()
    cpu=process.cpuUsage()
    started=performance.now()
    process.send('ok')
  }else if(message==='stall'||message==='pause195'){
    // Only a test process is blocked. Never add this hook to the game host.
    const from=Date.now()
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,message==='stall'?428:195)
    stall=[from,Date.now()]
  }else if(message==='end'){
    clearInterval(timer)
    const {user,system}=process.cpuUsage(cpu)
    const ms=performance.now()-started
    sample()
    loop.disable()
    process.send({timeline,stall,pauses:trace(),loopP95MS:loop.percentile(95)/1e6,loopMaxMS:loop.max/1e6,userUS:user,systemUS:system,percentOneCore:(user+system)/(10*ms),peakBytes:peak})
    timeline=seat=null
  }
})
process.on('disconnect',()=>{clearInterval(timer);server.close()})
process.send({base,origin})
