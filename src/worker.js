import {receiver} from './receiver.js'
let handle
self.onmessage=({data})=>{
  if(!handle){
    handle=receiver(data.url,message=>{
      self.postMessage(message)
      if(message.type==='closed')self.close()
    })
  }else handle(data)
}
