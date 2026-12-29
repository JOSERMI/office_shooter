import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Vector3,Matrix4,Quaternion} from 'three'
import {fitCostume} from '../../src/costumes.js'
import {dress} from '../../src/outfitting.js'
import {animateGuard} from '../../src/guard.js'

// Pose a disposable copy for the planar projection used by the Blender study.
// Only texture coordinates and dye IDs leave this build step.
async function mannequin(){
  const file=fs.readFileSync(new URL('../../assets/rig/guardia.glb',import.meta.url))
  const data=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')
  const actor=dress(animateGuard(data),{style:13,glove:2,team:0})
  fitCostume(actor,0,13)
  actor.updateMatrixWorld(true)
  const V=(x,y,z)=>new Vector3(x,y,z)
  for (const [arm,s] of [['L',-1],['R',1]]) {
    const name=n=>actor.getObjectByName(n+arm)
    const shoulder=name('Upper'),elbow=name('Fore'),wrist=name('Hand')
    const origin=shoulder.getWorldPosition(V(0,0,0))
    const base=elbow.getWorldPosition(V(0,0,0))
    const hand=wrist.getWorldPosition(V(0,0,0))
    const reach=V(.102*s,-.316,.049)
    const fore=V(.02*s,-.309,-.144)
    const joint=origin.clone().add(reach)
    const end=joint.clone().add(fore)
    function setBone(bone,at,dir,target){
      const frame=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(V(0,1,0),dir.clone().normalize()))
      const ext=frame.clone().multiply(new Matrix4().makeScale(1,target.length()/dir.length(),1)).multiply(frame.clone().invert())
      const mat=new Matrix4().makeRotationFromQuaternion(new Quaternion().setFromUnitVectors(dir.clone().normalize(),target.clone().normalize())).multiply(ext).setPosition(at)
      bone.matrixAutoUpdate=false
      bone.matrix.copy(bone.parent.matrixWorld).invert().multiply(mat)
      bone.updateMatrixWorld(true)
    }
    setBone(shoulder,origin,base.clone().sub(origin),reach)
    setBone(elbow,joint,hand.clone().sub(base),fore)
    setBone(wrist,end,arm==='L'?V(1,0,0):V(0,0,-1),V(-.12*s,-.96,-.24).normalize())
  }
  actor.updateMatrixWorld(true)
  return actor
}

// Inner rectangles in texels (bottom left origin), then the extent of the
// corresponding Blender projection in mm. Edge gutters protect the mip chain.
const panels={
  ripstop:[12,12,288,996,0,300,85,1085],
  sarga:[324,12,352,720,70,480,730,1570],
  nailon:[324,756,140,252,100,300,475,1180],
  correa:[488,756,188,132,0,307,905,1110],
  guante:[700,12,272,312,205,480,595,915],
  cuero:[996,12,272,312,15,239,0,237],
  goma:[700,348,144,660,0,287,0,972],
  vellon:[868,348,400,400,0,1,0,1],
  metal:[488,912,76,96],
  liso:[588,912,88,96],
  refuerzo:[868,772,176,236],
  suela:[1068,772,200,236,0,287,0,220]
}

// The same material slots as the selected study. Indices refer to visible
// triangles after sleeve fitting and costume cuts, never to network skin IDs.
function slot(name,i,r,g){
  if(name==='Cloth')return 'vellon'
  if(name==='Guard_fabric'){
    if(i%1324<1012&&i<2648)return i%1324<712?'ripstop':'nailon'
    if(i>=2648)return 'sarga'
    return g>.35?'liso':r>.13?'metal':'strap'
  }
  if(i<144)return 'correa'
  if(i<552)return r>.16?'metal':'nailon'
  if(i<768)return 'ripstop'
  const j=i<3604?i:i-2836
  if(j<1224){
    if(r>.1)return 'metal'
    if(j>=1128)return 'strap'
    return j>=912&&j<1032?'goma':'refuerzo'
  }
  if(j<2208){
    if(j<1404||j>=1764&&j<1896)return 'suela'
    if(j>=1564&&j<1644)return 'toe'
    return r>.21?'lace':r>.064?'lug':'cuero'
  }
  if(i>=2772&&i<3604||i>=5312){
    if(r<.055||r>.15)return 'refuerzo'
    return i>=3028&&i<3112||i>=5616&&i<5700?'palm':'guante'
  }
  return g>.5?'liso':r>.15?'metal':r<.016?'refuerzo':'strap'
}
const aliases={toe:'cuero',lug:'metal',lace:'liso',palm:'guante',strap:'liso'}
const clamp=x=>Math.min(1,Math.max(0,x))
function pattern(mesh,expected){
  const {geometry:geo,name}=mesh,{color,uv}=geo.attributes
  if(geo.index.count!==expected*3)throw Error('Cambió el corte de '+name)
  const keys=Array(color.count).fill('liso')
  for(let i=0;i<expected;i++){
    const a=geo.index.getX(3*i)
    const key=slot(name,i,color.getX(a),color.getY(a))
    for(let j=0;j<3;j++)keys[geo.index.getX(3*i+j)]=key
  }
  const slots=[...new Set(keys)]
  const point=new Vector3(),st=new Uint16Array(color.count*2),ids=new Uint8Array(color.count)
  for(const [i,key] of keys.entries()){
    const [left,bottom,w,h,x0,x1,y0,y1]=panels[aliases[key]??key]
    let u=uv.getX(i),v=uv.getY(i)
    if(key==='vellon'){
      u*=3;v*=3
    }else if(x0!=null){
      mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld)
      u=(Math.abs(point.x)*1000-x0)/(x1-x0)
      v=(point.y*1000-y0)/(y1-y0)
    }else{
      u=.5+.45*Math.sin(5*u);v=.5+.45*Math.sin(5*v)
    }
    st[i*2]=Math.round((left+clamp(u)*w)*65535/1280)
    st[i*2+1]=Math.round((bottom+clamp(v)*h)*65535/1024)
    ids[i]=slots.indexOf(key)
  }
  return {slots,ids:Buffer.from(ids).toString('base64'),uv:Buffer.from(st.buffer).toString('base64')}
}

export async function weave(){
  const actor=await mannequin(),patterns={}
  for(const [name,count] of Object.entries({Guard_fabric:4496,Guard_rubber:6048,Cloth:3360})){
    patterns[name]=pattern(actor.getObjectByName(name),count)
  }
  const maps=['tinte','relieve','acabado'].map(k=>
    'data:image/webp;base64,'+fs.readFileSync('assets/uniforme-'+k+'.webp').toString('base64'))
  return {patterns,maps}
}
