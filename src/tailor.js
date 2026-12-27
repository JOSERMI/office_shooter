import * as T from 'three'
import {bar,box,cushion,cyl,contour} from './shapes.js'

const bell=x=>Math.exp(-x*x)
const metal=part=>{part.userData.metal=true;return part}
const wine=0x73132c,leather=0x17101d,brass=0xc39b62

// Bind-space tailoring. The same grid follows the ribs, waist and hips.
// The garment edges use this surface too, so seams follow the silhouette.
export function tailored(g,id,tone){
  const dress=id===9,bare=id===5||id===6
  const ring=dress?[
    [-.424,.207,.141,.031],[-.328,.184,.132,.025],[-.226,.146,.107,.015],
    [-.166,.15,.117,.004],[-.082,.176,.134,-.003],[.025,.213,.146,-.005],
    [.089,.223,.125,-.014],[.128,.199,.099,-.018],[.169,.063,.063,-.037]
  ]:[
    [-.42,.192,.134,.032],[-.28,.191,.126,.018],[-.157,.201,.136,.012],
    [-.079,.222,.144,.001],[.01,.253,.157,-.011],[.074,.259,.138,-.01],
    [.12,.221,.119,-.024],[.165,.079,.078,-.031]
  ]
  const interpolate=y=>{
    const i=y>=ring.at(-1)[0]?ring.length-1:Math.max(1,ring.findIndex(r=>r[0]>=y))
    const a=ring[i-1],b=ring[i]
    return a.map((n,j)=>n+(b[j]-n)*(y-a[0])/(b[0]-a[0]))
  }
  function relief(x,y){
    x=Math.abs(x)
    if(dress)return .071*bell((x-.087)/.078)*bell((y+.015)/.081)+.005*bell((y+.101)/.013)
    if(!bare)return .006*Math.cos(70*x+3*Math.sin(y*11))
    let v=.034*bell((x-.108)/.087)*bell((y-.012)/.062)
    for(let i=0;i<3;i++)v+=.014*bell((x-.056)/.048)*bell((y+.103+i*.062)/.034)
    return v+.008*bell((y-.107+x*.19)/.016)
  }
  const at=(x,y,pad=.004)=>{
    const [,w,d,z]=interpolate(y)
    return [x,y,z-Math.sqrt(Math.max(0,1-(x/w)**2))*(d+relief(x,y))-pad]
  }
  const n=56,profile=Array.from({length:36},(_,j)=>interpolate(ring[0][0]+j/35*(ring.at(-1)[0]-ring[0][0])))
  const mesh=contour(g,tone,profile,n),geo=mesh.geometry,p=geo.attributes.position
  const dye=new T.Color()
  const shade=new T.BufferAttribute(new Float32Array(p.count*3),3)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),ax=Math.abs(x)
    const [,w,d,mid]=interpolate(y)
    const depth=(mid-z)/d
    if(depth>0)p.setZ(i,z-relief(x,y)*depth)
    let ink=tone
    if(dress){
      const neckline=.05-.104*bell(x/.042)
      const jacket=ax>.093+(.14-y)*.27||depth<.08
      if(jacket)ink=leather
      else if(y<neckline)ink=ax<.026||ax>.125?leather:wine
    }
    dye.setHex(ink).multiplyScalar(.75+.22*depth*depth+.08*Math.sin(x*41+y*11))
    shade.setXYZ(i,dye.r,dye.g,dye.b)
  }
  geo.computeVertexNormals()
  mesh.userData.coarse=geo
  mesh.userData.fabric=false
  mesh.userData.dye=shade
  if(dress){
    // Satin lapels, plunge edging, boning, eyelets and a ruby choker.
    for(const s of [-1,1]){
      for(let j=0;j<12;j++){
        const edge=k=>{
          const x=k*.011
          return at(s*x,.05-.104*bell(x/.042),.007)
        }
        bar(g,0x271121,edge(j),edge(j+1),.01)
      }
      for(const base of [.03,.098,.135])for(let j=0;j<10;j++){
        const seam=k=>at(s*base*(1-.19*Math.sin(k*.31)),-.006-k*.031,.008)
        bar(g,0x261224,seam(j),seam(j+1),.009)
      }
      for(let j=0;j<10;j++){
        const lapel=k=>at(s*(.089+.008*k),.144-.025*k,.011)
        bar(g,0x3c2839,lapel(j),lapel(j+1),.036,.015)
      }
      for(let j=0;j<5;j++){
        const y=-.097-.032*j
        metal(cyl(g,brass,...at(s*.019,y,.011),.005,.006,10)).rotation.x=Math.PI/2
        bar(g,0xa54254,at(s*.019,y,.012),at(-s*.019,y-.032,.012),.004)
      }
    }
    cyl(g,leather,0,.185,-.049,.066,.026,26)
    metal(box(g,brass,0,.167,-.118,.031,.031,.011)).rotation.z=.785
    box(g,0xb80f35,0,.167,-.126,.022,.022,.011).rotation.z=.785
  }else if(id===6){
    for(let i=0;i<490;i++){
      const x=Math.sin(i*2.4)*.164,y=.07-(i%53)*.004+Math.abs(x)*.52
      if(y>.089||Math.abs(x)>interpolate(y)[1]-.01)continue
      const next=x+.007*Math.sin(i*.83)
      bar(g,i%3?0x432416:0x683f2b,at(x,y,.001),at(next,y-.011,.0015),.0023,.002)
    }
  }
}
export function armor(g){
  const green=0x10533c,rim=0x72917a,steel=0xb6c1c1
  for(let i=0;i<4;i++){
    const collar=cyl(g,i%2?0x0a382c:green,0,.076+i*.029,-.031,.253-.019*i,.071,28,.93)
    collar.scale.z*=.85
    collar.rotation.z=i%2?.13:-.1
    collar.userData.fabric=true
  }
  for(const s of [-1,1]){
    const pad=new T.Group()
    pad.position.set(s*.244,.07,-.025)
    pad.rotation.z=-s*.54
    g.add(pad)
    for(const [ink,rows] of [
      [0x182122,[[-.086,.141,.151],[-.057,.146,.156],[-.039,.141,.154]]],
      [steel,[[-.061,.147,.158],[-.053,.148,.159],[-.03,.144,.155]]],
      [0x233338,[[-.03,.144,.155],[-.017,.145,.155],[-.011,.143,.154]]],
      [0xa9b6b7,[[-.011,.143,.154],[.019,.135,.147],[.054,.112,.127],[.079,.079,.094],[.097,.023,.028]]]
    ])metal(contour(pad,ink,rows,24))
    const x=s*.18
    for(const [r,z,c] of [[.058,-.184,0x2b3432],[.052,-.194,steel],[.042,-.202,0x778886],[.036,-.207,steel]]){
      metal(cyl(g,c,x,.092,z,r,.011,22)).rotation.x=Math.PI/2
    }
    for(let j=-1;j<=1;j++)box(g,0x394640,x+j*.013,.092,-.215,.005,.031,.005).rotation.z=-.34
    for(let i=0;i<5;i++){
      const edge=k=>[s*(.168-k*.007),.05-k*.068,-.156+.004*k*k]
      bar(g,green,edge(i),edge(i+1),.067,.046).userData.fabric=true
    }
  }
  for(let i=-10;i<=10;i++){
    const x=.016*i,y=-.008+.084*(i/10)**2
    const link=metal(box(g,0xa69d82,x,y,-.219,1,1,1))
    link.geometry=new T.TorusGeometry(.011,.0035,5,10)
    link.rotation.x=i%2?.97:.12
  }
  for(let j=0;j<5;j++)for(let i=-3;i<=3;i++){
    const x=i*(.042-j*.0015),y=-.018-j*.053,z=-.187+j*.008+1.35*x*x
    const panel=metal(cushion(g,(i+j)%2?0x274638:0x1d3529,x,y,z,.04-j*.001,.049,.017))
    panel.rotation.y=-x*2.5
    metal(box(g,rim,x,y,z-.009,.013,.013,.006)).rotation.z=.785
  }
}
