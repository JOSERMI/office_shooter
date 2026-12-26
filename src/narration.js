import {segments} from './recordings.js'
import {line,localVoice,partsFor} from './report.js'

export function installedVoice(){
  try{
    if(typeof SpeechSynthesisUtterance==='function')return localVoice(speechSynthesis.getVoices())
  }catch{}
}

// Render a run of recordings as a single mono buffer. The joins stay
// sample-accurate even while a frame or a network packet is late.
function join(ctx,bank,keys){
  if(keys.length===1&&bank[keys[0]])return bank[keys[0]]
  const rate=ctx.sampleRate
  let offset=0
  const clips=keys.map((key,i)=>{
    const cut=segments.get(key)
    const src=bank[cut?.bank||key].getChannelData(0)
    const start=cut?Math.round(cut.start*rate):0
    const data=cut?src.subarray(start,start+Math.round(cut.duration*rate)):src
    if(i)offset+=Math.round(rate*(cut?.bank==='codes' ? .005 : .035))
    const at=offset
    offset+=data.length
    return {data,at}
  })
  const buffer=ctx.createBuffer(1,offset,rate)
  for(const {data,at} of clips)buffer.copyToChannel(data,0,at)
  return buffer
}

// Use only local Spanish voices for an unknown alias, never the system
// default. The offline alphabet remains available on machines without one.
export function playReport(ctx,bank,gain,cue,onEnd){
  // Snapshot the selected clips before starting a multi-part announcement.
  // A player may leave while a local fallback is speaking the first name.
  const recordings=Object.create(bank)
  const parts=cue.parts.map((part,i)=>{
    const clip=part.name&&bank.aliases?.get(part.name)
    if(!clip)return part
    const key='alias:'+i
    recordings[key]=clip
    return key
  })
  let queue=partsFor({parts},parts.some(p=>p.speech)?installedVoice():null)
  if(!queue){
    cue=line(cue.fallback||'friend')
    queue=cue.parts.slice()
  }
  let source,utterance,timer,closed=false
  function stop(){
    if(closed)return
    closed=true
    clearTimeout(timer)
    if(source){source.onended=null;source.stop()}
    if(utterance){
      utterance.onend=utterance.onerror=null
      speechSynthesis.cancel()
    }
  }
  function pronounce(part){
    const u=new SpeechSynthesisUtterance(part.text)
    utterance=u
    u.lang=part.voice.lang
    u.voice=part.voice
    u.volume=Math.min(1,gain.gain.value)
    u.rate=1.16
    function done(failed){
      if(closed||utterance!==u)return
      clearTimeout(timer)
      u.onend=u.onerror=null
      utterance=null
      if(failed){
        speechSynthesis.cancel()
        if(!part.backup.length){stop();onEnd();return}
        queue.unshift(...part.backup)
      }
      timer=setTimeout(advance,35)
    }
    u.onend=()=>done(false)
    u.onerror=()=>done(true)
    timer=setTimeout(()=>done(true),3500)
    try{speechSynthesis.speak(u)}catch{done(true)}
  }
  function advance(){
    if(closed)return
    if(!queue.length){closed=true;onEnd();return}
    if(typeof queue[0]!=='string'){pronounce(queue.shift());return}
    const keys=[]
    while(typeof queue[0]==='string')keys.push(queue.shift())
    source=ctx.createBufferSource()
    source.buffer=join(ctx,recordings,keys)
    source.connect(gain)
    source.onended=()=>{source=null;advance()}
    source.start()
  }
  advance()
  return {stop,text:cue.text}
}
