// Load the local sound bank only after explicit activation. Using a classic
// script also keeps practice functional when launched without an HTTP server.
let audio
function samples(){
  return audio??=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=document.documentElement.dataset.audio
    script.onload=()=>resolve(window.TurnoAudio.samples)
    script.onerror=()=>{audio=null;script.remove();reject(Error('No se pudo cargar el banco de audio local'))}
    document.head.append(script)
  })
}
import {locationMix} from './spatial.js'
import {maps} from './maps.js'
export function mixer(prefs){
  const bank={},active=new Map(),last=new Map()
  let ctx,output,enabled=false
  async function enable(on){
    enabled=on
    if(!on){for(const node of active.keys())node.stop();active.clear();return}
    if(!ctx){
      ctx=new AudioContext()
      output=ctx.createDynamicsCompressor()
      output.threshold.value=-22;output.ratio.value=8;output.connect(ctx.destination)
    }
    await ctx.resume()
    await Promise.all(Object.entries(await samples()).map(async([key,src])=>{
      if(!bank[key])bank[key]=await ctx.decodeAudioData(Uint8Array.from(atob(src.split(',')[1]),c=>c.charCodeAt(0)).buffer)
    }))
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
    function once(key,seq,fn){
      if(last.get(key)===seq)return
      last.set(key,seq);fn()
    }
    once('wind',Math.floor(g.time/3.15),()=>play('wind',0,.42,1,'ambience'))
    for(const q of g.players){
      if(!q.hp&&!q.seen)continue
      const {pan,gain}=locationMix(maps[id],{...me,yaw:dir},q)
      const cue=(key,amount=1,rate=1)=>play(key,pan,gain*amount,rate)
      if(q.flash>0)once('shot'+q.id,q.serial??Math.floor((g.time+q.flash)*10),()=>{
        cue('shot',1,[1.28,1.15,1,.75,.6][q.weapon??2]);cue('case',.23)
      })
      if(q.moving&&!q.y&&!q.crouch){
        const step=Math.floor(tick/21)
        once('foot'+q.id,step,()=>cue((id||Math.abs(q.x)>10?'metal':'step')+(step+q.id)%3,.39))
      }
      if(q.reload&&!last.get('mag'+q.id))cue('cloth',.54)
      if(!q.reload&&last.get('mag'+q.id)&&!q.swap&&q.ammo)cue('reload',.78)
      last.set('mag'+q.id,!!q.reload)
      if(q.hurt&&!last.get('hit'+q.id))cue('impact',.55)
      last.set('hit'+q.id,!!q.hurt)
    }
    for(const q of g.decoys||[]){
      const {pan,gain}=locationMix(maps[id],me,q)
      once('fake'+q.x+q.z,Math.floor(tick/22),()=>play('shot',pan,gain))
    }
  }
  return {frame,play,enable,reset:()=>last.clear()}
}
