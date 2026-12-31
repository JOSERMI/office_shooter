import * as T from 'three'
import {weaponModel} from './models.js'
import {level} from './maps.js'
import {group,cyl,piece,contour,bake,pi} from './shapes.js'

// The label and ground decals are drawn once. No external textures, even
// in the standalone build. Each object has one reusable ground plane.
function paint(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
function finish(g,roughness,metalness){
  const model=bake(g,false)
  model.children[0].material=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness})
  return model
}
function cola(){
  const g=new T.Group()
  const silver=0xe4e9ed,red=0xd80b21
  for(const s of [-1,1]){
    cyl(g,red,0,s*.236,0,s>0?.148:.124,.042,22,s>0?.84:1.19)
    cyl(g,silver,0,s*.26,0,.124,.014,22)
    piece(g,new T.TorusGeometry(.123,.007,5,22),silver,0,s*.269,0,1,1,1).rotation.x=pi/2
  }
  cyl(g,0x959da3,0,.268,0,.106,.005,20)
  cyl(g,0x40464c,0,.272,.058,.033,.004,16).scale.x=.043
  piece(g,new T.TorusGeometry(.026,.009,6,12),silver,0,.278,-.014,1,1.58,1).rotation.x=pi/2
  cyl(g,silver,0,.279,.022,.013,.009,12)
  const model=finish(g,.3,.56)
  const map=paint(1024,512,c=>{
    c.fillStyle='#e50820';c.fillRect(0,0,1024,512)
    c.fillStyle='white';c.textAlign='center'
    for(const x of [0,512,1024]){
      c.save();c.translate(x,240);c.rotate(-.26)
      c.font='italic bold 120px "Brush Script MT","Times New Roman",serif'
      c.fillText('Coca-Cola',0,32,414)
      c.restore()
      c.font='bold 19px Arial';c.fillText('S A B O R   O R I G I N A L',x,65)
      c.beginPath();c.moveTo(x-256,398)
      c.bezierCurveTo(x-65,500,x+65,296,x+256,398)
      c.bezierCurveTo(x+65,330,x-65,563,x-256,398);c.fill()
    }
  })
  const label=new T.Mesh(new T.CylinderGeometry(.148,.148,.434,22,1,true,pi),
    new T.MeshStandardMaterial({map,roughness:.35,metalness:.17}))
  model.add(label)
  return model
}

// Rounded triangular bread. The same perimeter is rippled for the lettuce
// and folded down along the edge of the cheese.
function sandwich(){
  const g=new T.Group()
  const corners=[[-.32,.16],[.32,.16],[.34,.14],[.34,.116],[.025,-.258],
    [0,-.269],[-.025,-.258],[-.34,.116],[-.34,.14]]
  function slice(color,y,h,size,fold=0){
    const n=corners.length*(fold>0?4:1),geo=new T.CylinderGeometry(1,1,1,n)
    const pos=geo.attributes.position
    for(let i=0;i<pos.count;i++){
      const u=pos.getX(i),v=pos.getZ(i)
      if(!u&&!v){pos.setY(i,h*pos.getY(i));continue}
      const t=(Math.atan2(u,v)/2/pi+1)*corners.length
      const j=Math.floor(t),a=corners[j%corners.length],b=corners[(j+1)%corners.length]
      const x=a[0]+(b[0]-a[0])*(t-j),z=a[1]+(b[1]-a[1])*(t-j)
      const wave=Math.sin(4*pi*t+.35)+.5*Math.cos(6*pi*t)
      const r=size+(fold>0?.062*wave:0)
      pos.setXYZ(i,r*x,h*pos.getY(i)+(fold>0?fold*wave:fold*Math.max(0,4*x)),r*z)
    }
    geo.computeVertexNormals()
    piece(g,geo,color,0,y,0,1,1,1)
  }
  for(const s of [-1,1]){
    slice(0xbb6020,s*.128,.042,1)
    slice(0xffe5ae,s*.095,.045,.995)
    slice(0xf4ac57,s*.149,.016,.97)
  }
  slice(0x619529,-.06,.026,1.05,.012)
  slice(0xa6d83c,-.039,.019,1.08,.014)
  slice(0xb93629,-.013,.045,1.06,.007)
  slice(0xffbc19,.014,.026,1.14,-.039)
  for(const x of [-.14,.136]){
    cyl(g,0xcc251c,x,.046,.076,.136,.038,14)
    cyl(g,0xff6343,x,.066,.076,.124,.007,14)
  }
  slice(0x72b52f,.073,.02,1.04,.012)
  const seed=new T.SphereGeometry(1,5,3)
  for(let i=0;i<19;i++){
    const z=.127-.34*((i*.618)%1),x=(.25+z)*.77*Math.sin(71*i)
    piece(g,seed,0xffebba,x,.158,z,.012,.004,.006).rotation.y=i*4.1
  }
  return finish(g,.87,0)
}

