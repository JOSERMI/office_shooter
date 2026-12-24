import {sampleFrames,report} from './report.js'
const frames=[]
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {lobby} from '../server.js'

const output=process.env.CAPTURES || '.tmp'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  headless:true,args:['--enable-unsafe-swiftshader']
})
const errors=[]
const server=lobby().listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const page=async url=>{
  const p=await browser.newPage({viewport:{width:960,height:600}})
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200));if(['error','warning'].includes(m.type())) console.log(m.text().slice(0,200))})
  p.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('file:'))errors.push('External request '+r.url())})
  await p.goto(url);await p.waitForFunction(()=>document.fonts.status==='loaded')
  return p
}
try {
  const p=await page(new URL('../dist/Turno-Cero.html',import.meta.url).href)
  const shot=async name=>p.screenshot({path:output+'/'+name+'.jpg',quality:91})
  await shot('menu')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  await p.click('#controls');await p.click('#closeHelp')
  await p.click('.maps button:nth-child(2)');await shot('azotea')
  assert.ok(await p.locator('#play').isEnabled())
  await p.click('#play')
  await p.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('1:'),null,{timeout:30000})
  await p.keyboard.down('w')
  await p.keyboard.down('f')
  await p.waitForFunction(()=>!document.querySelector('#ammo').textContent.startsWith('24'))
  await p.keyboard.up('f');await p.keyboard.up('w')
  await p.keyboard.press('r')
  await p.waitForFunction(()=>document.querySelector('#ammo').textContent.startsWith('24'))
  frames.push(await sampleFrames(p,1));await shot('juego-azotea')
  await p.keyboard.press('Escape')
  await p.click('#exit',{timeout:5000})
  await p.click('.maps button:first-child')
  await p.click('#play')
  await p.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('1:'))
  await p.waitForFunction(()=>/\d+ FPS/.test(document.querySelector('#status').textContent))
  frames.push(await sampleFrames(p,0));await shot('juego-darsena')
  console.log('Práctica offline, dos mapas, disparo, recarga y menú OK')
  await p.close()
  const a=await page(origin+'/?lan=0'),b=await page(origin+'/?lan=0')
  await a.fill('#alias','Ana');await b.fill('#alias','Bruno')
  await a.click('#play');await b.click('#play')
  for(const client of [a,b]) {
    await client.keyboard.down('Tab')
    await client.waitForFunction(()=>['Ana','Bruno'].every(n=>document.querySelector('#board').textContent.includes(n)))
    await client.keyboard.up('Tab')
    console.log('LAN',await client.locator('#status').textContent())
  }
  await b.close();await a.close()
  report('chrome',{engine:browser.version(),pagesLAN:2,frames,errors})
  assert.deepEqual(errors,[])
} finally {
  await browser.close();server.close()
}
