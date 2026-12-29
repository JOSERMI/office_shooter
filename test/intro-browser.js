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
  await page.goto(pathToFileURL(resolve('dist/Turno-Cero.html')).href)
  await page.click('.maps button:nth-child(2)')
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
  assert.deepEqual(errors,[])
  console.log('Presentación offline 3v3 en Azotea OK')
}finally{await browser.close()}
