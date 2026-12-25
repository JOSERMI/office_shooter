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
// A single shared bevelled profile and an articulated tapered sleeve.
const pad=new T.BoxGeometry(1,1,1,3,3,3)
const pos=pad.attributes.position
for(let i=0;i<pos.count;i++){
  const p=new T.Vector3().fromBufferAttribute(pos,i)
  const inner=p.clone().multiplyScalar(1.93).clampScalar(-.395,.395)
  const v=inner.add(p.sub(inner).normalize().multiplyScalar(.105))
  pos.setXYZ(i,v.x,v.y,v.z)
}
pad.computeVertexNormals()
export function cushion(parent,color,x,y,z,w,h,d){
  return piece(parent,pad,color,x,y,z,w,h,d,true)
}
export function sleeve(parent,color,from,to,r,ratio=1){
  const a=new T.Vector3(...from),b=new T.Vector3(...to)
  const mesh=cyl(parent,color,...a.clone().lerp(b,.5).toArray(),r,a.distanceTo(b),10,ratio)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
  return mesh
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
      for(let i=0;i<attr.count;i++){
        const shade=mat===basic?1:.82+.18*Math.min(1,Math.max(0,obj.geometry.attributes.position.getY(i)+.5))
        attr.setXYZ(i,c.r*shade,c.g*shade,c.b*shade)
      }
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
