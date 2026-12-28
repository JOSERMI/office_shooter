import {surface} from './swatch.js'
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
export function piece(parent,geom,color,x,y,z,w,h,d,lit=true) {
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
  // The outside grid lines touch the bevel. Interior lines lie on
  // the face. Duplicated vertices at a corner must share a normal.
  const n=new T.Vector3(...p.toArray().map(x=>Math.abs(x)>.49?Math.sign(x):0)).normalize()
  const v=new T.Vector3(...p.toArray().map(x=>Math.sign(x)*.344)).addScaledVector(n,.156)
  pad.attributes.normal.setXYZ(i,n.x,n.y,n.z)
  pos.setXYZ(i,v.x,v.y,v.z)
}
export function cushion(parent,color,x,y,z,w,h,d){
  return piece(parent,pad,color,x,y,z,w,h,d,true)
}
export function sleeve(parent,color,from,to,r,ratio=1){
  const a=new T.Vector3(...from),b=new T.Vector3(...to)
  const mesh=cyl(parent,color,...a.clone().lerp(b,.5).toArray(),r,a.distanceTo(b),10,ratio)
  mesh.userData.fabric=true
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
  return mesh
}

// Cross sections in metres from feet toward head. Vary the centre as
// well as the radii so that calves, knees and collars have distinct profiles.
export function contour(parent,color,rings,n=12){
  const shape=sections(rings,n)
  const obj=piece(parent,shape,color,0,0,0,1,1,1)
  obj.userData.fabric=true
  obj.userData.coarse=sections(rings.length>4?rings.filter((r,i)=>i%2===0||i===rings.length-1):rings,7)
  return obj
}
function sections(rings,n){
  const shape=new T.CylinderGeometry(1,1,1,n,rings.length-1)
  const a=shape.attributes.position
  for(let i=0;i<a.count;i++){
    const [y,w,d,z=0]=rings[Math.round((a.getY(i)+.5)*(rings.length-1))]
    a.setXYZ(i,a.getX(i)*w,y,z+a.getZ(i)*d)
  }
  shape.computeVertexNormals()
  // Join normals at the vertical UV seam, leaving both cap edges sharp.
  const normals=shape.attributes.normal
  for(let j=0;j<rings.length;j++){
    const a=j*(n+1),b=a+n
    const v=new T.Vector3().fromBufferAttribute(normals,a)
      .add(new T.Vector3().fromBufferAttribute(normals,b)).normalize()
    normals.setXYZ(a,v.x,v.y,v.z);normals.setXYZ(b,v.x,v.y,v.z)
  }
  return shape
}
export function bar(parent,color,a,b,w,d=w) {
  const v=new T.Vector3(...a), u=new T.Vector3(...b), mid=v.clone().lerp(u,.5)
  const mesh=box(parent,color,...mid.toArray(),w,v.distanceTo(u),d)
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize())
  return mesh
}
// The same baked part shares its geometry across all matching uniforms.
// At distance keep equipment silhouettes, sights, barrels and faction patches.
const simplified=new WeakMap(),full=new WeakMap()
const gear=new T.MeshLambertMaterial({vertexColors:true})
gear.onBeforeCompile=shader=>{
  surface(shader)
  shader.vertexShader='attribute float insignia; varying float marking; varying vec2 threadUV;\n'+shader.vertexShader
    .replace('#include <color_vertex>','#include <color_vertex>\nmarking=insignia; threadUV=position.xy+position.z*vec2(.69,-.42);')
  shader.fragmentShader='varying float marking; varying vec2 threadUV;\n'+shader.fragmentShader
    .replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec4 textile=texture2D(swatch,threadUV*2.2);
      if(marking>1.5&&marking<2.5){
        vec3 grain=vec3(textile.g-.45,textile.a-.5,0.);
        normal=normalize(normal+.16*grain);
      }`)
    .replace('#include <opaque_fragment>',`
      vec3 eye=normalize(vViewPosition);
      float rim=1.-clamp(dot(eye,normal),0.,1.);
      if(marking>3.5){
        vec3 refl=reflect(-eye,normal);
        float light=smoothstep(-.2,.38,refl.y);
        outgoingLight=outgoingLight*.58+diffuseColor.rgb*(.19+.53*light)
          +vec3(.62,.66,.68)*pow(max(0.,dot(refl,normalize(vec3(-.4,.7,.48)))),28.)
          +.18*rim*rim;
      }else if(marking>2.5){
        vec3 sky=reflect(-eye,normal);
        outgoingLight+=mix(vec3(.046,.014,.005),vec3(.66,.32,.08),smoothstep(-.1,.29,sky.y));
        outgoingLight+=vec3(.36,.56,.74)*rim*rim+vec3(.38)*smoothstep(.95,1.,sky.x);
      }else if(marking>1.5){
        outgoingLight*=.51+.89*textile.r+.29*(textile.g-.45);
        outgoingLight+=vec3(.026,.032,.044)*rim*rim;
      }else if(marking>.5)outgoingLight=diffuseColor.rgb;
      else outgoingLight+=.038*rim*rim;
      #include <opaque_fragment>`)
}
// These meshes share their bind coordinates. At range the reload reads
// from the shoulders, so render a single combined low-detail arm pair.
// Store each leg piece in its joint's own space, with a single weight.
// All six share one draw. Geometry is reused, joint matrices are per player.
export function legBatch(parts){
  function combine(far){
    return mergeGeometries(parts.map((part,id)=>{
      const g=(far?simplified.get(part.geometry):part.geometry).clone()
      const count=g.attributes.position.count
      const keys=new Uint16Array(count*4),weights=new Uint8Array(count*4)
      for(let i=0;i<count;i++){keys[i*4]=id;weights[i*4]=1}
      g.setAttribute('skinIndex',new T.BufferAttribute(keys,4))
      g.setAttribute('skinWeight',new T.BufferAttribute(weights,4))
      return g
    }))
  }
  const geometry=levels(combine(false),combine(true))
  return joints=>{
    const legs=new T.SkinnedMesh(geometry,gear)
    const identity=new T.Matrix4()
    legs.bind(new T.Skeleton(joints,joints.map(()=>new T.Matrix4())),identity)
    legs.boundingSphere=new T.Sphere(new T.Vector3(0,.43,0),1.31)
    return legs
  }
}

