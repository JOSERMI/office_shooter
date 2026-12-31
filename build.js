import {build,transform} from 'esbuild'
import {mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {weave} from './scripts/rig/weave.js'
import {localMusicScript} from './src/music-library.js'
import {arms} from './src/arsenal.js'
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
    loader:{'.mp3':'dataurl','.webp':'dataurl','.svg':'dataurl'},minify:true,format:'iife',
    target:'es2022',legalComments:'inline',...options})
  if(result.warnings.length)throw Error(result.warnings[0].text)
  return asset(base,'js',result.outputFiles[0].contents)
}
const motor=await bundle('engine','motor',{globalName:'TicketsMotor'})
const worker=await bundle('worker','red')
const audio=await bundle('samples','audio',{globalName:'TicketsAudio'})
const shared={plugins:[{
  name:'motor-compartido',
  setup(b){
    b.onResolve({filter:/^three(\/|$)/},()=>({path:'motor',namespace:'local'}))
    b.onLoad({filter:/.*/,namespace:'local'},()=>({
      contents:'export const {'+Object.keys(engine).join(',')+'}=TicketsMotor'
    }))
  }
}]}
const game=await bundle('client','juego',shared)
// Va dentro de la página: un módulo suelto no carga desde una carpeta.
const film=await bundle('cine/pagina','intro',{...shared,format:'esm'})
const filmCode=readFileSync('dist/'+film,'utf8')
unlinkSync('dist/'+film)
const doom=asset('doom','png',readFileSync('assets/doom-p16.png'))
const icons=asset('iconos','webp',readFileSync('assets/retratos-p14.webp'))
const faces=readFileSync('assets/retratos-p15.webp')
const portraits=asset('retratos','webp',faces)
const fabric=readFileSync('assets/tejidos-p16.webp')
const cloth=asset('tejidos','webp',fabric)
const localFaces=asset('rostros','js','window.TicketsFaces='+JSON.stringify([faces,fabric].map(bytes=>'data:image/webp;base64,'+bytes.toString('base64'))))
const posters=['portada','fondo'].map(name=>asset(name,'webp',readFileSync('assets/cine/'+name+'.webp')))
const movie=asset('apertura','mp4',readFileSync('capturas/p24/Intro.mp4'))
const style=(await transform(read('src/style.css')+'\n'+read('src/cine/estreno.css'),{loader:'css',minify:true})).code
  .replaceAll('portada.webp',posters[0]).replaceAll('fondo.webp',posters[1])
  .replaceAll('retratos-p14.webp',icons)
  .replaceAll('doom-p16.png',doom)
  .replace(/url\((\w+\.woff2)\)/g,(_,name)=>
    'url(data:font/woff2;base64,'+readFileSync('assets/'+name).toString('base64')+')')
const css=asset('estilos','css',style)
const licenses=['node_modules/three/LICENSE','assets/OFL.txt','assets/CREDITOS.md'].map(read).join('\n\n')
const notices=asset('creditos','txt',licenses)
const rigs=[],local={}
for(const name of ['guardia',...arms.map(a=>a.name.toLowerCase())]){
  const bytes=readFileSync('assets/rig/'+name+'.glb')
  rigs.push(asset(name,'glb',bytes))
  local[name]=gzipSync(bytes,{level:9}).toString('base64')
}
// Modelos de la intro: fuera de los del combate, que se piden siempre.
const cast={},packed={}
for(const name of ['jefe','dev','valentina','camila','renata','logo']){
  const bytes=readFileSync('assets/cine/'+name+'.glb')
  cast[name]=asset(name,'glb',bytes)
  packed[name]=gzipSync(bytes,{level:9}).toString('base64')
}
const cineLocal=asset('intro-local','js','window.TicketsCine='+JSON.stringify(packed))
const textiles=asset('uniformes','js','window.TicketsTextiles='+JSON.stringify(await weave()))
const offline=asset('offline','js','window.TicketsGLB='+JSON.stringify(local))
// file:// has no catalog endpoint. The LAN host builds its own list on startup.
writeFileSync('dist/musica.js',localMusicScript('dist'))
const page=read('src/index.html')
  .replace('{{movie}}',movie)
  .replace('{{version}}',JSON.parse(read('package.json')).version)
  .replace('<style>/* styles */</style>','<link rel="stylesheet" href="'+css+'">')
  .replace('<script>/* client */</script>','<script src="'+motor+'"></script>\n<script src="musica.js"></script>\n<script src="'+game+'"></script>')
  .replace('<!-- licenses -->','<a hidden href="'+notices+'">Licencias</a>')
  .replace('<html lang="es">','<html lang="es" data-textiles="'+textiles+'" data-net-script="'+worker+'" data-cloth="'+cloth+'" data-portraits="'+portraits+'" data-local-faces="'+localFaces+'" data-local-models="'+offline+'" data-audio="'+audio+'">')
