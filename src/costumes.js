import {shirt} from './garments.js'
import {sculptedHead} from './heads.js'
import {armor,tailored} from './tailor.js'
import * as T from 'three'
import {bake,bar,box,contour,cyl} from './shapes.js'

// Meshes use the bind coordinates of Guardia. Forward is -Z. Share a
// single baked head and jacket between both levels of detail per team.
const black=0x111924,white=0xf3ede0,gold=0xfbbb44,red=0x9e2430
const skin=[,,,0xc0815e,0xb97854,0xa66440,0xbd815e,black,0xc69170,0xd89d82,0xbb7b50,0x759668,0x85709c,0x4a5461]
export const sleeves=[,,,0x71c6eb,0x149ed3,skin[5],skin[6],0x27322f,0xe2eced,0x17111c,0xe4d4b0,0x405347,0x3e324e,0x2b3540]
const sphere=new T.SphereGeometry(1,12,8),tuft=new T.SphereGeometry(1,7,5)
function oval(g,c,x,y,z,w,h,d,small=false){
  const part=box(g,c,x,y,z,w,h,d)
  part.geometry=small?tuft:sphere
  return part
}
const fleece=[0xe1d4b9,0xf7ebcc,0xcbbb99]
function wool(g,y,rx,rz,z,n,size){
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n+y*4
    const part=oval(g,fleece[i%3],rx*Math.sin(a),y+.012*Math.cos(a*3),z+rz*Math.cos(a),
      size,size*(1+.16*Math.sin(i*4)),size,true)
    part.userData.fabric=true
  }
}
function jacket(id,team){
  const g=new T.Group(),base=sleeves[id],tone=skin[id],a=team?0xff5432:0x39dcff
  const bare=id===5||id===6
  const panel=bare||id===9?tailored(g,id,tone):null
  const neck=id===9?.061:.073
  const neckline=contour(g,tone,[[.094,neck*1.45,.099,-.032],[.146,neck*1.18,.078,-.038],[.181,neck,neck,-.049],[.216,neck,.066,-.062],[.25,neck*1.13,.071,-.079]],22)
  neckline.userData.fabric=false
  if(id===3||id===4){
    cyl(g,black,0,.148,-.03,.117,.034,18).scale.z*=.88
    for(const s of [-1,1])bar(g,black,[0,.081,-.166],[s*.103,.147,-.115],.022)
    const crest=contour(g,id===4?black:gold,[[-.032,.004,.004],[-.018,.023,.005],[.005,.033,.006],[.039,.033,.006]],16)
    crest.position.set(-.125,.01,-.168);crest.rotation.y=.4
    if(id===3){
      for(const s of [-1,1])bar(g,0x27446b,[-.124,.008,-.177],[-.124+s*.016,.03,-.177-s*.006],.007)
      for(let j=-1;j<=1;j++)box(g,gold,-.125+.026*j,.066,-.148-.009*j,.016,.016,.012).rotation.z=.76
      box(g,black,.071,-.081,.184,.027,.158,.013)
      for(const s of [-1,1]){
        box(g,black,-.037+s*.04,-.081,.184,.022,.158,.013)
        box(g,black,-.037,-.081+s*.07,.184,.08,.021,.013)
      }
    }else{
      for(const s of [-1,1])bar(g,0x193966,[s*.219,.036,.112],[0,-.143,.185],.049)
      box(g,white,-.127,.017,-.177,.015,.055,.006).rotation.y=.4
    }
  }
  if([7,10,13].includes(id)){
    if(id===13){
      wool(g,.115,.202,.129,-.018,19,.072)
    }
    if(id===10){
      // Fold the fabric over the top seam where it meets the shoulder.
      for(let i=0;i<3;i++){
        const trim=oval(g,i===1?0x81222a:red,0,.124-i*.022,.108,.237,.045,.068)
        trim.userData.fabric=true
      }
    }
    if(id===7)armor(g)
  }
  if(id===8){
    for(const s of [-1,1]){
      const collar=contour(g,white,[[0,.003,.004],[.036,.031,.007],[.077,.048,.009],[.119,.032,.009]],16)
      collar.position.set(s*.055,.055,-.193)
      collar.rotation.set(.56,-s*.24,-s*.33)
    }
  }
  if(id===11||id===12){
    contour(g,id===11?0x41412d:0x2c2432,[[.127,.132,.116,-.034],[.151,.118,.108,-.04],[.178,.121,.107,-.043]],24)
  }
  // Team insignia and belt stay legible even for outfits without a vest.
  cyl(g,black,0,-.344,.024,.214,.074,18).scale.z*=.82
  for(const side of [-1,1]){
    if(side>0&&[7,10,13].includes(id))continue
    const z=side*(id===9?(side>0?.148:.114):id===13?.239:.208)
    box(g,a,0,-.281,z,.118,.046,.014,false)
    if(team)box(g,black,0,-.281,z+side*.011,.027,.027,.012).rotation.z=.785
    else for(const s of [-1,1])box(g,black,s*.013,-.281,z+side*.011,.014,.045,.012).rotation.z=s*.62
  }
  return [g,panel]
}

const wardrobe=new Map()
export function costume(team,style){
  const key=style*2+team
  if(!wardrobe.has(key)){
    const [base,panel]=style<3?[]:jacket(style,team)
    const body=base?bake(base,false,true):null
    const head=sculptedHead(team,style,skin[style])
    if(body){
      body.name='Outfit'
      const garment=panel??shirt(style,sleeves[style])
      if(garment)body.add(garment)
    }
    wardrobe.set(key,[body,head])
  }
  return wardrobe.get(key).map(part=>part?.clone())
}

// Preserve the GLB arms, legs, gloves and animation weights. Remove the
// original helmet and vest by joint rather than loading a second skeleton.
const cuts=[new WeakMap(),new WeakMap()]
export function fitCostume(actor,team,style){
  const trimmed=cuts[+(style>=3)]
  actor.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const geo=mesh.geometry
    if(!trimmed.has(geo)){
      const skip=mesh.skeleton.bones.map(b=>b.name==='Head'||style>=3&&['Neck','Chest','Spine'].includes(b.name))
      const {skinIndex,skinWeight}=geo.attributes
      const indices=[]
      for(let i=0;i<(geo.index?.count??skinIndex.count);i+=3){
        const a=geo.index?.getX(i)??i
        const bone=skinWeight.getX(a)>=skinWeight.getY(a)?skinIndex.getX(a):skinIndex.getY(a)
        if(!skip[bone])indices.push(a,geo.index?.getX(i+1)??(i+1),geo.index?.getX(i+2)??(i+2))
      }
      const result=new T.BufferGeometry()
      for(const [k,v] of Object.entries(geo.attributes))result.setAttribute(k,v)
      trimmed.set(geo,result.setIndex(indices))
    }
    mesh.geometry=trimmed.get(geo)
    if(!mesh.geometry.index.count)mesh.visible=false
  })
  const [jacket,head]=costume(team,style)
  if(jacket)actor.getObjectByName('Chest').add(jacket)
  actor.getObjectByName('Head').add(head)
}
