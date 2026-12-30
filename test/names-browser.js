// Exercise installed speech separately from the Web Audio mix. The browser
// does not expose synthesized PCM, so verify actual speech events and joins.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push('Solicitud externa')})
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    const synth=window.speechSynthesis
    const speak=synth.speak.bind(synth)
    window.events=[]
    synth.speak=u=>{
      events.push([u.text,u.voice.localService,u.lang])
      for(const name of ['start','end','error'])u.addEventListener(name,e=>events.push(e.error||name))
      speak(u)
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(!this.loop){
        events.push('clip')
        this.addEventListener('ended',()=>events.push('done'))
      }
      return start.apply(this,args)
    }
  })
  await page.goto(pathToFileURL(resolve('dist/Cero-Tickets.html')).href+'?intro=0')
  await page.click('#controls')
  const voices=await page.evaluate(async()=>{
    speechSynthesis.getVoices()
    await new Promise(r=>setTimeout(r,900))
    return speechSynthesis.getVoices().filter(v=>v.localService&&/^es/i.test(v.lang)).length
  })
  await page.fill('#callAlias','Nahuel')
  await page.fill('#callRival','Agus')
  await page.selectOption('#callSample','mashed')
  if(voices){
    await page.click('#testCaller')
    await page.waitForFunction(()=>events.includes('done'))
    const events=await page.evaluate(()=>window.events)
    console.log('alias libre',events)
    assert.equal(events[0][0],'Nahuel')
    assert.equal(events[0][1],true)
    assert.match(events[0][2],/^es/i)
    assert.deepEqual(events.slice(-2),['clip','done'])
  }
  await page.evaluate(()=>{
    window.events=[]
    speechSynthesis.getVoices=()=>[{lang:'es-AR',localService:false}]
  })
  await page.click('#testCaller')
  await page.waitForFunction(()=>events.includes('clip'))
  assert.match(await page.innerText('#callHint'),/Deletreo/)
  await page.click('#closeHelp')
  await page.waitForFunction(()=>events.includes('done'))
  assert.deepEqual(await page.evaluate(()=>window.events),['clip','done'])
  assert.deepEqual(errors,[])
  console.log('Nombre de libre elección, voz remota descartada, deletreo y cancelación OK')
}finally{await browser.close()}
