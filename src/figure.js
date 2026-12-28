import * as T from 'three'
import {contour,group} from './shapes.js'

// Ring measurements in bind space. The seat rounds out behind the pelvis,
// narrowing towards the inseam where both upper legs pivot.
export function pelvis(parent,color){
  return contour(parent,color,[
    [.769,.085,.074,.013],[.8,.148,.104,.017],[.852,.19,.137,.024],
    [.889,.205,.149,.02],[.924,.211,.145,.013],[.967,.203,.134,.008],
    [1.007,.194,.129,0]
  ],18)
}

export function lowerArm(g,color,elbow,hand){
  const d=new T.Vector3(...hand).sub(new T.Vector3(...elbow))
  const n=d.length()
  const pivot=group(g,...elbow)
  pivot.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
  contour(pivot,color,[[-.048,.047,.048],[-.022,.064,.066],[.022,.076,.075],
    [n*.19,.08,.077],[n*.31,.077,.07],[n*.48,.069,.063],
    [n*.64,.057,.054],[n*.82,.048,.049]],12)
}
