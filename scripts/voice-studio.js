import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {voiceHistory,snapshot} from './voice-history.js'
import {connectSound,StudioError} from './sound-client.js'
import {clean,direction,render,saveTake} from './sound-clips.js'

export function studio(connect=connectSound,save=saveTake,options={}){
  let client,busy=false,sessionTimer
  const voices=new Map(),history=voiceHistory(options)
  const shutdown=()=>{clearTimeout(sessionTimer);client?.close();client=null}
  function register(v){
    if(!v.voice_id||!v.description)return
    // A stable opaque reference also disambiguates voices with identical descriptions.
    // The salt keeps the former name so that archived takes still match.
    const key=createHash('sha256').update('turno-cero/voz/'+v.voice_id).digest('hex')
    voices.set(key,v)
    return key
  }
  function catalog(){
    return [...voices].map(([key,v])=>({
      key,description:v.description,original:/^Voz original ficticia de locutor deportivo argentino/i.test(v.description)
    })).sort((a,b)=>Number(b.original)-Number(a.original))
  }
  async function action(path,body){
    if(!client||client.closed)client=await connect()
    if(path==='voices'){
      let after
      const known=new Set()
      do{
        const {structuredContent:page}=await client.call('list_voices',{source:'personal',limit:10,...(after?{after}:{})})
        if(!Array.isArray(page?.voices))throw new StudioError('No se pudo obtener la biblioteca privada de Sound.')
        for(const v of page.voices)known.add(register(v))
        after=page.next_after
      }while(after&&known.size<100)
      for(const key of voices.keys())if(!known.has(key))voices.delete(key)
      return {voices:catalog()}
    }
    if(path==='create'){
      if(body.consent!=='save-one-private-voice')throw new StudioError('Se requiere autorización para guardar una voz.')
      const description=clean(body.description,900),script_hint=clean(body.sample,450)
      if(script_hint.split(' ').length<20)throw new StudioError('Usá una oración completa de unas 25 a 30 palabras.')
      const {structuredContent:v}=await client.call('create_voice',{description,script_hint})
      const selected=register({description,voice_id:v?.voice_id})
      if(!selected)throw new StudioError('Antes de guardar otra voz, verificá tu biblioteca. No se confirmó el alta.')
      return {selected,voices:catalog()}
    }
    const voice=voices.get(body.voice)
    if(!voice||body.consent!=='generate')throw new StudioError('Elegí una voz y confirmá la generación.')
    await history.ready()
    const args=direction(body,voice.voice_id)
    const data=snapshot(body,voice)
    const take=await render(client,args,files=>save(files,undefined,history.dir))
    try{
      const entry=await history.add(take,data)
      return {entry,urls:entry.urls,warning:take.warning}
    }catch{
      throw new StudioError('La toma se generó pero no se pudo guardar su ficha. Revisá .voces antes de volver a generar.')
    }
  }

  // This listener is separate from the game. A page served to LAN players
  // cannot submit a job or read the operator's library.
  const server=createServer(async(req,res)=>{
    const host='127.0.0.1:'+req.socket.localPort
    const origin='http://'+host
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Frame-Options','DENY')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Cross-Origin-Resource-Policy','same-origin')
    res.setHeader('Referrer-Policy','same-origin')
    function send(code,body,type='application/json'){
      res.writeHead(code,{'Content-Type':type})
      res.end(type==='application/json'?JSON.stringify(body):body)
    }
    try{
      if(req.headers.host!==host||req.socket.remoteAddress!=='127.0.0.1')return send(403,{})
      if(req.method==='GET'&&['/','/Voces.html'].includes(req.url)){
        return send(200,await readFile(new URL('../dist/Voces.html',import.meta.url)),'text/html; charset=utf-8')
      }
      if(req.method==='GET'&&req.url.startsWith('/sound/take/')){
        await history.ready()
        const clip=history.files.get(req.url)
        if(!clip)return send(404,{})
        if(req.headers['sec-fetch-site']!=='same-origin')return send(403,{})
        const {file,type}=clip
        // Players request byte ranges to determine duration and seek in a take.
        const data=await readFile(file),size=data.length
        res.setHeader('Accept-Ranges','bytes')
        const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'')
        if(range&&(range[1]||range[2])){
          const start=range[1]?Number(range[1]):Math.max(0,size-Number(range[2]))
          const end=range[1]&&range[2]?Math.min(Number(range[2]),size-1):size-1
          if(start>end){
            res.setHeader('Content-Range','bytes */'+size)
            return send(416,{})
          }
          res.setHeader('Content-Range',`bytes ${start}-${end}/${size}`)
          res.setHeader('Content-Length',end-start+1)
          return send(206,data.subarray(start,end+1),type)
        }
        res.setHeader('Content-Length',size)
        return send(200,data,type)
      }
      if(req.method!=='POST'||!['/sound/voices','/sound/create','/sound/render','/sound/history','/sound/recover'].includes(req.url))return send(404,{})
      if(req.headers.origin!==origin||req.headers['content-type']!=='application/json'||req.headers['x-cero-tickets']!=='sound'){
        return send(403,{})
      }
      const chunks=[]
      let size=0
      for await(const chunk of req){
        size+=chunk.length
        if(size>8192)return send(413,{error:'Texto demasiado largo.'})
        chunks.push(chunk)
      }
      const body=JSON.parse(Buffer.concat(chunks).toString())
      // Browsing saved takes needs neither a Sound login nor the generation lock.
      if(req.url==='/sound/history'||req.url==='/sound/recover'){
        await history.ready()
        if(req.url==='/sound/history')return send(200,history.list())
        await history.recover(body)
        return send(200,{ok:true})
      }
      if(busy)return send(409,{error:'Ya hay una operación de Sound en curso en esta PC.'})
      busy=true;clearTimeout(sessionTimer)
      try{send(200,await action(req.url.slice(7),body))}
      finally{busy=false;sessionTimer=setTimeout(shutdown,180000);sessionTimer.unref()}
    }catch(e){
      send(400,{error:e instanceof StudioError?e.message:'No se pudo completar la operación en esta PC. Revisá Codex y la conexión.'})
    }
  })
  server.on('close',shutdown)
  return server
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.VOCES_PORT||8792)
  const server=studio()
  server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'El puerto de voces está ocupado.':e.message);process.exitCode=1})
  server.listen(port,'127.0.0.1',()=>console.log('Cero Tickets · http://127.0.0.1:'+port+'/Voces.html#sound'))
}
