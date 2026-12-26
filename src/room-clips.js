// Only the active roster may supply audio. A late download from a former
// occupant must not replace a new player's recording.
export function roomClips(bank){
  const waiting=new Map()
  bank.aliases=new Map()
  return (members,ctx)=>{
    const wanted=new Map(members.filter(m=>['mp3','wav'].includes(m.nameAudio)&&/^[\w-]{12}$/.test(m.uid))
      .map(m=>[m.name,'/v4/alias/'+m.uid+'.'+m.nameAudio]))
    for(const [name,task] of waiting){
      if(wanted.get(name)===task.url)continue
      task.controller.abort()
      waiting.delete(name)
      bank.aliases.delete(name)
    }
    if(!ctx)return
    for(const [name,url] of wanted){
      if(waiting.has(name))continue
      const controller=new AbortController()
      const task={url,controller}
      waiting.set(name,task)
      fetch(url,{signal:controller.signal,redirect:'error',priority:'low'}).then(async r=>{
        if(!r.ok)throw Error('Alias no disponible')
        const data=await r.arrayBuffer()
        const clip=await ctx.decodeAudioData(data)
        if(waiting.get(name)===task)bank.aliases.set(name,clip)
      }).catch(()=>{if(waiting.get(name)===task)waiting.delete(name)})
    }
  }
}
