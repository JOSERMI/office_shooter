import * as T from 'three'
import {officeWorld} from './office-world.js'
import {skyline,patina} from './weather.js'
import {grain,fittings} from './scenery.js'
import {box,bar,cyl,bake,group,pi} from './shapes.js'
import {panels} from './panels.js'
import {finish} from './finish.js'
import {maps,level,sectors,containerTop} from './maps.js'

const gold=0xffb634, ivory=0xfff5d8, ink=0x283a49
function sky(scene,night) {
  const sky=new T.Mesh(new T.SphereGeometry(170,36,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{noiseMap:{value:grain(128)},zenith:{value:new T.Color(night?0x252d57:0x32678a)},
      horizon:{value:new T.Color(night?0xef946c:0xf3d8ad)},
      mid:{value:new T.Color(night?0x665985:0x8daeb4)}},
    vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 v;uniform vec3 zenith,mid,horizon;uniform sampler2D noiseMap;
      void main(){
        vec3 p=normalize(v);float h=max(0.,p.y);
        vec3 c=mix(horizon,mid,smoothstep(0.,.33,h));
        c=mix(c,zenith,smoothstep(.2,.75,h));
        vec2 uv=p.xz/(.035+max(.0,p.y))*.043;
        float wisps=texture2D(noiseMap,uv).r*.48+texture2D(noiseMap,uv*2.52).r*.29+
          texture2D(noiseMap,uv*5.32).r*.16+texture2D(noiseMap,uv*12.).r*.07;
        c=mix(c,mix(mid,horizon,.67),smoothstep(.42,.69,wisps)*.71*smoothstep(.01,.21,h));
        float sun=dot(p,normalize(vec3(-1.,.68,-.72)));
        c+=vec3(1.,.78,.46)*(pow(max(sun,0.),24.)*.4+smoothstep(.99971,.99983,sun)*1.35);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-1
  scene.add(sky)
}
function sign(scene,text,x,y,z,width,height,bg,fg,rot=0) {
  const c=document.createElement('canvas')
  c.width=512;c.height=256
  const pen=c.getContext('2d')
  pen.fillStyle=bg;pen.fillRect(0,0,512,256)
  pen.fillStyle=fg;pen.font='900 210px Arial';pen.textAlign='center';pen.textBaseline='middle'
  pen.fillText(text,256,142,470)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  const p=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({map}))
  p.position.set(x,y,z);p.rotation.y=rot;scene.add(p)
}
function cargo(root,x,y,z,red,rotate=false) {
  const g=group(root,x,y,z)
  if(rotate) g.rotation.y=pi/2
  const shade=red?0xad4230:0x185776, side=red?0xea6135:0x2383a1
  box(g,shade,0,1.45,0,6.16,2.9,2.48)
  for(const s of [-1,1]) {
    for(let i=-11;i<=11;i++) box(g,side,i*.254,1.45,1.26*s,.18,2.67,.08)
    for(const i of [0.09,2.81]) box(g,side,0,i,0,6.24,.16,2.64)
    for(const i of [-1.23,1.23]) box(g,side,3.03*s,1.45,i,.16,2.9,.16)
    for(const i of [-.6,.6]) {
      box(g,side,3.095*s,1.44,i,.05,2.52,1.11)
      for(const dx of [-.3,.3]) box(g,0xacc0c0,3.135*s,1.45,i+dx,.04,2.46,.05)
    }
    box(g,ivory,2.1*s,1.96,s*1.31,1.25,.54,.022)
    for(let k=0;k<3;k++) box(g,ink,(1.79+k*.31)*s,1.96,s*1.327,.18,.35,.025).rotation.z=-.3
    box(g,gold,-2.56*s,.49,1.31*s,.33,.28,.025)
  }
}
function crate(root,b,y=0) {
  const count=b.w>3?2:1
  const w=b.w/count, d=b.d,h=b.h-y
  for(let i=0;i<count;i++) {
    const g=group(root,b.left+w*(i+.5),y,b.z)
    const panel=b.kind==='pallet'?0x7e9186:0xc8884d
    const rim=b.kind==='pallet'?0xb8b595:0xc89e67
    box(g,panel,0,h/2,0,w-.1,h-.08,d-.1)
    for(const y of [.09,h-.09]) box(g,rim,0,y,0,w,.16,d)
    for(const s of [-1,1]) for(const t of [-1,1])
      box(g,ink,s*(w-.16)/2,h/2,t*(d-.16)/2,.16,h,.16)
    for(const s of [-1,1]) {
      bar(g,rim,[-w/2+.15,.18,s*d/2],[w/2-.15,h-.18,s*d/2],.12,.07)
      bar(g,rim,[s*w/2,.18,d/2-.15],[s*w/2,h-.18,-d/2+.15],.07,.12)
    }
  }
}
function building(root,x,z,w,d,h,night) {
  const g=group(root,x,0,z),trim=night?0x414f64:0x366375
  box(g,night?0x9eabba:0xd4c9b6,0,h/2,0,w,h,d)
  box(g,trim,0,.47,0,w+.035,.94,d+.035)
  box(g,trim,0,h-.2,0,w+.28,.32,d+.26)
  box(g,night?0xff675e:ivory,0,h-.48,0,w+.06,.08,d+.06,false)
  for(const s of [-1,1]) {
    for(let i=-w/2+.66;i<=w/2-.5;i+=1.04)
      box(g,ink,i,h-1.24,s*(d/2+.018),.89,.86,.09)
    box(g,trim,0,h-1.73,s*(d/2+.04),w+.05,.1,.17)
    for(let i=-d/2+.55;i<=d/2-.5;i+=1.2)
      box(g,ink,s*(w/2+.02),h-1.24,i,.1,.86,1.04)
    box(g,0x39475a,s*w*.17,1.24,s*(d/2+.02),1.27,2.45,.07)
    box(g,gold,s*w*.17,2.36,s*(d/2+.082),1,.09,.1,false)
  }
  box(g,trim,0,h+.35,0,w*.48,.72,d*.49)
  cyl(g,ink,-1,h+1.38,.4,.04,2.8)
  box(g,0xff5544,-1,h+2.78,.4,.14,.16,.14,false)
}
function hvac(root,b) {
  const g=group(root,b.x,0,b.z)
  box(g,0x818c9d,0,b.h/2,0,b.w,b.h,b.d)
  for(const s of [-1,1]) {
    box(g,ink,0,b.h*.51,s*b.d/2,b.w*.89,b.h*.68,.03)
    for(const side of [-1,1]){
      const x=side*b.w*.455,z=s*(b.d/2+.04)
      box(g,0x4c5967,x,b.h*.49,z,.084,b.h*.76,.077)
      for(const y of [.22,b.h-.24])cyl(g,0x242c3c,x,y,z+.041*s,.024,.027,8).rotation.x=pi/2
    }
    for(const k of [-1,1])box(g,0x697280,0,b.h*(.5+k*.38),s*(b.d/2+.026),b.w*.9,.064,.105)
    box(g,gold,s*b.w/2,b.h-.26,0,.04,.23,b.d,false)
    cyl(g,ink,s*b.w*.24,b.h,0,b.w*.17,.15,16)
  }
}
function crane(root,x,z,rot) {
  const g=group(root,x,0,z);g.rotation.y=rot
  const paint=0xc4612b
  for(const s of [-1,1]) {
    for(const t of [-1,1]) {
      bar(g,paint,[s*3,-2,t*2],[s*1.4,10,t*1.5],.65)
      bar(g,paint,[s*1.4,10,t*1.5],[s*.8,15,t*.9],.37)
    }
    box(g,paint,4,10,s*1.62,22,.75,.45)
    for(let n=-6;n<15;n++){
      bar(g,paint,[n,10.4,s*1.65],[n+.5,11.13,s*1.65],.088)
      bar(g,paint,[n+1,10.4,s*1.65],[n+.5,11.13,s*1.65],.088)
    }
    box(g,paint,4.5,11.14,s*1.65,21,.107,.103)
    for(let n=0;n<8;n++)
      bar(g,ink,[-1.46,9.4-n*.66,s*1.75],[1.46,9.4-n*.66,s*1.75],.056)
    bar(g,ink,[.8,15,s*.9],[14,10,s*1.6],.085)
    bar(g,ink,[-.8,15,s*.9],[-6,10,s*1.6],.085)
    box(g,paint,0,6.3,s*1.8,4.5,.44,.4)
  }
  box(g,paint,0,14.95,0,2.25,.4,2.3)
  box(g,paint,0,9.5,0,5,.45,3.55)
  box(g,ivory,2.3,9,1,2,1.8,1.75)
  box(g,ink,2.3,9.24,1,2.04,.81,1.79)
  box(g,paint,-5,11,0,3,1.5,3)
  for(const s of [-1,1]) bar(g,ink,[10,10,s],[10,5,s],.065)
  box(g,paint,10,5,0,.65,.48,2.8)
}
function tower(root,x,z) {
  const g=group(root,x,0,z)
  for(let i=0;i<6;i++) {
    const y=i*3
    for(const s of [-1,1]) {
      box(g,i%2?ivory:0xef434b,s*.72,y+1.5,0,.15,3,.15)
      bar(g,ivory,[s*.72,y,0],[-s*.72,y+3,0],.06)
    }
    if(i===3 || i===4) box(g,ivory,.85,y+1,0,.34,2.6,.54)
  }
  cyl(g,0xff4246,0,18,0,.24,.3,8,1,false)
}
export function world(id) {
  const m=maps[id],night=id===1, scene=new T.Scene()
  if(m.indoor)return officeWorld(scene,m)
  sky(scene,night)
  scene.fog=new T.FogExp2(night?0xba88a5:0xf8e4c4,night?.017:.013)
  const sun=new T.DirectionalLight(night?0xff9866:0xffdeae,night?2.07:2.46)
  sun.position.set(-25,night?13:19,-18)
  const extent=Math.ceil(Math.hypot(m.width,m.depth)/2)+2
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:80})
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.022; sun.shadow.bias=-.0003
  scene.add(sun,new T.HemisphereLight(night?0xafbfde:0xfff9ed,night?0x5a4964:0x94a7c2,1.86))
  const g=new T.Group(),far=new T.Group(),w=m.width,d=m.depth
  scene.detail=finish(scene,id)
  fittings(g,m,night)
  skyline(g,far,m,night)
  panels(scene,m,night)
  // Keep seams and railing posts equally spaced on both sides of the origin.
  for(let i=2;i<w/2;i+=4)for(const s of [-1,1])box(g,night?0x40465a:0x908879,s*i,.002,0,.028,.004,d)
  for(let i=2;i<d/2;i+=4)for(const s of [-1,1])box(g,night?0x40465a:0x908879,0,.002,s*i,w,.004,.028)
  for(const s of [-1,1]) {
    box(g,night?0x8b92a6:0xddd1ba,0,.58,s*(d/2+.14),w+.6,1.16,.3)
    box(g,ink,0,1.16,s*(d/2+.14),w+.6,.105,.36)
    box(g,night?0x8b92a6:0xddd1ba,s*(w/2+.14),.58,0,.3,1.16,d)
    box(g,ink,s*(w/2+.14),1.16,0,.36,.105,d)
    box(g,gold,s*(w/2-1.5),.01,0,.13,.012,d)
    box(g,gold,0,.01,s*(d/2-4),w,.012,.14)
    for(let i=-Math.floor(w/4)*2+2;i<w/2-1;i+=2) box(g,ivory,i,.012,s*4,1.07,.013,.12)
    for(let i=-Math.floor(w/10)*5;i<w/2;i+=5)box(g,ink,i,1.63,s*(d/2+.14),.11,.96,.11)
    for(let i=-Math.floor(d/10)*5;i<d/2;i+=5)box(g,ink,s*(w/2+.14),1.63,i,.11,.96,.11)
    box(g,ink,0,2.07,s*(d/2+.14),w,.05,.05)
    box(g,ink,s*(w/2+.14),2.07,0,.05,.05,d)
    if(night) {
      tower(far,s*11,-s*(d/2+9))
      box(g,0xff674a,s*(w/2+.14),1.24,0,.36,.05,d,false)
    } else {
      building(g,-s*8.5,-s*(d/2+3),13,5,7,false)
      sign(scene,s===1?'01':'02',-s*10,3.2,-s*(d/2+.46),2.8,2,'#1a6580','#fff6df',s===1?0:pi)
      crane(far,s*6,-s*(d/2+11),s===1?-.22:pi-.22)
      for(let j=0;j<3;j++) cargo(far,s*(w/2+3),0,(j-1)*7,j%2===0,true)
    }
  }
  for(const b of m.blocks) {
    if(['red','blue'].includes(b.kind)) cargo(g,b.x,0,b.z,b.kind==='red',b.d>b.w)
    else if(b.kind==='house') building(g,b.x,b.z,b.w,b.d,b.h,night)
    else if(b.kind==='vent') hvac(g,b)
    else if(b.kind==='stack') crate(g,b,containerTop)
    // The building already draws what stands on its roof.
    else if(b.kind!=='roof') crate(g,b)
  }
  for(const s of [-1,1]){
    const x=night?5.5*s:8*s,z=night?3.59*s:-5*s
    if(night){
      sign(scene,'H'+(s>0?1:2),x,2.4,z,1.3,.65,'#142443','#ffb457',s>0?0:pi)
      box(g,0xffcf72,x,2.84,z,1.5,.07,.15,false)
    }else{
      sign(scene,s>0?'07':'04',x,1.38,z+3.13*s,1.36,.76,'#203646','#ffe6a0',s>0?0:pi)
    }
  }
  // Four broad irradiance bands sampled from the CC0 Industrial Sunset panorama.
  for(const side of [-1,1]){
    sectors[id].forEach((name,i)=>sign(scene,name.toUpperCase(),(i-1)*10,.67,side*(d/2-.04),3.36,.72,'#112939','#ffdb73',side<0?0:pi))
    for(const dir of [-1,1]){
      const geo=new T.PlaneGeometry(4,4,4,4);geo.rotateX(-pi/2)
      const pos=geo.attributes.position
      for(let i=0;i<pos.count;i++)pos.setY(i,level(13*side+pos.getX(i),7*dir+pos.getZ(i)))
      geo.computeVertexNormals()
      const lip=new T.Mesh(geo,new T.MeshStandardMaterial({color:night?0x586683:0x968f7d}))
      lip.position.set(13*side,.006,7*dir);lip.receiveShadow=true;scene.add(lip)
    }
  }
  let seed=4137
  const rand=()=>((seed=(seed*16807)%2147483647)/2147483647)
  box(far,night?0x52476d:0x4398ac,0,-2.8,0,180,.4,180)
  for(let i=0;i<80;i++) {
    const a=i*pi/40, radius=night?extent+4+rand()*33:48+rand()*24
    const x=Math.sin(a)*radius,z=Math.cos(a)*radius,ht=night?rand()**2*23+1:rand()**2*10+1
    const col=night?[0x222550,0x3c4063,0x414970][i%3]:0x9cbac0
    box(far,col,x,ht/2-2,z,5,ht+4,5)
    box(far,col,x,ht+.55,z,3,1.1,3)
    if(i%3===0){
      cyl(far,ink,x,ht+1.45,z,.074,3.2,6)
      box(far,night?0xff7043:ivory,x,ht+3.04,z,.18,.24,.18,false)
    }
    if(night) for(let y=ht-1;y>0;y-=1.8) {
      if(rand()>.35) box(far,rand()>.5?0xffc277:0x9ce4ff,x,y,z-Math.sign(z)*2.51,4,.25,.02,false)
      if(rand()>.5) box(far,0xffc996,x-Math.sign(x)*2.51,y,z,.02,.26,4,false)
    }
  }
  scene.skyline=bake(far,false)
  scene.add(scene.skyline,patina(bake(g),night))
  return scene
}
