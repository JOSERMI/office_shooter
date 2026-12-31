import * as T from 'three'
import {group,box,cyl,bake,cushion,sleeve} from './shapes.js'
import {grip} from './grip.js'
import {KNIFE,weapons} from './arsenal.js'

// Same wrist origin as the sidearm, for both the skeleton and the light rig.
const library=new Map()
function build(glove,accent,first){
  const model=new T.Group(),handle=new T.Group()
  if(first){
    sleeve(handle,0x35485f,[.32,-.36,.28],[.05,-.135,0],.098,.82)
    sleeve(handle,glove,[.145,-.213,.106],[.052,-.129,-.015],.088,.86)
    grip(handle,handle,glove,true,0,-.112,-.048)
  }
  const mount=group(handle,0,0,-.064)
  const dark=0x151e28
  cyl(mount,dark,0,-.11,0,.034,.204,12)
  for(let j=0;j<13;j++)cyl(mount,j===1||j===11?accent:0x37434e,0,-.023-j*.014,0,.036,.006,12)
  cyl(mount,0x617082,0,-.211,0,.038,.013,12)
  cushion(mount,dark,0,-.005,0,.134,.025,.062)
  cushion(mount,accent,0,.009,0,.083,.009,.043)
  const hilt=bake(handle,false,true)
  model.add(hilt)
  const blade=group(model,0,.013,-.064)
  blade.rotation.set(-.68,-.17,.36)
  // Tapered spine, separate bevel on both faces and a dark recessed groove.
  const points=[[-.033,0],[.032,0],[.032,.163],[.017,.222],[-.022,.31],[-.033,.21]]
  const path=vertices=>new T.Shape(vertices.map(([x,y])=>new T.Vector2(x,y)))
  const steel=new T.MeshStandardMaterial({color:0x93acbd,metalness:.46,roughness:.32})
  const flat=new T.Mesh(new T.ExtrudeGeometry(path(points),{
    depth:.009,bevelSegments:1,bevelSize:.0015,bevelThickness:.0015
  }),steel)
  flat.position.z=-.0045;blade.add(flat)
  const edge=new T.MeshStandardMaterial({color:0xe3f2fa,metalness:.27,roughness:.22,side:T.DoubleSide})
  const bevel=new T.ShapeGeometry(path([[.019,.022],[.032,.022],...points.slice(2,5),[.003,.217],[.019,.157]]))
  const trim=new T.Group()
  for(const s of [-1,1]){
    const face=new T.Mesh(bevel,edge)
    face.position.z=.0062*s;blade.add(face)
    cushion(trim,0x364959,-.014,.112,.006*s,.008,.148,.0018)
    for(let i=0;i<3;i++)box(trim,accent,-.017+i*.008,.024,.0062*s,.004,.012,.001).rotation.z=-.38
  }
  blade.add(bake(trim,false,true))
  group(blade,-.022,.31,0).name='Tip'
  return model
}

export function knifeModel(glove,finish,first){
  const key=[glove,finish,first].join('/')
  if(!library.has(key))library.set(key,build(glove,[0xffba32,0xee672a,0xb79558][finish],first))
  const root=new T.Group(),blade=library.get(key).clone()
  root.add(blade)
  root.tip=blade.getObjectByName('Tip')
  root.muzzle=0
  root.kick=0
  root.animate=(p,dt,motion=1)=>{
    const phase=1-(p.swing||0)/weapons[KNIFE].interval
    const slash=Math.sin(Math.PI*Math.min(1,phase*1.12))**2*(.25+.75*motion)
    const draw=Math.sin(Math.PI*(p.swap||0)/.38)
    if(first){
      blade.position.set(-.27*slash,-.055*slash,-.24*slash)
      blade.rotation.set(-1.02*slash,.44*slash,.67*slash)
    }else blade.rotation.x=-.9*slash
    return draw
  }
  return root
}
