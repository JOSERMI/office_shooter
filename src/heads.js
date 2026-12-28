import * as T from 'three'
import {faceAtlas,atlasReady} from './face-atlas.js'
import {levels,reduceGrid,bar,bake,box,contour,cushion,cyl,group} from './shapes.js'

// Atlas landmarks in a 314-unit tile. Measure the eye, nose, mouth and
// jaw independently. Hair, headgear and the wool hood have different crops.
// cx, eyes, nose, mouth, chin, half width, hair colour, rear UV patch
const landmarks=[
  [158,137,178,219,280,123,0x172338,78,55],
  [158,136,177,219,282,124,0x685533,82,52],
  [157,142,178,220,281,127,0x232932,78,53],
  [165,119,164,204,270,93,0x21191b,65,55],
  [167,121,169,208,287,88,0x211a19,89,202],
  [157,107,157,196,265,95,0x925b40,149,47],
  [170,106,151,195,310,101,0x352421,61,133],
  [162,116,172,212,271,95,0x0a352b,93,51],
  [166,127,179,215,275,87,0x161618,74,62],
  [171,121,170,207,264,87,0x702c20,72,97],
  [165,108,151,192,277,94,0x452b21,63,132],
  [173,118,167,208,270,93,0x403b31,106,52],
  [171,128,177,216,270,92,0x27142d,97,48],
  [164,128,201,235,280,108,0xd2bb95,80,35]
]
const materials=new Map()
function material(id){
  const type=id===7?'silver':id<3?'helmet':'skin'
  if(!materials.has(type)){
    const mat=new T.MeshStandardMaterial({roughness:type==='silver'?.37:type==='helmet'?.53:.79,
      metalness:type==='silver'?.46:type==='helmet'?.16:0,vertexColors:true})
    // Changing the map once is enough for all instances, even if the
    // user selected a saved look before its texture finished decoding.
    if(atlasReady)mat.map=atlasReady
    else if(typeof document!=='undefined')faceAtlas().then(texture=>{
      mat.map=texture;mat.needsUpdate=true
    }).catch(()=>{mat.color.setHex(0x896952)})
    materials.set(type,mat)
  }
  return materials.get(type)
}
const bell=x=>Math.exp(-x*x)
function sculpt(id,far=false){
  const [cx,eye,nose,lip,chin,width,,bx,by]=landmarks[id]
  const steel=id===7,beast=id===13,soldier=id<3,beard=[4,6,10].includes(id)
  const w=id===9?.096:beast?.127:steel?.117:soldier?.144:.108
  const bottom=beard?(id===6?-.171:-.132):soldier?-.133:-.106
  const crown=soldier?.216:id===7?.166:id===5?.188:.201
  // Cross sections through the skull, brow, orbit, malar, jaw and chin.
  // Width, depth and longitudinal offset are independent at each level.
  let rings=[
    [crown,.025,.004,.024,5,.08],
    [crown-.016,id===5?.561:.58,.083,.021,9,.58],
    [.147,.89,.113,.013,Math.max(9,eye-94),id===5?.66:.91],
    [.114,1.01,.124,.004,eye-64,id===5?.87:1.02],
    [.073,1,.124,0,eye-32,id===5?.96:1],
    [.055,.995,.124,-.003,eye-17,.985],
    [.035,.982,.119,-.003,eye,.978],
    [.017,.986,.117,-.006,eye+(nose-eye)*.38,.99],
    [-.001,.986,.114,-.008,eye+(nose-eye)*.8,.98],
    [-.012,.97,.11,-.01,nose,.963],
    [-.023,.928,.102,-.015,nose+(lip-nose)*.26,.938],
    [-.039,.892,.096,-.02,lip-6,.914],
    [-.044,.886,.094,-.021,lip-3,.91],
    [-.048,.875,.091,-.024,lip,.903],
    [-.055,.862,.089,-.025,lip+5,.893],
    [-.063,.848,.085,-.027,lip+(chin-lip)*.25,.869],
    [bottom+.022,.714,.069,-.038,chin-22,.717],
    [bottom+.006,.44,.051,-.048,chin-7,.47],
    [bottom,.14,.029,-.06,chin,.19]
  ]
  if(far)rings=rings.filter((_,i)=>[0,2,4,6,9,12,15,17,18].includes(i))
  const pos=[],uv=[],idx=[],colors=[]
  const steps=far?12:steel?28:36
  // Two surfaces meet at the temples. Only the front carries facial
  // features. The nape samples hair, skin or shell without a second face.
  for(const back of [false,true]){
    const start=pos.length/3
    for(const [j,[y,r,d,offset,v,span]] of rings.entries()){
      for(let i=0;i<=steps;i++){
        const a=(i/steps-.5)*Math.PI,s=Math.sin(a),c=Math.cos(a)
        const breadth=s*(steel?1+.17*c*c:1)
        const x=-breadth*w*r
        let z=offset+(back?1:-1)*c*d*(soldier?1.25:1)
        let u=cx+s*width*span,t=v
        if(id===5&&y>.145){u=149+s*36;t=49-(y-.147)*385+7*c}
        if(!back){
          const ax=Math.abs(x)
          const ridge=bell(x/.017)*bell((y-.014)/.046)
          const tip=bell(x/.022)*bell((y+.004)/.015)
          const socket=bell((ax-.045)/.026)*bell((y-.034)/.014)
          const cheek=bell((ax-.063)/.035)*bell((y-.004)/.023)
          const brow=bell((ax-.046)/.029)*bell((y-.055+.14*ax)/.012)
          const nostril=bell((ax-.016)/.008)*bell((y+.012)/.009)
          const lips=bell((y+.044)/.004)+1.4*bell((y+.055)/.006)
          const mouth=bell(x/.04)*(.76*bell((y+.045)/.019)+.31*lips)
          const jaw=bell(x/.047)*bell((y+.089)/.023)
          if(soldier)z-=c*(.031*bell((y-.038)/.035)+.022*bell((y+.06)/.05))
          else if(beast)z-=c*(.098*bell(x/.056)*bell((y+.025)/.052)+.018*cheek)
          else if(steel)z-=c*(.043*Math.max(0,1-ax/.028)*Math.max(0,1-Math.abs(y+.006)/.069)+.022*cheek+.033*jaw-.014*socket)
          else z-=c*((id===9?.016:.022)*ridge+.018*tip+.006*nostril+.006*brow-.009*socket+.013*cheek+.013*mouth+.013*jaw+(beard?.019*bell((y+.089)/.05):0))
        }else{
          u=bx+s*17;t=by+17*Math.cos(j*.4+a)
        }
        pos.push(x,y,z)
        uv.push((id%4+Math.min(310,Math.max(4,u))/314)/4,1-(Math.floor(id/4)+t/314)/4)
        const light=back?(id===5?.97:.64):steel?.88+.3*c:.77+.33*c-.09*bell((y+.074)/.014)
        colors.push(light,light,light)
        if(j&&i){
          const n=start+j*(steps+1)+i,k=n-steps-1
          if(back)idx.push(k-1,k,n,n,n-1,k-1)
          else idx.push(k-1,n,k,k-1,n-1,n)
        }
      }
    }
  }
  // Close both rims, including the underside of the jaw.
  const stride=steps+1,offset=rings.length*stride
  for(let i=0;i<steps;i++){
    const j=offset-stride+i
    idx.push(i,i+1,offset+i,i+1,offset+i+1,offset+i)
    idx.push(j,j+offset,j+1,j+1,j+offset,j+offset+1)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(idx);g.computeVertexNormals()
  const mesh=new T.Mesh(g,material(id))
  mesh.name='Face'
  return mesh
}

// Rings run from the crown down to the hairline. A rolled hem folds
// underneath the rim, so there are no gaps at the temples or under the hood.
function mantle(g,id,hue){
  const hood=id===7,long=id===6||id===10,up=id===9,wool=id===13
  const cols=hood?56:72,rows=18
  const mesh=box(g,hue,0,0,0,1,1,1)
  const pos=[],uv=[],dye=[],idx=[],color=new T.Color(hue)
  for(let j=0;j<=rows+2;j++)for(let i=0;i<=cols;i++){
    const t=Math.min(j/rows,1),roll=Math.max(0,j-rows)
    const a=(i/cols-.5)*Math.PI*2,c=Math.cos(a),s=Math.sin(a)
    // The opening follows the brow, then turns under the jaw at each side.
    const front=1/(1+Math.exp(-11*(c-(hood?.65:.56))))
    const wave=Math.sin(7*a+id+t*3)
    const strand=Math.cos(22*a+t*4+2*wave)
    const curl=Math.sin(12*a+id+t*6)
    const hairline=up?.14+.043*s-.015*Math.cos(a*4):.142+.011*Math.sin(4*a+id)-.004*wave
    const low=hood?-.168:long?-.18+.046*wave:up?.006:id===12?.061:-.035+.04*c
    const edge=hood?-.166+.279*front+.014*Math.cos(3*a):low+(hairline-low)*front+.013*curl
    const top=hood?.243:wool?.223:up?.221:.214
    const y=top-(top-edge)*t*t+.006*roll
    const f=Math.sqrt(Math.max(0,1-((Math.max(.085,y)-.085)/(top-.085))**2))
    const skirt=Math.max(0,(.076-y)/.23)
    const groove=hood?.007*wave+.004*curl:wool?.012*curl+.007*wave:.004*curl+.005*strand
    const rx=hood?.149+.066*skirt**2:wool?.174:up?.111:.122+(long?.041:.001)*skirt
    const rz=hood?.166:wool?.181:.143+(long?.024:.001)*skirt
    const hem=(hood?.016:.01)*roll
    const width=(rx+groove-hem)*f
    const x=width*s+(up?.038:-.014)*f*(1-t)*Math.sin(3*t)
    const z=.006-(rz+groove-hem)*c*f-(hood?.049*front*t**3:0)
    const shine=hood?.89+.14*wave:wool?1+.13*curl:1.1+.39*strand+.29*wave+.26*curl
    const k=shine*(roll===2?.25:1)*(.84+.16*f)
    dye.push(color.r*k,color.g*k,color.b*k)
    pos.push(x,y,z);uv.push(i/cols,t)
    if(i&&j){
      const n=pos.length/3-1,b=n-cols-1
      idx.push(b-1,b,n,b-1,n,n-1)
    }
  }
  // Return the last rows inwards and back up, using a dark lining.
  if(hood||long||wool){
    for(let j=rows-1;j>=0;j--)for(let i=0;i<=cols;i++){
      const a=j*(cols+1)+i
      pos.push(pos[a*3]*.89,pos[a*3+1]-.008,pos[a*3+2]*.89)
      dye.push(color.r*.23,color.g*.23,color.b*.23)
      uv.push(i/cols,j/rows)
      if(i){
        const n=pos.length/3-1,b=n-cols-1
        idx.push(b-1,b,n,b-1,n,n-1)
      }
    }
  }
  const geom=mesh.geometry=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geom.setIndex(idx);geom.computeVertexNormals()
  mesh.userData.dye=new T.Float32BufferAttribute(dye,3)
  mesh.userData.coarse=reduceGrid(geom,cols,pos.length/3/(cols+1)-1,3,true,mesh.userData.dye)
  mesh.userData.fabric=hood||wool
  if(up){
    const bun=box(g,hue,0,.125,.128,.083,.074,.072)
    bun.geometry=new T.SphereGeometry(1,20,14)
  }
}

const cache=new Map(),faces=new Map()
export function sculptedHead(team,id,tone){
  const key=id*2+team
  if(cache.has(key))return cache.get(key).clone()
  const g=new T.Group(),hue=landmarks[id][6],black=0x101315
  if(id<3){
    contour(g,hue,[[.067,.154,.153],[.098,.16,.163],[.163,.144,.15],[.198,.109,.117],[.219,.061,.065],[.223,.009,.02]],20)
    for(const s of [-1,1]){
      cyl(g,black,s*.139,.004,0,.079,.041,14).rotation.z=Math.PI/2
      cyl(g,0x393f45,s*.16,.004,0,.059,.018,12).rotation.z=Math.PI/2
      cushion(g,hue,s*.174,.001,0,.019,.078,.062)
      for(let j=-2;j<=2;j++)cushion(g,black,s*.184,.011*j,0,.005,.005,.044-.004*j*j)
      for(const sign of [-1,1]){
        const stud=cyl(g,0x8e979b,s*.169,.044*sign,.022,.006,.008,8)
        stud.rotation.z=Math.PI/2;stud.userData.metal=true
      }
      if(s<0){
        bar(g,black,[-.159,-.032,-.022],[-.14,-.061,-.136],.008)
        bar(g,black,[-.14,-.061,-.136],[-.081,-.069,-.168],.008)
        cushion(g,0x30343b,-.071,-.068,-.17,.053,.023,.024)
      }
      box(g,team?0xff5432:0x39dcff,s*.156,.116,.02,.012,.024,.079,false)
      bar(g,0x373a3f,[s*.156,.069,0],[s*.137,.176,-.019],.019)
    }
    for(const s of [-1,1]){
      const glint=bar(g,0x3e5355,[s*.033,.077,-.178],[s*.104,.068,-.138],.005)
      glint.userData.lens=true
    }
    cushion(g,black,0,.147,-.151,.078,.092,.043)
    cushion(g,0x414852,0,.143,-.174,.057,.065,.011)
    cushion(g,black,0,.14,-.183,.043,.048,.009)
    if(id===2)for(const x of [-.069,0,.069]){
      const p=group(g,x,.035,-.175+Math.abs(x)*.23)
      p.rotation.y=-x*3
      for(const [r,z,c] of [[.037,0,black],[.032,-.024,0x434654],[.027,-.029,black],[.019,-.033,0xd5201a],[.008,-.035,0xff6340]])
        cyl(p,c,0,0,z,r,z?.006:.049,16,1,r>.02).rotation.x=Math.PI/2
    }
  }else if(id===7)mantle(g,id,0x11513b)
  else if(id===13){
    const ball=new T.SphereGeometry(1,14,10)
    const detail=(color,x,y,z,w,h,d)=>{
      const part=box(g,color,x,y,z,w,h,d)
      part.geometry=ball
    }
    detail(0xf4dfbc,0,.176,-.084,.115,.069,.098)
    detail(0xe5c9a8,0,.151,-.157,.058,.032,.044)
    detail(0x2c201f,0,.152,-.202,.017,.008,.009)
    for(const s of [-1,1]){
      detail(black,s*.052,.182,-.177,.009,.012,.007)
      detail(0xffffff,s*.054,.185,-.183,.0025,.003,.001)
      bar(g,0x352421,[0,.144,-.201],[s*.015,.135,-.195],.003)
    }
    mantle(g,id,0xebd9b8)
    for(const s of [-1,1]){
      const ear=group(g,s*.126,.154,-.011)
      ear.rotation.z=s*1.07
      contour(ear,hue,[[-.171,.006,.009],[-.118,.056,.027],[-.061,.051,.038],[0,.021,.025]])
      contour(ear,0x975b47,[[-.153,.005,.005,-.015],[-.114,.036,.009,-.024],[-.042,.022,.01,-.036]])
    }
  }else{
    for(const s of [-1,1]){
      const ear=group(g,s*(id===9?.095:.106),.003,-.004)
      contour(ear,tone,[[-.032,.008,.013],[-.01,.013,.024],[.027,.017,.025],[.041,.011,.017]],10)
      const fold=group(ear,s*.011,.006,-.003)
      fold.rotation.y=s*1.3
      contour(fold,new T.Color(tone).multiplyScalar(.51).getHex(),[[-.018,.006,.002],[.006,.015,.006],[.026,.009,.004]],8)
      if(id===9)cyl(ear,0xf9e3c2,s*.009,-.026,-.017,.01,.012,10).rotation.x=1.57
      if(id===8)bar(g,black,[s*.094,.04,-.058],[s*.11,.025,.032],.007)
    }
    if(id!==5)mantle(g,id,hue)
    if(id===4){
      for(const s of [-1,1])bar(g,0x3776af,[s*.105,.097,-.049],[s*.074,.115,.106],.046)
      for(let k=0;k<2;k++)bar(g,0x397bb8,[.07,.105,.116],[.142+k*.043,-.07+k*.058,.17],.031,.013)
    }
    if(id===10){
      const halo=box(g,0xffcf71,0,.049,.154,1,1,1,false)
      halo.geometry=new T.TorusGeometry(.212,.005,6,48)
    }
  }
  const result=bake(g,false,true)
  result.name='helmet'
  if(!faces.has(id)){
    const face=sculpt(id)
    levels(face.geometry,sculpt(id,true).geometry)
    faces.set(id,face)
  }
  result.add(faces.get(id).clone())
  cache.set(key,result)
  return result.clone()
}
