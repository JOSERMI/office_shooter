import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'

// Drive real practice UI, simulation and renderer. Only this browser's
// injected test entry has access to the clock and the practice roster.
const practice=await build({loader:{'.webp':'dataurl','.svg':'dataurl'},stdin:{
  contents:readFileSync('src/client.js','utf8')+'\nwindow.practice=()=>local',
  resolveDir:'src'},bundle:true,write:false,minify:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const h=await startHost()
const output=process.env.CAPTURES||'.tmp/p20'
try{
  mkdirSync(output,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  await page.route('**/juego-*.js',r=>r.fulfill({contentType:'application/javascript',body:practice.outputFiles[0].text}))
  await page.route('**/practica.html*',r=>r.fulfill({contentType:'text/html',body:readFileSync('dist/Cero-Tickets.html','utf8')}))
  // Recognize the actual victory buffer at decode and count playback, not UI calls.
  await page.addInitScript(()=>{
    window.wins=0
    const decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start
    let win
    AudioContext.prototype.decodeAudioData=async function(bytes){
      const sample=window.TicketsAudio?.samples.victory
      const victory=sample&&bytes.byteLength===atob(sample.split(',')[1]).length
      const clip=await decode.call(this,bytes)
      if(victory)win=clip
      return clip
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.buffer===win)window.wins++
      return start.apply(this,args)
    }
  })
  await page.goto(h.origin+'/practica.html?intro=0')
  await page.waitForFunction(()=>document.documentElement.dataset.rigState==='glb')
  const shot=name=>page.screenshot({path:output+'/'+name+'.jpg',quality:92})
  await page.selectOption('#practiceMode','dm')
  assert.deepEqual(await page.locator('#practiceMinutes option').allTextContents(),['1 min','3 min','5 min','7 min','9 min','10 min'])
  assert.equal(await page.inputValue('#practiceMinutes'),'5')
  await page.selectOption('#practiceMinutes','7')
  await shot('modo')
  await page.click('#play')
  await page.waitForFunction(()=>window.practice()?.phase==='ready')
  await page.evaluate(()=>{
    const g=window.practice()
    g.left=0
    for(const p of g.players)p.bot=false
    Object.assign(g.players[3],{hp:1,x:-.77,z:g.players[0].z-3.18,yaw:Math.PI/2})
  })
  await page.waitForFunction(()=>window.practice().phase==='live')
  assert.equal(await page.textContent('#round'),'DM')
  assert.equal(await page.evaluate(()=>window.practice().minutes),7)
  await page.evaluate(()=>{
    const g=window.practice()
    g.applyHit(g.players[0],{victim:g.players[3]})
  })
  await page.waitForFunction(()=>window.practice().step-window.practice().players[3].deathAt>77)
  await shot('suelo')
  await page.evaluate(()=>{
    const g=window.practice(),victim=g.players[0]
    victim.hp=1;g.applyHit(g.players[4],{victim})
  })
  await page.waitForSelector('body.fallen',{state:'attached'})
  await page.waitForFunction(()=>document.querySelector('#spectate').textContent.includes('Reaparecés'))
  await page.waitForFunction(()=>window.practice().players[0].hp===100&&!document.body.classList.contains('fallen'))
  assert.deepEqual(await page.evaluate(()=>window.practice().score),[1,1])
  await page.evaluate(()=>{
    const g=window.practice()
    g.step=g.minutes*3600-2
    const victim=g.players[3]
    victim.hp=1;g.applyHit(g.players[0],{victim})
  })
  await page.waitForSelector('#verdict')
  assert.equal(await page.textContent('#outcomeTitle'),'Victoria')
  await page.waitForTimeout(760);await shot('victoria')
  await page.waitForSelector('#summary')
  assert.equal(await page.evaluate(()=>wins),1)
  const columns=await page.locator('#finalStats .labels td').allTextContents()
  assert.deepEqual(columns,['Player','Kills','Deaths','Assists','Damage','Objectives','Points','Ping (ms)'])
  await page.waitForTimeout(420);await shot('stats')
  await page.click('#again')
  assert.deepEqual(await page.evaluate(()=>window.practice().score),[0,0])
  assert.equal(await page.evaluate(()=>window.practice().minutes),7)
  await page.keyboard.press('Escape');await page.click('#exit')
  await page.selectOption('#practiceMode','rounds')
  await page.click('#play')
  await page.evaluate(()=>{
    const g=window.practice()
    g.score=[2,3];g.phase='live'
    for(const p of g.players)if(!p.team)p.hp=0
  })
  await page.waitForSelector('#verdict')
  assert.equal(await page.textContent('#outcomeTitle'),'Derrota')
  await page.waitForTimeout(750);await shot('derrota')
  assert.equal(await page.evaluate(()=>wins),1)
  await page.click('#verdict')
  await page.click('#again')
  assert.equal(await page.evaluate(()=>window.practice().minutes),0)
  assert.deepEqual(await page.evaluate(()=>window.practice().score),[0,0])
  assert.deepEqual(errors,[])
}finally{
  await browser.close();h.server.close();h.server.closeAllConnections()
}
