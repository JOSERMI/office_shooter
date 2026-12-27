import {WebSocketServer} from 'ws'
import {VERSION,expandInput} from './protocol.js'

export function transport(server,options,connect) {
  const wss=new WebSocketServer({noServer:true,maxPayload:2048,perMessageDeflate:false})
  server.on('upgrade',(req,socket,head)=>{
    const port=server.address().port
    const scheme=options.tls?'https':'http'
    const allowed=new Set([options.address||'127.0.0.1'])
    if(allowed.has('127.0.0.1'))allowed.add('localhost')
    const valid=[...allowed].some(ip=>{
      const origin=new URL(scheme+'://'+ip+':'+port)
      return origin.host===req.headers.host && origin.origin===req.headers.origin
    })
    if(req.url!=='/play'||!valid||wss.clients.size>=100)
      return socket.destroy()
    wss.handleUpgrade(req,socket,head,ws=>{
      const deadline=setTimeout(()=>ws.close(4002,'Falta versión'),5000)
      ws.once('close',()=>clearTimeout(deadline))
      ws.on('error',()=>ws.terminate())
      let dispatch,allow=100,start=Date.now()
      ws.on('message',(raw,binary)=>{
        const now=Date.now()
        if(now-start>=1000){start=now;allow=100}
        if(binary||--allow<0)return ws.close(4002,'Entrada no válida')
        let m
        try {m=expandInput(JSON.parse(raw))} catch {return ws.close(4002,'JSON inválido')}
        if(typeof m?.type!=='string')return ws.close(4002,'Falta el tipo')
        if(!dispatch) {
          clearTimeout(deadline)
          if(m.type!=='hello'||m.version!==VERSION)return ws.close(4003,'Versión incompatible. Actualizá la página.')
          dispatch=connect(ws,m)
        } else dispatch(m)
      })
    })
  })
  const close=server.close.bind(server)
  server.close=cb=>{
    for(const ws of wss.clients) ws.close(4000,'El servidor se detuvo')
    wss.close()
    return close(cb)
  }
  return wss
}
