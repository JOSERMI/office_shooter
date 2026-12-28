import {pantTint} from './trousers.js'
import * as T from 'three'
import {fitSleeves} from './sleeves.js'
import {sleeves} from './costumes.js'
import {grain} from './swatch.js'
import {gloves,finishes} from './models.js'

const colors=[[0x356288,0x386e7a,0x3d5164],[0x994039,0xa35732,0x853039]]
const cache=new WeakMap(),surfaces=new Map()
const byte=x=>Math.min(255,Math.max(0,Math.round(x)))
function texture(data){
  const map=new T.DataTexture(data,256,256)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
// Tileable linear data. ORM stores occlusion, roughness and metalness in
// RGB order. Central differences yield a tangent-space normal map.
function maps(name,style){
  const src=grain.image.data
  const steel=name==='steel'||name==='hardware',fabric=name==='fabric'
  const albedo=new Uint8Array(src.length),orm=new Uint8Array(src.length),normal=new Uint8Array(src.length)
  const height=i=>steel?src[i+2]*.57+src[i+3]*.19:src[i+1]*.65+src[i+3]*.23
  for(let i=0;i<src.length;i+=4){
    const x=i/4%256,y=i>>10
    const sample=(a,b)=>height(4*((a&255)+256*(b&255)))
    const nx=(sample(x-1,y)-sample(x+1,y))/255,ny=(sample(x,y-1)-sample(x,y+1))/255
    const k=127/Math.hypot(nx,ny,1)
    normal.set([byte(128+nx*k),byte(128+ny*k),byte(128+k),255],i)
    const scuff=steel&&src[i+3]>244&&src[i]>125
    const dye=fabric?[.88,.38,1.14][style]:.1
    const field=fabric?(src[i]-130)*dye:0
    const value=byte((fabric?183:215)+field+(height(i)-128)*.24+(scuff?34:0))
    const olive=fabric&&style===2&&field<0
    albedo.set([byte(value+(olive?16:0)),byte(value+(olive?22:0)),byte(value+(fabric?field*.09:0)),255],i)
    const rough=steel?(scuff?60:111):fabric?226:172
    orm.set([byte(233+nx*25),byte(rough+.22*(src[i+2]-128)),steel?(scuff?245:193):13,255],i)
  }
  return {map:texture(albedo),normalMap:texture(normal),roughnessMap:texture(orm)}
}
function surface(base,style){
  const name=base.name
  const key=name+(name==='fabric'?style:0)
  if(!surfaces.has(key)){
    const m=name==='glass'?new T.MeshPhysicalMaterial({
      color:base.color,roughness:base.roughness,metalness:base.metalness,
      clearcoat:.85,clearcoatRoughness:.12,emissive:0x020b10
    }):base.clone()
    m.vertexColors=true
    m.envMapIntensity=name==='glass'?1.65:name==='steel'?.66:.43
    if(name!=='glass'){
      Object.assign(m,maps(name,style))
      m.aoMap=m.metalnessMap=m.roughnessMap
      m.roughness=m.metalness=1
      m.normalScale.setScalar(name==='steel'?.24:.54)
    }
    if(name==='glass'){
      // Coated visor. The horizon and soft overhead reflections follow
      // the viewing angle even while the head tracks an elevated target.
      m.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 mirrorDir=reflect(-normalize(vViewPosition),normal);
          float sky=smoothstep(.01,.23,mirrorDir.y+.11*mirrorDir.x);
          float strip=exp(-44.*abs(mirrorDir.y+.16*mirrorDir.x-.27));
          outgoingLight=outgoingLight*.62+vec3(.018,.118,.174)*sky+vec3(.22,.36,.39)*strip;
          #include <opaque_fragment>
        `)
      }
    }
    if(name==='steel'){
      // Brushed metal, worn edges and a coated ocular use object space,
      // keeping the wear fixed to each animated piece.
      m.onBeforeCompile=s=>{
        s.vertexShader='varying vec3 localSteel;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nlocalSteel=position;')
        s.fragmentShader='varying vec3 localSteel;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
          float rim=pow(clamp(1.-abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
          vec3 p=localSteel;
          float scores=smoothstep(.69,.98,texture2D(roughnessMap,vRoughnessMapUv*vec2(.46,2.8)).r);
          outgoingLight=outgoingLight*.78+vec3(.065,.071,.075)*rim*scores;
          vec2 lens=(p.xy-vec2(0.,.191))/.053;
          float r=length(lens);
          if(p.z>.095 && p.z<.099 && r<1.){
            float sky=smoothstep(-.19,.2,lens.y-.22*lens.x+.18*r);
            outgoingLight=mix(vec3(.003,.008,.021),vec3(.024,.153,.192),sky)*(1.2-r);
            outgoingLight+=vec3(.06,.185,.22)*smoothstep(.71,.96,r);
            outgoingLight+=vec3(.27,.43,.55)*(1.-smoothstep(.0,.17,length(lens-vec2(-.37,.37))));
          }
          #include <opaque_fragment>
        `)
      }
    }
    surfaces.set(key,m)
  }
  return surfaces.get(key)
}
function dyed(geo,team,style,glove,paint,bones){
  const zone=geo.attributes._zone
  if(!zone)return geo
  if(!cache.has(geo))cache.set(geo,new Map())
  const key=(style*2+team)*9+glove*3+paint
  const variants=cache.get(geo)
  if(!variants.has(key)){
    const palette=[null,sleeves[style]??colors[team][style],team?0xff4825:0x3bf5ff,gloves[glove],finishes[paint]]
    const sport=style===3||style===4
    palette.push(sport?(style===3?0xc0815e:0xb97854):palette[1],
      sport?0x0e2034:palette[1],sport?0xf7f6f1:palette[1])
    const c=geo.attributes.color.clone(),ink=new T.Color()
    const tint=pantTint(style),legs=tint&&bones?.map(b=>/^(Thigh|Calf|Hips)/.test(b.name))
    for(let i=0;i<c.count;i++){
      const id=zone.getX(i)
      if(!id){
        if(legs?.[geo.attributes.skinIndex.getX(i)]){
          c.setXYZ(i,c.getX(i)*tint[0],c.getY(i)*tint[1],c.getZ(i)*tint[2])
        }
        continue
      }
      const shade=id===1||id>=5?Math.max(.5,Math.min(1.1,c.getZ(i)/.242)):1
      ink.setHex(palette[id]).multiplyScalar(id===2?1.6:shade)
      c.setXYZ(i,ink.r,ink.g,ink.b)
    }
    // Share indices, skin weights, normals and UVs even across uniforms.
    const result=new T.BufferGeometry()
    result.setIndex(geo.index)
    for(const [k,v] of Object.entries(geo.attributes))result.setAttribute(k,k==='color'?c:v)
    if(style===9&&bones){
      // Taper the sleeves in bind space. Keep the palms fixed to the gun.
      const pos=geo.attributes.position.clone()
      for(let i=0;i<pos.count;i++){
        const name=bones[geo.attributes.skinIndex.getX(i)].name
        if(!/^(Upper|Fore|Thigh|Calf|Hips)/.test(name))continue
        const arm=/^(Upper|Fore)/.test(name)
        const x=pos.getX(i),z=pos.getZ(i)
        const s=arm?T.MathUtils.smoothstep(z,-.58,-.23):1
        pos.setX(i,x*(1-(arm?.17:.085)*s))
        if(arm)pos.setZ(i,z-(z+.114)*.12*s)
      }
      result.setAttribute('position',pos)
    }
    variants.set(key,result)
  }
  return variants.get(key)
}
export function dress(root,{team=0,style=0,glove=0,paint=0}={}){
  root.updateMatrixWorld(true)
  root.traverse(m=>{
    if(!m.isMesh)return
    if(m.name==='Guard_fabric'&&m.isSkinnedMesh)m.geometry=fitSleeves(m,style)
    m.geometry=dyed(m.geometry,team,style,glove,paint,m.skeleton?.bones)
    m.material=surface(m.material,style<3?style:1)
    m.castShadow=m.receiveShadow=true
  })
  return root
}

// A small HDR studio with broad overhead light, horizon and soft panels.
// WebGLRenderer prefilters this once for rough and polished reflections.
export function reflections(){
  const data=new Float32Array(256*128*4)
  for(let y=0;y<128;y++)for(let x=0;x<256;x++){
    const sky=T.MathUtils.smoothstep(y,60,88)
    const strip=Math.exp(-((y-79)**2)/24)*(.24+Math.max(0,Math.cos(x*Math.PI/32))**8)*2.6
    const sun=Math.exp(-((x-153)**2+(y-94)**2)/38)*5
    data.set([.15+sky*.28+strip+sun,.136+sky*.39+strip+sun*.85,.134+sky*.54+strip+sun*.66,1],4*(y*256+x))
  }
  const env=new T.DataTexture(data,256,128,T.RGBAFormat,T.FloatType)
  env.mapping=T.EquirectangularReflectionMapping
  env.needsUpdate=true
  return env
}
