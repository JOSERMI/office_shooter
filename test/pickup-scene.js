import * as T from 'three'
import {world} from '../src/world.js'
import {reflections} from '../src/outfitting.js'
import {pickupModels} from '../src/pickup-models.js'

const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
gl.setSize(1440,720)
document.body.append(gl.domElement)
const camera=new T.PerspectiveCamera(36,2,.03,100)
const models=pickupModels()
window.preview=async id=>{
  const scene=world(id)
  await scene.detail()
  scene.environment=reflections()
  const z=id?10.5:13
  camera.position.set(0,1.18,z+2.22)
  camera.lookAt(0,.51,z)
  gl.render(scene,camera)
  const pickups=['cola','sandwich','pill'].map((kind,i)=>({kind,x:(i-1)*1.03,z,team:0}))
  models.update(scene,{pickups,time:0},{team:0,x:0,z:z+4},.65)
  gl.render(scene,camera)
  gl.render(scene,camera)
  const {calls,triangles}=gl.info.render
  models.hide()
  gl.render(scene,camera)
  const cost={calls:calls-gl.info.render.calls,triangles:triangles-gl.info.render.triangles}
  models.update(scene,{pickups,time:0},{team:0,x:0,z:z+4},.65)
  gl.render(scene,camera)
  return cost
}