function pill(){
  const g=new T.Group()
  for(const s of [-1,1]){
    const half=group(g)
    if(s<0)half.rotation.z=pi
    contour(half,s>0?0x2585ff:0x103ad7,[
      [.007,.137,.137],[.019,.143,.143],[.164,.143,.143],
      [.218,.132,.132],[.265,.101,.101],[.296,.055,.055],[.307,.003,.003]
    ],16)
  }
  cyl(g,0xe8faff,0,0,0,.14,.024,24)
  const badge=new T.BufferGeometry()
  badge.setAttribute('position',new T.Float32BufferAttribute([
    -.021,.204,.143,-.059,.10,.135,-.007,.10,.145,-.035,.031,.141,
    .056,.134,.135,.008,.134,.145,.048,.204,.14
  ],3))
  badge.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(14),2))
  badge.setIndex([0,1,2,0,2,5,5,2,3,3,4,5,5,6,0])
  badge.computeVertexNormals()
  piece(g,badge,0xf3ffff,0,0,.009,1,1,1)
  const model=finish(g,.23,.14)
  model.rotation.z=-.77
  return model
}

function halo(blue){
  const map=paint(192,192,c=>{
    const shade=c.createRadialGradient(96,96,0,96,96,94)
    shade.addColorStop(0,'#031125cf');shade.addColorStop(.65,'#03112555')
    shade.addColorStop(.82,blue?'#119dff50':'#30ff924a');shade.addColorStop(1,'#0000')
    c.fillStyle=shade;c.fillRect(0,0,192,192)
    c.strokeStyle=blue?'#64dbff':'#66ff9d'
    c.lineWidth=4
    for(let i=0;i<4;i++){
      c.beginPath();c.arc(96,96,78,i*pi/2+.085,(i+1)*pi/2-.085);c.stroke()
    }
    c.fillStyle='#efffff'
    for(let i=0;i<4;i++){
      c.translate(96,96);c.rotate(pi/2);c.translate(-96,-96)
      c.fillRect(94,12,4,12)
    }
  })
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
}

export function pickupModels(){
  const root=new T.Group(),ground=new T.PlaneGeometry(1.08,1.08)
  const green=halo(false),blue=halo(true),slots={}
  const drops=[],gold=new T.MeshBasicMaterial({color:0xffbe40,side:T.DoubleSide})
  const circle=new T.RingGeometry(.51,.535,32)
  function drawWeapon(item,n,state,p,map,motion){
    let slot=drops[n]
    if(!slot){
      const base=group(root),ring=new T.Mesh(circle,gold)
      ring.rotation.x=-pi/2;base.add(ring)
      slot=drops[n]={base,pivot:group(base)}
    }
    const {base,pivot}=slot
    if(slot.id!==item.id){
      slot.id=item.id
      const gun=weaponModel(item.id)
      gun.position.z=[.16,.21,.31,.36,.43][item.id]
      pivot.clear();pivot.add(gun)
    }
    base.visible=true
    base.position.set(item.x,.035+(item.y||0)+level(item.x,item.z,map),item.z)
    pivot.position.y=.44+Math.sin(state.time*2+item.z)*.04*motion
    pivot.rotation.y=Math.atan2(p.x-item.x,p.z-item.z)+Math.PI/2
  }
  for(const [kind,model] of Object.entries({cola:cola(),sandwich:sandwich(),pill:pill()})){
    const base=group(root),pivot=group(base)
    const ring=new T.Mesh(ground,kind==='pill'?blue:green)
    ring.rotation.x=-pi/2
    base.add(ring);pivot.add(model)
    slots[kind]={base,pivot}
  }
  return {
    hide(){root.visible=false},
    update(scene,state,p,motion,map){
      if(root.parent!==scene)scene.add(root)
      root.visible=true
      for(const slot of root.children)slot.visible=false
      let n=0
      for(const item of state.drops??[]){
        if((item.x-p.x)**2+(item.z-p.z)**2<24**2)drawWeapon(item,n++,state,p,map,motion)
      }
      for(const item of state.pickups??[]){
        if(item.team!==p.team)continue
        const {base,pivot}=slots[item.kind]
        base.visible=true
        base.position.set(item.x,.035,item.z)
        const phase=state.time*2+item.x
        pivot.position.y=.52+.048*motion*Math.sin(phase)
        pivot.rotation.y=Math.atan2(p.x-item.x,p.z-item.z)+motion*.2*Math.cos(phase*.61)
        pivot.rotation.x=item.kind==='sandwich'?.18:0
        pivot.rotation.z=item.kind==='cola'?-.12:0
      }
    }
  }
}
