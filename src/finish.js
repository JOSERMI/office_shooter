import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {pavement} from './scenery.js'
import {surface} from './detail.js'
import {groundFinish} from './weather.js'
import {maps} from './maps.js'

// Static contact shadows share the arena footprint. All planes are decorative.
export function finish(scene,id){
 const m=maps[id],c=document.createElement('canvas')
 c.width=c.height=512
 const ctx=c.getContext('2d')
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,512,512)
 ctx.scale(512/m.width,512/m.depth);ctx.translate(m.width/2,m.depth/2)
 ctx.shadowColor='#090e19';ctx.shadowBlur=14;ctx.fillStyle='#303542'
 for(const b of m.blocks)ctx.fillRect(b.left,b.near,b.w,b.d)
 ctx.fillStyle='#171d2450'
 for(const b of m.blocks){
   ctx.shadowBlur=22
   ctx.shadowOffsetX=b.h*4;ctx.shadowOffsetY=b.h*3
   ctx.fillRect(b.left,b.near,b.w,b.d)
 }
 ctx.shadowBlur=0;ctx.shadowColor='transparent'
 ctx.strokeStyle='#1f130e42'
 for(const side of [-1,1])for(let j=0;j<13;j++){
   const shift=side*1.04+j*.026
   ctx.beginPath();ctx.moveTo(shift-3,m.depth/2)
   ctx.bezierCurveTo(shift-3,m.depth/3,shift+3,m.depth*.39,shift+3,3)
   ctx.lineWidth=.017+j%3*.014;ctx.stroke()
 }
 const light=new T.CanvasTexture(c)
 const floor=new T.Mesh(new T.PlaneGeometry(m.width,m.depth),new T.MeshStandardMaterial({
   color:id?0x8792ac:0xcdbfa6,map:pavement(id),roughness:.93,aoMap:light,aoMapIntensity:.81
 }))
 groundFinish(floor.material,id===1)
 floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;scene.add(floor)
 function apply(mesh,maps,n){
   if(!maps)return
   for(const tex of Object.values(maps))tex.repeat.set(n,n)
   Object.assign(mesh.material,maps);mesh.material.normalScale.set(.58,.58);mesh.material.needsUpdate=true
 }
 return async()=>{
   const ground=await surface('concrete_floor_worn_02')
   apply(floor,ground,7.8)
   if(id||!ground)return
   const [steel,rust]=await Promise.all(['worn_corrugated_iron','rusty_metal_06'].map(surface))
   const batches=new Map()
   for(const b of m.blocks.filter(b=>['red','blue'].includes(b.kind))){
     const angle=b.w>b.d?0:Math.PI/2
     for(const side of [-1,1]){
       const yaw=angle+(side===1?0:Math.PI)
       for(const strip of [false,true]){
         const plate=new T.Mesh(new T.PlaneGeometry(5.91,strip?.19:2.42),new T.MeshStandardMaterial({
           color:strip?0xa77e57:b.kind==='red'?0xd66a44:0x438eab,metalness:.2,roughness:.8
         }))
         plate.receiveShadow=true;plate.rotation.y=yaw
         const offset=strip?1.313:1.307
         plate.position.set(b.x+offset*Math.sin(yaw),strip?.32:1.52,b.z+offset*Math.cos(yaw))
         apply(plate,strip?rust:steel,2)
         const shade=plate.material.color.getHex()
         if(!batches.has(shade))batches.set(shade,{mat:plate.material,parts:[]})
         plate.updateMatrix()
         batches.get(shade).parts.push(plate.geometry.applyMatrix4(plate.matrix))
       }
     }
   }
   for(const {mat,parts} of batches.values()){
     const mesh=new T.Mesh(mergeGeometries(parts),mat)
     mesh.receiveShadow=true
     scene.add(mesh)
   }
 }
}
