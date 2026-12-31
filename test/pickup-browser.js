import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'

// Stage the three real meshes together for a detail shot, then use the
// practice input loop to exercise collection. Neither setup ships in dist.
const preview=await build({loader:{'.svg':'dataurl'},entryPoints:['test/pickup-scene.js'],bundle:true,write:false,minify:true})
const practice=await build({loader:{'.webp':'dataurl','.svg':'dataurl'},stdin:{contents:readFileSync('src/client.js','utf8')+
  '\nwindow.practice=()=>local',resolveDir:'src'},bundle:true,write:false,minify:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const h=await startHost()
const output=process.env.CAPTURES||'.tmp/p19'
try{
  mkdirSync(output,{recursive:true})
  const page=await browser.newPage({viewport:{width:1440,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.route('**/sample.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><body style="margin:0">'}))
  await page.goto(h.origin+'/sample.html')
  await page.addScriptTag({content:preview.outputFiles[0].text})
  for(const id of [0,1]){
    const stats=await page.evaluate(id=>window.preview(id),id)
    console.log({id,...stats})
    assert.equal(stats.calls,7)
    assert.ok(stats.triangles>0&&stats.triangles<4000)
    await page.screenshot({path:output+'/objetos-'+id+'.jpg',quality:94})
  }
  await page.route('**/juego-*.js',r=>r.fulfill({contentType:'application/javascript',body:practice.outputFiles[0].text}))
  await page.route('**/practica.html*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/Cero-Tickets.html','utf8')}))
  await page.goto(h.origin+'/practica.html?intro=0')
  await page.waitForFunction(()=>document.documentElement.dataset.rigState==='glb')
  await page.click('#play')
  await page.waitForFunction(()=>document.querySelector('#guide').textContent.includes('+20'))
  await page.screenshot({path:output+'/inicio.jpg',quality:92})
  await page.evaluate(()=>{
    const g=window.practice()
    for(const p of g.players)p.bot=false
    g.left=70;g.phase='live'
    g.players[0].hp=66
    g.pickups=['cola','sandwich','pill'].map((kind,i)=>({kind,team:0,x:(i-1)*1.5,z:13}))
  })
  await page.waitForFunction(()=>document.querySelector('#hp').textContent.includes(66))
  await page.screenshot({path:output+'/partida.jpg',quality:92})
  for(const [kind,label] of [['pill','+15% daño'],['sandwich','+20 vida'],['cola','+14 vida']]){
    await page.evaluate(kind=>{
      const g=window.practice(),q=g.pickups.find(q=>q.kind===kind)
      Object.assign(g.players[0],{x:q.x,z:q.z})
    },kind)
    await page.waitForFunction(label=>document.querySelector('#benefits').textContent.includes(label),label,{timeout:5000})
  }
  assert.equal(await page.evaluate(()=>window.practice().pickups.length),0)
  await page.screenshot({path:output+'/potencia.jpg',quality:92})
  assert.ok((await page.textContent('#boost')).includes('+10% velocidad'))
  await page.evaluate(()=>{const g=window.practice();g.step=g.players[0].boostUntil})
  await page.waitForFunction(()=>document.querySelector('#benefits').textContent==='')
  assert.deepEqual(errors,[])
}finally{
  await browser.close();h.server.close();h.server.closeAllConnections()
}
