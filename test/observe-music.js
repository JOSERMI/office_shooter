// Observe the shipped mixer without reading or recording audio samples.
export function observeMusic(page){
  return page.addInitScript(()=>{
    const menu=new Set(),players=[]
    const proto=AudioBufferSourceNode.prototype
    const start=proto.start,stop=proto.stop,play=HTMLMediaElement.prototype.play
    proto.start=function(...args){
      if(this.loop)menu.add(this)
      return start.apply(this,args)
    }
    proto.stop=function(...args){
      menu.delete(this)
      return stop.apply(this,args)
    }
    HTMLMediaElement.prototype.play=function(...args){
      if(this.loop)players.push(this)
      return play.apply(this,args)
    }
    window.scoreMusic=()=>({
      menu:menu.size,
      active:players.filter(p=>!p.paused&&p.currentTime>0).map(p=>p.src.split('/').pop()),
      started:players.length
    })
  })
}

export async function playingTrack(page){
  await page.waitForFunction(()=>{
    const {menu,active}=scoreMusic()
    return menu===0&&active.length===1
  },null,{timeout:9000})
  return page.evaluate(()=>scoreMusic().active[0])
}
