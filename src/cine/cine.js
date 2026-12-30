import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {collection} from '../rig-library.js'
import {S,story,duration,settle,camera as shot,smooth,clamp,lastShot,shotsFired} from './guion.js'
import {Actor} from './actor.js'
import {places,boss,friend,dev,aimed,release} from './elenco.js'
import {tower,city,sky,CARTEL,FRENTE} from './ciudad.js'
import {lobby,notebook,LARGO,ANCHO} from './planta.js'
import {shards,debris,missile,route,particles,puff,blast,trail,dust,papers,gunfire,flare,hit} from './efectos.js'
import {captions} from './historieta.js'
import {soundtrack} from './banda.js'

export const models=['jefe','dev','valentina','camila','renata','logo']
// La planta baja vive a los pies de la torre: su frente está en z=ENTRADA.
const ENTRADA=FRENTE-1.2

async function files(){
  const data=document.documentElement.dataset
  if(location.protocol!=='file:'){
    const names=JSON.parse(data.cine)
    return async name=>{
      const res=await fetch(names[name])
      if(!res.ok)throw Error('Modelo de la intro: '+name)
      return res.arrayBuffer()
    }
  }
  // Desde una carpeta, Chrome no deja leer GLB: van en un script vecino.
  await new Promise((ok,fail)=>{
    const script=document.createElement('script')
    script.src=data.cineLocal
    script.onload=()=>{script.remove();ok()};script.onerror=fail
    document.head.append(script)
  })
  const packed=window.TurnoCine
  delete window.TurnoCine
  return async name=>{
    const bytes=Uint8Array.from(atob(packed[name]),c=>c.charCodeAt(0))
    return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  }
}
const levels={
  bajo:{height:620,shadow:1024,bloom:false,mirror:false,samples:0},
  medio:{height:900,shadow:2048,bloom:true,mirror:false,samples:2},
  alto:{height:1080,shadow:2048,bloom:true,mirror:true,samples:4}
}

