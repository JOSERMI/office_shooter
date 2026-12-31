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
      // The menu keeps one player and resumes it. Count it once.
      if(this.loop&&!players.some(p=>p.player===this))players.push({player:this,name:decodeURIComponent(this.src.split('/').pop())})
      return play.apply(this,args)
    }
    window.scoreMusic=()=>{
      const playing=players.filter(({player})=>!player.paused&&player.currentTime>0)
      const isMenu=({name})=>name===window.TicketsMenuTrack
      const current=playing.filter(isMenu)
      return {
        menu:menu.size+current.length,
        menuFile:current[0]?.name||'',
        active:playing.filter(p=>!isMenu(p)).map(p=>p.name),
        started:players.filter(p=>!isMenu(p)).length
      }
    }
  })
}

export async function playingMenu(page){
  await page.waitForFunction(()=>{
    const {menu,menuFile,active}=scoreMusic()
    return menu===1&&menuFile===(window.TicketsMenuTrack||'')&&!active.length
  },null,{timeout:12000})
}

export async function playingTrack(page){
  await page.waitForFunction(()=>{
    const {menu,active}=scoreMusic()
    return menu===0&&active.length===1
  },null,{timeout:9000})
  return page.evaluate(()=>scoreMusic().active[0])
}
