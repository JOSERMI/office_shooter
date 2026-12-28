import * as T from 'three'
import {satin} from './garments.js'
import {reduceGrid,bar,box,cushion,cyl,contour} from './shapes.js'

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
    [-.355,.187,.124,.032],[-.28,.191,.126,.018],[-.157,.201,.136,.012],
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
    const clavicle=.009*bell((y-.108+x*.16)/.012)*bell((x-.09)/.12)
    const oblique=.012*bell((x-.144+.19*(y+.19))/.036)*bell((y+.164)/.12)
    return v+clavicle+oblique-.005*bell(x/.018)*bell((y-.015)/.11)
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
    else if(bare){
      const blade=.014*bell((ax-.118)/.067)*bell((y-.006)/.084)
      const spine=.009*bell(ax/.023)
      p.setZ(i,z-depth*(blade-spine))
    }
    let ink=tone
    if(dress){
      const neckline=.05-.104*bell(x/.042)
      const jacket=ax>.093+(.14-y)*.27||depth<.08
      if(jacket)ink=leather
      else if(y<neckline)ink=ax<.026||ax>.125?leather:wine
    }
    dye.setHex(ink).multiplyScalar(.75+.22*depth*depth+.08*Math.sin(x*41+y*11))
    if(bare&&depth>0){
      const pit=bell((ax-.147)/.055)*bell((y+.034)/.015)
      const line=bell(x/.016)*bell((y+.063)/.11)
      const fur=id===6?bell((y+.053-.5*ax)/.1)*bell(ax/.156):0
      dye.multiplyScalar(1-.21*pit-.16*line-fur*(.34+.17*Math.sin(i*47)))
    }
    if(dress&&ink===wine)dye.multiplyScalar(1+.31*Math.cos(66*x+y*4)+.09*Math.sin(y*125+x*23))
    shade.setXYZ(i,dye.r,dye.g,dye.b)
  }
  geo.computeVertexNormals()
  mesh.userData.coarse=reduceGrid(geo,n,profile.length-1,3,false,shade)
  mesh.userData.fabric=false
  mesh.userData.dye=shade
  if(dress){
    // Continuous folded lapels. A raised centre ridge catches the light
    // and both edges follow the shoulder instead of crossing the skin.
    for(const s of [-1,1]){
      const n=6,rows=16,p=[],idx=[],uv=[]
      for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
        const u=i/n*2-1,t=j/rows
        const y=.145-.258*t+.009*u*s
        const x=s*(.079+.078*t)+u*(.011+.013*Math.sin(Math.PI*t))
        p.push(...at(x,y,.008+.009*(1-u*u)))
        uv.push(i/n,t)
        if(i&&j){
          const d=p.length/3-1,a=d-n-2
          idx.push(a,a+1,d,a,d,d-1)
        }
      }
      const part=box(g,0x332233,0,0,0,1,1,1)
      const lapel=part.geometry=new T.BufferGeometry()
      lapel.setAttribute('position',new T.Float32BufferAttribute(p,3))
      lapel.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      lapel.setIndex(idx);lapel.computeVertexNormals()
      part.userData.fabric=true
      part.userData.coarse=reduceGrid(lapel,n,rows,3,true)
    }
    cyl(g,leather,0,.185,-.049,.066,.026,26)
    metal(box(g,brass,0,.167,-.118,.031,.031,.011)).rotation.z=.785
    box(g,0xb80f35,0,.167,-.126,.022,.022,.011).rotation.z=.785
    return satin(at)
  }else if(id===6){
    for(let i=0;i<490;i++){
      const x=Math.sin(i*2.4)*(.177-.002*(i%53)),y=.096-(i%53)*.005+Math.abs(x)*.47
      if(y>.089||Math.abs(x)>interpolate(y)[1]-.01)continue
      const next=x+.004*Math.sin(i*.83)-.032*x
      bar(g,i%3?0x613824:0x764835,at(x,y,.001),at(next,y-.014,.0015),.0015,.001)
    }
  }
}
export function armor(g){
  const green=0x10533c,rim=0x72917a,steel=0xb6c1c1
  const claspZ=-.241
  for(let i=0;i<4;i++){
    const r=.252-.021*i,h=.075+i*.03
    const collar=contour(g,i%2?0x0d4332:green,[
      [h-.032,r*.89,.76*r,-.032],[h-.017,r,.85*r,-.031],
      [h,r*1.02,.87*r,-.031],[h+.019,r*.98,.82*r,-.032],[h+.032,r*.88,.78*r,-.032]
    ],32)
    collar.rotation.z=i%2?.13:-.1
    collar.userData.fabric=true
  }
  for(const s of [-1,1]){
    const pad=new T.Group()
    // The upper arm lifts forward during the GLB running stride.
    // Keep the curved shell over its sleeve throughout that arc.
    pad.position.set(s*.249,.087,-.037)
    pad.scale.set(1.07,1.12,1.23)
    pad.rotation.z=-s*.54
    g.add(pad)
    for(const [ink,rows] of [
      [0x182122,[[-.086,.141,.151],[-.057,.146,.156],[-.039,.141,.154]]],
      [steel,[[-.061,.147,.158],[-.053,.148,.159],[-.03,.144,.155]]],
      [0x233338,[[-.03,.144,.155],[-.017,.145,.155],[-.011,.143,.154]]],
      [0xa9b6b7,[[-.011,.143,.154],[.019,.135,.147],[.054,.112,.127],[.079,.079,.094],[.097,.023,.028]]]
    ])metal(contour(pad,ink,rows,24))
    const x=s*.174
    for(const [r,z,c] of [[.058,.013,0x2b3432],[.052,.006,steel],[.042,0,0x778886],[.036,-.006,steel]]){
      metal(cyl(g,c,x,.092,claspZ+z,r,.011,28)).rotation.x=Math.PI/2
    }
    for(let j=-1;j<=1;j++)box(g,0x394640,x+j*.013,.092,claspZ-.014,.005,.031,.005).rotation.z=-.34
    for(let i=0;i<5;i++){
      const edge=k=>[s*(.168-k*.007),.05-k*.068,-.156+.004*k*k]
      bar(g,green,edge(i),edge(i+1),.067,.046).userData.fabric=true
    }
  }
  for(let i=-10;i<=10;i++){
    const x=.016*i,y=-.008+.084*(i/10)**2
    const link=metal(box(g,0xa69d82,x,y,claspZ-.018+.035*(1-(i/10)**2),1,1,1))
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
