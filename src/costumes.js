import * as T from 'three'
import {bake,bar,box,contour,cyl,group} from './shapes.js'

// Meshes use the bind coordinates of Guardia. Forward is -Z. Share a
// single baked head and jacket between both levels of detail per team.
const black=0x111924,white=0xf3ede0,gold=0xfbbb44,red=0x9e2430
const skin=[,,,0xc0815e,0xb97854,0xa66440,0xbd815e,black,0xb17852,0xcc967b,0xbb7b50,0x759668,0x85709c,0x4a5461]
export const sleeves=[,,,0x71c6eb,0x149ed3,skin[5],skin[6],0x48305c,0xe2eced,0x273447,0xe4d4b0,0x405347,0x3e324e,0x2b3540]
const sphere=new T.SphereGeometry(1,12,8),tuft=new T.SphereGeometry(1,7,5)
function oval(g,c,x,y,z,w,h,d,small=false){
  const part=box(g,c,x,y,z,w,h,d)
  part.geometry=small?tuft:sphere
  return part
}
const fleece=[0xe1d4b9,0xf7ebcc,0xcbbb99]
function wool(g,y,rx,rz,z,n,size){
  for(let i=0;i<n;i++){
    const a=i*Math.PI*2/n
    oval(g,fleece[i%3],rx*Math.sin(a),y+.012*Math.cos(a*3),z+rz*Math.cos(a),
      size,size*(1+.15*Math.sin(i)),size,true)
  }
}
function headpiece(id){
  const h=new T.Group(),tone=skin[id],hair=id===9?0x672d1e:id===10?0x422922:0x211e21
  if(id===13){
    // El Topo. A wolf mask framed by a second, deliberately placid face.
    oval(h,0x454c57,0,.012,0,.129,.155,.144)
    for(const s of [-1,1]){
      oval(h,0x92999b,.073*s,-.019,-.093,.059,.071,.071,true).rotation.z=-s*.43
      oval(h,black,.055*s,.025,-.133,.044,.024,.02).rotation.z=s*.33
      oval(h,gold,.054*s,.023,-.149,.023,.01,.009).rotation.z=s*.33
      oval(h,white,.044*s,-.045,-.154,.057,.044,.064)
      cyl(h,white,.052*s,-.084,-.197,.009,.044,6,.01)
    }
    oval(h,black,0,-.026,-.211,.037,.022,.019)
    wool(h,.085,.137,.12,.015,13,.061)
    wool(h,.142,.116,.096,.014,11,.069)
    oval(h,white,0,.173,-.055,.126,.087,.129)
    for(const s of [-1,1]){
      const ear=group(h,.163*s,.154,0)
      ear.rotation.z=-s*.65
      oval(ear,white,.041*s,0,0,.109,.047,.047)
      oval(ear,0xc77e78,.051*s,0,-.03,.081,.028,.016)
      oval(h,black,.052*s,.179,-.172,.012,.015,.011)
    }
    oval(h,0xd89591,0,.151,-.187,.024,.013,.01)
    return h
  }
  if(id===7){
    contour(h,0x432956,[[-.137,.187,.145,.03],[-.04,.146,.155,.012],[.126,.146,.144],[.213,.083,.112,.011],[.237,.018,.028,.037]],16)
    oval(h,black,0,.027,-.071,.122,.155,.082)
    contour(h,0xb96838,[[-.102,.045,.034,-.139],[-.043,.09,.058,-.12],[.028,.11,.06,-.123],[.112,.092,.045,-.126],[.16,.013,.02,-.146]],8)
    for(const s of [-1,1]){
      box(h,0x51faf6,s*.049,.04,-.183,.078,.012,.015,false).rotation.z=s*.24
      bar(h,gold,[0,.077,-.183],[.081*s,.121,-.155],.012)
      bar(h,0x522f21,[.021*s,-.077,-.183],[.059*s,.002,-.159],.016)
    }
    return h
  }
  contour(h,tone,[[-.109,.049,.05,-.031],[-.081,.079,.085,-.023],[-.018,.1,.105,-.012],[.055,.108,.111],[.134,.103,.116],[.177,.076,.085],[.194,.028,.044]],20)
  for(const s of [-1,1]){
    oval(h,tone,.103*s,.009,0,.022,.037,.025)
    const x=.044*s
    oval(h,0x392d2d,x,.03,-.106,.028,.014,.008)
    oval(h,id===11?0xcafa54:id===12?0xe180ff:white,x,.029,-.113,.022,.008,.005)
    if(id<11)oval(h,black,x,.029,-.118,.007,.008,.003)
    box(h,hair,x,.054,-.112,.057,.011,.012).rotation.z=s*.14
    if(id===3)for(let j=0;j<3;j++)box(h,j===1?white:0x79d4fc,x*1.32,-j*.008,-.103,.04,.008,.006).rotation.y=-s*.36
    if(id===8){
      box(h,black,x,.03,-.119,.081,.048,.007)
      box(h,0x3b5966,x,.03,-.124,.065,.035,.004)
      box(h,black,.095*s,.039,-.042,.011,.012,.154)
    }
    if(id===12||id===11){
      for(let i=0;i<4;i++)bar(h,id===12?0xd466f1:0x394930,[s*(.044+i*.011),.064-i*.032,-.108+i*.008],[s*(.067+i*.009),.045-i*.032,-.1+i*.008],.007)
    }
  }
  oval(h,tone,0,.002,-.116,.021,.032,.021)
  for(const s of [-1,1]){
    oval(h,0x683d34,.011*s,-.017,-.133,.005,.003,.003,true)
    if(id===3||id===4||id===6)for(let i=0;i<5;i++)
      oval(h,hair,s*(.058+i*.013),.119-.007*i,-.066+i*.012,.027,.04,.027,true)
  }
  oval(h,id===9?red:0x422423,0,-.045,-.113,.038,id===11?.029:.006,.007)
  if(id===11)for(let i=-2;i<=2;i++)box(h,white,.013*i,-.03,-.12,.01,.014,.005)
  if(id===8)box(h,black,0,.033,-.122,.025,.01,.01)
  if(id===12)box(h,black,0,.183,0,.038,.109,.207)
  if(![5,11,12].includes(id)){
    oval(h,hair,0,.137,.017,.119,.084,.128)
    for(let i=-2;i<=2;i++)oval(h,hair,i*.039,.112+Math.cos(i)*.017,-.092,.046,.044,.033,true)
  }
  if(id===9)oval(h,hair,0,.124,.144,.079,.084,.068)
  if([4,5,6,10].includes(id))oval(h,hair,0,-.03,-.111,.057,.014,.016)
  if([4,6,10].includes(id)){
    oval(h,hair,0,-.084,-.048,.095,id===4?.044:.088,.09)
    for(const s of [-1,1])oval(h,hair,.077*s,-.044,-.052,.028,.066,.049)
  }
  if(id===6||id===10){
    for(let i=0;i<11;i++)oval(h,hair,.105*Math.cos(i*.314),.012,.102*Math.sin(i*.314),.048,id===10?.196:.12,.064,true)
    if(id===10){
      const halo=box(h,gold,0,.244,.025,1,1,1,false)
      halo.geometry=new T.TorusGeometry(.151,.007,6,24)
      halo.rotation.x=Math.PI/2
    }
  }
  if(id===4){
    oval(h,black,.045,.026,-.116,.04,.032,.012)
    bar(h,black,[-.086,.098,-.098],[.098,.012,-.114],.012)
    cyl(h,0x26b3e7,0,.103,0,.132,.048,20)
  }
  return h
}
function jacket(id,team){
  const g=new T.Group(),base=sleeves[id],tone=skin[id],a=team?0xff5432:0x39dcff
  const bare=id===5||id===6
  const rings=[[-.416,.193,.132,.04],[-.302,.199,.149,.032],[-.217,.202,.143,.021],
    [-.101,.239,.16,.012],[.014,.258,.18,0],[.095,.266,.144,-.014],[.147,.18,.115,-.025],[.169,.089,.085,-.038]]
  const core=contour(g,base,rings,32)
  cyl(g,tone,0,.173,-.044,.081,.17,18)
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
  if(bare){
    for(const s of [-1,1]){
      oval(g,tone,s*.114,.005,-.122,.119,.081,.077)
      for(let i=0;i<3;i++)oval(g,tone,s*.054,-.109-.067*i,-.125,.067,.053,.039)
    }
    if(id===6)for(let i=0;i<144;i++){
      const x=Math.sin(i*2.4)*.187,y=.001-(i%17)*.009+Math.abs(x)*.35
      const z=y<-.071?-.166:-.195+Math.pow(Math.abs(x)-.11,2)*1.6+Math.pow(y,2)*3
      if(y<.065)oval(g,0x432d23,x,y,z,.006,.016,.006,true).rotation.z=Math.sin(i)*.73
    }
  }
  if([7,10,13].includes(id)){
    const cape=group(g,0,.105,.135)
    contour(cape,id===13?fleece[0]:id===10?red:base,[[-.87,.33,.063,.175],[-.73,.314,.056,.16],[-.39,.287,.045,.107],[-.14,.28,.06,.056],[.054,.18,.06,-.013]],18)
    for(let i=-2;i<=2;i++)bar(cape,id===13?fleece[2]:id===10?0x841625:0x382447,[i*.059,.001,.064],[i*.115,-.851,.222],.025)
    if(id===13){
      for(let j=0;j<5;j++)wool(g,.067-j*.086,.193,.144,0,15,.078)
      wool(g,.12,.233,.134,-.018,16,.094)
      for(let j=-4;j<=4;j++)oval(cape,fleece[(j+4)%3],j*.072,-.84,.184,.066,.074,.057,true)
      for(const s of [-1,1])bar(g,black,[s*.153,.153,-.194],[s*.122,-.296,-.211],.045)
    }
    if(id===10)bar(g,red,[-.178,.146,-.119],[.164,-.335,-.164],.12,.116)
    if(id===7){
      for(let i=0;i<3;i++)cyl(g,0x493355,0,.069+i*.037,-.025,.244-i*.018,.058,16).scale.z*=.87
      for(const s of [-1,1])bar(g,0xce7c45,[s*.174,.046,-.193],[0,-.146,-.176],.036)
    }
  }
  if(id===8||id===9){
    for(const s of [-1,1])bar(g,white,[0,.047,-.191],[s*.119,.153,-.123],.077)
    if(id===8){
      box(g,red,0,.049,-.206,.05,.05,.042).rotation.z=.77
      box(g,red,0,-.102,-.184,.054,.296,.035).rotation.x=-.15
      box(g,0x165a91,-.119,-.048,-.16,.075,.103,.022).rotation.y=.43
    }else{
      for(const s of [-1,1])bar(g,0x414e63,[s*.143,.119,-.141],[0,-.17,-.18],.059)
      for(let i=0;i<3;i++)oval(g,gold,0,-.15-i*.054,-.149,.012,.012,.012,true)
    }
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
    const z=side*(side===1&&[7,10,13].includes(id)?.35:id===13?.239:.208)
    box(g,a,0,-.281,z,.194,.067,.014,false)
    if(team)box(g,black,0,-.281,z+side*.011,.038,.038,.012).rotation.z=.785
    else for(const s of [-1,1])box(g,black,s*.013,-.281,z+side*.011,.014,.045,.012).rotation.z=s*.62
  }
  return g
}

const wardrobe=new Map()
export function costume(team,style){
  const key=style*2+team
  if(!wardrobe.has(key)){
    const body=bake(jacket(style,team),false,true),head=bake(headpiece(style),false,true)
    body.name='Outfit';head.name='helmet'
    wardrobe.set(key,[body,head])
  }
  return wardrobe.get(key).map(part=>part.clone())
}

// Preserve the GLB arms, legs, gloves and animation weights. Remove the
// original helmet and vest by joint rather than loading a second skeleton.
const trimmed=new WeakMap()
export function fitCostume(actor,team,style){
  actor.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return
    const geo=mesh.geometry
    if(!trimmed.has(geo)){
      const skip=mesh.skeleton.bones.map(b=>['Head','Neck','Chest','Spine'].includes(b.name))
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
  actor.getObjectByName('Chest').add(jacket)
  actor.getObjectByName('Head').add(head)
}
