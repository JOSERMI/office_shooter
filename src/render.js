import {pickupModels} from './pickup-models.js'
import {spawnPreview} from './lineup.js'
import {expression} from './heads.js'
import {hangCape} from './cape.js'
import {faceAtlas,clothAtlas} from './face-atlas.js'
import {actorMarks} from './actor-marks.js'
import {identify} from './team-marks.js'
import {quality,profiles,density} from './graphics.js'
import {collection} from './rig-library.js'
import {arms,KNIFE} from './arsenal.js'
import {styles} from './skin.js'
import {reflections} from './outfitting.js'
import {Resolution,AutoResolution,RefreshRate,distant} from './resolution.js'
import {effects} from './effects.js'
import {handlingFor,reloadTime} from './arsenal.js'
import {pose} from './pose.js'
import {loadModel} from './detail.js'
import {clear} from './utility.js'
import {bodyPresent,bodyTicks,fallingEye} from './life.js'
import {eye,base} from './maps.js'
import * as T from 'three'
import {world} from './world.js'
import {operator,hands} from './models.js'
import {maps} from './maps.js'
import {angle,Game} from './sim.js'

function overlay() {
  const scene=new T.Scene()
  const sun=new T.DirectionalLight(0xffe2aa,3.1)
  sun.position.set(-4,6,1)
  const rim=new T.DirectionalLight(0xbbe6ff,2.5)
  rim.position.set(2,3,-5)
  scene.add(new T.HemisphereLight(0xe0edff,0xb3c1d8,1.67),sun,rim)
  return scene
}
let flare
function flash(parent,x,y,z,size) {
  if(!flare){
    const c=document.createElement('canvas')
    c.width=c.height=128
    const ctx=c.getContext('2d')
    ctx.translate(64,64)
    const glow=ctx.createRadialGradient(0,0,1,0,0,63)
    for(const [stop,color] of [[0,'#fff'],[.15,'#ffffd2'],[.32,'#ffbf52db'],[.55,'#ff80173d'],[1,'#ff5e0000']])
      glow.addColorStop(stop,color)
    ctx.fillStyle=glow;ctx.fillRect(-64,-64,128,128)
    ctx.globalCompositeOperation='lighter'
    for(let i=0;i<9;i++){
      ctx.rotate(.698)
      ctx.beginPath()
      ctx.moveTo(-6,0);ctx.lineTo(0,i%3===0?-62:-39);ctx.lineTo(6,0)
      ctx.closePath();ctx.fill()
    }
    flare=new T.CanvasTexture(c);flare.colorSpace=T.SRGBColorSpace
  }
  const light=new T.Sprite(new T.SpriteMaterial({map:flare,blending:T.AdditiveBlending,depthWrite:false}))
  light.position.set(x,y,z);light.scale.setScalar(4*size);light.visible=false
  parent.add(light)
  return light
}
export function renderer(canvas,profile='equilibrado') {
  profile=quality(profile)
  const config=profiles[profile],low=!config.shadow,high=!!config.hz
  const automatic=profile==='automatico',refresh=new RefreshRate()
  const gl=new T.WebGLRenderer({canvas,antialias:!low,alpha:false,powerPreference:'high-performance'})
  gl.autoClear=false
  gl.shadowMap.enabled=!low
  gl.shadowMap.type=T.PCFShadowMap
  gl.shadowMap.autoUpdate=false
  // Build each arena the first time someone needs it, not all before the menu.
  const scenes=[]
  let env
  function arena(id){
    if(scenes[id])return scenes[id]
    const s=scenes[id]=world(id)
    const sun=s.children.find(x=>x.isDirectionalLight)
    if(config.shadow)sun.shadow.mapSize.set(config.shadow,config.shadow)
    if(high){
      const rim=new T.DirectionalLight(0xb9d8ff,profile==='ultra'?.56:.38)
      rim.position.set(-2,3,-4)
      s.add(rim)
    }
    s.skyline.visible=!low
    if(env)light(s)
    const placeholder=new T.Mesh(new T.BoxGeometry(.48,.14,.34),new T.MeshStandardMaterial({color:0xf8b42e}))
    placeholder.position.y=.07
    const root=new T.Group();root.add(placeholder);s.add(root);root.visible=false
    sites[id]={root,placeholder}
    return s
  }
  const sites=[]
  function light(stage){
    stage.environment=env
    stage.environmentIntensity=high?1:.72
  }
  let library,menuSkin,playing=false,gore=false
  const status=document.documentElement.dataset
  Promise.all([faceAtlas(),clothAtlas()]).then(async()=>{
    await Promise.resolve()
    status.faces='ready'
    if(!playing&&menuSkin)panorama(activeMenu??menuSkin[0])
  }).catch(()=>{status.faces='missing'})
  status.rigState=low?'ligero':'cargando'
  const ready=low?Promise.resolve():collection().then(data=>{
    library=data
    env=reflections()
    for(const stage of [...scenes.filter(Boolean),title,view])light(stage)
    gunKey=-1
    status.rigState='glb'
    if(!playing&&menuSkin)preview(...menuSkin)
  }).catch(err=>{
    library=null;status.rigState='reserva'
    console.warn('Modelos ligeros de reserva',err)
  })
  function preload(id){
    const stage=arena(id)
    stage.populate?.()
    return stage.loading??=Promise.all([ready,location.protocol.startsWith('http')?stage.detail():null])
  }
  const camera=new T.PerspectiveCamera(66,1,.04,230)
  const front=new T.PerspectiveCamera(42,1,.02,10)
  const title=overlay()
  let hero=operator(0),fabric,fan=false,previewTime=0,previewStep=0
  const gust={yaw:0,vx:0,vz:0}
  title.add(hero)
  const view=overlay()
  let lightMap=-1
  let gun=hands(),gunKey=18
  view.add(gun)
  const fx=effects(low,high)
  const muzzle=flash(gun,0,.02,-.998,.087)
  const contact=document.createElement('canvas')
  contact.width=contact.height=64
  const ink=contact.getContext('2d'),fade=ink.createRadialGradient(32,32,3,32,32,32)
  fade.addColorStop(0,'#000b');fade.addColorStop(.44,'#0006');fade.addColorStop(1,'#0000')
  ink.fillStyle=fade;ink.fillRect(0,0,64,64)
  const footprint=new T.PlaneGeometry(1.28,1.49)
  const shadow=new T.MeshBasicMaterial({map:new T.CanvasTexture(contact),transparent:true,depthWrite:false})
  const marks=actorMarks(footprint,shadow),supplies=pickupModels()
  function bot(team) {
    const actor=identify(operator(team),team)
    const fire=flash(actor,.106,1.42,-1.445,.117)
    return {actor,lite:actor,fire,ally:false,groundY:.032,team}
  }
  const actors=[]
  const baked=new Set()
  let elapsed=0,previousMap=-1
  // A staged frame poses everything but leaves the drawing to its caller.
  let staging=false
  function draw(map,top,still=false) {
    if(staging)return
    const hz=resolution.hz??config.hz
    if(!baked.has(map)||(!still&&high&&(!playing||previousMap!==map||elapsed>=1/hz))){
      gl.shadowMap.needsUpdate=true
      baked.add(map)
      previousMap=map
      elapsed=high?elapsed%(1/hz):0
    }
    gl.info.autoReset=false;gl.info.reset();gl.clear()
    gl.render(arena(map),camera)
    if(top) {gl.clearDepth();gl.render(top,front)}
  }
  let smoke=[]
  let activeMenu
  function panorama(id,thumb=false) {
    activeMenu=id
    playing=false
    fx.reset()
    marks.hide();supplies.hide()
    for(const {actor} of actors)actor.visible=false
    for(const s of smoke)s.visible=false
    if(maps[id].indoor){
      camera.position.set(12.4,2.22,27.6)
      camera.lookAt(-4,1.36,16)
      camera.fov=66
    }else if(thumb) {
      camera.position.set(id?15:-13,id?10:9,id?14:18)
      camera.lookAt(id?0:1,2.3,-3)
      camera.fov=57
    } else {
      camera.position.set(id?12:-5,id?7:5.6,id?17:20)
      camera.lookAt(id?-5:1.3,2,-10)
      camera.fov=57
    }
    camera.updateProjectionMatrix()
    const fitting=menuSkin?.[4]!==undefined
    if(fitting&&menuSkin[6])hero.position.set(front.aspect*.63,-.956,-3.25)
    else if(fitting&&menuSkin[5])hero.position.set(front.aspect*.217,-1.516,-1.21)
    else if(fitting)hero.position.set(front.aspect*.573,-.944,-2.99)
    else hero.position.set(front.aspect*.49,-1.43,-2.15)
    hero.rotation.y=fitting?Math.PI-.51+menuSkin[4]*Math.PI/2:1
    // The menu has its own opaque picture. Only the wardrobe shows the canvas,
    // so drawing the arena behind the menu would just hold up its buttons.
    if(fitting){arena(id).populate?.();draw(id,thumb?null:title)}
  }
  let adaptive=true,resolution=automatic?new AutoResolution(60,refresh):new Resolution()
  function adapt(enabled,target){
    adaptive=automatic||enabled
    const old=resolution.scale
    resolution=automatic?new AutoResolution(target,refresh):new Resolution()
    if(old!==resolution.scale)resize()
  }
  function idle(dt,motion=1){
    if(!playing&&!document.hidden&&menuSkin?.[4]!==undefined&&(fan||motion>0||menuSkin[6])){
      previewStep+=dt
      if(previewStep>=1/30){
        previewTime+=previewStep
        gust.vx=fan?Math.sin(previewTime*3)*3.3:0
        gust.vz=fan?-3.8-1.3*Math.cos(previewTime*4):0
        gust.yaw=-hero.rotation.y
        const sample=menuSkin[6]
        if(sample){
          const cycle=previewTime%3.2
          gust.vx=sample==='lateral'?3.2*Math.cos(3.5*previewTime):0
          gust.vz=sample==='correr'?-5.1:sample==='caminar'?-2.2:0
          gust.crouch=sample==='agachar'&&cycle<1.6
          gust.moving=!!(gust.vx||gust.vz)
          gust.weapon=menuSkin[3]
          gust.reload=sample==='recarga'?Math.max(0,reloadTime(gust.weapon)-cycle):0
        }
        // Drive in body coordinates even when the model faces the camera.
        const lateral=gust.vx,speed=-gust.vz
        gust.vx=lateral*Math.cos(gust.yaw)+speed*Math.sin(gust.yaw)
        gust.vz=lateral*Math.sin(gust.yaw)-speed*Math.cos(gust.yaw)
        if(sample){
          if(hero.advance)hero.advance(gust,previewStep)
          else pose(hero,gust,previewStep,false,false)
        }
        fabric?.advance(gust,previewStep,false,fan||sample?1:motion)
        const changed=expression(hero,previewTime,0)
        previewStep=0
        if(changed||fabric||sample)draw(activeMenu,title,true)
      }
    }
    if(!automatic)return
    resolution.resetWindow()
    refresh.sample(document.hidden?0:dt)
  }
  function budget(){
    return {scale:resolution.scale,near:resolution.near??config.near,shadowHz:resolution.hz??config.hz,
      target:resolution.target,goal:resolution.goal,renderWidth:canvas.width,renderHeight:canvas.height}
  }
  function resize() {
    const ratio=resolution.scale*density(config,innerWidth,innerHeight,devicePixelRatio)
    gl.setSize(Math.floor(innerWidth*ratio),Math.floor(innerHeight*ratio),false)
    camera.aspect=front.aspect=innerWidth/innerHeight
    front.updateProjectionMatrix()
  }
  resize()
  function cloud(){
    const group=new T.Group()
    const mat=new T.MeshLambertMaterial({color:0x88929b,flatShading:true,side:T.DoubleSide})
    const n=low?5:high?18:10
    const core=new T.Mesh(new T.IcosahedronGeometry(2.6,2),mat)
    const wisps=new T.InstancedMesh(new T.IcosahedronGeometry(.94,high?2:0),mat,n)
    for(let i=0;i<n;i++)wisps.setMatrixAt(i,new T.Matrix4().makeTranslation(Math.sin(i*2.4)*1.75,Math.sin(i)*.8,Math.cos(i*2.4)*1.75))
    group.add(core,wisps)
    return group
  }
  const markerSite=new T.Mesh(new T.RingGeometry(1.44,1.55,48),new T.MeshBasicMaterial({color:0xffd325,side:T.DoubleSide}))
  markerSite.rotation.x=-Math.PI/2
  let previous=-1,sight=0
  function warmLook(team,{style,glove,paint},near){
    if(near&&!library)return
    const model=identify((near?library.soldier:operator)(team,style,glove),team)
    model.equip(2,paint)
    if(!near)model.detail(true)
  }
  function warm(id,skin){
    if(library){
      // The lobby already renders a skinned soldier. Prepare the separate
      // first-person material programs while the browser has idle time.
      if(id===2||id===KNIFE)gl.compileAsync(library.weapon(id,skin.glove,skin.paint),front,view)
        .catch(err=>console.warn('Preparación del arma',err))
      return
    }
    hands(id,skin.glove,skin.paint)
    operator(0,skin.style,skin.glove).equip(id,skin.paint)
  }
  // Build the GPU programs and upload real buffers during lobby preparation.
  // Use the actual scene lights and the default framebuffer (same color space).
  // Keep rehearsal poses off screen and restore the menu before presenting.
  const prepared=new Map()
  // Rehearsals share the main thread with the menu. Leave it alone while
  // someone moves or clicks, unless they are already waiting to play.
  let touched=-Infinity,urgent=false,wanted
  for(const type of ['pointermove','pointerdown','keydown','wheel'])
    window.addEventListener(type,()=>{touched=performance.now()},{capture:true,passive:true})
  const turn=()=>new Promise(requestAnimationFrame)
  async function quiet(){
    await turn()
    const limit=performance.now()+3000
    while(!urgent&&performance.now()<limit&&performance.now()-touched<350)await turn()
  }
  // Only the arena on screen is worth the work. Picking another one drops it.
  const stale=id=>playing||wanted!==id
  function prepare(id,skin,roster){
    wanted=id
    if(!prepared.has(id)){
      // A match that starts first cuts the rehearsal short. Allow another try.
      const work=prime(id,skin,roster).then(done=>{if(!done)prepared.delete(id)})
      prepared.set(id,work)
      work.catch(()=>prepared.delete(id))
    }
    return prepared.get(id)
  }
  async function prime(id,skin,roster){
    await preload(id)
    if(stale(id))return false
    const stage=arena(id)
    const next=quiet
    const samples=new T.Group()
    for(const team of [0,1]){
      await next()
      if(stale(id))return false
      const basic=identify(operator(team),team)
      basic.equip(2);basic.detail(true)
      samples.add(basic)
      if(!team)samples.add(identify(operator(team,3),team)) // Precompile eyelid deformation before spawning.
      if(library){
        const rig=identify(library.soldier(team,skin.style,skin.glove),team)
        rig.equip(2,skin.paint)
        rig.advance({weapon:2},.016)
        samples.add(rig)
      }
    }
    const first=(library?.weapon??hands)(2,skin.glove,skin.paint)
    first.position.set(.2,-.28,-.63)
    const sampleCam=camera.clone()
    sampleCam.position.set(maps[id].spawns[0].x,1.56,maps[id].spawns[0].z)
    sampleCam.rotation.set(0,0,0)
    sampleCam.updateProjectionMatrix()
    samples.position.set(0,0,sampleCam.position.z-3)
    const textures=new Set()
    for(const obj of [stage,samples,first])obj.traverse(mesh=>{
      if(!mesh.material)return
      for(const key of ['map','normalMap','roughnessMap','aoMap'])
        if(mesh.material[key])textures.add(mesh.material[key])
    })
    for(const tex of textures){
      if(stale(id))return false
      gl.initTexture(tex)
      if(tex.image?.width>=512)await next()
    }
    await Promise.all([gl.compileAsync(stage,sampleCam),gl.compileAsync(samples,sampleCam,stage),
      gl.compileAsync(first,front,view)])
    await next()
    if(stale(id)||!await settle(id))return false
    if(!await company(id,skin,next))return false
    // Run the very same first-person and remote-actor path once with a
    // local disposable formation. No connection, tick or input is involved.
    const rehearsal=new Game(id,711,false,5)
    rehearsal.round=-1
    const [me,...others]=rehearsal.players
    Object.assign(me,skin,maps[id].spawns[0])
    for(const [i,q] of others.entries()){
      Object.assign(q,{x:(i%3-1)*1.4,z:me.z-3-4*Math.floor(i/3),seen:true,yaw:Math.PI})
    }
    try{
      gl.setScissor(0,0,2,2)
      gl.setScissorTest(true)
      // The menu already baked the empty map. Warm the shadow pass with
      // both skinned and lightweight actors before the first live update.
      if(high)gl.shadowMap.needsUpdate=true
      frame(id,rehearsal,0,0,0,false,0)
      if(high){
        // Run the actual spawn with the regular, unscissored shadow pass.
        // Restore the menu in the same animation frame.
        gl.setScissorTest(false)
        gl.shadowMap.needsUpdate=true
        const {game,local}=spawnPreview(id,skin,roster?.())
        frame(id,game,local,game.players[local].yaw,0,false,0)
      }
    }finally{
      gl.setScissorTest(false)
      playing=false
      previous=-1
      for(const slot of actors){
        slot.body=null;slot.round=null;slot.far=undefined;slot.actor.visible=false
      }
      fx.reset()
    }
    if(!playing&&activeMenu!=null)panorama(activeMenu)
    await next()
    // Give the GPU a bounded head start without holding up the UI thread.
    if(high&&!playing){
      const ctx=gl.getContext(),fence=ctx.fenceSync(ctx.SYNC_GPU_COMMANDS_COMPLETE,0)
      if(!fence)return true
      try{
        ctx.flush()
        const limit=performance.now()+700
        while(!playing&&performance.now()<limit&&ctx.clientWaitSync(fence,0,0)===ctx.TIMEOUT_EXPIRED)await turn()
      }finally{ctx.deleteSync(fence)}
    }
    // A GPU fence covers WebGL, not compositing the restored lobby. Avoid
    // enabling Ready during a slow presentation. The lobby timer still wins.
    const until=performance.now()+350
    let prior=performance.now(),smooth=0
    while(!playing&&!document.hidden&&prior<until&&smooth<3){
      const now=await turn()
      smooth=now>prior&&now-prior<34?smooth+1:0
      prior=now
    }
    return true
  }
  // Everything that may turn up mid-match: each kind of outfit, near and far,
  // the five weapons, the fallen, shots, impacts, smoke and supplies. A shader
  // compiled on first sight freezes the game, so link them all beforehand and
  // off the main thread where the browser allows it.
  // Reading a linked program for the first time waits for the GPU. Do a few per
  // frame instead of all of them together inside the first real draw.
  const read=new WeakSet()
  async function settle(id){
    let spent=0
    for(const program of gl.info.programs.slice()){
      if(read.has(program))continue
      read.add(program)
      const start=performance.now()
      program.getUniforms();program.getAttributes()
      spent+=performance.now()-start
      if(spent<8)continue
      spent=0
      await quiet()
      if(stale(id))return false
    }
    return true
  }
  async function company(id,skin,next){
    const looks=[skin.style,...styles.map((_,style)=>style).filter(style=>style!==skin.style)]
    for(const [i,style] of looks.entries()){
      if(stale(id))return false
      for(const near of [true,false])warmLook(i%2,{style,glove:i%3,paint:i%3},near)
      await next()
    }
    const cast=[0,1].map(shift=>{
      const game=new Game(id,712+shift,false,5)
      game.round=-2-shift
      const [me,...others]=game.players
      Object.assign(me,skin,maps[id].spawns[0],{weapon:2,serial:0,flash:0})
      for(const [i,q] of others.entries())Object.assign(q,{
        x:(i%3-1)*1.3,z:me.z-3-(i%2)*13-Math.floor(i/3),yaw:Math.PI,seen:true,
        style:looks[(i+shift*9)%looks.length],glove:i%3,paint:i%3,weapon:(i+shift)%arms.length,flash:.1,hp:100
      })
      // One casualty per side shows the outfit without its team light.
      for(const q of [others[1],others[6]])Object.assign(q,{hp:0,deathAt:game.step})
      // A knife in someone's hand and every weapon lying around with its ring.
      others[2].weapon=KNIFE
      game.drops=arms.map((_,i)=>({id:i,ammo:1,reserve:1,x:i-2,z:me.z-4,y:0}))
      game.clouds=[{x:0,z:me.z-6,r:2.6,end:99}]
      return game
    })
    const act=game=>{
      const me=game.players[0]
      Object.assign(me,{serial:0,flash:0,impact:null})
      for(const q of game.players)q.hurt=0
      frame(id,game,0,0,0,false,.016)
      Object.assign(me,{serial:1,flash:.1,impact:[me.x,1.2,me.z-4,0,0,1,0]})
      for(const q of game.players)q.hurt=.28
      frame(id,game,0,0,0,false,.016)
      Object.assign(me,{weapon:KNIFE,flash:0,impact:null})
      frame(id,game,0,0,0,false,.016)
      me.weapon=2
    }
    for(const game of cast){
      if(stale(id))return false
      staging=true
      try{act(game)}finally{staging=playing=false}
      await Promise.all([gl.compileAsync(arena(id),camera),gl.compileAsync(view,front)])
      if(stale(id)||!await settle(id))return false
      // Upload buffers and shadows with a real pass through a tiny window.
      try{
        gl.setScissor(0,0,2,2);gl.setScissorTest(true)
        if(high)gl.shadowMap.needsUpdate=true
        act(game)
      }finally{
        gl.setScissorTest(false)
        playing=false;previous=-1
        for(const slot of actors){slot.body=null;slot.round=null;slot.far=undefined;slot.actor.visible=false}
        for(const s of smoke)s.visible=false
        fx.reset()
      }
      if(activeMenu!=null)panorama(activeMenu)
      await next()
    }
    return !stale(id)
  }
  function frame(map,state,who,yaw,pitch,aim,dt,fov=74,motion=1,fall=null,frameTime=dt) {
    playing=true
    elapsed+=dt
    if(adaptive&&!document.hidden&&resolution.update(automatic?frameTime:dt))resize()
    preload(map)
    if(map!==lightMap){
      lightMap=map
      const [fill,key,rim]=view.children
      fill.color.setHex(map===1?0xa6bce4:0xe0edff)
      fill.intensity=map===1?1.3:1.69
      key.color.setHex(map===1?0xff9777:0xffdfb3)
      key.intensity=map===1?2.18:2.76
      rim.color.setHex(map===1?0xa696ff:0xc7ddf9)
      rim.intensity=map===1?1.74:1.82
    }
    const site=sites[map]
    site.root.visible=markerSite.visible=!!state.beacon
    if(state.beacon){
      site.root.position.set(state.beacon.x,.03,state.beacon.z)
      if(location.protocol!=='file:'&&!site.tried){
        site.tried=true
        loadModel(maps[map].indoor?0:map).then(obj=>{if(obj){site.root.remove(site.placeholder);site.root.add(obj)}})
      }
    }
    if(state.beacon){arena(map).add(markerSite);markerSite.position.set(state.beacon.x,.035,state.beacon.z)}
    const p=state.players[who]
    supplies.update(arena(map),state,p,motion,maps[map])
    while(smoke.length<(state.clouds?.length||0))smoke.push(cloud())
    for(let i=state.players.length;i<actors.length;i++)actors[i].actor.visible=false
    smoke.forEach((s,i)=>{
      const c=state.clouds?.[i]
      s.visible=!!c
      if(c){if(s.parent!==arena(map))arena(map).add(s);s.position.set(c.x,1,c.z);s.rotation.y=state.time*.12}
    })
    for(const q of state.players) {
      if(actors[q.id]?.team!==q.team){
        actors[q.id]?.fabric?.dispose()
        actors[q.id]?.actor.removeFromParent()
        actors[q.id]=bot(q.team)
      }
      const data=actors[q.id]
      const body=q.id!==who&&bodyPresent(q,state.step)&&q.x!=null
      if((q.hp||q.seen||body&&!data.body)&&q.id!==who){
        const limit=(resolution.near??config.near)/(aim?handlingFor(p.weapon??2).zoom:1)
        data.far=!limit||distant(Math.hypot(q.x-p.x,q.z-p.z),data.far,limit)
        const full=library&&!data.far
        const key=full?'rig':'lite'
        const style=q.style||0,glove=q.glove||0
        const old=data[key]
        if(!old||old.userData.style!==style||old.userData.glove!==glove){
          data[key]=identify((full?library.soldier:operator)(q.team,style,glove),q.team)
        }
        if(data.actor!==data[key]){
          data.actor.removeFromParent()
          data.actor=data[key]
          data.actor.add(data.fire)
          data.fabric=hangCape(data.fabric,data.actor,q.id)
        }
      }
      const {actor,fire}=data
      actor.identify(!body)
      if(actor.parent!==arena(map)) arena(map).add(actor)
      const slot=actors[q.id]
      if(slot.round!==state.round||slot.match!==state.match){
        slot.match=state.match;slot.body=null;slot.round=state.round;actor.motion=actor.follow=null;slot.fabric?.reset()}
      if(body){
        fire.visible=data.ally=false
        if(!slot.body||slot.body.tick!==q.deathAt){
          actor.equip(q.weapon,q.paint)
          actor.detail(slot.far)
          actor.rotation.y=-q.yaw
          slot.body={tick:q.deathAt,rest:false,age:0,
            pose:{id:q.id,x:q.x,z:q.z,y:q.floor||0,yaw:q.yaw,weapon:q.weapon}}
          slot.body.floor=base(slot.body.pose,maps[map])
        }
        const remains=slot.body,last=remains.pose
        const age=Math.max(remains.age+dt,(state.step-q.deathAt)/60)
        actor.visible=age<bodyTicks/60
        if(actor.visible&&!remains.rest){
          actor.position.set(last.x,base(last,maps[map]),last.z)
          const elapsed=Math.min(1,age-remains.age)
          remains.rest=!(actor.advance?actor.advance(last,elapsed,false,true):pose(actor,last,elapsed,false,true))
          slot.fabric?.advance(last,dt,true,motion,maps[map])
          expression(actor,state.time,q.id,true)
        }
        remains.age=age
        continue
      }
      if(slot.body){
        slot.body=null;slot.fabric?.reset()
        actor.motion=actor.follow=null
      }
      actor.visible=(!fall||q.team===p.team)&&!!(q.hp||q.seen) && q.id!==who&&(p.team===q.team||q.seen||clear(state,p,q))
      if(!actor.visible) continue
      actor.detail(slot.far)
      actor.equip(q.weapon,q.paint)
      if(actor.advance&&!high&&!baked.has(map))actor.traverse(o=>{o.castShadow=false})
      actor.position.set(q.x,base(q,maps[map]),q.z)
      actor.scale.y=1
      data.groundY=(.032+(q.floor||0)-(q.y||0))/actor.scale.y
      actor.rotation.y=-q.yaw
      const using=state.beacon?.user===q.id
      if(actor.advance)actor.advance(q,dt,using,false)
      else pose(actor,q,dt,using,false)
      if(!slot.far)expression(actor,state.time,q.id)
      slot.fabric?.advance(q,dt,false,motion,maps[map])
      data.ally=q.team===p.team
      fire.visible=!!motion&&q.flash>.05
      if(fire.visible)actor.muzzle(fire.position)
    }
    marks.update(arena(map),actors,p.team)
    const sway=fx.step(arena(map),state,p,yaw,pitch,dt,motion,maps[map],gore||staging)
    const scale=motion*(aim?.09:1)
    const strafe=((p.vx||0)*Math.cos(yaw)+(p.vz||0)*Math.sin(yaw))*.006*scale
    const bob=scale*(p.moving?Math.sin(state.time*13)*.023:Math.sin(state.time*2.2)*.006)
    const ground=fall&&fallingEye(p,fall.seconds,pitch,motion,maps[map])
    camera.position.set(p.x,ground?.height??eye(p,maps[map]),p.z)
    camera.rotation.set(ground?.pitch??pitch,-angle(yaw),ground?.roll??0,'YXZ')
    if(who!==previous){previous=who;camera.fov=fov}
    aim=aim&&p.weapon!==KNIFE&&!p.reload&&!p.swap
    camera.fov+=((aim?fov*handlingFor(p.weapon??2).zoom:fov)-camera.fov)*Math.min(1,dt*18)
    camera.updateProjectionMatrix()
    const id=p.weapon??2,key=id*9+(p.glove||0)*3+(p.paint||0)
    if(key!==gunKey){
      view.remove(gun);gun=(library?.weapon??hands)(id,p.glove,p.paint);view.add(gun)
      gun.add(muzzle);muzzle.position.z=gun.muzzle;gunKey=key
    }
    const reload=gun.animate(p,dt,motion)+(library?0:Math.sin(Math.PI*(p.swap||0)/.38))
    sight+=(+!!aim-sight)*(motion?1-Math.exp(-dt*22):1)
    const kick=gun.kick*(1-sight*.52)
    const sightHeight=id===4?.29:id===0?.136:id===2?.193:.169
    gun.position.set((1-sight)*.225+bob*.56-sway.turn*scale,-sightHeight*sight-(1-sight)*(id===4?.34:.286)-reload*.116+kick*.145+bob*.37-sway.lift*scale,-.625+sight*.115+kick*.72)
    gun.rotation.set(.016+kick*.57+reload*.39-sway.lift*scale,(1-sight)*.139+sway.turn*scale+kick*.068,-reload*.85-strafe-sway.turn*scale-kick*.22)
    if(id===KNIFE){
      gun.position.set(.273+bob,-.048-reload*.15+bob*.5,-.714)
      gun.rotation.set(reload*.26,.04,-reload*.72-strafe)
    }
    muzzle.visible=!!motion&&p.flash>.065
    muzzle.material.rotation=state.time*78
    muzzle.scale.setScalar(.17+kick*2.45)
    draw(map,p.hp&&!(aim&&id===4)?view:null)
  }
  function preview(map,team,skin,arm=2,turn,closeUp=false,sample=''){
    menuSkin=[map,team,skin,arm,turn,closeUp,sample]
    previewTime=previewStep=0
    gust.crouch=false;gust.reload=0;gust.moving=false
    title.remove(hero)
    hero=identify((library?.soldier??operator)(team,skin.style,skin.glove),team);hero.equip(arm,skin.paint)
    hero.advance?.({weapon:arm},.1)
    if(turn!==undefined&&!sample){
      // Lower the entire grip including the support hand to reveal the chest.
      const grip=hero.bones?.shoulders??hero.getObjectByName('Aim')
      grip.rotation.x=-.8
      grip.rotation.y=-.097
      const head=hero.bones?.head??hero.getObjectByName('Head')
      head.rotation.x=-.109
    }
    fabric=hangCape(fabric,hero,0)
    title.add(hero);panorama(map)
  }
  const stats=()=>({rig:status.rigState,adaptive,...budget(),skinned:actors.filter(a=>a.actor.visible&&a.actor.advance).length,heap:performance.memory?.usedJSHeapSize??null,renderer:gl.getContext().getParameter(gl.getContext().RENDERER),drawCalls:gl.info.render.calls,triangles:gl.info.render.triangles,textures:gl.info.memory.textures,geometries:gl.info.memory.geometries,profile})
  return {wind:value=>{fan=value},gore(value){gore=value},rush(value){urgent=value},quiet,stats,adapt,idle,budget,ready,warm,warmLook,prepare,preview,preload,panorama,resize,frame}
}
