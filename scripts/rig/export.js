import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {mkdirSync,writeFileSync} from 'node:fs'

// Binary glTF without browser globals. The exporter reads its final Blob
// asynchronously and assigns onloadend just after readAsArrayBuffer.
globalThis.FileReader??=class{
  async readAsArrayBuffer(blob){
    this.result=await blob.arrayBuffer()
    this.onloadend()
  }
}
export async function save(name,root,animations=[]){
  for(const clip of animations)for(const track of clip.tracks){
    if(!track.values.every(Number.isFinite)||!track.validate()){
      throw Error([name,clip.name,track.name].join(' / '))
    }
  }
  root.updateMatrixWorld(true)
  const bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations,trs:true,onlyVisible:false})
  mkdirSync('assets/rig',{recursive:true})
  writeFileSync('assets/rig/'+name+'.glb',new Uint8Array(bytes))
  console.log(name,bytes.byteLength,'bytes',animations.length,'clips')
}
export const material=(name,roughness,metalness)=>{
  const m=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness})
  m.name=name
  return m
}
export function tint(geom,code){
  const n=geom.attributes.position.count
  geom.setAttribute('_zone',new T.BufferAttribute(new Uint8Array(n).fill(code),1))
}
