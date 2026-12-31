// Refuse even a voice lookup. The game must use recorded Web Audio only,
// including when the server sends a new clip after the match has started.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'
import {door} from './door.js'

const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
let host
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('request',r=>{
    if(!r.url().startsWith('file:')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:')&&
       !r.url().startsWith(host?.origin+'/'))errors.push(r.url().slice(0,70))
  })
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(()=>{
    window.events=[]
    for(const key of ['speechSynthesis','SpeechSynthesisUtterance']){
      Object.defineProperty(window,key,{get(){events.push(key);throw Error(key)}})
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
  await page.fill('#callAlias','Nahuel')
  await page.fill('#callRival','Agus')
  await page.selectOption('#callSample','mashed')
  await page.click('#testCaller')
  await page.waitForFunction(()=>events.includes('done'))
  assert.match(await page.innerText('#callHint'),/¡Uno menos!.*Falta grabar Nahuel/)
  await page.fill('#callAlias','Tano')
  await page.click('#testCaller')
  await page.waitForFunction(()=>events.filter(e=>e==='clip').length===2)
  assert.match(await page.innerText('#callHint'),/Tano hizo puré a Agus/)
  await page.click('#closeHelp')
  await page.waitForFunction(()=>events.filter(e=>e==='done').length===2)
  assert.deepEqual(await page.evaluate(()=>window.events),['clip','done','clip','done'])

  let finish,step,requests=0,tick=0
  const pending=new Promise(resolve=>{finish=resolve})
  const aliases={enabled:true,close(){},obtain(name,allowed){
    assert.equal(name,'Rogelio')
    assert.equal(allowed,true)
    requests++
    return pending
  }}
  host=await startHost({aliases,schedule:fn=>{step=fn;return ()=>{}},idleMs:90000})
  await page.goto(host.origin+'/?lan=1&intro=0')
  await door(page,'Rogelio')
  await page.waitForSelector('#launch:enabled')
  assert.match(await page.textContent('#nameMessage'),/preparando tu nombre/)
  await page.click('#launch')
  await page.waitForSelector('#launchBar',{state:'hidden'})
  step(++tick,Date.now())
  await page.waitForSelector('#loadingNames',{timeout:10000})
  const downloaded=page.waitForResponse(r=>r.url().includes('/v4/alias/')&&r.status()===200)
  finish({ext:'mp3',bytes:await readFile('assets/audio/locutor/demo.mp3')})
  await downloaded
  await page.waitForFunction(()=>document.querySelector('#hearName').hidden===false)
  for(let i=0;i<6;i++)step(++tick,Date.now())
  await page.waitForSelector('#loadingNames',{state:'hidden',timeout:6000})
  assert.equal(await page.isVisible('#versus'),true)
  assert.equal(requests,1)
  assert.deepEqual(await page.evaluate(()=>events.filter(e=>/speech/i.test(e))),[])
  assert.deepEqual(errors,[])
  console.log('Práctica y LAN sin voz del navegador. Una solicitud en espera, carga sin bloqueo y audio recibido durante la presentación.')
}finally{await browser.close();host?.server.close()}
