import {weapons} from './arsenal.js'
import {linkFor,captions} from './report.js'

const verbs=['mató a','liquidó a','hizo puré a','mandó a ver al Barbudo a','reventó a','le dio fin a']
const runs=['','','¡Doble baja!','¡Triplete!','¡Cuatro al hilo!','¡Se bajó a los cinco!']

// Use the same round and ordinal on every client, even after a reconnect.
export function bulletin([from,to,team,time,head,weapon,n=1,chain=1,wipe=false],round){
  const spoken=chain===1&&(n===1?wipe:!wipe)
  const verb=spoken?captions[linkFor(round,n)]:verbs[(round+n-2)%verbs.length]
  const title=runs[chain]||(n===1?'Primera baja':wipe?'¡Los barrieron!':'')
  return {from,to,team,time,verb,title,detail:weapons[weapon].name+(head?' · A la cabeza':'')+
    (wipe&&title!=='¡Los barrieron!'?' · Equipo eliminado':'')}
}

export function notices(feed,medal,colors){
  let previous='',source
  function part(tag,text,team){
    const node=document.createElement(tag)
    node.textContent=text
    if(team!=null)node.style.color=colors[team]
    return node
  }
  return g=>{
    const visible=g.feed.filter(f=>g.time-f[3]<5)
    const top=visible.find(f=>g.time-f[3]<2.15&&bulletin(f,g.round).title)
    const key=[g.match,g.round,visible[0]?.[6],visible.length,top?.[6],g.phase].join('/')
    if(key===previous&&(!visible.length||source===visible[0][0]))return
    source=visible[0]?.[0]
    previous=key
    feed.replaceChildren(...visible.map(f=>{
      const b=bulletin(f,g.round),line=document.createElement('div')
      line.style.borderRightColor=colors[b.team]
      line.append(part('b',b.from,b.team),' '+b.verb+' ',part('b',b.to,1-b.team),
        part('small',b.detail+(b.title?'   /   '+b.title:'')))
      return line
    }))
    medal.replaceChildren()
    if(top&&g.phase==='live'){
      const b=bulletin(top,g.round)
      medal.style.setProperty('--team',colors[b.team])
      medal.append(part('strong',b.title),part('span',b.from))
    }
  }
}
