// Identical synthetic input stalls and poses across versions. No physical LAN.
import {web} from '../src/host.js'
import {once} from 'node:events'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {InputQueue,encode} from '../src/protocol.js'
import {report} from './report.js'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const tail=values=>{
  const a=[...values].sort((a,b)=>a-b)
  const at=k=>a[Math.ceil(k*a.length)-1]
  return {n:a.length,p50:at(.5),p95:at(.95),p99:at(.99),max:a.at(-1)}
}
const ages=[]
let presses=0,delivered=0,skipped=0
for(let id=0;id<10;id++){
  const q=new InputQueue()
  let batch=[],last=0
  for(let i=1;i<=1800;i++){
    const phase=(i+id*7+38)%120
    const jump=phase===31
    if(jump)presses++
    batch.push(encode(i,{f:1,r:0,yaw:Math.sin(i/18),pitch:0,jump}))
    if(phase<30||phase>=36){
      q.push(batch,i)
      batch=[]
    }
    const u=q.take()
    if(!u)continue
    ages.push((i-u.seq)*1000/60)
    if(u.jump)delivered++
    skipped+=u.seq-last-1;last=u.seq
  }
}
const queue={ageMS:tail(ages),skipped,presses,delivered}
assert.equal(presses,delivered)
assert.ok(queue.ageMS.p99<=17&&queue.ageMS.max<=84)
console.log(queue)
if(process.argv.includes('--input'))process.exit()
assert.equal(JSON.parse(readFileSync('package.json')).version,'0.12.0')
const p12=process.argv[2]==='p12'
if(!p12)assert.equal(process.argv[2],'p10')
const profile=p12?'automatico':'equilibrado'
const label=process.argv.includes('--baseline')?'p12-before':'p12'
assert.ok(tail(ages).p95<34)
const host=web().listen(0,'127.0.0.1')
await once(host,'listening')
const origin='http://127.0.0.1:'+host.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
const src=(await build({stdin:{contents:`
  import {renderer} from './src/render.js'
  import {Game} from './src/sim.js'
  const v=renderer(document.querySelector('canvas'),'${profile}')
  window.run=async id=>{
    await v.ready
    if('${profile}'==='automatico'){
      await v.preload(id)
      // Same camera, pixel count and detail in each run, regardless of host speed.
      v.adapt(true,60)
    }
    const g=new Game(id,711,false,false,5),p=g.players[0]
    p.z=id?14:17
    for(const [i,q] of g.players.slice(1).entries()){
      Object.assign(q,{x:(i%3-1)*(i<3?2:4.2)+(i===4?1:0),z:p.z-3.1-2.35*Math.floor(i/3),
        seen:true,yaw:Math.PI,style:i%3,weapon:i%5,moving:true})
    }
    const gaps=[],draw=[],calls=[],tri=[]
    const scale=v.budget().scale
    let prev,preview
    for(let i=0;i<210;i++){
      await new Promise(requestAnimationFrame)
      const now=performance.now()
      g.time=i/60
      const t=performance.now()
      v.frame(id,g,0,Math.sin(i*.047)*.27,0,false,1/60,74)
      if(i>=30){
        draw.push(performance.now()-t);gaps.push(now-prev)
        if(v.budget().scale!==scale)throw Error('Escala variable en el banco de carga')
        const s=v.stats();calls.push(s.drawCalls);tri.push(s.triangles)
      }
      prev=now
    }
    v.frame(id,g,0,0,0,false,1/60,74)
    preview=document.querySelector('canvas').toDataURL('image/webp',.92)
    return {gaps,draw,calls,tri,preview,stats:v.stats()}
  }
`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const views=[],errors=[]
const dir=p12?'.tmp/'+label:'capturas/'+process.argv[2]
const baseline=JSON.parse(readFileSync("reports/0.5.0-pressure.json"))
mkdirSync(dir,{recursive:true})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin)
  await page.addScriptTag({content:src})
  for(const id of [0,1]){
    const {gaps,draw,calls,tri,preview,stats}=await page.evaluate(id=>window.run(id),id)
    assert.ok(tri.every(t=>t>0))
    const fps=1000*gaps.length/gaps.reduce((x,y)=>x+y)
    assert.ok(stats.rig==='glb'&&stats.skinned>=3)
    views.push({id,stats,fps,gapsMS:tail(gaps),submitMS:tail(draw),calls:tail(calls),triangles:tail(tri)})
    writeFileSync(dir+'/grupo-'+id+'.webp',Buffer.from(preview.split(',')[1],'base64'))
  }
  assert.deepEqual(errors,[])
  if(p12){
    if(label==='p12'){
      const ref=JSON.parse(readFileSync('reports/0.12.0-p12-before-pressure.json'))
      for(const v of views){
        const before=ref.views[v.id]
        assert.equal(v.stats.renderWidth,before.stats.renderWidth)
        assert.equal(v.stats.renderHeight,before.stats.renderHeight)
        assert.equal(v.stats.skinned,before.stats.skinned)
        assert.ok(v.calls.p95<=before.calls.p95-10)
      }
    }
    report(label+'-pressure',{views,method:'Chrome local 1280 × 720, Automático a escala fija de 87,5 %, nueve operadores, 30 cuadros de preparación y 180 medidos. Presentación real y simulación fija a 60 pasos/s, sin red.'})
  }else{
    for(const v of views)assert.ok(v.calls.p95<baseline.views[v.id].calls.p95)
    report('pressure',{queue,views,method:'10 colas, pausas de 6 pasos cada 120. Chrome local, 720p Equilibrado, 9 operadores, 30 cuadros de preparación y 180 de muestra sin red.'})
  }
  console.log(views)
}finally{await browser.close();host.close()}
