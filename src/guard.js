import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'
import {reloadTime} from './arsenal.js'

// Individual bones and actions, shared immutable mesh buffers and clips.
// Locomotion and upper-body actions author disjoint tracks. Synchronize a
// reload to the actual remaining time instead of restarting it on each packet.
export function animateGuard(gltf){
  const root=clone(gltf.scene),mixer=new T.AnimationMixer(root),actions={}
  // SkeletonUtils clones a palette per skinned primitive. A single soldier's
  // clothes and gear can share the same bone texture when bindings agree.
  let palette
  root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const rig=mesh.skeleton
    if(!palette)palette=rig
    else if(palette.bones.length===rig.bones.length&&rig.bones.every((bone,i)=>
      bone===palette.bones[i]&&rig.boneInverses[i].equals(palette.boneInverses[i]))){
      mesh.skeleton=palette
    }
  })
  for(const clip of gltf.animations){
    const a=mixer.clipAction(clip)
    a.paused=true
    a.setLoop(T.LoopOnce,1).play().setEffectiveWeight(0)
    actions[clip.name]=a
  }
  const aim=root.getObjectByName('Aim'),left=root.getObjectByName('HandL')
  const head=root.getObjectByName('Head'),neck=root.getObjectByName('Neck')
  const baseHead=head.quaternion.clone(),baseNeck=neck.quaternion.clone()
  const gaze=head.quaternion.clone(),axis=new T.Vector3(1,0,0)
  let stride=0,elapsed=0,air=0,land=0,fall=0,load=0,sidearm=0,previous,impact=0
  const phase=(name,t,weight=1)=>{
    const a=actions[name]
    if(weight!==a.weight)a.setEffectiveWeight(weight)
    if(weight)a.time=Math.min(.99999,Math.max(0,t))*a.getClip().duration
  }
  let blend
  const mix=(name,target)=>{
    const weight=actions[name].weight
    // Finish asymptotic fades so inactive clips stop sampling tracks.
    return Math.abs(weight-target)<.0001?target:weight+(target-weight)*blend
  }
  root.socket=root.getObjectByName('Socket')
  const fore=root.getObjectByName('ForeL')
  root.advance=(p,dt,using=false,dead=false)=>{
    blend=1-Math.exp(-dt*16)
    const speed=Math.hypot(p.vx||0,p.vz||0),moving=p.moving&&speed>.08
    const yaw=p.yaw||0,side=(p.vx||0)*Math.cos(yaw)+(p.vz||0)*Math.sin(yaw)
    const back=(p.vx||0)*Math.sin(yaw)-(p.vz||0)*Math.cos(yaw)
    const strafe=Math.abs(side)>Math.abs(back)
    const direction=(strafe?side:back)<0?-1:1
    elapsed+=dt
    stride=(stride+direction*dt*speed*(p.crouch?.59:.34)+1)%1
    if(p.y>.015){air+=dt;land=0}
    else if(air){air=0;land=.26}
    fall=dead?Math.min(1,fall+dt/.83):0
    const base=dead?'Fall':air?'Jump':land>0?'Land':p.crouch?(moving?'Sneak':'Crouch'):
      !moving?'Idle':strafe?'Strafe':speed>3.5?'Run':'Walk'
    for(const n of ['Idle','Walk','Run','Strafe','Crouch','Sneak','Jump','Land','Fall']){
      const t=n==='Fall'?fall:n==='Jump'?air/.64:n==='Land'?1-land/.26:
        n==='Idle'||n==='Crouch'?(elapsed/actions[n].getClip().duration)%1:stride
      phase(n,t,previous&&!dead&&previous!=='Fall'?mix(n,+(n===base)):+(n===base))
    }
    previous=base
    land=Math.max(0,land-dt)
    const duration=reloadTime(p.weapon??2)
    load=p.reload?(typeof p.reload==='number'?1-p.reload/duration:(load+dt/duration)%1):0
    const upper=using?'Use':p.swap?'Draw':p.reload?(p.weapon===3?'Insert':'Reload'):p.aim?'AimDown':'Ready'
    for(const n of ['Ready','Use','Draw','Insert','Reload','AimDown']){
      const t=n==='Draw'?1-(p.swap||0)/.38:n==='Insert'||n==='Reload'?load:.5
      phase(n,t,mix(n,+(n===upper)))
    }
    phase('Fire',1-(p.flash||0)/.105)
    impact=p.hurt>0?Math.max(impact,p.hurt):Math.max(0,impact-dt)
    phase('Hit',1-impact/.27)
    head.quaternion.copy(baseHead)
    neck.quaternion.copy(baseNeck)
    mixer.update(0)
    baseHead.copy(head.quaternion)
    baseNeck.copy(neck.quaternion)
    aim.rotation.x=dead?0:T.MathUtils.clamp(p.pitch||0,-1.05,1.05)
    // Head follows the line of sight without accumulating rotation.
    if(!dead){
      head.quaternion.premultiply(gaze.setFromAxisAngle(axis,.08+aim.rotation.x*.62))
      neck.rotation.z-=.025
      if(p.aim)head.rotation.z-=.072
    }
    sidearm+=(+(p.weapon===0)-sidearm)*(1-Math.exp(-dt*25))
    fore.scale.z=1-.78*sidearm
    left.scale.z=1/fore.scale.z
    return fall<1
  }
  return root
}
