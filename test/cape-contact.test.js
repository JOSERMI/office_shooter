import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Triangle,Vector3} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {animateGuard} from '../src/guard.js'
import {dress} from '../src/outfitting.js'
import {fitCostume} from '../src/costumes.js'
import {operator} from '../src/models.js'
import {pose} from '../src/pose.js'
import {cape,hangCape} from '../src/cape.js'
import {base,blocked,level,maps} from '../src/maps.js'

const file=await new GLTFLoader().parseAsync(Uint8Array.from(readFileSync('assets/rig/guardia.glb')).buffer,'')
function model(style,full){
  if(!full)return operator(0,style)
  const look={style,team:0,glove:0}
  const actor=dress(animateGuard(file),look)
  actor.userData=look
  fitCostume(actor,0,style)
  return actor
}
function verify(mesh,map){
  mesh.updateWorldMatrix(true,false)
  const {index,attributes:{position}}=mesh.geometry
  const points=[],bounds=new Box3()
  for(let i=0;i<position.count;i++){
    const v=new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld)
    assert.ok(Math.abs(v.x)<map.width/2&&Math.abs(v.z)<map.depth/2)
    assert.ok(v.y>=level(v.x,v.z,map))
    bounds.expandByPoint(v)
    points.push(v)
  }
  const tri=new Triangle()
  for(const b of map.blocks){
    const box=new Box3(new Vector3(b.left,0,b.near),new Vector3(b.right,b.h,b.far))
    if(!box.intersectsBox(bounds))continue
    for(let i=0;i<index.count;i+=3){
      tri.set(points[index.getX(i)],points[index.getX(i+1)],points[index.getX(i+2)])
      assert.ok(!box.intersectsTriangle(tri),'triángulo dentro de '+b.kind)
    }
  }
}

for(const map of maps)for(const full of [false,true]){
  test(map.name+' • '+(full?'GLB':'ligero')+' • giros, esquinas, salto y caída contra la pared',()=>{
    const block=map.blocks.find(b=>b.x===0&&b.z===0)
    const pallet=map.blocks.find(b=>b.kind==='pallet')
    const poses=map.indoor?[
      [-9.549,3,Math.PI/2],[-3,3.049,Math.PI],[-15.451,17,-Math.PI/2],
      [3.451,6,0],[8,22.939,0],[19.539,23,0]
    ]:[
      [0,block.near-.361,0],
      [block.right+.361,block.near-.361,.785],
      [pallet.x,pallet.near-.361,0],
      [map.width/2-.361,map.depth/2-.361,-.785],
      [-map.width/2+.361,-map.depth/2+.361,2.36],
      [13,7,0]
    ]
    for(const style of [7,10,13]){
      const actor=model(style,full),f=hangCape(null,actor,style)
      for(const [x,z,yaw] of poses){
        assert.equal(blocked(map,x,z),false,'ubicación de prueba '+x+' '+z)
        f.reset()
        for(let t=0;t<42;t++){
          const dead=t>=31
          const p={x,z,y:t===19?.62:0,yaw:yaw+(t>=12&&t<21?Math.sin(t)*2.7:0),
            vx:5*Math.sin(yaw),vz:-5*Math.cos(yaw),moving:true,crouch:t>20,weapon:2}
          actor.position.set(x,base(p,map),z);actor.rotation.y=-p.yaw
          if(full)actor.advance(p,.04,false,dead)
          else pose(actor,p,.04,false,dead)
          f.advance(p,.04,dead,1,map)
          if(t%4===0||t>=30)verify(f.mesh,map)
        }
      }
    }
  })
}

test('el borde desliza sobre una pared fina y vuelve a la misma trayectoria al alejarse',()=>{
  const f=cape(10,1),free=cape(10,1)
  const wall={left:-2,right:2,near:.36,far:.39,h:2}
  const map={width:12,depth:12,blocks:[wall]}
  const p={x:0,z:0,vz:-5}
  const coords=c=>c.mesh.geometry.attributes.position.array
  f.mesh.position.y=1.5
  for(let i=0;i<55;i++){f.advance(p,.02,false,1,map);free.advance(p,.02)}
  verify(f.mesh,map)
  assert.ok(Math.max(...coords(f).filter((_,i)=>i%3===2))<wall.near)
  assert.ok(Math.max(...coords(free).filter((_,i)=>i%3===2))>wall.far)
  assert.deepEqual(coords(f).slice(0,75),coords(free).slice(0,75))
  // A low obstacle entirely below the cloth must not act as a high wall.
  wall.h=.12
  f.advance(p,.02,false,1,map);free.advance(p,.02)
  assert.deepEqual(coords(f),coords(free))
  wall.h=2;p.z=-3;f.mesh.position.z=p.z
  f.advance(p,.02,false,1,map);free.advance(p,.02)
  assert.deepEqual(coords(f),coords(free))
})
