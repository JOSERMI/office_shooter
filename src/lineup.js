import {outfit} from './skin.js'
import {Game} from './sim.js'

// Sample the latest lobby selection after map textures have loaded. Copy
// cosmetic fields only into a disposable game, never into live state.
export function spawnPreview(map,initial,roster){
  const game=new Game(map,711,false,false,Math.max(3,roster?.size??5))
  const local=roster?.local??0
  Object.assign(game.players[local],outfit(initial))
  for(const member of roster?.members??[]){
    const p=game.players[member.id]
    if(p&&p.team===game.players[local].team)Object.assign(p,outfit(member.skin))
  }
  return {game,local}
}

// Only warm shared templates. Keep live actors, visibility and animation
// state private to the match. A new roster replaces any outstanding work.
export function lineup(ready,build,active,schedule=requestAnimationFrame){
  const done=new Set(),queue=new Map()
  let running=false
  async function drain(){
    running=true
    try{
      await ready
      while(queue.size){
        await new Promise(schedule)
        if(active()||!queue.size)break
        const [key,job]=queue.entries().next().value
        queue.delete(key)
        try{
          build(...job)
          done.add(key)
        }catch(err){console.warn('Preparación de vestuario',err)}
      }
    }finally{
      running=false
      queue.clear()
    }
  }
  return (members,stride,local)=>{
    queue.clear()
    if(!members)return
    for(const {id,skin} of members){
      if(id===local||!skin)continue
      const team=Math.floor(id/stride)
      for(const near of [false,true]){
        const key=[team,skin.style,skin.glove,skin.paint,+near].join('/')
        if(!done.has(key))queue.set(key,[team,skin,near])
      }
    }
    if(!running&&queue.size)drain()
  }
}
