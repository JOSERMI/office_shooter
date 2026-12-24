export function pose(actor,p,dt,using,dead){
 const b=actor.bones
 const s=actor.motion??={phase:0,move:0,low:0,fall:0,air:0,last:0}
 const blend=(a,v)=>a+(v-a)*Math.min(1,dt*14)
 if(!dead)s.fall=0
 else s.fall=Math.min(1,s.fall+dt*2.2)
 const air=p.y>.02
 s.air=blend(s.air,+air)
 if(s.last&&!air)s.land=1
 s.last=air;s.land=Math.max(0,(s.land||0)-dt*5)
 s.low=blend(s.low,+!!p.crouch)
 const speed=Math.min(5.5,Math.hypot(p.vx||0,p.vz||0))
 s.move=blend(s.move,p.moving&&!air?Math.min(1,speed/3):0)
 s.phase+=speed*dt*2.98
 const wave=Math.sin(s.phase)*s.move
 const side=speed?((p.vx||0)*Math.cos(p.yaw)+(p.vz||0)*Math.sin(p.yaw))/speed:0
 const crouch=s.low*.94+s.land*.29
 for(const [leg,knee,sign] of [[b.left,b.kneeL,1],[b.right,b.kneeR,-1]]){
   const stride=wave*sign*.53
   const bend=crouch+Math.max(0,-Math.cos(s.phase)*sign)*s.move*.33
   leg.rotation.x=stride*(1-Math.abs(side)) + bend + s.air*(.51+sign*.21)
   leg.rotation.z=side*stride
   knee.rotation.x=-bend*1.93-s.air*.8
   leg.position.y=.9-.39*s.low-.065*s.land-.095*stride*stride
 }
 b.upper.position.y=.92-.43*s.low+.02*Math.abs(wave)-.07*s.land
 b.upper.rotation.x=-s.low*.23+(p.hurt||0)*.55-.09*s.move
 b.upper.rotation.y=wave*.09
 b.shoulders.rotation.x=blend(b.shoulders.rotation.x,using?-.92:p.reload?-.5:(p.pitch||0)+(p.flash||0)*.68)
 b.shoulders.rotation.z=blend(b.shoulders.rotation.z,p.reload?-.47:0)
 actor.rotation.order='YXZ'
 actor.rotation.x=-s.fall*Math.PI*.47
 actor.position.y+=s.fall*.17
 return s.fall<1
}
