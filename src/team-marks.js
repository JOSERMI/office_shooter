import * as T from 'three'

// Team identity over any outfit: a light rim on the whole silhouette and one
// armband on the left sleeve. It is surface shading, so walls still hide it.
export const teamTone=[0x1fb6ff,0xff3b2f]
const colors=teamTone.map(hex=>new T.Color(hex))
const rims=[new WeakMap(),new WeakMap()]

// Outfit materials are shared by both teams. Keep one tinted twin per team and
// follow late changes to the original, such as the face atlas finishing.
function rim(base,team){
  if(rims[team].has(base))return rims[team].get(base)
  const twin=base.clone()
  let version=base.version
  twin.onBeforeCompile=(shader,gl)=>{
    base.onBeforeCompile.call(base,shader,gl)
    shader.uniforms.equipo={value:colors[team]}
    shader.fragmentShader='uniform vec3 equipo;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float filo=pow(1.-clamp(abs(dot(normalize(normal),normalize(vViewPosition))),0.,1.),3.1);
      outgoingLight=mix(outgoingLight,equipo*1.35,clamp(filo*1.1,0.,.8));
      #include <opaque_fragment>`)
  }
  twin.customProgramCacheKey=()=>'equipo/'+base.customProgramCacheKey.call(base)
  twin.onBeforeRender=()=>{
    if(version===base.version)return
    version=base.version
    twin.map=base.map
    twin.color.copy(base.color)
    twin.needsUpdate=true
  }
  rims[team].set(base,twin)
  return twin
}

const bands=[]
function armband(team){
  if(bands[team])return bands[team].clone()
  const g=new T.Group()
  const cloth=new T.Mesh(new T.CylinderGeometry(.121,.114,.135,20,1,true),
    new T.MeshStandardMaterial({color:teamTone[team],emissive:teamTone[team],emissiveIntensity:.38,roughness:.75,side:T.DoubleSide}))
  g.add(cloth)
  // The same shapes used on the scoreboard, for players who confuse colors.
  const c=document.createElement('canvas')
  c.width=c.height=64
  const ctx=c.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.beginPath()
  for(const [x,y] of team?[[32,4],[60,32],[32,60],[4,32]]:[[32,6],[60,56],[4,56]])ctx.lineTo(x,y)
  ctx.fill()
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const sign=new T.Mesh(new T.PlaneGeometry(.1,.1),new T.MeshBasicMaterial({map,transparent:true}))
  sign.name='sign'
  g.add(sign)
  g.name='armband'
  bands[team]=g
  return g.clone()
}
// Both rigs share a sleeve axis: from the shoulder joint towards the elbow.
function wear(parent,team,shoulder,elbow){
  const band=armband(team),axis=elbow.clone().sub(shoulder)
  band.position.copy(shoulder).addScaledVector(axis,.4)
  axis.normalize()
  band.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),axis)
  const out=new T.Vector3(-1,.15,-.1)
  out.addScaledVector(axis,-out.dot(axis)).normalize()
  const local=out.applyQuaternion(band.quaternion.clone().invert())
  const sign=band.getObjectByName('sign')
  sign.position.copy(local).multiplyScalar(.127)
  sign.rotation.y=Math.atan2(local.x,local.z)
  parent.add(band)
}

export function identify(actor,team){
  const parts=[]
  actor.traverse(mesh=>{
    if(!mesh.isMesh||!(mesh.material.isMeshStandardMaterial||mesh.material.isMeshLambertMaterial))return
    parts.push([mesh,mesh.material,rim(mesh.material,team)])
  })
  const sleeve=actor.getObjectByName('UpperL')
  if(sleeve)wear(sleeve,team,new T.Vector3(),actor.getObjectByName('ForeL').position)
  else if(actor.bones)wear(actor.getObjectByName('support').parent,team,new T.Vector3(-.224,1.389,-.072),new T.Vector3(-.284,1.086,-.447))
  let shown
  // A fallen player drops the light, but keeps the armband.
  actor.identify=on=>{
    if(shown===on)return
    shown=on
    for(const [mesh,plain,lit] of parts)mesh.material=on?lit:plain
  }
  actor.identify(true)
  return actor
}
