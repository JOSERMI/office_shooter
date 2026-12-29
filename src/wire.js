import {serialize} from './sim.js'

// Serialize only room-wide data once. Never include drops, personal
// data or transforms from the unfiltered snapshot in the shared part.
export function statePrefix(state,tick,match){
  const {departures,minutes,beacon,clouds,decoys,market,step,sudden,zone,reason,teams,sides,time,
    round,left,phase,score,winner,feed}=state
  return {
    head:serialize({type:'state',tick,match,step,time,round,left,phase}).slice(0,-1),
    shared:serialize({departures,minutes,beacon,clouds,decoys,market,sudden,zone,reason,teams,sides,score,winner,feed})
  }
}
// Compare serialized values, since the simulation mutates arrays in place.
// Cache only what was actually sent on this connection, after filtering.
export function encodeRows({head,shared},{observer,drops,pickups},{base,players},ack,cache={}){
  const visible=drops.length?serialize(drops):'[]'
  const meta=base!==null&&shared===cache.shared?'null':shared
  const items=base!==null&&visible===cache.visible?'':',"drops":'+visible
  // Each kind has a single spawn per side. Coordinates never change in a round.
  const mask=pickups?.reduce((bits,q)=>bits|(q.kind==='pill'?4:q.kind==='cola'?2:1),0)
  const supplies=mask===undefined||base!==null&&mask===cache.mask?'':',"pickups":'+serialize(pickups)
  cache.mask=mask
  cache.shared=shared
  cache.visible=visible
  return head+',"meta":'+meta+items+supplies+','+serialize({ack,observer,base,players}).slice(1)
}

// Only fields already authorized by perspective(). Each seat has its own
// baseline. Negative indices remove fields, including hidden enemy poses.
const fields=('id team name bot kills deaths points assists damage goals botKills x z yaw used blind weapon vest heat swap serial hp y vy vx vz crouch jumpHeld groundDelay ammo reserve reload pitch flash hit hurt moving balance spent receipt style glove paint uid off ping alive seen impact aim boostUntil pickup deathAt').split(' ')

export function stateWriter(seat=0){
  let previous,nextFull
  return state=>{
    const reset=!previous||state.match!==previous.match||
      state.round!==previous.round||state.players.length!==previous.players.length
    const full=reset||state.tick>=nextFull
    // First state is immediate. Spread periodic full refreshes across ten
    // seats instead of sending a room-sized burst every second.
    if(full)nextFull=state.tick+60-(reset?6*(seat%10):0)
    const players=state.players.map((p,i)=>{
      const before=full?null:previous.players[i]
      const row=[]
      for(let j=0;j<fields.length;j++){
        const key=fields[j],value=p[key]
        if(value===before?.[key])continue
        if(value===undefined)row.push(~j)
        else row.push(j,value)
      }
      return row.length?row:null
    })
    const packet={...state,base:full?null:previous.tick,players}
    previous=state
    return packet
  }
}

export function stateReader(){
  let previous,shared
  return packet=>{
    if(packet.type!=='state')return packet
    const {base,players,meta,...state}=packet
    if(base!==null&&(!previous||base!==previous.tick||state.match!==previous.match||
      state.round!==previous.round||players.length!==previous.players.length))return
    if(meta!==undefined){
      if(base===null&&(!meta||!state.drops))return
      if(meta===null&&!shared)return
      shared=meta??shared
      Object.assign(state,shared)
      state.drops??=previous.drops
      if(base!==null&&previous.pickups)state.pickups??=previous.pickups
    }
    state.players=players.map((row,i)=>{
      const player=base===null?{}:{...previous.players[i]}
      if(row)for(let j=0;j<row.length;){
        const k=row[j++]
        if(k<0)delete player[fields[~k]]
        else player[fields[k]]=row[j++]
      }
      return player
    })
    previous=state
    return state
  }
}
