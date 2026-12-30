import {readFileSync,writeFileSync,renameSync,mkdirSync} from 'node:fs'
import {dirname} from 'node:path'

const key=name=>name.normalize('NFC').toLocaleLowerCase('es')
const whole=n=>Number.isSafeInteger(n)&&n>=0
const better=(a,b)=>b.kills-a.kills||a.deaths-b.deaths||a.name.localeCompare(b.name,'es')
function add(map,name,kills,deaths,last){
  const id=key(name),row=map.get(id)??{name,kills:0,deaths:0,last}
  row.kills+=kills;row.deaths+=deaths
  if(last>=row.last)Object.assign(row,{name,last})
  map.set(id,row)
}
function parse(text){
  const map=new Map()
  for(const p of JSON.parse(text).players){
    if(typeof p.name!=='string'||!p.name||!whole(p.kills)||!whole(p.deaths))throw Error('Fila inválida')
    add(map,p.name,p.kills,p.deaths,whole(p.last)?p.last:0)
  }
  return map
}

// All-time kills and deaths between people, by name. The name is the only
// identity: whoever plays as Tano adds to Tano. Without a file it lasts as
// long as the server.
export function ranking(file,{every=15000,limit=5000,warn=console.warn}={}){
  // Only what is not on disk yet. Two servers in the same folder both add up.
  let pending=new Map(),timer,sorted
  function read(){
    let text
    try{text=readFileSync(file,'utf8')}
    catch(e){if(e.code==='ENOENT')return new Map();throw e}
    try{return parse(text)}
    catch(e){
      // It may still be worth rescuing by hand. Never write over it.
      const copy=file+'.'+Date.now()+'.ilegible'
      renameSync(file,copy)
      warn('Ranking ilegible, empieza de cero. El anterior quedó en '+copy)
      return new Map()
    }
  }
  function merge(map){
    for(const p of pending.values())add(map,p.name,p.kills,p.deaths,p.last)
    if(map.size<=limit)return map
    // Names are free to invent. Past the limit the least played ones go.
    const keep=[...map.values()].sort((a,b)=>better(a,b)||b.last-a.last).slice(0,limit)
    return new Map(keep.map(p=>[key(p.name),p]))
  }
  let rows=new Map()
  if(file)try{rows=read()}catch(e){warn('No se pudo leer el ranking',e.message)}
  function save(){
    clearTimeout(timer);timer=undefined
    if(!file||!pending.size)return
    try{
      const map=merge(read()),next=file+'.'+process.pid+'.tmp'
      mkdirSync(dirname(file),{recursive:true})
      writeFileSync(next,JSON.stringify({version:1,players:[...map.values()].sort(better)},null,1)+'\n')
      renameSync(next,file)
      rows=map;sorted=null;pending=new Map()
    }catch(e){
      // Everything stays pending for the next attempt.
      warn('No se pudo guardar el ranking',e.message)
    }
  }
  const order=()=>sorted??=[...rows.values()].sort(better)
  const row=(p,i)=>({place:i+1,name:p.name,kills:p.kills,deaths:p.deaths})
  return {
    count(killer,victim,now=Date.now()){
      for(const map of file?[rows,pending]:[rows]){
        add(map,killer,1,0,now)
        add(map,victim,0,1,now)
      }
      sorted=null
      if(file&&!timer){timer=setTimeout(save,every);timer.unref()}
    },
    top:n=>order().slice(0,n).map(row),
    of(name){
      const p=rows.get(key(name))
      return p?row(p,order().indexOf(p)):null
    },
    save
  }
}
