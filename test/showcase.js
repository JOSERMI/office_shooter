// Local, silent playblast. Every frame uses the same meshes, poses, lights,
// camera and materials as the game. No video encoder is shipped to players.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
import {web} from '../src/host.js'

const dir='capturas/p10',samples=630
mkdirSync(dir,{recursive:true})
const src=(await build({stdin:{contents:`
  import {renderer} from './src/render.js'
  import {Game} from './src/sim.js'
  import {arms,reloadTime} from './src/arsenal.js'
  const canvas=document.querySelector('canvas')
  const v=renderer(canvas,'alto')
  const output=document.createElement('canvas')
  output.width=1280;output.height=720
  const ctx=output.getContext('2d')
  const games=[0,1].map(i=>new Game(i,711,false,false))
  window.prepare=()=>Promise.all([0,1].map(v.preload))
  window.draw=frame=>{
    const cut=Math.floor(frame/90),map=cut%2
    const id=[2,0,1,2,3,4,1][cut],t=(frame%90)/30
    const g=games[map],p=g.players[0],a=g.players[3]
    const intro=cut===0,drill=cut===6
    const time=frame/30
    const shot=t-.2,fire=shot<0?0:Math.max(0,.105-shot)
    const start=id===4?.47:.85
    const load=t<start?0:Math.max(0,reloadTime(id)-t+start)
    const z=map?13:16
    g.time=time;g.round=cut+1
    for(const q of g.players)q.hp=0
    Object.assign(p,{hp:intro||drill?0:100,x:0,z,yaw:0,weapon:id,glove:cut%3,paint:cut%3,ammo:2,
      flash:fire,serial:shot>=0?1:0,reload:load,bot:false})
    Object.assign(a,{hp:100,x:intro?-.54:-.96,z:z-(intro?1.94:2.36),
      yaw:Math.PI-(intro?.68+.25*t:.86+.23*Math.cos(t*2)),pitch:.07*Math.sin(time*2.1),
      team:1,seen:true,style:cut%3,glove:(cut+1)%3,weapon:id,paint:cut%3,
      crouch:cut===2&&t>1.8&&t<2.48,flash:0,reload:intro?0:load})
    if(drill)Object.assign(a,{x:-1.42+t*.94,z:z-3.45,yaw:Math.PI*.73,
      vx:.94,vz:0,moving:true,crouch:t>2.1,y:Math.max(0,.42-3.55*(t-1.4)**2),reload:0,aim:t>2.2})
    v.frame(map,g,0,0,intro?-.155:drill?-.215:-.14,false,1/30,intro?46:62)
    if(v.stats().rig!=='glb'||!v.stats().skinned)throw Error('Falta el rig')
    ctx.drawImage(canvas,0,0,1280,720)
    const grad=ctx.createLinearGradient(0,540,0,720)
    grad.addColorStop(0,'#08132200')
    grad.addColorStop(1,'#081322e8')
    ctx.fillStyle=grad;ctx.fillRect(0,540,1280,180)
    ctx.fillStyle='#ffc035';ctx.fillRect(44,611,4,66)
    ctx.font='bold 15px Arial'
    ctx.fillText('T U R N O   C E R O     /     '+(map?'AZOTEA':'DÁRSENA')+'     /     0.12.0',65,626)
    ctx.fillStyle='white';ctx.font='bold 36px Arial'
    ctx.fillText(intro?'Operadores':drill?'Movimiento   ·   Guardia':arms[id].name+'   ·   '+arms[id].type,64,670)
    ctx.fillStyle='#ffffff39';ctx.fillRect(44,699,1192,3)
    ctx.fillStyle='#ffc035';ctx.fillRect(44,699,1192*(frame+1)/${samples},3)
    return output.toDataURL('image/jpeg',.94)
  }
`,resolveDir:process.cwd()},bundle:true,write:false})).outputFiles[0].text
const server=web().listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:'chrome',headless:true})
let film
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
  await page.goto(origin)
  await page.addScriptTag({content:src})
  await page.evaluate(()=>window.prepare())
  const still=process.argv.includes('--still')
  if(!still){
    film=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-',
      '-an','-c:v','libx264','-crf','18','-threads','3','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/Cero-Tickets.mp4'],{stdio:['pipe','ignore','inherit']})
  }
  for(let frame=0;frame<samples;frame++){
    if(still&&![31,98,251,303,382,494,558,582,621].includes(frame))continue
    const data=Buffer.from((await page.evaluate(f=>window.draw(f),frame)).split(',')[1],'base64')
    if(frame===31)writeFileSync(dir+'/operador.jpg',data)
    if(still)writeFileSync('.tmp/pose-'+frame+'.jpg',data)
    if(film&&!film.stdin.write(data))await once(film.stdin,'drain')
  }
  if(film){
    film.stdin.end()
    assert.equal((await once(film,'close'))[0],0)
  }
  assert.deepEqual(errors,[])
}finally{
  film?.stdin.end()
  await browser.close()
  server.close()
}
