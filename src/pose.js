import {follow} from './movement.js'
import {reloadTime} from './arsenal.js'

// All offsets are visual. The authoritative eye, hit volume and shot ray
// remain in the simulation. Exponential blends use seconds, including at 20 Hz.
export function pose(actor,p,dt,using,dead){
 const b=actor.bones,response=follow(actor,p,dt,dead)
 const s=actor.motion??={phase:0,move:0,low:0,fall:0,air:0,last:0,breath:(p.id||0)*.8}
 const blend=(a,v,rate=14)=>a+(v-a)*(1-Math.exp(-dt*rate))
 s.fall=dead?Math.min(1,s.fall+dt*2.2):0
 const air=p.y>(p.floor||0)+.02
 s.air=blend(s.air,+air)
 if(s.last&&!air)s.land=1
 s.last=air;s.land=Math.max(0,(s.land||0)-dt*5)
 s.low=blend(s.low,+!!p.crouch)
 const speed=Math.min(5.5,Math.hypot(p.vx||0,p.vz||0))
 s.move=blend(s.move,p.moving&&!air?Math.min(1,speed/3):0)
 s.phase+=speed*dt*2.98
 s.breath+=dt*(2.2+s.move)
 const wave=Math.sin(s.phase)*s.move,breath=Math.sin(s.breath)*(1-s.move)
 const yaw=p.yaw||0
 const side=speed?((p.vx||0)*Math.cos(yaw)+(p.vz||0)*Math.sin(yaw))/speed:0
 const forward=speed?((p.vx||0)*Math.sin(yaw)-(p.vz||0)*Math.cos(yaw))/speed:0
 const crouch=s.low*.94+s.land*.29
 for(const sign of [1,-1]){
   const leg=sign>0?b.left:b.right,knee=sign>0?b.kneeL:b.kneeR
   const stride=wave*sign*.53*(1-.55*s.low)
   const lift=Math.max(0,-Math.cos(s.phase)*sign)*s.move
   const bend=crouch+lift*.31
   leg.rotation.x=stride*forward+bend+s.air*(.51+sign*.21)
   leg.rotation.z=side*stride
   knee.rotation.x=-bend*1.93-s.air*.8
   // Keep the support sole level while the other foot swings. The knee
   // and ankle are offset forwards/backwards by 46 mm in the bind pose.
   const ankle=sign>0?b.ankleL:b.ankleR
   const a=leg.rotation.x,bendAngle=a+knee.rotation.x,roll=leg.rotation.z
   const projected=.42*Math.cos(a)-.046*Math.sin(a)+.374*Math.cos(bendAngle)+.046*Math.sin(bendAngle)
   leg.position.y=.106+projected*Math.cos(roll)-ankle.position.x*Math.sin(roll)+.12*lift+.24*s.air
   ankle.rotation.set(-bendAngle-.28*lift,0,-roll)
 }
 const tilt=p.pitch||0,kick=p.flash||0
 const t=typeof p.reload==='number'?p.reload/reloadTime(p.weapon??2):.5
 const reach=p.reload?Math.sin(Math.PI*Math.min(1,t)):0
 b.upper.position.y=.92-.41*s.low+.016*Math.abs(wave)-.07*s.land+.006*breath
 b.upper.rotation.x=-s.low*.23+(p.hurt||0)*.55-.09*s.move+response.pitch
 b.upper.rotation.y=wave*.09+response.twist
 b.upper.rotation.z=blend(b.upper.rotation.z,-.08*side*s.move+response.roll)
 b.head.rotation.set(blend(b.head.rotation.x,tilt*.62-.34*reach-(using?.54:0)+kick*.3-b.upper.rotation.x),
   -b.upper.rotation.y*1.32,.055+.025*wave)
 b.shoulders.rotation.x=blend(b.shoulders.rotation.x,using?-.92:tilt+kick*.91-.42*reach-b.upper.rotation.x+.009*breath)
 actor.blade?.animate(p,dt)
 b.shoulders.rotation.y=-response.twist*.92+(p.swing||0)*Math.sin((p.swing||0)*6)*1.5
 b.shoulders.rotation.z=blend(b.shoulders.rotation.z,-.54*reach+.036*wave)
 b.shoulders.position.z=blend(b.shoulders.position.z,kick*.56+.058*reach)
 const arm=b.support.rotation
 arm.set(blend(arm.x,using?-.61:-.54*reach),blend(arm.y,-.23*reach),blend(arm.z,-.23*reach))
 actor.rotation.order='YXZ'
 actor.rotation.x=-s.fall*Math.PI*.47
 actor.position.y+=s.fall*.17
 return s.fall<1
}
