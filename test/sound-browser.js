// Browser integration against a private loopback server. No Sound usage or voice creation.
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile,mkdtemp} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {chromium} from 'playwright-core'
import {studio} from '../scripts/voice-studio.js'

const channel=process.env.BROWSER||'chrome'
const audio={wav:'capturas/voces/relato.wav',mp3:'assets/audio/locutor/demo.mp3'}
const actions=[],errors=[]
const client={close(){},async call(method,args){
  actions.push({method,args})
  if(method==='list_voices')return {structuredContent:{voices:[{
    voice_id:'locutor',description:'Voz original ficticia de locutor deportivo argentino'
  }]}}
  if(method==='create_voice')return {structuredContent:{voice_id:'otra'}}
  if(method==='extend_audio')return {content:['wav','dat'].map(ext=>({type:'resource_link',name:'take.'+ext}))}
  throw Error(method)
}}
const browser=await chromium.launch({channel})
const dir=await mkdtemp(join(tmpdir(),'tc-sound-browser-'))
const server=studio(async()=>client,async()=>({key:randomUUID(),audio,warning:''}),{dir,legacy:null}).listen(0,'127.0.0.1')
await once(server,'listening')
const root='http://127.0.0.1:'+server.address().port
try{
  const p=await browser.newPage()
  p.setDefaultTimeout(8000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{
    if(!r.url().startsWith('file:')&&new URL(r.url()).origin!==root)errors.push('Solicitud externa')
  })
  const duration=()=>p.waitForFunction(()=>Math.abs(document.querySelector('audio').duration-4.8)<.1)
  await p.goto(new URL('../dist/Voces.html',import.meta.url).href)
  await p.click('#soundMode')
  assert.ok(await p.isVisible('#connectHelp')&&await p.isDisabled('#generate'))
  await duration()
  for(const preset of ['seco','futbol','original']){
    await p.click('[data-cast="'+preset+'"]')
    await duration()
    assert.ok(await p.locator('audio').evaluate(a=>!a.paused))
    assert.match(await p.getAttribute('#mp3','download'),new RegExp(preset))
  }
  await p.click('#browserMode')
  assert.ok(await p.locator('audio').evaluate(a=>a.paused))
  assert.equal(actions.length,0)
  await p.goto(root+'/Voces.html#sound')
  await p.waitForSelector('#generate:enabled')
  assert.match(await p.innerText('#casting option:checked'),/Locutor argentino/)
  await p.click('[data-cast="seco"]')
  assert.match(await p.innerText('#progress'),/no está en tu biblioteca/)
  await p.click('[data-cast="original"]')
  assert.equal(await p.inputValue('#style'),'relato')
  await p.click('#clear')
  assert.ok(await p.isDisabled('#generate'))
  await p.click('[data-line*="Rogelio hizo"]')
  await p.uncheck('#autoTime')
  await p.fill('#duration','4.8')
  await p.selectOption('#style','humor')
  await p.fill('#note','Con una sonrisa.')
  await p.click('#generate')
  await p.waitForSelector('#wav:visible')
  await duration()
  await p.locator('audio').evaluate(a=>new Promise(resolve=>{
    a.onseeked=()=>resolve()
    a.currentTime=2
  }))
  assert.equal(await p.locator('audio').evaluate(a=>a.currentTime),2)
  assert.equal(actions.length,2)
  assert.match(await p.innerText('#history option:checked'),/Toma 1 · Locutor argentino · Con humor/)
  assert.equal(await p.innerText('#takeStyle'),'Con humor')
  assert.match(await p.innerText('#takeVoice'),/Locutor argentino/)
  assert.equal(await p.innerText('#takeDuration'),'4,8 s · Manual')
  assert.equal(await p.innerText('#takeNote'),'Con una sonrisa.')
  const firstText=await p.innerText('#takeText')
  const call=actions[1].args
  assert.equal(call.voice_id,'locutor')
  assert.equal(call.transcript[0].text,await p.inputValue('#text'))
  assert.match(call.caption.description,/Con una sonrisa/)
  assert.equal(call.seconds,4.8)
  for(const ext of ['wav','mp3']){
    const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+ext)])
    assert.deepEqual(await readFile(await d.path()),await readFile(audio[ext]))
  }
  await p.selectOption('#history','0')
  assert.ok(await p.isHidden('#wav'))
  await p.selectOption('#history','1')
  assert.ok(await p.isVisible('#wav'))
  for(const width of [1280,800,390,320]){
    await p.setViewportSize({width,height:800})
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'ancho '+width)
  }
  await p.click('#newVoice')
  await p.fill('#design','Voz de prueba')
  await p.click('#saveVoice')
  assert.equal(actions.length,2)
  await p.check('#authorize')
  await p.click('#dismiss')
  await p.click('#newVoice')
  assert.ok(!await p.isChecked('#authorize'))
  await p.check('#authorize')
  await p.click('#saveVoice')
  await p.waitForSelector('#createDialog',{state:'hidden'})
  assert.equal(actions[2].method,'create_voice')
  assert.equal(await p.innerText('#casting option:checked'),'Voz de prueba')
  await p.fill('#text','¡Se terminó la ronda!')
  await p.check('#autoTime')
  await p.selectOption('#style','epico')
  await p.fill('#note','Más grave y con pausa.')
  const estimated=await p.inputValue('#duration')
  assert.equal(await p.innerText('#takeStyle'),'Con humor')
  await p.click('#generate')
  await p.waitForFunction(()=>document.querySelector('#history').value==='2')
  assert.equal(await p.innerText('#takeVoice'),'Voz de prueba')
  assert.equal(await p.innerText('#takeStyle'),'Épica')
  assert.match(await p.innerText('#takeDuration'),/Automática/)
  assert.equal(await p.innerText('#takeNote'),'Más grave y con pausa.')
  await p.fill('#text','Borrador para la próxima toma.')
  await p.selectOption('#history','1')
  assert.equal(await p.innerText('#takeText'),firstText)
  assert.equal(await p.innerText('#takeNote'),'Con una sonrisa.')
  assert.equal(await p.innerText('#casting option:checked'),'Voz de prueba')
  assert.equal(await p.inputValue('#style'),'epico')
  const [settings]=await Promise.all([p.waitForEvent('download'),p.click('#settingsFile')])
  const file=JSON.parse(await readFile(await settings.path(),'utf8'))
  assert.equal(file.guion,firstText)
  assert.equal(file.interpretacion,'Con humor')
  assert.equal(file.duracion,'Manual')
  assert.equal(file.direccion,'Con una sonrisa.')
  assert.equal(file.segundos,4.8)
  assert.equal(file.voz,await p.innerText('#takeVoice'))
  assert.ok(!('voice' in file)&&!('voice_id' in file))
  await p.click('#reuseSettings')
  assert.match(await p.innerText('#casting option:checked'),/Locutor argentino/)
  assert.equal(await p.inputValue('#style'),'humor')
  assert.equal(await p.inputValue('#duration'),'4.8')
  assert.equal(await p.inputValue('#note'),'Con una sonrisa.')
  assert.equal(await p.inputValue('#text'),'Borrador para la próxima toma.')
  assert.ok(!await p.isChecked('#autoTime'))
  assert.equal(actions.length,4)
  await p.reload()
  await p.waitForSelector('#generate:enabled')
  assert.equal(actions.length,5)
  assert.equal(actions[4].method,'list_voices')
  assert.equal(await p.inputValue('#history'),'1')
  assert.equal(await p.innerText('#takeStyle'),'Con humor')
  await p.selectOption('#history','2')
  assert.equal(await p.innerText('#takeVoice'),'Voz de prueba')
  assert.equal(await p.innerText('#takeDuration'),estimated.replace('.',',')+' s · Automática')
  await p.click('#reuseSettings')
  assert.match(await p.innerText('#progress'),/no se puede identificar/)
  await p.selectOption('#history','1')
  await p.click('#browserMode')
  assert.ok(await p.isVisible('#play')&&await p.isHidden('#generate'))
  await p.click('#soundMode')
  assert.equal(await p.inputValue('#history'),'1')
  assert.deepEqual(errors,[])
  console.log(channel,'· muestra sin conexión, voz, guion, consentimiento, descargas WAV y MP3, historial de ajustes, recarga, descarga JSON, reutilización y anchos OK')
}finally{
  await browser.close()
  server.close()
}
