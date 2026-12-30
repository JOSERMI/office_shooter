import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {S,shotsFired,clamp,smooth} from './guion.js'
import {Obra,random,CARTEL,FRENTE} from './ciudad.js'
import {canvas} from './planta.js'
import claude from '../../assets/original/cine/claude.svg'

// Más pesados que en la realidad: caen al ritmo de la cámara.
const PESO=26
// Fragmentos sólidos: el vuelo se resuelve en el vértice con la fórmula de
// tiro oblicuo, así que cualquier instante se dibuja sin simular los previos.
export function flying(geometry,material){
  material.vertexColors=!!geometry.attributes.color
  const time={value:-1}
  const patch=shader=>{
    shader.uniforms.cuando=time
    shader.vertexShader=`attribute vec3 centro;attribute vec4 empuje;attribute vec4 giro;attribute float suelo;uniform float cuando;
      mat3 rotar(vec3 e,float a){float c=cos(a),s=sin(a);vec3 k=e*(1.-c);return mat3(e.x*k.x+c,e.x*k.y+e.z*s,e.x*k.z-e.y*s,
        e.x*k.y-e.z*s,e.y*k.y+c,e.y*k.z+e.x*s,e.x*k.z+e.y*s,e.y*k.z-e.x*s,e.z*k.z+c);}\n`+shader.vertexShader
      .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
        float vuela=clamp(cuando-empuje.w,0.,suelo);
        mat3 vuelta=rotar(giro.xyz,giro.w*vuela);
        objectNormal=vuelta*objectNormal;`)
      .replace('#include <begin_vertex>',`
        float vuela2=clamp(cuando-empuje.w,0.,suelo);
        vec3 transformed=rotar(giro.xyz,giro.w*vuela2)*position+centro+empuje.xyz*vuela2-vec3(0.,${(PESO/2).toFixed(3)}*vuela2*vuela2,0.);`)
  }
  material.onBeforeCompile=shader=>{
    patch(shader)
    if(!material.vertexColors)return
    // Letra corpórea: el frente se enciende con su color, más los tonos
    // oscuros que los claros, y el canto con luz blanca que la recorta.
    shader.vertexShader='varying float canto;\n'+shader.vertexShader.replace('vec3 transformed=','canto=1.-smoothstep(.35,.6,abs(normal.z));\nvec3 transformed=')
    shader.fragmentShader='varying float canto;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',
      'float claro=dot(vColor.rgb,vec3(.2126,.7152,.0722));totalEmissiveRadiance*=mix(vColor.rgb*mix(2.4,.32,smoothstep(.06,.3,claro)),vec3(.62,.68,.78),canto);')
  }
  material.customProgramCacheKey=()=>'volar'
  const mesh=new T.Mesh(geometry,material)
  // Las sombras usan otro material: necesita el mismo desplazamiento.
  mesh.customDepthMaterial=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  mesh.customDepthMaterial.onBeforeCompile=patch
  mesh.customDepthMaterial.customProgramCacheKey=()=>'volar-sombra'
  mesh.castShadow=true
  mesh.frustumCulled=false
  mesh.at=s=>{time.value=s}
  return mesh
}
function launch(pieces){
  const list=pieces.map(({geometry,center,velocity,start,axis,spin,ground,color})=>{
    const g=geometry.index?geometry.toNonIndexed():geometry.clone(),n=g.attributes.position.count
    for(const k of Object.keys(g.attributes))if(k!=='position'&&k!=='normal')g.deleteAttribute(k)
    const fill=(name,values)=>{
      const a=new Float32Array(n*values.length)
      for(let i=0;i<n;i++)a.set(values,i*values.length)
      g.setAttribute(name,new T.BufferAttribute(a,values.length))
    }
    // Normales y posiciones pueden venir comprimidas en enteros.
    for(const k of ['position','normal']){
      const src=g.attributes[k],out=new Float32Array(n*3)
      for(let i=0;i<n;i++)out.set([src.getX(i),src.getY(i),src.getZ(i)],i*3)
      g.setAttribute(k,new T.BufferAttribute(out,3))
    }
    const vy=velocity[1],h=Math.max(0,center[1]-ground)
    fill('centro',center);fill('empuje',[...velocity,start]);fill('giro',[...axis,spin])
    fill('suelo',[(vy+Math.sqrt(vy*vy+2*PESO*h))/PESO])
    fill('color',color)
    return g
  })
  return mergeGeometries(list)
}
const direction=r=>new T.Vector3(r()-.5,r()-.5,r()-.5).normalize().toArray()

export function shards(gltf){
  const r=random(17),pieces=[]
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse(o=>{
    if(!o.isMesh)return
    const c=o.getWorldPosition(new T.Vector3()),d=Math.hypot(c.x,c.y)
    const k=16/(1+d*.2)
    pieces.push({geometry:o.geometry,center:[c.x+CARTEL[0],c.y+CARTEL[1],c.z+CARTEL[2]],
      velocity:[c.x*k*.16+(r()-.5)*5,c.y*1.6+4+r()*9,6+r()*15*(1.2-d*.04)],
      start:S.impacto+d*.006,axis:direction(r),spin:(r()-.5)*13,ground:.25+r()*.2,color:o.material.color.toArray()})
  })
  return flying(launch(pieces),new T.MeshStandardMaterial({roughness:.4,metalness:.05,emissive:0xffffff,emissiveIntensity:1.2}))
}
export function debris(){
  const r=random(91),pieces=[],glass=[.35,.55,.7],grey=[.16,.18,.2]
  for(let i=0;i<460;i++){
    const a=r()*6.28,d=r()**.6*9,shine=r()>.45,size=.12+r()**3*(shine?1.1:.9)
    const g=shine?new T.BoxGeometry(size,size*(.5+r()),.03):new T.BoxGeometry(size,size*.7,size*(.4+r()*.5))
    pieces.push({geometry:g,center:[Math.cos(a)*d*1.4,CARTEL[1]+Math.sin(a)*d*.6,FRENTE+.2],
      velocity:[Math.cos(a)*(4+r()*11),Math.sin(a)*9+5+r()*10,5+r()*21],start:S.impacto+r()*.07,
      axis:direction(r),spin:(r()-.5)*19,ground:.06,color:shine?glass:grey})
  }
  return flying(launch(pieces),new T.MeshStandardMaterial({roughness:.25,metalness:.4}))
}

export function missile(){
  const root=new T.Group(),o=new Obra()
  const body=new T.MeshStandardMaterial({color:0xdfe3e8,roughness:.58,metalness:.15}),red=new T.MeshStandardMaterial({color:0xd4231a,roughness:.4}),dark=new T.MeshStandardMaterial({color:0x22262c,roughness:.5,metalness:.6})
  const turn=(m,pts)=>o.add(m,new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),24),0,0,0,0,Math.PI/2)
  turn(red,[[0,4.1],[.12,3.95],[.32,3.5],[.47,2.9],[.55,2.3]])
  turn(body,[[.55,2.3],[.55,-2.6],[.47,-3]]);turn(dark,[[.47,-3],[.52,-3.5],[.3,-3.45],[.2,-3]])
  for(const y of [1.7,-1.5])turn(y>0?dark:red,[[.556,y],[.562,y+.02],[.562,y+.4],[.556,y+.42]])
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2+Math.PI/4
    const fin=new T.BoxGeometry(1.05,.05,1.35),p=fin.attributes.position
    for(let j=0;j<p.count;j++)if(p.getX(j)>0)p.setZ(j,p.getZ(j)*.5-.45)
    fin.translate(.95,0,-2.4).rotateZ(a)
    o.add(red,fin)
  }
  o.build(root)
  return root
}
// Rótulo pintado sobre el fuselaje, repetido en las dos caras. Se lee desde
// la punta hacia la cola.
export async function livery(rocket){
  const icon=new Image()
  icon.src=claude
  await icon.decode()
  await document.fonts?.load('italic 900 40px "Barlow Condensed"','AI').catch(()=>{})
  const map=canvas(1280,560,(g,w,h)=>{
    g.drawImage(icon,70,60,440,440)
    g.fillStyle='#1b1d22';g.textBaseline='alphabetic'
    g.font='italic 900 560px "Barlow Condensed","Arial Narrow",Arial'
    g.fillText('AI',620,478)
  })
  const long=2.62,start=1.62,arc=2.08,r=.5585,steps=28,pos=[],nor=[],uv=[],index=[]
  for(const side of [0,Math.PI])for(let i=0;i<=1;i++)for(let j=0;j<=steps;j++){
    const a=side+arc*(j/steps-.5)
    pos.push(r*Math.cos(a),r*Math.sin(a),start-long*i);nor.push(Math.cos(a),Math.sin(a),0);uv.push(i,j/steps)
    if(i&&j){const n=pos.length/3-1,b=n-steps-1;index.push(b-1,n-1,b,b,n-1,n)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  const paint=new T.Mesh(g,new T.MeshStandardMaterial({map,color:0xd8cfca,transparent:true,depthWrite:false,roughness:.85,metalness:0,side:T.DoubleSide}))
  paint.renderOrder=1
  rocket.add(paint)
}
export const from=new T.Vector3(52,56,38).normalize()
export const speed=52
export const hit=new T.Vector3(CARTEL[0]+.6,CARTEL[1]+.2,CARTEL[2]+.4)
// Baja con un leve arco, para que la estela dibuje una curva.
export function route(s,out=new T.Vector3()){
  const u=S.impacto-s
  out.copy(hit).addScaledVector(from,speed*u)
  out.x+=1.5*u*u;out.y+=2.1*u*u
  return out
}

// Humo y fuego: cuadros instanciados con la vida entera en los atributos.
export function particles(list,texture){
  const n=list.length,g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1)
  g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv)
  const put=(name,size,f)=>{
    const a=new Float32Array(n*size)
    list.forEach((p,i)=>a.set(f(p),i*size))
    g.setAttribute(name,new T.InstancedBufferAttribute(a,size))
  }
  put('origen',4,p=>[...p.at,p.start]);put('viento',4,p=>[...p.velocity,p.life]);put('forma',4,p=>[p.from,p.to,p.heat,p.seed]);put('tinte',4,p=>[...p.color,p.drag??1.6])
  g.instanceCount=n
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    uniforms:{cuando:{value:0},humo:{value:texture},brillo:{value:1}},
    vertexShader:`attribute vec4 origen,viento,forma,tinte;uniform float cuando;varying vec2 vUv;varying float edad,calor;varying vec3 color;
      void main(){
        float t=cuando-origen.w;edad=t/viento.w;calor=forma.z;color=tinte.rgb;vUv=uv;
        if(edad<=0.||edad>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float k=tinte.w;
        vec3 p=origen.xyz+viento.xyz*(1.-exp(-k*t))/k;
        p.y+=calor*.6*t+.28*t*t*(.4+calor);
        float a=forma.w*6.28+t*(fract(forma.w*7.3)-.5)*1.3;
        float size=mix(forma.x,forma.y,1.-exp(-3.4*edad));
        vec2 c=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*size;
        vec4 mv=viewMatrix*vec4(p,1.);mv.xy+=c;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`uniform sampler2D humo;uniform float brillo;varying vec2 vUv;varying float edad,calor;varying vec3 color;
      void main(){
        vec4 h=texture2D(humo,vUv);
        float a=h.a*smoothstep(0.,.05,edad)*pow(1.-edad,1.15);
        if(a<.003)discard;
        float fuego=calor*pow(max(0.,1.-edad*1.9),1.7)*(.55+.9*h.r);
        vec3 llama=mix(vec3(.9,.1,.015),vec3(1.,.62,.13),smoothstep(.12,.6,fuego))+vec3(1.,.85,.5)*smoothstep(.62,1.1,fuego);
        vec3 c=color*(.42+.75*h.r);
        gl_FragColor=vec4((c*a*(1.-clamp(fuego*1.5,0.,1.))+llama*fuego*a*3.4)*brillo,a*(1.-clamp(fuego*.95,0.,.93)));
      }`})
  const mesh=new T.Mesh(g,m)
  mesh.frustumCulled=false
  mesh.renderOrder=5
  mesh.at=s=>{m.uniforms.cuando.value=s}
  return mesh
}
export function puff(){
  return canvas(128,128,(g,w,h)=>{
    const img=g.createImageData(w,h),d=img.data,r=random(3),grid=Array.from({length:289},r)
    const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v),q=(m,n)=>grid[(m&15)+17*(n&15)]
      return (q(i,j)*(1-a)+q(i+1,j)*a)*(1-b)+(q(i,j+1)*(1-a)+q(i+1,j+1)*a)*b}
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const dx=x/w*2-1,dy=y/h*2-1,n=.5*noise(x/15,y/15)+.3*noise(x/7+4,y/7)+.2*noise(x/3.4,y/3.4+7)
      const a=clamp((1.02-Math.hypot(dx,dy)-(1-n)*.62)*2.6),i=(y*w+x)*4
      d[i]=d[i+1]=d[i+2]=clamp(.3+n*.75-dy*.18)*255;d[i+3]=a*255
    }
    g.putImageData(img,0,0)
  })
}
export function blast(){
  const r=random(55),list=[],c=hit
  const rand=(a,b)=>a+(b-a)*r()
  // Bola de fuego, humo denso, chispas y columnas que quedan ardiendo.
  for(let i=0;i<120;i++){
    const d=new T.Vector3(rand(-1,1),rand(-.8,1),rand(-.1,1.2)).normalize(),v=rand(6,30)
    list.push({at:[c.x+d.x*2,c.y+d.y*1.5,c.z+d.z],velocity:d.multiplyScalar(v).toArray(),start:S.impacto+rand(0,.12),life:rand(.7,1.9),from:rand(2,4),to:rand(7,14),heat:rand(.75,1.3),seed:r(),color:[.12,.1,.1],drag:2.6})
  }
  for(let i=0;i<90;i++){
    const d=new T.Vector3(rand(-1.4,1.4),rand(-.3,1),rand(.1,1)),v=rand(4,15)
    list.push({at:[c.x+d.x*4,c.y+d.y*2,c.z],velocity:d.multiplyScalar(v).toArray(),start:S.impacto+rand(.08,.5),life:rand(2.4,4.6),from:rand(3,6),to:rand(11,20),heat:rand(0,.35),seed:r(),color:Array(3).fill(rand(.05,.16)),drag:1.5})
  }
  for(let i=0;i<150;i++){
    const d=new T.Vector3(rand(-1,1),rand(-.6,1.1),rand(0,1.4)).normalize(),v=rand(20,55)
    list.push({at:c.toArray(),velocity:d.multiplyScalar(v).toArray(),start:S.impacto,life:rand(.6,1.7),from:.55,to:.2,heat:2.4,seed:r(),color:[0,0,0],drag:1.1})
  }
  for(let i=0;i<120;i++){
    const x=rand(-9,9)
    list.push({at:[x,CARTEL[1]+rand(-2.5,2),FRENTE+rand(0,1)],velocity:[rand(-1,1.6),rand(2,6),rand(0,2)],start:S.impacto+.3+i*.036,life:rand(1.2,3),from:rand(1.4,2.6),to:rand(4,9),heat:rand(.3,1.1),seed:r(),color:Array(3).fill(rand(.04,.1)),drag:.7})
  }
  return list
}
export function trail(){
  const r=random(12),list=[],p=new T.Vector3()
  for(let i=0;i<240;i++){
    const s=S.misil-.6+(S.impacto-S.misil+.55)*i/240
    route(s,p)
    list.push({at:p.toArray(),velocity:[from.x*7+(r()-.5)*2,from.y*7+(r()-.5)*2,from.z*7+(r()-.5)*2],start:s,life:1.5+r(),from:.9,to:4.2+r()*2,heat:.5,seed:r(),color:Array(3).fill(.5+r()*.25),drag:2})
  }
  return list
}
export function dust(){
  // Polvareda al pie de la torre: tapa el paso hacia la planta baja.
  const r=random(77),list=[]
  for(let i=0;i<110;i++){
    const a=r()*6.28,d=3+r()*13
    list.push({at:[Math.cos(a)*d*1.3,.6+r()*1.6,FRENTE+8+Math.sin(a)*d*.75],velocity:[Math.cos(a)*(2+r()*6),1+r()*3,Math.sin(a)*5],start:7.9+r()*.75,life:1.3+r()*1.8,from:1.4,to:5+r()*5,heat:0,seed:r(),color:[.42,.36,.33],drag:1.7})
  }
  return list
}

