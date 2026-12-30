import {constants} from 'node:fs'
import {copyFile,lstat,mkdir,readFile,readdir,rename,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {clean,direction} from './sound-clips.js'
import {StudioError} from './sound-client.js'

const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const formats={wav:'original.wav',mp3:'locutor.mp3'}
const styles={relato:'Relato deportivo',epico:'Épica',seco:'Táctica',humor:'Con humor'}
const info=async path=>{
  try{return await lstat(path)}catch(e){if(e.code!=='ENOENT')throw e}
}

export function snapshot(body,voice){
  const description=voice.description
  const label=/^Voz original ficticia de locutor deportivo argentino/i.test(description)?'Locutor argentino · Cero Tickets':
    // Library voices keep the former name of the game in their description.
    ['Comando seco','Relator de fútbol'].filter(s=>description.startsWith(s+' · ')).map(s=>s+' · Cero Tickets')[0]||description.slice(0,65)
  return {text:body.text.trim(),settings:{
    voice:body.voice,label,description,style:body.style,interpretation:styles[body.style],
    seconds:body.seconds,automatic:typeof body.automatic==='boolean'?body.automatic:null,note:body.note?.trim()||''
  }}
}

// One directory per take. Paths and download links always come from the
// server's fixed names, never from a browser or from a persisted JSON path.
export function voiceHistory({dir=resolve('.voces'),legacy=resolve('.tmp','sound-studio')}={}){
  const records=new Map(),files=new Map()
  const metadata=key=>join(dir,key,'toma.json')
  async function write(key,record){
    const tmp=join(dir,key,randomUUID()+'.tmp')
    await writeFile(tmp,JSON.stringify(record,null,2)+'\n',{flag:'wx',mode:0o600})
    await rename(tmp,metadata(key))
  }
  async function register(key,record){
    const urls={}
    for(const [ext,name] of Object.entries(formats)){
      const file=join(dir,key,name)
      const stat=await info(file)
      if(!stat?.isFile()||!stat.size)continue
      const url='/sound/take/'+key+'.'+ext
      files.set(url,{file,type:ext==='wav'?'audio/wav':'audio/mpeg'})
      urls[ext]=url
    }
    if(!urls.wav&&!urls.mp3)return
    const {createdAt,text,settings}=record
    const entry={key,createdAt,text,settings,urls}
    records.set(key,entry)
    return entry
  }
  async function directories(root){
    if(!root||!(await info(root))?.isDirectory())return []
    return (await readdir(root,{withFileTypes:true})).filter(d=>d.isDirectory()&&uuid.test(d.name)).map(d=>d.name)
  }
  async function add(take,details,createdAt=new Date().toISOString()){
    const {key,audio}=take
    if(!uuid.test(key)||!audio.wav)throw Error('Toma no válida')
    const target=join(dir,key)
    await mkdir(target,{recursive:true,mode:0o700})
    if(!(await info(target))?.isDirectory())throw Error('Directorio no válido')
    for(const [ext,name] of Object.entries(formats)){
      const dest=join(target,name)
      if(audio[ext]&&resolve(audio[ext])!==resolve(dest)){
        await copyFile(audio[ext],dest,constants.COPYFILE_EXCL)
      }
    }
    const record={createdAt,...details}
    await write(key,record)
    return register(key,record)
  }
  let skipped=0
  async function open(){
    await mkdir(dir,{recursive:true,mode:0o700})
    for(const key of await directories(dir)){
      try{
        const entry=await info(metadata(key))
        if(!entry?.isFile())continue
        const record=JSON.parse(await readFile(metadata(key),'utf8'))
        const s=record.settings
        if(!Number.isFinite(Date.parse(record.createdAt))||typeof record.text!=='string'||
          (s!==null&&(!s||typeof s.label!=='string'||!Number.isFinite(s.seconds))))throw Error('Ficha inválida')
        if(!await register(key,record))skipped++
      }catch{skipped++}
    }
    // The old studio and the alias worker shared temporary space. Exclude
    // the worker's cuts. Never serve private continuation files.
    for(const key of await directories(legacy)){
      if(records.has(key))continue
      try{
        const from=join(legacy,key)
        if(await info(join(dir,key))||await info(join(from,'corte.wav')))continue
        const wav=join(from,formats.wav),mp3=join(from,formats.mp3)
        const source=await info(wav)
        if(!source?.isFile()||source.size<44)continue
        const audio={wav}
        if((await info(mp3))?.isFile())audio.mp3=mp3
        await add({key,audio},{text:'',settings:null},source.mtime.toISOString())
      }catch{skipped++}
    }
  }
  let opening
  const ready=()=>opening??=open()
  const importing=new Set()
  async function recover({key,text,settings}){
    const entry=records.get(key)
    if(!entry)throw new StudioError('No se encontró el audio de la pestaña anterior.')
    if(entry.settings||importing.has(key))return
    // A legacy tab can fill an empty record once, never replace a recording
    // or choose a file. Resolve its voice by description on the next login.
    const body={text,style:settings?.style,note:settings?.note,seconds:settings?.seconds,automatic:settings?.automatic}
    direction(body)
    const data=snapshot(body,{description:clean(settings.description,4096)})
    importing.add(key)
    try{
      await write(key,{createdAt:entry.createdAt,...data})
      Object.assign(entry,data)
    }finally{importing.delete(key)}
  }
  function list(){
    const entries=[...records.values()].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.key.localeCompare(b.key))
    return {entries,skipped}
  }
  return {dir,files,ready,add,recover,list}
}
