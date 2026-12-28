import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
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
// Sample a patch of real strands from each character's own UV tile.
// The mirrored repeats meet at the crown instead of the face's UV seam.
const locks={
  3:[110,14,84,33],4:[75,9,53,21],6:[43,67,40,118],
  8:[78,23,71,51],9:[45,42,55,70],10:[49,76,25,115],
  11:[101,13,44,21],12:[109,12,80,35]
}
// Narrow curved locks follow the scalp, cross the hairline and taper
// into wisps. Keep them in the same face draw and drop them at distance.
function fringe(geo,id,cols,rows){
  const {position:p}=geo.attributes
  const pos=[],uv=[],indices=[],colors=[]
  const [x,y,w,h]=locks[id],up=id===9,long=id===6||id===10
  const point=new T.Vector3(),temp=new T.Vector3()
  for(let j=-19;j<=19;j++){
    const phase=j*2.37+id,center=j*.103
    for(let k=0;k<=10;k++){
      const t=k/10,arc=Math.sin(t*Math.PI)
      const twist=up?.6:long?.22*Math.sign(j):.21*Math.cos(phase)
      const a=center+twist*(1-t)+.062*Math.sin(phase+t*8)
      const r=cols*(.5+a/(2*Math.PI)),c=Math.floor(r)
      const ring=rows-10+k
      const index=ring*(cols+1)+c
      point.fromBufferAttribute(p,index).lerp(temp.fromBufferAttribute(p,index+1),r-c)
      const length=id===4?.006:(.019+.016*Math.sin(phase*3))*(long?.66:1)
      const depth=.002+arc*(.005+.003*Math.cos(phase))-.013*t**4*Math.min(1,Math.abs(center))
      for(let i=-1;i<=1;i++){
        const offset=i*(.008+.006*arc)*(1-t*t)
        const lift=depth+(i===0?.004*arc:0)
        pos.push(point.x+offset*Math.cos(a)+lift*Math.sin(a),
          point.y+.004*arc-length*t**5,point.z+offset*Math.sin(a)-lift*Math.cos(a))
        uv.push((id%4+(x+w*(.49+.21*i+.22*Math.sin(phase)))/314)/4,
          1-(Math.floor(id/4)+(y+h*(.08+.84*t))/314)/4)
        const light=(1+.32*Math.sin(phase))*(i===0?1.2:.73)
        colors.push(light,light,light)
        if(k&&i>-1){
          const n=pos.length/3-1
          indices.push(n-4,n-3,n,n-4,n,n-1)
        }
      }
    }
  }
  const locksGeo=new T.BufferGeometry()
  locksGeo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  locksGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  locksGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  locksGeo.setIndex(indices);locksGeo.computeVertexNormals()
  return mergeGeometries([geo,locksGeo])
}
function comb(geo,id,cols,rows){
  const [x,y,w,h]=locks[id],{uv}=geo.attributes,shades=[]
  for(let i=0;i<uv.count;i++){
    const a=(uv.getX(i)-.5)*Math.PI*2,t=uv.getY(i)
    const phase=a*4+t*1.24+Math.sin(a*3+t*4)*.33
    const u=.5+.485*Math.sin(phase)
    const v=.05+.88*t+.044*Math.cos(phase*3)
    uv.setXY(i,(id%4+(x+u*w)/314)/4,1-(Math.floor(id/4)+(y+v*h)/314)/4)
    const edge=i>=(rows+1)*(cols+1)
    const k=Math.max(.07,(edge?.27:1.08)+.16*Math.cos(phase*5)+.13*Math.sin(32*a+5*t))
    shades.push(k,k,k)
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  return geo
}

// Shape keys move the lash line down and the lower lid up over the eye.
// Eyewear, ears and hair remain fixed. Geometry is shared, weights are not.
function eyelids(geo,id,count){
  const p=geo.attributes.position,delta=new Float32Array(p.count*3)
  for(let i=0;i<count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    if(z>-.064||Math.abs(y-.035)>.021||id===4&&x>0)continue
    const r=Math.abs(x)-(id===9?.043:.048)
    const weight=bell((r/.025)**2)*bell(((y-.035)/.013)**2)
    delta[i*3+1]=(.032-y)*weight
    delta[i*3+2]=-.002*weight
  }
  geo.morphTargetsRelative=true
  geo.morphAttributes.position=[new T.Float32BufferAttribute(delta,3)]
}

export function expression(actor,time,seed,dead=false){
  const face=actor.faceMesh??=actor.getObjectByName('Face')
  if(!face?.morphTargetInfluences||!face.geometry.morphAttributes.position)return
  const phase=(time+seed*1.73)%(3.65+.21*(seed%5))
  const blink=Math.max(0,Math.min(1,(phase-2.2)*15,(2.4-phase)*9))
  const next=dead?1:blink*blink*(3-2*blink)
  if(face.morphTargetInfluences[0]===next)return false
  face.morphTargetInfluences[0]=next
  return true
}

function sculpt(id,far=false,hair=null){
  const [cx,eye,nose,lip,chin,width,,bx,by]=landmarks[id]
  const steel=id===7,beast=id===13,soldier=id<3,beard=[4,6,10].includes(id)
  const w=id===9?.094:beast?.127:steel?.117:soldier?.144:beard?.114:id===8?.101:.108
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
  const natural=!steel&&!beast&&!soldier
  if(natural&&!far){
    rings.splice(7,0,[.028,.985,.12,-.004,eye+6,.98],[.023,.986,.118,-.005,eye+12,.986])
    rings.splice(6,0,[.047,.989,.121,-.003,eye-11,.981],[.042,.986,.12,-.003,eye-6,.979])
  }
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
        const chin=bell((y+.084)/.053)
        const shape=natural?(id===9?1-.154*chin:id===5?1+.098*chin:beard?1+.115*chin:1-.048*chin):1
        const x=-breadth*w*r*shape
        let z=offset+(back?1:-1)*c*d*(soldier?1.25:1)
        let u=cx+s*width*span,t=v
        if(id===5&&y>.145){u=149+s*36;t=49-(y-.147)*385+7*c}
        if(!back){
          const ax=Math.abs(x)
          const ridge=bell(x/.017)*bell((y-.014)/.046)
          const tip=bell(x/.022)*bell((y+.004)/.015)
          const socket=bell((ax-.045)/.026)*bell((y-.034)/.014)
          const cheek=bell((ax-.063)/.035)*bell((y-.004)/.023)
          const lids=bell((ax-.047)/.024)*(bell((y-.043)/.005)+.63*bell((y-.026)/.005))
          const arch=bell((ax-.074)/.032)*bell((y+.016)/.034)
          const brow=bell((ax-.046)/.029)*bell((y-.055+.14*ax)/.012)
          const nostril=bell((ax-.016)/.008)*bell((y+.012)/.009)
          const lips=bell((y+.044)/.004)+1.4*bell((y+.055)/.006)
          const mouth=bell(x/.04)*(.76*bell((y+.045)/.019)+.31*lips)
          const jaw=bell(x/.047)*bell((y+.089)/.023)
          if(soldier)z-=c*(.031*bell((y-.038)/.035)+.022*bell((y+.06)/.05))
          else if(beast)z-=c*(.098*bell(x/.056)*bell((y+.025)/.052)+.018*cheek)
          else if(steel)z-=c*(.043*Math.max(0,1-ax/.028)*Math.max(0,1-Math.abs(y+.006)/.069)+.022*cheek+.033*jaw-.014*socket)
          else z-=c*((id===9?.016:.022)*ridge+.018*tip+.006*nostril+.008*brow-.009*socket+.004*lids+.015*cheek-.005*arch+.013*mouth+.013*jaw+(beard?.019*bell((y+.089)/.05):0))
        }else{
          u=bx+s*17;t=by+17*Math.cos(j*.4+a)
        }
        pos.push(x,y,z)
        uv.push((id%4+Math.min(310,Math.max(4,u))/314)/4,1-(Math.floor(id/4)+t/314)/4)
        const light=back?(id===5?.97:.64):steel?.88+.3*c:.77+.33*c-.09*bell((y+.074)/.014)
        const shade=natural&&!back?light*(1-.17*bell((Math.abs(x)-.051)/.032)*bell((y-.049)/.015)
          -.12*bell((y+.019)/.008)*bell(x/.029)-.17*bell((y-bottom)/.022)):light
        colors.push(shade,shade,shade)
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
  const skin=hair?mergeGeometries([g,hair]):g
  if(!far&&natural&&id!==11&&id!==12)eyelids(skin,id,pos.length/3)
  const mesh=new T.Mesh(skin,material(id))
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
    const part=up?-.42:long?.04:id===8?-.38:.35
    const sweep=Math.sin(4*(a-part)+2.7*t)
    const hairline=up?.147+.033*s+.01*sweep:long?.157-.034*Math.abs(s):id===12?.165:id===4?.15:.139+.01*sweep
    const low=hood?-.168:long?-.18+.046*wave:up?.006:id===12?.061:-.035+.04*c
    const edge=hood?-.166+.279*front+.014*Math.cos(3*a):low+(hairline-low)*front+(wool?.013:.003)*curl
    const volume=.006*Math.sin(3*a+1.8*t)*Math.sin(Math.PI*t)
    const top=hood?.243:wool?.223:(up?.216:long?.208:.222)+volume
    const blend=hood||wool?t*t:t*t*(.42+.58*t)
    const y=top-(top-edge)*blend+.006*roll
    const f=Math.sqrt(Math.max(0,1-((Math.max(.085,y)-.085)/(top-.085))**2))
    const skirt=Math.max(0,(.076-y)/.23)
    const groove=hood?.007*wave+.004*curl:wool?.012*curl+.007*wave:.004*curl+.003*strand+.005*sweep
    const rx=hood?.149+.066*skirt**2:wool?.174:up?.111:.122+(long?.041:.001)*skirt
    const rz=hood?.166:wool?.181:.143+(long?.024:.001)*skirt
    const hem=(hood?.016:.017)*roll
    const width=(rx+groove-hem)*f
    const x=width*s+(up?.057:-.014)*f*(1-t)*Math.sin(3*t)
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
  if(!hood&&!wool){
    mesh.removeFromParent()
    if(up){
      const bun=box(g,0x59281e,0,.115,.133,.077,.084,.077)
      bun.geometry=new T.SphereGeometry(1,16,12)
    }
    const near=comb(geom,id,cols,rows)
    return [fringe(near,id,cols,rows),reduceGrid(near,cols,pos.length/3/(cols+1)-1,3,true)]
  }
  mesh.userData.dye=new T.Float32BufferAttribute(dye,3)
  mesh.userData.coarse=reduceGrid(geom,cols,pos.length/3/(cols+1)-1,3,true,mesh.userData.dye)
  mesh.userData.fabric=hood||wool

}

const cache=new Map(),faces=new Map()
export function sculptedHead(team,id,tone){
  const key=id*2+team
  if(cache.has(key))return cache.get(key).clone()
  const g=new T.Group(),hue=landmarks[id][6],black=0x101315
  let hair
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
    cushion(g,0x414852,0,.143,-.174,.057,.065,.011).userData.metal=true
    for(const s of [-1,1]){
      for(let j=0;j<3;j++){
        const p=bar(g,0x353e43,[s*(.046+j*.023),.096,-.15+.011*j],[s*(.043+j*.021),.185-.007*j,-.112+.009*j],.008,.006)
        p.userData.metal=true
      }
    }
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
    if(id!==5)hair=mantle(g,id,hue)
    if(id===4){
      const band=contour(g,0x3776af,[[.078,.118,.123,.004],[.089,.129,.133,.008],[.117,.128,.128,.01],[.129,.119,.123,.01]],32)
      band.rotation.z=-.096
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
    const face=sculpt(id,false,hair?.[0])
    levels(face.geometry,sculpt(id,true,hair?.[1]).geometry)
    faces.set(id,face)
  }
  result.add(faces.get(id).clone())
  cache.set(key,result)
  return result.clone()
}
