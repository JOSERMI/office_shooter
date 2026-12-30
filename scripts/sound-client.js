// Public Codex app-server protocol over private stdio. No agent turn is
// started. Only Sound's four operations are reachable from the studio.
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'

export class StudioError extends Error {}
const actions=new Set(['list_voices','create_voice','extend_audio','get_audio_result'])
const server='codex_apps'
const interrupted='Se perdió la conexión con Sound. Si ya enviaste la solicitud, revisá tu biblioteca antes de generar otra toma.'

export async function connectSound(){
  const processHost=spawn('codex',['app-server'],{stdio:['pipe','pipe','ignore'],windowsHide:true})
  const replies=new Map()
  let next=0,closed=false
  function close(){
    if(closed)return
    closed=true
    for(const r of replies.values())r.reject(new StudioError(interrupted))
    replies.clear()
    processHost.stdin.end()
    processHost.kill()
  }
  processHost.once('error',close)
  processHost.once('exit',close)
  processHost.stdin.on('error',close)
  const send=body=>processHost.stdin.write(JSON.stringify(body)+'\n')
  createInterface({input:processHost.stdout}).on('line',line=>{
    let msg
    try{msg=JSON.parse(line)}catch{return}
    if(msg.id==null||closed)return
    if(msg.method){
      // No implicit approvals, shell commands or redirects from the browser.
      send({id:msg.id,error:{code:-32601,message:'Interactive requests require the Codex client'}})
      return
    }
    const r=replies.get(msg.id)
    if(!r)return
    replies.delete(msg.id)
    if(msg.error)r.reject(new StudioError('Codex no pudo completar la operación. Revisá la autorización de Sound en Codex.'))
    else r.resolve(msg.result)
  })
  function rpc(method,params){
    if(closed)return Promise.reject(new StudioError(interrupted))
    const id=++next
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(close,method==='mcpServer/tool/call'?16*60000:60000)
      replies.set(id,{
        resolve(value){clearTimeout(timer);resolve(value)},
        reject(error){clearTimeout(timer);reject(error)}
      })
      send({id,method,params})
    })
  }
  try{
    await rpc('initialize',{clientInfo:{name:'cero_tickets_voces',version:'1.0.0',title:'Cero Tickets · Voces'}})
    send({method:'initialized'})
    const {thread}=await rpc('thread/start',{cwd:process.cwd(),sandbox:'read-only',ephemeral:true})
    const {data}=await rpc('mcpServerStatus/list',{threadId:thread.id,serverName:server,
      connectorId:'connector_openai_audiogen',detail:'toolsAndAuthOnly'})
    const tools=data.find(s=>s.name===server)?.tools
    if(!tools?.['sound.list_voices']||!tools['sound.extend_audio']?.inputSchema?.properties?.voice_id){
      throw new StudioError('Falta Sound con voces guardadas. Iniciá sesión en Codex y verificá el complemento.')
    }
    return {
      close,
      get closed(){return closed},
      async call(action,args){
        const tool='sound.'+action
        if(!actions.has(action)||!tools[tool])throw new StudioError('Operación de Sound no disponible.')
        const r=await rpc('mcpServer/tool/call',{threadId:thread.id,server,tool,arguments:args})
        if(!r||r.isError){
          const error=JSON.stringify(r||{})
          if(/moderation|policy|blocked/i.test(error))throw new StudioError('La política de contenido de Sound impidió completar esta solicitud.')
          if(/resource_exhausted|rate.limit/i.test(error))throw new StudioError('Sound está ocupado o alcanzó su límite de uso.')
          throw new StudioError('Sound no confirmó la operación. Consultá tu biblioteca en Codex.')
        }
        return r
      }
    }
  }catch(error){close();throw error}
}
