import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {networkInterfaces} from 'node:os'
import {pathToFileURL} from 'node:url'
import {WebSocket, WebSocketServer} from 'ws'
import {Game,input,serialize,DT} from './src/sim.js'
import {maps} from './src/maps.js'

export function lobby() {
  const html=readFileSync(new URL('./dist/Turno-Cero.html',import.meta.url))
  const gzip=gzipSync(html,{level:9})
  const rooms=new Map()
  const server=createServer((req,res)=>{
    if(!['GET','HEAD'].includes(req.method) || req.url.split('?')[0]!=='/') {
      res.writeHead(404); res.end(); return
    }
    const zip=/\bgzip\b/.test(req.headers['accept-encoding'])
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
      'X-Frame-Options':'DENY', Vary:'Accept-Encoding',...(zip?{'Content-Encoding':'gzip'}:{})})
    res.end(zip?gzip:html)
  })
  const wss=new WebSocketServer({noServer:true,maxPayload:512,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    if(req.headers.origin!=='http://'+req.headers.host || !/^\/play\/[01]$/.test(req.url))
      return socket.destroy()
    const map=Number(req.url.at(-1))
    wss.handleUpgrade(req,socket,head,ws=>{
      const room=rooms.get(map)??{game:new Game(map),clients:new Map()}
      const {game,clients}=room
      if(clients.size>=6) return ws.close(4001,'Sala llena')
      rooms.set(map,room)
      const id=game.join('P'+(clients.size+1))
      clients.set(ws,id)
      const player=game.players[id]
      let last=Date.now(), allowance=100, start=last, joined=false, tap=false
      ws.on('message',(raw,binary)=>{
        const now=Date.now()
        if(now-start>=1000) {allowance=100; start=now}
        if(--allowance<0 || binary) return ws.close(4002)
        let data
        try {data=JSON.parse(raw)} catch {return ws.close(4002)}
        if(!joined && typeof data?.name==='string') {
          player.name=data.name.replace(/[^\p{L}\p{N}_ -]/gu,'').trim().slice(0,14)||('P'+(id+1))
          joined=true
        } else if(data==='ping') ws.send('"pong"')
        else {
          player.u=input(data)
          tap ||= !!player.u.fire
          player.u.fire=tap
        }
        last=now
      })
      ws.on('error',()=>ws.terminate())
      ws.on('close',()=>{
        game.leave(id); clients.delete(ws)
        if(!clients.size) rooms.delete(map)
      })
      ws.send(JSON.stringify({id}))
      ws.beforeTick=now=>{
        if(now-last>10000) ws.terminate()
        if(now-last>250) player.u={}
        tap=false
      }
    })
  })
  let clock=performance.now(),acc=0,frame=0
  const timer=setInterval(()=>{
    const now=performance.now()
    acc+=Math.min(.15,(now-clock)/1000)
    clock=now
    while(acc>=DT) {
      acc-=DT; frame++
      for(const {game,clients} of rooms.values()) {
        for(const ws of clients.keys()) ws.beforeTick(Date.now())
        game.tick()
        if(frame%3) continue
        const packet=serialize(game.snapshot())
        for(const ws of clients.keys())
          if(ws.readyState===WebSocket.OPEN && ws.bufferedAmount<8192) ws.send(packet)
      }
    }
  },8)
  server.on('close',()=>{clearInterval(timer); wss.close()})
  return server
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const lan=process.argv.includes('--lan'),port=Number(process.env.PORT||8787)
  lobby().listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    console.log('Turno Cero  ·  http://127.0.0.1:'+port)
    if(lan) for(const net of Object.values(networkInterfaces()).flat()) {
      if(net.internal || net.family!=='IPv4') continue
      maps.forEach((m,i)=>console.log(m.name+'  http://'+net.address+':'+port+'/?lan='+i))
    }
  })
}
