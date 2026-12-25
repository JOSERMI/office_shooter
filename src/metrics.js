const encoder=new TextEncoder()
export class Traffic {
  bytes=0
  gaps=[]
  times=[]
  record(raw,m,now){
    this.start??=now
    this.bytes+=encoder.encode(raw).length
    if(m.type==='pong'){
      this.times.push(Math.max(0,now-m.at))
      if(this.times.length>20)this.times.shift()
    }
    if(m.type==='state'){
      if(this.last&&m.phase==='live'&&this.last.phase==='live'&&this.last.round===m.round)
        this.gaps.push(Math.abs((now-this.last.at)-(m.tick-this.last.tick)*1000/60))
      this.last={phase:m.phase,round:m.round,tick:m.tick,at:now}
    }
    const duration=now-this.start
    if(duration<1000)return
    const sorted=[...this.times].sort((a,b)=>a-b)
    const p95=sorted[Math.ceil(sorted.length*.95)-1]
    const values={down:this.bytes/duration,rtt:p95,jitter:this.gaps.length?this.gaps.reduce((a,b)=>a+b,0)/this.gaps.length:0}
    this.start=now;this.bytes=0;this.gaps=[]
    return values
  }
}
