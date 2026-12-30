// Two actual browsers receive a clip after joining. The test never opens Sound.
import {readFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'
const channel=process.env.BROWSER||'chrome'
const browser=await chromium.launch({channel})
const seen=[],errors=[]
let finish
const pending=new Promise(resolve=>{finish=resolve})
const aliases={enabled:true,close(){},async obtain(name,allowed){
  seen.push([name,allowed])
  if(!allowed)return null
  await pending
  return {ext:'mp3',bytes:await readFile('assets/audio/locutor/demo.mp3')}
}}
const host=await startHost({aliases})
try{
  const players=[]
  for(const first of [true,false]){
    const p=await browser.newPage({viewport:{width:1200,height:800}})
    players.push(p)
    p.setDefaultTimeout(17000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(!r.url().startsWith(host.origin))errors.push('Solicitud inesperada')})
    await p.addInitScript(()=>{
      const decode=AudioContext.prototype.decodeAudioData
      window.loaded=0
      AudioContext.prototype.decodeAudioData=async function(...args){
        const clip=await decode.apply(this,args)
        if(Math.abs(clip.duration-4.8)<.01)window.loaded++
        return clip
      }
    })
    await p.goto(host.origin+'/?lan=1')
    await p.click('#play')
    await p.waitForSelector('#enterMatch:enabled')
    assert.ok(await p.isChecked('#recordName'))
    // Without bots the first one waits in the room, where the notice shows.
    if(first){await p.selectOption('#roomMode','rounds');await p.uncheck('#fill')}
    else await p.uncheck('#recordName')
    await p.fill('#playerName',first?'Rogelio':'Fentanilo')
    await p.click('#enterMatch')
    await p.waitForSelector(first?'#inRoom:not([hidden])':'#hud:not([hidden])')
  }
  const [a,b]=players
  // The match is running. The room keeps the details one key away.
  for(const p of players){
    await p.waitForSelector('#hud:not([hidden])')
    await p.keyboard.press('Escape')
    if(!await p.isVisible('#roomMenu'))await p.keyboard.press('Escape')
    await p.click('#roomMenu')
  }
  assert.match(await a.innerText('#nameMessage'),/Preparando/)
  await b.waitForFunction(()=>document.querySelector('#nameMessage').innerText.includes('local'))
  assert.deepEqual(seen,[['Rogelio',true],['Fentanilo',false]])
  const responses=players.map(p=>p.waitForResponse(r=>r.url().includes('/v4/alias/')&&r.status()===200))
  finish()
  await Promise.all(responses)
  for(const p of players)await p.waitForFunction(()=>loaded>0)
  await a.click('#hearName')
  await a.waitForFunction(()=>document.querySelector('#nameMessage').innerText.includes('grabado'))
  assert.ok(await b.isHidden('#hearName'))
  assert.deepEqual(errors,[])
  console.log(channel,'· dos plazas, espera sin bloqueo, exclusión de alias, recepción y decodificación en ambos clientes OK')
}finally{
  await browser.close()
  host.server.close()
}