// Tickets impresos que vuelan con el susto.
export function papers(){
  const tex=canvas(256,320,(g,w,h)=>{
    g.fillStyle='#fdfaf0';g.fillRect(0,0,w,h)
    g.fillStyle='#e74e0f';g.fillRect(0,0,w,58)
    g.fillStyle='#fff';g.font='italic 900 42px Barlow Condensed, Arial Narrow, Arial';g.fillText('TICKET',16,44)
    g.fillStyle='#22262e';for(let i=0;i<7;i++)g.fillRect(18,84+i*24,(i%3?200:150)-i*6,8)
    g.save();g.translate(130,275);g.rotate(-.16);g.strokeStyle=g.fillStyle='#c81d12';g.lineWidth=5;g.strokeRect(-96,-26,192,48);g.font='900 32px Arial';g.textAlign='center';g.fillText('URGENTE',0,10);g.restore()
  })
  const N=54,mesh=new T.InstancedMesh(new T.PlaneGeometry(.17,.215,1,3),new T.MeshStandardMaterial({map:tex,side:T.DoubleSide,roughness:.9,color:0xd2cfc6}),N)
  const bend=mesh.geometry.attributes.position
  for(let i=0;i<bend.count;i++)bend.setZ(i,.028*Math.cos(bend.getY(i)*15))
  mesh.geometry.computeVertexNormals()
  const r=random(34),o=new T.Object3D()
  const items=Array.from({length:N},()=>({a:r()*6.28,up:1.6+r()*3,out:.5+r()*2.4,spin:3+r()*7,at:r()*.35,seed:r()*6,h:r()}))
  mesh.frustumCulled=false;mesh.castShadow=true
  mesh.at=(s,x,z)=>{
    items.forEach((p,i)=>{
      const t=Math.max(0,s-S.huida-.3-p.at),k=1-Math.exp(-1.5*t)
      const y=1.25+p.h*.3+p.up*k/1.5-.62*t
      o.position.set(x+Math.cos(p.a)*p.out*k+.12*Math.sin(t*4+p.seed),Math.max(.012+i*.0004,y),z+Math.sin(p.a)*p.out*k+.6*k+.1*Math.cos(t*3.3+p.seed))
      const flat=y<.03
      o.rotation.set(flat?-Math.PI/2:p.seed+t*p.spin*.4,flat?0:p.a+t*p.spin*.3,flat?p.a:Math.sin(t*3+p.seed))
      o.scale.setScalar(t>0?1:0)
      o.updateMatrix();mesh.setMatrixAt(i,o.matrix)
    })
    mesh.instanceMatrix.needsUpdate=true
  }
  return mesh
}

