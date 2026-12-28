// Visual response only. Inputs are in metres and seconds. Filter the
// velocity before differencing so sparse remote samples don't kick the rig.
export function follow(actor,p,dt,dead){
  const yaw=p.yaw||0,s=Math.sin(yaw),c=Math.cos(yaw)
  const vx=p.vx||0,vz=p.vz||0
  const f=actor.follow??={x:vx,z:vz,yaw,twist:0,roll:0,pitch:0,clock:(p.id||0)*1.47}
  if(dead){
    f.x=vx;f.z=vz;f.yaw=yaw;f.twist=f.roll=f.pitch=0
    return f
  }
  dt=Math.min(.1,Math.max(0,dt))
  const ease=1-Math.exp(-12*dt)
  const localX=(vx-f.x)*c+(vz-f.z)*s
  const localZ=(vx-f.x)*s-(vz-f.z)*c
  const delta=yaw-f.yaw
  const spin=Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(.008,dt)
  const clamp=x=>Math.max(-1,Math.min(1,x))
  f.clock+=dt*2.32
  f.roll+=(-.097*clamp(localX*.32)-.053*clamp(spin/5)-f.roll)*ease
  f.pitch+=(-.083*clamp(localZ*.34)-f.pitch)*ease
  f.twist+=(.156*clamp(spin/5)-f.twist)*ease
  f.x+=(vx-f.x)*ease;f.z+=(vz-f.z)*ease;f.yaw=yaw
  return f
}
