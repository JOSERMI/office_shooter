import {readdirSync} from 'node:fs'
import {open} from 'node:fs/promises'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pipeline} from 'node:stream/promises'

// Local, optional library. Only regular numbered MP3s from 02 onward.
// The list stays small even when the tracks themselves are many MB each.
export function musicLibrary(root=fileURLToPath(new URL('../assets/audio/musica/ut/',import.meta.url))){
  let names=[]
  try{
    names=readdirSync(root,{withFileTypes:true})
      .filter(f=>f.isFile()&&/^(?:0[2-9]|[1-9]\d)-[a-z0-9-]+\.mp3$/.test(f.name))
      .map(f=>f.name).sort()
  }catch(error){
    if(error.code!=='ENOENT')throw error
  }
  const paths=new Map(names.map(name=>['/assets/audio/musica/ut/'+name,join(root,name)]))
  return {paths,script:'window.TicketsTracks='+JSON.stringify(names)+';\n'}
}

function interval(header,size){
  if(!header)return [0,size-1]
  const match=/^bytes=(\d*)-(\d*)$/.exec(header)
  if(!match||(!match[1]&&!match[2]))return null
  const start=match[1]?Number(match[1]):Math.max(0,size-Number(match[2]))
  const end=match[1]&&match[2]?Math.min(size-1,Number(match[2])):size-1
  return start<=end?[start,end]:null
}

// Let the browser seek and loop without buffering the entire file on the host.
export async function streamMedia(req,res,path,type){
  let file
  try{
    file=await open(path,'r')
    const {size}=await file.stat()
    const range=req.headers.range
    const part=interval(range,size)
    if(!part||!size){
      res.writeHead(416,{'Content-Range':'bytes */'+size})
      res.end()
      return
    }
    const [start,end]=part
    res.writeHead(range?206:200,{
      'Content-Type':type,'Content-Length':end-start+1,'Accept-Ranges':'bytes',
      'Cache-Control':'private,max-age=3600','Cross-Origin-Resource-Policy':'same-origin',
      'X-Content-Type-Options':'nosniff',
      ...(range?{'Content-Range':`bytes ${start}-${end}/${size}`}:{})
    })
    if(req.method==='HEAD')res.end()
    else await pipeline(file.createReadStream({start,end,autoClose:false}),res)
  }catch{
    // A client can leave, mute or switch tracks while a range is in flight.
    if(!res.headersSent)res.writeHead(404).end()
    else res.destroy()
  }finally{await file?.close()}
}
