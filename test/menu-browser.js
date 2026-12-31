// El menú tiene que responder desde que aparece: elegir un mapa no puede dibujar
// ni preparar nada en ese momento, y la música arranca con el primer gesto.
// Cuenta trabajo, no milisegundos, para dar lo mismo en una PC cargada.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,copyFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {startHost} from './peers.js'
const musicDir=mkdtempSync(join(tmpdir(),'ct-menu-'))
copyFileSync('assets/audio/locutor/demo.mp3',join(musicDir,'02-unreal-tournament-menu.mp3'))
copyFileSync('assets/audio/locutor/demo.mp3',join(musicDir,'03-partida.mp3'))
const {server,origin}=await startHost({musicDir})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.work={draws:0,links:0}
    const G=WebGL2RenderingContext.prototype
    for(const [name,key] of [['drawElements','draws'],['drawArrays','draws'],['linkProgram','links']]){
      const original=G[name]
      G[name]=function(...args){work[key]++;return original.apply(this,args)}
    }
    // Automation lets sound start on its own. Behave like a visitor's browser.
    let pressed=false
    addEventListener('pointerdown',()=>{pressed=true},true)
    const state=Object.getOwnPropertyDescriptor(BaseAudioContext.prototype,'state')
    Object.defineProperty(BaseAudioContext.prototype,'state',{get(){return pressed?state.get.call(this):'suspended'}})
    window.plays=[]
    const play=HTMLMediaElement.prototype.play
    HTMLMediaElement.prototype.play=function(...args){
      plays.push({element:this,ready:this.readyState,file:this.src.split('/').pop()})
      return play.apply(this,args)
    }
    // Work done inside the handlers of each click on an arena.
    window.picks=[]
    addEventListener('click',e=>{
      if(!e.target.closest?.('[data-map]'))return
      const before={...work}
      setTimeout(()=>picks.push({draws:work.draws-before.draws,links:work.links-before.links,
        pressed:document.querySelector('.maps [aria-pressed=true]').dataset.map}))
    },true)
  })
  await page.goto(origin+'/?intro=0')
  await page.waitForFunction(()=>!document.getElementById('loading'))
  assert.deepEqual(await page.evaluate(()=>({...work})),{draws:0,links:0},'la imagen del menú tapa la escena: no hay que dibujarla')
  await page.waitForFunction(()=>performance.now()>900)
  assert.equal(await page.evaluate(()=>plays.length),0)
  for(const id of ['0','2','1','0','1','2']){
    await page.click('.maps [data-map="'+id+'"]')
    await page.waitForTimeout(60)
  }
  const {picks,plays}=await page.evaluate(()=>({picks,plays:plays.map(({ready,file,element})=>({ready,file,loop:element.loop}))}))
  assert.deepEqual(picks.map(p=>p.pressed),['0','2','1','0','1','2'])
  assert.ok(picks.every(p=>!p.draws&&!p.links),JSON.stringify(picks))
  // One player, already loaded when the first press of the mouse asked for it.
  assert.deepEqual(plays.map(p=>[p.file,p.loop]),[['02-unreal-tournament-menu.mp3',true]])
  assert.ok(plays[0].ready>=3,'la pista del menú tiene que estar cargada antes del primer clic')
  await page.waitForFunction(()=>!window.plays[0].element.paused&&window.plays[0].element.currentTime>.1)
  // The wardrobe does show the scene, and coming back resumes the same track.
  await page.click('#closet')
  await page.waitForFunction(()=>work.draws>0)
  await page.click('#cancelStyle')
  await page.click('#play')
  await page.waitForSelector('#hud:not([hidden])')
  await page.waitForFunction(()=>window.plays.at(-1).file==='03-partida.mp3'&&window.plays[0].element.paused)
  const at=await page.evaluate(()=>window.plays[0].element.currentTime)
  await page.waitForSelector('#go:not([hidden])')
  await page.keyboard.press('Escape')
  await page.click('#exit')
  await page.waitForFunction(()=>window.plays.at(-1).element===window.plays[0].element&&!window.plays[0].element.paused)
  assert.ok(await page.evaluate(()=>window.plays[0].element.currentTime)>=at,'la pista sigue donde estaba')
  assert.deepEqual(errors,[])
  console.log('Menú sin trabajo gráfico al elegir mapa · música cargada antes del primer clic y retomada al volver OK')
}finally{
  await browser.close();server.close();server.closeAllConnections()
  rmSync(musicDir,{recursive:true,force:true})
}
