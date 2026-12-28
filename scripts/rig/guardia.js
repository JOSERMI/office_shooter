import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {cushion,bar,box,cyl,sleeve,contour,group,pi} from '../../src/shapes.js'
import {lowerArm,pelvis} from '../../src/figure.js'
import {material,save,tint} from './export.js'

// Bind coordinates in metres. Forward is -Z. The pivot for the firearm
// and the target for each grip are defined in this same coordinate system.
const root=new T.Group(),joints=[],origins={},shapes=new T.Group()
root.name='Guardia'
function joint(name,parent,...xyz){
  const bone=new T.Bone()
  bone.name=name
  origins[name]=new T.Vector3(...xyz)
  bone.position.copy(origins[name])
  if(parent)bone.position.sub(origins[parent])
  ;(parent?root.getObjectByName(parent):root).add(bone)
  joints.push(bone)
}
joint('Hips',null,0,.93,0)
joint('Spine','Hips',0,1.06,0)
joint('Chest','Spine',0,1.32,-.04)
joint('Neck','Chest',0,1.52,-.078)
joint('Head','Neck',0,1.623,-.122)
joint('Aim','Chest',0,1.407,-.075)
joint('Carry','Aim',0,1.407,-.075)
joint('Socket','Carry',.101,1.37,-.44)
const cloth=0x53605d,web=0x4a5049,onyx=0x151c22,kit=0x293239,trim=0x847961
const coat=0x3f6c87,patch=0x53d8ff,gloves=0x423c32
const buckets={fabric:[],rubber:[],hardware:[],glass:[]}
function part(name,mat='fabric',blend){
  const g=group(shapes)
  g.userData={name,mat,blend}
  return g
}
const blend=(a,b,axis,start,end)=>[a,b,axis,start,end]
const torso=part('Chest','fabric',blend('Spine','Chest','y',1.09,1.29))
contour(torso,coat,[[.896,.183,.115],[.975,.205,.143],[1.044,.187,.13],
  [1.112,.188,.133,-.003],[1.147,.198,.14,-.006],[1.181,.214,.147,-.012],
  [1.207,.225,.151,-.019],[1.23,.239,.156,-.026],[1.27,.245,.163,-.031],
  [1.35,.244,.176,-.039],[1.42,.259,.142,-.051],[1.466,.204,.11,-.06],[1.496,.096,.094,-.07]],24)
const belt=part('Hips','rubber')
pelvis(part('Hips','rubber',blend('Hips','Spine','y',.901,1.1)),cloth)
contour(belt,onyx,[[.951,.216,.146],[.98,.218,.152],[1.02,.211,.145]],24)
cushion(belt,trim,0,.985,-.155,.093,.052,.022)
box(belt,kit,0,.985,-.169,.058,.028,.008)
const vest=part('Chest','rubber')
contour(vest,kit,[[1.038,.191,.154,-.01],[1.083,.224,.18,-.01],[1.31,.249,.2,-.029],
  [1.383,.245,.185,-.041],[1.456,.164,.128,-.07]],24)
cushion(vest,web,0,1.265,-.209,.338,.326,.075)
cushion(vest,kit,0,1.246,.161,.354,.36,.119)
for(const z of [-.25,.224]){
  const s=Math.sign(z)
  box(vest,onyx,0,1.354,z,.209,.083,.021)
  for(let j=-1;j<2;j++)box(vest,patch,j*.041,1.355,z+s*.013,.026,.052,.01).rotation.z=-.47
  for(let k=0;k<3;k++)box(vest,web,0,1.124+k*.046,z,.298,.024,.017)
}
for(let j=-1;j<=1;j++){
  cushion(vest,0x303932,j*.089,1.167,-.253,.086,.161,.076)
  box(vest,0x1d2723,j*.089,1.214,-.295,.073,.045,.012)
  box(vest,trim,j*.089,1.204,-.304,.027,.012,.005)
}
const collar=part('Neck','fabric',blend('Chest','Neck','y',1.45,1.54))
contour(collar,web,[[1.418,.153,.12,-.079],[1.457,.174,.146,-.07],[1.499,.171,.139,-.078],
 [1.523,.145,.133,-.081],[1.551,.136,.118,-.093],[1.584,.094,.103,-.094]],22)
