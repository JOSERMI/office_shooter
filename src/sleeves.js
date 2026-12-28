import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Replace the stacked cylindrical upper sleeves in the bind pose once.
// Keep shoulder straps, patches, hands, guards and all animation tracks.
// The new surface stays in the same skinned draw as the rest of the cloth.
const cache=new WeakMap()
function sleeve(bones,right,bare,lower=false){
  const side=right?'R':'L',upper=bones.findIndex(b=>b.name===(lower?'Fore':'Upper')+side)
  const fore=bones.findIndex(b=>b.name===(lower?'Hand':'Fore')+side)
  const shoulder=new T.Vector3().setFromMatrixPosition(bones[upper].matrixWorld)
  const elbow=new T.Vector3().setFromMatrixPosition(bones[fore].matrixWorld)
  const direction=elbow.clone().sub(shoulder),length=direction.length()
  const rings=lower?[[-.042,.072],[-.022,.09],[0,.096],[.039,.094],[length*.217,.086],[length*.25,.072],[length*.56,.064],[length*.84,.054]]:[[-.101,.0001],[-.094,.047],[-.076,.082],[-.041,.105],[0,.117],
    [.044,.119],[.078,.117],[.121,.114],[.141,.113],
    [.155,.111],[.163,.112],[.17,.114],[.18,.113],[.185,.108],[.19,.106]]
  if(!lower)for(let i=1;i<=12;i++){
    const t=i/12
    rings.push([.19+(length-.17)*t,.104-.018*t+.006*Math.sin(t*Math.PI*2)])
  }
  const n=14,geo=new T.CylinderGeometry(1,1,1,n,rings.length-1,true)
  const pos=geo.attributes.position,uv=geo.attributes.uv
  const ids=[],weights=[],dye=[],zone=[]
  for(let i=0;i<pos.count;i++){
    const j=Math.floor(i/(n+1)),[along,radius]=rings[j]
    const x=pos.getX(i),z=pos.getZ(i),a=2*Math.PI*(i%(n+1))/n
    const folds=bare?0:.0035*Math.sin(86*along+3*Math.cos(a*2))+.002*Math.cos(7*a+along*6)
    const muscle=bare&&!lower&&along>.078?.112-.026*(along-.078)/(length-.078)+.009*Math.sin((along-.078)/(length-.078)*Math.PI):radius
    const t=T.MathUtils.clamp(along/length,0,1)
    const flex=Math.sin(t*Math.PI)
    const profile=lower?.81+.085*flex:.82+.08*flex-.084*Math.max(0,2*t-1)
    const r=profile*muscle+folds*Math.min(1,j/4)
      +(!lower&&bare?.009*flex*Math.cos(a*2-.5):0)
    pos.setXYZ(i,r*x,-along,r*z*(bare?.98:1.026))
    // The final rows bend into the forearm, avoiding a hard elbow seam.
    const blend=lower?0:T.MathUtils.smoothstep(along,length-.052,length+.094)
    ids.push(upper,fore,0,0);weights.push(1-blend,blend,0,0)
    zone.push(lower?5:j===10||j===12?6:j===11?7:j>=14?5:1)
    const light=(.91+folds*23-.19*Math.max(0,-x*(right?1:-1))+.06*Math.sin(3*a))*(j===13&&!bare?.73:1)
    dye.push(.05*light,.152*light,.242*light)
    uv.setXY(i,2*(i%(n+1))/n,along*3)
  }
  geo.computeVertexNormals()
  for(let j=0;j<rings.length;j++){
    const a=j*(n+1),b=a+n,normal=geo.attributes.normal
    const v=new T.Vector3().fromBufferAttribute(normal,a).add(new T.Vector3().fromBufferAttribute(normal,b)).normalize()
    for(const i of [a,b])normal.setXYZ(i,v.x,v.y,v.z)
  }
  const transform=new T.Group()
  transform.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),direction.normalize())
  transform.position.copy(shoulder);transform.updateMatrix()
  geo.applyMatrix4(transform.matrix)
  geo.setAttribute('skinIndex',new T.BufferAttribute(new Uint16Array(ids),4))
  geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4))
  geo.setAttribute('color',new T.Float32BufferAttribute(dye,3))
  geo.setAttribute('_zone',new T.BufferAttribute(new Uint8Array(zone),1))
  return geo
}
export function fitSleeves(mesh,style){
  const geo=mesh.geometry,bones=mesh.skeleton.bones
  const bare=style===5||style===6
  if(!cache.has(geo))cache.set(geo,[])
  const options=cache.get(geo)
  if(!options[+bare]){
    const {skinIndex,_zone}=geo.attributes
    const indices=[],base=new T.BufferGeometry()
    for(const key in geo.attributes)base.setAttribute(key,geo.attributes[key])
    for(let i=0;i<geo.index.count;i+=3){
      const a=geo.index.getX(i)
      if(_zone.getX(a)===1&&bones[skinIndex.getX(a)].name.startsWith('Upper'))continue
      indices.push(a,geo.index.getX(i+1),geo.index.getX(i+2))
    }
    base.setIndex(indices)
    options[+bare]=mergeGeometries([base,sleeve(bones,false,bare),sleeve(bones,true,bare),
      sleeve(bones,false,bare,true),sleeve(bones,true,bare,true)])
  }
  return options[+bare]
}
