// Bundled in the benchmark's source root, never in the game.
import {renderer} from './src/render.js'
import {maps,blocked} from './src/maps.js'
import {Game} from './src/sim.js'
import {faceAtlas,clothAtlas} from './src/face-atlas.js'

const {textiles,high,cast}=window.trial??{}
const canvas=document.querySelector('canvas'),engine=renderer(canvas,high?'alto':'equilibrado')
engine.adapt(false,60)
const gl=canvas.getContext('webgl2'),debug=gl.getExtension('WEBGL_debug_renderer_info')
const gpu=gl.getParameter(debug?debug.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
const next=()=>new Promise(requestAnimationFrame)
window.measure=async map=>{
  await Promise.all([engine.preload(map),faceAtlas(),clothAtlas()])
  const game=new Game(map,711,false,false,5)
  const [me,...others]=game.players
  const styles=!textiles?[7,9,3,8,6,10,13,4,11]:!cast?Array(9).fill(13)
    :map?[4,12,13,8,1,2,10,11,0]:[3,6,9,0,5,7,8,2,1]
  const lanes=[-1.05,0,1.05,-5.5,-3.35,-.43,.6,3.35,5.5]
  Object.assign(me,{x:0,z:maps[map].depth/2-.42,yaw:0,weapon:2})
  for(const [i,p] of others.entries()){
    const distance=i<3?3:Math.abs(lanes[i])<1?5.82:5.04
    if(textiles)p.glove=cast?i%3:2
    Object.assign(p,{seen:true,style:styles[i],weapon:2,moving:true,z:me.z-distance})
  }
  const frames=[],cpu=[],triangles=[],calls=[]
  let prior,skinned
  for(let i=-48;i<(textiles?240:150);i++){
    const now=await next(),t=i/60
    game.time=10+t
    for(const [j,p] of others.entries()){
      const phase=t*3+j
      p.x=lanes[j]+.097*Math.sin(phase)
      if(blocked(maps[map],p.x,p.z))throw Error("posición inválida "+j)
      p.vx=.291*Math.cos(phase);p.vz=2.1
      p.yaw=Math.PI+.38*Math.sin(phase)
      p.crouch=j%3===1&&i>=35&&i<74
    }
    const start=performance.now()
    engine.frame(map,game,0,0,-.08,false,1/60)
    const elapsed=performance.now()-start
    if(i>=0){
      const s=engine.stats()
      skinned=s.skinned
      frames.push(now-prior);cpu.push(elapsed);triangles.push(s.triangles);calls.push(s.drawCalls)
    }
    prior=now
  }
  return {gpu,width:canvas.width,height:canvas.height,skinned,frames,cpu,triangles,calls}
}
