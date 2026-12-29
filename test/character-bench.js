// After npm run build, --p18 --pair alternates the P17 and working versions.
// Each side uses its own GLBs in the same browser with identical textures.
// --textiles --pair measures the same nine animated players on main and here.
// --p22 --pair compares both sets of maps with the same P21 materials.
// Add --cast for the roster, --high for all nine GLBs (fixed high preset).
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,mkdtempSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {distribution,report} from './report.js'
import {startHost} from './peers.js'

const pair=process.argv.includes('--pair'),initial=process.argv.includes('--baseline')
const expanded=process.argv.includes('--p22')
const textiles=expanded||process.argv.includes('--textiles')
const high=textiles&&process.argv.includes('--high'),cast=textiles&&process.argv.includes('--cast')
const next=process.argv.includes('--p18')
const ref=expanded?'96c7ce2':textiles?'8f17aaf':next?'4212d1c':'fb813b3'
const labelOld=expanded?'p21':textiles?'main':next?'p17':'p16'
const labelNew=textiles?(expanded?'p22-':'p21-')+(cast?'elenco':'topo')+(high?'-alto':''):next?'p18':'p17'
let previous
if(next||textiles){
  for(const file of ['assets/retratos-p14.webp','assets/doom-p16.png']){
    assert.deepEqual(readFileSync(file),execFileSync('git',['show',ref+':'+file],{maxBuffer:4194304}))
  }
}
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
    execFileSync('git',['archive','-o',file,ref,'src','assets/rig'])
    execFileSync('tar',['-xf',file,'-C',dir])
    previous=dir
  }
  const result=await build({stdin:{contents:src,resolveDir:dir},bundle:true,write:false,format:'iife',minify:true})
  return result.outputFiles[0].text
}
const code={current:await bundle(false)}
if(pair)code.old=await bundle(true)
const errors=[],views=[]
const h=await startHost()
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  for(const key of pair?['old','current','current','old']:['current']){
    const p=await browser.newPage({viewport:{width:1280,height:720}})
    p.on('pageerror',e=>errors.push(e.message))
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
    await p.route('**/scene.html',route=>route.fulfill({contentType:'text/html',body:
      `<!DOCTYPE html><html data-textiles="${expanded||key==='current'?asset('uniformes')||'':''}" data-portraits="${asset('retratos')}" data-cloth="${asset('tejidos')}"><body style="margin:0;overflow:hidden"><canvas></canvas></body></html>`}))
    // The shared catalog supplies the request paths, not the file contents.
    const loaded=new Set()
    for(const path of manifest.rigs){
      const name=path.split('-')[0]+'.glb'
      const bytes=readFileSync(resolve(key==='old'?previous:process.cwd(),'assets/rig',name))
      if(key==='current')assert.deepEqual(bytes,readFileSync('dist/'+path),'rebuild '+path)
      await p.route('**/'+path,route=>{
        loaded.add(name)
        return route.fulfill({contentType:'model/gltf-binary',body:bytes})
      })
    }
    await p.goto(h.origin+'/scene.html')
    await p.evaluate(opts=>{window.trial=opts},{textiles,high,cast})
    await p.addScriptTag({content:code[key]})
    const label=initial||key==='old'?labelOld:labelNew
    for(const map of [0,1]){
      const {frames,cpu,triangles,calls,...stats}=await p.evaluate(id=>window.measure(id),map)
      assert.equal(loaded.size,6)
      assert.equal(stats.skinned,high?9:3)
      if(textiles&&(expanded||key==='current'))assert.equal(await p.getAttribute('html','data-uniform'),'ready')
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
  // The new perimeter adds static geometry. Only a materials-only comparison
  // can require an identical number of triangles and draws.
  if(textiles&&!expanded&&pair)for(const map of [0,1]){
    const [base,current]=summary.filter(r=>r.map===map)
    for(const key of ['triangles','calls'])assert.equal(current[key],base[key])
  }
  const detail=high?'9 GLB en Alto':'3 GLB y 6 ligeros en Equilibrado'
  const scene=textiles?
    '5v5 local, 9 actores animados, '+detail+', '+(cast?'elenco mixto':'El Topo')+', 1280 × 720, sin tráfico de partida.':
    '5v5 local, nueve actores animados, tres capas, tres GLB cercanos, seis ligeros. Equilibrado fijo a 1280 × 720, sin tráfico de partida.'
  report(labelNew+(initial?'-base':pair?'-comparacion':'-escena'),{reference:ref,engine:browser.version(),
    scene,views,summary,errors})
}finally{await browser.close();h.server.close();h.server.closeAllConnections()}
