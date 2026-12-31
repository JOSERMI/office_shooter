import {portrait} from './closet.js'
import {styles} from './skin.js'
import {maps} from './maps.js'
import {lineupSeconds,readySeconds} from './sim.js'

function text(tag,value){
  const node=document.createElement(tag)
  node.textContent=value
  return node
}

// Rival skins come from the public lobby, not the filtered combat snapshot.
function squad(name,players,id,members){
  const side=document.createElement('section')
  const title=text('h2',name)
  if(name.length>11)title.className='long'
  side.append(title)
  side.dataset.size=players.length
  for(const p of players){
    const style=p.style??members?.find(m=>m.id===p.id)?.skin.style??0
    const row=document.createElement('div')
    const alias=text('b',p.name)
    if(p.name.length>11)alias.className='long'
    const label=text('span','')
    label.append(alias,text('small',styles[style].name))
    row.append(portrait(style),label)
    if(p.id===id||p.bot)row.append(text('em',p.bot?'BOT':'VOS'))
    if(p.id===id)row.className='local'
    side.append(row)
  }
  return side
}

export function intro(thumbnails,prefs){
  const $=id=>document.getElementById(id)
  const versus=$('versus'),leader=$('leader'),count=$('count'),go=$('go')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let frame=-1
  function reset(){
    versus.hidden=leader.hidden=go.hidden=true
    frame=-1
  }
  // Advance the film by authoritative match time, including pauses and late packets.
  function update(g,id,map,members){
    if(g.round!==1||g.range||g.observer||g.phase!=='ready'){
      if(frame<0&&versus.hidden)return
      if(frame>=0&&g.round===1&&g.phase==='live'&&!g.observer&&g.step<33){
        if(go.hidden){
          leader.hidden=true
          go.hidden=false
        }
      }else reset()
      return
    }
    if(g.left<=3){
      versus.hidden=true
      const n=Math.max(1,Math.ceil(g.left))
      const next=Math.min(71,Math.floor((3-g.left)*24))
      if(next===frame)return
      frame=next
      if(leader.hidden){
        leader.hidden=false
        const still=reduced.matches||prefs.motion===0
        leader.classList.toggle('still',still)
        go.classList.toggle('still',still)
      }
      if(count.textContent!==String(n))count.textContent=String(n)
      if(!leader.classList.contains('still'))leader.style.setProperty('--sweep',(frame%24)*15+'deg')
      return
    }
    const remaining=g.left-readySeconds
    if(remaining<=0){versus.hidden=true;return}
    if(versus.hidden){
      const teams=g.teams.map((name,t)=>squad(name,g.players.filter(p=>!p.off&&p.team===t),id,members))
      $('sides').replaceChildren(teams[0],text('strong','VS'),teams[1])
      $('venue').textContent=maps[map].name
      $('venueArt').src=thumbnails[map]
      const mode=g.minutes?'Deathmatch · '+g.minutes+' min':g.beacon?'Rondas · Baliza':'Rondas'
      $('format').textContent=mode+'   /   '+teams.map(t=>t.dataset.size).join(' VS ')
      versus.hidden=false
    }
    $('loadingNames').hidden=!members?.some(m=>m.nameAudio==='pending')
    $('loadBar').style.transform='scaleX('+Math.max(0,1-remaining/lineupSeconds)+')'
  }
  return {update,reset}
}
