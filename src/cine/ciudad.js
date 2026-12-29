import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Colores del isotipo de Dicsys, usados en la torre y en la planta baja.
export const brand=[0x5bc4f1,0x0075be,0xe74e0f,0xf6a500,0xffcb00,0x51ad32]
export const FRENTE=9.4,CARTEL=[0,86,FRENTE+1.25]

export function random(seed){
  return ()=>{
    seed=seed+0x6d2b79f5|0
    let t=Math.imul(seed^seed>>>15,1|seed)
    t=t+Math.imul(t^t>>>7,61|t)^t
    return ((t^t>>>14)>>>0)/4294967296
  }
}
// Junta cajas y perfiles por material: pocas llamadas para muchas piezas.
export class Obra{
  constructor(){this.parts=new Map()}
  add(material,geometry,x=0,y=0,z=0,ry=0,rx=0,rz=0){
    const g=geometry.index?geometry.toNonIndexed():geometry.clone()
    for(const k of Object.keys(g.attributes))if(!['position','normal','uv'].includes(k))g.deleteAttribute(k)
    g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'YXZ')),new T.Vector3(1,1,1)))
    if(!this.parts.has(material))this.parts.set(material,[])
    this.parts.get(material).push(g)
  }
  box(material,w,h,d,x,y,z,ry=0,rx=0,rz=0){this.add(material,new T.BoxGeometry(w,h,d),x,y,z,ry,rx,rz)}
  build(root,shadow=true){
    for(const [material,list] of this.parts){
      const mesh=new T.Mesh(mergeGeometries(list),material)
      mesh.castShadow=shadow&&!material.transparent&&!material.userData.light
      mesh.receiveShadow=shadow
      root.add(mesh)
    }
    this.parts.clear()
    return root
  }
}

// Muro vidriado resuelto en el shader: paños, marcos y luces por ventana.
export function facade({cell=[1.5,3.5],frame=[.07,.12],glass=0x17324a,wall=0x59636e,lit=.3,glow=1.5,instanced=false,apagado=null}={}){
  const m=new T.MeshStandardMaterial({color:wall,roughness:.62,metalness:.25})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{vidrio:{value:new T.Color(glass)}})
    shader.vertexShader='varying vec3 muroP;varying vec3 muroN;varying float muroS;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      ${instanced?`mat4 lugar=modelMatrix*instanceMatrix;muroS=fract(sin(dot(instanceMatrix[3].xz,vec2(12.9,78.2)))*437.5);`:'mat4 lugar=modelMatrix;muroS=.37;'}
      muroP=(lugar*vec4(position,1.)).xyz;muroN=normalize(mat3(lugar)*(normal/${instanced?'vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))':'vec3(1.)'}));`)
    shader.fragmentShader=`varying vec3 muroP;varying vec3 muroN;varying float muroS;uniform vec3 vidrio;
      float azar(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n`+shader.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 an=abs(normalize(muroN));
        vec2 plano=(an.x>an.z?muroP.zy:muroP.xy)/vec2(${cell.map(v=>v.toFixed(2)).join(',')});
        vec2 celda=floor(plano),dentro=fract(plano),ancho=fwidth(plano)+.0001;
        vec2 borde=vec2(${frame.map(v=>v.toFixed(3)).join(',')});
        vec2 abre=smoothstep(borde-ancho,borde+ancho,dentro)*smoothstep(borde-ancho,borde+ancho,1.-dentro);
        float lejos=clamp(max(ancho.x,ancho.y)*1.6-.35,0.,1.);
        float pano=mix(abre.x*abre.y,${((1-2*frame[0])*(1-2*frame[1])).toFixed(3)},lejos)*step(an.y,.5);
        float suerte=azar(celda+floor(muroS*97.));
        float prende=mix(smoothstep(${(1-lit).toFixed(3)}-.02,${(1-lit).toFixed(3)}+.02,suerte),${lit.toFixed(3)},lejos);
        float calmo=${apagado?`step(abs(muroP.x),${apagado[0].toFixed(1)})*step(abs(muroP.y-${apagado[1].toFixed(1)}),${apagado[2].toFixed(1)})*step(8.5,muroP.z)`:'0.'};
        prende*=1.-calmo;
        float tono=azar(celda*1.7+3.1);
        diffuseColor.rgb=mix(diffuseColor.rgb*(.75+.5*muroS),vidrio*(.6+.8*tono),pano);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.009,.016),calmo);`)
      .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.09+.05*tono,pano);')
      .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.72,pano);')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
        float cortina=.55+.45*smoothstep(.2,.9,dentro.y);
        vec3 lampara=mix(vec3(1.,.62,.27),vec3(.72,.88,1.),step(.72,tono));
        totalEmissiveRadiance+=lampara*pano*prende*cortina*(.35+tono)*${glow.toFixed(2)};`)
  }
  m.customProgramCacheKey=()=>['muro',cell,frame,lit,glow,instanced,apagado].join('/')
  return m
}

// Atardecer: degradé, sol bajo y dos capas de nubes.
export function sky(){
  const material=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,
    uniforms:{sol:{value:new T.Vector3(-.62,.13,.42).normalize()}},
    vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec3 dir;uniform vec3 sol;
      float azar(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5);}
      float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);}
      float nubes(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*ruido(p);p=p*2.07+7.3;a*=.5;}return v;}
      void main(){
        vec3 d=normalize(dir);float h=max(d.y,0.);
        float cerca=max(dot(d,sol),0.);
        vec3 c=mix(vec3(1.,.42,.17),vec3(.62,.27,.36),smoothstep(0.,.16,h));
        c=mix(c,vec3(.13,.16,.36),smoothstep(.1,.42,h));
        c=mix(c,vec3(.025,.045,.13),smoothstep(.36,.95,h));
        c=mix(c*vec3(.55,.62,.95),c,.35+.65*smoothstep(-.6,.7,dot(d,sol)));
        c+=vec3(1.,.5,.2)*pow(cerca,9.)*.55+vec3(1.,.78,.5)*pow(cerca,260.)*5.;
        vec2 p=d.xz/(h+.16);
        float n=smoothstep(.46,.82,nubes(p*1.25+2.))*smoothstep(.015,.2,h);
        vec3 luz=mix(vec3(.24,.16,.28),vec3(1.25,.55,.3),smoothstep(-.3,.95,dot(d,sol)));
        c=mix(c,luz,n*.72);
        c=mix(c,vec3(.323,.102,.072),smoothstep(.03,-.01,d.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`})
  const mesh=new T.Mesh(new T.SphereGeometry(900,40,24),material)
  mesh.frustumCulled=false
  return mesh
}

