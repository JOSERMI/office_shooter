// Inject frame durations into the real renderer. This checks the response to
// load and the WebGL buffers, not the speed of the computer running the test.
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {web} from '../src/host.js'

const script=(await build({loader:{'.svg':'dataurl'},stdin:{resolveDir:process.cwd(),contents:`
  import {renderer} from './src/render.js'
  import {Game} from './src/sim.js'
  const scene=renderer(document.querySelector('canvas'),'automatico')
  window.exercise=async id=>{
    await scene.preload(id)
    scene.adapt(false,90)
    const g=new Game(id,771,false,5)
    const p=g.players[0]
    p.z=id?14:17
    for(const [i,q] of g.players.slice(1).entries()){
      Object.assign(q,{x:i%3-1,z:p.z-2.5-1.5*Math.floor(i/3),seen:true})
    }
    const draw=delay=>scene.frame(id,g,0,0,0,false,1/60,74,1,null,delay)
    draw(1/90)
    const start=scene.stats()
    draw(.244)
    const hitch=scene.stats()
    // Smaller frames get faster, so every reduction is worth keeping.
    for(let n=0;n<40;n++)draw(.1+.35*scene.stats().scale**2)
    const low=scene.stats()
    scene.adapt(true,30)
    draw(1/30)
    const reset=scene.stats()
    return {start,hitch,low,reset}
  }
`},bundle:true,write:false})).outputFiles[0].text

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome'})
const host=web().listen(0,'127.0.0.1')
try{
  await once(host,'listening')
  const origin='http://127.0.0.1:'+host.address().port
  const page=await browser.newPage({viewport:{width:960,height:540}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin)
  await page.addScriptTag({content:script})
  for(const map of [0,1]){
    const {start,hitch,low,reset}=await page.evaluate(id=>window.exercise(id),map)
    assert.equal(start.target,90)
    assert.equal(start.adaptive,true)
    assert.ok(start.skinned>0&&start.triangles>0)
    assert.equal(hitch.scale,start.scale)
    assert.equal(low.skinned,0)
    assert.equal(low.renderWidth,480)
    assert.ok(low.shadowHz<start.shadowHz)
    assert.ok(low.triangles>0&&low.triangles<start.triangles)
    assert.equal(reset.target,30)
    assert.equal(reset.renderWidth,start.renderWidth)
    console.log({map,triangles:[start.triangles,low.triangles],width:[start.renderWidth,low.renderWidth,reset.renderWidth]})
  }
  assert.deepEqual(errors,[])
}finally{await browser.close();host.close()}
