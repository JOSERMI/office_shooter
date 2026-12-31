import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {arms,KNIFE} from './arsenal.js'
import {knifeModel} from './knife.js'
import {gloves} from './models.js'
import {animateGuard} from './guard.js'
import {animatedArm} from './weapon-rig.js'
import {fitCostume} from './costumes.js'
import {textiles} from './textiles.js'
import {dress} from './outfitting.js'

async function offline(){
  // Local file URLs cannot fetch GLBs in Chrome. The sibling script contains
  // exactly the same gzipped binary files, and is never requested on LAN.
  const script=document.createElement('script')
  script.src=document.documentElement.dataset.localModels
  await new Promise((ok,fail)=>{
    script.onload=ok;script.onerror=fail;document.head.append(script)
  })
  const files=window.TicketsGLB
  delete window.TicketsGLB
  script.remove()
  return async name=>{
    const data=Uint8Array.from(atob(files[name]),c=>c.charCodeAt(0))
    const stream=new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Response(stream).arrayBuffer()
  }
}
async function online(){
  const catalog=await fetch('/v4/catalog.json')
  if(!catalog.ok)throw Error('Catálogo GLB')
  const files=await catalog.json()
  return async name=>{
    if(!files[name]?.startsWith(name+'-')||!files[name].endsWith('.glb'))throw Error('Modelo ausente: '+name)
    const res=await fetch('/'+files[name])
    if(!res.ok)throw Error(name)
    return res.arrayBuffer()
  }
}
let pending
export function collection(){
  return pending??=load()
}
async function load(){
  const layers=textiles()
  const reader=await (location.protocol==='file:'?offline():online())
  const names=['guardia',...arms.map(w=>w.name.toLowerCase())]
  const loader=new GLTFLoader()
  const [guard,...guns]=await Promise.all(names.map(async name=>{
    const model=await loader.parseAsync(await reader(name),'')
    if(!model.scene.getObjectByName(name==='guardia'?'Socket':'Muzzle')||!model.animations.length)throw Error(name)
    return model
  }))
  const tailor=await layers
  function weapon(id=2,glove=0,paint=0,first=true){
    if(id===KNIFE)return knifeModel(gloves[glove],paint,first)
    return dress(animatedArm(guns[id],id,first),{glove,paint})
  }
  function soldier(team,style=0,glove=0){
    const actor=dress(animateGuard(guard),{team,style,glove})
    fitCostume(actor,team,style)
    tailor?.(actor,style,glove)
    const move=actor.advance
    let arm,key=-1
    actor.userData={team,style,glove}
    actor.equip=(id=2,paint=0)=>{
      if(key===id*3+paint)return
      arm?.removeFromParent()
      arm=weapon(id,glove,paint,false)
      actor.socket.add(arm)
      key=id*3+paint
    }
    actor.advance=(p,dt,using,dead)=>{
      if(!dead)arm.animate(p,dt)
      return move(p,dt,using,dead)
    }
    actor.muzzle=point=>actor.worldToLocal(arm.tip.getWorldPosition(point))
    actor.detail=()=>{}
    return actor
  }
  return {weapon,soldier}
}
