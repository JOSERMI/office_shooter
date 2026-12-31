import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {containerTop} from './maps.js'

// One atlas and one draw for the entire set of wall panels and stencils.
// Each tile includes a gutter to limit colour bleed at grazing angles.
let sheet
function textures(){
  const c=document.createElement('canvas')
  c.width=c.height=1024
  const ctx=c.getContext('2d',{willReadFrequently:true})
  let seed=837
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const fill=(ink,...r)=>{ctx.fillStyle=ink;ctx.fillRect(...r)}
  const print=(ink,font,str,x,y)=>{
    ctx.fillStyle=ink;ctx.font='900 '+font+'px Arial';ctx.fillText(str,x,y)
  }
  for(let i=0;i<4;i++){
    ctx.save();ctx.translate(i%2*512,i>1?512:0)
    const black='#172126',white='#e1dfcc'
    if(i===0){
      for(let j=0;j<8;j++){
        const y=64*j
        fill(['#b88956','#c69969','#c79261'][j%3],0,y,512,64)
        for(let k=0;k<200;k++){
          const x=rand()*512
          fill(k%3?'#612d120f':'#fee7b71f',x,y+rand()*64,rand()*256,rand()*3)
        }
        fill('#53321c',0,y,512,4);fill('#f0c291',0,y+4,512,2)
        for(const x of [25,475])for(const d of [16,50])fill('#492717',x,y+d,5,5)
      }
      print('#403124',48,'↑↑',72,107)
      print('#403124',24,'TC / 18',72,142)
    }else if(i===1){
      fill('#49515a',0,0,512,512)
      for(let k=0;k<21;k++){
        fill('#141f2c',12,23+k*22,488,11)
        fill('#94a9b9',12,36+k*22,488,4)
      }
      for(const x of [9,247,488]){
        fill('#637582',x,6,15,501)
        for(let y=19;y<510;y+=95)fill(black,x+4,y,7,7)
      }
      fill('#d79834',305,79,145,78)
      print(black,35,'HV 04',323,129)
    }else if(i===2){
      fill('#c3beb2',0,0,512,512)
      for(let j=0;j<6;j++){
        fill('#77726b',0,j*86,512,2)
        fill('#ebe5d8',0,j*86+3,512,3)
        for(const x of [25,480])fill('#888886',x,j*86+19,5,5)
      }
      for(let j=0;j<160;j++)fill('#3e29180e',512*rand(),0,rand()*11,rand()*260)
      fill('#515766',0,411,512,101)
      fill('#eeb436',0,403,512,8)
    }else{
      fill(black,0,0,512,512)
      fill(white,20,20,472,472)
      fill(black,26,26,460,460)
      print(white,122,'TC 07',83,183)
      print(white,41,'CARGA   /   02',103,255)
      for(let j=0;j<45;j++)fill(white,76+j*8,284,rand()*7,69)
      ctx.save();ctx.transform(1,0,-.5,1,214,0)
      for(let j=0;j<7;j++)fill('#ffb731',40+j*65,393,35,66)
      ctx.restore()
    }
    const edge=ctx.createLinearGradient(0,0,0,512)
    for(const [v,k] of [[0,'#16100d80'],[.12,'#513b1600'],[.7,'#170a0900'],[1,'#2318148c']])edge.addColorStop(v,k)
    fill(edge,0,0,512,512)
    const pixels=ctx.getImageData(i%2*512,i>1?512:0,512,512)
    for(let j=0;j<pixels.data.length;j+=4){
      const d=rand()*24-12
      for(let k=0;k<3;k++)pixels.data[j+k]+=d
    }
    ctx.putImageData(pixels,i%2*512,i>1?512:0)
    ctx.restore()
  }
  sheet=new T.CanvasTexture(c);sheet.colorSpace=T.SRGBColorSpace
  return sheet
}
export function panels(scene,map,night){
  const pieces=[]
  function face(tile,x,y,z,w,h,yaw,tint=0xffffff){
    const plane=new T.PlaneGeometry(w,h)
    const uv=plane.attributes.uv
    for(let i=0;i<4;i++)uv.setXY(i,(tile%2)*.5+.01+.48*uv.getX(i),(tile>1?0:.5)+.01+.48*uv.getY(i))
    const rgb=new T.Color(tint).toArray()
    plane.setAttribute('color',new T.Float32BufferAttribute([...rgb,...rgb,...rgb,...rgb],3))
    pieces.push(plane.rotateY(yaw).translate(x,y,z))
  }
  for(const b of map.blocks)for(let j=0;j<4;j++){
    const yaw=j*Math.PI/2,width=j%2?b.d:b.w,depth=j%2?b.w:b.d
    const panel=(tile,u,y,w,h,push,tint)=>face(tile,
      b.x+Math.sin(yaw)*(depth/2+push)+Math.cos(yaw)*u,y,
      b.z+Math.cos(yaw)*(depth/2+push)-Math.sin(yaw)*u,w,h,yaw,tint)
    if(['box','pallet'].includes(b.kind)){
      const count=width>3?2:1
      for(let k=0;k<count;k++)panel(0,(k-(count-1)/2)*width/count,b.h/2,width/count-.15,b.h-.15,-.042,b.kind==='box'?0xffefdb:0x8da899)
    }else if(b.kind==='stack'){
      const h=b.h-containerTop
      panel(0,0,containerTop+h/2,width-.15,h-.15,-.042,0xffefdb)
    }else if(b.kind==='roof')continue
    else if(b.kind==='vent'){
      panel(1,0,b.h*.5,width*.88,b.h*.73,.064,0xabbedd)
    }else if(b.kind==='house'){
      panel(2,0,b.h/2,width-.04,b.h-.05,.012,night?0xaab6d2:0xf4ede0)
      if(j%2===0)panel(3,-width*.16,1.54,.72,.52,.032)
    }else if(width>depth){
      panel(3,-width*.28,1.76,1.08,.69,.048)
    }
  }
  const walls=new T.Mesh(mergeGeometries(pieces),new T.MeshLambertMaterial({map:sheet||textures(),vertexColors:true}))
  walls.receiveShadow=true
  scene.add(walls)
}
