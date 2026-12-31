import {weaponSlots} from './arsenal.js'
import {keyLabel} from './bindings.js'

// Side profiles, in the order of the wire ids.
const profiles=[
  'M20 8h5V6h4v2h39V5h3v4l-1 8H43l-1 6H31l-2 10H17l5-18h-2ZM32 17l-1 4h9l1-4Z',
  'M3 13h7v-3h6v2h11V8h5v2h25V7h4v3h9v3h9v4h-9v3H57l2 12h-8l-3-12h-7l-1 5h-7l-2 7h-8l3-13H12l-6 6H3ZM34 20l-1 3h5l1-3Z',
  'M2 11h17l3 2h6V9h4v2h5V8h11v3h14l3-6h2v7h16v-1h6v5H65l-3 3H50l5 12-7 3-6-14h-4l-1 4h-7l-2 8h-8l4-13h-9L2 25ZM31 19l-1 3h5l1-3Z',
  'M1 18l19-4 4-3h8V9h3v2h48V8h3v7H62v2h14v3H61v2H41v-3H31l-2 5h-7l-2-4L2 29ZM23 19l1 3h4l1-3Z',
  'M1 15h16l4 3h4v-4h7v-3h-6V5h5v1h10V4h4v2h5l6-3h3v9h-3l-6-2h-3v4h17v1h19v-1h6v5h-6v-1H63l-4 4H46v6h-9v-6h-6l-4 10h-7l3-10h-6L1 27ZM35 10v4h9v-4Z',
  'M3 14H7V12H28V8H32V13H87L77 20Q72 23 58 23H35L32 21V27H28V22H7V20H3ZM36 16V18H67L73 16ZM10 15V19H12V15ZM17 15V19H19V15ZM24 15V19H26V15Z'
]

export function weaponRack(el,prefs){
  const rows=weaponSlots.map(({id,name,type},index)=>{
    const row=document.createElement('div')
    row.dataset.slot=index+1
    row.innerHTML='<kbd></kbd><svg viewBox="0 0 90 36" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="'+profiles[id]+'"/></svg><span></span>'
    row.querySelector('span').textContent=name
    row.setAttribute('aria-label',name+' · '+type)
    el.append(row)
    return row
  })
  let lastMask,lastId
  return (player,visible)=>{
    if(!visible){
      if(!el.hidden)el.hidden=true
      lastId=null;return
    }
    if(el.hidden)el.hidden=false
    const {inventory,weapon}=player
    if(inventory===lastMask&&weapon===lastId)return
    lastMask=inventory;lastId=weapon
    rows.forEach((row,index)=>{
      const {id}=weaponSlots[index]
      row.hidden=!(inventory&(1<<id))
      row.setAttribute('aria-current',String(id===weapon))
      const code=prefs.keys['slot'+(index+1)].find(Boolean)
      row.firstElementChild.textContent=keyLabel(code||'').replace('Numpad','')
    })
  }
}
