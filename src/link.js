import {receiver} from './receiver.js'

// Skip the worker on browsers where local policy disallows it. Do not open
// another socket when an established connection fails: resume via the lobby.
export function link(url,notify){
  let worker,local,opened=false,closed=false
  const mode=document.documentElement.dataset
  function emit(e){
    if(e.type==='closed'){
      closed=true
      worker?.terminate()
    }
    if(e.type==='open')opened=true
    notify(e)
  }
  function fallback(){
    worker?.terminate()
    worker=null
    if(closed)return
    if(opened)return emit({type:'closed',code:1006})
    mode.transport='page'
    local=receiver(url,emit)
  }
  try{
    worker=new Worker(mode.netScript)
    mode.transport='worker'
    worker.onmessage=e=>emit(e.data)
    worker.onerror=e=>{e.preventDefault();fallback()}
    worker.postMessage({url})
  }catch{fallback()}
  return command=>{
    if(closed)return
    if(worker)worker.postMessage(command)
    else local(command)
    if(command.type==='close')closed=true
  }
}
