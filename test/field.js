// Synthetic entries exercise form validation only. Discard the download with the browser context.
import {chromium} from 'playwright-core'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const channel=process.env.BROWSER||'chrome'
const browser=await chromium.launch({channel,headless:true})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await page.goto(pathToFileURL(resolve(process.env.ZIP_ROOT||'scripts','Prueba-LAN.html')).href)
  assert.equal(await page.locator('section').count(),4)
  const read=()=>page.evaluate(()=>window.calculate())
  assert.equal((await read()).estado,'borrador')
  assert.equal((await read()).rows[1].version,'0.12.0 P20')
  const candidate=page.locator('section').nth(1)
  await candidate.locator('[name=profile]').selectOption('Automático')
  assert.ok((await read()).rows[1].issues.includes('fpsTarget'))
  await candidate.locator('[name=fpsTarget]').selectOption('90')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P11')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P12')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P13')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P14')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P15')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P16')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P17')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P18')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P19')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await page.selectOption('#candidate','0.12.0 P20')
  assert.equal((await read()).rows[1].fpsTarget,90)
  await candidate.locator('[name=profile]').selectOption('Ultra')
  assert.equal((await read()).rows[1].fpsTarget,undefined)
  assert.ok(await candidate.locator('[name=fpsTarget]').isHidden())
  await page.selectOption('#candidate','0.3.0')
  assert.equal((await read()).rows[3].version,'0.3.0')
  await page.selectOption('#candidate','0.12.0')
  await page.evaluate(()=>{
    for(const card of document.querySelectorAll('section')){
      for(const s of card.querySelectorAll('select'))s.selectedIndex=1
      for(const [name,value] of Object.entries({pcs:2,min:10,fps:60,drops:0}))card.querySelector('[name='+name+']').value=value
      for(const c of card.querySelectorAll('input[type=checkbox]'))c.checked=c.name!=='bots'
      card.querySelector('textarea').value=Array.from({length:20},(_,i)=>20-i).join(' ')
    }
  })
  const row=page.locator('section').nth(1)
  await row.locator('[name=fps]').fill('53')
  const sample=await read()
  assert.equal(sample.rows[1].p95,19)
  assert.equal(sample.comparisons[0].fps,-7)
  assert.match(sample.estado,/revisión/)
  await row.locator('[name=slots]').selectOption('5 vs 5')
  await row.locator('[name=pcs]').fill('10')
  assert.deepEqual((await read()).rows[1].issues,[])
  assert.equal((await read()).rows[1].voice,true)
  await page.selectOption('#candidate','0.4.0')
  assert.equal((await read()).estado,'borrador')
  assert.equal((await read()).rows[1].slots,null)
  await page.selectOption('#candidate','0.12.0')
  await row.locator('[name=slots]').selectOption('1 vs 1')
  await row.locator('[name=pcs]').fill('1')
  assert.equal((await read()).estado,'borrador')
  await row.locator('[name=pcs]').fill('2')
  await row.locator('[name=min]').fill('9')
  assert.ok((await read()).rows[1].issues.includes('duración'))
  await row.locator('textarea').fill('ejemplo inválido')
  const pending=page.waitForEvent('download')
  await page.locator('button').click()
  const download=await pending
  let text=''
  for await(const chunk of await download.createReadStream())text+=chunk
  assert.equal(JSON.parse(text).estado,'borrador')
  assert.ok(!text.includes('ejemplo inválido'))
  await download.delete()
  await page.setViewportSize({width:960,height:600})
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  assert.deepEqual(errors,[])
  console.log(channel,'· ficha offline, umbrales, variaciones, exportación y privacidad OK')
}finally{await browser.close()}
