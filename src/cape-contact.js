import {Matrix4,Vector3} from 'three'
import {level} from './maps.js'

// Each obstacle contributes one supporting plane facing the player. All
// three vertices of a triangle stay on its safe side, even at box corners.
// Pushing individual points to different faces can cut right through a box.
// Allow for container hinges, door frames, corner posts and parapet trim
// beyond the movement boxes. Only the cloth uses this extra clearance.
const trim={blue:.06,red:.06,house:.14,vent:.112,pallet:.065,box:.065}
const gap=.025,reach=2.2
export function contacts(mesh,rows,cols){
  const pos=mesh.geometry.attributes.position,stride=cols+1
  const inverse=new Matrix4(),point=new Vector3(),world=new Float32Array(pos.count*3)
  const bottom=new Float32Array(rows+1),planes=[]
  let count=0
  function add(nx,nz,limit,height=Infinity){
    const plane=planes[count]??={}
    plane.x=nx;plane.z=nz;plane.limit=limit+gap;plane.height=height+gap
    count++
  }
  return function resolve(p,map){
    const px=p.x,pz=p.z,w=map.width/2-.04,d=map.depth/2-.04
    count=0
    if(px-w>-reach)add(-1,0,-w)
    if(px+w<reach)add(1,0,-w)
    if(pz-d>-reach)add(0,-1,-d)
    if(pz+d<reach)add(0,1,-d)
    for(const b of map.blocks){
      if(px<b.left-reach||px>b.right+reach||pz<b.near-reach||pz>b.far+reach)continue
      const pad=trim[b.kind]??0
      const left=b.left-pad,right=b.right+pad,near=b.near-pad,far=b.far+pad
      const x=Math.max(left,Math.min(right,px)),z=Math.max(near,Math.min(far,pz))
      const dx=px-x,dz=pz-z,dist=Math.hypot(dx,dz)
      if(dist>reach)continue
      if(dist>0)add(dx/dist,dz/dist,(x*dx+z*dz)/dist,b.h)
      else{
        // A remote pose interpolated across a corner can land inside.
        const nearest=Math.min(px-left,right-px,pz-near,far-pz)
        if(nearest===px-left)add(-1,0,-left,b.h)
        else if(nearest===right-px)add(1,0,right,b.h)
        else if(nearest===pz-near)add(0,-1,-near,b.h)
        else add(0,1,far,b.h)
      }
    }
    // Resolve after the actual bone pose, including crouch and death.
    mesh.updateWorldMatrix(true,false)
    const matrix=mesh.matrixWorld
    inverse.copy(matrix).invert()
    bottom.fill(Infinity)
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i).applyMatrix4(matrix).toArray(world,3*i)
      const j=Math.floor(i/stride)
      bottom[j]=Math.min(bottom[j],point.y)
    }
    for(let row=0;row<=rows;row++){
      // Include the neighbour rows so triangles crossing the top edge
      // cannot clip. Panels wholly above low cover still swing freely.
      const yMin=Math.min(bottom[row-1]??Infinity,bottom[row],bottom[row+1]??Infinity)
      if(!count&&yMin>.21)continue
      for(let i=row*stride;i<(row+1)*stride;i++){
        const k=i*3
        let x=world[k],z=world[k+2],moved=false
        for(let j=0;j<count;j++){
          const b=planes[j]
          if(yMin>b.height)continue
          const distance=b.x*x+b.z*z-b.limit
          if(distance>=.05)continue
          // Compress the last five centimetres smoothly, retaining folds.
          const push=.05*Math.exp((distance-.05)*20)-distance
          x+=push*b.x;z+=push*b.z;moved=true
        }
        if(moved&&count>1){
          // Sliding against a second wall may have crossed the first.
          // Clip the segment from the legal actor centre to the slide.
          let keep=1
          for(let j=0;j<count;j++){
            const b=planes[j]
            if(yMin>b.height)continue
            const end=b.x*x+b.z*z-b.limit
            if(end>=0)continue
            const start=b.x*px+b.z*pz-b.limit
            if(start>0)keep=Math.min(keep,start/(start-end))
          }
          x=px+(x-px)*keep;z=pz+(z-pz)*keep
        }
        const y=Math.max(world[k+1],level(x,z,map)+gap)
        if(!moved&&y===world[k+1])continue
        point.set(x,y,z).applyMatrix4(inverse)
        pos.setXYZ(i,point.x,point.y,point.z)
      }
    }
  }
}
