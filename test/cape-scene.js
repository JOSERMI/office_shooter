import * as T from 'three'
import {maps} from '../src/maps.js'
import {world} from '../src/world.js'
import {hangCape} from '../src/cape.js'
import {collection} from '../src/rig-library.js'
import {reflections} from '../src/outfitting.js'
import {clothAtlas,faceAtlas} from '../src/face-atlas.js'

window.compare=async function(){
  const [lib]=await Promise.all([collection(),faceAtlas(),clothAtlas()])
  const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  gl.setSize(1440,800)
  document.body.prepend(gl.domElement)
  const scene=world(0),camera=new T.PerspectiveCamera(40,.9,.025,270)
  scene.environment=reflections()
  const sun=new T.DirectionalLight(0xffefd6,1.8)
  sun.position.set(-4,6,-4);scene.add(sun)
  const player=lib.soldier(0,7)
  scene.add(player);player.equip(2,0)
  const fabric=hangCape(null,player,0)
  const p={x:.62,y:0,z:0,yaw:0,vz:-5,vx:0,weapon:2,moving:true}
  for(let i=0;i<51;i++){
    player.advance(p,1/60)
    fabric.advance(p,1/60)
  }
  const depths=[]
  gl.setScissorTest(true)
  for(const side of [0,1]){
    p.z=side?-1.662:-3.95
    player.position.set(p.x,0,p.z)
    fabric.advance(p,0,false,1,maps[0])
    const bounds=new T.Box3().setFromObject(fabric.mesh,true)
    depths.push(bounds.max.z-p.z)
    camera.position.set(p.x-3.05,1.22,p.z-.62)
    camera.lookAt(p.x,.985,p.z-.04)
    gl.setViewport(side*720,0,720,800)
    gl.setScissor(side*720,0,720,800)
    gl.render(scene,camera)
  }
  return depths
}
