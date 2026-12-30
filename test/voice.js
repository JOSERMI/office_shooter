import {chromium} from 'playwright-core'
import {readFileSync,mkdirSync,mkdtempSync} from 'node:fs'
import {X509Certificate,createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {startHost} from './peers.js'
import {Game} from '../src/sim.js'
import assert from 'node:assert/strict'

// Isolated, temporary certificate. Trust only this public key in the test browser.
mkdirSync('.tmp',{recursive:true})
const dir=mkdtempSync('.tmp/voice-')
const exe=process.env.OPENSSL||(process.platform==='win32'?'C:/Program Files/Git/usr/bin/openssl.exe':'openssl')
execFileSync(exe,['req','-x509','-newkey','rsa:2048','-noenc','-days','1','-subj','/CN=127.0.0.1',
  '-addext','subjectAltName=IP:127.0.0.1','-keyout',dir+'/test.key','-out',dir+'/test.crt'],{stdio:'ignore'})
const tls={cert:readFileSync(dir+'/test.crt'),key:readFileSync(dir+'/test.key')}
const pin=createHash('sha256').update(new X509Certificate(tls.cert).publicKey.export({type:'spki',format:'der'})).digest('base64')
const channel=process.env.BROWSER||'chrome'
const browser=await chromium.launch({channel,headless:true,args:['--ignore-certificate-errors-spki-list='+pin]})
let step,tick=0,game
const advance=Game.prototype.tick
Game.prototype.tick=function(){game=this;advance.call(this)}
const host=await startHost({tls,schedule:fn=>{step=fn;return ()=>{}}})
const origin='https://'+host.base,errors=[]
const page=async admin=>{
  const p=await browser.newPage({viewport:{width:1024,height:740}})
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(new URL(r.url()).origin!==origin)errors.push('Solicitud no local')})
  p.on('websocket',ws=>{if(ws.url()!=='wss://'+host.base+'/play')errors.push('Señalización externa')})
  await p.addInitScript(()=>{
    // Silent fake microphone. Inspect the gain on the separate game voice channel.
    const edges=new WeakMap(),connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
    AudioNode.prototype.connect=function(node,...args){
      edges.set(this,node)
      return connect.call(this,node,...args)
    }
    AudioBufferSourceNode.prototype.start=function(...args){
      const out=edges.get(this)
      if(!this.loop&&edges.get(out) instanceof DynamicsCompressorNode)window.locutor=out.gain
      return start.apply(this,args)
    }
    // Wait for the authoritative live state before sending the first key.
    const worker=window.Worker
    window.Worker=class extends worker{
      constructor(...args){super(...args);this.addEventListener('message',e=>{
        if(e.data.data?.type==='state')window.phase=e.data.data.phase
      })}
    }
    const socket=window.WebSocket
    window.WebSocket=class extends socket{
      constructor(...args){super(...args);this.addEventListener('message',e=>{
        const m=JSON.parse(e.data)
        if(m.type==='state')window.phase=m.phase
      })}
    }
    window.calls=0;window.pcs=[];window.players=[]
    window.Audio=class extends Audio{constructor(){super();players.push(this)}}
    Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
      calls++
      if(calls===1)throw new DOMException('Denegado','NotAllowedError')
      window.silent=new AudioContext()
      const source=silent.createMediaStreamDestination()
      window.testMic=source.stream.getAudioTracks()[0]
      return source.stream
    }})
    window.RTCPeerConnection=class extends RTCPeerConnection{
      constructor(options){
        if(options.iceServers.length)throw Error('Servidor ICE externo')
        super(options);pcs.push(this)
      }
    }
  })
  await p.goto(origin+'/'+(admin?'#host='+host.server.admin:'?lan=1'))
  await p.click('#play')
  await p.fill('#playerName',admin?'Sol':'Nube')
  return p
}
let a,b
try{
  a=await page(true)
  await a.check('#allowVoice')
  await a.selectOption('#roomMode','rounds');await a.fill('#teamA','Marea');await a.fill('#teamB','Forja');await a.click('#createGame')
  await a.waitForSelector('#roomCode')
  const code=await a.innerText('#roomCode')
  b=await page(false)
  await b.fill('#code',code)
  await b.click('#joinGame')
  await b.waitForSelector('#ready')
  for(const p of [a,b]){
    assert.equal(await p.evaluate(()=>calls),0)
    await p.click('#voiceJoin')
    await p.waitForFunction(()=>document.querySelector('#voiceHint').innerText.includes('sin permiso'))
    await p.click('#voiceJoin')
    await p.waitForFunction(()=>window.testMic&&!testMic.enabled)
  }
  await b.waitForTimeout(200)
  assert.equal(await a.evaluate(()=>pcs.length),0,'equipos opuestos')
  await b.click('#squads .change')
  await b.waitForFunction(()=>testMic.readyState==='ended')
  await b.click('#voiceJoin')
  for(const p of [a,b])await p.waitForFunction(()=>pcs.some(x=>x.connectionState==='connected'))
  await a.waitForFunction(()=>document.querySelector('#voiceHint').innerText.includes('1 compañero'))
  if(channel==='chrome')await a.screenshot({path:(process.env.CAPTURES||'capturas')+'/voz.jpg',quality:88})
  const mute=a.locator('#squads button',{hasText:'Silenciar'})
  await mute.click()
  assert.equal(await a.evaluate(()=>players.at(-1).muted),true)
  await a.locator('#squads button',{hasText:'Oír'}).click()
  assert.equal(await a.evaluate(()=>players.at(-1).muted),false)
  for(const p of [a,b])await p.click('#ready')
  await a.click('#startMatch')
  await a.waitForSelector('#readyLine',{state:'hidden'})
  for(let i=0;i<16;i++){
    for(let j=0;j<12;j++)step(++tick,Date.now())
    await new Promise(resolve=>setTimeout(resolve,10))
  }
  for(const p of [a,b])await p.waitForFunction(()=>window.phase==='live'&&!document.querySelector('#hud').hidden)
  for(const p of [a,b]){
    await p.bringToFront()
    if(await p.isVisible('#resume'))await p.click('#resume')
    await p.keyboard.down('z')
    await p.waitForFunction(()=>testMic.enabled&&pcs.at(-1).getSenders()[0].track===testMic)
    const other=p===a?b:a
    await other.waitForFunction(()=>document.querySelector('#voiceActive').innerText.includes('VOZ'))
    if(p===b){
      const shooter=game.players.find(q=>q.name==='Sol')
      game.shoot(shooter,{victim:game.players.find(q=>q.team!==shooter.team&&q.hp),head:true})
      for(let j=0;j<4;j++)step(++tick,Date.now())
      await a.waitForFunction(()=>window.locutor&&locutor.value>0&&locutor.value<.15&&document.querySelector('#commentary').textContent)
    }
    if(p===a)await p.keyboard.up('z')
    else await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await p.waitForFunction(()=>!testMic.enabled&&pcs.at(-1).getSenders()[0].track===null)
    await p.keyboard.up('z')
    await other.waitForFunction(()=>!document.querySelector('#voiceActive').textContent)
    if(p===b)await a.waitForFunction(()=>locutor.value>.42)
  }
  if(!await b.isVisible('#roomMenu'))await b.keyboard.press('Escape')
  await b.click('#roomMenu');await b.click('#leaveRoom')
  await b.waitForFunction(()=>testMic.readyState==='ended')
  await a.waitForFunction(()=>pcs.at(-1).connectionState==='closed')
  assert.deepEqual(errors,[])
  console.log(channel,'· HTTPS/WSS, permiso denegado, sin micro real, par local, dos sentidos, locutor atenuado, mute, cambio de equipo, desenfoque y salida OK')
}catch(error){
  console.log(errors)
  for(const p of [a,b])if(p)console.log(await p.evaluate(()=>[document.querySelector('#voiceHint')?.innerText,
    window.pcs?.map(pc=>[pc.connectionState,pc.iceConnectionState,pc.signalingState,pc.localDescription?.type,pc.remoteDescription?.type]),window.calls,document.querySelector('#notice').textContent,window.phase,window.testMic?.enabled,document.querySelectorAll('dialog[open]').length,document.querySelector('#voiceActive')?.textContent]))
  throw error
}finally{Game.prototype.tick=advance;await browser.close();host.server.close()}
