// Run against the actual client bundle and a controlled local match.
// The optional demo taps this page's game mix only, never the microphone.
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {startHost} from './peers.js'
import {door,rules,launch} from './door.js'
import {rifles} from './rifles.js'
import {Game} from '../src/sim.js'
import {captions} from '../src/report.js'
import assert from 'node:assert/strict'

const dir=process.env.CAPTURES||'.tmp/p10'
mkdirSync(dir,{recursive:true})
const channel=process.env.BROWSER||'chrome'
const demo=process.argv.includes('--demo')
const browser=await chromium.launch({channel,headless:true})
const {server,origin}=await startHost()
const errors=[]
let game
const tick=Game.prototype.tick
// The room has to see the match end in its own step to give everyone a break.
let over
Game.prototype.tick=function(){
  game=this
  if(over)return Object.assign(this,over)
  this.phase='live';this.step++;this.time+=1/60
  this.left=68;this.score=[2,1]
  for(const p of this.players)for(const k of ['hit','flash','hurt'])p[k]=Math.max(0,p[k]-1/60)
}
function observe(record){
  const edges=new WeakMap(),connect=AudioNode.prototype.connect
  const start=AudioBufferSourceNode.prototype.start
  window.log={lines:0,peak:0,live:0}
  window.completed=[]
  AudioNode.prototype.connect=function(destination,...args){
    edges.set(this,destination)
    // With a music library the bed is a media element, not a looped buffer.
    if(this instanceof MediaElementAudioSourceNode)window.bed=destination
    if(record&&destination===this.context.destination){
      const out=this.context.createMediaStreamDestination()
      connect.call(this,out)
      const recorder=new MediaRecorder(out.stream,{mimeType:'audio/webm;codecs=opus'})
      const chunks=[]
      recorder.ondataavailable=e=>chunks.push(e.data)
      window.begin=()=>recorder.start()
      window.finish=()=>new Promise(resolve=>{
        recorder.onstop=()=>{
          const reader=new FileReader()
          reader.onload=()=>resolve(reader.result.split(',')[1])
          reader.readAsDataURL(new Blob(chunks))
        }
        recorder.stop()
      })
    }
    return connect.call(this,destination,...args)
  }
  AudioBufferSourceNode.prototype.start=function(...args){
    const gain=edges.get(this)
    if(this.loop)window.bed=gain
    else if(gain instanceof GainNode&&edges.get(gain) instanceof DynamicsCompressorNode){
      log.lines++;log.live++;log.peak=Math.max(log.peak,log.live)
      const begin=this.context.currentTime
      this.addEventListener('ended',()=>{
        log.live--
        window.played=this.context.currentTime-begin
        window.expected=this.buffer.duration
        completed.push({played,expected})
      })
    }
    return start.apply(this,args)
  }
}
try{
  const p=await browser.newPage({viewport:{width:1280,height:720}})
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!r.url().startsWith(origin)&&!r.url().startsWith('file:'))errors.push('Acceso externo')})
  await p.addInitScript(observe,demo)
  const shot=name=>p.screenshot({path:dir+'/'+name+'.jpg',quality:92})
  await p.goto(pathToFileURL(resolve('dist/Cero-Tickets.html')).href+'?intro=0')
  await p.click('#controls')
  assert.equal(await p.locator('#callSample option').count(),Object.keys(captions).length)
  assert.equal(await p.locator('#recordedNames option').count(),75)
  await p.fill('#callAlias','Nico 2')
  await p.fill('#callRival','Flor')
  await p.selectOption('#callSample','ticket')
  await p.click('#testCaller')
  await p.waitForFunction(()=>log.live===1)
  assert.equal(await p.innerText('#callHint'),'Nico 2 le picó el boleto a Flor')
  await p.uncheck('#sayNames')
  await p.waitForFunction(()=>log.live===0)
  assert.equal(await p.inputValue('#callSample'),'double')
  await p.selectOption('#callSample','barbudo')
  await p.click('#testCaller')
  await p.waitForFunction(()=>log.lines===2)
  await p.locator('#announcer').press('Home')
  await p.waitForFunction(()=>log.live===0)
  assert.ok(await p.isDisabled('#testCaller'))
  await p.selectOption('#callMode','highlights')
  await p.reload()
  await p.click('#controls')
  assert.equal(await p.inputValue('#callMode'),'highlights')
  assert.equal(await p.inputValue('#announcer'),'0')
  assert.equal(await p.inputValue('#callAlias'),'Nico 2')
  assert.equal(await p.isChecked('#sayNames'),false)
  await p.goto(origin+'/?lan=1')
  await p.click('#controls')
  await p.evaluate(()=>document.fonts.ready)
  await p.fill('#callAlias','Tano')
  await p.fill('#callRival','Nico')
  await p.selectOption('#callSample','ticket')
  await shot('controles')
  const list=p.locator('#help .settingsList')
  const back=p.locator('#closeHelp')
  const initial=await back.boundingBox()
  const area=await list.boundingBox()
  assert.ok(area.y+area.height<=initial.y)
  await p.locator('#testAudio').scrollIntoViewIfNeeded()
  assert.ok(await list.evaluate(e=>e.scrollTop>0))
  assert.deepEqual(await back.boundingBox(),initial)
  await p.click('#closeHelp')
  await p.waitForFunction(()=>window.bed)
  await p.click('#play')
  await p.waitForSelector('#forms:not([hidden])')
  assert.equal(await p.inputValue('#playerName'),'Tano')
  await p.click('#leaveRoom')
  await door(p,'Tano')
  await rules(p,{roomMode:'rounds'})
  await launch(p)
  await p.waitForFunction(()=>document.querySelector('#timer').textContent==='1:08')
  rifles(game)
  const me=game.players.find(q=>q.name==='Tano')
  await p.waitForTimeout(1500)
  if(demo)await p.evaluate(()=>begin())
  const announce=async(i,key,actor=me)=>{
    const expected=key==='mashed'?'Tano hizo puré a Delta':actor.name+' · '+captions[key]
    game.shoot(actor,{victim:game.players[5+i],head:true})
    await p.waitForFunction(text=>document.querySelector('#commentary').textContent===text,expected)
    await p.waitForTimeout(180)
    assert.ok(await p.evaluate(()=>bed.gain.value<.064))
    if(key==='triple')await shot('triplete')
    if(key==='mashed'){
      assert.ok((await p.innerText('#feed')).replace('BOT · ','').includes(expected))
      await shot('baja')
    }
    await p.waitForFunction(()=>!log.live)
    await p.waitForTimeout(225)
  }
  for(const [i,key] of ['first','double','triple','four','perfect'].entries())await announce(i,key)
  assert.deepEqual(await p.evaluate(()=>log),{lines:5,peak:1,live:0})
  game.spawn();rifles(game)
  await p.waitForFunction(()=>!document.querySelector('#feed').textContent)
  await announce(0,'firstMate',game.players[1])
  await announce(1,'mashed')
  await announce(2,'twoForOne')
  await announce(3,'threeMate')
  await announce(4,'fourMate')
  assert.deepEqual(await p.evaluate(()=>log),{lines:10,peak:1,live:0})
  if(demo)writeFileSync('.tmp/p10-mix.webm',Buffer.from(await p.evaluate(()=>finish()),'base64'))
  game.spawn();rifles(game)
  await p.waitForFunction(()=>!document.querySelector('#feed').textContent)
  game.shoot(game.players[5],{victim:me,head:true})
  await p.waitForFunction(()=>log.live===1)
  await p.keyboard.press('m')
  await p.waitForFunction(()=>log.live===0&&!document.querySelector('#commentary').textContent)
  await p.keyboard.press('m')
  await p.waitForTimeout(400)
  assert.equal(await p.evaluate(()=>log.lines),11)
  game.spawn();rifles(game)
  await p.waitForFunction(()=>!document.querySelector('#feed').textContent)
  for(let i=5;i<10;i++)game.shoot(me,{victim:game.players[i],head:true})
  over={phase:'match',winner:me.team,score:[4,2]}
  await p.waitForFunction(text=>document.querySelector('#commentary').textContent===text,'Tano · '+captions.fiveOffice)
  // The results dialog may not truncate the long five-kill call.
  await p.waitForFunction(()=>log.lines===13&&!log.live)
  const final=await p.evaluate(()=>({...log,completed}))
  assert.equal(final.peak,1)
  assert.equal(final.completed.length,13)
  for(const {played,expected} of final.completed.slice(-2))assert.ok(played>=expected-.08)
  const victoryDuration=await p.evaluate(async()=>{
    const bytes=Uint8Array.from(atob(window.TicketsAudio.samples.victory.split(',')[1]),c=>c.charCodeAt(0))
    const ctx=new OfflineAudioContext(1,1,44100)
    return (await ctx.decodeAudioData(bytes.buffer)).duration
  })
  assert.ok(Math.abs(final.completed.at(-1).expected-victoryDuration)<.05)
  await p.waitForSelector('#summary')
  assert.equal(await p.evaluate(()=>log.lines),13)
  assert.deepEqual(errors,[])
  console.log(channel,'· prueba offline, volumen, preferencias, dos rondas 5v5 con nombres, bajas y rachas, música, subtítulos, voz sin solapamientos, silencio y aviso final completo OK')
}finally{
  Game.prototype.tick=tick
  await browser.close()
  server.close()
}