const hood=part('Head'),helmet=part('Head','rubber'),metal=part('Head','hardware'),lens=part('Head','glass')
// Hood, cheekbones, chin and folded face covering.
contour(hood,0x282f33,[[1.512,.051,.059,-.155],[1.536,.077,.086,-.156],[1.583,.101,.109,-.139],
 [1.637,.107,.119,-.124],[1.698,.107,.124,-.12],[1.756,.09,.106,-.117],[1.8,.046,.067,-.104]],24)
contour(hood,0x212628,[[1.519,.052,.045,-.18],[1.559,.087,.064,-.2],[1.594,.094,.076,-.192],
 [1.611,.096,.081,-.197],[1.632,.084,.076,-.191],[1.66,.029,.048,-.221]],20)
contour(helmet,onyx,[[1.685,.129,.157,-.123],[1.709,.145,.17,-.127],[1.728,.138,.164,-.126]],32)
contour(helmet,coat,[[1.705,.14,.166,-.124],[1.735,.144,.168,-.123],[1.788,.128,.148,-.118],
  [1.829,.092,.11,-.117],[1.847,.048,.067,-.116],[1.853,.016,.02,-.116]],32)
cushion(helmet,onyx,0,1.756,-.283,.084,.074,.021).rotation.x=-.28
box(metal,web,0,1.755,-.295,.053,.045,.012).rotation.x=-.28
box(metal,onyx,0,1.755,-.302,.035,.031,.009).rotation.x=-.28
// Helmet scrim, radio headset with boom, retention rails and a stitched
// plate carrier. All pieces join the existing four skinned batches.
const radio=part('Chest','hardware')
cushion(radio,onyx,.146,1.374,.211,.083,.157,.076)
for(let i=0;i<4;i++)box(radio,web,.146,1.353+.014*i,.251,.061,.006,.007)
cyl(radio,onyx,.161,1.502,.213,.009,.137,10)
bar(metal,onyx,[.156,1.626,-.127],[.122,1.571,-.217],.011)
bar(metal,onyx,[.122,1.571,-.217],[.04,1.579,-.288],.01)
cushion(helmet,kit,.038,1.579,-.29,.055,.025,.026)
cushion(helmet,web,0,1.744,.036,.18,.055,.028)
for(const s of [-1,1]){
  const rail=group(metal,s*.128,1.737,-.159)
  rail.rotation.y=s*-.27
  cushion(rail,kit,0,0,0,.036,.05,.161)
  for(let j=0;j<5;j++)box(rail,onyx,s*.018,0,.026*j-.055,.008,.028,.014).rotation.x=-.23
  for(const z of [-.069,.066])cyl(rail,trim,s*.019,0,z,.006,.01,8).rotation.z=pi/2
  for(const y of [1.696,1.703])bar(helmet,kit,[.005*s,y,-.3],[s*.11,y-.003,-.245],.009)
  const strap=group(helmet,s*.081,1.795,-.191)
  strap.rotation.set(-.65,-s*.7,0)
  cushion(strap,kit,0,0,0,.058,.047,.017)
  for(let j=-1;j<=1;j++)box(strap,web,.015*j,0,-.01,.008,.031,.005)
  for(let j=0;j<5;j++){
    const x=s*(.046+j*.012)
    box(vest,trim,x,1.417,-.193,.006,.004,.009)
  }
  for(let j=0;j<4;j++){
    const y=1.078+j*.066
    cushion(vest,0x363d36,s*.196,y,-.101,.077,.046,.133).rotation.y=-s*.42
    box(vest,onyx,s*.231,y,-.091,.009,.024,.059)
  }
  for(const j of [-1,0,1]){
    const x=j*.089+s*.03
    box(vest,web,x,1.14,-.293,.012,.104,.012)
    box(vest,trim,x,1.19,-.301,.013,.014,.007)
  }
}
for(const s of [-1,1]){
  const right=s>0,k=right?'R':'L'
  // Ear seals, recessed visor housing, frame, chin strap, webbing.
  cyl(helmet,onyx,.116*s,1.644,-.097,.071,.061,24).rotation.z=pi/2
  cyl(metal,kit,.148*s,1.644,-.097,.055,.018,20,.87).rotation.z=pi/2
  cushion(helmet,web,.158*s,1.646,-.098,.018,.079,.057)
  bar(helmet,onyx,[s*.14,1.649,-.12],[s*.122,1.769,-.099],.018)
  bar(helmet,trim,[s*.109,1.639,-.118],[s*.066,1.535,-.203],.023)
  bar(helmet,onyx,[s*.097,1.667,-.23],[s*.119,1.688,-.129],.03)
  for(const [g,c,z,w,h,d] of [[helmet,onyx,-.242,.126,.077,.052],[metal,kit,-.266,.114,.067,.019],[lens,0x234957,-.276,.104,.055,.018]]){
    const m=cushion(g,c,s*.056,1.669,z,w,h,d)
    m.rotation.set(.053,-s*.315,-s*.065)
  }
  for(let j=0;j<3;j++){
    bar(hood,0x3e4444,[s*.004,1.607-.018*j,-.276+.008*j],[s*.073,1.592-.018*j,-.235+.007*j],.005)
    box(metal,onyx,s*.141,1.737,-.172+j*.043,.019,.022,.032)
  }
  box(helmet,patch,s*.143,1.715,-.102,.009,.013,.093)
  bar(helmet,web,[s*.118,1.748,-.197],[s*.054,1.834,-.154],.015)
  box(helmet,kit,s*.091,1.771,-.008,.066,.042,.031).rotation.y=s*.43
  for(const z of [-.168,.021]){
    bar(vest,web,[s*.143,1.319,z-.035],[s*.163,1.437,z],.067,.045)
    box(vest,trim,s*.154,1.396,z-.034,.063,.022,.031)
  }
  cushion(vest,web,s*.155,1.425,-.072,.082,.067,.255)
  cushion(belt,web,s*.206,.931,-.04,.075,.15,.132)
  box(belt,onyx,s*.234,.948,-.044,.025,.048,.092)
  for(const z of [-.082,.026])box(belt,trim,s*.248,.945,z,.015,.022,.014)
  // Spline profiles for sleeves and trousers. Smooth weights across
  // the elbow, knee and ankle so the cloth deforms at the joints.
  const hip=[s*.109,.889,right?.046:-.049],knee=[s*.12,.481,hip[2]-.046],ankle=[s*.128,.106,hip[2]]
  joint('Thigh'+k,'Hips',...hip)
  joint('Calf'+k,'Thigh'+k,...knee)
  joint('Foot'+k,'Calf'+k,...ankle)
  joint('Toe'+k,'Foot'+k,ankle[0],.044,ankle[2]-.124)
  const leg=part('Thigh'+k,'fabric',blend('Calf'+k,'Thigh'+k,'y',.399,.553))
  leg.position.set(hip[0],0,hip[2])
  contour(leg,cloth,[[.125,.075,.081],[.173,.089,.096],[.218,.098,.106,-.005],[.238,.087,.092,-.003],
   [.254,.092,.099],[.31,.092,.1,-.01],[.403,.083,.087,-.037],[.476,.087,.1,-.045],
   [.519,.092,.104,-.046],[.548,.097,.107,-.038],[.57,.093,.099,-.035],[.64,.107,.114,-.02],
   [.747,.116,.127,-.014],[.867,.111,.136],[.945,.082,.098]],18)
  const thigh=part('Thigh'+k),shin=part('Calf'+k,'rubber'),boot=part('Foot'+k,'rubber')
  cushion(thigh,web,s*.2,.704,hip[2],.069,.191,.166)
  cushion(thigh,cloth,s*.225,.751,hip[2],.044,.071,.157)
  box(thigh,onyx,s*.251,.731,hip[2],.011,.039,.03)
  for(const y of [.403,.55])cyl(y>.5?thigh:shin,onyx,knee[0],y,knee[2],.101,.031,16).scale.z=1.08*.101
  cushion(shin,kit,knee[0],.473,knee[2]-.088,.159,.191,.069)
  cushion(shin,0x475050,knee[0],.469,knee[2]-.114,.126,.116,.042)
  for(let j=-1;j<=1;j++)box(shin,onyx,knee[0],.469+.024*j,knee[2]-.137,.084,.008,.008)
  for(let j=0;j<3;j++){
    box(thigh,web,s*.244,.673-j*.023,hip[2],.013,.012,.128)
    box(thigh,onyx,s*.251,.675-j*.023,hip[2],.008,.013,.023)
  }
  boot.position.set(ankle[0],0,ankle[2])
  contour(boot,0x292a27,[[.021,.089,.152,-.049],[.068,.093,.157,-.047],[.093,.085,.144,-.032],[.115,.083,.109,-.011],[.144,.08,.09],[.201,.075,.085]],20)
  cushion(boot,onyx,0,.034,-.057,.184,.065,.313)
  for(let j=0;j<4;j++){
    bar(boot,trim,[-.05,.112+j*.017,-.123+j*.012],[.049,.12+j*.017,-.113+j*.012],.008)
    box(boot,0x38372f,0,.014,-.183+j*.063,.17,.025,.034)
  }
  const shoulder=[s*.219,1.392,-.081]
  const elbow=right?[.281,1.106,-.248]:[-.236,1.134,-.442]
  const hand=right?[.143,1.26,-.497]:[.081,1.286,-.875]
  joint('Upper'+k,'Carry',...shoulder)
  joint('Fore'+k,'Upper'+k,...elbow)
  joint('Hand'+k,'Fore'+k,...hand)
  joint('Fingers'+k,'Hand'+k,hand[0],hand[1],hand[2]-.041)
  const shoulderPad=part('Upper'+k)
  shoulderPad.position.fromArray(shoulder)
  shoulderPad.rotation.x=right?.48:.78
  contour(shoulderPad,coat,[[-.198,.081,.088],[-.158,.102,.112],[-.1,.112,.125],[-.039,.117,.12],
    [.038,.103,.101],[.078,.074,.082],[.091,.04,.047]],20)
  cyl(shoulderPad,onyx,0,-.141,0,.099,.027,18)
  cushion(shoulderPad,onyx,s*.106,-.041,.004,.021,.102,.112)
  for(let i=0;i<3;i++)box(shoulderPad,trim,s*.117,-.041,-.027+.031*i,.01,.054,.018).rotation.x=-.38
  // A separated armband avoids coplanar shimmer on the sleeve.
  box(shoulderPad,patch,s*.093,-.118,.009,.018,.018,.096)
  for(let n=0;n<7;n++)box(shoulderPad,0x867f69,s*.114,-.001,-.046+n*.015,.008,.004,.008)
  const arm=part('Upper'+k,'fabric',blend('Upper'+k,'Fore'+k,'z',elbow[2]+.075,elbow[2]-.066))
  const at=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t)
  sleeve(arm,coat,shoulder,elbow,.106,.85)
  lowerArm(arm,coat,elbow,hand)
  const fore=part('Fore'+k,'rubber')
  const pad=cushion(fore,kit,elbow[0]+s*.056,elbow[1]-.019,elbow[2]+.03,.058,.102,.111)
  pad.rotation.set(.49,-s*.46,0)
  sleeve(fore,web,at(elbow,hand,.22),at(elbow,hand,.68),.079,.77)
  for(const t of [.29,.5,.73])sleeve(fore,onyx,at(elbow,hand,t),at(elbow,hand,t+.061),.089-t*.033,.96)
  if(!right){
    const watch=group(fore,...at(elbow,hand,.7))
    watch.rotation.y=-.57
    cushion(watch,onyx,-.064,.016,0,.047,.082,.078)
    cyl(watch,trim,-.085,.016,0,.037,.012,22).rotation.z=pi/2
    cyl(watch,0x152224,-.093,.016,0,.032,.008,22).rotation.z=pi/2
    box(watch,patch,-.1,.016,.011,.003,.004,.027)
  }
  const palm=part('Hand'+k,'rubber'),digits=part('Fingers'+k,'rubber')
  sleeve(palm,gloves,at(elbow,hand,.74),hand,.058,.81)
  cushion(palm,gloves,...hand,.121,.088,.116)
  for(let j=0;j<4;j++){
    const y=right?1.289-j*.024:1.308,z=right?-.546:hand[2]-.047+j*.03
    cushion(digits,gloves,.139,y,z,right?.102:.07,right?.024:.046,right?.041:.028)
    cushion(digits,gloves,.165,right?y:y+.033,z,.03,right?.021:.055,.028)
    box(digits,onyx,.18,right?y:y+.027,z,.009,.017,.022)
  }
  sleeve(palm,gloves,[hand[0]-.03,hand[1],hand[2]+.035],[hand[0]-.045,hand[1]+.085,hand[2]-.046],.023,.84)
}
bar(metal,onyx,[.156,1.63,-.083],[.142,1.558,-.23],.011)
bar(metal,onyx,[.142,1.558,-.23],[.055,1.571,-.27],.011)
cushion(helmet,onyx,.045,1.57,-.27,.052,.027,.026)
cushion(vest,onyx,-.164,1.238,.193,.087,.251,.136)
cyl(vest,onyx,-.178,1.435,.207,.008,.32,10)
shapes.updateMatrixWorld(true)
const index=name=>joints.findIndex(b=>b.name===name)
for(const g of shapes.children){
  const {name,blend,mat}=g.userData
  g.traverse(m=>{
    if(!m.isMesh)return
    const geo=m.geometry.clone().applyMatrix4(m.matrixWorld)
    const {position:p,uv}=geo.attributes
    const color=new T.Color(m.userData.tint)
    const n=p.count,c=new T.Float32BufferAttribute(new Float32Array(n*3),3)
    const ids=new T.Uint16BufferAttribute(new Uint16Array(n*4),4),weights=new T.Float32BufferAttribute(new Float32Array(n*4),4)
    const [a,b,axis,start,end]=blend||[name,name]
    const ia=index(a),ib=index(b)
    if(ia<0||ib<0)throw Error(name)
    for(let i=0;i<n;i++){
      const v=new T.Vector3().fromBufferAttribute(p,i)
      const w=blend?T.MathUtils.smoothstep((v[axis]-start)/(end-start),0,1):0
      ids.setXYZW(i,ia,ib,0,0)
      weights.setXYZW(i,1-w,w,0,0)
      const shade=mat==='glass'?.54+.63*T.MathUtils.smoothstep(v.y,1.655,1.684):
      mat==='fabric'?.87+.11*Math.sin(7*v.y+1.8*v.z)+.055*Math.sin(122*v.y+27*v.x):1
    c.setXYZ(i,color.r*shade,color.g*shade,color.b*shade)
      uv.setXY(i,(v.x+.64*v.z)*2.7,(v.y-.47*v.z)*2.7)
    }
    tint(geo,m.userData.tint===coat?1:m.userData.tint===patch?2:m.userData.tint===gloves?3:0)
    geo.setAttribute('color',c);geo.setAttribute('skinIndex',ids);geo.setAttribute('skinWeight',weights)
    buckets[mat].push(geo)
  })
}
root.updateMatrixWorld(true)
const rig=new T.Skeleton(joints)
for(const [name,parts] of Object.entries(buckets)){
  const [rough,metallic]={fabric:[.91,0],rubber:[.66,.07],hardware:[.38,.69],glass:[.14,.4]}[name]
  const mesh=new T.SkinnedMesh(mergeGeometries(parts),material(name,rough,metallic))
  mesh.name='Guard_'+name
  root.add(mesh);mesh.bind(rig)
}
import {actions} from './clips.js'
await save('guardia',root,actions)
