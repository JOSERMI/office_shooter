// Prueba de la página Intro.html: carga, reproducción, salto y congelado.
//   node test/cine-browser.js            servidor y carpeta local
//   node test/cine-browser.js --capturas guarda los cuadros de capturas/p24
//   node test/cine-browser.js --video    además arma capturas/p24/Intro.mp4
import {chromium} from 'playwright-core'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {web} from '../src/host.js'

const manifest=JSON.parse(readFileSync('dist/manifest.json'))
const save=process.argv.includes('--capturas'),video=process.argv.includes('--video')
const dir='capturas/p24'
const server=web().listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true,args:['--autoplay-policy=no-user-gesture-required']})
const errors=[]
async function open(url,size={width:1280,height:720}){
  const p=await browser.newPage({viewport:size})
  p.asked=[]
  p.on('request',r=>p.asked.push(new URL(r.url()).pathname))
  p.setDefaultTimeout(45000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.goto(url)
  await p.waitForFunction(()=>['lista','congelada','error'].includes(document.documentElement.dataset.intro))
  assert.notEqual(await p.getAttribute('html','data-intro'),'error')
  return p
}
// Diferencia media entre dos cuadros: detecta pantallas vacías o congeladas.
const sample=p=>p.evaluate(()=>{
  const c=document.createElement('canvas'),src=document.getElementById('film')
  c.width=64;c.height=36
  intro.seek(intro.time)
  const g=c.getContext('2d');g.drawImage(src,0,0,64,36)
  return [...g.getImageData(0,0,64,36).data]
})
const spread=a=>Math.sqrt(a.reduce((s,v)=>s+(v-128)**2,0)/a.length)
try{
  const jobs=[(async()=>{
    const p=await open(origin+'/Intro.html')
    for(const file of manifest.cine)assert.equal(p.asked.filter(u=>u==='/'+file).length,1,file)
    assert.ok(!p.asked.includes('/'+manifest.cineLocal))
    await p.click('#start')
    await p.waitForFunction(()=>intro.time>1.2)
    assert.equal(await p.getAttribute('html','data-intro'),'en-curso')
    assert.ok(!p.asked.includes('/'+manifest.audio),'la intro no requiere el banco de audio del juego')
    await p.keyboard.press('Escape')
    await p.waitForFunction(()=>document.documentElement.dataset.intro==='congelada')
    assert.ok(await p.isVisible('#again')&&await p.isHidden('#skip'))
    const data=await p.evaluate(()=>intro.still())
    assert.match(data,/^data:image\/webp/)
    assert.ok(data.length>60000)
    await p.click('#again')
    await p.waitForFunction(()=>intro.time>.3&&intro.time<4)
    await p.evaluate(()=>intro.pause())
    const frames=[]
    for(const t of [1,4.4,6.2,8.4,10.4,15,18.4,21.3]){
      await p.evaluate(t=>intro.seek(t),t)
      const pixels=await sample(p)
      assert.ok(spread(pixels)>12,'cuadro vacío en '+t)
      frames.push(pixels)
    }
    for(let i=1;i<frames.length;i++)assert.ok(frames[i].reduce((s,v,j)=>s+Math.abs(v-frames[i-1][j]),0)/frames[i].length>4,'sin cambios en '+i)
    await p.evaluate(()=>intro.dispose())
    await p.close()
  })(),(async()=>{
    // Con doble clic, sin servidor.
    const p=await open(pathToFileURL(resolve('dist/Intro.html')).href+'?nivel=bajo&final')
    await p.waitForFunction(()=>document.documentElement.dataset.intro==='congelada')
    await p.close()
  })(),(async()=>{
    const p=await open(origin+'/Intro.html?nivel=medio&final',{width:390,height:780})
    await p.waitForFunction(()=>document.documentElement.dataset.intro==='congelada')
    await p.close()
  })()]
  await Promise.all(jobs)
  if(save||video){
    mkdirSync(dir,{recursive:true})
    const p=await open(origin+'/Intro.html',{width:1920,height:1080})
    const shoot=async(t,type='image/jpeg')=>Buffer.from((await p.evaluate(([t,type])=>{intro.seek(t);return document.getElementById('film').toDataURL(type,.92)},[t,type])).split(',')[1],'base64')
    if(save){
      await p.evaluate(()=>intro.encuadrar(.22))
      const list={'01-torre':1.4,'02-misil':4.4,'03-impacto':8.6,'04-caida':10.1,'05-entrada':12.2,'06-tickets':15.2,'07-toma-plomo':17.4,'08-huida':18.9,'09-congelado':23.7}
      for(const [name,t] of Object.entries(list))writeFileSync(dir+'/'+name+'.jpg',await shoot(t))
      await p.evaluate(()=>intro.encuadrar(.22))
      writeFileSync(dir+'/10-fondo-menu.jpg',await shoot(23.7))
      writeFileSync('assets/cine/fondo.webp',await shoot(23.7,'image/webp'))
      writeFileSync('assets/cine/portada.webp',await shoot(0,'image/webp'))
    }
    if(video){
      await p.evaluate(()=>intro.encuadrar(.22))
      const film=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate','30','-vcodec','mjpeg','-i','-','-i','assets/audio/cine/secuencia.mp3','-c:a','aac','-b:a','160k','-c:v','libx264','-vf','scale=1280:-2','-crf','23','-maxrate','2100k','-bufsize','3800k','-preset','medium','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/Intro.mp4'],{stdio:['pipe','ignore','inherit']})
      for(let i=0;i<23*30;i++){
        if(!film.stdin.write(await shoot(i/30)))await once(film.stdin,'drain')
        if(i%90===0)console.log(i+'/690')
      }
      film.stdin.end()
      assert.equal((await once(film,'close'))[0],0)
    }
    await p.close()
  }
  assert.deepEqual(errors,[])
  console.log('intro ok: servidor, carpeta local y pantalla angosta')
}finally{
  await browser.close()
  server.close();server.closeAllConnections()
}
