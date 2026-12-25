import {build,transform} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'

const read=f=>readFileSync(f,'utf8')
const result=await build({entryPoints:['src/client.js'],bundle:true,write:false,loader:{'.mp3':'dataurl','.webp':'dataurl'},
  minify:true,format:'iife',target:'es2022',legalComments:'inline'})
const style=(await transform(read('src/style.css'),{loader:'css',minify:true})).code.replace(/url\((\w+\.woff2)\)/g,(_,name)=>
  'url(data:font/woff2;base64,'+readFileSync('assets/'+name).toString('base64')+')')
const licenses=['node_modules/three/LICENSE','assets/OFL.txt','assets/CREDITOS.md'].map(read).join('\n\n')
const page=read('src/index.html')
  .replace('/* styles */',()=>style)
  .replace('/* client */',()=>result.outputFiles[0].text.replaceAll('</script','<\\/script'))
  .replace('<!-- licenses -->',()=>'<pre hidden>'+licenses.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</pre>')
mkdirSync('dist',{recursive:true})
writeFileSync('dist/Turno-Cero.html',page)
console.log('Turno-Cero.html',Buffer.byteLength(page),'bytes /',gzipSync(page,{level:9}).length,'gzip')
