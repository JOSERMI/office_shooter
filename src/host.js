import {createServer} from 'node:http'
import {createServer as https} from 'node:https'
import {readFileSync} from 'node:fs'
import {readFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {fileURLToPath} from 'node:url'
import {musicLibrary,streamMedia} from './music-library.js'
import {networkInterfaces} from 'node:os'

export function interfaces() {
  return [...new Set(Object.entries(networkInterfaces()).sort(([a],[b])=>{
    const virtual=name=>Number(/vmware|virtual|vEthernet|wsl|host.only|vpn|loopback/i.test(name))
    return virtual(a)-virtual(b)
  }).flatMap(([,addresses])=>addresses)
    .filter(i=>i.family==='IPv4'&&!i.internal).map(i=>i.address))]
}
export function config(args=process.argv.slice(2),env=process.env) {
  const opted=args.includes('--lan'),addresses=interfaces()
  const flag=args.indexOf('--bind')
  const address=opted?(flag<0?addresses[0]:args[flag+1]):'127.0.0.1'
  if(opted&&!addresses.includes(address)) throw Error('Elegí la IPv4 de la oficina con --lan --bind IP. Disponibles: '+addresses.join(', '))
  const port=Number(env.PORT||8787)
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT debe estar entre 1 y 65535')
  if(Boolean(env.TC_CERT)!==Boolean(env.TC_KEY))throw Error('Configurá juntos TC_CERT y TC_KEY')
  const tls=env.TC_CERT?{cert:readFileSync(env.TC_CERT),key:readFileSync(env.TC_KEY)}:null
  if(opted&&!tls&&!args.includes('--lab'))throw Error('LAN requiere TC_CERT y TC_KEY. En una LAN privada aislada usá --lab para HTTP.')
  return {address,port,...(tls?{tls}:{})}
}
export function web(options={}) {
  const manifest=JSON.parse(readFileSync(new URL('../dist/manifest.json',import.meta.url)))
  const routes=new Map()
  const mime={png:'image/png',webp:'image/webp',glb:'model/gltf-binary',html:'text/html',js:'text/javascript',css:'text/css',txt:'text/plain'}
  // Only serve generated files listed in this build. Never expose ZIPs,
  // server config or an arbitrary path under dist.
  for(const file of [...manifest.pages,...manifest.shared,...manifest.rigs,...manifest.cine??[],...manifest.posters??[],manifest.worker,manifest.audio,manifest.notices]){
    if(!/^[\w-]+\.(html|js|css|txt|glb|webp|png)$/.test(file))throw Error('Archivo no válido en manifest')
    const data=readFileSync(new URL('../dist/'+file,import.meta.url))
    const type=file.split('.').at(-1)
    routes.set('/'+file,{data,gzip:gzipSync(data,{level:9}),type:mime[type],page:type==='html'})
  }
  const movie=/^apertura-[a-f0-9]{16}\.mp4$/.test(manifest.movie)?'/'+manifest.movie:null
  const music=musicLibrary(options.musicDir)
  const list=Buffer.from(music.script)
  routes.set('/musica.js',{data:list,gzip:gzipSync(list),type:mime.js,page:true})
  const catalog=Buffer.from(JSON.stringify(Object.fromEntries(manifest.rigs.map(f=>[f.split('-')[0],f]))))
  routes.set('/v4/catalog.json',{data:catalog,gzip:gzipSync(catalog),type:'application/json',page:true})
  routes.set('/',routes.get('/Cero-Tickets.html'))
  const files=new Map()
  const serve=async(req,res)=>{
    const path=req.url.split('?')[0]
    if(['GET','HEAD'].includes(req.method)){
      if(path===movie)return streamMedia(req,res,new URL('../dist'+movie,import.meta.url),'video/mp4')
      if(music.paths.has(path))return streamMedia(req,res,music.paths.get(path),'audio/mpeg')
    }
    // Only an opaque seat identifier can address audio. The cache directory,
    // archive of takes and Sound API are never served over this port.
    const alias=/^\/v4\/alias\/([\w-]{12})\.(wav|mp3)$/.exec(path)
    if(alias&&['GET','HEAD'].includes(req.method)){
      const clip=options.memberAudio?.(alias[1])
      if(!clip||clip.ext!==alias[2]){res.writeHead(404);res.end();return}
      res.writeHead(200,{'Content-Type':clip.ext==='mp3'?'audio/mpeg':'audio/wav',
        'Content-Length':clip.bytes.length,'Cache-Control':'private,no-store',
        'Cross-Origin-Resource-Policy':'same-origin','X-Content-Type-Options':'nosniff'})
      res.end(req.method==='GET'?clip.bytes:undefined)
      return
    }
    if(['GET','HEAD'].includes(req.method)&&/^\/v3\/(baliza[01]\.glb|(?:concrete_floor_worn_02|rusty_metal_06|worn_corrugated_iron)_(?:diff|nor_gl|rough)_1k\.webp)$/.test(path)){
      const model=path.endsWith('.glb')
      try{
        // Parallel joins share a single asynchronous read per allowed path.
        if(!files.has(path))files.set(path,readFile(new URL('../assets/'+(model?'models/':'pbr/')+path.slice(4),import.meta.url)))
        const bytes=await files.get(path)
        res.writeHead(200,{'Content-Type':model?'model/gltf-binary':'image/webp','Cache-Control':'private,max-age=3600','Content-Length':bytes.length})
        res.end(bytes)
      }catch{files.delete(path);res.writeHead(404);res.end()}
      return
    }
    if(!['GET','HEAD'].includes(req.method)||!routes.has(path)) {
      res.writeHead(404);res.end();return
    }
    const file=routes.get(path)
    const zip=/\bgzip\b/.test(req.headers['accept-encoding'])
    res.writeHead(200,{'Content-Type':file.type+(file.type===mime.glb||file.type===mime.webp||file.type===mime.png?'':'; charset=utf-8'),
      'Cache-Control':file.page?'no-store':'private,max-age=31536000,immutable',
      'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',Vary:'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{})})
    res.end(zip?file.gzip:file.data)
  }
  return options.tls?https(options.tls,serve):createServer(serve)
}
export function advanceClock(acc,step){
  const interval=1000/60
  const count=Math.floor((acc+1e-9)/interval)
  for(let i=0;i<count;i++)step(count-i-1)
  return Math.max(0,acc-count*interval)
}
// Schedule the next fixed step against the monotonic clock. Include the
// cost of running the previous step rather than paying for it every tick.
export function clock(step,runtime=globalThis) {
  const now=()=>runtime.performance.now(),interval=1000/60
  let t=now(),acc=0,n=0,timer,poll,closed=false
  const due=()=>interval-acc-(now()-t)
  function arm(){
    if(!closed)timer=runtime.setTimeout(onTimer,Math.max(1,Math.ceil(due())))
  }
  function advance(){
    poll=undefined
    if(closed)return
    const time=now()
    acc+=Math.min(150,time-t);t=time
    acc=advanceClock(acc,remaining=>step(++n,Date.now(),remaining))
    arm()
  }
  function onTimer(){
    // Allow queued input through before recovering a stalled server.
    if(now()-t>50)poll=runtime.setImmediate(advance)
    else advance()
  }
  function stop(){
    closed=true
    runtime.clearTimeout(timer)
    runtime.clearImmediate(poll)
  }
  // A socket can become readable before an overdue timer is dispatched.
  // Batch the entire poll, never run the simulation per packet.
  stop.wake=()=>{
    if(closed||poll!==undefined||due()>0)return
    runtime.clearTimeout(timer)
    poll=runtime.setImmediate(advance)
  }
  arm()
  return stop
}
export function start(factory) {
  const options=config()
  options.nameLimit=Number(process.env.TC_NOMBRES??20)
  if(!Number.isInteger(options.nameLimit)||options.nameLimit<0||options.nameLimit>100)throw Error('TC_NOMBRES debe estar entre 0 y 100')
  console.log(options.nameLimit?'Locutor · Sound para alias nuevos, hasta '+options.nameLimit+' tomas por día en esta PC.':'Locutor · Solo audios locales.')
  // Next to server.js, so it survives an update of dist or assets.
  options.ranking=process.env.TC_RANKING||fileURLToPath(new URL('../ranking/ranking.json',import.meta.url))
  const server=factory(options)
  server.on('error',e=>{
    console.error(e.code==='EADDRINUSE'?'Puerto ocupado. Elegí otro PORT o cerrá el otro host.':e.message)
    process.exitCode=1
    server.close()
  })
  server.listen(options.port,options.address,()=>{
    const base=(options.tls?'https://':'http://')+options.address+':'+options.port+'/'
    console.log('Cero Tickets · Pasale esta dirección a todos  '+base)
    console.log('Hay una sola sala. Quien entra primero la crea, elige cómo se juega y lanza la partida.')
    console.log('Ctrl+C para detener')
  })
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close())
}
