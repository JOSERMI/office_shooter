// Freeze simulation time on a test-only host. No hooks in the shipped game.
import {observeMusic,playingMenu,playingTrack} from './observe-music.js'
import {chromium} from 'playwright-core'
import {mkdirSync} from 'node:fs'
import {startHost} from './peers.js'
import {door,rules,launch} from './door.js'
import {Game} from '../src/sim.js'
import {rifles} from './rifles.js'
import assert from 'node:assert/strict'

const dir=process.env.CAPTURES||'capturas/p8'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
const {server,origin}=await startHost()
const errors=[]
let game,over=false
const tick=Game.prototype.tick
Game.prototype.tick=function(){
  game=this
  // Drawn weapons would change how many hits each scene needs.
  if(this.phase!=='live')rifles(this)
  if(over)return Object.assign(this,{phase:'match',winner:1,score:[3,4]})
  this.phase='live';this.step++
  this.left=68;this.score=[3,2]
}
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  const shot=name=>page.screenshot({path:dir+'/'+name+'.jpg',quality:91})
  page.on('pageerror',e=>errors.push(e.message))
  // Observe actual decoded buffers in this browser, leaving the client unmodified.
  await page.addInitScript(()=>{
    window.cues=[]
    const proto=AudioBufferSourceNode.prototype,start=proto.start,stop=proto.stop
    proto.start=function(...args){
      cues.push({duration:this.buffer?.duration,loop:this.loop,rate:this.playbackRate.value})
      return start.apply(this,args)
    }
    proto.stop=function(...args){
      if(this.loop)cues.push({muted:true})
      return stop.apply(this,args)
    }
  })
  await observeMusic(page)
  await page.goto(origin+'/?lan=1')
  assert.equal(await page.getAttribute('#sound','aria-pressed'),'true')
  await page.click('#controls')
  await page.click('#closeHelp')
  await playingMenu(page)
  const mp3=await page.evaluate(()=>!!window.TicketsMenuTrack)
  if(!mp3)assert.ok(await page.evaluate(()=>cues.some(c=>c.loop&&c.duration>29)))
  await page.click('#sound')
  await page.waitForFunction(()=>scoreMusic().menu===0)
  await page.click('#sound')
  await playingMenu(page)
  await door(page,'Tano')
  await rules(page,{roomMode:'rounds'})
  await launch(page)
  await page.waitForFunction(()=>document.querySelector('#timer').textContent==='1:08')
  const music=await page.evaluate(()=>window.TicketsTracks.length)?await playingTrack(page):null
  const me=game.players.find(p=>p.name==='Tano'),rival=game.players[5]
  const hit=(p,v,head=true)=>game.shoot(p,{victim:v,head})
  await page.waitForTimeout(1700)
  hit(me,game.players[6])
  await page.waitForFunction(()=>document.querySelector('#medal').textContent.includes('Primera baja'))
  hit(me,game.players[7])
  await page.waitForFunction(()=>document.querySelector('#medal').textContent.includes('Doble baja'))
  assert.match(await page.innerText('#feed'),/Tano liquidó a/)
  assert.ok(await page.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#blue')).fontSize)>40))
  await shot('doble')
  await page.waitForFunction(()=>cues.some(c=>c.duration>.61&&c.duration<.68&&c.rate>=.97))
  const cries=()=>page.evaluate(()=>cues.filter(c=>c.duration>.51&&c.duration<.55).length)
  const before=await cries()
  hit(rival,me,false)
  await page.waitForFunction(()=>Number(document.querySelector('#injury').style.opacity)>.05)
  await shot('impacto')
  hit(rival,me)
  await page.waitForSelector('body.fallen.falling',{state:'attached'})
  await page.waitForTimeout(820)
  assert.equal(await page.locator('#game').evaluate(n=>getComputedStyle(n).filter),'grayscale(1)')
  assert.ok(await cries()>=before+2,'Faltan reacciones de daño y eliminación')
  if(!mp3)assert.equal(await page.evaluate(()=>cues.filter(c=>c.loop).length),2)
  await shot('caida')
  await page.waitForFunction(()=>document.querySelector('#spectate').textContent.includes('Observando'))
  assert.equal(await page.locator('body.fallen').count(),1)
  game.spawn();rifles(game)
  await page.waitForFunction(()=>!document.body.classList.contains('fallen')&&!document.querySelector('#feed').textContent)
  assert.equal(await page.locator('#game').evaluate(n=>getComputedStyle(n).filter),'none')
  if(music){
    assert.equal(await playingTrack(page),music)
    assert.equal(await page.evaluate(()=>scoreMusic().started),1)
  }
  over=true
  await page.waitForSelector('#summary')
  assert.deepEqual(errors,[])
  console.log('LAN 5v5 · música, silencio, disparo, gritos, primera, doble, impacto, caída, espectador y reaparición OK')
}finally{
  Game.prototype.tick=tick
  await browser.close()
  server.close()
}
