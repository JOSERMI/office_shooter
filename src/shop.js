import {arms,armor,kits,equip} from './arsenal.js'
export function order(g,p,id,seq){
  if(!g||g.phase!=='ready'||!Number.isSafeInteger(seq)||seq<=p.receipt||!Number.isInteger(id)||id<0)return false
  const [gun,vest]=(g.market?[[0,1],[1,1],[2,0],[3,2],[4,0]]:kits)[id]||[]
  if(gun===undefined)return false
  const cost=g.market?arms[gun].price+armor[vest].price:0
  const available=p.balance+p.spent
  if(cost>available)return false
  p.balance=available-cost;p.spent=cost;p.receipt=seq
  equip(p,gun,vest)
  return true
}
export function allow(g,p){
  if(g.market)equip(p,0)
  p.balance=g.market?Math.min(1800,g.round===1?1200:(p.balance||0)+650+(p.team===g.lastWinner?100:0)):0
  p.spent=0;p.receipt=0
}
export function priceList(market){
  return (market?arms:kits).map((item,i)=>{
    const [gun,vest]=market?[i,[1,1,0,2,0][i]]:item
    return (i+1)+' · '+arms[gun].name+' / '+armor[vest].name+(market?' · '+(arms[gun].price+armor[vest].price):'')
  }).join('    ')
}
