import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {observeMusic,playingTrack} from './observe-music.js'
import {matchTrack} from '../src/playlist.js'
import {startHost} from './peers.js'
import {door,rules} from './door.js'
import {closingSeconds} from '../src/room.js'

let step,tick=0,ahead=0
const h=await startHost({schedule:fn=>{step=(n,now,left)=>fn(n,now+ahead,left);return ()=>{}},idleMs:90000})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const output=process.env.CAPTURES||'.tmp/p20'
try{
  mkdirSync(output,{recursive:true})
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const errors=[]
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await observeMusic(page)
  await page.goto(h.origin+'/?lan=1')
  let id
  page.on('websocket',ws=>ws.on('framereceived',f=>{
    const m=JSON.parse(f.payload)
    if(m.type==='room')id=m.id
  }))
  await door(page,'Tano')
  await rules(page,{teamA:'Los del fondo',teamB:'Los de arriba'})
  assert.ok(await page.isHidden('#beacon'))
  await page.waitForFunction(()=>document.querySelector('#squads').textContent.includes('Los de arriba'))
  assert.match(await page.textContent('#roomSummary'),/Deathmatch 5 min/)
  const tracks=await page.evaluate(()=>window.TicketsTracks)
  await page.waitForFunction(()=>scoreMusic().menu===1)
  assert.equal(await page.evaluate(()=>scoreMusic().started),0)
  async function start(){
    await page.waitForSelector('#launch:enabled',{timeout:20000})
    await page.click('#launch')
    await page.waitForSelector('#launchBar',{state:'hidden'})
    step(++tick,Date.now())
    await page.waitForSelector('#hud:not([hidden])')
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
  if(tracks.length)assert.equal(await playingTrack(page),matchTrack(tracks,id,1))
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
  // The server leaves the match behind. The result stays until asked.
  ahead=closingSeconds*1000
  step(++tick,Date.now())
  await page.waitForTimeout(400)
  assert.ok(await page.isVisible('#summary'))
  await page.click('#again')
  await page.waitForSelector('#launchBar:not([hidden])')
  assert.equal(await page.textContent('#roomHeading'),'Sala de espera')
  await start()
  if(tracks.length)assert.equal(await playingTrack(page),matchTrack(tracks,id,2))
  else assert.equal(await page.evaluate(()=>scoreMusic().menu),1)
  await page.waitForFunction(()=>document.getElementById('blue').textContent.endsWith('0'))
  assert.ok(!await page.isVisible('#outcome'))
  assert.deepEqual(errors,[])
  console.log('Deathmatch LAN, diez plazas, final, estadísticas y revancha OK')
}finally{
  await browser.close();h.server.close();h.server.closeAllConnections()
}
