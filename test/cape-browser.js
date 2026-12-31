import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'

// Use the real world, GLB, garment, lighting and solver at identical gait
// and wind phases. The test route exists only inside this Playwright page.
const manifest=JSON.parse(readFileSync('dist/manifest.json'))
const asset=name=>manifest.shared.find(x=>x.startsWith(name+'-'))
const bundle=await build({loader:{'.svg':'dataurl'},entryPoints:['test/cape-scene.js'],bundle:true,write:false,format:'iife',minify:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const h=await startHost()
try{
  const page=await browser.newPage({viewport:{width:1440,height:800}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
  await page.route('**/sample.html',route=>route.fulfill({contentType:'text/html',body:`<!DOCTYPE html>
    <html lang="es" data-portraits="${asset('retratos')}" data-cloth="${asset('tejidos')}">
    <meta charset="utf-8">
    <style>
      body{margin:0;background:#102032;color:white;font:700 19px Arial}
      span{position:absolute;left:24px;top:24px;padding:12px 17px;background:#0b1726ea;border-left:5px solid #ffce34}
      span+span{left:744px}body:after{content:"";position:absolute;inset:0 auto 0 718px;width:4px;background:#102032}
    </style>
    <body><span>En espacio abierto</span><span>Junto al contenedor</span></body></html>`}))
  await page.goto(h.origin+'/sample.html')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  const [open,wall]=await page.evaluate(()=>window.compare())
  console.log({open,wall,errors})
  assert.deepEqual(errors,[])
  assert.ok(open>.48&&wall<.35&&wall>.15)
  mkdirSync('.tmp/p18-contact',{recursive:true})
  await page.screenshot({path:'.tmp/p18-contact/capas.jpg',quality:94})
}finally{
  await browser.close();h.server.close();h.server.closeAllConnections()
}
