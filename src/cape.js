import {contacts} from './cape-contact.js'
import * as T from 'three'

// In bind space the shoulders are at +Y and the back is +Z. Each row is
// a length-preserving link with two damped angles and a travelling fold.
const cloth={
  7:{length:1.04,width:.367,frequency:9,drag:.78,base:0x104f37,trim:0x92a680},
  10:{length:.997,width:.33,frequency:12,drag:1.05,base:0x9b1b2a,trim:0xd49953},
  13:{length:.934,width:.358,frequency:7,drag:.59,base:0xe6d4b5,trim:0xbda57e}
}
const materials=new Map()
function weave(style,team){
  const key=style*2+team
  if(materials.has(key))return materials.get(key)
  const {base,trim}=cloth[style],w=192,h=256,pixels=new Uint8Array(w*h*4)
  const wool=style===13
  for(let i=0;i<w*h;i++){
    const x=i%w,y=i/w|0,u=Math.abs(x-95.5),v=y-156
    const hem=Math.min(x,w-1-x,y)
    let ink=hem<3||hem===6?trim:base
    const fold=Math.cos(Math.PI*5*(x/95.5-1)+.27*Math.sin(y/49))
    let gain=.87+.113*fold+.04*((x+y)%2)+.065*Math.sin(i*67.7)
    if(y>220)gain*=1-(y-220)*.006
    if(wool)gain+=.092*Math.cos(x*1.32+Math.sin(y))+.09*Math.cos(y*.6-x*.24)
    // Team badge lives in the fabric's UVs so it cannot float when turning.
    if(u<22&&Math.abs(v)<11){
      ink=team?0xff5432:0x39dcff
      if(team?u+Math.abs(v)<8:u<8&&Math.abs(v-5+u*1.3)<3)ink=0x101b23
      gain=1
    }
    for(let j=0;j<3;j++)pixels[i*4+j]=Math.min(255,((ink>>(16-8*j))&255)*gain)
    pixels[i*4+3]=255
  }
  const map=new T.DataTexture(pixels,w,h)
  map.colorSpace=T.SRGBColorSpace
  map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter
  map.needsUpdate=true
  const mat=new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:wool?.99:.81})
  materials.set(key,mat)
  return mat
}
const rows=14,cols=24
const clamp=T.MathUtils.clamp
export const wearsCape=style=>!!cloth[style]
export function cape(style,team,seed=0){
  const spec=cloth[style]
  if(!spec)return null
  const geometry=new T.PlaneGeometry(1,1,cols,rows)
  const pos=geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  geometry.attributes.normal.setUsage(T.DynamicDrawUsage)
  const mesh=new T.Mesh(geometry,weave(style,team))
  mesh.name='Cape'
  // Angles and velocities belong to this actor, never to a cloned template.
  const lift=new Float32Array(rows+1),side=lift.slice(),dl=lift.slice(),ds=lift.slice()
  let clock=seed*.39,prevYaw,previousY,turn=0
  const length=spec.length/rows,resolve=contacts(mesh,rows,cols)
  function reset(){
    lift.fill(0);side.fill(0);dl.fill(0);ds.fill(0)
    prevYaw=previousY=undefined;turn=0;clock=seed*.39
  }
  function advance(p,elapsed,dead=false,wind=1,map=null){
    const dt=clamp(elapsed,0,.08),yaw=p.yaw||0
    const vx=p.vx||0,vz=p.vz||0
    const run=clamp((vx*Math.sin(yaw)-vz*Math.cos(yaw))/5,-.2,1.25)
    const strafe=clamp(-(vx*Math.cos(yaw)+vz*Math.sin(yaw))/5,-1,1)
    const delta=yaw-(prevYaw??yaw)
    const dy=(p.y||0)-(previousY??(p.y||0))
    prevYaw=yaw;previousY=p.y||0
    const steps=Math.max(1,Math.ceil(dt*90)),h=dt/steps
    const angular=clamp(Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(dt,.005),-7,7)
    const air=clamp(-dy/Math.max(dt,.005),-3,4)
    for(let k=0;k<steps;k++){
      clock+=h
      turn+=(angular-turn)*(1-Math.exp(-h*11))
      const breeze=wind*spec.drag
      const base=dead?.32:(p.crouch?.39:0)+(.78*run+.096*air+.067*Math.sin(clock*3))*breeze
      const lateral=dead?0:(.44*strafe+.091*turn+.062*Math.sin(clock*2.3))*breeze
      for(let j=1;j<=rows;j++){
        const t=j/rows,f=spec.frequency*(1.64-.83*t)
        const a=base*(.35+.89*t)+.083*breeze*t*Math.sin(clock*(4+run*4)-t*4)
        const b=lateral*(.32+.88*t)
        const pitch=clamp(.71*a+.29*lift[j-1],-.052,1.23)
        const roll=clamp(.71*b+.29*side[j-1],-.63,.63)
        dl[j]+=(f*f*(pitch-lift[j])-1.55*f*dl[j])*h
        ds[j]+=(f*f*(roll-side[j])-1.38*f*ds[j])*h
        lift[j]+=h*dl[j];side[j]+=h*ds[j]
      }
    }
    let x=0,y=.144,z=.128
    for(let j=0;j<=rows;j++){
      const t=j/rows
      const pitch=lift[j]+.46*Math.exp(-j*.51)+.058
      if(j){
        x+=length*Math.sin(side[j])
        y-=length*Math.cos(pitch)*Math.cos(side[j])
        z+=length*Math.sin(pitch)*Math.cos(side[j])
      }
      const width=.215+.062*Math.min(1,t*5)+(spec.width-.277)*t
      const phase=t*wind*.56*Math.sin(3.2*clock-4*t)
      for(let i=0;i<=cols;i++){
        const u=i/cols*2-1
        const fold=.018*Math.cos(5*Math.PI*u+phase)+.006*Math.sin(3*Math.PI*u)
        const v=(style===13?.014:.004)*Math.cos(9*u*Math.PI)*t*t*t
        const depth=Math.max(z,.136+.105*Math.min(1,t*7))
        pos.setXYZ(j*(cols+1)+i,x+width*u,y+v-.036*u*u*(1-t),
          depth+fold-.069*u*u*(1-t)+u*side[j]*.104+(style===13?.048:0))
      }
    }
    if(map)resolve(p,map)
    pos.needsUpdate=true
    geometry.computeVertexNormals()
  }
  advance({},0,false,0)
  // A fixed conservative bound covers the hem at full extension.
  geometry.computeBoundingSphere()
  geometry.boundingSphere.center.set(0,-.28,.39)
  geometry.boundingSphere.radius=1.49
  return {mesh,style,team,advance,reset,dispose(){mesh.removeFromParent();geometry.dispose()}}
}

// Keep momentum on GLB/lightweight swaps and release per-actor buffers when
// a player changes outfit. A cached wardrobe mesh never owns the simulation.
export function hangCape(previous,actor,seed){
  const {style,team}=actor.userData
  if(previous&&(previous.style!==style||previous.team!==team)){
    previous.dispose()
    previous=null
  }
  const current=previous??cape(style,team,seed)
  if(current)actor.getObjectByName('Outfit').add(current.mesh)
  return current
}
