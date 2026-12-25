import {startHost,connect} from './peers.js'
import {Room} from '../src/room.js'
import {perspective} from '../src/view.js'
import {encode,decode} from '../src/protocol.js'
import {setTimeout as delay} from 'node:timers/promises'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {report} from './report.js'

const duration=Number(process.env.SOAK_SECONDS||120)
const results={mode:'2 salas 5v5, reloj fijo y sockets en loopback',simulatedSeconds:1800,realSeconds:duration}
function fixed(){
  const rooms=[0,1].map(map=>{
    const r=new Room('R'+map,{map,size:5,fill:false})
    for(let i=0;i<10;i++)r.join(map+'-J'+i).ready=true
    r.start()
    return r
  })
  let drops=0,peak=0
  const memory=[]
  for(let tick=0;tick<108000;tick++){
    const now=Date.now()
    for(const room of rooms){
      if(room.game.phase==='match'){
        for(const m of room.members.values())m.ready=true
        room.start()
      }
      for(const m of room.members.values()){
        if(tick%3600===0&&m.id===2){
          const score=[...room.game.score]
          m.ticket='resume';room.reserve(m,now);room.resume(m.ticket,now+200)
          assert.deepEqual(room.game.score,score);drops++
        }
        if(tick%300<285||tick%4===0){
          const yaw=Math.sin(tick/60+m.id)*2
          const frame=encode(tick+1,{f:1,yaw,pitch:0,fire:true})
          if(tick%60===0)m.queue.push([frame,frame])
          else m.queue.push([frame])
          assert.ok(decode(frame))
        }
        peak=Math.max(peak,m.queue.pending.length)
      }
      room.tick(now)
      if(tick%30===0)for(const m of room.members.values()){
        const view=perspective(room.game,m)
        assert.ok(view.players.every(p=>p.name.startsWith(room.map+'-')))
        assert.ok(view.players.every(p=>p.team===Math.floor(m.id/5)||!('ammo' in p)))
      }
    }
    if(tick%18000===0){
      global.gc?.()
      memory.push(process.memoryUsage().heapUsed)
    }
  }
  assert.ok(peak<=12)
  assert.ok(memory.at(-1)-memory[1]<16*1024*1024)
  return {matches:rooms.map(r=>r.match),drops,peak,heapAfterGC:memory}
}
async function sockets(){
  const host=await startHost()
  const clients=[],counts=[0,0],lag=monitorEventLoopDelay({resolution:10})
  let errors=0,maxQueue=0,resumes=0
  const observe=(c,map)=>{
    c.ws.on('packet',m=>{
      if(m.type==='error')errors++
      if(m.type!=='state')return
      if(!m.players.every(p=>p.name.startsWith(map+'-')))errors++
      counts[map]++;c.state=m
    })
    return c
  }
  try{
    for(const map of [0,1]){
      let code
      for(let i=0;i<10;i++){
        const c=observe(await connect(host,i===0),map)
        c.send(i===0?'create':'join',{map,code,size:5,name:map+'-J'+i,fill:false})
        c.seat=await c.next('seat');code=c.seat.code
        c.send('ready',{value:true})
        clients.push(c)
      }
      const a=clients[map*10]
      await a.next('room',r=>r.members.length===10&&r.members.every(m=>m.ready))
      a.send('start')
    }
    const cpu=process.cpuUsage(),start=performance.now(),memory=[]
    lag.enable()
    let seq=0,next=8,sample=0
    while(performance.now()-start<duration*1000){
      const seconds=(performance.now()-start)/1000
      if(seconds>=sample){
        memory.push(process.memoryUsage().rss)
        sample+=10
      }
      if(seconds>=next){
        const i=resumes%2?19:4,old=clients[i]
        old.ws.terminate()
        await delay(350)
        const c=observe(await connect(host),Math.floor(i/10))
        c.send('resume',old.seat)
        c.seat=await c.next('seat')
        assert.equal(c.seat.uid,old.seat.uid)
        clients[i]=c;resumes++;next+=19
      }
      seq++
      for(const c of clients){
        maxQueue=Math.max(maxQueue,c.ws.bufferedAmount)
        if(c.state?.phase==='live'){
          const action=encode(seq,{f:1,yaw:Math.cos(seconds+c.seat.id),pitch:0,fire:true})
          c.send('input',{match:c.state.match,round:c.state.round,tick:c.state.step,frames:[action]})
        } else if(seq%20===0)c.send('ping',{at:seq})
      }
      await delay(18)
    }
    lag.disable()
    assert.equal(errors,0)
    assert.ok(counts.every(n=>n>duration*50))
    assert.ok(maxQueue<1024*1024)
    return {counts,errors,resumes,maxQueue,memoryRSS:memory,cpuMicroseconds:process.cpuUsage(cpu),loopP95ms:lag.percentile(95)/1e6}
  } finally{
    lag.disable()
    for(const c of clients)c.ws.terminate()
    await new Promise(resolve=>host.server.close(resolve))
  }
}
results.fixed=fixed()
console.log(results.fixed)
results.sockets=await sockets()
report('soak',results)
console.log(results.sockets)