// Balas trazadoras y vainas. «muzzle» da la boca del arma en cada disparo.
export function gunfire(){
  const root=new T.Group(),n=shotsFired.length,r=random(41)
  const tracer=new T.CylinderGeometry(.008,.002,1,6).rotateX(Math.PI/2)
  const lines=new T.InstancedMesh(tracer,new T.MeshBasicMaterial({color:new T.Color(3.2,1.7,.5)}),n)
  const slug=new T.InstancedMesh(new T.SphereGeometry(.017,8,6),new T.MeshBasicMaterial({color:new T.Color(3.6,2.7,1.4)}),n)
  const brass=new T.InstancedMesh(new T.CylinderGeometry(.006,.0065,.03,8),new T.MeshStandardMaterial({color:0xd9a545,roughness:.25,metalness:1}),n)
  for(const m of [lines,slug,brass]){m.frustumCulled=false;root.add(m)}
  const aim=shotsFired.map(()=>[r()*.17-.075,(r()-.5)*.05-.005]),o=new T.Object3D(),d=new T.Vector3()
  root.at=(s,muzzle)=>{
    shotsFired.forEach((t0,i)=>{
      const t=s-t0,alive=t>0&&19*t<3.7
      d.set(aim[i][0],aim[i][1],1).normalize()
      const head=19*t+.2,size=Math.min(.75,head)
      o.position.copy(muzzle).addScaledVector(d,head-size/2)
      o.lookAt(o.position.clone().add(d))
      o.scale.set(1,1,alive?size:0);o.updateMatrix();lines.setMatrixAt(i,o.matrix)
      o.position.copy(muzzle).addScaledVector(d,head);o.scale.setScalar(alive?1:0);o.updateMatrix();slug.setMatrixAt(i,o.matrix)
      const u=Math.max(0,t),y=Math.max(.008,muzzle.y+1.9*u-4.9*u*u)
      o.position.set(muzzle.x-.05-(.9+.35*aim[i][0]*9)*u,y,muzzle.z-.62+aim[i][1]*7*u);o.rotation.set(u*21,i,u*13);o.scale.setScalar(t>0?1:0);o.updateMatrix();brass.setMatrixAt(i,o.matrix)
    })
    for(const m of [lines,slug,brass])m.instanceMatrix.needsUpdate=true
  }
  return root
}
export function flare(){
  const tex=canvas(256,256,(g,w)=>{
    g.translate(w/2,w/2)
    const glow=g.createRadialGradient(0,0,2,0,0,w/2)
    for(const [a,c] of [[0,'#fff'],[.12,'#fff3c4'],[.3,'#ffb23c99'],[.6,'#ff6a1733'],[1,'#ff4a0000']])glow.addColorStop(a,c)
    g.fillStyle=glow;g.fillRect(-w/2,-w/2,w,w)
    g.globalCompositeOperation='lighter';g.fillStyle='#ffe9a8'
    for(let i=0;i<8;i++){g.rotate(Math.PI/4);const l=i%2?62:118;g.beginPath();g.moveTo(-9,0);g.lineTo(0,-l);g.lineTo(9,0);g.fill()}
  })
  const make=k=>{
    const m=new T.Sprite(new T.SpriteMaterial({map:tex,blending:T.AdditiveBlending,depthWrite:false,color:new T.Color(k,k*.86,k*.7)}))
    m.visible=false;m.renderOrder=7
    return m
  }
  return make
}
export {smooth}
