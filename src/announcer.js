// Same authoritative feed in practice and LAN. Aliases remain text only.
const ours=['','','double','triple','four','five']
const theirs=['','','doubleAgainst','tripleAgainst','fourAgainst','fiveAgainst']
const personal=['down','finish','smash','barbudo']

export function chooseCall(row,me,round,observer=false){
  const [from,to,team,,head,,number,chain,wipe]=row
  const ally=team===me.team
  const mine=ally&&!observer&&from===me.name
  if(chain>=2&&chain<=5){
    const key=mine&&chain===5?'perfect':(ally?ours:theirs)[chain]
    return {key,priority:10+chain}
  }
  if(number===1)return {key:'first',priority:9}
  if(wipe)return {key:ally?'sweep':'defeat',priority:10}
  if(!observer&&!ally&&to===me.name)return {key:'death',priority:6}
  if(mine)return {key:head?'head':personal[(round+number)%personal.length],priority:5}
  return {key:ally?'friend':'loss',priority:1}
}

// Group simultaneous kills and retain only the most important follow-up
// while a line is playing. Expiry uses wall time as the server can pause.
export class Announcer {
  constructor(){this.reset()}
  reset(){
    this.round=null
    this.seen=0
    this.pending=null
  }
  read(g,me,now,enabled,highlights){
    const latest=g.feed[0]?.[6]||0
    if(this.round!==g.round||this.match!==g.match||this.seat!==me.id){
      this.round=g.round;this.match=g.match;this.seat=me.id
      this.pending=null
      // A first snapshot after a reconnect can already contain earlier kills.
      this.seen=latest
      return
    }
    if(!enabled||g.range||g.phase==='ready'){
      this.pending=null
      this.seen=Math.max(this.seen,latest)
      return
    }
    if(latest<=this.seen)return
    if(this.pending&&now>this.pending.until)this.pending=null
    for(let i=g.feed.length-1;i>=0;i--){
      const row=g.feed[i]
      if(row[6]<=this.seen||g.time-row[3]>1.5)continue
      const call=chooseCall(row,me,g.round,g.observer)
      if(highlights&&call.priority<9)continue
      if(this.pending&&this.pending.priority>call.priority)continue
      this.pending={...call,round:g.round,number:row[6],from:row[0],to:row[1],wipe:row[8],after:now+75,until:now+(call.priority>=9?2300:1300)}
    }
    this.seen=latest
  }
  take(now,busy,format=cue=>cue.key){
    const cue=this.pending
    if(!cue)return
    if(now>cue.until){this.pending=null;return}
    if(busy||now<cue.after)return
    this.pending=null
    return format(cue)
  }
}
