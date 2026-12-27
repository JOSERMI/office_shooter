import * as T from 'three'
import {mechanism} from './models.js'
import {reloadTime} from './arsenal.js'

export function animatedArm(file,id,first=true){
  const root=file.scene.clone(),receiver=root.getObjectByName('Receiver')
  const mixer=new T.AnimationMixer(root)
  const clips=file.animations.map(clip=>{
    const action=mixer.clipAction(clip).setLoop(T.LoopOnce,1).play()
    action.paused=true
    return action
  })
  const cycle=mechanism(id)
  root.muzzle=receiver.userData.muzzle
  root.tip=root.getObjectByName('Muzzle')
  for(const name of ['SupportHand','TriggerHand'])root.getObjectByName(name).visible=first
  const durationCycle=file.animations.find(a=>a.name==='Cycle').duration
  let age=2,serial,last=0,remaining=0,flash=0,resting=false
  root.animate=(p,dt=0,motion=1)=>{
    if(p.flash>0&&(p.serial!=null?p.serial!==serial:p.flash>flash))age=Math.max(0,.105-p.flash)
    else age+=dt
    flash=p.flash||0;serial=p.serial
    const duration=reloadTime(id)
    if(p.reload===true)remaining=last===true&&remaining>0?Math.max(0,remaining-dt):duration
    else remaining=last===p.reload?Math.max(0,remaining-dt):p.reload||0
    last=p.reload
    const {drop,kick}=cycle({...p,reload:remaining},dt,motion)
    root.kick=kick
    // Once the mechanism is at rest, the arm's parent still tracks the
    // player. Only sample the local tracks again when a new action starts.
    const idle=!remaining&&!p.swap&&age>=durationCycle
    if(idle&&resting)return drop
    resting=idle
    for(const a of clips){
      const {name,duration:len}=a.getClip()
      a.enabled=name==='Cycle'?!remaining:name==='Reload'?!!remaining:true
      a.time=Math.max(0,Math.min(len,name==='Cycle'?age:name==='Reload'?len-remaining:len-(p.swap||0)))
    }
    mixer.update(0)
    return drop
  }
  root.animate({ammo:1})
  return root
}
