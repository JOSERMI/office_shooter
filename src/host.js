import {createServer} from 'node:http'
import {createServer as https} from 'node:https'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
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
  const port=Number(env.PORT||8787),limit=Number(env.ROOMS||4)
  if(!Number.isInteger(port)||port<1||port>65535)throw Error('PORT debe estar entre 1 y 65535')
  if(!Number.isInteger(limit)||limit<1||limit>16)throw Error('ROOMS debe estar entre 1 y 16')
  if(Boolean(env.TC_CERT)!==Boolean(env.TC_KEY))throw Error('Configurá juntos TC_CERT y TC_KEY')
  const tls=env.TC_CERT?{cert:readFileSync(env.TC_CERT),key:readFileSync(env.TC_KEY)}:null
  if(opted&&!tls&&!args.includes('--lab'))throw Error('LAN requiere TC_CERT y TC_KEY. En una LAN privada aislada usá --lab para HTTP.')
  return {address,port,limit,...(tls?{tls}:{})}
}
export function web(options={}) {
  const page=readFileSync(new URL('../dist/Turno-Cero.html',import.meta.url))
  const gzip=gzipSync(page,{level:9})
  const serve=(req,res)=>{
    const path=req.url.split('?')[0]
    if(['GET','HEAD'].includes(req.method)&&/^\/v3\/(baliza[01]\.glb|(?:concrete_floor_worn_02|rusty_metal_06|worn_corrugated_iron)_(?:diff|nor_gl|rough)_1k\.webp)$/.test(path)){
      const model=path.endsWith('.glb')
      try{
        const bytes=readFileSync(new URL('../assets/'+(model?'models/':'pbr/')+path.slice(4),import.meta.url))
        res.writeHead(200,{'Content-Type':model?'model/gltf-binary':'image/webp','Cache-Control':'private,max-age=3600','Content-Length':bytes.length})
        res.end(bytes)
      }catch{res.writeHead(404);res.end()}
      return
    }
    if(!['GET','HEAD'].includes(req.method)||req.url.split('?')[0]!=='/') {
      res.writeHead(404);res.end();return
    }
    const zip=/\bgzip\b/.test(req.headers['accept-encoding'])
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'X-Frame-Options':'DENY','Referrer-Policy':'no-referrer',Vary:'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{})})
    res.end(zip?gzip:page)
  }
  return options.tls?https(options.tls,serve):createServer(serve)
}
export function advanceClock(acc,step){
  const interval=1000/60
  const count=Math.floor(acc/interval)
  for(let i=0;i<count;i++)step(count-i-1)
  return acc-count*interval
}
export function clock(step) {
  let t=performance.now(),acc=0,n=0
  const timer=setInterval(()=>{
    const now=performance.now()
    acc+=Math.min(150,now-t); t=now
    acc=advanceClock(acc,remaining=>step(++n,Date.now(),remaining))
  },8)
  return ()=>clearInterval(timer)
}
export function start(factory) {
  const options=config()
  const server=factory(options)
  server.on('error',e=>{
    console.error(e.code==='EADDRINUSE'?'Puerto ocupado. Elegí otro PORT o cerrá el otro host.':e.message)
    process.exitCode=1
    server.close()
  })
  server.listen(options.port,options.address,()=>{
    const base=(options.tls?'https://':'http://')+options.address+':'+options.port+'/'
    console.log('Turno Cero · Jugadores  '+base)
    if(server.admin) console.log('Solo anfitrión · No compartir  '+base+'#host='+server.admin)
    console.log('Ctrl+C para detener')
  })
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close())
}
