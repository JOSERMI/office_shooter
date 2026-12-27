import * as T from 'three'
import {faceAtlas,atlasReady} from './face-atlas.js'
import {bar,bake,box,contour,cushion,cyl,group} from './shapes.js'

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
function sculpt(id){
  const [cx,eye,nose,lip,chin,width,,bx,by]=landmarks[id]
  const steel=id===7,beast=id===13,soldier=id<3,beard=[4,6,10].includes(id)
  const w=id===9?.096:beast?.127:steel?.117:soldier?.144:.108
  const bottom=beard?(id===6?-.171:-.132):soldier?-.133:-.106
  const crown=soldier?.216:id===7?.166:.201
  // Cross sections through the skull, brow, orbit, malar, jaw and chin.
  // Width, depth and longitudinal offset are independent at each level.
  const rings=[
    [crown,.025,.004,.024,5,.08],
    [crown-.016,.58,.083,.021,9,.58],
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
    [-.048,.875,.091,-.024,lip,.903],
    [-.063,.848,.085,-.027,lip+(chin-lip)*.25,.869],
    [bottom+.022,.714,.069,-.038,chin-22,.717],
    [bottom+.006,.44,.051,-.048,chin-7,.47],
    [bottom,.14,.029,-.06,chin,.19]
  ]
  const pos=[],uv=[],idx=[],colors=[]
  const steps=steel?24:32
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
        if(!back){
          const ax=Math.abs(x)
          const ridge=bell(x/.017)*bell((y-.014)/.046)
          const tip=bell(x/.022)*bell((y+.004)/.015)
          const socket=bell((ax-.045)/.026)*bell((y-.034)/.014)
          const cheek=bell((ax-.063)/.035)*bell((y-.004)/.023)
          const mouth=bell(x/.043)*bell((y+.045)/.019)
          const jaw=bell(x/.047)*bell((y+.089)/.023)
          if(soldier)z-=c*(.031*bell((y-.038)/.035)+.022*bell((y+.06)/.05))
          else if(beast)z-=c*(.098*bell(x/.056)*bell((y+.025)/.052)+.018*cheek)
          else if(steel)z-=c*(.043*Math.max(0,1-ax/.028)*Math.max(0,1-Math.abs(y+.006)/.069)+.022*cheek+.033*jaw-.014*socket)
          else z-=c*((id===9?.016:.022)*ridge+.018*tip-.008*socket+.012*cheek+.013*mouth+.013*jaw+(beard?.019*bell((y+.089)/.05):0))
        }else{
          u=bx+s*17;t=by+17*Math.cos(j*.4+a)
        }
        pos.push(x,y,z)
        uv.push((id%4+Math.min(310,Math.max(4,u))/314)/4,1-(Math.floor(id/4)+t/314)/4)
        const light=back?.64:steel?.8+.26*c:.79+.34*c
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

// Contoured strands narrow at the ends. Several staggered layers break
// up the silhouette, especially at the temples and the back of the head.
function hair(g,id,hue){
  const long=id===6||id===10,up=id===9
  const n=long?25:up?21:18
  for(let i=0;i<n;i++){
    const a=(i/(n-1)-.5)*(long?4.26:3.72)
    const x=(up?.088:.093)*Math.sin(a),z=.109*Math.cos(a)+.01
    const length=(long?.313:id===12?.078:up?.136:.17)+Math.cos(i*3.7)*.024
    const r=(long?.041:up?.023:.029)*(1+.16*Math.sin(i*7))
    const k=group(g,x,.145,z)
    k.rotation.y=a
    k.rotation.z=Math.sin(i*7)*.13
    const color=new T.Color(hue).multiplyScalar(.58+.66*(i%5)/4).getHex()
    contour(k,color,[[-length,.003,.006,.013],[-length*.68,r*.79,r*.77,.016],[-length*.43,r,r,.003],
      [-.02,r*.94,r,-.004],[.027,r*.67,r*.83,-.019],[.057,.01,.011,-.068]],7)
  }
  // Swept fringe across the crown.
  for(let i=-9;i<=9;i++){
    const t=i/9,k=group(g,t*.089,.16-.044*t*t,-.069+.026*Math.abs(t))
    k.rotation.z=up?-.67+.5*t:-.33+.44*Math.sin(i*.9+id)
    k.rotation.x=.41
    const z=up?.01:.006
    const end=up?-.017+.03*t:.003+.026*Math.sin(i*1.8+id)
    contour(k,i%3?hue:new T.Color(hue).multiplyScalar(1.7).getHex(),
      [[end,.004,.006,-.034+z],[.022,.016,.016,-.023+z],[.046,.018,.019,.001],[.049,.009,.025,.041]],7)
  }
  if(up){
    for(let j=0;j<10;j++){
      const b=group(g,0,.115,.122)
      b.rotation.z=j*Math.PI/5
      contour(b,j%2?hue:0x472018,[[-.033,.042,.057,.025],[.047,.034,.052,.033],[.081,.013,.017,.011]],8)
    }
  }
}
function hood(g){
  // A real opening framed by a thick folded, flared cowl.
  const green=0x12503b
  for(let i=-13;i<=13;i++){
    const a=i*.168,k=group(g)
    k.rotation.y=a
    const edge=Math.abs(i)===13,reach=Math.abs(a)/2.18
    const c=edge?0x176145:i%3===0?0x0b3d30:green
    const r=.14+.084*reach**5
    contour(k,c,[[-.158,.045,.045,r+.019],[-.091,.035,.036,r-.018],[.01,.026,.026,r-.027],
      [.099,.025,.024,r-.036],[.151,.027,.028,r-.051],[.202,.034,.035,r-.098],[.222,.028,.036,.018]],8)
  }
  contour(g,0x071c15,[[-.128,.121,.103,-.004],[-.028,.148,.089],[.076,.146,.092],[.173,.105,.14]],24)
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const at=t=>[s*(.016+.112*t),.171-.122*t**1.5,-.154+.017*t]
      const piece=bar(g,green,at(i/7),at((i+1)/7),.041,.058)
      piece.userData.fabric=true
    }
  }
  contour(g,green,[[.131,.134,.144,-.017],[.172,.127,.166,-.024],[.207,.102,.131,-.01],[.224,.041,.064]],24)
}

const cache=new Map()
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
  }else if(id===7)hood(g)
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
    for(let i=0;i<22;i++){
      const a=i*Math.PI/11,k=group(g)
      k.rotation.y=a
      if(Math.cos(a)>-.64)contour(k,i%3?hue:0xf2e1bf,[[-.123,.04,.04,.139],[.031,.045,.053,.135],[.148,.039,.042,.104]],7)
      contour(k,i%3?0xf0dfbe:hue,[[.112,.027,.038,.128],[.171,.043,.053,.105],[.211,.031,.057,.043]],8)
    }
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
      if(id===9)cyl(ear,0xf9e3c2,s*.009,-.026,-.017,.01,.012,10).rotation.x=1.57
      if(id===8)bar(g,black,[s*.094,.04,-.058],[s*.11,.025,.032],.007)
    }
    if(id!==5)hair(g,id,hue)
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
  result.add(sculpt(id))
  cache.set(key,result)
  return result.clone()
}
