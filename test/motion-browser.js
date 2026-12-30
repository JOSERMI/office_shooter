import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'
import {mkdirSync} from 'node:fs'

const h=await startHost()
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1280,height:720}})
const dir='.tmp/p18-motion'
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
mkdirSync(dir,{recursive:true})
try{
  const time=new Date('2026-12-27T12:00:00Z')
  await p.clock.install({time})
  await p.goto(h.origin+'/?intro=0')
  await p.waitForFunction(()=>document.documentElement.dataset.rigState==='glb'&&document.documentElement.dataset.faces==='ready')
  await p.click('#closet')
  await p.clock.pauseAt(new Date(time.getTime()+120000))
  const click=id=>p.locator(id).evaluate(el=>el.click())
  const select=mode=>p.locator('#sampleMotion').evaluate((el,mode)=>{
    el.value=mode;el.dispatchEvent(new Event('change',{bubbles:true}))
  },mode)
  let frame=0
  const movie=process.argv.includes('--movie')
  for(const [id,mode] of [[3,'caminar'],[7,'correr'],[9,'lateral'],[13,'agachar'],[8,'recarga']]){
    await click('#allLooks [data-skin="'+id+'"]')
    if(mode==='caminar')await click('#turnModel')
    if(mode==='lateral')for(let turn=0;turn<3;turn++)await click('#turnModel')
    await select(mode)
    const clip={x:714,y:90,width:485,height:594}
    await p.clock.runFor(65)
    const first=await p.screenshot({clip})
    if(movie){
      for(let i=0;i<50;i++){
        await p.clock.runFor(50)
        await p.screenshot({path:dir+'/'+String(frame++).padStart(3,'0')+'.jpg',quality:93})
      }
    }else await p.clock.runFor(mode==='agachar'?1860:475)
    assert.notDeepEqual(await p.screenshot({clip}),first,mode)
    await p.screenshot({path:dir+'/'+mode+'.jpg',quality:94})
    console.log(id,mode)
  }
  await click('#zoomModel')
  assert.equal(await p.inputValue('#sampleMotion'),'')
  await p.setViewportSize({width:900,height:640})
  await click('#allLooks [data-skin="7"]')
  await select('correr')
  await click('#fanModel')
  assert.equal(await p.inputValue('#sampleMotion'),'')
  assert.ok(await p.locator('#dressing').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  assert.deepEqual(errors,[])
}finally{await browser.close();h.server.close();h.server.closeAllConnections()}
