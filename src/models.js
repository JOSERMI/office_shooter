import {reloadTime} from './arsenal.js'
import * as T from 'three'
import {box,bar,cyl,bake,group,pi,cushion,sleeve,distanceDetail} from './shapes.js'

const dark=0x111924, black=0x0b111b, steel=0x404e5f, edge=0x738393, sand=0xffb51d
const accent=[0x39dcff,0xff5432], armor=[0x315776,0xa53c29]
export const finishes=[0x334052,0xd17b24,0x827457]
const lengths=[.37,.65,.92,.99,1.17]
function gun(g,id=2,finish=0) {
  const metal=finishes[finish]
  // Receiver controls, machined rails, sling loops and front crown.
  const length=lengths[id],rear=id===0?0:.17
  for(const s of [-1,1]){
    const x=s*.061
    box(g,black,x,.026,-.215,.009,.041,.141)
    box(g,steel,x,.025,-.205,.014,.029,.113)
    for(const z of [-.32,-.116,-.061]){
      cyl(g,edge,x,.009,z,.011,.012,10).rotation.z=pi/2
      box(g,black,x*1.1,.009,z,.005,.004,.014).rotation.x=-.7
    }
    for(let k=0;k<5;k++)box(g,dark,x,.071,-.079+.013*k,.006,.032,.006).rotation.x=.18
    if(rear){
      cushion(g,dark,s*.035,.047,rear,.032,.068,.23)
      for(let k=0;k<4;k++)box(g,steel,s*.051,.045,.091+k*.029,.008,.038,.012)
      box(g,black,s*.052,-.015,.238,.019,.055,.05)
      cyl(g,edge,s*.061,-.015,.238,.013,.006,10).rotation.z=pi/2
    }
  }
  const h=id===2?.021:.027
  cyl(g,edge,0,h,-length,.042,.013,18).rotation.x=pi/2
  cyl(g,black,0,h,-length-.009,.031,.012,16).rotation.x=pi/2
  for(let k=0;k<3;k++)cyl(g,dark,0,h,-length+.028+.023*k,.047,.012,16).rotation.x=pi/2
  if(id===4){
    for(const z of [-.47,-.435,-.4,.067,.034,.002])
      cyl(g,dark,0,.191,z,.081,.009,20).rotation.x=pi/2
    cyl(g,steel,.065,.19,-.18,.039,.075,16).rotation.z=pi/2
    cyl(g,0x142a3b,0,.191,.091,.055,.013,24).rotation.x=pi/2
  }

  if(id!==2){
    const length=lengths[id],short=id===0
    box(g,dark,0,0,-.15,.105,.116,short?.35:.48)
    box(g,metal,0,.071,-.142,.115,.057,short?.37:.49)
    box(g,black,0,-.119,-.036,.089,.207,.132).rotation.x=-.21
    for(let j=0;j<6;j++)box(g,edge,0,.065,-.02-j*.02,.122,.045,.007)
    for(let s of [-1,1])box(g,sand,s*.042,.123,-.055,.016,.041,.047)
    box(g,sand,0,.115,-.31,.014,.035,.019)
    for(const [z,r,h] of [[-.22,.026,length-.25],[-length+.065,.043,.145]]){
      cyl(g,black,0,.027,z===-.22?-length/2:z,r,h,16).rotation.x=pi/2
    }
    if(short)return
    box(g,dark,0,-.015,.194,.088,.124,.26)
    box(g,steel,0,-.036,.3,.105,.162,.056)
    const grip=id===3?0x83462b:metal
    box(g,grip,0,-.014,-.457,.109,.124,id===1?.216:.37)
    for(let i=0;i<8;i++)box(g,black,0,.003,-.38-.023*i,.119,.076,.009)
    if(id===3){
      cyl(g,steel,0,-.047,-.672,.037,.56,16).rotation.x=pi/2
      for(let i=0;i<5;i++)cyl(g,0xb53125,.068,-.02,-.14-i*.038,.016,.116,12)
    }
    if(id===4){
      for(const z of [-.13,-.33])box(g,dark,0,.121,z,.065,.114,.065)
      for(const [z,r,d] of [[-.204,.054,.52],[-.417,.079,.17],[.017,.073,.129]]){
        cyl(g,black,0,.191,z,r,d,22).rotation.x=pi/2
      }
      cyl(g,0x285271,0,.191,.083,.062,.01,24).rotation.x=pi/2
      cyl(g,steel,0,.26,-.18,.043,.077,12)
    }
    return
  }
  box(g,dark,0,0,-.16,.11,.132,.4)
  box(g,metal,0,.055,-.18,.112,.06,.37)
  box(g,black,0,.098,-.29,.085,.034,.53)
  for(let i=0;i<17;i++) box(g,steel,0,.118,-.04-.03*i,.095,.012,.017)
  box(g,dark,0,.024,-.495,.095,.114,.3)
  for(let i=0;i<8;i++) box(g,steel,0,.034,-.37-.034*i,.12,.092,.018)
  for(const s of [-1,1]) {
    box(g,edge,s*.059,.036,-.214,.01,.025,.13)
    box(g,black,s*.06,-.01,-.184,.014,.02,.085)
    for(let j=0;j<3;j++) box(g,sand,s*.06,.048,-.084+j*.022,.01,.022,.012)
  }
  // The magazine moves independently.
  box(g,dark,0,-.111,-.047,.076,.19,.087).rotation.x=-.26
  for(const [z,r,h,c] of [[-.688,.031,.14,black],[-.81,.045,.17,steel],[-.89,.046,.04,black]])
    cyl(g,c,0,.021,z,r,h,12).rotation.x=pi/2
  box(g,black,0,.095,-.614,.036,.118,.04)
  box(g,sand,0,.15,-.612,.015,.024,.045)
  box(g,black,0,.13,-.145,.107,.044,.121)
  for(const s of [-1,1]) box(g,steel,s*.048,.18,-.15,.019,.097,.08)
  box(g,edge,0,.227,-.15,.115,.016,.08)
  box(g,black,0,.005,.145,.079,.079,.24)
  box(g,steel,0,-.014,.233,.104,.14,.15)
  box(g,black,0,-.015,.31,.11,.16,.042)
}
function makeHands(id,glove,finish) {
  const g=new T.Group()
  gun(g,id,finish)
  const support=new T.Group()
  const shift=id===0?.346:id===1?.066:0
  sleeve(support,0x34526a,[-.43,-.47,.03],[-.118,-.13,-.405],.107,.74)
  for(let j=0;j<4;j++){
    const v=j*.02
    sleeve(support,0x233850,[-.258+v,-.28+v,-.221-v],[-.244+v,-.266+v,-.235-v],.098-j*.003,.96)
  }
  sleeve(support,gloves[glove],[-.212,-.24,-.29],[-.093,-.102,-.45],.087,.81)
  bar(support,sand,[-.176,-.21,-.329],[-.16,-.19,-.35],.148,.14)
  cushion(support,gloves[glove],-.048,-.068,-.46,.158,.119,.156)
  for(let i=0;i<4;i++){
    cushion(support,gloves[glove],-.078,-.034,-.516+i*.036,.053,.108,.033).rotation.z=-.32
    cushion(support,dark,-.101,-.042,-.516+i*.036,.017,.045,.028)
  }
  bar(g,0x385574,[.32,-.36,.28],[.05,-.135,0],.142,.16)
  box(g,gloves[glove],.018,-.105,-.052,.136,.15,.132)
  const root=bake(g,false),hand=bake(support,false)
  const mag=new T.Group(),bolt=new T.Group()
  box(mag,steel,0,-.156,0,.081,.225,.116)
  box(mag,black,0,-.272,0,.089,.052,.129)
  for(let i=0;i<3;i++)box(mag,dark,0,-.16,-.04+i*.031,.083,.181,.013)
  box(bolt,edge,.056,.069,-.18,.032,.048,.132)
  const magazine=bake(mag,false),slide=bake(bolt,false)
  root.add(hand,magazine,slide)
  root.userData={id,shift}
  return root
}
const first=new Map(),third=new Map()
export function hands(id=2,glove=0,finish=0){
  const key=id*9+glove*3+finish
  if(!first.has(key))first.set(key,makeHands(id,glove,finish))
  const root=first.get(key).clone()
  const [hand,mag,slide]=root.children.slice(-3)
  root.muzzle=-lengths[id]-.04
  root.animate=p=>{
    const t=(p.reload||0)/reloadTime(id),drop=Math.sin(Math.PI*t)
    mag.visible=id!==3&&!(t>.31&&t<.63)
    mag.position.set(0,-drop*.25,id===0?-.04:-.252)
    mag.scale.y=id===1?1.32:id===0?.7:1
    mag.rotation.x=id===2?.19:0
    slide.position.z=(p.flash||0)*.65+(p.ammo===0?.04:0)+(!p.ammo&&t<.18?drop*.13:0)
    hand.position.set(-drop*.05,-drop*.22,root.userData.shift+drop*.18)
    return drop
  }
  root.animate({reload:0})
  return root
}

