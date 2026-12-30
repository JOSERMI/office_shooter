import {scoreboard} from './board.js'
import {maps} from './maps.js'

export function verdict(g,id){
  if(g.winner<0)return 'Empate'
  return g.players[id].team===g.winner?'Victoria':'Derrota'
}

// next() tells how long until a LAN match follows by itself. Practice has none.
export function outcome(onOpen,replay,exit,next=()=>undefined){
  const $=id=>document.getElementById(id)
  const dialog=$('outcome')
  let timer,ticker,pending=false
  function close(){
    clearTimeout(timer);clearInterval(ticker);pending=false
    dialog.close()
  }
  function stats(){
    clearTimeout(timer)
    $('verdict').hidden=true
    $('summary').hidden=false
    dialog.setAttribute('aria-labelledby','resultName')
    $($('again').hidden?'backAfter':'again').focus({preventScroll:true})
  }
  function countdown(){
    const wait=next(),label=$('nextRound')
    label.hidden=wait===undefined
    label.textContent=wait==null?'':wait?'La próxima partida arranca en '+wait+' s':'Arranca la próxima partida…'
  }
  $('verdict').onclick=stats
  dialog.oncancel=e=>{
    e.preventDefault()
    if(!$('verdict').hidden)stats()
    else $('backAfter').focus()
  }
  $('again').onclick=()=>{close();replay()}
  $('backAfter').onclick=()=>{close();exit()}
  function show(g,id,map,lan){
    if(pending)return
    pending=true
    const label=verdict(g,id),score=g.score.join('  –  ')
    const mode=maps[map].name+'   /   '+(g.minutes?'Deathmatch · '+g.minutes+' min':g.beacon?'Rondas · Baliza':'Rondas')
    // Allow the final hit and camera fall to land first. Keep the last
    // frame behind the modal, with no live input or automatic rematch.
    timer=setTimeout(()=>{
      onOpen(label)
      $('verdict').hidden=false
      $('summary').hidden=true
      dialog.dataset.result=label
      dialog.setAttribute('aria-labelledby','outcomeTitle')
      $('outcomeTitle').textContent=$('resultName').textContent=label
      $('resultScore').textContent=score
      $('resultMode').textContent=$('finalMode').textContent=mode
      const [a,total,b]=$('finalScore').children
      a.textContent=g.teams[0];b.textContent=g.teams[1];total.textContent=score
      $('backAfter').textContent=lan?'Equipos, vestuario y ranking':'Menú principal'
      $('again').hidden=lan
      countdown()
      if(lan)ticker=setInterval(countdown,250)
      scoreboard($('finalStats'),g,id)
      dialog.showModal()
      timer=setTimeout(stats,2900)
    },1050)
  }
  return {show,close,get showing(){return pending}}
}
