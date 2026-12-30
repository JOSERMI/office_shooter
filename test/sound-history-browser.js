// One old tab, a new take, and two fresh browser/server sessions. Never call Sound.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {copyFile,mkdtemp,mkdir,readFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {chromium} from 'playwright-core'
import {studio} from '../scripts/voice-studio.js'

const channel=process.env.BROWSER||'chrome'
const base=await mkdtemp(join(tmpdir(),'tc-reopen-'))
const dir=join(base,'library'),legacy=join(base,'old')
const key=randomUUID(),wav='capturas/voces/relato.wav'
await mkdir(join(legacy,key),{recursive:true})
await copyFile(wav,join(legacy,key,'original.wav'))
const description='Locución argentina de prueba'
let generated=0
const client={close(){},async call(op){
  if(op==='list_voices')return {structuredContent:{voices:[{voice_id:'privado',description}]}}
  assert.equal(op,'extend_audio')
  generated++
  return {content:['wav','dat'].map(ext=>({type:'resource_link',name:'take.'+ext}))}
}}
async function session(online,test){
  const server=studio(async()=>{
    if(!online)throw Error('sin conexión')
    return client
  },async()=>({key:randomUUID(),audio:{wav}}),{dir,legacy}).listen(0,'127.0.0.1')
  await once(server,'listening')
  const browser=await chromium.launch({channel})
  try{
    const p=await browser.newPage()
    p.setDefaultTimeout(12000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    await p.goto('http://127.0.0.1:'+server.address().port+'/Voces.html#sound')
    await p.waitForSelector('#history:visible')
    await p.waitForSelector(online?'#generate:enabled':'#connectHelp:visible')
    await test(p)
    assert.deepEqual(errors,[])
  }finally{
    await browser.close()
    await new Promise(resolve=>server.close(resolve))
  }
}
await session(true,async p=>{
  assert.match(await p.innerText('#takeText'),/Grabación anterior/)
  assert.ok(await p.isHidden('#takeSettings'))
  assert.ok(await p.isHidden('#reuseSettings'))
  assert.ok(await p.isVisible('#wav'))
  await p.evaluate(({key,description})=>{
    sessionStorage.setItem('cero-tickets.voces.tomas.v1',JSON.stringify({index:'1',entries:[{
      text:'Guion anterior',urls:{wav:'/sound/take/'+key+'.wav'},settings:{
        description,style:'seco',seconds:3.3,note:'Firme',automatic:false
      }
    }]}))
  },{key,description})
  await p.reload()
  await p.waitForSelector('#generate:enabled')
  assert.equal(await p.innerText('#takeText'),'Guion anterior')
  assert.equal(await p.innerText('#takeNote'),'Firme')
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('cero-tickets.voces.tomas.v1')),null)
  await p.fill('#text','Una toma nueva.')
  await p.selectOption('#style','humor')
  await p.fill('#note','Con entusiasmo.')
  await p.click('#generate')
  await p.waitForFunction(()=>document.querySelector('#history').value==='2')
})
await session(false,async p=>{
  assert.equal(await p.locator('#history option').count(),3)
  assert.equal(await p.innerText('#takeText'),'Una toma nueva.')
  assert.equal(await p.innerText('#takeNote'),'Con entusiasmo.')
  await p.click('#reuseText')
  assert.equal(await p.inputValue('#text'),'Una toma nueva.')
  await p.waitForFunction(()=>Math.abs(document.querySelector('audio').duration-4.8)<.1)
  const [d]=await Promise.all([p.waitForEvent('download'),p.click('#wav')])
  assert.deepEqual(await readFile(await d.path()),await readFile(wav))
  assert.ok(await p.isHidden('#mp3'))
  await p.selectOption('#history','1')
  assert.equal(await p.innerText('#takeText'),'Guion anterior')
})
await session(true,async p=>{
  await p.selectOption('#history','1')
  await p.click('#reuseSettings')
  assert.equal(await p.inputValue('#style'),'seco')
  assert.equal(await p.inputValue('#duration'),'3.3')
  assert.equal(await p.inputValue('#note'),'Firme')
  await p.selectOption('#history','2')
  await p.click('#reuseText')
  await p.click('#reuseSettings')
  assert.equal(await p.inputValue('#text'),'Una toma nueva.')
  assert.equal(await p.inputValue('#style'),'humor')
  assert.ok(await p.isChecked('#autoTime'))
  assert.equal(await p.inputValue('#note'),'Con entusiasmo.')
})
assert.equal(generated,1)
console.log(channel,'· migración, dos reinicios completos, reproducción sin Sound y recuperación de ajustes sin generar otra toma OK')
