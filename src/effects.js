import * as T from 'three'
import {base,eye,level} from './maps.js'

// What is under a falling piece: the floor, a crate or a roof.
function under(map,x,z,y){
  let h=0
  for(const b of map?.platforms??[])
    if(b.top>h&&b.top<=y+.08&&x>b.left&&x<b.right&&z>b.near&&z<b.far)h=b.top
  return h
}

function pool(root,geometry,max){
  const mesh=new T.InstancedMesh(geometry,new T.MeshBasicMaterial(),max)
  mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.count=0
  root.add(mesh)
  const items=[],color=new T.Color()
  return {
    add(o,tint,ttl,velocity,spin,stain){
      if(items.length===max)items.shift()
      items.push({o,tint,ttl,velocity,spin,stain})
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
          const {x,y,z}=o.position
          const ground=under(map,x,z,y-v.y*dt)+level(x,z,map)+.023
          if(y<ground&&item.stain){
            // A drop does not bounce. It leaves a small flat mark for a while.
            o.position.y=ground-.012
            o.rotation.set(0,0,0);o.scale.set(item.stain,.003,item.stain*.86)
            item.velocity=null;item.ttl=3.2
          }else if(y<ground){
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
  const blood=pool(root,new T.IcosahedronGeometry(1,low?0:1),budget*30)
  let round,serial,turn=0,lift=0,lastYaw,lastPitch
  // Last hit seen on each player, to tell a new one from the same one fading.
  const wounds=new Map()
  function reset(){
    marks.reset();chips.reset();brass.reset();blood.reset()
    wounds.clear()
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
  const red=[0xa3131a,0x7c0b11,0xc0222a]
  function spill(q,p,yaw,map,fatal){
    const own=q===p,count=Math.round((low?5:high?13:9)*(fatal?1.7:1))
    // From your own chest they cross the bottom of the view. From anybody else
    // they burst out sideways, where the shooter can see them.
    const dx=own?Math.sin(yaw):p.x-q.x,dz=own?-Math.cos(yaw):p.z-q.z,far=Math.hypot(dx,dz)||1
    const fx=dx/far,fz=dz/far,height=own?eye(p,map)-.3:base(q,map)+(q.alive===false||!q.hp?.9:q.crouch?.72:1.18)
    for(let i=0;i<count;i++){
      const drop=new T.Object3D(),side=(Math.random()*2-1)
      // Close to the eye a drop fills the view. Keep yours fine and quick.
      const size=(own?.005:.014)+(own?.007:.025)*Math.random()**2
      const out=own?.44:.2
      drop.position.set(q.x+fx*out-fz*side*.16,height+(Math.random()-.5)*.24,q.z+fz*out+fx*side*.16)
      drop.scale.set(size,size*(1.1+Math.random()),size)
      const forward=own?1.1+1.5*Math.random():Math.random()*1.7-.5,spread=side*(own?1.9:2.2)
      blood.add(drop,red[i%3],2.4,new T.Vector3(fx*forward-fz*spread,.5+2.3*Math.random(),fz*forward+fx*spread),0,(own?.016:0)+size*(2+1.6*Math.random()))
    }
  }
  function bleed(state,p,yaw,map){
    for(const q of state.players){
      const was=wounds.get(q.id)??{hurt:q.hurt||0,deathAt:q.deathAt},hurt=q.hurt||0
      const fatal=q.deathAt!=null&&q.deathAt!==was.deathAt
      if(q.x!=null&&(fatal||hurt>was.hurt+.05))spill(q,p,yaw,map,fatal)
      was.hurt=hurt;was.deathAt=q.deathAt
      wounds.set(q.id,was)
    }
  }
  function step(scene,state,p,yaw,pitch,dt,motion,map,gore=false){
    const key=[state.match,state.round,p.id].join('/')
    if(round!==key||root.parent!==scene){
      reset();round=key;scene.add(root)
      serial=p.serial;lastYaw=yaw;lastPitch=pitch
    }
    const delta=yaw-lastYaw,damp=Math.exp(-dt*12)
    turn=Math.max(-.049,Math.min(.049,turn*damp+Math.atan2(Math.sin(delta),Math.cos(delta))*.18))
    lift=Math.max(-.042,Math.min(.042,lift*damp+(pitch-lastPitch)*.19))
    lastYaw=yaw;lastPitch=pitch
    if(!motion){brass.reset();chips.reset();blood.reset();turn=lift=0}
    // Targets in the gallery are made of tin.
    if(gore&&motion&&!state.range)bleed(state,p,yaw,map)
    else if(!gore)blood.reset()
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
    marks.update(dt,map);chips.update(dt,map);brass.update(dt,map);blood.update(dt,map)
    return {turn,lift}
  }
  return {step,reset}
}
