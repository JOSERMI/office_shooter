import {existsSync,readdirSync,statSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {open} from 'node:fs/promises'
import {dirname,join,relative,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
import {pipeline} from 'node:stream/promises'

const menuFile='02-unreal-tournament-menu.mp3'
const folder='assets/audio/musica/ut'

// Ignored music stays in the main checkout. A linked worktree can use it
// without copying the MP3s. Standalone builds never need Git.
function defaultMusicDir(){
  const project=fileURLToPath(new URL('../',import.meta.url))
  const local=join(project,folder)
  if(existsSync(local)||!statSync(join(project,'.git'),{throwIfNoEntry:false})?.isFile())return local
  try{
    const common=execFileSync('git',['rev-parse','--path-format=absolute','--git-common-dir'],
      {cwd:project,encoding:'utf8',windowsHide:true,stdio:['ignore','pipe','ignore']}).trim()
    return join(dirname(common),folder)
  }catch{return local}
}

const defaultRoot=defaultMusicDir()
export function musicLibrary(root=defaultRoot){
  let names=[]
  try{
    names=readdirSync(root,{withFileTypes:true})
      .filter(f=>f.isFile()&&/\.mp3$/i.test(f.name))
      .map(f=>f.name).sort()
  }catch(error){
    if(error.code!=='ENOENT')throw error
  }
  const paths=new Map(names.map(name=>['/'+folder+'/'+encodeURIComponent(name),join(root,name)]))
  const menu=names.find(name=>name.toLowerCase()===menuFile)||''
  const tracks=names.filter(name=>name.toLowerCase()!==menuFile)
  const script='window.TicketsMenuTrack='+JSON.stringify(menu)+';\nwindow.TicketsTracks='+JSON.stringify(tracks)+';\n'
  return {paths,script}
}

// Opening the build directly has no server to map /assets to the checkout.
export function localMusicScript(dist){
  const base=relative(dist,defaultRoot).split(sep).map(encodeURIComponent).join('/')+'/'
  return musicLibrary().script+'window.TicketsLocalMusic='+JSON.stringify(base)+';\n'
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
