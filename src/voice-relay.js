import {randomUUID} from 'node:crypto'
import {localCandidate,audioDescription} from './voice-signal.js'

function eligible(r,x){
  return x.peer&&x.voice&&!x.late&&(r.waiting||r.game.players[x.id].hp>0)
}

export function voiceRoom(room,send){
  // The server authorizes pairs. Only the browsers handle audio.
  const deliver=(x,data)=>send(x.peer?.ws,data)
  let roster=''
  function sync(){
    const people=[...room.members.values()].filter(x=>x.voice&&x.peer)
    const online=people.filter(x=>eligible(room,x))
    const key=people.map(x=>x.voice+(online.includes(x)?'+':'-')).join()
    if(key===roster)return
    roster=key
    for(const x of people){
      const peers=online.includes(x)?online.filter(y=>y!==x&&room.team(y.id)===room.team(x.id)):[]
      deliver(x,{type:'voicePeers',self:x.voice,peers:peers.map(y=>({key:y.voice,uid:y.uid,name:y.name}))})
    }
  }
  function receive(s,m){
    if(m.type==='voiceJoin'){
      if(m.enabled===true&&m.seat===s.id){
        if(!s.voice)s.voice=randomUUID()
      }else s.voice=null
      sync()
      return
    }
    if(!eligible(room,s)||m.self!==s.voice||typeof m.to!=='string')return
    const peer=[...room.members.values()].find(x=>x.voice===m.to)
    if(!peer||peer===s||room.team(s.id)!==room.team(peer.id)||!eligible(room,peer))return
    const {kind,value}=m
    if(kind==='talk'){
      if(typeof value!=='boolean'||value&&(room.game?.phase!=='live'||room.paused))return
    }else if(kind==='ice'){
      if(!localCandidate(value))return
    }else if(!['offer','answer'].includes(kind)||!audioDescription(value))return
    deliver(peer,{type:'voiceSignal',from:s.voice,to:peer.voice,kind,value})
  }
  return {sync,receive}
}
