import {styles} from '../src/skin.js'
import {chromium} from 'playwright-core'
import {startHost,enter} from './peers.js'
import {door} from './door.js'
import {sampleFrames,report} from './report.js'
import assert from 'node:assert/strict'

const expanded=process.argv.includes('--p22')
const textiles=expanded||process.argv.includes('--textiles')
let host
const browser=await chromium.launch({headless:true,channel:process.env.BROWSER||'chrome'})
const errors=[],views=[]
try{
  const a=await browser.newPage({viewport:{width:1280,height:720}})
  a.on('pageerror',e=>errors.push(e.message))
  a.setDefaultTimeout(12000)
  for(const size of textiles?[5]:[3,4,5])for(const map of [0,1]){
    // Every seat has to be taken before the clock starts.
    host=await startHost({held:true})
    await a.goto(host.origin+'/?lan=1')
    await door(a,'Agente',{size,arena:map,fill:false,roomMode:'rounds'})
    await a.waitForSelector('#inRoom:not([hidden])')
    const peers=[]
    const names=['Vega','Cobre','Alba','Eco','Norte','Prisma','Río','Faro','Sur']
    for(let i=1;i<size*2;i++){
      const skin=textiles?styles[(13+(map?6:0)+i-1)%styles.length].kit:undefined
      peers.push(await enter(host,size===5&&map===0?names[i-1]:'WWWWWWWWWWWWWWW'+i,undefined,{skin}))
    }
    host.release()
    await a.waitForSelector('#hud:not([hidden])')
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
    if(!textiles&&size===5&&map===0)await a.screenshot({path:'capturas/lan-5v5.jpg',quality:90})
    await a.keyboard.up('Tab')
    if(textiles){
      assert.equal(await a.getAttribute('html','data-uniform'),'ready')
      assert.equal(await a.getAttribute('html','data-rig-state'),'glb')
      await a.waitForTimeout(1000)
    }
    const sample=await sampleFrames(a,map)
    if(textiles)console.log('5v5',map,teamRows,sample)
    if(!textiles&&size===5&&map===0)await a.screenshot({path:'capturas/partida-5v5.jpg',quality:92})
    views.push({size,teamRows,fits,...sample})
    await a.keyboard.press('Escape')
    await a.click('#exit')
    await a.waitForSelector('#menu:not([hidden])')
    for(const c of peers)c.ws.close()
    host.server.close();host.server.closeAllConnections()
  }
  assert.deepEqual(errors,[])
  report(expanded?'p22-lan':textiles?'p21-lan':'capacity-render',{views,errors})
  console.log(textiles?'Dos partidas 5v5 con vestuario mixto OK':'Seis configuraciones a 720p, radar, marcador y cambio de mapa OK')
}finally{await browser.close();host?.server.close()}