function prism(points,height){
  const shape=new T.Shape(points.map(([x,z])=>new T.Vector2(x,-z)))
  const g=new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false})
  return g.rotateX(-Math.PI/2)
}
// Corta el remate en diagonal: la altura varía con la posición.
function slope(g,height,fall){
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)>height-.01)p.setY(i,height+fall(p.getX(i),p.getZ(i)))
  g.computeVertexNormals()
  return g
}

// Rascacielos original: dos alas facetadas de distinta altura, separadas por
// una grieta de luz con los colores de la marca, sobre un zócalo vidriado.
export function tower(){
  const root=new T.Group(),o=new Obra()
  const skin=facade({cell:[1.55,3.6],frame:[.05,.1],glass:0x1d4262,wall:0x9aa6b2,lit:.3,glow:.85,apagado:[17,CARTEL[1]+.8,5.4]})
  const dark=new T.MeshStandardMaterial({color:0x1a212b,roughness:.45,metalness:.6})
  const metal=new T.MeshStandardMaterial({color:0xc3ccd6,roughness:.3,metalness:.85})
  const left=[[-16,3],[-13,9.4],[-1.6,9.4],[-1.6,-9],[-12,-9],[-16,-5]]
  const right=[[1.6,9.4],[12,9.4],[16,4],[16,-6],[12,-11],[1.6,-11]]
  o.add(skin,slope(prism(left,88),88,(x,z)=>9+(x+16)*.62-(9.4-z)*.1),0,9,0)
  o.add(skin,slope(prism(right,102),102,(x,z)=>16-(x-1.6)*.95-(9.4-z)*.1),0,9,0)
  // Aletas verticales con las aristas marcadas.
  for(const [x,h] of [[-10.2,96],[-7.3,97],[-4.4,99],[4.4,114],[7.3,111],[10.2,108]])o.box(metal,.16,h-9,.55,x,9+(h-9)/2,9.62)
  o.box(dark,3.3,112,15,0,62,-1.6)
  brand.forEach((color,i)=>{
    const light=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(2.1)})
    light.userData.light=true
    const h=17.5
    // El tramo que pasa por detrás del logo queda apagado.
    if(i!==4)o.box(light,.16,h-.7,.2,(i%2?-.62:.62),12+h/2+i*h,6.05)
    if(i!==4)o.box(light,2.9,.12,.2,0,12+i*h,6.05)
  })
  // Zócalo, terrazas y marquesina.
  o.box(dark,34,1.1,24,0,8.55,-1.2)
  o.box(metal,35,.22,25,0,9.2,-1.2)
  for(const [x,y,w] of [[-15.2,40,4],[14.8,58,4.4]]){
    o.box(dark,w,.5,9,x,y,0);o.box(metal,w+.2,.12,9.2,x,y+.3,0)
  }
  // Soporte del cartel.
  for(const x of [-10.5,-3.5,3.5,10.5]){
    o.box(dark,.32,6.2,.32,x,CARTEL[1],FRENTE+.35);o.box(dark,.22,.22,1.3,x,CARTEL[1]+2.2,FRENTE+.5);o.box(dark,.22,.22,1.3,x,CARTEL[1]-2.2,FRENTE+.5)
  }
  o.box(metal,.14,17,.14,6,124,-2);o.box(metal,.09,9,.09,8.4,118,-3)
  o.build(root)
  const beacon=new T.Mesh(new T.SphereGeometry(.42,12,8),new T.MeshBasicMaterial({color:new T.Color(7,.5,.3)}))
  beacon.position.set(6,132.8,-2)
  root.add(beacon)
  root.beacon=beacon
  return root
}

