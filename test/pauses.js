// Record stalls with a common epoch across the two Node processes.
// Keep raw intervals. They can overlap a network gap without proving its cause.
export function tracePauses(){
  const events=[]
  let last=Date.now()
  const timer=setInterval(()=>{
    const now=Date.now()
    if(now-last>25)events.push([last,now])
    last=now
  },5)
  timer.unref()
  return ()=>{clearInterval(timer);return events}
}
