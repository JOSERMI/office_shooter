// Match monotonic intervals by simulation tick. Clock offsets between
// browser and server do not affect either measurement.
import {distribution} from './report.js'
export function timing(sent,received,pauses){
  const byTick=new Map(sent.map(s=>[s.tick,s]))
  const gaps=[]
  for(let i=1;i<received.length;i++){
    const before=received[i-1],now=received[i]
    const a=byTick.get(before.tick),b=byTick.get(now.tick)
    if(!a||!b)continue
    const publication=b.at-a.at,delivery=now.at-before.at
    const overlap=pauses.reduce((sum,[start,end])=>sum+Math.max(0,Math.min(end,b.epoch)-Math.max(start,a.epoch)),0)
    gaps.push({tick:b.tick,steps:b.tick-a.tick,sendMS:+publication.toFixed(2),receiveMS:+delivery.toFixed(2),
      differenceMS:+(delivery-publication).toFixed(2),hostPauseOverlapMS:overlap})
  }
  const stats=key=>distribution(gaps.map(r=>r[key]))
  const top=gaps.slice().sort((a,b)=>b.receiveMS-a.receiveMS).slice(0,5)
  return {published:sent.length,received:received.length,matched:gaps.length,sendMS:stats('sendMS'),receiveMS:stats('receiveMS'),
    over100:gaps.filter(g=>g.receiveMS>100).length,top}
}