const pages=['Cero-Tickets.html','LAN.html']
writeFileSync('dist/'+pages[0],page)
writeFileSync('dist/'+pages[1],page.replace('<html ','<html data-lan="1" ').replace('FPS táctico</title>','LAN</title>'))
// La vista 3D independiente permite exportar la misma escena sin cargarla en la partida.
const introStyle=(await transform(read('src/cine/intro.css'),{loader:'css',minify:true})).code
  .replace(/url\((\w+\.woff2)\)/g,(_,name)=>'url(data:font/woff2;base64,'+readFileSync('assets/'+name).toString('base64')+')')
pages.push('Intro.html')
writeFileSync('dist/Intro.html',read('src/cine/intro.html')
  .replace('/* estilos */',()=>introStyle)
  .replace('<script>/* motor */</script>',()=>'<script src="'+motor+'"></script>\n<script type="module">'+filmCode.replaceAll('</script','<\\/script')+'</script>\n<a hidden href="'+notices+'">Licencias</a>')
  .replace('<html lang="es">',()=>'<html lang="es" data-textiles="'+textiles+'" data-cloth="'+cloth+'" data-portraits="'+portraits+'" data-local-faces="'+localFaces+'" data-local-models="'+offline+'" data-audio="'+audio+'" data-cine=\''+JSON.stringify(cast)+'\' data-cine-local="'+cineLocal+'">'))
// A single portable document for browser speech and the optional local Sound studio.
// Include the font license even when the file is copied out of the ZIP.
const labStyle=read('src/voces.css').replace('../assets/titulos.woff2',
  'data:font/woff2;base64,'+readFileSync('assets/titulos.woff2').toString('base64'))
const lab=read('src/voces.html')
  .replace('<link rel="stylesheet" href="voces.css">',()=>'<style>'+labStyle+'</style>')
  .replace('<script src="voces.js"></script>',()=>'<script>'+read('src/voces.js')+'</script>')
  .replace('<script src="voces-sound.js"></script>',()=>'<script>'+read('src/voces-sound.js')+'</script>')
  .replace(/\.\.\/assets\/audio\/locutor\/(demo|seco|futbol)\.mp3/g,(_,key)=>
    'data:audio/mpeg;base64,'+readFileSync('assets/audio/locutor/'+key+'.mp3').toString('base64'))
  .replace('</body>',()=>'<!-- Barlow · '+read('assets/OFL.txt')+' -->\n</body>')
pages.push('Voces.html')
writeFileSync('dist/Voces.html',lab)
const manifest={pages,shared:[motor,game,css,portraits,cloth,icons,doom,textiles],audio,notices,rigs,offline,localFaces,worker,posters,movie,cine:Object.values(cast),cineLocal}
writeFileSync('dist/manifest.json',JSON.stringify(manifest,null,2)+'\n')
for(const file of Object.values(manifest).flat())console.log(file,readFileSync('dist/'+file).length,'bytes')
