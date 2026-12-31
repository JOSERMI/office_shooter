import {sector7G} from './sector7g.js'
// All coordinates in metres. The same rectangles drive rendering, radar, navigation and hits.
const offsets=[0,-7.5,7.5,-16.5,16.5]
export const spawnAt=(map,side,slot)=>map.spawns[side*offsets.length+slot]
// Use the seat or work surface for feet, while the full height (including
// monitors and backrests) still intercepts bullets. Unlisted solids are walls.
const tops={desk:.78,meeting:.78,private:.78,corner:.78,sofa:.58}
// Flat on top at their full height: a crate leads to a container or an air
// unit, and from there to a roof.
const flat=new Set(['box','pallet','counter','coffee','sink','red','blue','vent','house','roof','stack'])
function arena(name, width, depth, rows) {
  const blocks = rows.map(([x,z,w,d,h,kind]) => ({
    x,z,w,d,h,kind,top:flat.has(kind)?h:tops[kind], left:x-w/2, right:x+w/2, near:z-d/2, far:z+d/2
  }))
  const spawns = [1,-1].flatMap(side => offsets.map(x =>
    ({x:x*side,z:side*(depth/2-2),yaw:side>0 ? 0 : Math.PI})))
  return {name,width,depth,blocks,spawns,platforms:blocks.filter(b=>b.top)}
}

// The machine room in the middle of each roof is solid too. Like everything
// raised, it is a full column standing inside the footprint that carries it.
const rooftops=houses=>houses.map(([x,z,w,d,h])=>[x,z,w*.48,d*.49,Math.round(h*100+71)/100,'roof'])
export const containerTop=2.9

export const maps = [
  arena('Dársena',41.6,46.8,[
    [0,0,6.2,2.6,2.9,'red'], [-2,2.1,1.6,1.6,1.65,'box'],
    [2,-2.1,1.6,1.6,1.65,'box'],
    [-8,5,2.8,6.2,2.9,'blue'], [8,-5,2.8,6.2,2.9,'blue'],
    [6.6,8.6,6.2,2.6,2.9,'blue'], [-6.6,-8.6,6.2,2.6,2.9,'red'],
    [-13,-3.5,6,5,5.6,'house'], [13,3.5,6,5,5.6,'house'],
    [2.6,-11,3.4,1.8,1.85,'box'], [-2.6,11,3.4,1.8,1.85,'box'],
    [-12.8,10,2,2,1.1,'pallet'], [12.8,-10,2,2,1.1,'pallet'],
    [-6,-2.4,2,2,1.1,'pallet'], [6,2.4,2,2,1.1,'pallet'],
    [17,11,2.6,6.2,2.9,'blue'], [-17,-11,2.6,6.2,2.9,'red'],
    [-9.5,16,6.2,2.6,2.9,'red'], [9.5,-16,6.2,2.6,2.9,'blue'],
    [5,14.6,3.4,2,1.85,'box'], [-5,-14.6,3.4,2,1.85,'box'],
    // On top of a container, the last step before each customs roof.
    [8.7,8.6,1.6,1.6,4.4,'stack'], [-8.7,-8.6,1.6,1.6,4.4,'stack'],
    ...rooftops([[-13,-3.5,6,5,5.6],[13,3.5,6,5,5.6]])
  ]),
  arena('Azotea',44.2,39,[
    [-5.5,0,4,7,4.6,'house'], [5.5,0,4,7,4.6,'house'],
    [0,0,2.6,2.6,2.35,'vent'],
    [-2.8,7,6.4,2.4,2.25,'vent'], [2.8,-7,6.4,2.4,2.25,'vent'],
    [10,7.3,3,4.6,2.4,'vent'], [-10,-7.3,3,4.6,2.4,'vent'],
    [-14.6,3.5,4.8,2.6,3.4,'house'], [14.6,-3.5,4.8,2.6,3.4,'house'],
    [10,-2.8,2,2.2,1.86,'box'],[-10,2.8,2,2.2,1.86,'box'],
    [-10,10,2,2,1.05,'pallet'], [10,-10,2,2,1.05,'pallet'],
    [4.8,8,2,2,1.85,'box'], [-4.8,-8,2,2,1.85,'box'],
    [17,8.5,3.6,5.4,2.4,'vent'], [-17,-8.5,3.6,5.4,2.4,'vent'],
    [-9.5,13.5,6,2.4,2.25,'vent'], [9.5,-13.5,6,2.4,2.25,'vent'],
    [5,12.1,3.4,2,1.85,'box'], [-5,-12.1,3.4,2,1.85,'box'],
    ...rooftops([[-5.5,0,4,7,4.6],[5.5,0,4,7,4.6],[-14.6,3.5,4.8,2.6,3.4],[14.6,-3.5,4.8,2.6,3.4]])
  ]),
  sector7G(arena)
]

export const radius = .36
function overlaps(b,x,z,r){
  return x>b.left-r&&x<b.right+r&&z>b.near-r&&z<b.far+r
}
export function blocked(m,x,z,r=radius,feet=0) {
  return Math.abs(x)>m.width/2-r || Math.abs(z)>m.depth/2-r ||
    m.blocks.some(b=>overlaps(b,x,z,r)&&(b.top===undefined||feet<b.top))
}
export function support(m,x,z){
  let height=0
  for(const b of m.platforms??[])if(b.top>height&&overlaps(b,x,z,radius))height=b.top
  return height
}
export function headroom(m,x,z){
  for(const b of m.lintels??[])if(overlaps(b,x,z,radius))return b.h
  return m.ceiling??Infinity
}

