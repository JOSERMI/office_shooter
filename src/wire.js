import {serialize} from './sim.js'

// Serialize only room-wide data once. Never include drops, personal
// data or transforms from the unfiltered snapshot in the shared part.
export function statePrefix(state,tick,match){
  const {beacon,clouds,decoys,market,step,sudden,zone,reason,teams,sides,time,
    round,left,phase,score,winner,feed}=state
  return serialize({type:'state',tick,match,beacon,clouds,decoys,market,step,sudden,
    zone,reason,teams,sides,time,round,left,phase,score,winner,feed}).slice(0,-1)+','
}
export function encodeRows(prefix,{observer,drops},{base,players},ack){
  const privatePart=serialize({ack,observer,drops,base,players})
  return prefix+privatePart.slice(1)
}

// Only fields already authorized by perspective(). Each seat has its own
// baseline. Negative indices remove fields, including hidden enemy poses.
const fields=('id team name bot kills deaths points assists damage goals botKills x z yaw used blind weapon vest heat swap serial hp y vy vx vz crouch jumpHeld groundDelay ammo reserve reload pitch flash hit hurt moving balance spent receipt style glove paint uid off ping alive seen impact aim').split(' ')

export function stateWriter(){
  let previous,lastFull
  return state=>{
    const full=!previous||state.tick-lastFull>=60||state.match!==previous.match||
      state.round!==previous.round||state.players.length!==previous.players.length
    if(full)lastFull=state.tick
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
  let previous
  return packet=>{
    if(packet.type!=='state')return packet
    const {base,players,...state}=packet
    if(base!==null&&(!previous||base!==previous.tick||state.match!==previous.match||
      state.round!==previous.round||players.length!==previous.players.length))return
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
