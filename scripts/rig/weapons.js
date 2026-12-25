import * as T from 'three'
import {save,material,tint} from './export.js'
import {clip} from './clips.js'
import {hands,gloves,finishes} from '../../src/models.js'
import {arms,reloadTime} from '../../src/arsenal.js'

function coat(g,kind){
  const paint=new T.Color(finishes[0]),glove=new T.Color(gloves[0])
  g.traverse(o=>{
    if(!o.isMesh)return
    const geo=o.geometry.clone()
    o.geometry=geo
    geo.deleteAttribute('insignia')
    tint(geo,0)
    const {color,position,uv,_zone}=geo.attributes
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i)
      uv.setXY(i,(z+.71*x)*3.2,(y-.56*x)*3.2)
      const matches=c=>{
        const scale=color.getZ(i)/c.b
        return scale>.81&&scale<1.01&&Math.abs(color.getX(i)-c.r*scale)<.0001&&Math.abs(color.getY(i)-c.g*scale)<.0001
      }
      if(matches(paint))_zone.setX(i,4)
      if(matches(glove))_zone.setX(i,3)
      if(kind.name==='steel'&&!_zone.getX(i)){
        const n=geo.attributes.normal
        const face=.79+.21*Math.max(0,n.getY(i))+.045*Math.abs(n.getX(i))
        color.setXYZ(i,color.getX(i)*face,color.getY(i)*face,color.getZ(i)*face)
      }
    }
    o.material=kind
  })
}
for(const {id,name} of arms){
  const root=hands(id),tubes=id===3
  root.name='Receiver'
  // Preserve the grip offset used by hands() when sampling each pose.
  Object.assign(root.userData,{id,muzzle:root.muzzle})
  const [support,mag,bolt]=root.children.slice(-3)
  const grip=root.getObjectByName('TriggerHand')
  support.name='SupportHand';mag.name='Magazine';bolt.name='Action'
  const steel=material('steel',.36,.68),fabric=material('grip',.82,.02)
  coat(root,steel)
  coat(support,fabric)
  coat(grip,fabric)
  const parts=[mag,bolt,support]
  if(tubes)parts.push(root.getObjectByName('pump'))
  function sample(){
    const result={}
    for(const item of parts){
      const n=item.name
      result[n+'.position']=item.position.toArray()
      result[n+'.quaternion']=item.rotation.toArray().slice(0,3)
      result[n+'.scale']=item.visible?item.scale.toArray():[.0001,.0001,.0001]
    }
    return result
  }
  const cycle=id===4?.72:tubes?.58:.18
  const fire=clip('Cycle',cycle,36,t=>{
    root.animate({ammo:1,flash:t?0:.105,serial:1},cycle/36)
    return sample()
  })
  const reload=clip('Reload',reloadTime(id),48,t=>{
    root.animate({ammo:1,reload:reloadTime(id)*(1-t)},.01)
    return sample()
  })
  const draw=clip('Equip',.38,16,t=>({
    'Receiver.quaternion':[.61*Math.sin(Math.PI*t),.28*Math.sin(Math.PI*t),-.34*Math.sin(Math.PI*t)],
    'Receiver.position':[0,-.21*Math.sin(Math.PI*t),.046*Math.sin(Math.PI*t)]
  }))
  root.animate({ammo:1})
  for(const part of parts)part.visible=true
  if(tubes)mag.scale.setScalar(.0001)
  const marker=new T.Object3D()
  marker.name='Muzzle';marker.position.set(0,.024,root.muzzle)
  root.add(marker)
  await save(name.toLowerCase(),root,[fire,reload,draw])
}
