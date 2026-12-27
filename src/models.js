import {costume,sleeves} from './costumes.js'
import {surface} from './swatch.js'
import {reloadTime} from './arsenal.js'
import * as T from 'three'
import {box,bar,cyl,bake,group,pi,contour,cushion,sleeve,distanceDetail,joinFar} from './shapes.js'

const dark=0x111924, black=0x0b111b, steel=0x404e5f, edge=0x738393, sand=0xffb51d
const accent=[0x39dcff,0xff5432], armor=[0x315776,0xa53c29]
export const finishes=[0x334052,0xd17b24,0x827457]
const lengths=[.37,.65,.92,.99,1.17]
// One shared first-person finish. Scratches follow the receiver as it moves.
const alloy=new T.MeshStandardMaterial({vertexColors:true,metalness:.39,roughness:.46})
alloy.onBeforeCompile=s=>{
  surface(s)
  s.vertexShader='varying vec3 forged;\n'+s.vertexShader.replace('#include <begin_vertex>',
    '#include <begin_vertex>\nforged=position;')
  s.fragmentShader='varying vec3 forged;\n'+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 uvSteel=vec2(forged.z+forged.x*.7,forged.y+forged.x*.59);
    vec4 grain=texture2D(swatch,uvSteel*vec2(1.2,3.1));
    float fres=pow(1.-clamp(abs(dot(normalize(vNormal),normalize(vViewPosition))),0.,1.),3.);
    float nick=smoothstep(.8,.96,grain.a)*smoothstep(.54,.78,grain.r);
    diffuseColor.rgb*=.77+.42*grain.b+.12*grain.a;
    diffuseColor.rgb+=vec3(.096,.12,.15)*(fres+.53*nick);
    // The ocular surface sits inside the rear scope ring.
    vec2 lens=(forged.xy-vec2(0.,.191))/.055;
    float radius=length(lens);
    if(forged.z>.096&&radius<.97){
      float sky=smoothstep(.02,.3,lens.y-.28*lens.x+.17*radius);
      diffuseColor.rgb=mix(vec3(.004,.009,.02),vec3(.042,.19,.34),sky)*(1.3-radius);
      diffuseColor.rgb+=vec3(.13,.31,.41)*smoothstep(.72,.87,radius);
      diffuseColor.rgb+=vec3(.24,.39,.44)*(1.-smoothstep(.04,.16,length(lens-vec2(-.4,.41))));
    }
  `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+.24*(grain.b-.5)-.16*nick,.2,.79);
  `).replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    normal=normalize(normal+.055*vec3(grain.a-.5,grain.b-.5,0.));
  `)
}
function machined(g){
  const result=bake(g,false)
  result.children[0].material=alloy
  return result
}
function aperture(g,x,y,z,r,w,color){
  const ring=box(g,color,x,y,z,1,1,1)
  ring.geometry=new T.TorusGeometry(r,w*.59,8,32)
}
function gun(g,id=2,finish=0,near=false,moving,pump) {
  const metal=finishes[finish]
  // The slide on Bruma and the forend on Trueno travel on separate axes.
  const top=id===0&&moving?moving:g
  const gripRoot=id===3&&pump?pump:g
  for(const s of [-1,1]){
    const x=s*.048
    for(let i=0;i<6;i++)box(g,0x292b2c,x,-.103-.016*i,-.019+i*.003,.01,.007,.092).rotation.x=-.21
    if(id===2){
      for(let i=0;i<5;i++){
        cushion(g,black,s*.06,.044,-.395-.044*i,.015,.034,.034)
        box(g,steel,s*.069,.044,-.395-.044*i,.004,.018,.025)
      }
    }
    if(id===4){
      for(let k=0;k<4;k++)box(g,steel,s*.045,-.024,.14+.025*k,.023,.079,.016)
      if(s===1)for(let k=0;k<3;k++)cyl(g,0x252c32,0,.191,-.31-k*.022,.063,.015,20).rotation.x=pi/2
    }
    if(id===1){
      bar(g,steel,[x,.067,.02],[x,.006,.302],.024)
      for(let i=0;i<4;i++)cyl(g,black,s*.06,.064,-.305-i*.045,.014,.012,12).rotation.z=pi/2
    }
  }
  bar(g,black,[0,-.046,-.196],[0,-.126,-.174],.019,.029)
  bar(g,dark,[0,-.126,-.174],[0,-.126,-.057],.016,.035)
  bar(g,steel,[0,-.056,-.132],[0,-.099,-.11],.014)
  if(id===0){
    for(const s of [-1,1]){
      bar(top,metal,[s*.053,.073,.014],[s*.049,.074,-.318],.036,.021)
      box(top,0xd2f6bf,s*.04,.127,-.027,.009,.012,.007)
    }
  }
  // Side controls, extractor port and a bevelled rear cap are visible
  // from the player's perspective even at normal field of view.
  if(near){
    cushion(top,metal,0,.029,.004,.119,.119,.074)
    box(top,black,0,.039,.043,.084,.074,.012)
    for(const x of [-.032,.032]){
      cyl(top,edge,x,.047,.053,.012,.009,12).rotation.x=pi/2
      box(top,dark,x,.047,.059,.018,.004,.007).rotation.z=-.5
    }
    for(let k=0;k<4;k++)box(top,steel,0,.012+k*.009,.052,.043,.004,.008)
    for(const s of [-1,1]){
      cushion(top,black,s*.058,.035,-.212,.022,.053,.162)
      box(top,edge,s*.071,.042,-.193,.006,.012,.103)
      box(top,0xb07937,s*.072,.028,-.221,.004,.008,.086)
      cyl(top,steel,s*.064,-.023,-.101,.018,.021,14).rotation.z=pi/2
      bar(top,dark,[s*.079,-.018,-.103],[s*.079,.003,-.152],.016)
      for(let j=0;j<4;j++)box(top,0xb9b9a9,s*.069,.073,-.115-j*.018,.004,.014,.009)
    }
    if(id===4){
      aperture(g,0,.191,.102,.062,.012,black)
      aperture(g,0,.191,.096,.054,.006,steel)
      for(const s of [-1,1]){
        for(let i=0;i<11;i++){
          const theta=s*(.23+i*.122)
          box(g,steel,.071*Math.sin(theta),.191+.071*Math.cos(theta),.047,.005,.009,.061).rotation.z=-theta
        }
      }
      for(let i=0;i<16;i++)box(g,edge,.042*Math.sin(i*pi/8),.263,-.18+.042*Math.cos(i*pi/8),.006,.05,.006)
    }
    if(id===1||id===3){
      cushion(g,steel,0,.133,-.061,.077,.061,.056)
      for(const s of [-1,1])box(g,black,s*.031,.172,-.065,.017,.038,.06)
      box(g,sand,0,.152,id===3?-.87:-.573,.009,.038,.015)
    }
  }
  if(near){
    // Knurled adjustments, witness marks, serial plate, cast seams.
    const blued=0x212d37,etched=0x939b97
    for(const s of [-1,1]){
      const rail=id===0?top:g
      cushion(rail,blued,.061*s,.057,-.202,.009,.033,.125)
      for(let j=0;j<9;j++){
        const z=-.244+j*.01
        box(rail,etched,.066*s,.058,z,.002,j%3?.008:.013,j%2?.003:.005)
      }
      cyl(rail,black,.06*s,.058,-.105,.016,.018,16).rotation.z=pi/2
      cyl(rail,edge,.07*s,.058,-.105,.01,.005,8).rotation.z=pi/2
      box(rail,black,.074*s,.058,-.105,.003,.004,.015).rotation.x=-.5
      box(rail,blued,s*.055,.044,-.156,.007,.004,.333)
      if(id===0){
        for(let j=0;j<6;j++)box(rail,blued,.058*s,.072,-.025+j*.011,.006,.043,.006).rotation.x=-.25
      }else{
        const x=.063*s
        for(let j=0;j<6;j++){
          box(gripRoot,black,x,.028,-.357-j*.037,.007,.018,.024).rotation.x=-.15
          box(gripRoot,blued,x,.019,-.357-j*.037,.009,.004,.023)
        }
        bar(g,blued,[x,-.024,-.019],[x,-.042,.031],.012)
        cyl(g,steel,x,-.022,-.02,.017,.011,14).rotation.z=pi/2
        box(g,0xa6412c,x*1.1,-.014,-.023,.003,.006,.009)
      }
    }
    if(id===2||id===4){
      const z=id===4?-.18:-.156,y=id===4?.289:.247
      cyl(g,black,0,y,z,.027,.024,24)
      for(let j=0;j<16;j++){
        const a=j*pi/8
        box(g,j%4?blued:etched,.027*Math.sin(a),y,z+.027*Math.cos(a),.004,.016,.004).rotation.y=a
      }
      cyl(g,steel,0,y+.012,z,.022,.004,22)
      box(g,black,0,y+.015,z,.029,.003,.005)
      if(id===4){
        aperture(g,0,.191,.095,.058,.009,steel)
        aperture(g,0,.191,.1,.054,.005,black)
      }
    }
    if(id===3)for(let j=0;j<5;j++){
      for(const [y,r,col] of [[-.077,.017,0xb89250],[-.082,.007,0x68512e]])
        cyl(g,col,.068,y,-.14-j*.038,r,.009,14)
    }
  }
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
    cushion(top,metal,0,.071,-.142,.115,.057,short?.37:.49)
    box(g,black,0,-.119,-.036,.089,.207,.132).rotation.x=-.21
    for(let j=0;j<6;j++)box(top,edge,0,.065,-.02-j*.02,.122,.045,.007)
    if(short){
      cushion(top,black,0,.103,-.048,.111,.016,.057)
      for(const s of [-1,1]){
        cushion(top,steel,s*.04,.122,-.055,.029,.04,.046)
        bar(top,black,[s*.047,.119,-.075],[s*.047,.101,-.103],.017)
      }
      cushion(top,0x131e29,0,.096,-.226,.077,.013,.117)
      cushion(top,steel,0,.104,-.221,.061,.009,.074)
      for(let n=0;n<4;n++)box(top,dark,0,.101,-.104-n*.015,.07,.003,.008)
    }
    if(short)box(top,sand,0,.115,-.31,.014,.035,.019)
    for(const [z,r,h] of [[-.22,.026,length-.25],[-length+.065,.043,.145]]){
      cyl(g,black,0,.027,z===-.22?-length/2:z,r,h,16).rotation.x=pi/2
    }
    if(short)return
    box(g,dark,0,-.015,.194,.088,.124,.26)
    box(g,steel,0,-.036,.3,.105,.162,.056)
    const grip=id===3?0x83462b:metal
    cushion(gripRoot,grip,0,-.014,-.457,.109,.124,id===1?.216:.37)
    for(let i=0;i<8;i++)box(gripRoot,black,0,.003,-.38-.023*i,.119,.076,.009)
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
  cushion(g,metal,0,.055,-.18,.112,.06,.37)
  box(g,black,0,.098,-.29,.085,.034,.53)
  for(let i=0;i<17;i++) cushion(g,0x33404d,0,.118,-.04-.03*i,.095,.012,.017)
  cushion(g,dark,0,.024,-.495,.095,.114,.3)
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
  cushion(g,black,0,.13,-.145,.107,.044,.121)
  if(near){
    cushion(g,dark,0,.145,-.118,.096,.025,.076)
    cushion(g,0x3d434d,0,.151,-.08,.072,.018,.015)
    for(let j=0;j<6;j++)box(g,0x202428,0,.126,-.022-j*.013,.063,.011,.006)
    for(const s of [-1,1]){
      bar(g,black,[s*.064,.102,-.033],[s*.064,.09,.068],.018)
      cyl(g,steel,s*.068,.079,.023,.021,.018,12).rotation.z=pi/2
      for(let k=0;k<5;k++)box(g,0x4c5966,s*.076,.077,-.013+.012*k,.006,.024,.004).rotation.x=.32
    }
  }
  if(near){
    aperture(g,0,.191,-.166,.054,.014,steel)
    aperture(g,0,.191,-.142,.05,.009,black)
    for(const s of [-1,1]){
      bar(g,dark,[s*.043,.114,-.147],[s*.051,.176,-.151],.019,.076)
      cyl(g,black,s*.055,.148,-.155,.029,.027,18).rotation.z=pi/2
      cyl(g,edge,s*.068,.148,-.155,.021,.006,18).rotation.z=pi/2
      box(g,black,s*.073,.148,-.155,.005,.006,.029).rotation.x=.7
      box(g,0xffda75,s*.04,.192,-.133,.008,.009,.004,false)
    }
    for(let i=0;i<5;i++)box(g,black,0,.119,-.385-.041*i,.063,.01,.014)
  }else{
    for(const s of [-1,1])bar(g,dark,[s*.043,.114,-.147],[s*.051,.18,-.151],.021,.06)
    const sight=box(g,steel,0,.191,-.151,1,1,1)
    sight.geometry=new T.TorusGeometry(.052,.009,6,16)
  }
  box(g,black,0,.005,.145,.079,.079,.24)
  box(g,steel,0,-.014,.233,.104,.14,.15)
  box(g,black,0,-.015,.31,.11,.16,.042)
}
// The action follows the shot number. A 20 Hz snapshot can be shown
// for several frames without retriggering either the kick or the bolt.
const clamp01=x=>Math.min(1,Math.max(0,x))
const ease=x=>{x=clamp01(x);return x*x*(3-2*x)}
export function mechanism(id){
  let serial,age=10,remaining=0,last=0
  return (p,dt=0,motion=1)=>{
    if(p.flash>0&&(p.serial==null||p.serial!==serial))age=Math.max(0,.105-p.flash)
    else age+=dt
    serial=p.serial
    remaining=p.reload===last?Math.max(0,remaining-dt):p.reload||0
    last=p.reload
    const t=remaining?clamp01(1-remaining/reloadTime(id)):0
    const tube=id===3
    const drop=ease(t/.31)*(1-ease((t-.67)/.33))
    const out=ease((t-.13)/.22)*(1-ease((t-.57)/.24))
    const slide=Math.sin(pi*clamp01(age/.105))
    const rack=ease((t-.78)/.09)*(1-ease((t-.87)/.11))
    const pump=ease((age-.135)/.17)*(1-ease((age-.32)/.21))
    const bolt=ease((age-.09)/.21)*(1-ease((age-.48)/.19))
    const kick=Math.exp(-age*18)*(Math.cos(age*27)+.28*Math.sin(age*27))
    return {t,drop,out,slide,rack,pump,bolt,kick:motion*kick*[.068,.045,.086,.133,.111][id],tube}
  }
}
function makeHands(id,glove,finish) {
  const g=new T.Group()
  const bolt=new T.Group(),pump=new T.Group()
  gun(g,id,finish,true,bolt,pump)
  const support=new T.Group()
  const shift=id===0?.346:id===1?.066:0
  sleeve(support,0x34526a,[-.43,-.47,.03],[-.118,-.13,-.405],.107,.74)
  for(let j=0;j<4;j++){
    const v=j*.02
    sleeve(support,0x233850,[-.258+v,-.28+v,-.221-v],[-.244+v,-.266+v,-.235-v],.098-j*.003,.96)
  }
  sleeve(support,gloves[glove],[-.212,-.24,-.29],[-.093,-.102,-.45],.087,.81)
  sleeve(support,dark,[-.182,-.207,-.322],[-.145,-.17,-.369],.091,.92)
  for(let i=0;i<4;i++){
    const z=-.507+i*.035
    cushion(support,0x363834,-.097,-.032,z,.019,.049,.029).rotation.z=-.35
    box(support,0x756751,-.108,-.023,z,.004,.005,.021)
  }
  for(let j=0;j<3;j++){
    const t=j*.016
    sleeve(support,0x293035,[-.16+t,-.185+t,-.341-t],[-.154+t,-.179+t,-.347-t],.088-t*.25,.98)
  }
  cushion(support,gloves[glove],-.048,-.068,-.46,.158,.119,.156)
  for(let i=0;i<4;i++){
    cushion(support,gloves[glove],-.078,-.034,-.516+i*.036,.053,.108,.033).rotation.z=-.32
    cushion(support,dark,-.101,-.042,-.516+i*.036,.017,.045,.028)
  }
  for(let i=0;i<5;i++){
    const y=-.127+i*.016
    bar(support,0x837765,[-.139,y-.028,-.36],[-.103,y,-.41],.006)
  }
  const trigger=new T.Group()
  sleeve(trigger,0x385574,[.32,-.36,.28],[.05,-.135,0],.098,.82)
  sleeve(trigger,gloves[glove],[.145,-.213,.106],[.052,-.129,-.015],.088,.86)
  for(let i=0;i<3;i++)cushion(trigger,gloves[glove],.052,-.126-i*.027,-.085,.056,.025,.095)
  sleeve(trigger,gloves[glove],[.069,-.12,-.049],[.041,-.086,-.118],.021,.9)
  cushion(trigger,gloves[glove],.018,-.105,-.052,.136,.15,.132)
  sleeve(support,gloves[glove],[-.095,-.076,-.399],[-.075,.038,-.49],.032,.78)
  for(let i=0;i<4;i++){
    const z=-.517+i*.036
    cushion(support,gloves[glove],-.067,.019,z,.041,.042,.031).rotation.z=-.69
    box(support,0x70695a,-.108,-.043,z,.008,.009,.024)
  }
  const root=machined(g),hand=bake(support,false,true)
  const grip=bake(trigger,false,true);grip.name='TriggerHand';root.add(grip)
  if(id===3){
    const moving=machined(pump);moving.name='pump';root.add(moving)
  }
  const mag=new T.Group()
  cushion(mag,steel,0,-.156,0,.081,.225,.116)
  if(id===2){
    for(let j=0;j<3;j++)cushion(mag,0x343941,0,-.251-.036*j,-.009*j*j,.084,.049,.119).rotation.x=.16*j
  }
  cyl(mag,0xb98b42,0,-.052,0,.016,.093,12).rotation.x=pi/2
  box(mag,black,0,-.272,0,.089,.052,.129)
  for(let i=0;i<3;i++)box(mag,dark,0,-.16,-.04+i*.031,.083,.181,.013)
  box(bolt,edge,.056,.069,-.18,.032,.048,.132)
  if(id===3){
    cyl(bolt,0xab3321,0,-.152,-.27,.026,.136,12).rotation.x=pi/2
    cyl(bolt,0xd69c49,0,-.152,-.193,.029,.025,12).rotation.x=pi/2
  }
  if(id===4){
    bar(bolt,steel,[.052,.035,-.087],[.116,-.012,-.034],.022)
    cyl(bolt,black,.118,-.012,-.034,.027,.047,14)
  }
  const magazine=machined(mag),slide=machined(bolt)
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
  const sample=mechanism(id)
  const pump=root.getObjectByName('pump')
  root.animate=(p,dt=0,motion=1)=>{
    const {t,drop,out,slide:cycle,rack,pump:stroke,bolt,kick,tube}=sample(p,dt,motion)
    root.kick=kick
    mag.visible=!tube&&!(t>.35&&t<.57)
    mag.position.set(-out*.057,-out*.33,id===0?-.04:-.252+out*.06)
    mag.scale.y=id===1?1.32:id===0?.7:1
    mag.rotation.set((id===2?.19:0)-out*.32,0,out*.18)
    slide.position.z=.065*(cycle+rack)+(id===0&&p.ammo===0&&t<.75?.044:0)
    if(tube){
      const insert=ease((t-.31)/.42)
      slide.visible=t>.14&&t<.78
      slide.position.set(-.05*(1-insert),-.067+.16*insert,.066-.094*insert)
      pump.position.z=stroke*.115
    }else if(id===4){
      slide.rotation.z=Math.max(cycle,bolt,rack)*.76
      slide.position.z=.132*bolt+.035*rack
    }
    const reach=tube?drop:Math.max(out,drop*.64)
    hand.position.set(-reach*.051,-reach*(tube?.118:.21),root.userData.shift+reach*(tube?.235:id===0?.073:.188)+(tube?stroke*.115:0))
    hand.rotation.set(-reach*.13,id===4?-.26*bolt:0,reach*(tube?.65:-.32))
    return drop
  }
  root.animate({reload:0})
  return root
}

export const garments=['Chaqueta','Faena','Táctico']
export const gloves=[0x141920,0x85643f,0x536456]
const fabrics=[[0x315776,0x3c7781,0x263a53],[0x993624,0xb65d30,0x6c2827]]
function body(team,style,glove) {
  if(style>=3){
    const [body,head]=costume(team,style)
    // Position both parts in bind space below the lightweight upper pivot.
    const vest=new T.Group()
    body.position.set(0,1.32,-.04);head.position.set(0,1.623,-.122)
    vest.add(body,head)
    return [vest,armPose(team,style,glove,false)]
  }
  const g=new T.Group(),a=accent[team],coat=fabrics[team][style]
  const torso=group(g,0,.94,0)
  torso.rotation.x=-.14
  contour(torso,coat,[[-.06,.214,.14],[.05,.24,.163],[.12,.213,.146],[.32,.251,.184],[.443,.279,.17],[.506,.274,.156],[.553,.17,.149]])
  contour(torso,0x31363b,[[.49,.209,.155],[.56,.2,.159],[.588,.185,.152],[.631,.143,.121]])
  for(let k=0;k<3;k++)cyl(torso,k===1?coat:dark,0,.56+k*.026,-.016,.193-.013*k,.025,14,.94).scale.z*=.86
  contour(torso,0x333c3d,[[.095,.221,.166],[.147,.239,.191],[.344,.266,.203],[.452,.26,.193],[.506,.197,.149]])
  cushion(torso,0x252c32,0,.312,-.161,.365,.345,.098)
  for(const s of [-1,1]){
    const x=s*.184
    bar(torso,0x665d4d,[x,.17,-.175],[x*.84,.526,-.141],.057,.058)
    for(let j=0;j<3;j++)box(torso,0xa29470,x,.29+j*.048,-.204,.06,.021,.015)
    box(torso,black,s*.15,.503,-.144,.074,.045,.065)
  }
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
  contour(g,coat,[[.79,.176,.116],[.853,.224,.164],[.94,.222,.148],[1.019,.206,.153]])
  cyl(g,0x292a28,0,.969,0,.241,.091,14).scale.z*=.73
  cushion(g,steel,0,.967,-.171,.101,.062,.019)
  for(let i=0;i<4;i++) box(g,steel,-.176+i*.118,.962,.211,.099,.123,.078)
  const head=group(g,0,1.674,-.101)
  head.scale.set(.79,.89,.86)
  contour(head,0x303537,[[-.19,.075,.081,-.047],[-.145,.113,.125,-.035],[-.05,.145,.151,-.019],[.046,.15,.16],[.14,.128,.126]])
  contour(head,0x20262b,[[-.161,.09,.051,-.127],[-.125,.12,.071,-.136],[-.067,.135,.082,-.133],[-.026,.107,.096,-.124],[.008,.04,.081,-.125]])
  for(let i=0;i<4;i++)for(const s of [-1,1])
    bar(head,0x596069,[s*.008,-.058-i*.022,-.219+i*.004],[s*.092,-.07-i*.022,-.176+i*.004],.007)
  contour(head,black,[[.027,.178,.21],[.061,.184,.219],[.078,.18,.196]],16)
  contour(head,style===2?0x434949:coat,[[.05,.182,.214],[.105,.185,.203],[.16,.167,.189],[.209,.132,.141],[.234,.071,.087],[.24,.033,.042]],16)
  for(const s of [-1,1]){
    const lens=group(head,s*.077,.011,-.192)
    lens.rotation.y=-s*.34
    cushion(lens,black,0,0,0,.166,.097,.073)
    cushion(lens,0x613418,0,.003,-.03,.14,.074,.036).userData.lens=true
    bar(lens,0xffe4b1,[-.049,.011,-.052],[.039,.024,-.052],.006)
    bar(head,black,[s*.139,.004,-.151],[s*.163,.054,.034],.029)
    cyl(head,black,s*.165,-.019,0,.092,.064,12).rotation.z=pi/2
    cyl(head,steel,s*.194,-.024,0,.068,.03,12,.86).rotation.z=pi/2
    cushion(head,dark,s*.211,-.02,0,.02,.089,.076)
    box(head,a,s*.188,.083,0,.018,.037,.128,false)
    bar(head,black,[s*.163,.076,-.069],[s*.094,.205,-.09],.022)
    bar(head,0x514c43,[s*.138,-.044,.019],[s*.082,-.164,-.119],.028)
    for(let j=0;j<3;j++)box(head,steel,s*.174,.124,-.084+.069*j,.028,.037,.051).rotation.z=s*.36
  }
  bar(head,steel,[.19,-.036,.012],[.177,-.11,-.164],.014)
  bar(head,steel,[.177,-.11,-.164],[.061,-.113,-.21],.014)
  cushion(head,black,.046,-.11,-.212,.066,.035,.042)
  cushion(head,black,0,.126,-.197,.103,.101,.047)
  box(head,steel,0,.125,-.223,.064,.067,.017)
  box(head,black,0,.122,-.237,.039,.041,.022)
  if(!team){
    cyl(head,steel,-.181,.104,-.012,.035,.194,10).rotation.x=pi/2
    cyl(head,0xdceff4,-.181,.104,-.11,.025,.014,10).rotation.x=pi/2
    bar(head,dark,[-.186,.128,.05],[-.13,.18,.067],.023)
  }else{
    contour(torso,0x735448,[[.51,.191,.15],[.546,.205,.161],[.584,.182,.148]])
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
    if(team)box(head,0xf8b256,side*.18,.094,.071,.016,.028,.025,false)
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
  }
  // Overlapping fabric pouches, pulls and contoured kneepads.
  for(const s of [-1,1]){
    const x=s*.173
    for(let j=0;j<3;j++){
      box(torso,0x645f50,x,.13+.043*j,-.236,.086,.025,.019)
      box(torso,0x252b2c,x+.019,.13+.043*j,-.248,.012,.026,.008)
    }
    cushion(g,0x282e32,s*.205,.92,-.075,.088,.152,.154)
    box(g,0x726651,s*.247,.94,-.075,.023,.034,.12)
    bar(head,0x55534c,[s*.07,.218,.039],[s*.155,.12,.061],.013)
    for(let k=0;k<4;k++)box(head,0x20272e,s*.092,.14,.158-k*.054,.041,.012,.032).rotation.z=-s*.58
    for(const z of [-.041,.037]){
      cyl(head,0x747676,s*.212,-.019,z,.009,.014,8).rotation.z=pi/2
    }
  }
  // Bake around the neck pivot independently of the chest.
  head.removeFromParent()
  head.position.set(0,.098,0)
  head.rotation.set(0,0,0)
  const helmet=bake(head,false,true)
  helmet.position.set(0,1.576,-.101)
  helmet.name='helmet'
  const torsoMesh=bake(g,false,true)
  torsoMesh.add(helmet)
  return [torsoMesh,armPose(team,style,glove,false)]
}
function armPose(team,style,glove,short){
  const a=accent[team],coat=sleeves[style]??fabrics[team][style],arms=new T.Group()
  const support=new T.Group(),pivot=[-.284,1.086,-.447]
  // Weapon pivots are shared by all five models.
  for(const s of [-1,1]) {
    const elbow=s<0?pivot:[.32,1.091,-.244]
    const hand=s<0?(short?[.057,1.264,-.51]:[.093,1.278,-.894]):[.146,1.278,-.497]
    const shoulder=[s*.251,1.4,-.066]
    sleeve(arms,coat,shoulder,elbow,.123,.8)
    for(let i=1;i<5;i++){
      const f=.4+i*.107
      const joint=t=>shoulder.map((x,k)=>x*(1-t)+t*elbow[k])
      sleeve(arms,i%2?coat:style===2?0x37383b:coat,joint(f),joint(f+.057),.126-.004*i,.91)
    }
    const patch=group(arms,...shoulder)
    patch.rotation.x=s<0?.78:.48
    contour(patch,coat,[[-.189,.111,.118],[-.118,.142,.139],[-.045,.135,.141],[.037,.119,.13],[.094,.085,.086],[.105,.054,.06]])
    cyl(patch,a,0,-.145,0,.141,.044,12,.96,false)
    cyl(patch,dark,0,-.202,0,.121,.05,12,1.085)
    box(patch,black,s*.135,-.023,.012,.024,.121,.157)
    for(let j=0;j<3;j++) box(patch,sand,s*.15,-.02,-.026+j*.036,.013,.067,.024).rotation.x=-.28
    const fore=s<0?support:arms
    const joint=t=>elbow.map((x,k)=>x*(1-t)+t*hand[k])
    sleeve(fore,style===1||style>=3?coat:dark,elbow,joint(.84),style===0?.106:.095,.76)
    sleeve(fore,0x41433d,joint(.69),joint(.78),.089,.94)
    sleeve(fore,gloves[glove],joint(.76),hand,.082,.87)
    if(style===1)cyl(patch,0xffe2a3,0,-.108,0,.143,.023,10,1,false)
    if(style===2)box(patch,a,s*.139,.048,0,.026,.061,.117,false)
    cushion(arms,steel,...elbow,.193,.166,.171)
    cushion(fore,gloves[glove],...hand,.134,.097,.139)
    if(s<0){
      for(let i=0;i<4;i++){
        const z=hand[2]-.048+i*.032
        const x=short?.083:.168
        cushion(fore,gloves[glove],x-.017,hand[1]-.008,z,.062,.05,.029).rotation.z=.38
        cushion(fore,gloves[glove],x,hand[1]+.035,z,.034,.075,.029).rotation.z=-.16
        box(fore,0x4d5352,x+.017,hand[1]+.038,z,.009,.028,.02)
      }
      sleeve(fore,gloves[glove],[.046,hand[1],hand[2]+.055],[.024,hand[1]+.118,hand[2]+.034],.026,.8)
    }else{
      for(let i=0;i<3;i++){
        const y=1.278-i*.025
        cushion(fore,gloves[glove],.118,y,-.554,.113,.023,.041).rotation.y=-.25
        cushion(fore,dark,.196,y,-.515,.022,.019,.051)
      }
      sleeve(fore,gloves[glove],[.18,1.3,-.509],[.131,1.286,-.597],.016,.87)
    }
  }
  const fixed=bake(arms,false,true),forearm=bake(support,false,true)
  const hinge=group(fixed,...pivot)
  hinge.name='support'
  forearm.position.fromArray(pivot).negate()
  hinge.add(forearm)
  joinFar(fixed,forearm)
  return fixed
}
function leg(team,s) {
  const g=new T.Group(),color=team?0x53373a:0x263949
  contour(g,color,[[-.485,.082,.085,-.067],[-.406,.101,.113,-.065],[-.37,.096,.104,-.061],[-.345,.109,.112,-.055],[-.301,.103,.116,-.047],[-.195,.119,.129,-.021],[-.074,.132,.144],[0,.112,.13]])
  cushion(g,0x313435,s*.087,-.212,-.008,.081,.203,.198)
  cushion(g,0x50524e,s*.112,-.163,-.023,.055,.08,.173)
  box(g,black,s*.126,-.178,-.01,.019,.056,.029)
  const thigh=bake(g,false,true),lower=new T.Group()
  contour(lower,color,[[-.799,.084,.106],[-.74,.088,.106],[-.692,.107,.118],[-.66,.097,.114],[-.634,.103,.118],[-.575,.096,.103,-.025],[-.526,.099,.096,-.051],[-.437,.086,.088,-.063]])
  cushion(lower,0x303538,0,-.465,-.151,.174,.197,.095)
  cushion(lower,steel,0,-.468,-.188,.14,.122,.049)
  for(const y of [-.385,-.54])cyl(lower,0x2b2a26,0,y,-.059,.107,.035,12)
  for(const side of [-1,1]){
    bar(lower,0x685d4b,[side*.07,-.801,-.157],[-side*.067,-.758,-.121],.009)
    box(lower,0x4c4943,side*.089,-.842,-.102,.022,.026,.159)
  }
  contour(lower,0x252423,[[-.888,.101,.171,-.058],[-.83,.103,.181,-.058],[-.79,.098,.159,-.043],[-.759,.09,.109],[-.674,.091,.108]])
  cushion(lower,black,0,-.877,-.06,.204,.046,.353)
  for(let j=0;j<4;j++)box(lower,0x62594c,0,-.718-.025*j,-.107-.015*j,.116,.008,.016)
  for(let j=0;j<3;j++)box(lower,dark,0,-.435-.03*j,-.213,.084,.009,.009)
  const leg=new T.Group(),knee=group(leg,0,-.46,-.063),shin=bake(lower,false,true)
  shin.position.set(0,.46,.063);knee.add(shin);leg.add(thigh)
  return leg
}
const templates=new Map()
export function operator(team,style=0,glove=0) {
  const templateKey=(style*2+team)*3+glove
  const key=templateKey
  if(!templates.has(key))templates.set(key,[...body(team,style,glove),leg(team,-1),leg(team,1)])
  const actor=new T.Group()
  const [vest,arms,left,right]=templates.get(key).slice(0,4).map(mesh=>mesh.clone())
  const upper=group(actor,0,.92,0)
  vest.position.y=-.92;upper.add(vest)
  const shoulders=group(upper,0,.48,0)
  arms.position.y=-1.4;shoulders.add(arms)
  left.position.set(-.128,.9,-.097)
  right.position.set(.128,.9,.08)
  left.rotation.y=.134;right.rotation.y=-.25
  actor.add(left,right)
  actor.userData={team,style,glove};actor.bones={upper,head:vest.getObjectByName('helmet'),shoulders,left,right,kneeL:left.children[0],kneeR:right.children[0]}
  let current,mesh,far=false,closeGrip
  actor.detail=value=>{
    if(far!==value){far=value;distanceDetail(actor,far);actor.bones.support.visible=!far}
  }
  actor.equip=(id=2,paint=0)=>{
    const key=id*3+paint
    if(current===key)return
    if(mesh)shoulders.remove(mesh)
    if(id===0&&!closeGrip){
      const parts=templates.get(templateKey)
      closeGrip=(parts[4]??=armPose(team,style,glove,true)).clone()
      closeGrip.position.y=-1.4
    }
    if(id===0){
      shoulders.remove(arms);shoulders.add(closeGrip)
      distanceDetail(closeGrip,far)
    }else if(closeGrip?.parent){
      shoulders.remove(closeGrip);shoulders.add(arms)
      distanceDetail(arms,far)
    }
    actor.bones.support=(id===0?closeGrip:arms).getObjectByName('support')
    actor.bones.support.visible=!far
    if(!third.has(key)){
      const h=new T.Group();gun(h,id,paint)
      if(id!==3)box(h,steel,0,-.15,id===0?-.04:-.24,.08,.21,.12)
      third.set(key,bake(h,false,true))
    }
    mesh=third.get(key).clone();mesh.position.set(.106,-.03,-.44);mesh.rotation.x=.033
    shoulders.add(mesh);current=key
    actor.muzzle=point=>actor.worldToLocal(mesh.localToWorld(point.set(0,.025,-lengths[id]-.04)))
    if(far)distanceDetail(mesh,true)
  }
  actor.equip()
  actor.walk=phase=>{left.rotation.x=phase;right.rotation.x=-phase;upper.position.y=.92+Math.abs(phase)*.045}
  return actor
}
