import {sculptedHead} from './heads.js'
import {armor,tailored} from './tailor.js'
import * as T from 'three'
import {bake,bar,box,contour,cyl,group} from './shapes.js'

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
  const rings=[[-.416,.193,.132,.04],[-.302,.199,.149,.032],[-.217,.202,.143,.021],
    [-.101,.239,.16,.012],[.014,.258,.18,0],[.095,.266,.144,-.014],[.147,.18,.115,-.025],[.169,.089,.085,-.038]]
  const core=bare||id===9?tailored(g,id,tone):contour(g,id===7?0x104c38:base,rings,40)
  const neck=id===9?.061:.073
  const neckline=contour(g,tone,[[.094,neck*1.45,.099,-.032],[.146,neck*1.18,.078,-.038],[.181,neck,neck,-.049],[.216,neck,.066,-.062],[.25,neck*1.13,.071,-.079]],22)
  neckline.userData.fabric=false
  if(id===3){
    // The stripes wrap around the entire shirt, including the back.
    const geo=core.geometry,idx=geo.index,p=geo.attributes.position,blue=[],pale=[]
    for(let i=0;i<idx.count;i+=3){
      const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)]
      const x=tri.reduce((n,j)=>n+p.getX(j),0)/3
      ;(Math.round(Math.abs(x)/.083)%2?blue:pale).push(...tri)
    }
    const stripe=core.clone()
    stripe.geometry=geo.clone().setIndex(pale);stripe.userData.tint=white
    core.geometry.setIndex(blue)
    // The coarse mesh keeps the same vertical bands.
    core.userData.coarse=core.geometry;stripe.userData.coarse=stripe.geometry
    g.add(stripe)
  }
  if(id===3||id===4){
    cyl(g,black,0,.148,-.03,.117,.034,18).scale.z*=.88
    for(const s of [-1,1])bar(g,black,[0,.081,-.166],[s*.103,.147,-.115],.022)
    box(g,id===4?black:gold,-.125,.01,-.163,.066,.069,.019).rotation.y=.4
    if(id===3){
      for(let j=-1;j<=1;j++)box(g,gold,-.125+.026*j,.066,-.148-.009*j,.016,.016,.012).rotation.z=.76
      box(g,black,.071,-.081,.184,.027,.158,.013)
      for(const s of [-1,1]){
        box(g,black,-.037+s*.04,-.081,.184,.022,.158,.013)
        box(g,black,-.037,-.081+s*.07,.184,.08,.021,.013)
      }
    }else{
      for(const s of [-1,1])bar(g,0x193966,[s*.219,.036,.112],[0,-.143,.185],.049)
      box(g,white,-.127,.01,-.177,.022,.067,.009).rotation.y=.4
    }
  }
  if([7,10,13].includes(id)){
    const cape=group(g,0,.105,.135)
    contour(cape,id===13?fleece[0]:id===10?red:0x11513d,[[-.87,.33,.063,.175],[-.73,.314,.056,.16],[-.39,.287,.045,.107],[-.14,.28,.06,.056],[.054,.18,.06,-.013]],18)
    for(let i=-2;i<=2;i++)bar(cape,id===13?fleece[2]:id===10?0x841625:0x0d382a,[i*.059,.001,.064],[i*.115,-.851,.222],.025)
    if(id===13){
      for(let j=0;j<5;j++)wool(g,.067-j*.086,.193,.144,0,15,.078)
      wool(g,.12,.233,.134,-.018,16,.094)
      for(let j=-4;j<=4;j++)oval(cape,fleece[(j+4)%3],j*.072,-.84,.184,.066,.074,.057,true)
      for(const s of [-1,1])bar(g,black,[s*.153,.153,-.194],[s*.122,-.296,-.211],.045)
    }
    if(id===10)bar(g,red,[-.178,.146,-.119],[.164,-.335,-.164],.12,.116)
    if(id===7)armor(g)
  }
  if(id===8){
    for(const s of [-1,1])bar(g,white,[0,.047,-.191],[s*.119,.153,-.115],.077)
    box(g,red,0,.049,-.206,.05,.05,.042).rotation.z=.77
    box(g,red,0,-.102,-.184,.054,.296,.035).rotation.x=-.15
    box(g,0x165a91,-.119,-.048,-.16,.075,.103,.022).rotation.y=.43
  }
  if(id===11||id===12){
    const c=id===11?0x913c30:0xc375ee
    for(let j=0;j<4;j++)bar(g,c,[.1,.087-j*.038,-.166],[-.053,-.026-j*.041,-.177],.014)
    box(g,black,-.131,.001,-.165,.082,.091,.02)
    for(const sign of [-1,1])box(g,c,-.131,.001,-.18,.018,.073,.01).rotation.z=sign*.79
  }
  // Team insignia and belt stay legible even for outfits without a vest.
  cyl(g,black,0,-.344,.024,.214,.074,18).scale.z*=.82
  for(const side of [-1,1]){
    const z=side*(id===9?(side>0?.148:.114):side===1&&[7,10,13].includes(id)?.35:id===13?.239:.208)
    box(g,a,0,-.281,z,.118,.046,.014,false)
    if(team)box(g,black,0,-.281,z+side*.011,.027,.027,.012).rotation.z=.785
    else for(const s of [-1,1])box(g,black,s*.013,-.281,z+side*.011,.014,.045,.012).rotation.z=s*.62
  }
  return g
}

const wardrobe=new Map()
export function costume(team,style){
  const key=style*2+team
  if(!wardrobe.has(key)){
    const body=style<3?null:bake(jacket(style,team),false,true)
    const head=sculptedHead(team,style,skin[style])
    if(body)body.name='Outfit'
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
