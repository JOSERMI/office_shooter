import {visible} from './maps.js'
export function locationMix(map,listener,source){
 const x=source.x-listener.x,z=source.z-listener.z,d=Math.hypot(x,z)
 const pan=(Math.cos(listener.yaw)*x+Math.sin(listener.yaw)*z)/Math.max(.01,d)
 return {pan:Math.min(1,Math.max(-1,pan)),gain:(visible(map,listener,source)?1:.24)/(1+d*.21)}
}
