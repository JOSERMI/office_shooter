import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

export const pi=Math.PI
export function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  g.position.set(x,y,z); parent.add(g)
  return g
}
const material=new T.MeshLambertMaterial({vertexColors:true,flatShading:true})
const basic=new T.MeshBasicMaterial({vertexColors:true})
const cube=new T.BoxGeometry()
const cylinders=new Map()
function piece(parent,geom,color,x,y,z,w,h,d,lit=true) {
  const mesh=new T.Mesh(geom,lit?material:basic)
  mesh.position.set(x,y,z); mesh.scale.set(w,h,d)
  mesh.userData.tint=color
  parent.add(mesh)
  return mesh
}
export function box(parent,color,x,y,z,w,h,d,lit=true) {
  return piece(parent,cube,color,x,y,z,w,h,d,lit)
}
export function cyl(parent,color,x,y,z,r,h,n=10,taper=1,lit=true) {
  const key=n+'-'+taper
  if(!cylinders.has(key)) cylinders.set(key,new T.CylinderGeometry(taper,1,1,n))
  return piece(parent,cylinders.get(key),color,x,y,z,r,h,r,lit)
}
export function bar(parent,color,a,b,w,d=w) {
  const v=new T.Vector3(...a), u=new T.Vector3(...b), mid=v.clone().lerp(u,.5)
  const mesh=box(parent,color,...mid.toArray(),w,v.distanceTo(u),d)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize())
  return mesh
}
export function bake(group,shadows=true) {
  const out=new T.Group()
  group.updateMatrixWorld(true)
  for(const mat of [material,basic]) {
    const list=[]
    group.traverse(obj=>{
      if(obj.material!==mat) return
      const geo=obj.geometry.clone()
      geo.applyMatrix4(obj.matrixWorld)
      const attr=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
      const c=new T.Color(obj.userData.tint)
      for(let i=0;i<attr.count;i++) attr.setXYZ(i,c.r,c.g,c.b)
      geo.setAttribute('color',attr)
      list.push(geo)
    })
    if(list.length) {
      const mesh=new T.Mesh(mergeGeometries(list),mat)
      mesh.castShadow=mesh.receiveShadow=shadows && mat===material
      out.add(mesh)
    }
  }
  return out
}
