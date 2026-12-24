import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three'
export const url=name=>'/v3/'+name
export function detailCache(loader){
  const pending=new Map()
  return id=>{
    if(!pending.has(id))pending.set(id,Promise.resolve().then(()=>loader(id)).catch(()=>null))
    return pending.get(id)
  }
}
const model=new GLTFLoader()
export const loadModel=detailCache(async id=>(await model.loadAsync(url('baliza'+id+'.glb'))).scene)
const textures=new T.TextureLoader()
export const surface=detailCache(async name=>{
 const maps=await Promise.all(['diff','nor_gl','rough'].map(async channel=>{
   const map=await textures.loadAsync(url(name+'_'+channel+'_1k.webp'))
   if(channel==='diff')map.colorSpace=T.SRGBColorSpace
   map.wrapS=map.wrapT=T.RepeatWrapping
   return map
 }))
 return {map:maps[0],normalMap:maps[1],roughnessMap:maps[2]}
})
