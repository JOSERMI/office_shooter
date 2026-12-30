import * as T from 'three'
import {teamTone} from './team-marks.js'

// One draw for ground contacts, one for team indicators. Copy root transforms
// in scene space after animation, before Three traverses the map for rendering.
export function actorMarks(footprint,shadow){
  const contacts=new T.InstancedMesh(footprint,shadow,10)
  const allies=new T.InstancedMesh(new T.OctahedronGeometry(.085),new T.MeshBasicMaterial({color:teamTone[0]}),10)
  const meshes=[contacts,allies]
  for(const mesh of meshes){
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.count=0
  }
  const root=new T.Matrix4(),instance=new T.Matrix4()
  const flat=new T.Matrix4().makeRotationX(-Math.PI/2)
  const overhead=new T.Matrix4().makeTranslation(0,2.19,0)
  function update(scene,actors,team=0){
    allies.material.color.setHex(teamTone[team])
    contacts.count=allies.count=0
    for(const slot of actors){
      const {actor}=slot
      if(!actor.visible||actor.parent!==scene)continue
      if(slot.body){
        const {x,z}=slot.body.pose
        root.makeRotationY(actor.rotation.y)
        root.setPosition(x,slot.body.floor,z)
        flat.setPosition(0,.032,actor.advance ? .32 : -.77)
        contacts.setMatrixAt(contacts.count++,instance.multiplyMatrices(root,flat))
        continue
      }
      root.compose(actor.position,actor.quaternion,actor.scale)
      flat.setPosition(0,slot.groundY,0)
      contacts.setMatrixAt(contacts.count++,instance.multiplyMatrices(root,flat))
      if(slot.ally)allies.setMatrixAt(allies.count++,instance.multiplyMatrices(root,overhead))
    }
    for(const mesh of meshes){
      if(mesh.parent!==scene)scene.add(mesh)
      mesh.visible=mesh.count>0
      if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
    }
  }
  function hide(){contacts.visible=allies.visible=false}
  return {contacts,allies,update,hide}
}
