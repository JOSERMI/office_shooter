import {sampleFrames,report} from './report.js'
const frames=[]
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {lobby} from '../server.js'
import {connect} from './peers.js'

const output=process.env.CAPTURES || '.tmp'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({
  ...(process.env.CHROME_PATH?{executablePath:process.env.CHROME_PATH}:{channel:'chrome'}),
  headless:true,args:['--enable-unsafe-swiftshader']
})
const errors=[]
const server=lobby().listen(0,'127.0.0.1')
const links=[]
server.on('upgrade',(_,socket)=>links.push(socket))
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
  p.setDefaultTimeout(12000)
  await shot('menu')
  await p.click('#sound')
  assert.equal(await p.getAttribute('#sound','aria-pressed'),'true')
  await p.click('#controls')
  await p.waitForSelector('#fov')
  for(const id of ['motion','hudSize','dark','contrast','subtitles'])assert.equal(await p.locator('#'+id).count(),1)
  await p.click('[data-profile=left]')
  await p.click('[data-profile=right]')
  await p.click('#closeHelp')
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
  await p.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('0:'))
  await p.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('1:'))
  await p.waitForFunction(()=>/\d+ FPS/.test(document.querySelector('#status').textContent))
  frames.push(await sampleFrames(p,0));await shot('juego-darsena')
  await p.keyboard.down('Tab');await p.waitForSelector('#board table');await shot('tab')
  await p.keyboard.up('Tab')
  console.log('Práctica offline, dos mapas, disparo, recarga y menú OK')
  await p.close()
  const a=await page(origin+'/#host='+server.admin)
  await a.setViewportSize({width:1280,height:720})
  a.setDefaultTimeout(12000)
  await a.click('#play')
  assert.deepEqual(await a.evaluate(()=>[...document.querySelectorAll('[id]')].map(e=>e.id).filter((x,i,a)=>a.indexOf(x)!==i)),[])
  await a.fill('#playerName','José')
  await a.fill('#roomName','Oficina')
  await a.selectOption('#size','1')
  await a.uncheck('#fill')
  await a.click('#createGame')
  await a.waitForSelector('#roomCode')
  assert.match(await a.innerText('#roomSummary'),/1 vs 1.*Sin bots/)
  const code=await a.innerText('#roomCode')
  const link=await a.inputValue('#inviteUrl')
  assert.equal(link,origin+'/?s='+code)
  await a.screenshot({path:output+'/sala.jpg',quality:90})
  const b=await page(link)
  b.setDefaultTimeout(12000)
  await b.click('#play')
  await b.fill('#playerName','José')
  await b.click('#joinGame')
  await b.waitForSelector('#ready')
  assert.equal(await b.locator('#hostBar').isVisible(),false)
  await a.click('#editTeams summary')
  await a.waitForFunction(()=>document.querySelector('#renameA').value==='Marea')
  await a.fill('#renameA','Faro')
  await a.fill('#renameB','Cumbre')
  await a.click('#applyNames')
  await b.waitForFunction(()=>document.querySelector('#squads').textContent.includes('Cumbre'))
  await a.click('#ready');await b.click('#ready')
  await a.waitForSelector('#startMatch:enabled')
  await a.waitForTimeout(200)
  await a.screenshot({path:output+'/listos.jpg',quality:90})
  await a.click('#startMatch')
  for(const client of [a,b]){
    await client.waitForSelector('#hud')
    if(await client.isVisible('#resume'))await client.click('#resume')
    await client.keyboard.down('Tab')
    await client.waitForFunction(()=>document.querySelector('#board').textContent.includes('José 2'),null,{timeout:10000})
    assert.ok(await client.locator('#board').isVisible())
    await client.keyboard.up('Tab')
    console.log('LAN',await client.locator('#status').textContent())
  }
  await b.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('1:'))
  await b.keyboard.down('f')
  await b.waitForFunction(()=>!document.querySelector('#ammo').textContent.startsWith('24'))
  // Lose the socket with fire held. The browser must resume in place without
  // a fresh round, a second player, or another shot after releasing the key.
  const priorRound=await b.innerText('#round')
  links.at(-1).destroy()
  await b.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Recuperando'))
  await b.keyboard.up('f')
  await b.waitForSelector('#hud')
  await b.waitForFunction(()=>document.querySelector('#status').textContent.includes('LAN'))
  assert.equal(links.length,3)
  assert.equal(await b.innerText('#round'),priorRound)
  assert.equal(await b.isVisible('#hostBar'),false)
  assert.equal(await b.isVisible('#roomPanel'),false)
  await b.keyboard.down('Tab')
  await b.waitForFunction(()=>document.querySelector('#board').textContent.includes('José 2 · VOS'))
  await b.keyboard.up('Tab')
  const ammo=await b.innerText('#ammo')
  assert.ok(!ammo.startsWith('24'))
  await b.waitForTimeout(450)
  assert.equal(await b.innerText('#ammo'),ammo)
  console.log('Reconexión automática con la misma ronda, alias y munición OK')
  await b.keyboard.press('Escape')
  await b.click('#roomMenu')
  await b.click('#backGame')
  await a.keyboard.press('Escape')
  await a.click('#roomMenu')
  await a.click('#endRoom')
  await b.waitForFunction(()=>document.querySelector('#error').textContent.includes('cerró la sala'))
  await b.close()
  // Reuse the host page with five socket players to exercise the scoreboard
  // at the target resolution without allocating six WebGL contexts.
  await a.click('#play')
  const longName='WWWWWWWWWWWWWWWW'
  await a.fill('#playerName',longName)
  await a.selectOption('#size','3')
  await a.click('#createGame')
  await a.waitForSelector('#roomCode')
  const second=await a.innerText('#roomCode'),peers=[]
  assert.notEqual(second,code)
  for(let i=0;i<5;i++){
    const peer=await connect({server,base:new URL(origin).host,origin})
    peers.push(peer)
    peer.send('join',{code:second,name:longName})
    await peer.next('seat')
    peer.send('ready',{value:true})
  }
  await a.click('#ready')
  await a.click('#startMatch')
  await a.waitForSelector('#hud')
  await a.keyboard.down('Tab')
  await a.waitForFunction(()=>document.querySelectorAll('#board .scoreRow').length===6)
  assert.equal(await a.locator('#board .scoreRow').count(),6)
  assert.ok(await a.evaluate(()=>{
    const board=document.querySelector('#board')
    const rect=board.getBoundingClientRect()
    const names=[...board.querySelectorAll('.scoreRow td:first-child')]
    return rect.top>=0&&rect.bottom<=innerHeight&&board.scrollWidth<=board.clientWidth&&
      names.every(td=>td.textContent.split(' · ')[0].length===16&&td.scrollWidth<=td.clientWidth)
  }))
  console.log('Seis alias de 16 caracteres en 1280 × 720 OK')
  await a.keyboard.up('Tab')
  for(const c of peers)c.ws.close()
  await a.close()
  report('chrome',{engine:browser.version(),pagesLAN:2,reconnects:1,scoreboard:{players:6,aliasLength:16,width:1280,height:720},frames,errors})
  assert.deepEqual(errors,[])
}finally{
  await browser.close();server.close()
}
