import {stateReader} from '../src/wire.js'
import {WebSocket} from 'ws'
import {once} from 'node:events'
import {HELLO} from '../src/protocol.js'
import {lobby} from '../server.js'
export async function startHost(options={}){
  const server=lobby(options).listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='127.0.0.1:'+server.address().port
  return {server,base,origin:'http://'+base}
}
export async function connect(host,hello=HELLO) {
  const ws=new WebSocket('ws://'+host.base+'/play',{origin:host.origin})
  const queue=[],pending=[],read=stateReader()
  ws.on('message',raw=>{
    const message=read(JSON.parse(raw))
    if(!message)return
    ws.emit('packet',message)
    const i=pending.findIndex(p=>p.check(message))
    if(i>=0)pending.splice(i,1)[0].ok(message)
    else if(message.type!=='state')queue.push(message)
  })
  const next=(type,condition=()=>true)=>{
    const check=m=>m.type===type&&condition(m)
    const i=queue.findIndex(check)
    if(i>=0)return Promise.resolve(queue.splice(i,1)[0])
    return new Promise((resolve,reject)=>{
      const timeout=setTimeout(()=>reject(Error('Timeout '+type)),4000)
      pending.push({check,ok:m=>{clearTimeout(timeout);resolve(m)}})
    })
  }
  const send=(type,args={})=>ws.send(JSON.stringify({...args,type}))
  await once(ws,'open')
  send('hello',hello)
  const welcome=await next('welcome')
  return {ws,send,next,welcome}
}
// The first one in creates the room. With settings, it is ready to launch
// under those rules when this resolves.
export async function enter(host,name,settings,extra={}){
  const c=await connect(host)
  c.send('enter',{name,...extra})
  c.seat=await c.next('seat')
  if(settings){
    c.send('settings',{settings})
    c.room=await c.next('room',r=>Object.entries(settings).every(([key,value])=>
      ['allowVoice','beacon'].includes(key)||JSON.stringify(r[key])===JSON.stringify(value)))
  }
  return c
}