// Carga la intro sobre un canvas. Devuelve play, skip, seek y dispose.
//   encuadre: corre la escena a la derecha al congelar, para dejar lugar al
//   menú (0 = centrada, .2 = un quinto del ancho).
export async function cinematic(canvas,{level='alto',encuadre=0,sound=.8,reduced=false,onfreeze=()=>{},onprogress=()=>{}}={}){
  const config=levels[level]??levels.alto
  const gl=new T.WebGLRenderer({canvas,antialias:!config.bloom,powerPreference:'high-performance',preserveDrawingBuffer:false})
  gl.toneMapping=T.ACESFilmicToneMapping
  gl.toneMappingExposure=1.02
  gl.shadowMap.enabled=true
  gl.shadowMap.type=T.PCFShadowMap
  gl.shadowMap.autoUpdate=false
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(45,16/9,.08,1600)
  scene.fog=new T.FogExp2(0x9a5a4c,.0021)
  const read=await files(),loader=new GLTFLoader()
  let ready=0
  const load=async name=>{
    const data=await loader.parseAsync(await read(name),'')
    onprogress(++ready/(models.length+1))
    return data
  }
  const [gltfs,library]=await Promise.all([
    Promise.all(models.map(load)).then(list=>Object.fromEntries(list.map((g,i)=>[models[i],g]))),
    collection().then(x=>{onprogress(++ready/(models.length+1));return x})
  ])

  // ---------------------------------------------------------- exterior
  const outside=new T.Group(),inside=new T.Group()
  scene.add(outside,inside)
  const heaven=sky(),building=tower(),town=city()
  outside.add(heaven,building,town)
  const pmrem=new T.PMREMGenerator(gl),dome=new T.Scene()
  dome.add(sky())
  scene.environment=pmrem.fromScene(dome,.015,1,1000).texture
  pmrem.dispose()
  scene.environmentIntensity=.75
  const sign=shards(gltfs.logo),rubble=debris(),rocket=missile(),smoke=puff()
  const fire=particles(blast(),smoke),wake=particles(trail(),smoke),cloud=particles(dust(),smoke)
  const wound=new T.Mesh(new T.CircleGeometry(1,40),new T.MeshStandardMaterial({color:0x07080a,roughness:1}))
  const jag=wound.geometry.attributes.position
  for(let i=1;i<jag.count;i++){const k=.72+.28*Math.sin(i*2.9)*Math.cos(i*1.3);jag.setXY(i,jag.getX(i)*k*8,jag.getY(i)*k*3.8)}
  wound.position.set(.6,CARTEL[1],FRENTE+.05)
  outside.add(sign,rubble,rocket,fire,wake,cloud,wound)
  const flares=flare(),flame=flares(5),flash=flares(14),muzzle=flares(1.7)
  outside.add(flame,flash)
  const ring=new T.Mesh(new T.RingGeometry(.86,1,72),new T.MeshBasicMaterial({color:new T.Color(3.4,2.2,1.3),transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,fog:false}))
  ring.position.copy(hit)
  outside.add(ring)

  // --------------------------------------------------------- planta baja
  const room=lobby(gltfs.logo.scene)
  inside.add(room)
  const stage=new T.Group()
  stage.position.z=ENTRADA
  inside.add(stage)
  const cast={}
  for(const name of models.slice(0,5)){
    const actor=cast[name]=new Actor(gltfs[name],{heel:['jefe','dev'].includes(name)?0:.62})
    actor.holder=new T.Group()
    actor.holder.add(actor.root)
    stage.add(actor.holder)
    const place=places[name]
    if(place){actor.holder.position.set(...place.at);actor.holder.rotation.y=place.yaw}
    actor.root.traverse(m=>{
      if(!m.isMesh)return
      const k=m.material
      if(k.name==='Lentes'&&name==='dev')Object.assign(k,{transparent:true,opacity:.2,depthWrite:false})
      if(k.name==='Lentes')m.castShadow=false
      if(['Rostro','Piel'].includes(k.name))k.envMapIntensity=.55
      if(k.name==='Pelo')k.envMapIntensity=.5
      if(k.name==='Ojos')k.envMapIntensity=1.3
    })
  }
  // Arma y personal de seguridad: modelos del propio juego.
  const gun=library.weapon(1,0,1,false)
  gun.traverse(m=>{if(m.isMesh){m.castShadow=true;m.frustumCulled=false}})
  const holder=new T.Group()
  holder.rotation.order='YXZ'
  holder.add(gun)
  cast.jefe.holder.add(holder)
  const guards=[[-3.9,-12.3,.35,2],[4.3,-12.5,-.32,0]].map(([x,z,yaw,style],i)=>{
    const actor=library.soldier(i,style,0)
    actor.equip(2,0)
    actor.traverse(m=>{if(m.isMesh){m.castShadow=m.receiveShadow=true;m.frustumCulled=false}})
    actor.position.set(x,0,z);actor.rotation.y=Math.PI+yaw
    stage.add(actor)
    return actor
  })
  const laptop=notebook(),sheets=papers(),bullets=gunfire()
  stage.add(laptop,sheets,bullets,muzzle)

  // --------------------------------------------------------------- luces
  const sun=new T.DirectionalLight(0xffa866,3.3)
  sun.position.set(-120,64,112);sun.target.position.set(0,58,0)
  sun.castShadow=true;sun.shadow.mapSize.setScalar(config.shadow)
  Object.assign(sun.shadow.camera,{left:-70,right:70,top:78,bottom:-70,near:10,far:330})
  sun.shadow.bias=-.0006;sun.shadow.normalBias=.12
  const fill=new T.HemisphereLight(0x8fa6e0,0x5a3d33,.7)
  const key=new T.SpotLight(0xffe6c4,0,26,.62,.7,1.2)
  key.position.set(-3.2,7,ENTRADA-3.4);key.target.position.set(.3,.6,ENTRADA-8.4)
  key.castShadow=true;key.shadow.mapSize.setScalar(config.shadow);key.shadow.bias=-.0004;key.shadow.normalBias=.018
  key.shadow.camera.near=1;key.shadow.camera.far=22
  const rim=new T.SpotLight(0x7fc0ff,0,26,.8,.8,1.1)
  rim.position.set(5.4,5.6,ENTRADA-14.6);rim.target.position.set(0,1.1,ENTRADA-7.5)
  const bomb=new T.PointLight(0xff8a3c,0,150,1.35),shotLight=new T.PointLight(0xffb45e,0,11,1.5)
  bomb.position.copy(hit).add(new T.Vector3(0,0,7))
  scene.add(sun,sun.target,fill,key,key.target,rim,rim.target,bomb,shotLight)

  // Reflejo del mármol: una segunda vista en espejo, tenue y más fuerte al ras.
  let mirror
  if(config.mirror){
    mirror=new Reflector(new T.PlaneGeometry(ANCHO*2,LARGO),{textureWidth:960,textureHeight:540,multisample:0,clipBias:.002,shader:{
      name:'Piso',uniforms:{color:{value:null},tDiffuse:{value:null},textureMatrix:{value:null}},
      vertexShader:'uniform mat4 textureMatrix;varying vec4 vUv;varying vec3 mundo;void main(){vUv=textureMatrix*vec4(position,1.);mundo=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D tDiffuse;varying vec4 vUv;varying vec3 mundo;
        void main(){
          vec2 p=vUv.xy/vUv.w;vec3 c=vec3(0.);float w=0.;
          float d=distance(mundo,cameraPosition),r=.0016+.012/(1.+d);
          for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++){float k=exp(-float(i*i+j*j)*.3);c+=min(texture2D(tDiffuse,p+vec2(i,j)*vec2(r*.56,r)).rgb,vec3(3.))*k;w+=k;}
          float ras=1.-abs(normalize(cameraPosition-mundo).y);
          gl_FragColor=vec4(c/w,.1+.42*pow(ras,3.2));
        }`}})
    mirror.rotation.x=-Math.PI/2
    mirror.position.set(0,.006,ENTRADA-LARGO/2)
    mirror.material.transparent=true;mirror.material.depthWrite=false
    inside.add(mirror)
  }

  // --------------------------------------------------------- composición
  let composer,bloom
  if(config.bloom){
    composer=new EffectComposer(gl,new T.WebGLRenderTarget(16,16,{type:T.HalfFloatType,samples:config.samples}))
    bloom=new UnrealBloomPass(new T.Vector2(16,16),.34,.5,1.15)
    composer.addPass(new RenderPass(scene,cam));composer.addPass(bloom);composer.addPass(new OutputPass())
  }
  const comics=await captions()
  // Viñeta y destello del congelado, por encima de la imagen final.
  const veil=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,uniforms:{destello:{value:0},borde:{value:.55}},
    vertexShader:'varying vec2 p;void main(){p=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:'varying vec2 p;uniform float destello,borde;void main(){float v=borde*smoothstep(.55,1.75,length(p));gl_FragColor=vec4(vec3(step(.002,destello)),max(v*(1.-destello)*step(destello,.002),destello));}'}))
  veil.frustumCulled=false;veil.renderOrder=1
  comics.add(veil)
  const audio=soundtrack(sound)

  let width=0,height=0
  function resize(){
    const w=canvas.clientWidth||innerWidth,h=canvas.clientHeight||innerHeight
    const ratio=Math.min(devicePixelRatio||1,config.height/h)
    if(w===width&&h===height)return
    width=w;height=h
    gl.setPixelRatio(ratio);gl.setSize(w,h,false)
    composer?.setPixelRatio(ratio);composer?.setSize(w,h)
    cam.aspect=w/h
  }
  const tip=new T.Vector3(),tmp=new T.Vector3(),q=new T.Quaternion(),grip=new T.Vector3(),up=new T.Vector3()
  const throwFrom=new T.Vector3(),throwQ=new T.Quaternion()
  const anchor={at:new T.Vector3(),size:1},anchors={}
  for(const id of ['silbido','boom','crash','tickets','plomo','ratata','nooo'])anchors[id]={at:new T.Vector3(),size:1}
  function handheld(s,point,turn){
    // La notebook apoya en el antebrazo izquierdo, abierta hacia el jefe.
    const d=dev(s)
    point.set(.02,1.17,.47)
    point.y+=.03*Math.sin(s*2.3)+(d.pose.handL[1]-1.08)*.9
    point.applyAxisAngle(up.set(0,1,0),d.yaw).add(tmp.set(...d.at))
    turn.setFromAxisAngle(up,d.yaw)
  }
  handheld(release,throwFrom,throwQ)
  const landing=new T.Vector3(.1,1.72,-4.75),landQ=new T.Quaternion().setFromEuler(new T.Euler(.62,-.42,-.38,'YXZ'))

  // Letras fijas al encuadre: x e y de -1 a 1, alto como fracción del cuadro.
  function pin(id,x,y,depth,part){
    const a=anchors[id],k=Math.tan(cam.fov*Math.PI/360)*depth
    a.at.set(x*k*cam.aspect,y*k,-depth).applyMatrix4(cam.matrixWorld)
    a.size=part*2*k
  }
  let shadowKey=''
  function update(t){
    const s=story(t),out=s<S.puerta+.35,within=s>S.bajada+1.5
    outside.visible=true
    building.visible=town.visible=s<S.planta+.4||true
    inside.visible=s>S.impacto+1;stage.visible=within;if(mirror)mirror.visible=within
    town.visible=s<S.planta+.6
    // Cámara, con sacudida en el impacto y en cada tiro.
    const view=shot(t),freeze=smooth(S.congela-.25,S.congela,s),idle=Math.max(0,t-duration)
    const fired=lastShot(s),age=fired<0?9:s-shotsFired[fired]
    const quake=reduced?0:(s>S.impacto?1.5*Math.exp(-(s-S.impacto)*2.3):0)+.022*Math.exp(-age*16)*(1-freeze)+.09*smooth(8.35,8.5,s)*Math.exp(-Math.max(0,s-8.5)*4)
    const z=s>S.bajada?smooth(9.0,9.9,t):0
    cam.position.set(view.at[0]+quake*Math.sin(t*61),view.at[1]+quake*Math.sin(t*73+1),view.at[2]+ENTRADA*z)
    cam.up.set(0,1,0)
    cam.lookAt(view.to[0],view.to[1]+quake*.5*Math.sin(t*57+2),view.to[2]+ENTRADA*z)
    // Congelado: vaivén mínimo, para que el fondo del menú respire.
    if(idle){
      cam.translateX(.045*Math.sin(idle*.31)*Math.min(1,idle/3));cam.translateY(.022*Math.sin(idle*.23+.8)*Math.min(1,idle/3)-.022*Math.sin(.8)*Math.min(1,idle/3))
    }
    cam.rotateZ(view.roll);cam.fov=view.fov
    // En pantallas angostas se abre el campo para no perder los costados.
    if(cam.aspect<1.5)cam.fov=Math.min(82,2*Math.atan(Math.tan(view.fov*Math.PI/360)*1.5/cam.aspect)*180/Math.PI)
    const slide=encuadre*smooth(duration-1.2,duration+.9,t)
    if(slide&&cam.aspect>1)cam.setViewOffset(width,height,-slide*width,0,width,height)
    else cam.clearViewOffset()
    cam.updateProjectionMatrix();cam.updateMatrixWorld()
    heaven.position.copy(cam.position)

    // ----- exterior
    building.beacon.visible=Math.sin(s*4)>-.2
    route(s,rocket.position)
    rocket.visible=s>S.misil-.7&&s<S.impacto
    if(rocket.visible){rocket.lookAt(route(s-.02,tmp).multiplyScalar(-1).add(rocket.position).add(rocket.position));rocket.rotateZ(s*2.4);rocket.scale.setScalar(1.7)}
    flame.visible=rocket.visible
    if(flame.visible){flame.position.copy(route(s-.095,tmp));flame.scale.setScalar(7+1.4*Math.sin(s*83))}
    wound.visible=s>S.impacto+.06
    sign.at(s);rubble.at(s);rubble.visible=s>S.impacto
    // El cartel está encendido y se apaga con el golpe.
    sign.material.emissiveIntensity=s<S.impacto?1.2:.12+1.08*Math.exp(-(s-S.impacto)*4)
    fire.visible=s>S.impacto;wake.visible=s>S.misil-.7&&s<S.bajada+1.4;cloud.visible=s>7.8&&s<S.planta+1
    fire.at(s);wake.at(s);cloud.at(s)
    const boom=s-S.impacto
    flash.visible=boom>=0&&boom<.24
    flash.position.copy(hit);flash.position.z+=5;flash.scale.setScalar(58*(1-boom*3.6)+1)
    ring.visible=boom>0&&boom<.75
    ring.scale.setScalar(1+58*(1-Math.exp(-boom*3.4)));ring.material.opacity=.75*(1-boom/.75)**2;ring.quaternion.copy(cam.quaternion)
    bomb.intensity=boom<0?0:2600*Math.exp(-boom*3)+(out?260*(1+.35*Math.sin(s*23)*Math.sin(s*13.7)):0)

    // ----- planta baja
    const mood=smooth(8.7,9.7,t)
    sun.intensity=3.3*(1-.86*mood);fill.intensity=.7+.15*mood
    scene.environmentIntensity=.75-.28*mood
    scene.fog.density=.0021*(1-mood)+.004*mood
    // Al congelar, la escena se tiñe con el fogonazo.
    key.position.z=ENTRADA-3.4+2.6*freeze;key.position.x=-3.2+freeze;key.target.position.z=ENTRADA-8.4+1.7*smooth(S.fuego,S.congela,s)
    key.intensity=60*mood*(1-.3*freeze);rim.intensity=60*mood*(1+.5*freeze)
    if(within){
      const b=boss(s),armed=smooth(S.saca-.02,S.plomo+.1,s)
      cast.jefe.apply(b.pose)
      cast.jefe.holder.position.z=places.jefe.at[2]+b.go
      gun.visible=s>S.saca-.03
      // Sale de atrás de la cintura y sube hasta el hombro.
      holder.position.set(...b.arm.at).lerp(tmp.set(-.2,1.02,-.12),1-armed)
      holder.rotation.set(-(b.arm.pitch-aimed.pitch)-1.15*(1-armed),Math.PI+aimed.yaw+.6*(1-armed),.5*(1-armed))
      const flashAge=age
      gun.animate({ammo:2,weapon:1,flash:flashAge<.105?.105-flashAge:0,serial:fired},.016)
      for(const name of ['valentina','camila','renata'])cast[name].apply(friend(name,s))
      const d=dev(s)
      cast.dev.holder.position.set(...d.at);cast.dev.holder.rotation.y=d.yaw
      cast.dev.apply(d.pose)
      stage.updateMatrixWorld(true)
      gun.tip.getWorldPosition(tip);stage.worldToLocal(tip)
      bullets.at(s,tip);sheets.at(s,d.at[0]*.4-.2,-6.6)
      muzzle.visible=age<.075
      muzzle.position.copy(tip);muzzle.position.z+=.12;muzzle.scale.setScalar(.5+.12*Math.sin(fired*2.7));muzzle.material.rotation=fired*1.9
      shotLight.position.set(tip.x,tip.y+.06,tip.z+.5+ENTRADA)
      shotLight.intensity=fired<0?0:9*Math.exp(-age*13)
      // Notebook: en la mano, y después una parábola girando en el aire.
      if(s<release)handheld(s,laptop.position,laptop.quaternion)
      else{
        // Parábola que termina, abierta y de frente, en el cuadro congelado.
        const u=s-release,end=S.congela-release,g=4.6
        laptop.position.copy(landing).sub(throwFrom).multiplyScalar(u/end).add(throwFrom)
        laptop.position.y+=g/2*u*(end-u)
        laptop.quaternion.copy(landQ).multiply(q.setFromAxisAngle(up.set(.62,.5,.6).normalize(),-4.4*(end-u)))
        if(u<.16)laptop.quaternion.slerp(throwQ,1-u/.16)
      }
      for(const [i,g] of guards.entries())g.advance({x:g.position.x,y:0,z:g.position.z,yaw:0,weapon:2,pitch:-.42,id:i},.016,false,false)
      shotLight.updateMatrixWorld()
    }else{shotLight.intensity=0;muzzle.visible=false}
    // Las sombras del exterior casi no cambian; adentro se rehacen por cuadro.
    const shadow=out&&s<S.impacto?'fija':'viva'+s.toFixed(4)
    if(shadow!==shadowKey){gl.shadowMap.needsUpdate=true;shadowKey=shadow}
    sun.shadow.autoUpdate=s<S.puerta;key.shadow.autoUpdate=within

    // ----- letras
    const place=(id,x,y,z,size)=>{const a=anchors[id];a.at.set(x,y,z);a.size=size}
    pin('silbido',.16,.62,20,.13)
    pin('boom',-.1,.38,20,.42)
    pin('crash',.42,-.3,8,.27)
    const seated=freeze
    place('tickets',-.22,2.4,-8.8+ENTRADA,.86)
    place('plomo',1.28,2.36-.02*seated,-8.3+ENTRADA,.82)
    place('ratata',1.2,.6,-7.2+ENTRADA,.5)
    const at=cast.dev.holder.position
    place('nooo',at.x-.62,2.0,at.z+ENTRADA,.33)
    comics.at(s,t,cam,anchors,{})
    veil.material.uniforms.destello.value=reduced?0:.9*Math.exp(-Math.max(0,boom)*26)*(boom>=0)+.5*smooth(S.congela-.05,S.congela-.004,s)*Math.exp(-Math.max(0,t-duration+.25)*5)
    return s
  }
  function render(){
    resize()
    gl.info.autoReset=false;gl.info.reset()
    gl.toneMapping=T.ACESFilmicToneMapping
    gl.autoClear=true
    if(composer)composer.render()
    else gl.render(scene,cam)
    gl.toneMapping=T.NoToneMapping
    gl.autoClear=false
    gl.setRenderTarget(null)
    gl.render(comics,cam)
  }

  let clock=0,frame=0,last=0,frozen=false,running=false
  const freeze=()=>{if(!frozen){frozen=true;onfreeze()}}
  function tick(now){
    if(!running)return
    frame=requestAnimationFrame(tick)
    const dt=Math.min(.05,(now-last)/1000)
    last=now
    clock+=dt
    audio.at(update(clock))
    render()
    if(clock>=duration)freeze()
  }
  const api={
    duration,settle,moments:S,
    get time(){return clock},
    get frozen(){return frozen},
    play(from=0){
      clock=from;frozen=false;last=performance.now()
      if(!running){running=true;frame=requestAnimationFrame(tick)}
    },
    // Salta al cuadro congelado, que queda vivo como fondo.
    skip(){clock=Math.max(clock,duration);if(!running)api.play(clock);freeze()},
    pause(){running=false;cancelAnimationFrame(frame)},
    seek(t){resize();clock=t;const s=update(t);render();return s},
    still(){api.seek(duration+settle);return canvas.toDataURL('image/webp',.9)},
    encuadrar(x){encuadre=x},
    sound:()=>audio.start(),
    mute:()=>audio.stop(),
    stats:()=>({triangles:gl.info.render.triangles,calls:gl.info.render.calls,width:canvas.width,height:canvas.height}),
    dispose(){
      api.pause();audio.stop()
      scene.traverse(o=>{
        o.geometry?.dispose()
        for(const m of [o.material].flat())if(m){for(const v of Object.values(m))if(v?.isTexture)v.dispose();m.dispose()}
      })
      composer?.dispose();bloom?.dispose();mirror?.dispose();scene.environment?.dispose();gl.dispose()
    }
  }
  resize()
  // Compila los programas y sube texturas antes de arrancar: recorre los
  // momentos con materiales distintos para que nada se trabe en vivo.
  for(const t of [0,4.6,6.4,9.2,duration]){update(t);render();await new Promise(requestAnimationFrame)}
  update(0)
  return api
}
