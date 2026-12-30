import * as T from 'three'
import {clone} from 'three/addons/utils/SkeletonUtils.js'

// Las poses se escriben en el espacio del personaje: metros, Y arriba y el
// frente en +Z. Manos y pies van por posición y se resuelven con dos huesos.
const V=a=>new T.Vector3(...a)
const sides=[['L','_l',1],['R','_r',-1]]
const fingers=['thumb','index','middle','ring','pinky']

export const neutral={
  hip:[0,0,0],pelvis:[0,0,0],spine:[0,0,0],neck:[0,0,0],head:[0,0,0],shrug:[0,0],
  handL:[.3,.86,.1],elbowL:[.4,-.1,-.9],aimL:[.12,-1,.12],palmL:[-1,0,-.1],curlL:[.25,.3,.35,.4,.45],
  handR:[-.3,.86,.1],elbowR:[-.4,-.1,-.9],aimR:[-.12,-1,.12],palmR:[1,0,-.1],curlR:[.25,.3,.35,.4,.45],
  footL:[.12,0,0],kneeL:[.12,0,1],tiltL:0,turnL:.12,toeL:0,
  footR:[-.12,0,0],kneeR:[-.12,0,1],tiltR:0,turnR:-.12,toeR:0,
  face:{},eyes:[0,0]
}
export const pose=(changes,from=neutral)=>({...from,...changes,face:changes.face??from.face})
export function mix(a,b,t){
  if(t<=0)return a
  if(t>=1)return b
  const out={}
  for(const k in a){
    const x=a[k],y=b[k]
    if(k==='face'){
      const face=out.face={}
      for(const n of new Set([...Object.keys(x),...Object.keys(y)]))face[n]=(x[n]??0)*(1-t)+(y[n]??0)*t
    }else out[k]=typeof x==='number'?x+(y-x)*t:x.map((v,i)=>v+(y[i]-v)*t)
  }
  return out
}
// Claves [tiempo, pose, duración]. La transición termina en su tiempo.
export function timeline(keys){
  return s=>{
    let now=keys[0][1]
    for(let i=1;i<keys.length;i++){
      const [t,next,span=.4]=keys[i]
      if(s<=t-span)break
      const u=Math.min(1,(s-t+span)/span)
      now=mix(now,next,u*u*(3-2*u))
    }
    return now
  }
}

function basis(dir,side){
  const z=dir.clone().normalize(),x=side.clone().addScaledVector(z,-side.dot(z)).normalize()
  const y=new T.Vector3().crossVectors(z,x)
  return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
}

