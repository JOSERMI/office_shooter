import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {open,readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {setTimeout as sleep} from 'node:timers/promises'
import {StudioError} from './sound-client.js'

const run=promisify(execFile)
const styles={
  relato:'Excited, fast sports commentary. Build energy toward the final word and articulate both names clearly.',
  epico:'Big dramatic broadcast delivery, deliberate first beat, build to a triumphant finish.',
  seco:'Calm, clipped tactical announcement with precise diction.',
  humor:'Playful, amused delivery, with a wry smile and comic timing.'
}
export function clean(s,max){
  if(typeof s!=='string'||!s.trim()||s.length>max)throw new StudioError('Revisá los campos y la longitud del texto.')
  return s.trim().replace(/\s+/g,' ')
}
export function direction(body,voiceId){
  const text=clean(body.text,500)
  if(!Object.hasOwn(styles,body.style)||typeof body.style!=='string')throw new StudioError('Interpretación inválida.')
  if(/[\[\]]/.test(text))throw new StudioError('Sacá los corchetes del texto. Usá el campo de dirección para las indicaciones.')
  const seconds=body.seconds
  if(!Number.isFinite(seconds)||seconds<2||seconds>60||Math.abs(seconds*10-Math.round(seconds*10))>.0001){
    throw new StudioError('La duración debe estar entre 2 y 60 segundos.')
  }
  const note=body.note?clean(body.note,240):''
  return {
    voice_id:voiceId,seconds,
    caption:{language:'es',description:'Isolated dry close studio speech. '+styles[body.style]+' '+note},
    transcript:[{text,start:.18,end:+(seconds-.36).toFixed(2)}]
  }
}

function receipt(result){
  const meta=result.structuredContent||{}
  const info=result.content?.filter(b=>b.type==='text').map(b=>b.text).join('\n')||''
  return {
    task:meta.task_id||info.match(/Task ID:\s*(\S+)/i)?.[1],
    state:meta.status||info.match(/\b(pending|unknown|failed|blocked|unconfirmed)\b/i)?.[1]?.toLowerCase(),
    wait:Math.min(960000,Math.max(3000,Number(meta.retry_after_seconds||info.match(/(\d+)\s*seconds/i)?.[1]||10)*1000)),
    links:result.content?.filter(b=>b.type==='resource_link')||[]
  }
}

// A status check never starts a new generation. Keep IDs and signed links
// exclusively in memory in this local process.
export async function render(client,args,save){
  const deadline=Date.now()+960000
  let reply=receipt(await client.call('extend_audio',args))
  const task=reply.task
  const files={}
  let checked=false
  while(true){
    if(['failed','blocked','unconfirmed'].includes(reply.state))throw new StudioError('Sound no completó la generación. Revisá el estado en Codex.')
    for(const link of reply.links){
      const ext=link.name?.split('.').pop()
      if(['wav','dat'].includes(ext)&&!files[ext])files[ext]=link
    }
    if(files.wav&&files.dat)break
    if(!task)break
    if(reply.state==='pending'){
      if(Date.now()+reply.wait>=deadline)break
      await sleep(reply.wait)
    }else{
      if(checked)break
      checked=true
    }
    reply=receipt(await client.call('get_audio_result',{task_id:task}))
  }
  if(!files.wav)throw new StudioError('No se pudo obtener el WAV. Consultá el estado de la toma en Sound antes de generar otra.')
  return save(files)
}

async function download(link,path){
  const url=new URL(link._meta?.['openai/downloadUrl'])
  if(url.protocol!=='https:'||!/^sdmnt[a-z0-9]+\.oaiusercontent\.com$/.test(url.host)||url.username||url.password||
     !Number.isSafeInteger(link.size)||link.size<1||link.size>64*1024*1024)throw new Error('Archivo no válido')
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(90000)})
  if(res.status!==200)throw new Error('Descarga')
  let bytes=0
  const file=await open(path,'wx',0o600)
  try{
    for await(const chunk of res.body){
      bytes+=chunk.length
      if(bytes>link.size)throw new Error('Tamaño')
      await file.writeFile(chunk)
    }
    if(bytes!==link.size)throw new Error('Incompleto')
  }finally{await file.close()}
}

export async function saveTake(files,edit,root=join('.tmp','sound-studio')){
  const key=randomUUID()
  const dir=join(root,key)
  await mkdir(dir,{recursive:true,mode:0o700})
  const base=join(dir,'original')
  const warnings=[]
  try{
    await download(files.wav,base+'.wav')
    const bytes=await readFile(base+'.wav')
    if(bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WAVE')throw new Error('Formato')
  }catch{throw new StudioError('Sound respondió pero la descarga del audio no se pudo verificar. Revisá tu biblioteca.')}
  try{await download(files.dat,base+'.dat')}catch{warnings.push('No se pudo guardar el archivo de continuación.')}
  const audio={wav:base+'.wav'}
  if(edit){
    const data=edit(await readFile(audio.wav))
    audio.wav=join(dir,'corte.wav')
    await writeFile(audio.wav,data,{flag:'wx',mode:0o600})
  }
  try{
    const mp3=join(dir,'locutor.mp3')
    await run('ffmpeg',['-v','error','-n','-i',audio.wav,'-codec:a','libmp3lame','-q:a','2',mp3],{windowsHide:true,timeout:30000})
    audio.mp3=mp3
  }catch{warnings.push('MP3 no disponible. El WAV se guardó correctamente.')}
  return {key,audio,warning:warnings.join(' ')}
}
