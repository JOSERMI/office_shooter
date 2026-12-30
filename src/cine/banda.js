import {S,shotsFired} from './guion.js'

// Sonido de la intro: muestras del juego y efectos sintetizados. Sólo arranca
// si el navegador ya permitió audio con un gesto de la persona.
let bank
function samples(){
  return bank??=new Promise(resolve=>{
    if(window.TurnoAudio)return resolve(window.TurnoAudio.samples)
    const src=document.documentElement.dataset.audio
    if(!src)return resolve({})
    const script=document.createElement('script')
    script.src=src
    script.onload=()=>resolve(window.TurnoAudio.samples)
    script.onerror=()=>{script.remove();bank=null;resolve({})}
    document.head.append(script)
  })
}
export function soundtrack(volume=.8){
  let ctx,master,noise,clips={},last=null,on=false
  async function start(){
    if(on)return
    ctx??=new AudioContext()
    await ctx.resume()
    master??=ctx.createGain()
    const limit=ctx.createDynamicsCompressor()
    master.gain.value=volume
    master.connect(limit).connect(ctx.destination)
    noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
    const d=noise.getChannelData(0)
    for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1
    on=true
    const data=await samples()
    await Promise.all(['gun1','metal0','metal1','metal2','impact','cry0','case','step0','step1','cloth','music'].map(async k=>{
      if(!data[k])return
      const raw=Uint8Array.from(atob(data[k].split(',')[1]),c=>c.charCodeAt(0))
      try{clips[k]=await ctx.decodeAudioData(raw.buffer)}catch{}
    }))
  }
  function clip(name,gain=1,rate=1,pan=0,delay=0){
    if(!clips[name])return
    const src=ctx.createBufferSource(),g=ctx.createGain(),p=ctx.createStereoPanner()
    src.buffer=clips[name];src.playbackRate.value=rate;g.gain.value=gain;p.pan.value=pan
    src.connect(g).connect(p).connect(master)
    src.start(ctx.currentTime+delay)
  }
  function wind(time,{from,to,gain,q=1,type='bandpass',attack=.02}){
    const src=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=ctx.createGain(),t=ctx.currentTime
    src.buffer=noise;f.type=type;f.Q.value=q
    f.frequency.setValueAtTime(from,t);f.frequency.exponentialRampToValueAtTime(to,t+time)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+time)
    src.connect(f).connect(g).connect(master);src.start(t,Math.random());src.stop(t+time)
  }
  function tone(time,{from,to,gain,type='sine',attack=.01}){
    const o=ctx.createOscillator(),g=ctx.createGain(),t=ctx.currentTime
    o.type=type;o.frequency.setValueAtTime(from,t);o.frequency.exponentialRampToValueAtTime(to,t+time)
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(gain,t+attack);g.gain.exponentialRampToValueAtTime(.0001,t+time)
    o.connect(g).connect(master);o.start(t);o.stop(t+time)
  }
  const events=[
    [.1,()=>wind(3.4,{from:220,to:420,gain:.09,attack:1})],
    [S.misil+.2,()=>{tone(3,{from:1500,to:330,gain:.1,attack:1.2});wind(3,{from:500,to:2400,gain:.32,q:.7,attack:2.4})}],
    [S.impacto,()=>{tone(1.9,{from:95,to:24,gain:.95});wind(3.2,{from:3800,to:70,gain:1,type:'lowpass',q:.4});wind(.25,{from:6000,to:900,gain:.7,type:'highpass'});clip('impact',1,.5)}],
    ...[0,1,2,3,4,5,6].map(i=>[S.impacto+.35+i*.27,()=>clip('metal'+i%3,.5,.6+.13*i,(i%3-1)*.6)]),
    [S.bajada,()=>wind(2.6,{from:300,to:1500,gain:.35,q:.6,attack:1.8})],
    [8.5,()=>{clip('metal2',.9,.55);clip('impact',.8,.6);wind(1.1,{from:7000,to:1800,gain:.3,type:'highpass'})}],
    [S.tickets,()=>{for(let i=0;i<5;i++)setTimeout(()=>tone(.1,{from:150+30*(i%3),to:105,gain:.2,type:'sawtooth'}),i*140)}],
    [S.saca,()=>clip('cloth',.9)],[S.plomo-.1,()=>clip('metal1',.7,1.5)],
    [S.plomo+.02,()=>{for(let i=0;i<4;i++)setTimeout(()=>tone(.13,{from:210+40*(i%2),to:130,gain:.26,type:'sawtooth'}),i*120)}],
    ...shotsFired.flatMap((t,i)=>[[t,()=>clip('gun1',.75,.94+.04*(i%4),.15)],[t+.3,()=>clip('case',.22,1+.1*(i%3),.3)]]),
    [S.huida+.55,()=>clip('cry0',.9,1.12,-.3)],
    [S.congela-.12,()=>{tone(1.7,{from:220,to:36,gain:.7});wind(1.4,{from:2600,to:90,gain:.4,type:'lowpass'})}]
  ].sort((a,b)=>a[0]-b[0])
  return {
    start,
    // Dispara lo que quedó entre el cuadro anterior y este. Un salto no suena.
    at(s){
      const before=last
      last=s
      if(!on||before===null||s<before||s-before>.5)return
      for(const [t,play] of events)if(t>before&&t<=s)play()
    },
    stop(){on=false;last=null;master?.disconnect();ctx?.close();ctx=null;master=null;clips={}},
    get on(){return on}
  }
}
