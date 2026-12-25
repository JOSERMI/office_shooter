import {build,transform} from 'esbuild'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import * as engine from './src/engine.js'

const read=f=>readFileSync(f,'utf8')
mkdirSync('dist',{recursive:true})
function asset(base,ext,bytes){
  const key=createHash('sha256').update(bytes).digest('hex').slice(0,16)
  const filename=base+'-'+key+'.'+ext
  writeFileSync('dist/'+filename,bytes)
  return filename
}
// Classic scripts work both on the LAN and from a local folder (file://).
// Only the motor contains Three and its addons. Do not embed it per screen.
async function bundle(entry,base,options={}){
  const result=await build({entryPoints:['src/'+entry+'.js'],bundle:true,write:false,
    loader:{'.mp3':'dataurl','.webp':'dataurl'},minify:true,format:'iife',
    target:'es2022',legalComments:'inline',...options})
  if(result.warnings.length)throw Error(result.warnings[0].text)
  return asset(base,'js',result.outputFiles[0].contents)
}
const motor=await bundle('engine','motor',{globalName:'TurnoMotor'})
const audio=await bundle('samples','audio',{globalName:'TurnoAudio'})
const game=await bundle('client','juego',{plugins:[{
  name:'motor-compartido',
  setup(b){
    b.onResolve({filter:/^three(\/|$)/},()=>({path:'motor',namespace:'local'}))
    b.onLoad({filter:/.*/,namespace:'local'},()=>({
      contents:'export const {'+Object.keys(engine).join(',')+'}=TurnoMotor'
    }))
  }
}]})
const style=(await transform(read('src/style.css'),{loader:'css',minify:true})).code
  .replace(/url\((\w+\.woff2)\)/g,(_,name)=>
    'url(data:font/woff2;base64,'+readFileSync('assets/'+name).toString('base64')+')')
const css=asset('estilos','css',style)
const licenses=['node_modules/three/LICENSE','assets/OFL.txt','assets/CREDITOS.md'].map(read).join('\n\n')
const notices=asset('creditos','txt',licenses)
const page=read('src/index.html')
  .replace('<style>/* styles */</style>','<link rel="stylesheet" href="'+css+'">')
  .replace('<script>/* client */</script>','<script src="'+motor+'"></script>\n<script src="'+game+'"></script>')
  .replace('<!-- licenses -->','<a hidden href="'+notices+'">Licencias</a>')
  .replace('<html lang="es">','<html lang="es" data-audio="'+audio+'">')
const pages=['Turno-Cero.html','LAN.html']
writeFileSync('dist/'+pages[0],page)
writeFileSync('dist/'+pages[1],page.replace('<html ','<html data-lan="1" ').replace('FPS táctico</title>','LAN</title>'))
const manifest={pages,shared:[motor,game,css],audio,notices}
writeFileSync('dist/manifest.json',JSON.stringify(manifest,null,2)+'\n')
for(const file of Object.values(manifest).flat())console.log(file,readFileSync('dist/'+file).length,'bytes')
