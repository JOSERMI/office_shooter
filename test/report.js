import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
export function distribution(values) {
  const a=values.slice().sort((a,b)=>a-b)
  return {samples:a.length,p50:a[Math.floor(a.length*.5)],p95:a[Math.floor(a.length*.95)],p99:a[Math.floor(a.length*.99)],max:a.at(-1)}
}
export function report(test,data) {
  mkdirSync('reports',{recursive:true})
  const html=readFileSync('dist/Cero-Tickets.html')
  const version=JSON.parse(readFileSync('package.json')).version
  const summary={version,node:process.version,test,bytes:html.length,gzip:gzipSync(html,{level:9}).length,
    scope:'Local. Medir RTT y GPU reales en las PCs de la oficina.',...data}
  writeFileSync('reports/'+version+'-'+test+'.json',JSON.stringify(summary,(_,v)=>
    typeof v==='number'?Math.round(v*1000)/1000:v,2)+'\n')
}
export async function sampleFrames(page,map) {
  const times=await page.evaluate(()=>new Promise(resolve=>{
    const a=[]
    function collect(t) {
      a.push(t)
      if(t-a[0]>1300)resolve(a)
      else requestAnimationFrame(collect)
    }
    requestAnimationFrame(collect)
  }))
  return {map,viewport:page.viewportSize(),fps:1000*(times.length-1)/(times.at(-1)-times[0]),
    frameMS:distribution(times.slice(1).map((x,i)=>x-times[i]))}
}
