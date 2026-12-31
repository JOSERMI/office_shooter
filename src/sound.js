// Load the local sound bank on the first user gesture. Using a classic
// script also keeps practice functional when launched without an HTTP server.
let audio
function samples(){
  return audio??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=document.documentElement.dataset.audio
    script.onload=()=>resolve(window.TicketsAudio.samples)
    script.onerror=()=>{audio=null;script.remove();reject(Error('No se pudo cargar el banco de audio local'))}
    document.head.append(script)
  })
}
import {roomClips} from './room-clips.js'
import {locationMix} from './spatial.js'
import {installedVoice,playReport} from './narration.js'
import {matchTrack} from './playlist.js'
import {maps} from './maps.js'
export function mixer(prefs){
  const bank={},active=new Map(),last=new Map()
  const updateAliases=roomClips(bank)
  let members=[]
  function roster(list){
    members=list
    updateAliases(list,enabled?ctx:null)
  }
  let ctx,output,enabled=false,decoding,bed,bedGain
  let level=-1,duckUntil=0,nextCry=0,variant=0
  // Speech owns a single channel outside the effects pool. It never evicts
  // a footstep, and the next line starts only after the previous one ends.
  let call,callGain,callLevel=-1,victoryPending=false
  function victory(){
    victoryPending=enabled&&prefs.announcer>0&&!document.hidden
  }
  function silenceCall(){
    victoryPending=false
    call?.playback?.stop()
    call=null
  }
  function balance(chat){
    if(!call)return
    if(document.hidden||!prefs.announcer){silenceCall();return}
    const value=.77*prefs.announcer/100*(chat ? .21 : 1)
    if(value===callLevel)return
    callGain.gain.setTargetAtTime(value,ctx.currentTime,chat ? .022 : .09)
    callLevel=value
  }
  function say(cue,preview=false,chat=false){
    if(!enabled||!bank.names||!prefs.announcer||document.hidden||call)return false
    const current={preview}
    call=current
    callLevel=.77*prefs.announcer/100*(chat ? .21 : 1)
    callGain.gain.cancelScheduledValues(ctx.currentTime)
    callGain.gain.setValueAtTime(callLevel,ctx.currentTime)
    current.playback=playReport(ctx,bank,callGain,cue,()=>{
      if(call===current)call=null
    })
    return true
  }
  const practice=String(Math.random())
  let menu=window.TicketsMenuTrack||''
  let practiceMatch=0,track=menu,media,source
  // The menu track is fetched ahead and kept loaded. It answers the first
  // click, and coming back from a match resumes it instead of loading again.
  let lobby
  function preload(){
    if(menu)menuPlayer()
    // Without a library the menu plays the built-in loop from the bank.
    const idle=window.requestIdleCallback??setTimeout
    idle(()=>samples().catch(()=>{}),{timeout:4000})
    // Some browsers already trust this page and need no gesture at all.
    return new Promise(done=>idle(()=>{setup();done(ctx.state==='running')},{timeout:1500}))
  }
  const place=file=>(location.protocol==='file:'&&window.TicketsLocalMusic||'../assets/audio/musica/ut/')+encodeURIComponent(file)
  function player(file){
    const el=new Audio()
    el.loop=true;el.preload='auto'
    el.src=place(file)
    return el
  }
  function menuPlayer(){return lobby??={el:player(menu)}}
  function stopBed(){
    bed?.stop();bed=null
    if(media&&media===lobby?.el){
      media.onerror=null;media.pause()
      source=media=null
    }else if(media){
      media.onerror=null
      media.pause()
      media.removeAttribute('src')
      media.load()
      source?.disconnect()
      source=media=null
    }
    level=-1
  }
  function selectTrack(file){
    if(track===file)return
    stopBed()
    track=file
  }
  function matchMusic(room,match){
    selectTrack(matchTrack(window.TicketsTracks||[],room||practice,room?match:++practiceMatch))
  }
  function menuMusic(){selectTrack(menu)}
  function startBed(){
    if(!track){
      bed=ctx.createBufferSource()
      bed.buffer=bank.music
      bed.loop=true
      bed.connect(bedGain);bed.start()
      return
    }
    const kept=track===menu?menuPlayer():{el:player(track)}
    const current=media=kept.el
    // file:// URLs may have separate opaque origins. Avoid routing those
    // through a MediaElementSource, which would silently output zeroes.
    if(location.protocol==='file:')current.volume=0
    else{
      // An element can only be routed once in its life.
      if(!kept.source){kept.source=ctx.createMediaElementSource(current);kept.source.connect(bedGain)}
      source=kept.source
    }
    // A missing or unplayable file falls back to the built-in loop, never
    // to the menu track mid-match. Ignore errors from an earlier selection.
    const fallback=()=>{
      if(media!==current)return
      if(current===lobby?.el)menu=''
      selectTrack('')
    }
    current.onerror=fallback
    if(current.error)return fallback()
    current.play().catch(e=>{if(e.name!=='AbortError')fallback()})
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopBed()
  })
  function music(phase,chat=false){
    // A long final streak owns the channel until it finishes. Never speak over it.
    if(victoryPending&&!call&&bank.victory){
      victoryPending=false
      say({parts:['victory'],text:'¡Victoria!'})
    }
    balance(chat)
    // Only the built-in loop has to wait for the bank to be decoded.
    const able=enabled&&ctx?.state==='running'&&(track||bank.music)
    if(phase==='cine'||!able||document.hidden||!prefs.music){
      if(bed||media)stopBed()
      return
    }
    if(!bed&&!media)startBed()
    // Forward in the menu and the lobby, behind shots and footsteps in play.
    const mix=phase==='live' ? .38 : phase==='pause' ? .3 : 1
    const gain=1.15*mix*prefs.music/100*(call||chat ? .18 : ctx.currentTime<duckUntil ? .32 : 1)
    if(gain===level)return
    if(media&&!source)media.volume=Math.min(1,gain)
    else bedGain.gain.setTargetAtTime(gain,ctx.currentTime,level<0?.03:gain<level?.045:.32)
    level=gain
  }
  // Opening the audio device takes a tenth of a second. Have it ready, silent,
  // before the first click instead of making that click wait.
  function setup(){
    if(ctx)return
    ctx=new AudioContext()
    output=ctx.createDynamicsCompressor()
    output.threshold.value=-22;output.ratio.value=8;output.connect(ctx.destination)
    callGain=ctx.createGain()
    callGain.connect(output)
    bedGain=ctx.createGain()
    bedGain.gain.value=0;bedGain.connect(output)
  }
  async function enable(on){
    enabled=on
    if(!on){
      silenceCall()
      for(const node of active.keys())node.stop()
      active.clear()
      stopBed()
      return
    }
    setup()
    installedVoice()
    await ctx.resume()
    if(!enabled)return
    roster(members)
    // The loop goes first: without a music library it is what the menu plays.
    decoding??=samples().then(data=>Promise.all(Object.entries(data).sort(([a],[b])=>(b==='music')-(a==='music')).map(async([key,src])=>{
      if(bank[key])return
      const base64=src.split(',')[1]
      const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(base64):Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
      bank[key]=await ctx.decodeAudioData(bytes.buffer)
    }))).catch(err=>{decoding=null;throw err})
    await decoding
  }
  function wound(damage,fatal){
    if(!enabled)return
    duckUntil=ctx.currentTime+.65
    play('impact',0,.68)
    if(!fatal&&ctx.currentTime<nextCry)return
    nextCry=ctx.currentTime+.34
    const n=fatal?3:damage>42?2:(variant++%2)
    play('cry'+n,0,1.3,.97+Math.random()*.06,'cries')
  }
  function play(key,pan=0,gain=1,rate=1,bus='effects'){
    if(!enabled||!bank[key]||!prefs[bus])return
    if(active.size>=12){
      const [node,priority]=[...active].sort((a,b)=>a[1]-b[1])[0]
      if(priority>=gain)return
      node.stop();active.delete(node)
    }
    const src=ctx.createBufferSource(),volume=ctx.createGain(),stereo=ctx.createStereoPanner()
    src.buffer=bank[key];src.playbackRate.value=rate
    stereo.pan.value=pan
    volume.gain.value=.36*gain*prefs[bus]/100
    src.connect(volume).connect(stereo).connect(output)
    active.set(src,gain);src.onended=()=>active.delete(src);src.start()
  }
  function frame(g,me,id,dir){
    if(!enabled)return
    const tick=Math.floor(g.time*60)
    if(me.hit>0&&!last.get('confirmed')&&!g.range){
      // A confirmation cue without coordinates or health of a hidden enemy.
      play('cry'+((me.serial||0)%3),0,.47,.93,'cries')
    }
    last.set('confirmed',me.hit>0)
    function once(key,seq,fn){
      if(last.get(key)===seq)return
      last.set(key,seq);fn()
    }
    once('wind',Math.floor(g.time/3.15),()=>play('wind',0,.42,1,'ambience'))
    for(const q of g.players){
      if(!q.hp&&!q.seen)continue
      const {pan,gain}=locationMix(maps[id],{...me,yaw:dir},q)
      const cue=(key,amount=1,rate=1)=>play(key,pan,gain*amount,rate)
      if(q.swing>0)once('blade'+q.id,q.serial??Math.round((g.time+q.swing)*60),()=>cue('cloth',.92,1.65))
      if(q.flash>0)once('shot'+q.id,q.serial??Math.floor((g.time+q.flash)*10),()=>{
        if(gain>.38)duckUntil=ctx.currentTime+.42
        const id=q.weapon??2
        cue('gun'+id,[.91,.77,1,1.15,1.08][id],.974+Math.random()*.052)
        cue('case',.23)
      })
      if(q.moving&&(!q.y||q.y===q.floor)&&!q.crouch){
        const step=Math.floor(tick/21)
        once('foot'+q.id,step,()=>cue((id||Math.abs(q.x)>10?'metal':'step')+(step+q.id)%3,.39))
      }
      if(q.reload&&!last.get('mag'+q.id))cue('cloth',.54)
      if(!q.reload&&last.get('mag'+q.id)&&!q.swap&&q.ammo)cue('reload',.78)
      last.set('mag'+q.id,!!q.reload)
      if(q!==me&&q.hurt&&!last.get('hit'+q.id))cue('impact',.55)
      last.set('hit'+q.id,!!q.hurt)
    }
    for(const q of g.decoys||[]){
      const {pan,gain}=locationMix(maps[id],me,q)
      once('fake'+q.x+q.z,Math.floor(tick/22),()=>play('gun2',pan,gain))
    }
  }
  return {roster,hasAlias:name=>bank.aliases.has(name),frame,play,enable,music,wound,say,silenceCall,victory,
    matchMusic,menuMusic,preload,
    get speaking(){return call?.playback?.text},
    get previewing(){return !!call?.preview},
    reset(){silenceCall();last.clear();nextCry=duckUntil=0}
  }
}