// Attach a rigid piece to a cloned wearable without adding a draw call.
// The template and its reduced geometry can still be shared by other actors.
export function attachShape(mesh,piece){
  const a=mesh.geometry,b=piece.geometry
  mesh.geometry=levels(mergeGeometries([a,b]),mergeGeometries([simplified.get(a),simplified.get(b)]))
}
export function joinFar(base,limb){
  const geom=base.children[0].geometry
  const reduced=mergeGeometries([simplified.get(geom),simplified.get(limb.children[0].geometry)])
  simplified.set(geom,reduced)
  full.set(reduced,geom)
}
// Sample the same bind-space grid including its UV borders. Keep only the
// chosen vertices in the distant buffer. Cylinders have a different winding
// than the hair grid and need a fan on the collar and on the hem.
export function reduceGrid(source,cols,rows,stride,open=false,dye=null){
  const samples=[],idx=[],out=new T.BufferGeometry()
  const nx=Math.ceil(cols/stride),ny=Math.ceil(rows/stride)
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const x=Math.round(i*cols/nx),y=Math.round(j*rows/ny)
    samples.push(y*(cols+1)+x)
    if(i&&j){
      const d=samples.length-1,a=d-nx-2
      if(open)idx.push(a,a+1,d,a,d,d-1)
      else idx.push(a,d-1,a+1,d-1,d,a+1)
    }
  }
  if(!open){
    const first=(rows+1)*(cols+1)
    for(const bottom of [0,1]){
      const center=samples.length,offset=bottom*ny*(nx+1)
      samples.push(first+bottom*(cols*2+1))
      for(let i=offset;i<offset+nx;i++){
        if(bottom)idx.push(center,i+1,i)
        else idx.push(center,i,i+1)
      }
    }
  }
  function pick(attr){
    const n=attr.itemSize,values=new attr.array.constructor(samples.length*n)
    for(let i=0;i<samples.length;i++)for(let k=0;k<n;k++)values[i*n+k]=attr.array[samples[i]*n+k]
    return new T.BufferAttribute(values,n,attr.normalized)
  }
  for(const key in source.attributes)out.setAttribute(key,pick(source.attributes[key]))
  if(dye)coarseDyes.set(out,pick(dye))
  return out.setIndex(idx)
}
const coarseDyes=new WeakMap()
export function levels(near,far){
  simplified.set(near,far)
  full.set(far,near)
  return near
}
export function distanceDetail(actor,far){
  actor.traverse(o=>{
    const geometry=(far?simplified:full).get(o.geometry)
    if(geometry)o.geometry=geometry
  })
}
export function bake(group,shadows=true,wearable=false) {
  const out=new T.Group()
  group.updateMatrixWorld(true)
  for(const mat of wearable?[gear]:[material,basic]) {
    const list=[],coarse=[]
    group.traverse(obj=>{
      if(!obj.isMesh||(!wearable&&obj.material!==mat))return
      const patch=obj.material===basic
      function painted(shape){
        const geo=shape.clone().applyMatrix4(obj.matrixWorld)
        const attr=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*3),3)
        const c=new T.Color(obj.userData.tint),dye=coarseDyes.get(shape)??obj.userData.dye
        for(let i=0;i<attr.count;i++){
          const shade=patch?1:.82+.18*Math.min(1,Math.max(0,shape.attributes.position.getY(i)+.5))
          if(dye)c.fromBufferAttribute(dye,i)
          attr.setXYZ(i,c.r*shade,c.g*shade,c.b*shade)
        }
        geo.setAttribute('color',attr)
        if(wearable)geo.setAttribute('insignia',new T.BufferAttribute(new Uint8Array(attr.count).fill(obj.userData.metal?4:obj.userData.lens?3:obj.userData.fabric?2:+patch),1))
        return geo
      }
      const item=painted(obj.geometry)
      list.push(item)
      if(wearable&&!obj.userData.nearOnly&&(patch||Math.max(...obj.scale.toArray())>=.119)){
        coarse.push(obj.userData.coarse?painted(obj.userData.coarse):obj.geometry===pad?painted(cube):item)
      }
    })
    if(!list.length)continue
    const geometry=mergeGeometries(list)
    const mesh=new T.Mesh(geometry,mat)
    if(coarse.length){
      const reduced=mergeGeometries(coarse)
      levels(geometry,reduced)
    }
    mesh.castShadow=mesh.receiveShadow=shadows&&mat===material
    mesh.matrixAutoUpdate=!shadows
    out.add(mesh)
  }
  return out
}
