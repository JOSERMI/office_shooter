// Observe the real game socket in its owning context. The injected pause
// belongs only to this harness. No hook or artificial delay ships in the ZIP.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {readFileSync,writeFileSync} from 'node:fs'
import {fork} from 'node:child_process'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import assert from 'node:assert/strict'
import {timing} from './timing.js'
import {styles} from '../src/skin.js'
import {connect} from './peers.js'
import {encode,inputPacket} from '../src/protocol.js'

const previous=process.argv.includes('--previous')
const folder=previous?'.tmp/p10-reference/':''
const {HELLO}=await import(previous?'../.tmp/p10-reference/src/protocol.js':'../src/protocol.js')
const version=JSON.parse(readFileSync(folder+'package.json')).version
const channel=process.env.BROWSER||'chrome'
const rounds=Number(process.env.TRIALS||1)
const reverse=process.argv.includes('--reverse')
const trace=process.argv.includes('--trace')
const first=process.argv.includes('--first')
const deathmatch=process.argv.includes('--p20')
const supplies=deathmatch||process.argv.includes('--p19')
const anatomy=supplies||process.argv.includes('--p18')
const outfits=anatomy||process.argv.includes('--p17')?[7,9,3,8,6,10,13,4,11]:null
const tag=deathmatch?'p20':supplies?'p19':anatomy?'p18':outfits?'p17':process.argv.includes('--baseline')?'p13-before':'p13'
const results=[]
// Local analysis only. Start after preparing the lobby so traces exclude
// navigation, the host link and setup. Keep raw browser events out of reports.
async function traceEntry(page){
  const session=await page.context().newCDPSession(page)
  const events=[]
  session.on('Tracing.dataCollected',({value})=>events.push(...value))
  await session.send('Tracing.start',{categories:'devtools.timeline,blink,cc,gpu,viz,toplevel,renderer.scheduler,blink.user_timing,disabled-by-default-gpu.service,disabled-by-default-devtools.timeline'})
  return async()=>{
    const complete=once(session,'Tracing.tracingComplete')
    await session.send('Tracing.end')
    await complete
    const threads=new Map(events.filter(e=>e.name==='thread_name').map(e=>[e.tid,e.args.name]))
    const start=events.find(e=>e.name==='tc.start').ts
    const rows=events.filter(e=>e.ts>=start&&((e.dur>2000&&e.ph==='X')||e.name.startsWith('tc.')))
      .map(e=>[Math.round((e.ts-start)/100)/10,Math.round((e.dur||0)/100)/10,threads.get(e.tid),e.name])
    writeFileSync('.tmp/entry-'+channel+'.json',JSON.stringify(rows))
    await session.detach()
    return rows.filter(([,duration,thread,name])=>thread==='CrGpuMain'&&duration>=15&&
      /::(Flush|FinishPaintRenderPass|FinishPaintCurrentFrame)$/.test(name))
      .map(([atMS,durationMS,,name])=>({atMS,durationMS,name}))
  }
}
function observe(){
  // Buffer timestamps in the socket's own context. A console message per
  // packet both perturbs the trace and races the end of the server sample.
  const group=()=>({pong:[],delivery:[],ack:[]})
  const capture=globalThis.tcCapture={received:[],before:group(),after:group(),inject:false}
  const send=WebSocket.prototype.send
  const watched=new WeakSet()
  WebSocket.prototype.send=function(raw){
    if(!watched.has(this)){
      watched.add(this)
      let last=0,ack=0
      const pending=new Map()
      this.addEventListener('message',e=>{
        const packet=JSON.parse(e.data),now=performance.now()
        const log=(key,v)=>(capture.inject?capture.after:capture.before)[key].push(Math.round(v*1000)/1000)
        if(packet.type==='pong')log('pong',now-packet.at)
        if(packet.type!=='state')return
        capture.received.push({tick:packet.tick,at:now})
        if(last)log('delivery',now-last)
        last=now
        if(packet.ack>ack&&pending.has(packet.ack)){
          log('ack',now-pending.get(packet.ack))
          ack=packet.ack
        }
      })
      this.addEventListener('tc-input',e=>pending.set(e.detail,performance.now()))
    }
    const m=JSON.parse(raw)
    const frames=m[0]==='i'?m[4]:m.type==='input'?m.frames:[]
    for(const f of frames)this.dispatchEvent(new CustomEvent('tc-input',{detail:f[0]}))
    return send.call(this,raw)
  }
}
function instrument(){
  const schedule=window.setInterval
  window.sample={entry:[],live:[],stall:[],holds:0}
  sample.long=[]
  // Preserve the whole observation window. Measure the transition beginning
  // at the actual input separately from the time spent waiting in the lobby.
  sample.transition=[]
  document.addEventListener('click',e=>{
    if(e.target.closest('#startMatch')){
      sample.clicked=performance.now()
      performance.mark('tc.click')
    }
  },true)
  new PerformanceObserver(list=>{
    if(window.mark)for(const f of list.getEntries())sample.long.push([Math.round(f.duration),Math.round(f.blockingDuration),f.scripts.map(s=>[s.sourceFunctionName,Math.round(s.duration)])])
  }).observe({type:'long-animation-frame'})
  let last
  function frame(){
    const now=performance.now()
    if(window.mark){
      const live=/^[145]:/.test(document.querySelector('#timer').textContent)
      if(sample.clicked&&!live&&!sample.holds){
        if(!sample.firstHUD&&!document.querySelector('#hud').hidden){
          sample.firstHUD=now-sample.clicked
          performance.mark('tc.hud')
        }
        if(!sample.drawn&&sample.firstHUD&&document.querySelector('#timer').textContent&&document.querySelector('#blue small')){
          sample.drawn=now-sample.clicked
          performance.mark('tc.score')
        }
        sample.transition.push(now-Math.max(last??0,sample.clicked))
      }
      if(last&&now-last>50&&!sample.holds)performance.mark('tc.gap.'+Math.round(now-last))
      if(last)sample[sample.holds?'stall':live?'live':'entry'].push(now-last)
    }
    last=now
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  window.setInterval=(fn,delay,...args)=>schedule(()=>{
    fn(...args)
    if(delay===1500&&window.inject&&!sample.holds){
      sample.holds++
      const end=performance.now()+244
      while(performance.now()<end){}
    }
  },delay)
}
function stats(a){
  const b=a.slice().sort((x,y)=>x-y)
  assert.ok(b.length>0)
  return {n:b.length,p95:+b[Math.ceil(b.length*.95)-1].toFixed(3),max:+b.at(-1).toFixed(3)}
}
// The office host runs in its own process. Keep Playwright and its
// its callbacks out of both the server loop and its measurements.
const child=fork(new URL('./bench-host.js',import.meta.url),previous?['--previous']:['--timeline'])
async function measure(action){
  const response=once(child,'message')
  child.send(action)
  return (await response)[0]
}
let browser
try{
  const [{base,origin,server}]=await once(child,'message')
  browser=await chromium.launch({channel,headless:true})
  for(let run=1;run<=rounds;run++)for(const map of (reverse?[1,0]:[0,1]).slice(0,first?1:2)){
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    const clients=[],errors=[]
    let timer
    const control=[],loop=monitorEventLoopDelay({resolution:5})
    try{
      p.setDefaultTimeout(15000)
      p.on('pageerror',e=>{errors.push(e.message);console.log('Error',e.message)})
      await p.addInitScript(observe)
      await p.addInitScript(instrument)
      p.on('worker',w=>w.evaluate(observe).catch(e=>errors.push(e.message)))
      await p.goto(origin+'/#host='+server.admin)
      await p.click('#play')
      await p.fill('#playerName','Local').catch(async err=>{
        console.error('Apertura',p.workers().length,await p.getAttribute('html','data-transport'),await p.textContent('#error'),await p.textContent('#connectInfo'))
        throw err
      })
      await p.selectOption('#size','5')
      await p.selectOption('#arena',String(map))
      await p.selectOption('#roomMode',deathmatch?'dm':'rounds')
      if(deathmatch)await p.selectOption('#roomMinutes','5')
      await p.uncheck('#fill')
      await p.fill('#teamA','Marea');await p.fill('#teamB','Forja');await p.click('#createGame')
      await p.waitForSelector('#roomCode')
      const code=await p.innerText('#roomCode')
      for(let i=1;i<10;i++){
        const c=await connect({base,origin},false,HELLO)
        clients.push(c)
        c.send('join',{code,name:'P'+i,skin:outfits?styles[outfits[i-1]].kit:undefined})
        await c.next('seat')
        c.send('ready',{value:true})
        c.ws.on('packet',m=>{if(m.type==='state')c.state=m})
      }
      const prepStart=performance.now()
      await p.click('#ready')
      const readyWait=performance.now()-prepStart
      await p.waitForSelector('#startMatch:enabled')
      const other=clients[0].ws
      other.on('pong',t=>control.push(performance.now()-Number(t)))
      let n=0
      timer=setInterval(()=>{
        n++
        if(n%6===0)other.ping(String(performance.now()))
        for(const [i,c] of clients.entries())if(c.state?.phase==='live'){
          const g=c.state
          const body={match:g.match,round:g.round,tick:g.step,frames:[encode(n,{yaw:Math.sin(i+n/50),pitch:0,r:n%60<30?1:-1})]}
          if(previous)c.send('input',body)
          else c.ws.send(JSON.stringify(inputPacket(body)))
        }
      },17)
      await measure('begin')
      loop.enable()
      const finish=trace?await traceEntry(p):null
      await p.evaluate(()=>{performance.mark('tc.start');window.mark=true})
      await p.click('#startMatch')
      await p.waitForSelector('#hud')
      if(await p.isVisible('#resume'))await p.click('#resume')
      await p.waitForFunction(()=>/^[145]:/.test(document.querySelector('#timer').textContent))
      if(deathmatch)assert.equal(await p.textContent('#round'),'DM')
      const raster=await finish?.()
      await p.waitForTimeout(outfits?12000:1800)
      const owner=p.workers()[0]??p
      await owner.evaluate(()=>{globalThis.tcCapture.inject=true})
      await p.evaluate(()=>{window.inject=true})
      await p.waitForFunction(()=>sample.holds===1)
      await p.waitForTimeout(1700)
      const {received,before,after}=await owner.evaluate(()=>globalThis.tcCapture)
      const host=await measure('end')
      loop.disable()
      const frame=await p.evaluate(()=>window.sample)
      const network=previous?undefined:timing(host.timeline,received,host.pauses)
      const result={run,map,...(deathmatch?{minutes:5}:{}),...(outfits?{outfits,over33:frame.live.filter(t=>t>33.5).length}:{}),readyWait,raster,network,allDelivery:stats([...before.delivery,...after.delivery]),scoreMS:Math.round(frame.drawn*10)/10,players:10,version,channel,worker:p.workers().length,
        normal:stats(before.pong),blocked:stats(after.pong),control:stats(control),hostLoopMax:host.loopMaxMS,hostLoopP95:host.loopP95MS,driverLoopMax:loop.max/1e6,
        ack:stats(before.ack),ackBlocked:stats(after.ack),delivery:stats(after.delivery),
        profile:await p.inputValue('#quality'),liveFPS:+(1000*frame.live.length/frame.live.reduce((a,b)=>a+b,0)).toFixed(1),
        firstHUD:+frame.firstHUD.toFixed(1),transitionFrame:stats(frame.transition),entryFrame:stats(frame.entry),liveFrame:stats(frame.live),blockedFrame:stats(frame.stall),
        long:frame.long,flow:await p.innerText('#flow'),pings:after.pong,errors}
      assert.deepEqual(errors,[])
      if(!previous)assert.ok(frame.drawn>=frame.firstHUD,'Falta el marcador durante la cuenta regresiva')
      if(network)assert.ok(network.matched>=100&&network.matched===received.length-1,'Pares de envío y llegada '+JSON.stringify(network))
      assert.ok(result.blockedFrame.max>=225&&result.ackBlocked.n>10)
      results.push(result)
      console.log(channel,version,map,'whole gap',network?.receiveMS.max,'send',network?.sendMS.max,'worker',result.worker,'ping',result.normal.max,result.blocked.max,'firstHUD',result.firstHUD,'transition',result.transitionFrame.max,'frames',result.entryFrame.max,result.liveFrame.max,result.blockedFrame.max,'ack',result.ackBlocked.max)
    }finally{
      clearInterval(timer);loop.disable()
      for(const c of clients)c.ws.terminate()
      await p.close()
    }
  }
  const stage=trace?'-trace-':first?'-first-':'-join-'
  writeFileSync('reports/'+version+(previous?'-join-':'-'+tag+stage)+(previous?'dedicated-':'')+(reverse?'reverse-':'')+channel+'.json',JSON.stringify({
    method:'Local con servidor en proceso independiente. Un navegador y nueve clientes WS activos. Entrada y juego normales, luego una pausa de 244 ms en la interfaz tras el siguiente pulso. Separaciones entre estados de toda la sesión por tick y allDelivery incluye todos los intervalos recibidos. delivery abarca la prueba de bloqueo. scoreMS mide el primer cuadro con marcador poblado desde el clic. RTT en origen del socket, control WS en Node, edad del ACK desde envío y separación de cuadros en ms.',results
  },null,2)+'\n')
  if(!previous&&process.argv.includes('--check'))for(const r of results){
    assert.ok(r.worker&&r.blocked.max<100&&r.normal.max<100&&r.delivery.max<150,JSON.stringify(r))
    if(!process.argv.includes('--baseline')){
      assert.ok(r.allDelivery.max<150,'Separación entre estados en la sesión completa '+JSON.stringify(r.allDelivery))
      assert.ok(r.firstHUD<150&&r.transitionFrame.max<120&&r.entryFrame.max<150,
        'Demora al empezar la partida '+JSON.stringify([r.firstHUD,r.transitionFrame,r.entryFrame]))
    }
  }
}finally{
  child.disconnect()
  await browser?.close()
}
