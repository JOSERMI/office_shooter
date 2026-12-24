import {eye} from './maps.js'
import * as T from 'three'
import {world} from './world.js'
import {operator,hands} from './models.js'
import {maps} from './maps.js'
import {angle} from './sim.js'

function overlay() {
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xffe2aa,3.1)
  sun.position.set(-4,6,1)
  const rim=new T.DirectionalLight(0xbbe6ff,2.5)
  rim.position.set(2,3,-5)
  scene.add(new T.HemisphereLight(0xe0edff,0xb3c1d8,1.67),sun,rim)
  return scene
}
function flash(parent,x,y,z,size) {
  const light=new T.Mesh(new T.OctahedronGeometry(size),new T.MeshBasicMaterial({color:0xffec87}))
  light.position.set(x,y,z); light.scale.z=2.1;light.visible=false
  parent.add(light)
  return light
}
export function renderer(canvas) {
  const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  gl.autoClear=false
  gl.shadowMap.enabled=true
  gl.shadowMap.type=T.PCFShadowMap
  gl.shadowMap.autoUpdate=false
  const scenes=maps.map((_,i)=>world(i))
  const camera=new T.PerspectiveCamera(66,1,.04,230)
  const front=new T.PerspectiveCamera(42,1,.02,10)
  const title=overlay(), hero=operator(0)
  title.add(hero)
  const view=overlay(),gun=hands()
  view.add(gun)
  const muzzle=flash(gun,0,.02,-.998,.087)
  function bot(team) {
    const actor=operator(team)
    const shade=new T.Mesh(new T.CircleGeometry(.5,20),new T.MeshBasicMaterial({
      color:0x060e20,transparent:true,opacity:.34,depthWrite:false
    }))
    shade.rotation.x=-Math.PI/2; shade.position.y=.032; actor.add(shade)
    const fire=flash(actor,.106,1.42,-1.445,.117)
    const marker=new T.Mesh(new T.OctahedronGeometry(.085),new T.MeshBasicMaterial({color:0x51faff}))
    marker.position.y=2.19;actor.add(marker)
    return {actor,fire,marker}
  }
  const actors=Array.from({length:6},(_,i)=>bot(i<3?0:1))
  function draw(map,top) {
    gl.clear()
    gl.render(scenes[map],camera)
    if(top) {gl.clearDepth();gl.render(top,front)}
  }
  function panorama(id,thumb=false) {
    for(const {actor} of actors) actor.visible=false
    if(thumb) {
      camera.position.set(id?12:-10,id?8:7,id?11:14)
      camera.lookAt(id?0:1,2.3,-3)
      camera.fov=57
    } else {
      camera.position.set(id?10:-4,id?5.9:4.5,id?13.8:15.8)
      camera.lookAt(id?-5:1.3,2,-10)
      camera.fov=57
    }
    camera.updateProjectionMatrix()
    hero.position.set(front.aspect*.49,-1.43,-2.15)
    hero.rotation.y=1
    draw(id,thumb?null:title)
  }
  gl.setSize(448,252,false)
  camera.aspect=448/252
  const thumbnails=scenes.map((_,i)=>{
    gl.shadowMap.needsUpdate=true
    panorama(i,true)
    return canvas.toDataURL('image/jpeg',.9)
  })
  function resize() {
    const ratio=Math.min(1.4,devicePixelRatio,Math.sqrt(1920*1080/(innerWidth*innerHeight)))
    gl.setSize(Math.floor(innerWidth*ratio),Math.floor(innerHeight*ratio),false)
    camera.aspect=front.aspect=innerWidth/innerHeight
    front.updateProjectionMatrix()
  }
  resize()
  let previous=-1
  function frame(map,state,who,yaw,pitch,aim,dt,fov=74) {
    const p=state.players[who]
    for(const q of state.players) {
      const {actor,fire,marker}=actors[q.id]
      if(actor.parent!==scenes[map]) scenes[map].add(actor)
      actor.visible=!!(q.hp||q.seen) && q.id!==who
      if(!actor.visible) continue
      actor.position.set(q.x,q.y||0,q.z)
      actor.scale.y=q.crouch?.66:1
      actor.children[3].position.y=(.032-(q.y||0))/actor.scale.y
      actor.rotation.y=-q.yaw
      actor.walk(q.moving?Math.sin(state.time*13+q.id)*.51:0)
      marker.visible=q.team===p.team
      fire.visible=q.flash>.05
    }
    const bob=p.moving?Math.sin(state.time*13)*.023:0
    const kick=Math.max(0,p.flash-.013)
    camera.position.set(p.x,eye(p),p.z)
    camera.rotation.set(pitch,-angle(yaw),0,'YXZ')
    if(who!==previous){previous=who;camera.fov=fov}
    camera.fov+=((aim?fov*.68:fov)-camera.fov)*Math.min(1,dt*18)
    camera.updateProjectionMatrix()
    const reload=Math.sin(p.reload/1.55*Math.PI)
    gun.position.set((aim?0:.232)+bob*.56,(aim?-.18:-.301)-reload*.155+kick*.145+bob*.37,(aim?-.51:-.6)+kick*.64)
    gun.rotation.set(.016+kick*.35+reload*.58,aim?0:.148,-reload*1.08)
    muzzle.visible=kick>.048
    muzzle.rotation.z=state.time*78
    draw(map,p.hp?view:null)
  }
  return {panorama,thumbnails,resize,frame}
}
