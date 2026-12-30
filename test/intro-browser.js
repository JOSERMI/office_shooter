import {observeMusic,playingTrack} from './observe-music.js'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const output=process.env.CAPTURES||'.tmp/p23'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:960,height:600}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await observeMusic(page)
  await page.goto(pathToFileURL(resolve('dist/Cero-Tickets.html')).href+'?intro=0')
  await page.selectOption('#practiceMode','rounds')
  await page.click('.maps [data-map="1"]')
  await page.click('#play')
  await page.waitForSelector('#versus')
  assert.equal(await page.textContent('#venue'),'Azotea')
  assert.equal(await page.locator('#sides section').count(),2)
  assert.equal(await page.locator('#sides .portrait').count(),6)
  assert.equal(new Set(await page.locator('#sides small').allTextContents()).size,6)
  assert.match(await page.textContent('#format'),/Rondas.*3 VS 3/)
  await page.waitForTimeout(750)
  await page.screenshot({path:output+'/practica.jpg',quality:92})
  await page.waitForSelector('#versus',{state:'hidden'})
  for(const number of [3,2,1]){
    await page.waitForFunction(n=>document.querySelector('#count').innerText===String(n),number,{timeout:3500})
    assert.ok(await page.isVisible('#leader'))
    if(number===2){
      // La cuenta deja ver el partido: sin fondo sólido y con el juego dibujado.
      assert.deepEqual(await page.evaluate(()=>[getComputedStyle(document.getElementById('leader')).backgroundColor,getComputedStyle(document.getElementById('banner')).visibility]),['rgba(0, 0, 0, 0)','hidden'])
      await page.waitForTimeout(310)
      await page.screenshot({path:output+'/cuenta.jpg',quality:94})
    }
  }
  await page.waitForSelector('#go',{timeout:3000})
  assert.ok(await page.isHidden('#leader'))
  await page.waitForSelector('#go',{state:'hidden',timeout:2000})
  const tracks=await page.evaluate(()=>window.TicketsTracks)
  if(tracks.length){
    const title=await playingTrack(page)
    assert.ok(tracks.includes(title))
    await page.keyboard.press('Escape')
    await page.waitForSelector('#pause')
    assert.equal(await playingTrack(page),title)
    await page.click('#resume')
    await page.keyboard.press('m')
    await page.waitForFunction(()=>!scoreMusic().active.length)
    await page.keyboard.press('m')
    assert.equal(await playingTrack(page),title)
    await page.keyboard.press('Escape')
    await page.click('#exit')
    await page.waitForFunction(()=>scoreMusic().menu===1)
    assert.deepEqual(await page.evaluate(()=>scoreMusic().active),[])
  }
  assert.deepEqual(errors,[])
  console.log('Presentación offline 3v3 en Azotea OK')
}finally{await browser.close()}
