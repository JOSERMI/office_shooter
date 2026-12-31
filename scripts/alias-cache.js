import {createHash,randomUUID} from 'node:crypto'
import {readFile,mkdir,writeFile,rename,stat,readdir} from 'node:fs/promises'
import {join} from 'node:path'
import {pronunciation} from '../src/report.js'
import {normalizeName} from '../src/names.js'
import {connectSound,StudioError} from './sound-client.js'
import {render,saveTake} from './sound-clips.js'

// The same fictional voice and direction are used for every name. Bump the
// directory version if either changes. No alias or voice ID in file names.
export function aliasText(name){
  if(!name||normalizeName(name,'')!==name)return ''
  return pronunciation(name).speech.replace(/ +/g,' ').trim()
}
const fingerprint=text=>createHash('sha256').update(text.toLocaleLowerCase('es-AR')).digest('hex')
const exists=path=>stat(path).then(()=>true,e=>{if(e.code!=='ENOENT')throw e;return false})
async function load(path){
  for(const ext of ['mp3','wav']){
    const file=path+'.'+ext
    if(!await exists(file))continue
    const bytes=await readFile(file)
    if(bytes.length>0&&bytes.length<=1024*1024)return {ext,bytes}
    throw Error('Archivo de voz inválido')
  }
}
export function rollCall(text){
  const stride=Math.min(4,Math.max(2,Math.ceil((.8+text.length*.13)*10)/10))
  const transcript=Array.from({length:Math.floor(30/stride)},(_,i)=>({
    text:'¡'+text+'!',start:+(i*stride+.24).toFixed(2),end:+((i+1)*stride-.48).toFixed(2)
  }))
  const args={seconds:30,caption:{language:'es',description:'Tomas breves de estudio en español argentino. Enumerá cada nombre propio con energía de relato deportivo y muy buena dicción. Una sola palabra por turno, siempre igual, con silencio claro entre las tomas. Respetá cada sílaba y cada pausa. Voz sola y seca.'},transcript}
  return {stride,args}
}

// Sound emits stereo PCM16. Export one complete take as a standard WAV.
// Keep both sides of the consonants and refuse silent or cut-off slots.
export function nameCut(wav,seconds){
  if(wav.length<44||wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,16)!=='WAVEfmt '||
    wav.readUInt32LE(16)!==16||wav.readUInt16LE(20)!==1||wav.readUInt16LE(34)!==16||
    wav.toString('ascii',36,40)!=='data')throw Error('Formato PCM no compatible')
  const rate=wav.readUInt32LE(24),channels=wav.readUInt16LE(22)
  if(![1,2].includes(channels)||rate<16000||rate>96000)throw Error('Formato de voz')
  const size=channels*2,n=Math.round(rate*seconds)
  if(wav.length<44+size*n)throw Error('Grabación incompleta')
  let start=n,end=0,peak=0
  for(let i=0;i<n;i++){
    const v=Math.abs(wav.readInt16LE(44+i*size))
    peak=Math.max(peak,v)
    if(v>220){start=Math.min(start,i);end=i}
  }
  if(peak<800||end-start<rate*.09||end>=n-rate*.018)throw Error('Slot incompleto')
  start=Math.max(0,start-Math.round(rate*.055))
  end=Math.min(n,end+Math.round(rate*.095))
  const out=Buffer.concat([wav.subarray(0,44),wav.subarray(44+start*size,44+end*size)])
  out.writeUInt32LE(out.length-8,4)
  out.writeUInt32LE(out.length-44,40)
  return out
}

function speaker(){
  let client,voice,timer
  function close(){clearTimeout(timer);client?.close();client=voice=null}
  async function prepare(){
    clearTimeout(timer)
    if(!client||client.closed){client=await connectSound();voice=null}
    if(!voice){
      let after
      for(let page=0;page<10;page++){
        const {structuredContent:list}=await client.call('list_voices',{source:'personal',limit:10,...(after?{after}:{})})
        voice=list?.voices?.find(v=>/^Voz original ficticia de locutor deportivo argentino/i.test(v.description))?.voice_id
        after=list?.next_after
        if(voice||!after)break
      }
      if(!voice)throw new StudioError('No se encontró el locutor original en Sound.')
    }
  }
  return {close,prepare,async generate(text){
    const {stride,args}=rollCall(text)
    const take=await render(client,{...args,voice_id:voice},files=>saveTake(files,wav=>nameCut(wav,stride)))
    if(take.warning)console.warn('Locutor · '+take.warning)
    return take.audio.mp3||take.audio.wav
  },idle(){timer=setTimeout(close,180000);timer.unref()}}
}

// On a hit, never open Codex or wait for an unrelated recording. Only a
// cache miss enters the single producer. Keep receipts across restarts so a
// lost response can never silently submit another paid job.
export function aliasCache({dir=join('.locutor','original-v2'),source=speaker(),limit=20,warn=console.warn}={}){
  const active=new Map()
  let tail=Promise.resolve(),stopped=false,unavailableUntil=0
  function fallback(error){
    if(!stopped)warn('Locutor · '+(error instanceof StudioError?error.message:'Audio de alias no disponible. Se usan frases grabadas sin el nombre.'))
    return null
  }
  async function produce(text,path){
    if(stopped||Date.now()<unavailableUntil)return null
    const existing=await load(path)
    if(existing)return existing
    const receipt=path+'.sent'
    if(await exists(receipt))return null
    const today=new Date().toISOString().slice(0,10)
    const day=join(dir,today)
    await mkdir(day,{recursive:true,mode:0o700})
    if((await readdir(day)).length>=limit)return null
    try{
      await source.prepare()
      if(stopped)return null
      await writeFile(receipt,today,{flag:'wx',mode:0o600})
      await writeFile(join(day,fingerprint(text)),'',{flag:'wx',mode:0o600})
      const file=await source.generate(text)
      const ext=file.endsWith('.mp3')?'mp3':'wav'
      const bytes=await readFile(file)
      if(!bytes.length||bytes.length>1024*1024)throw Error('Tamaño')
      const tmp=path+'.'+randomUUID()+'.tmp'
      await writeFile(tmp,bytes,{flag:'wx',mode:0o600})
      await rename(tmp,path+'.'+ext)
      return {ext,bytes}
    }catch(error){
      source.close()
      unavailableUntil=Date.now()+60000
      return fallback(error)
    }finally{source.idle?.()}
  }
  function obtain(name,allowNew=true){
    const text=aliasText(name)
    if(!text||stopped)return Promise.resolve(null)
    const key=fingerprint(text),path=join(dir,key)
    if(!allowNew||!limit)return load(path).catch(fallback)
    if(active.has(key))return active.get(key)
    const job=load(path).then(hit=>{
      if(hit)return hit
      if(stopped||active.size>32)return null
      const result=tail.then(()=>produce(text,path)).catch(fallback)
      tail=result.then(()=>{})
      return result
    }).catch(fallback).finally(()=>active.delete(key))
    active.set(key,job)
    return job
  }
  return {obtain,enabled:limit>0,close(){stopped=true;source.close()}}
}
