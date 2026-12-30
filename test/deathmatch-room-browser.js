import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {observeMusic,playingTrack} from './observe-music.js'
import {matchTrack} from '../src/playlist.js'
import {startHost} from './peers.js'

let step,tick=0
const h=await startHost({schedule:fn=>{step=fn;return ()=>{}},idleMs:90000})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const output=process.env.CAPTURES||'.tmp/p20'
try{
  mkdirSync(output,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await observeMusic(page)
  await page.goto(h.origin+'/#host='+h.server.admin)
  await page.click('#play')
  await page.fill('#playerName','Tano')
  await page.selectOption('#size','5')
  await page.selectOption('#roomMode','dm')
  await page.selectOption('#roomMinutes','5')
  assert.ok(await page.isHidden('#beacon'))
  await page.fill('#teamA','Los del fondo');await page.fill('#teamB','Los de arriba')
  await page.click('#createGame')
  await page.waitForSelector('#roomSummary')
  assert.match(await page.textContent('#roomSummary'),/Deathmatch 5 min/)
  const tracks=await page.evaluate(()=>window.TicketsTracks)
  const code=await page.textContent('#roomCode')
  await page.waitForFunction(()=>scoreMusic().menu===1)
  assert.equal(await page.evaluate(()=>scoreMusic().started),0)
  await page.click('#ready')
  async function start(){
    await page.click('#startMatch')
    await page.waitForSelector('#readyLine',{state:'hidden'})
    step(++tick,Date.now())
    await page.waitForSelector('#hud')
    // The first packet reveals the HUD before the next frame writes the mode.
    await page.waitForFunction(()=>document.getElementById('round').textContent.length>0)
    assert.equal(await page.textContent('#round'),'DM')
    await page.waitForSelector('#versus')
    assert.deepEqual(await page.locator('#sides h2').allTextContents(),['Los del fondo','Los de arriba'])
    assert.equal(await page.locator('#sides .portrait').count(),10)
    assert.equal(await page.textContent('#sides .local b'),'Tano')
    assert.match(await page.textContent('#format'),/Deathmatch · 5 min/)
    await page.waitForTimeout(430)
    await page.screenshot({path:output+'/equipos.jpg',quality:93})
  }
  await start()
  if(tracks.length)assert.equal(await playingTrack(page),matchTrack(tracks,code,1))
  // The server clock drives the film. Wall time alone cannot start combat.
  function pump(n){
    for(let i=n-1;i>=0;i--)step(++tick,Date.now(),i)
  }
  pump(180)
  await page.waitForSelector('#leader')
  assert.equal(await page.textContent('#count'),'3')
  await page.waitForTimeout(1080)
  assert.equal(await page.textContent('#count'),'3')
  for(const digit of [2,1]){
    pump(60)
    await page.waitForFunction(d=>document.querySelector('#count').innerText===String(d),digit)
  }
  pump(48)
  await page.waitForSelector('#go')
  assert.ok(await page.isHidden('#leader'))
  pump(60)
  await page.waitForSelector('#go',{state:'hidden'})
  // Keep the actual server rules and all ten seats, accelerating only
  // the test clock. Publish at the end of each 10-second interval.
  for(let i=0;i<31;i++){
    for(let j=599;j>=0;j--)step(++tick,Date.now(),j)
    await new Promise(resolve=>setImmediate(resolve))
  }
  await page.waitForSelector('#summary')
  await page.waitForFunction(()=>scoreMusic().menu===1)
  assert.deepEqual(await page.evaluate(()=>scoreMusic().active),[])
  assert.equal(await page.locator('#finalStats .scoreRow').count(),10)
  assert.equal(await page.evaluate(()=>document.querySelector('#finalStats').scrollWidth<=document.querySelector('#finalStats').clientWidth),true)
  await page.waitForTimeout(500)
  await page.screenshot({path:output+'/stats-lan.jpg',quality:94})
  await page.click('#again')
  await page.waitForSelector('#ready[aria-pressed="true"]')
  await start()
  if(tracks.length)assert.equal(await playingTrack(page),matchTrack(tracks,code,2))
  else assert.equal(await page.evaluate(()=>scoreMusic().menu),1)
  await page.waitForFunction(()=>document.getElementById('blue').textContent.endsWith('0'))
  assert.ok(!await page.isVisible('#outcome'))
  assert.deepEqual(errors,[])
  console.log('Deathmatch LAN, diez plazas, final, estadísticas y revancha OK')
}finally{
  await browser.close();h.server.close();h.server.closeAllConnections()
}
