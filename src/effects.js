import * as T from 'three'
import {eye,level} from './maps.js'

function pool(root,geometry,max){
  const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),max)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  root.add(mesh)
  const items=[],color=new T.Color()
  return {
    add(o,tint,ttl,velocity,spin){
      if(items.length===max)items.shift()
      items.push({o,tint,ttl,velocity,spin})
    },
    reset(){items.length=mesh.count=0},
    update(dt,map){
      let n=0
      for(const item of items){
        if((item.ttl-=dt)<=0)continue
        const {o,tint,velocity:v,spin}=item
        if(v){
          o.position.addScaledVector(v,dt)
          v.y-=9.81*dt
          const ground=level(o.position.x,o.position.z,map)+.023
          if(o.position.y<ground){
            o.position.y=ground
            v.y=Math.abs(v.y)*.32;v.multiplyScalar(.76)
            if(v.y<.17){item.velocity=null;o.rotation.z=Math.PI/2}
          }else{
            o.rotation.x+=spin*dt;o.rotation.z+=spin*dt*.7
          }
        }
        o.updateMatrix()
        mesh.setMatrixAt(n,o.matrix);mesh.setColorAt(n,color.setHex(tint))
        items[n++]=item
      }
      items.length=mesh.count=n
      mesh.visible=n>0
      if(n)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    }
  }
}

export function effects(low,high){
  const root=new T.Group(),budget=low?1:high?4:2
  const marks=pool(root,new T.CircleGeometry(1,9),budget*10)
  const chips=pool(root,new T.BoxGeometry(),budget*12)
  const brass=pool(root,new T.CylinderGeometry(.009,.011,.044,8),budget*5)
  const glow=low?null:new T.PointLight(0xffae56,0,3)
  if(glow)root.add(glow)
  let round,serial,turn=0,lift=0,lastYaw,lastPitch
  function reset(){
    marks.reset();chips.reset();brass.reset()
    if(glow)glow.intensity=0
    root.removeFromParent()
    round=undefined;turn=lift=0
  }
  function impact([x,y,z,nx,ny,nz,kind],motion){
    const normal=new T.Vector3(nx,ny,nz)
    const mark=new T.Object3D()
    mark.position.set(x,y,z)
    mark.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal)
    mark.scale.set(.052,.041,1)
    marks.add(mark,kind===1?0x412315:0x18191d,16)
    if(!motion)return
    const tint=[0xded4bf,0xd09353,0xffcb54][kind]
    for(let i=0;i<budget*3;i++){
      const chip=new T.Object3D(),a=i*2.4
      chip.position.copy(mark.position)
      chip.scale.set(.015,kind===2?.098:.034,.014)
      const v=new T.Vector3(Math.cos(a)*1.7,Math.sin(a)*1.9,Math.sin(a+.6)*1.7)
      v.addScaledVector(normal,2.3-v.dot(normal))
      chip.rotation.z=a
      chips.add(chip,kind===2&&i%2?0xfff2bb:tint,.13+(i%3)*.074, v,18)
    }
  }
  function step(scene,state,p,yaw,pitch,dt,motion,map){
    const key=[state.match,state.round,p.id].join('/')
    if(round!==key||root.parent!==scene){
      reset();round=key;scene.add(root)
      serial=p.serial;lastYaw=yaw;lastPitch=pitch
    }
    const delta=yaw-lastYaw,damp=Math.exp(-dt*12)
    turn=Math.max(-.049,Math.min(.049,turn*damp+Math.atan2(Math.sin(delta),Math.cos(delta))*.18))
    lift=Math.max(-.042,Math.min(.042,lift*damp+(pitch-lastPitch)*.19))
    lastYaw=yaw;lastPitch=pitch
    if(!motion){brass.reset();chips.reset();turn=lift=0}
    if(glow)glow.intensity=Math.max(0,glow.intensity-92*dt)*Number(!!motion)
    if(p.serial!==serial&&p.flash>0&&p.hp){
      if(p.impact)impact(p.impact,motion)
      if(motion){
        const a=Math.sin(yaw),b=Math.cos(yaw)
        const casing=new T.Object3D()
        casing.position.set(p.x+.16*b+.5*a,eye(p,map)-.17,p.z+.16*a-.5*b)
        brass.add(casing,p.weapon===3?0xda4126:0xe6b55a,3,new T.Vector3(b*2.3,1.82,a*2.3),24)
        if(glow){
          glow.position.set(p.x+a*.9,eye(p,map)-.13,p.z-b*.9)
          glow.intensity=6
        }
      }
    }
    serial=p.serial
    marks.update(dt,map);chips.update(dt,map);brass.update(dt,map)
    return {turn,lift}
  }
  return {step,reset}
}