// Ray vs upright box. Distances along the horizontal plane, including pitch for shots.
export const sectors=[['Grúas','Muelle','Aduana'],['Antenas','Núcleo','Turbinas'],['Conexión','Puestos','Servidores']]
export const sector=x=>x<-5?0:x>5?2:1
export const level=(x,z,m)=>m?.indoor?0:.18*Math.max(0,Math.min(1,2-Math.abs(Math.abs(x)-13),2-Math.abs(Math.abs(z)-7)))
export const base=(p,m)=>(p.y||0)+level(p.x,p.z,m)
export const eye=(p,m)=>base(p,m)+(p.crouch?.94:1.55)
export function ray(x,z,dx,dz,slope,left,right,near,far,h,origin=1.55,base=0) {
  const a=(left-x)/(dx || 1e-10), b=(right-x)/(dx || 1e-10)
  const c=(near-z)/(dz || 1e-10), d=(far-z)/(dz || 1e-10)
  const entry=Math.max(Math.min(a,b), Math.min(c,d),0)
  const exit=Math.min(Math.max(a,b),Math.max(c,d))
  if(entry>exit)return Infinity
  if(!slope)return origin>=base&&origin<=h?entry:Infinity
  const top=(h-origin)/slope,bottom=(base-origin)/slope
  const start=Math.max(entry,Math.min(top,bottom))
  return start<=Math.min(exit,Math.max(top,bottom))?start:Infinity
}

export function wallDistance(m,p,dx,dz,slope=0,sight=false) {
  let t=80
  const height=eye(p,m)
  for(const b of m.blocks){
    if(sight&&b.kind==='glass')continue
    t=Math.min(t,ray(p.x,p.z,dx,dz,slope,b.left,b.right,b.near,b.far,b.h,height))
  }
  return t
}


// Cosmetic contact of the first pellet only. The caller has already ruled
// out players. Nothing about a blocked shot is sent to other seats.
export function contact(m,p,dx,dz,slope,distance){
  const h=eye(p,m)
  const floor=slope<0?-h/slope:Infinity
  const t=Math.min(floor,distance)
  const x=p.x+t*dx,z=p.z+t*dz,y=h+t*slope
  if(Math.abs(x)>m.width/2||Math.abs(z)>m.depth/2)return null
  if(t===floor)return [x,level(x,z,m)+.025,z,0,1,0,0]
  for(const b of m.blocks){
    if(x<b.left-.001||x>b.right+.001||z<b.near-.001||z>b.far+.001||y>b.h+.001)continue
    const kind=b.kind==='house'||b.kind==='roof'?0:['box','pallet','stack'].includes(b.kind)?1:2
    const top=Math.abs(y-b.h)<.001
    const side=!top&&Math.abs(Math.abs(x-b.x)-b.w/2)<.001
    const nx=side?Math.sign(x-b.x):0,nz=side||top?0:Math.sign(z-b.z)
    const offset=kind===2?.075:.039
    return [x+nx*offset,y+(top?.025:0),z+nz*offset,nx,+top,nz,kind]
  }
  return null
}

export function visible(m,p,q,sight=true) {
  const dx=q.x-p.x,dz=q.z-p.z,dist=Math.hypot(dx,dz)
  return dist<.01 || wallDistance(m,p,dx/dist,dz/dist,(eye(q,m)-eye(p,m))/dist,sight)>=dist
}

// Precompute the next waypoint for each pair of accessible metre cells.
const cache=new Map()
export function navigation(m) {
  if(cache.has(m)) return cache.get(m)
  // The wall coordinates may be fractional. Keep whole metre cells centred.
  const w=Math.floor(m.width),depth=Math.floor(m.depth),n=w*depth
  const cells=Array.from({length:n},(_,i)=>({x:i%w+.5-w/2,z:Math.floor(i/w)+.5-depth/2}))
  const open=cells.map(p=>!blocked(m,p.x,p.z,.41))
  const nearest=p=>{
    let d=Infinity, id=-1
    // Fast path in open space. Resolve ties in the original grid order.
    const x=Math.floor(p.x+w/2),z=Math.floor(p.z+depth/2)
    for(let j=z-1;j<=z+1;j++)for(let k=x-1;k<=x+1;k++){
      const i=j*w+k
      if(k<0||k>=w||!open[i])continue
      const c=cells[i],r=(c.x-p.x)**2+(c.z-p.z)**2
      if(r<d){d=r;id=i}
    }
    if(d<=2.25)return id
    for(let i=0;i<n;i++) if(open[i]) {
      const c=cells[i],r=(c.x-p.x)**2+(c.z-p.z)**2
      if(r<d) {d=r;id=i}
    }
    return id
  }
  const routes=new Map()
  const next=(p,q)=>{
    const dst=nearest(q),src=nearest(p)
    if(src===dst) return q
    if(!routes.has(dst)){
      const route=new Int16Array(n).fill(-1),queue=[dst]
      route[dst]=dst
      for(let j=0;j<queue.length;j++) {
        const k=queue[j]
        for(const nb of [k-1,k+1,k-w,k+w]) {
          if(!open[nb] || route[nb]!==-1 || Math.abs(cells[nb].x-cells[k].x)>1) continue
          route[nb]=k
          queue.push(nb)
        }
      }
      routes.set(dst,route)
    }
    return cells[routes.get(dst)[src]]
  }
  cache.set(m,next)
  return next
}