export const garments=['Chaqueta','Faena','Táctico']
export const gloves=[0x141920,0x85643f,0x536456]
const fabrics=[[0x315776,0x3c7781,0x263a53],[0x993624,0xb65d30,0x6c2827]]
function body(team,style,glove) {
  const g=new T.Group(),a=accent[team],coat=fabrics[team][style]
  const torso=group(g,0,.94,0)
  torso.rotation.x=-.14
  const vest=cyl(torso,coat,0,.27,0,.257,.57,8,1.18)
  vest.scale.z*=.68
  cyl(torso,dark,0,.553,-.012,.216,.11,10,1.08).scale.z*=.87
  box(torso,dark,0,.328,.028,.494,.404,.35)
  // Plate carrier, webbing, rear radio and a reflective unit patch.
  box(torso,steel,0,.32,.197,.418,.39,.085)
  box(torso,0x233040,0,.32,.233,.39,.366,.048)
  box(torso,black,0,.397,.26,.32,.119,.016)
  for(let j=0;j<3;j++) box(torso,sand,-.085+j*.078,.4,.275,.047,.077,.012).rotation.z=-.32
  for(let j=0;j<3;j++) box(torso,steel,0,.18+j*.053,.266,.335,.024,.02)
  box(torso,dark,-.209,.18,.218,.11,.247,.143)
  box(torso,black,-.215,.29,.218,.097,.06,.15)
  cyl(torso,steel,-.23,.45,.245,.012,.36)
  for(const s of [-1,1]) {
    box(torso,steel,s*.162,.523,.015,.098,.101,.362)
    box(torso,black,s*.156,.229,-.178,.135,.195,.096)
    box(torso,a,s*.154,.278,-.23,.096,.035,.012)
  }
  box(g,dark,0,.907,.023,.46,.22,.3)
  box(g,black,0,.976,.027,.508,.103,.344)
  for(let i=0;i<4;i++) box(g,steel,-.176+i*.118,.962,.211,.099,.123,.078)
  const head=group(g,0,1.662,-.136)
  head.scale.set(.88,.9,.88)
  head.name='head'
  head.rotation.y=.19; head.rotation.x=.05
  cyl(head,dark,0,-.021,0,.149,.317,10,1.1).scale.z*=1.09
  box(head,black,0,-.088,-.104,.223,.142,.139)
  for(let j=0;j<3;j++) box(head,steel,0,-.06-j*.029,-.176,.129,.012,.01)
  box(head,0x071321,0,.016,-.138,.309,.103,.117)
  box(head,sand,0,.021,-.194,.282,.075,.029)
  box(head,0xffed8d,0,.045,-.21,.233,.008,.009,false)
  for(const [r,y,h,tint,taper] of [[.203,.079,.066,black,1],[.207,.136,.084,steel,.94],[.194,.2,.059,steel,.76],[.147,.24,.03,steel,.46]])
    cyl(head,tint,0,y,.004,r,h,12,taper).scale.z*=1.1
  box(head,dark,0,.075,-.162,.364,.037,.206)
  box(head,black,0,.127,.201,.176,.098,.081)
  box(head,a,0,.123,.244,.105,.018,.008,false)
  for(const s of [-1,1]) {
    box(head,dark,s*.189,.11,0,.042,.068,.24)
    bar(head,black,[s*.165,.16,.08],[s*.185,.004,.036],.023)
    cyl(head,black,s*.178,-.005,.019,.104,.07,10).rotation.z=pi/2
    cyl(head,steel,s*.214,-.006,.019,.083,.035,8).rotation.z=pi/2
    box(head,dark,s*.235,-.01,.019,.016,.082,.094)
    box(head,sand,s*.244,.001,.019,.009,.018,.079)
    box(head,black,s*.207,.12,-.042,.037,.065,.185)
    for(let j=0;j<4;j++) box(head,edge,s*.229,.12,-.095+j*.035,.01,.025,.018)
  }
  // White diamond vs paired chevrons remain distinct in grayscale.
  for(const side of [-1,1]){
    const z=side>0?.294:-.23
    box(torso,a,0,.375,z,.28,.139,.025,false)
    if(team)box(torso,black,0,.375,z+side*.02,.082,.082,.018).rotation.z=pi/4
    else for(const l of [-1,1])box(torso,black,l*.031,.375,z+side*.02,.026,.09,.018).rotation.z=l*.62
    if(style===0&&side===1)cyl(torso,coat,0,.5,.016,.221,.14,12,1.1).scale.z*=.86
    if(style===1)box(torso,0xffe192,0,.136,z*.93,.409,.035,.026,false)
    if(style===2)box(torso,dark,side*.225,.278,.093,.097,.316,.202)
    if(team)box(head,a,side*.16,.124,.02,.078,.071,.223,false)
    else box(head,0x426385,side*.193,.063,.008,.064,.183,.203)
  }
  // Webbing, buckles, fabric reinforcement and ballistic eyewear.
  for(const s of [-1,1]){
    cushion(torso,coat,s*.21,.339,.14,.126,.347,.087)
    for(let k=0;k<4;k++){
      box(torso,steel,s*.218,.23+k*.065,.178,.077,.023,.024)
      box(torso,steel,s*.212,.23+k*.065,-.179,.061,.028,.015)
    }
    cushion(torso,dark,s*.123,.117,-.213,.112,.167,.085)
    box(torso,edge,s*.123,.145,-.259,.058,.027,.013)
    cushion(head,0x291c11,s*.078,.012,-.206,.141,.082,.04).rotation.y=-s*.18
    cushion(head,0x86512a,s*.077,.023,-.223,.118,.043,.028).rotation.y=-s*.18
    bar(head,0xffc563,[s*.035,.043,-.244],[s*.117,.035,-.229],.009)
    for(let k=0;k<3;k++)box(head,dark,s*.119,.179,-.105+k*.062,.049,.026,.034).rotation.z=-s*.78
    cyl(head,dark,s*.106,-.101,-.139,.056,.036,10).rotation.x=pi/2
    for(let k=-1;k<=1;k++)box(head,steel,s*.106,-.104+k*.017,-.162,.071,.006,.009)
    bar(head,black,[s*.122,.115,-.158],[s*.174,.04,-.102],.026)
  }
  bar(head,steel,[.206,-.039,.02],[.193,-.122,-.117],.014)
  bar(head,steel,[.193,-.122,-.117],[.069,-.132,-.205],.014)
  cushion(head,dark,.065,-.13,-.207,.081,.04,.053)
  cushion(head,black,0,.162,-.188,.102,.116,.058)
  box(head,steel,0,.163,-.221,.064,.053,.017)
  for(const s of [-1,1])box(head,dark,s*.019,.162,-.231,.012,.024,.012)
  const torsoMesh=bake(g,false,true)
  const arms=new T.Group()
  // Weapon pivots are shared by all five models.
  for(const s of [-1,1]) {
    const elbow=s<0?[-.32,1.07,-.48]:[.375,1.103,-.246]
    const hand=s<0?[.045,1.287,-.894]:[.146,1.278,-.497]
    const shoulder=[s*.282,1.4,-.066]
    sleeve(arms,coat,shoulder,elbow,.121,.82)
    const patch=group(arms,...shoulder)
    patch.rotation.x=s<0?.78:.48
    cyl(patch,coat,0,-.07,0,.151,.229,8,.87)
    cyl(patch,a,0,-.145,0,.154,.058,8,.96,false)
    cyl(patch,dark,0,-.202,0,.137,.064,8,1.085)
    box(patch,black,s*.135,-.023,.012,.024,.121,.157)
    for(let j=0;j<3;j++) box(patch,sand,s*.15,-.02,-.026+j*.036,.013,.067,.024).rotation.x=-.28
    sleeve(arms,style===1?coat:dark,elbow,hand,style===0?.106:.095,.76)
    if(style===1)cyl(patch,0xffe2a3,0,-.108,0,.155,.032,10,1,false)
    if(style===2)box(patch,a,s*.139,.048,0,.026,.061,.117,false)
    cushion(arms,steel,...elbow,.193,.166,.171)
    cushion(arms,gloves[glove],...hand,.127,.141,.162)
  }
  return [torsoMesh,bake(arms,false,true)]
}
function leg(team,s) {
  const g=new T.Group(),color=team?0x53373a:0x263949
  sleeve(g,color,[0,0,0],[0,-.47,-.067],.127,.75)
  box(g,black,0,-.196,-.027,.214,.065,.234)
  box(g,steel,s*.096,-.232,-.034,.127,.197,.174)
  const thigh=bake(g,false,true),lower=new T.Group()
  sleeve(lower,color,[0,-.46,-.063],[0,-.793,.005],.099,.88)
  cushion(lower,dark,0,-.476,-.143,.175,.194,.113)
  cushion(lower,black,0,-.808,-.04,.191,.181,.29)
  box(lower,0x16181c,0,-.886,-.049,.194,.039,.318)
  for(let j=0;j<3;j++)box(lower,steel,0,-.43-.038*j,-.196,.104,.013,.012)
  const leg=new T.Group(),knee=group(leg,0,-.46,-.063),shin=bake(lower,false,true)
  shin.position.set(0,.46,.063);knee.add(shin);leg.add(thigh)
  return leg
}
const templates=new Map()
export function operator(team,style=0,glove=0) {
  const key=team*9+style*3+glove
  if(!templates.has(key))templates.set(key,[...body(team,style,glove),leg(team,-1),leg(team,1)])
  const actor=new T.Group()
  const [vest,arms,left,right]=templates.get(key).map(mesh=>mesh.clone())
  const upper=group(actor,0,.92,0)
  vest.position.y=-.92;upper.add(vest)
  const shoulders=group(upper,0,.48,0)
  arms.position.y=-1.4;shoulders.add(arms)
  left.position.set(-.127,.9,0)
  right.position.set(.127,.9,0)
  actor.add(left,right)
  actor.userData={team,style,glove};actor.bones={upper,shoulders,left,right,kneeL:left.children[0],kneeR:right.children[0]}
  let current,mesh,far=false
  actor.detail=value=>{
    if(far!==value){far=value;distanceDetail(actor,far)}
  }
  actor.equip=(id=2,paint=0)=>{
    const key=id*3+paint
    if(current===key)return
    if(mesh)shoulders.remove(mesh)
    if(!third.has(key)){
      const h=new T.Group();gun(h,id,paint)
      if(id!==3)box(h,steel,0,-.15,id===0?-.04:-.24,.08,.21,.12)
      third.set(key,bake(h,false,true))
    }
    mesh=third.get(key).clone();mesh.position.set(.106,-.03,-.44);mesh.rotation.x=.033
    shoulders.add(mesh);current=key
    if(far)distanceDetail(mesh,true)
  }
  actor.equip()
  actor.walk=phase=>{left.rotation.x=phase;right.rotation.x=-phase;upper.position.y=.92+Math.abs(phase)*.045}
  return actor
}
