import * as T from 'three'
import {group,contour,bar,box,piece} from './shapes.js'

const guard=0x343b3e,edge=0x746853,seam=0x111618

// The control points describe curled phalanges in the coordinate system
// of the grip. A tapered tube closes the fingertip with one shared surface.
function finger(parent,color,r,points){
  const joints=points.map(p=>new T.Vector3(...p)),path=[]
  // Round the bend on either side of each knuckle, keeping fixed endpoints.
  for(let i=0;i<joints.length;i++){
    const v=joints[i]
    if(i===0||i===joints.length-1)path.push(v)
    else path.push(v.clone().lerp(joints[i-1],.24),v.clone().lerp(joints[i+1],.24))
  }
  const n=path.length-1,sides=7
  const geo=new T.CylinderGeometry(1,1,1,sides,n,true)
  const p=geo.attributes.position,u=new T.Vector3(0,1,0),v=new T.Vector3(),d=new T.Vector3()
  for(let i=0;i<=n;i++){
    const center=path[i]
    d.subVectors(path[Math.min(i+1,n)],path[Math.max(0,i-1)]).normalize()
    v.crossVectors(u,d).normalize()
    u.crossVectors(d,v).normalize()
    const size=r*(i===n?.035:i===n-1?.78:1.03-.12*i/n-(i%2?.06:0))
    for(let j=0;j<=sides;j++){
      const k=(n-i)*(sides+1)+j
      const q=center.clone().addScaledVector(u,p.getX(k)*size).addScaledVector(v,p.getZ(k)*size)
      p.setXYZ(k,q.x,q.y,q.z)
    }
  }
  geo.computeVertexNormals()
  const part=piece(parent,geo,color,0,0,0,1,1,1)
  part.userData.nearOnly=true
  return part
}

// Center on the grip axis, not the wrist. Palms stay on the Hand bones,
// curled fingers follow the existing Fingers tracks during reloads.
export function grip(palm,digits,color,right,x,y,z){
  const base=group(palm,x,y,z),tips=group(digits,x,y,z)
  if(right){
    const pad=contour(base,color,[
      [-.073,.024,.03,.018],[-.054,.039,.044,.016],[-.011,.042,.051,.011],
      [.023,.041,.051,.004],[.049,.033,.038,.011],[.057,.018,.026,.018]
    ],12)
    pad.position.x=.039
    pad.rotation.z=-.12
    for(let i=0;i<4;i++){
      const h=.035-i*.029,k=i===3?.012:.0146
      const reach=i===0?.109:.079-i*.004
      const a=[.052,h,-.008],b=[.054,h+.002,-.04]
      const c=[i===0?.042:.025,h+.001,-reach]
      const d=[i===0?.004:-.018,h-.004,-reach+.008]
      const e=[i===0?-.009:-.032,h-.003,-reach+.025]
      finger(tips,color,k,[a,b,c,d,e])
      bar(tips,guard,[.067,h,-.024],[.064,h,-.042],.018,.008)
      box(tips,edge,.074,h,-.03,.003,.004,.014)
    }
    finger(base,color,.021,[[.039,.006,.039],[.014,.03,.044],[-.026,.048,.019],[-.041,.049,-.011],[-.04,.045,-.048]])
    for(let i=0;i<3;i++)bar(base,seam,[.075,.014-i*.016,.016],[.071,.009-i*.016,.034],.003)
  }else{
    const pad=contour(base,color,[[-.047,.032,.049,.009],[-.036,.057,.061,.006],
      [-.013,.068,.066],[.009,.062,.062],[.021,.044,.049]],12)
    pad.position.x=-.012
    pad.rotation.z=-.19
    for(let i=0;i<4;i++){
      const depth=-.047+i*.031,reach=[.078,.087,.076,.059][i]
      const k=.0159-i*.0007
      finger(tips,color,k,[[.001,-.019,depth],[.045,-.021,depth],
        [.071,.006,depth-.001],[.069,reach*.74,depth-.004],[.052,reach,depth-.007],[.042,reach+.001,depth-.007]])
      bar(tips,guard,[.083,.006,depth],[.082,.023,depth-.002],.018,.008)
      bar(base,guard,[-.069,-.019,depth],[-.078,.005,depth],.019,.012)
      box(base,edge,-.083,-.001,depth,.004,.005,.014)
    }
    finger(base,color,.023,[[-.068,-.009,.043],[-.075,.026,.029],[-.067,.063,.005],
      [-.059,.081,-.033],[-.048,.076,-.066]])
    bar(base,seam,[-.083,.026,.034],[-.079,.061,.008],.006)
  }
}
