import * as T from 'three'
import {contour,bar,box,cyl,group,reduceGrid} from './shapes.js'

export function pantTint(style){
  if(style===3||style===4)return [.46,.61,.82]
  if(style===7)return [.4,.57,.47]
  if(style===8)return [.39,.43,.53]
  if(style===9)return [.19,.12,.23]
  if(style===11||style===12)return [.81,.62,.53]
  return null
}

export function pantColor(team,style){
  // Match the ripstop dye on the low-detail silhouette across the LOD cut.
  if(style===13)return 0x4a5347
  const tint=pantTint(style)
  if(!tint)return team?0x53373a:0x263949
  const c=new T.Color(0x53605d)
  return c.setRGB(c.r*tint[0],c.g*tint[1],c.b*tint[2]).getHex()
}

// In metres relative to the vertical through the hip. The calf reaches
// farther back than the shin. A second shallow fold bunches over the boot.
const rings=[
 [.137,.066,.073,.006],[.168,.081,.084,.004],[.19,.088,.092,.004],
 [.209,.083,.09,.006],[.227,.09,.094,.008],[.246,.082,.086,.009],
 [.277,.084,.094,.006],[.33,.087,.1,-.002],[.37,.082,.09,-.018],
 [.394,.077,.084,-.03],[.423,.081,.083,-.04],[.451,.077,.088,-.045],
 [.48,.081,.091,-.046],[.51,.086,.096,-.044],[.54,.09,.102,-.043],
 [.563,.094,.108,-.041],[.584,.091,.105,-.037],[.61,.099,.109,-.032],
 [.65,.101,.112,-.026],[.718,.11,.124,-.014],[.79,.114,.134,-.008],
 [.852,.115,.137,.005],[.905,.101,.124,.008],[.95,.082,.099,.007]
]
export function trousers(parent,tint,side,section='whole'){
  const rows=section==='thigh'?rings.slice(11):section==='shin'?rings.slice(0,15):rings
  const n=section==='whole'?14:10
  const obj=contour(parent,tint,rows,n),geo=obj.geometry
  const p=geo.attributes.position
  const dye=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const color=new T.Color(tint)
  for(let i=0;i<p.count;i++){
    const h=p.getY(i),x=p.getX(i)
    const [,w,d,center]=rows.find(row=>Math.abs(h-row[0])<.00001)
    const u=x/w,v=(p.getZ(i)-center)/d
    const gather=h<.29||h>.52&&h<.66
    const ripple=Math.sin(132*h+u*2.7*side+v*1.5)
    const crease=gather?.0045*ripple:.0015*Math.cos(48*h+u*5)
    const quad=h>.53?.009*Math.sin((h-.53)*7)*Math.max(0,-v):0
    const shift=.012*side*(1-T.MathUtils.smoothstep(h,.52,.88))
    p.setXYZ(i,x+shift+u*crease,h+(gather?.008*u*side:0),center+v*(d+crease+quad))
    const light=(gather?.93+.12*ripple:1)-.16*Math.max(0,-u*side)-.08*Math.max(0,v)
    dye.setXYZ(i,color.r*light,color.g*light,color.b*light)
  }
  geo.computeVertexNormals()
  obj.userData.dye=dye
  obj.userData.coarse=reduceGrid(geo,n,rows.length-1,section==='whole'?2:3,false,dye)
}

// Pockets move with the thigh, the shield with the shin. Thin seams and
// press studs are only baked into the close geometry.
export function cargo(parent,side){
  const pocket=group(parent,side*.109,.708,-.007)
  pocket.rotation.set(-.14,side*.095,-side*.1)
  const bag=contour(pocket,0x373f3c,[[-.099,.011,.054],[-.083,.031,.077],
    [-.056,.036,.083],[.034,.034,.082],[.066,.028,.081],[.083,.017,.072]],10)
  const flap=contour(pocket,0x4e564d,[[.008,.013,.043],[.021,.017,.075],[.071,.018,.083],[.081,.011,.07]],10)
  flap.position.x=.026*side
  for(const item of [bag,flap])item.userData.nearOnly=true
  for(const dir of [-1,1]){
    const z=.047*dir
    box(pocket,0x242c2e,side*.043,.041,z,.009,.035,.022)
    cyl(pocket,0x817c64,side*.049,.041,z,.006,.005,7).rotation.z=Math.PI/2
    bar(pocket,0x262e2b,[side*.033,-.077,.045*dir],[side*.036,.01,.05*dir],.005)
  }
  bar(parent,0x303837,[side*.112,.79,-.041],[side*.115,.895,-.054],.006)
  bar(parent,0x747669,[side*.119,.788,-.04],[side*.123,.89,-.053],.003)
  bar(parent,0x182025,[side*.098,.564,-.041],[side*.115,.648,-.043],.006)
}

export function kneePad(parent,side){
  const pad=group(parent,side*.012,.48,-.127)
  const rim=contour(pad,0x1d252b,[[-.092,.037,.023,.024],[-.076,.063,.035,.009],
    [-.025,.076,.043,0],[.047,.078,.044,.001],[.082,.061,.035,.017],[.096,.035,.024,.028]],12)
  rim.userData.fabric=false
  const shell=contour(pad,0x41494b,[[-.065,.026,.014],[-.042,.056,.023],
    [.007,.064,.027],[.045,.055,.024],[.069,.034,.012]],12)
  shell.position.z=-.028
  shell.userData.fabric=false
  shell.userData.nearOnly=true
  for(const dir of [-1,1]){
    for(let j=0;j<3;j++){
      const y=.023-j*.018
      bar(pad,0x20282a,[0,y,-.055],[dir*.04,y+.013,-.048],.006,.005)
    }
    box(pad,0x676758,dir*.072,.019,-.012,.009,.022,.012)
  }
  for(const [height,radius] of [[.407,.089],[.539,.098]]){
    const strap=cyl(parent,0x25282a,side*.012,height,-.042,radius,.027,12)
    strap.scale.z*=1.124
  }
}
