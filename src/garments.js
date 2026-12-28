import * as T from 'three'
import {contour,levels,reduceGrid} from './shapes.js'
import {clothAtlas,clothReady} from './face-atlas.js'

// Crop inside each tile to keep bleeding out of the mip levels used in play.
const tiles={3:0,4:1,8:2,10:3,11:4,12:5,13:6,7:7}
const materials=new Map()
function fabric(id,color){
  if(!materials.has(id)){
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:id===9?.43:id===12?.54:.91,color})
    function dress(map){
      mat.map=map;mat.color.setHex(0xffffff)
      mat.needsUpdate=true
    }
    if(clothReady)dress(clothReady)
    else if(typeof document!=='undefined')clothAtlas().then(dress).catch(()=>{})
    materials.set(id,mat)
  }
  return materials.get(id)
}

const rings=[[-.416,.193,.132,.04],[-.344,.195,.14,.031],[-.302,.199,.148,.026],
  [-.217,.202,.143,.021],[-.101,.239,.16,.012],[.014,.258,.177,0],
  [.095,.266,.143,-.014],[.147,.18,.115,-.025],[.169,.089,.085,-.038]]
function fit(y){
  const k=Math.max(1,rings.findIndex(r=>r[0]>=y))
  const a=rings[k-1],b=rings[k]
  return a.map((x,i)=>x+(b[i]-x)*(y-a[0])/(b[0]-a[0]))
}
const profile=Array.from({length:35},(_,i)=>fit(Math.min(.169,-.416+.585*i/34)))
const tailored=new Map()
const bell=x=>Math.exp(-x*x)
export function shirt(id,base){
  const tile=tiles[id]
  if(tile==null)return
  if(!tailored.has(id)){
    const geo=contour(new T.Group(),base,profile,48).geometry
    const {position:p,uv}=geo.attributes,colors=[]
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      const [,w,d,mid]=fit(Math.max(-.416,Math.min(.169,y)))
      const u=x/w,v=(mid-z)/d,front=Math.max(0,v)
      const fold=.006*Math.sin(96*y+8*Math.sin(x*12))*bell((y+.246)/.086)
        +.005*Math.sin(89*x+2*Math.sin(12*y))*bell((Math.abs(u)-.69)/.24)
      const pec=.019*bell((Math.abs(x)-.105)/.091)*bell(y/.074)
      const relief=id===8?.013*bell(x/.037):id===10?.018*bell((x-.9*y-.082)/.068):0
      const extra=id===13?.039:0
      p.setXYZ(i,x+u*(extra+fold),y,z-v*(extra+fold)-front*(pec+relief))
      // Keep the tie, buttons and front pockets off the shoulder blades.
      const back=v<0&&[8,11,12].includes(id)
      const across=back?.081+.082*(1-Math.abs(u)):.5-.467*u
      const down=Math.max(.029,Math.min(.97,(.151-y)*2))
      uv.setXY(i,(tile%3+across)/3,1-(Math.floor(tile/3)+down)/3)
      const light=.74+.33*v*v+13*fold-.11*bell((y+.31)/.021)
      colors.push(light,light,light)
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    levels(geo,reduceGrid(geo,48,profile.length-1,3))
    const mesh=new T.Mesh(geo,fabric(id,id===7?0x104c38:base))
    mesh.name='Cloth'
    tailored.set(id,mesh)
  }
  return tailored.get(id).clone()
}

// Use the last tile of the shared wardrobe atlas for the satin panel.
// The laces and eyelets follow its deformation up to the fitted neckline.
export function satin(at){
  const n=30,rows=24,p=[],uv=[],colors=[],idx=[]
  for(let j=0;j<=rows;j++)for(let i=0;i<=n;i++){
    const u=i/n*2-1,v=j/rows,x=u*(.129-.02*Math.sin(v*Math.PI))
    const top=.049-.102*bell(x/.044)
    const y=top-(top+.337)*v
    const dart=.003*Math.cos(u*14)+.003*Math.sin(y*52+u*2)
    p.push(...at(x,y,.008+dart))
    uv.push((2.5-.469*u)/3,1-(2.035+.92*v)/3)
    const val=1.06-.43*u*u+dart*21
    colors.push(val,val,val)
    if(i&&j){
      const d=p.length/3-1,a=d-n-2
      idx.push(a,a+1,d,a,d,d-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(idx);geo.computeVertexNormals()
  levels(geo,reduceGrid(geo,n,rows,3,true))
  const panel=new T.Mesh(geo,fabric(9,0x781733))
  panel.name='Satin'
  return panel
}
