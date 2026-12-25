import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {lobby} from '../server.js'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const manifest=JSON.parse(readFileSync('dist/manifest.json'))
const host=lobby().listen(0,'127.0.0.1')
await once(host,'listening')
const origin='http://127.0.0.1:'+host.address().port
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const requests=[],errors=[]
host.on('request',req=>requests.push(req.url))
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const load=async(url,lan)=>{
    await p.goto(url)
    await p.waitForFunction(()=>!document.getElementById('loading'))
    await p.waitForFunction(()=>['glb','reserva'].includes(document.documentElement.dataset.rigState))
    assert.equal(await p.getAttribute('html','data-rig-state'),'glb')
    assert.equal(await p.getAttribute('#network','aria-pressed'),String(lan))
  }
  const audio=async()=>{
    await p.click('#sound')
    await p.waitForFunction(()=>['music','gun0','gun1','gun2','gun3','gun4','cry0','cry1','cry2','cry3','impact','metal0','wind'].every(key=>window.TurnoAudio?.samples[key]))
    await p.waitForTimeout(200)
  }
  await load(origin+'/',false)
  await load(origin+'/LAN.html',true)
  assert.ok(!requests.includes('/'+manifest.audio))
  for(const name of [...manifest.shared,...manifest.rigs])assert.equal(requests.filter(p=>p==='/'+name).length,1,name)
  await audio()
  assert.equal(requests.filter(p=>p==='/'+manifest.audio).length,1)
  await load(origin+'/?s=TEST',true)
  await load(pathToFileURL(resolve('dist/Turno-Cero.html')).href,false)
  await audio()
  const lite=await browser.newPage()
  await lite.goto(origin)
  await lite.waitForFunction(()=>document.documentElement.dataset.rigState==='glb')
  await lite.click('#controls')
  await lite.selectOption('#quality','integrado')
  await lite.uncheck('#adaptive')
  const before=requests.filter(path=>path.endsWith('.glb')||path.includes('/v4/')).length
  await lite.reload()
  await lite.waitForFunction(()=>document.documentElement.dataset.rigState==='ligero')
  await lite.click('#controls')
  assert.equal(await lite.isChecked('#adaptive'),false)
  assert.equal(await lite.inputValue('#quality'),'integrado')
  assert.equal(requests.filter(path=>path.endsWith('.glb')||path.includes('/v4/')).length,before)
  await lite.selectOption('#quality','ultra')
  await lite.reload()
  await lite.waitForFunction(()=>document.documentElement.dataset.rigState==='glb')
  assert.equal(await lite.inputValue('#quality'),'ultra')
  await lite.close()
  const fallback=await browser.newPage()
  await fallback.addInitScript(()=>{window.Worker=undefined})
  await fallback.goto(origin+'/?lan=1')
  await fallback.click('#play')
  await fallback.waitForSelector('#playerName')
  assert.equal(await fallback.getAttribute('html','data-transport'),'page')
  await fallback.close()
  const missing=await browser.newPage()
  await missing.route('**/v4/catalog.json',r=>r.fulfill({contentType:'application/json',body:'{}'}))
  await missing.goto(origin+'/')
  await missing.waitForFunction(()=>document.documentElement.dataset.rigState==='reserva')
  await missing.click('#play')
  await missing.waitForSelector('#hud')
  await missing.close()
  for(const path of ['/manifest.json','/Turno-Cero-LAN.zip','/juego-0.js','/src/engine.js']){
    assert.equal((await fetch(origin+path)).status,404)
  }
  console.log(requests)
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  host.close()
}
