import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'

let step,tick=0
const host=await startHost({schedule:fn=>{step=fn;return ()=>{}},sendEvery:600})
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  const p=await browser.newPage({viewport:{width:1280,height:820}})
  const errors=[]
  p.setDefaultTimeout(9000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(host.origin+'/#host='+host.server.admin)
  await p.click('#play')
  await p.fill('#playerName','Carpincho')
  await p.check('#allowExport')
  await p.check('#beacon')
  await p.selectOption('#size','1')
  await p.selectOption('#roomMode','rounds');await p.fill('#teamA','Marea');await p.fill('#teamB','Forja');await p.click('#createGame')
  for(let i=1;i<=2;i++){
    await p.click('#ready')
    await p.click('#startMatch')
    await p.waitForSelector('#readyLine',{state:'hidden'})
    for(let j=0;j<15;j++){
      for(let n=0;n<3600;n++)step(++tick,Date.now())
      await new Promise(resolve=>setImmediate(resolve))
      if(await p.isVisible('#results table'))break
    }
    await p.waitForSelector('#results table')
    await p.click('#session>summary')
    await p.waitForFunction(n=>document.querySelectorAll('#matchList details').length===n,i)
    await p.click('#matchList summary')
    assert.match(await p.innerText('#matchList'),/Carpincho/i)
    if(i===1)await p.click('#session>summary')
  }
  await p.locator('#session').scrollIntoViewIfNeeded()
  await p.screenshot({path:'capturas/historial.jpg',quality:90})
  const pending=p.waitForEvent('download')
  await p.click('#saveResults')
  const file=await pending
  let json=''
  for await(const bytes of await file.createReadStream())json+=bytes
  assert.equal(JSON.parse(json).length,2)
  assert.doesNotMatch(json,/Carpincho|Marea|Forja|uid|ticket/)
  await file.delete()
  await p.click('#clearResults')
  await p.click('#doClear')
  await p.waitForSelector('#matchList details',{state:'detached'})
  await p.click('#endRoom')
  await p.waitForSelector('#roomPanel',{state:'hidden'})
  assert.equal(await p.innerText('#matchList'),'')
  assert.deepEqual(errors,[])
  console.log('Historial · revancha, descarga anónima, borrado y cierre OK')
}finally{await browser.close();host.server.close()}
