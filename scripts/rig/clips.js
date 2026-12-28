import * as T from 'three'
const {sin,cos,PI}=Math,turn=PI*2
const smooth=(x,a=0,b=1)=>T.MathUtils.smoothstep(x,a,b)
export function clip(name,duration,frames,sample){
  const times=[],values={}
  for(let i=0;i<=frames;i++){
    const t=i/frames
    times.push(t*duration)
    for(const [key,v] of Object.entries(sample(t))){
      const data=values[key]??=[]
      data.push(...(key.endsWith('.quaternion')?
        new T.Quaternion().setFromEuler(new T.Euler(...v,'YXZ')).toArray():v))
    }
  }
  const tracks=Object.entries(values).map(([key,data])=>{
    const Track=key.endsWith('.quaternion')?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
    return new Track(key,times,data)
  })
  return new T.AnimationClip(name,duration,tracks)
}
function gait(name,duration,stride,low=0,side=0){
  return clip(name,duration,20,t=>{
    const a=t*turn,step=sin(a)*stride
    const p={'Hips.position':[.012+.024*step,0,.025*low],
      'Spine.quaternion':[-.085-.11*low-.12*stride+.012*cos(a),.094*step,.033-.08*step*side]}
    let support=0
    for(const s of [-1,1]){
      const k=s>0?'R':'L',lift=Math.max(0,cos(a)*s)*stride
      const hip=.13+.82*low+step*s*(side?0:.72)+lift*.52
      const knee=-.24-1.6*low-.96*lift
      p['Thigh'+k+'.quaternion']=[hip,-.11*s,s*(.082+side*step*.58)]
      p['Calf'+k+'.quaternion']=[knee,0,0]
      // Solve once at export time. Cancel pitch and roll at the ankle
      // and place the weight-bearing sole on the floor in each keyframe.
      const rotation=angles=>new T.Quaternion().setFromEuler(new T.Euler(...angles,'YXZ'))
      const upper=rotation(p['Thigh'+k+'.quaternion'])
      const lower=upper.clone().multiply(rotation([knee,0,0]))
      const down=new T.Vector3(s*.011,-.408,-.046).applyQuaternion(upper)
        .add(new T.Vector3(s*.008,-.375,.046).applyQuaternion(lower))
      support=Math.max(support,.041+.106-down.y)
      const foot=lower.invert().multiply(rotation([-.31*lift,-.11*s,0]))
      p['Foot'+k+'.quaternion']=new T.Euler().setFromQuaternion(foot,'YXZ').toArray().slice(0,3)
      p['Toe'+k+'.quaternion']=[.2*lift,0,0]
    }
    p['Hips.position'][1]=support
    return p
  })
}
function upper(name,duration,tilt,roll,reach,mode='action'){
  return clip(name,duration,20,t=>{
    const k=mode==='hold'?1:smooth(t,0,.28)*(1-smooth(t,.69,1))
    const h=mode==='hold'?0:k*sin(PI*t)
    return {'Carry.quaternion':[k*tilt,0,k*roll],
      'UpperL.quaternion':[-.14*reach*k,-.14*reach*k,-.08*reach*h],
      'ForeL.quaternion':[-.49*reach*h,-.17*reach*k,-.19*reach*h],
      'HandL.quaternion':[.23*reach*k,.35*h,-.31*reach*h],
      'FingersL.quaternion':[.32*reach*h,0,0],
      'Head.quaternion':[tilt*k*.48,.063*h,-roll*k*.21]}
  })
}
export const actions=[
  gait('Idle',3.1,0),gait('Walk',.94,.43),gait('Run',.65,.78),
  gait('Strafe',.8,.62,0,1),gait('Crouch',2.8,0,1),gait('Sneak',1.1,.35,1),
  clip('Jump',.64,12,t=>({
    'Hips.position':[0,.93,0],
    'ThighL.quaternion':[.39+.46*sin(PI*t),0,-.05],
    'ThighR.quaternion':[.21+.32*sin(PI*t),.07,.13],
    'CalfL.quaternion':[-.83,0,0],'CalfR.quaternion':[-1.01,0,0],
    'FootL.quaternion':[.14,0,0],'FootR.quaternion':[.22,0,0]
  })),
  clip('Land',.26,10,t=>{
    const k=sin(PI*t)
    return {'Hips.position':[0,.93-k*.124,0],'Spine.quaternion':[-k*.16,0,0],
      'ThighL.quaternion':[.54*k,0,0],'ThighR.quaternion':[.54*k,0,0],
      'CalfL.quaternion':[-1.08*k,0,0],'CalfR.quaternion':[-1.08*k,0,0],
      'FootL.quaternion':[.54*k,0,0],'FootR.quaternion':[.54*k,0,0]}
  }),
  upper('Ready',1,-.027,0,0,'hold'),upper('AimDown',.24,.013,.058,0,'hold'),
  upper('Reload',1.55,-.32,-.55,1),upper('Insert',.56,-.25,-.54,.73),
  upper('Draw',.38,-.84,.22,.51),upper('Use',1,-.96,-.12,1,'hold'),
  clip('Fire',.15,8,t=>({'Chest.quaternion':[.078*sin(PI*t)*(1-t),.011*sin(PI*t),0]})),
  clip('Hit',.27,9,t=>({'Neck.quaternion':[.18*sin(PI*t),0,.13*sin(turn*t)]})),
  clip('Fall',.83,22,t=>{
    const k=smooth(t,.03,.82),curl=sin(PI*t)
    return {'Hips.position':[.08*k,.93-.74*k+.048*sin(t*19)*k,.35*k],
      'Hips.quaternion':[-1.42*k,.18*k,.19*k],
      'Spine.quaternion':[-.28*curl,0,-.21*k],
      'ThighR.quaternion':[.41*curl+.11*k,.12,.21*k],
      'ThighL.quaternion':[.59*curl+.2*k,-.2,-.25*k],
      'CalfR.quaternion':[-.83*curl,0,0],'CalfL.quaternion':[-1.12*curl,0,0]}
  })
]
