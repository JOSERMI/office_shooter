import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {web} from '../src/host.js'
import {once} from 'node:events'
const server=web().listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const tag=process.argv[2]||'actual'
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--enable-unsafe-swiftshader','--enable-precise-memory-info']})
const dir='capturas/'+tag
mkdirSync(dir,{recursive:true})
const src=(await build({stdin:{contents:`
  import {renderer} from './src/render.js'
  import {Game} from './src/sim.js'
  import {scenario} from './test/scenario.js'
  const canvas=document.querySelector('canvas'),view=renderer(canvas,window.testProfile||'equilibrado')
  window.run=async ([id,x,z,yaw,profile,smoke,cut,fx,weapon])=>{
    performance.clearResourceTimings()
    const gl=canvas.getContext('webgl2')
    const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const info=gl.getExtension('WEBGL_debug_renderer_info')
    const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    await view.preload?.(id)
    const resources=performance.getEntriesByType('resource').filter(r=>r.name.includes('/v3/'))
      .map(r=>({name:r.name.split('/').pop(),bytes:r.encodedBodySize}))
    const g=new Game(id,771,false,cut),p=g.players[0]
    Object.assign(p,{x,z,yaw})
    if(weapon!=null)p.weapon=weapon
    for(const [i,q] of g.players.slice(1).entries()){
      if(weapon!=null)q.weapon=weapon
      q.x=cut&&q.id===3?0:x+[-1.6,3.1,1.5,-2.9,.2][i];q.z=z-4-i%2
      q.yaw=Math.PI;q.bot=false
    }
    if(smoke)g.clouds=[{x:x+4,z:z-6,r:2.6}]
    view.resize()
    const draw=()=>view.frame(id,g,0,yaw,0,false,1/60,74)
    const replay=cut?scenario(g,draw):null
    draw()
    if(fx){
      p.bot=false
      for(const q of g.players.slice(1))q.hp=0
      g.shoot(p)
      if(!p.impact)throw Error('Falta impacto de prueba')
    }
    const times=[],queries=[]
    let heapPeak=0
    for(let j=0;j<(fx?4:profile?72:9);j++){
      g.time+=1/60
      await new Promise(requestAnimationFrame)
      const q=timer&&profile&&j%4===2?gl.createQuery():null
      if(q)gl.beginQuery(timer.TIME_ELAPSED_EXT,q)
      draw()
      if(q){gl.endQuery(timer.TIME_ELAPSED_EXT);queries.push(q)}
      times.push(performance.now())
      heapPeak=Math.max(heapPeak,performance.memory?.usedJSHeapSize||0)
    }
    const url=canvas.toDataURL('image/webp',.82)
    const d=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
    await new Promise(requestAnimationFrame)
    const gpuMS=[]
    for(const q of queries){
      if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!gl.getParameter(timer.GPU_DISJOINT_EXT)){
        gpuMS.push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6)
      }
      gl.deleteQuery(q)
    }
    gpuMS.sort((a,b)=>a-b)
    return {url,replay,gpu,gpuSamples:gpuMS.length,gpuP95:gpuMS[Math.floor(gpuMS.length*.95)]??null,
      resources,heapPeak:heapPeak||null,peakMS:d.at(-1),stats:view.stats?.(),fps:1000*d.length/(times.at(-1)-times[0]),p95:d[Math.floor(d.length*.95)]}
  }`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const results=[]
try{
  const perf=tag==='perfiles',cut=tag==='corte',guns=tag==='armas'
  for(const profile of cut?['integrado','alto']:perf?['integrado','equilibrado','alto','ultra']:['']){
    const p=await browser.newPage()
    p.on('pageerror',e=>console.error(e))
    await p.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
    await p.goto(origin)
    await p.evaluate(v=>window.testProfile=v,profile)
    await p.addScriptTag({content:src})
    for(const width of perf?[1280,1920]:[1280]){
      await p.setViewportSize({width,height:width*9/16})
      for(const map of cut||guns?[0]:[0,1])for(const [index,pos] of (guns?Array(5).fill([0,16,0]):tag==='impactos'?[[0,map?12:4.4,0]]:cut||perf?[[0,map?13:16,0]]:[[0,map?13:16,0],[map?2:0,6,map?-.12:.04],[map?13:-13,9,map?-.25:.18]]).entries()){
        const {url,...metrics}=await p.evaluate(args=>window.run(args),[map,...pos,profile,perf,cut,tag==='impactos',guns?index:null])
        assert.equal(metrics.stats.rig,profile==='integrado'?'ligero':'glb')
        if(perf&&profile!=='integrado')assert.ok(metrics.stats.skinned>0)
        const data=Buffer.from(url.split(',')[1],'base64')
        assert.ok(data.length>4000)
        const path=dir+'/'+[map,index,width,profile||'base'].join('-')+'.webp'
        writeFileSync(path,data)
        results.push({path,map,index,width,profile,...metrics})
      }
    }
    await p.close()
  }
  if(cut){
    const [a,b]=results.map(x=>x.replay)
    assert.deepEqual(a,b)
    assert.ok(a.damage>0&&a.smoke&&a.active&&a.pistol===0)
    assert.equal(a.reason,'Baliza detenida')
  }
  writeFileSync('reports/'+tag+'.json',JSON.stringify(results,null,2)+'\n')
  console.log('Cámaras',results.length)
}finally{await browser.close();server.close()}