export function city(){
  const root=new T.Group(),r=random(23)
  const wall=facade({cell:[2.1,3.4],frame:[.16,.2],glass:0x101b28,wall:0x4c5057,lit:.26,glow:1.1,instanced:true})
  const list=[]
  for(let i=-15;i<=15;i++)for(let j=-15;j<=9;j++){
    const x=i*31+(r()-.5)*7,z=j*31-14+(r()-.5)*7
    if(Math.abs(x)<34&&z>-34&&z<140)continue
    if(z>70&&Math.abs(x+z*.35)<46)continue
    const d=Math.hypot(x,z),core=Math.exp(-(((d-120)/150)**2))
    list.push([x,z,11+r()*11,12+r()*34*(.4+core)+(r()>.86?38*core:0),11+r()*11])
  }
  const mesh=new T.InstancedMesh(new T.BoxGeometry().translate(0,.5,0),wall,list.length)
  const roofs=new T.InstancedMesh(new T.BoxGeometry().translate(0,.5,0),new T.MeshStandardMaterial({color:0x2c3036,roughness:.9}),list.length)
  const m=new T.Matrix4()
  list.forEach(([x,z,w,h,d],i)=>{
    mesh.setMatrixAt(i,m.makeScale(w,h,d).setPosition(x,0,z))
    roofs.setMatrixAt(i,m.makeScale(w*(.3+.3*r()),2+3*r(),d*(.3+.3*r())).setPosition(x+(r()-.5)*3,h,z+(r()-.5)*3))
  })
  for(const x of [mesh,roofs]){x.frustumCulled=false;x.computeBoundingSphere();root.add(x)}
  // Calles con tránsito: rayas de luz, blancas hacia un lado y rojas al otro.
  const ground=new T.Mesh(new T.PlaneGeometry(5000,5000).rotateX(-Math.PI/2),new T.MeshStandardMaterial({color:0x23262c,roughness:.93}))
  ground.position.y=-.06
  ground.receiveShadow=true
  root.add(ground)
  const cars=new T.InstancedMesh(new T.BoxGeometry(.5,.16,3.4),new T.MeshBasicMaterial(),420)
  const color=new T.Color()
  for(let i=0;i<420;i++){
    const across=i%3===0,lane=Math.round((r()-.5)*(across?24:28))*31+15.5,side=r()>.5?1:-1,run=(r()-.5)*560
    m.makeRotationY(across?Math.PI/2:0)
    m.setPosition(across?run:lane+side*2.2,.55,across?lane-14+side*2.2:run)
    cars.setMatrixAt(i,m)
    cars.setColorAt(i,color.setRGB(...(side>0?[3.2,2.7,1.9]:[2.8,.22,.12])))
  }
  cars.frustumCulled=false
  root.add(cars)
  return root
}
