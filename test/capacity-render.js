import {chromium} from 'playwright-core'
import {startHost,connect} from './peers.js'
import {sampleFrames,report} from './report.js'
import assert from 'node:assert/strict'

const host=await startHost()
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER||'chrome'})
const errors=[],views=[]
try{
  const a=await browser.newPage({viewport:{width:1280,height:720}})
  a.on('pageerror',e=>errors.push(e.message))
  a.setDefaultTimeout(12000)
  await a.goto(host.origin+'/#host='+host.server.admin)
  for(const size of [3,4,5])for(const map of [0,1]){
    await a.click('#play')
    await a.fill('#playerName','Agente')
    await a.selectOption('#size',String(size))
    await a.selectOption('#arena',{index:map})
    await a.uncheck('#fill')
    await a.fill('#teamA','Marea');await a.fill('#teamB','Forja');await a.click('#createGame')
    await a.waitForSelector('#roomCode')
    const code=await a.innerText('#roomCode'),peers=[]
    const names=['Vega','Cobre','Alba','Eco','Norte','Prisma','Río','Faro','Sur']
    for(let i=1;i<size*2;i++){
      const c=await connect(host)
      peers.push(c)
      c.send('join',{code,name:size===5&&map===0?names[i-1]:'WWWWWWWWWWWWWWWW'})
      await c.next('seat')
      c.send('ready',{value:true})
    }
    if(size===5){
      await a.click('#trade summary')
      await a.selectOption('#tradeA',{label:'Agente'})
      await a.selectOption('#tradeB',{index:0})
      await a.click('#swapSeats')
      await a.waitForFunction(()=>[...document.querySelector('#tradeB').options].some(o=>o.text==='Agente'))
      assert.equal(await a.locator('#tradeA option').count(),5)
      assert.equal(await a.locator('#tradeB option').count(),5)
      for(const c of peers)c.send('ready',{value:true})
    }
    await a.click('#ready')
    await a.click('#startMatch')
    await a.waitForSelector('#hud')
    if(await a.isVisible('#resume'))await a.click('#resume')
    await a.waitForFunction(()=>document.querySelector('#timer').textContent.startsWith('1:'))
    await a.keyboard.down('Tab')
    await a.waitForSelector('#board table')
    const teamRows=await a.locator('#board .scoreRow').count()
    assert.equal(teamRows,size*2)
    const fits=await a.evaluate(()=>{
      const el=document.querySelector('#board'),r=el.getBoundingClientRect()
      return r.top>=0&&r.bottom<=innerHeight&&el.scrollWidth<=el.clientWidth
    })
    assert.ok(fits)
    if(size===5&&map===0)await a.screenshot({path:'capturas/lan-5v5.jpg',quality:90})
    await a.keyboard.up('Tab')
    const sample=await sampleFrames(a,map)
    if(size===5&&map===0)await a.screenshot({path:'capturas/partida-5v5.jpg',quality:92})
    views.push({size,teamRows,fits,swapped:size===5,...sample})
    await a.keyboard.press('Escape')
    await a.click('#roomMenu');await a.click('#endRoom')
    await a.waitForSelector('#roomPanel',{state:'hidden'})
    for(const c of peers)c.ws.close()
  }
  assert.deepEqual(errors,[])
  report('capacity-render',{views,errors})
  console.log('Seis configuraciones a 720p, radar, marcador y cambio de mapa OK')
}finally{await browser.close();host.server.close()}
