import {Traffic} from './metrics.js'
import {stateReader} from './wire.js'

// Always decode every delta. Only the presentation of superseded states
// from the same phase can be skipped while the recipient is drawing.
export function mailbox(post){
  let outstanding=0,latest
  function emit(event){
    if(event.data.type==='state')outstanding++
    post(event)
  }
  function flush(){
    if(!latest)return
    const e=latest
    latest=null
    emit(e)
  }
  return {
    accept(event){
      const m=event.data,last=latest?.data
      if(m.type==='state'&&outstanding){
        if(last&&['phase','round','match','observer'].some(k=>last[k]!==m[k]))flush()
        latest=event
      }else{
        if(m.type!=='pong')flush()
        emit(event)
      }
    },
    consumed(){
      if(outstanding)outstanding--
      if(!outstanding)flush()
    }
  }
}

// Run on a dedicated thread in LAN and in the page on restricted browsers.
export function receiver(url,post){
  const socket=new WebSocket(url)
  const traffic=new Traffic(),read=stateReader(),out=mailbox(post)
  let seen=Date.now(),ping,lastPulse=0
  function pulse(){
    if(socket.readyState!==1)return
    if(Date.now()-seen>5800){socket.close();return}
    lastPulse=Date.now()
    socket.send(JSON.stringify({type:'ping',at:performance.now(),rtt:ping}))
  }
  // The page normally schedules the beats. Keep the connection alive
  // independently of rendering when its event loop stalls for seconds.
  const guard=setInterval(()=>{if(Date.now()-lastPulse>2100)pulse()},750)
  socket.onopen=()=>{lastPulse=Date.now();post({type:'open'})}
  socket.onmessage=e=>{
    const now=performance.now()
    seen=Date.now()
    const data=read(JSON.parse(e.data))
    if(!data)return
    if(data.type==='pong')ping=Math.max(0,Math.round(now-data.at))
    const stats=traffic.record(e.data,data,now)
    if(stats)post({type:'stats',stats})
    out.accept({type:'packet',data,ping,received:performance.timeOrigin+now})
  }
  socket.onclose=e=>{
    clearInterval(guard)
    post({type:'closed',code:e.code,reason:e.reason})
  }
  return ({type,raw})=>{
    if(type==='consume')out.consumed()
    if(type==='close'){clearInterval(guard);socket.close()}
    if(type==='beat')pulse()
    if(type==='send'&&socket.readyState===1&&socket.bufferedAmount<8192)socket.send(raw)
  }
}
