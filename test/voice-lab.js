// Run after npm run build. The default uses an installed Chrome.
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {web} from '../src/host.js'

const file=pathToFileURL(resolve('dist/Voces.html')).href
const channel=process.env.BROWSER||'chrome'
const browser=await chromium.launch({channel,headless:true})
const host=web().listen(0,'127.0.0.1')
await once(host,'listening')
const errors=[]
const local='http://127.0.0.1:'+host.address().port+'/Voces.html'
try{
  const p=await browser.newPage({viewport:{width:1280,height:800}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(![file,local].includes(r.url()))errors.push('Solicitud externa')})
  await p.addInitScript(()=>{
    window.results=[]
    const api=window.speechSynthesis,original=api.speak.bind(api)
    api.speak=u=>{
      const {text,lang,rate,pitch,volume}=u
      results.push({text,lang,rate,pitch,volume,local:u.voice.localService})
      for(const event of ['start','end','error'])u.addEventListener(event,()=>results.push(event))
      original(u)
    }
  })
  await p.goto(file)
  await p.waitForFunction(()=>!document.querySelector('#play').disabled,null,{timeout:10000})
  console.log(channel,await p.innerText('#counts'),await p.innerText('#hint'))
  assert.equal(await p.inputValue('#source'),'local')
  await p.fill('#text','Rogelio.')
  await p.fill('#pitchNumber','1.2')
  await p.fill('#volumeNumber','60')
  await p.fill('#rateNumber','1.3')
  await p.click('#b')
  assert.equal(await p.inputValue('#rate'),'1.16')
  await p.click('#compare')
  await p.waitForFunction(()=>document.querySelector('#status').textContent==='Lectura completa')
  const records=await p.evaluate(()=>results)
  assert.deepEqual(records.filter(r=>typeof r==='string'),['start','end','start','end'])
  for(const [index,r] of records.filter(r=>typeof r==='object').entries()){
    assert.ok(r.local&&r.text==='Rogelio.')
    assert.ok(Math.abs(r.pitch-[1.2,1][index])<.001)
    assert.ok(Math.abs(r.rate-[1.3,1.16][index])<.001)
    assert.ok(Math.abs(r.volume-[.60,.75][index])<.001)
  }
  await p.click('#clear')
  assert.ok(await p.isDisabled('#play'))
  await p.click('[data-line*="Rogelio hizo"]')
  await p.click('#advanced summary')
  await p.fill('#lang','??')
  await p.click('#play')
  assert.match(await p.innerText('#notice'),/no es válido/)
  await p.click('#reset')
  await p.click('#advanced summary')
  await p.goto(local)
  await p.waitForFunction(()=>!document.querySelector('#play').disabled)
  await p.click('#play')
  await p.waitForFunction(()=>results.includes('start'))
  await p.keyboard.press('Escape')
  assert.equal(await p.innerText('#status'),'Detenido')
  await p.click('.browser')
  assert.ok(await p.isVisible('#details'))
  for(const width of [320,390,768,1280]){
    await p.setViewportSize({width,height:780})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'ancho '+width)
  }
  await p.close()
  // Exercise delayed and empty catalogs, remote consent and cancellation
  // without sending a test phrase to an actual remote service.
  const q=await browser.newPage()
  q.on('pageerror',e=>errors.push(e.message))
  await q.addInitScript(()=>{
    let live
    const api=new EventTarget()
    window.entries=[]
    window.requests=[]
    Object.assign(api,{
      getVoices:()=>entries,
      speak(u){live=u;requests.push([u.voice.name,u.lang,u.text]);u.onstart()},
      cancel(){live=null},pause(){api.paused=true},resume(){api.paused=false}
    })
    Object.defineProperties(window,{
      speechSynthesis:{value:api},SpeechSynthesisUtterance:{value:class{constructor(text){this.text=text}}},
      endLine:{value:()=>live.onend()}
    })
  })
  await q.goto(file)
  assert.ok(await q.isDisabled('#play'))
  await q.evaluate(()=>{
    window.entries=['es-ES','es-AR','en-US'].map(lang=>({name:lang,lang,localService:lang!=='en-US'}))
    speechSynthesis.dispatchEvent(new Event('voiceschanged'))
  })
  assert.match(await q.inputValue('#voice'),/es-AR/)
  await q.selectOption('#filter','es-ES')
  assert.equal(await q.locator('#voice option').count(),1)
  await q.click('#advanced summary')
  await q.selectOption('#repeat','2')
  await q.selectOption('#gap','0')
  await q.fill('#lang','es-MX')
  await q.click('#play')
  await q.click('#pause')
  assert.equal(await q.innerText('#status'),'En pausa')
  await q.click('#pause')
  await q.evaluate(()=>endLine())
  await q.waitForFunction(()=>requests.length===2)
  assert.equal(await q.evaluate(()=>requests[1][1]),'es-MX')
  await q.evaluate(()=>endLine())
  await q.selectOption('#source','remote')
  assert.match(await q.innerText('#hint'),/proveedor/)
  let prompted=false
  q.once('dialog',d=>{prompted=true;return d.dismiss()})
  await q.click('#play')
  assert.ok(prompted)
  assert.equal(await q.evaluate(()=>requests.length),2)
  const unsupported=await browser.newPage()
  unsupported.on('pageerror',e=>errors.push(e.message))
  await unsupported.addInitScript(()=>Object.defineProperty(window,'speechSynthesis',{value:undefined}))
  await unsupported.goto(file)
  assert.ok(await unsupported.isDisabled('#play'))
  assert.match(await unsupported.innerText('#status'),/Sin síntesis/)
  assert.deepEqual(errors,[])
  console.log(channel,'· archivo local, LAN, A/B, voces, filtros, privacidad, repeticiones, errores y anchos OK')
}finally{
  await browser.close()
  host.close()
}
