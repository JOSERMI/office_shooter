import {box,bar,cyl,group} from './shapes.js'
import {grain} from './scenery.js'

// Object coordinates are in metres because static parts are merged in
// world space. Streaks run down walls, with a dark splash band near grade.
export function patina(batch,night){
  const shell=batch.children[0]
  const mat=shell.material=shell.material.clone()
  mat.onBeforeCompile=s=>{
    s.uniforms.oxide={value:grain(128)}
    s.vertexShader='varying vec3 depot;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ndepot=position;')
    s.fragmentShader='varying vec3 depot; uniform sampler2D oxide;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 side=vec2(depot.x+depot.z,depot.y+.15*depot.z);
      float fine=texture2D(oxide,side*vec2(.61,.13)).r;
      float wash=texture2D(oxide,side*vec2(.091,.013)).r;
      float rain=texture2D(oxide,side*vec2(.39,.007)).r;
      float base=1.-smoothstep(.09,.61+.41*wash,depot.y);
      float streak=smoothstep(.58,.85,.4*wash+.6*rain);
      diffuseColor.rgb*=.77+.23*fine+.17*wash-.32*streak-.43*base;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.091,.052,.025),base*streak*.45);
    `)
  }
  if(night)mat.color.setHex(0xcad6ec)
  return batch
}

// A single continuous coat over the PBR floor, with fixed local light
// pools and an anisotropic wet highlight on the roof. No reflection pass.
export function groundFinish(material,night){
  material.customProgramCacheKey=()=>night?'wet-roof':'dock-floor'
  material.onBeforeCompile=s=>{
    s.uniforms.scratches={value:grain(128)}
    s.vertexShader='varying vec2 yard;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nyard=position.xy;')
    s.fragmentShader='varying vec2 yard; uniform sampler2D scratches;\n'+s.fragmentShader
      .replace('#include <roughnessmap_fragment>',`
        #include <roughnessmap_fragment>
        float crackle=texture2D(scratches,yard*.31).r;
        float wet=smoothstep(.52,.79,texture2D(scratches,yard*.023).r*.61
          +texture2D(scratches,yard*.009).r*.32+.13*crackle);
        roughnessFactor=mix(roughnessFactor,.24,wet*${night?'1.':'.43'});
        diffuseColor.rgb*=.91+.14*crackle-wet*.39;
      `)
      .replace('#include <opaque_fragment>',`
        vec2 lamp=abs(yard)-vec2(12.,${night?'14.':'17.'});
        float light=exp(-.38*dot(lamp,lamp));
        float graze=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),2.);
        outgoingLight+=light*vec3(.19,.114,.039)*(.6+wet);
        outgoingLight+=wet*graze*vec3(${night?'.055,.094,.16':'.09,.095,.11'});
        #include <opaque_fragment>
      `)
  }
}

// These silhouettes are beyond the playable walls. The only new pieces
// inside the perimeter are surface markings on the existing floor.
export function skyline(g,far,m,night){
  const ink=0x263443,steel=0x53616b,ivory=0xcfcbb6
  for(const s of [-1,1]){
    const z=s*(m.depth/2-1.85)
    for(const x of [-11,11])for(let i=-3;i<=3;i++)
      box(g,i%2?ink:0xc29335,x+i*.25,.017,z,.166,.007,.54).rotation.y=.57*s
    if(night){
      const hub=group(far,-s*8,0,s*(m.depth/2+5))
      box(hub,0x353946,0,-2,0,8,9,5)
      for(let i=-2;i<=2;i++){
        const x=i*1.42
        box(hub,ink,x,3.35,0,1.33,1.7,1.64)
        for(let j=0;j<5;j++)box(hub,steel,x,2.84+j*.24,-.84*s,1.24,.105,.12)
        box(hub,i%2?0xff9963:0x93c9cd,x+.45,4.04,-.86*s,.18,.047,.04,false)
      }
      for(let i=0;i<2;i++){
        const mast=group(hub,-2+i*4,4.2,0)
        cyl(mast,ink,0,2.04,0,.082,4.08)
        for(let j=0;j<4;j++)bar(mast,steel,[-.94,2.1+j*.44,.25],[.94,2.1+j*.44,-.25],.039)
        const dish=group(mast,0,1.4,0)
        dish.rotation.x=-s*.94
        cyl(dish,0x9ea2ab,0,0,0,.68,.3,24,1.32)
        cyl(dish,0x525b72,0,.16,0,.84,.023,24)
        cyl(dish,ink,0,.39,0,.03,.51)
        cyl(dish,ivory,0,.63,0,.1,.13)
        box(mast,0xff4535,0,4.11,0,.12,.15,.12,false)
      }
    }else{
      const yard=group(far,0,0,s*(m.depth/2+17))
      for(let j=-3;j<=3;j++){
        const x=j*6.45
        for(let i=0;i<2+(j&1);i++){
          const color=[0x814534,0x49616d,0x9c8e6d,0x386063][(j+i+5)%4]
          box(yard,color,x,1.46+i*2.9,0,6.36,2.85,2.45)
          for(let k=-4;k<=4;k++)box(yard,color,x+k*.65,1.47+i*2.9,-1.24*s,.42,2.56,.11)
          box(yard,ivory,x+2.46,2.29+i*2.9,-1.31*s,.67,.25,.04)
        }
      }
      for(const x of [-14,14]){
        cyl(yard,steel,x,6,1,.19,12)
        box(yard,ink,x,12,1,3.42,.94,.45)
        for(let i=-2;i<=2;i++)box(yard,0xfff1c3,x+i*.64,12,1-s*.28,.54,.77,.08,false)
      }
    }
  }
}
