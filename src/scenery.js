import * as T from 'three'
import {box,cyl,bar,group,pi} from './shapes.js'

// Seeded, periodic noise. The same textures work over file:// and HTTP.
const tiles=new Map()
export function grain(size){
  if(tiles.has(size))return tiles.get(size)
  let seed=10331
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  const data=new Uint8Array(size*size)
  for(let i=0;i<data.length;i++)data[i]=rand()*256
  const t=new T.DataTexture(data,size,size,T.RedFormat)
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.generateMipmaps=true;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.needsUpdate=true;tiles.set(size,t)
  return t
}
export function pavement(night){
  const c=document.createElement('canvas'),n=512
  c.width=c.height=n
  const ctx=c.getContext('2d'),im=ctx.createImageData(n,n)
  let seed=718
  const rand=()=>((seed=seed*16807%2147483647)/2147483647)
  for(let i=0;i<n*n;i++){
    const v=198+rand()*49+(rand()<.03?-47:0)
    im.data.set([v,v-2,v-4,255],i*4)
  }
  ctx.putImageData(im,0,0)
  for(let i=0;i<130;i++){
    const x=rand()*n,y=rand()*n,r=rand()*80+10
    const stain=ctx.createRadialGradient(x,y,0,x,y,r)
    stain.addColorStop(0,'#2727271a');stain.addColorStop(1,'#23232300')
    ctx.fillStyle=stain;ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  for(let i=0;i<2;i++){
    ctx.fillStyle='#16161642';ctx.fillRect(0,0,n,2)
    ctx.fillStyle='#ffffff59';ctx.fillRect(0,2,n,1)
    ctx.translate(n,0);ctx.rotate(pi/2)
  }
  for(let j=0;j<2;j++){
    let x=rand()*n
    ctx.beginPath();ctx.moveTo(x,0)
    for(let i=1;i<14;i++){x+=rand()*22-11;ctx.lineTo(x,i*10)}
    ctx.strokeStyle='#2c2a2557';ctx.stroke()
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(night?9.1:7.8,9.1)
  return map
}

// Steel fittings, conduit and drainage sit on existing solids only.
export function fittings(g,m,night){
  const dark=0x25313b,rim=0x697880,light=0xc4d2ce,gold=0xe9a445
  for(const b of m.blocks){
    const {x,z,h,w,d}=b
    if(b.kind==='house'){
      for(const side of [-1,1]){
        const face=z+side*(d/2+.076)
        for(let j=0;j<2;j++){
          const u=x-side*(w*.5-.24-j*.15)
          cyl(g,j?rim:dark,u,h*.5,face,.06,h,10)
          for(let k=0;k<4;k++)cyl(g,light,u,(k+.5)*h/4,face,.078,.05,10)
        }
        const u=x+side*w*.17
        box(g,rim,u,1.21,face,1.08,2.27,.038)
        box(g,dark,u,1.21,face+side*.03,.96,2.16,.045)
        for(let k=0;k<7;k++)box(g,rim,u,.37+k*.065,face+side*.071,.62,.023,.035)
        box(g,light,u-side*.32,1.07,face+side*.074,.19,.035,.062)
        for(let k=0;k<3;k++)box(g,gold,u-.145+k*.132,1.86,face+side*.06,.058,.18,.01).rotation.z=-.4
        // No railings: people climb up here. A painted edge marks the drop.
        box(g,gold,x+side*(w/2-.09),h+.004,z,.08,.012,d-.1,false)
        box(g,gold,x,h+.004,z+side*(d/2-.09),w-.1,.012,.08,false)
      }
    }else if(b.kind==='box'||b.kind==='pallet'){
      for(const s of [-1,1])for(const t of [-1,1]){
        box(g,0x4e4238,x+s*w*.31,h*.5,z+t*(d/2-.034),.043,h-.06,.045)
        for(const v of [.095,h-.095])cyl(g,dark,x+s*(w/2-.19),v,z+t*(d/2+.015),.032,.04,8).rotation.x=pi/2
      }
    }else if(b.kind==='vent'){
      for(const s of [-1,1])for(let k=0;k<6;k++)
        box(g,rim,x+s*w*.24,h+.084,z,b.w*.3,.018,.04).rotation.y=k*pi/6
    }else if(b.kind==='red'||b.kind==='blue'){
      for(const s of [-1,1]){
        const u=x+s*(w*.5+.022)
        for(const v of [.3,h-.3])box(g,dark,u,v,z,.05,.095,d*.95)
        for(let k=0;k<4;k++)box(g,light,u,h*.5,z+(k-1.5)*d*.265,.052,h*.78,.053)
      }
    }
  }
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++){
      const x=s*(m.width/2-1.15),z=i*9
      box(g,dark,x,.016,z,.44,.02,2)
      for(let k=0;k<18;k++)box(g,rim,x,.032,z-.93+.11*k,.4,.013,.046)
    }
    const z=s*(m.depth/2+.26)
    for(const x of [-12,12]){
      cyl(g,dark,x,2.41,z,.062,4.82)
      box(g,dark,x,4.78,z,1.24,.44,.27)
      for(let k=0;k<3;k++)box(g,night?0xffcb77:0xdce1df,x+(k-1)*.37,4.78,z-.151*s,.31,.26,.055,false)
    }
    const point=i=>[i,3.12+.011*i*i,z]
    for(let i=-12;i<12;i++)bar(g,dark,point(i),point(i+1),.027)
  }
}
