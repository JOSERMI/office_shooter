import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import {web} from '../src/host.js'
import {once} from 'node:events'
const host=web().listen(0,'127.0.0.1')
await once(host,'listening')
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:448,height:252}})
 const origin='http://127.0.0.1:'+host.address().port
 await page.route(origin+'/',r=>r.fulfill({contentType:'text/html',body:'<canvas></canvas>'}))
 await page.goto(origin)
 const result=await build({stdin:{contents:`
   import {renderer} from './src/render.js'
   const canvas=document.querySelector('canvas'),r=renderer(canvas)
   window.shot=async id=>{
     await r.preload(id)
     r.panorama(id,true)
     return canvas.toDataURL('image/webp',.76)
   }`,resolveDir:process.cwd()},bundle:true,write:false})
 await page.addScriptTag({content:result.outputFiles[0].text})
 mkdirSync('assets/maps',{recursive:true})
 for(const id of [0,1]){
    const url=await page.evaluate(id=>window.shot(id),id)
    const data=Buffer.from(url.split(',')[1],'base64')
    writeFileSync('assets/maps/arena'+id+'.webp',data)
    console.log('WebP',id,data.length)
 }
}finally{host.close();await browser.close()}
