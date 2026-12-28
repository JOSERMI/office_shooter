// Run after npm run build. --pair alternates the P16 source and the working
// tree in the same Chrome process using identical GLBs, maps and textures.
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {distribution,report} from './report.js'
import {startHost} from './peers.js'

const pair=process.argv.includes('--pair'),initial=process.argv.includes('--baseline')
const ref='b0cca25'
const root=resolve('.tmp')
mkdirSync(root,{recursive:true})
const manifest=JSON.parse(readFileSync('dist/manifest.json'))
const asset=prefix=>manifest.shared.find(name=>name.startsWith(prefix+'-'))
const src=readFileSync('test/character-scene.js','utf8')
async function bundle(old){
  let dir=process.cwd()
  if(old){
    dir=mkdtempSync(resolve(root,'characters-'))
    const file=resolve(dir,'source.tar')
    execFileSync('git',['archive','-o',file,ref,'src'])
    execFileSync('tar',['-xf',file,'-C',dir])
  }
  const result=await build({stdin:{contents:src,resolveDir:dir},bundle:true,write:false,format:'iife',minify:true})
  return result.outputFiles[0].text
}
const code={current:await bundle(false)}
if(pair)code.p16=await bundle(true)
const errors=[],views=[]
const h=await startHost()
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const key of pair?['p16','current','current','p16']:['current']){
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
    await p.route('**/scene.html',route=>route.fulfill({contentType:'text/html',body:
      `<!DOCTYPE html><html data-portraits="${asset('retratos')}" data-cloth="${asset('tejidos')}"><body style="margin:0;overflow:hidden"><canvas></canvas></body></html>`}))
    await p.goto(h.origin+'/scene.html')
    await p.addScriptTag({content:code[key]})
    const label=initial||key==='p16'?'p16':'p17'
    for(const map of [0,1]){
      const {frames,cpu,triangles,calls,...stats}=await p.evaluate(id=>window.measure(id),map)
      assert.equal(stats.skinned,3)
      assert.equal(stats.width,1280)
      const row={label,map,...stats,fps:1000*frames.length/frames.reduce((a,b)=>a+b),
        frameMS:distribution(frames),submitMS:distribution(cpu),over33:frames.filter(v=>v>33.5).length,
        triangles:distribution(triangles).p50,calls:distribution(calls).p50}
      views.push(row)
      console.log(label,map,row.gpu,row.fps.toFixed(1),'fps','p95',row.frameMS.p95.toFixed(1),'ms',row.triangles,'triangles',row.calls,'draws')
      await p.screenshot({path:resolve(root,'characters-'+label+'-'+map+'.jpg'),quality:90})
    }
    await p.close()
  }
  assert.deepEqual(errors,[])
  const summary=[]
  for(const map of [0,1])for(const label of new Set(views.map(v=>v.label))){
    const group=views.filter(v=>v.map===map&&v.label===label)
    const mean=f=>group.reduce((sum,v)=>sum+f(v),0)/group.length
    summary.push({label,map,fps:1000/mean(v=>1000/v.fps),p95:mean(v=>v.frameMS.p95),
      cpu95:mean(v=>v.submitMS.p95),triangles:mean(v=>v.triangles),calls:mean(v=>v.calls)})
  }
  report(initial?'p17-base':pair?'p17-comparacion':'p17-escena',{reference:ref,engine:browser.version(),
    scene:'5v5 local, nueve actores animados, tres capas, tres GLB cercanos, seis ligeros. Equilibrado fijo a 1280 × 720, sin tráfico de partida.',views,summary,errors})
}finally{await browser.close();h.server.close();h.server.closeAllConnections()}
