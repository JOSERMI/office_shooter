import {segments} from './recordings.js'
import {line,partsFor} from './report.js'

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

// Choose the complete recording at playback time. An alias can finish
// downloading during the countdown or between two announcements.
export function playReport(ctx,bank,gain,cue,onEnd){
  const recordings=Object.create(bank)
  const parts=cue.parts.map((part,i)=>{
    const clip=part.name&&bank.aliases?.get(part.name)
    if(!clip)return part
    const key='alias:'+i
    recordings[key]=clip
    return key
  })
  const keys=partsFor({parts})
  if(!keys)cue=line(cue.fallback||(cue.parts.length===2?cue.key:'friend'))
  const source=ctx.createBufferSource()
  source.buffer=join(ctx,recordings,keys||cue.parts)
  source.connect(gain)
  source.onended=onEnd
  source.start()
  function stop(){
    source.onended=null
    source.stop()
  }
  return {stop,text:cue.text}
}