export class Actor{
  constructor(gltf,{heel=0}={}){
    this.root=clone(gltf.scene)
    this.heel=heel
    this.bones={};this.rest={};this.faces=[]
    this.root.updateMatrixWorld(true)
    let palette
    this.root.traverse(o=>{
      if(o.isBone){
        this.bones[o.name]=o
        this.rest[o.name]={p:o.getWorldPosition(new T.Vector3()),q:o.getWorldQuaternion(new T.Quaternion())}
      }
      if(!o.isMesh)return
      o.castShadow=o.receiveShadow=true
      o.frustumCulled=false
      if(o.morphTargetDictionary)this.faces.push(o)
      if(o.isSkinnedMesh){
        // Una sola paleta de huesos para la ropa, la piel y el pelo.
        const rig=o.skeleton
        if(!palette)palette=rig
        else if(palette.bones.length===rig.bones.length&&rig.bones.every((b,i)=>b===palette.bones[i]))o.skeleton=palette
      }
    })
    const r=this.rest,at=n=>r[n].p,sub=(a,b)=>at(a).clone().sub(at(b))
    this.D={}
    this.limbs={}
    for(const [S,s,sign] of sides){
      const up=sub('lowerarm'+s,'upperarm'+s),low=sub('hand'+s,'lowerarm'+s)
      const finger=sub('middle_01'+s,'hand'+s)
      const palm=new T.Vector3().crossVectors(sub('index_01'+s,'hand'+s),sub('pinky_01'+s,'hand'+s)).multiplyScalar(-sign).normalize()
      const thigh=sub('calf'+s,'thigh'+s),calf=sub('foot'+s,'calf'+s),hinge=new T.Vector3(1,0,0)
      const bend=new T.Vector3().crossVectors(up,low).normalize()
      this.limbs['arm'+S]={a:up.length(),b:low.length(),restA:basis(up,bend).invert(),restB:basis(low,bend).invert()}
      this.limbs['leg'+S]={a:thigh.length(),b:calf.length(),restA:basis(thigh,hinge).invert(),restB:basis(calf,hinge).invert()}
      this.limbs['hand'+S]={rest:basis(finger,palm).invert(),palm,finger:finger.normalize()}
      for(const f of fingers){
        const dir=sub(f+'_02'+s,f+'_01'+s).normalize()
        const axis=new T.Vector3().crossVectors(dir,palm)
        if(f==='thumb')axis.addScaledVector(finger,.35*sign)
        this.limbs[f+S]=axis.normalize()
      }
    }
    this.ankle=at('foot_l').y
    this.ball=sub('ball_l','foot_l')
  }
  set(name,D,position){
    const bone=this.bones[name],parent=bone.parent
    this.D[name]=D
    const world=D.clone().multiply(this.rest[name].q)
    const up=parent.isBone?this.D[parent.name].clone().multiply(this.rest[parent.name].q):this.up??new T.Quaternion()
    bone.quaternion.copy(up.invert().multiply(world))
    // Posición del hueso ya posado, para encadenar los cálculos.
    if(position)this.P[name]=position
    else{
      const base=this.P[parent.name].clone()
      this.P[name]=base.add(this.rest[name].p.clone().sub(this.rest[parent.name].p).applyQuaternion(this.D[parent.name]))
    }
  }
  limb(kind,S,upper,lower,target,pole){
    const {a,b,restA,restB}=this.limbs[kind+S]
    const from=this.P[upper]??this.joint(upper)
    const to=target.clone().sub(from)
    const d=Math.min(a+b-.002,Math.max(Math.abs(a-b)+.02,to.length()))
    const dir=to.normalize()
    const out=pole.clone().addScaledVector(dir,-pole.dot(dir)).normalize()
    const cos=(a*a+d*d-b*b)/(2*a*d),sin=Math.sqrt(Math.max(0,1-cos*cos))
    const elbow=from.clone().addScaledVector(dir,a*cos).addScaledVector(out,a*sin)
    const end=from.clone().addScaledVector(dir,d)
    const up=elbow.clone().sub(from),low=end.clone().sub(elbow)
    const hinge=new T.Vector3().crossVectors(up,low).normalize()
    this.set(upper,basis(up,hinge).multiply(restA))
    this.set(lower,basis(low,hinge).multiply(restB))
    return end
  }
  joint(name){
    const parent=this.bones[name].parent.name
    return this.P[parent].clone().add(this.rest[name].p.clone().sub(this.rest[parent].p).applyQuaternion(this.D[parent]))
  }
  apply(p){
    const e=(a,k=1)=>new T.Quaternion().setFromEuler(new T.Euler(a[0]*k,a[1]*k,a[2]*k,'YXZ'))
    const after=(parent,q)=>q.premultiply(this.D[parent])
    this.P={}
    const lift=this.heel?this.ball.y-this.ball.clone().applyAxisAngle(V([1,0,0]),this.heel).y:0
    this.set('Root',new T.Quaternion(),this.rest.Root.p.clone())
    const hip=this.rest.pelvis.p.clone().add(V(p.hip))
    hip.y+=lift*.94
    this.set('pelvis',e(p.pelvis),hip)
    const root=this.bones.pelvis.parent
    this.bones.pelvis.position.copy(hip.clone().sub(this.rest.Root.p).applyQuaternion(this.rest.Root.q.clone().invert()))
    for(const n of ['spine_01','spine_02','spine_03'])this.set(n,e(p.spine,1/3).premultiply(this.D[n==='spine_01'?'pelvis':n==='spine_02'?'spine_01':'spine_02']))
    this.set('neck_01',after('spine_03',e(p.neck)))
    this.set('head',after('neck_01',e(p.head)))
    for(const s of ['_l','_r'])this.set('eye'+s,after('head',e([p.eyes[0],p.eyes[1],0])))
    for(const [i,[S,s,sign]] of sides.entries()){
      this.set('clavicle'+s,after('spine_03',e([0,0,p.shrug[i]*sign])))
      this.limb('arm',S,'upperarm'+s,'lowerarm'+s,V(p['hand'+S]),V(p['elbow'+S]))
      const hand=this.limbs['hand'+S]
      this.set('hand'+s,basis(V(p['aim'+S]),V(p['palm'+S])).multiply(hand.rest))
      p['curl'+S].forEach((curl,j)=>{
        const f=fingers[j],axis=this.limbs[f+S]
        let angle=0
        for(const [k,step] of (f==='thumb'?[.25,.5,.6]:[.95,1.25,.8]).entries()){
          angle+=curl*step*1.12
          this.set(f+'_0'+(k+1)+s,new T.Quaternion().setFromAxisAngle(axis,angle).premultiply(this.D['hand'+s]))
        }
      })
      const tilt=p['tilt'+S]+this.heel
      const turn=new T.Quaternion().setFromAxisAngle(V([0,1,0]),p['turn'+S])
      const foot=turn.clone().multiply(new T.Quaternion().setFromAxisAngle(V([1,0,0]),tilt))
      // El objetivo es el suelo bajo el tobillo. En punta, el tobillo sube.
      const target=V(p['foot'+S])
      target.y+=this.ankle+(this.ball.y-this.ball.clone().applyAxisAngle(V([1,0,0]),tilt).y)
      this.limb('leg',S,'thigh'+s,'calf'+s,target,V(p['knee'+S]))
      this.set('foot'+s,foot)
      this.set('ball'+s,turn.multiply(new T.Quaternion().setFromAxisAngle(V([1,0,0]),tilt-this.heel-p['tilt'+S]+p['toe'+S])))
    }
    for(const mesh of this.faces)for(const [n,i] of Object.entries(mesh.morphTargetDictionary))
      mesh.morphTargetInfluences[i]=Math.min(1,p.face[n]??0)
  }
}
