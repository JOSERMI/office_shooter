import {weaponSlots} from './arsenal.js'

export const actions={
  forward:['Avanzar','KeyW'],back:['Retroceder','KeyS'],left:['Izquierda','KeyA'],right:['Derecha','KeyD'],
  fire:['Disparo','Mouse0','KeyF'],aim:['Apuntar','Mouse2'],reload:['Recargar','KeyR'],
  duck:['Agacharse','KeyC','ControlLeft'],jump:['Saltar / doble salto','Space'],slow:['Caminar','ShiftLeft','ShiftRight'],
  lookL:['Girar a izquierda','ArrowLeft'],lookR:['Girar a derecha','ArrowRight'],
  lookU:['Mirar arriba','ArrowUp'],lookD:['Mirar abajo','ArrowDown'],
  switchGun:['Arma siguiente','KeyQ','WheelDown'],
  ...Object.fromEntries(weaponSlots.map(({name},i)=>
    ['slot'+(i+1),[(i+1)+' · '+name,'Digit'+(i+1),'Numpad'+(i+1)]])),
  smoke:['Humo','KeyH'],flash:['Destello','KeyV'],fake:['Señuelo','KeyB'],
  talk:['Pulsar para hablar','KeyZ'],call:['Radio','KeyT'],use:['Usar baliza','KeyE'],board:['Marcador','Tab'],mute:['Sonido','KeyM']
}
export function preset(lefty=false){
  const keys=Object.fromEntries(Object.entries(actions).map(([name,[,first,second]])=>[name,[first,second||'']]))
  if(lefty)Object.assign(keys,{
    forward:['KeyI',''],back:['KeyK',''],left:['KeyJ',''],right:['KeyL',''],
    smoke:['KeyU',''],duck:['KeyN','ControlRight'],reload:['KeyO',''],fire:['Mouse2','KeyH'],aim:['Mouse0','']
  })
  return keys
}
export function assign(keys,action,index,code){
  if(['Escape','MetaLeft','MetaRight'].includes(code))return 'Tecla reservada'
  for(const [name,pair] of Object.entries(keys)){
    if(action==='talk'&&code?.startsWith('Wheel'))return 'Elegí un botón o tecla que puedas mantener'
    if(code&&pair.some((v,i)=>v===code&&(name!==action||i!==index)))return 'En uso por '+actions[name][0]
  }
  if(!code&&!keys[action][1-index])return 'Mantené al menos un control'
  keys[action][index]=code
  return ''
}
const storageKey='tc.preferences.2'
export function defaults(){
  return {keys:preset(),sound:true,sensitivity:12,multiplier:65,vertical:false,toggle:false,tactical:true,blood:true,voice:true,language:true,adult:1,effects:56,music:70,mix:2,announcer:75,highlights:false,sayNames:true,nickname:'',cries:62,ambience:24,radio:48,hudSize:100,motion:100,subtitles:true,dark:true,contrast:false,fov:74,color:'#deff94',size:22}
}
export function loadPreferences(){
  const fallback=defaults()
  try{
    const raw=JSON.parse(localStorage.getItem(storageKey))
    if(raw?.keys&&typeof raw.keys==='object'&&!raw.keys.talk){
      const used=Object.values(raw.keys).flat()
      const code=[...'ZXYPJKNOLUIGQHFVEBTRMACDSW'].map(letter=>'Key'+letter).concat('Backquote').find(k=>!used.includes(k))
      raw.keys.talk=[code||'','']
    }
    if(raw?.keys){
      // Migrate old bindings without overwriting a custom use of the digits.
      delete raw.keys.take
      const used=new Set(Object.values(raw.keys).flat())
      for(let i=1;i<=weaponSlots.length;i++){
        const slot='slot'+i
        raw.keys[slot]??=fallback.keys[slot].map(code=>used.has(code)?'':code)
      }
    }
    if(!raw||Object.keys(actions).some(id=>!Array.isArray(raw.keys[id])||raw.keys[id].length!==2||
      raw.keys[id].some(code=>typeof code!=='string'||code==='Escape')))return fallback
    // The former default was barely audible. Keep any level the player chose.
    if(!raw.mix&&(raw.music===34||raw.music==null))raw.music=fallback.music
    // The game is for adults and everything is on. Preferences saved before
    // that never had a say in it. From then on, whatever each person chooses.
    if(!raw.adult)for(const id of ['tactical','blood','voice','language'])raw[id]=fallback[id]
    return {...fallback,...raw,mix:fallback.mix,adult:fallback.adult}
  } catch{return fallback}
}
export function savePreferences(p){
  try{localStorage.setItem(storageKey,JSON.stringify(p))}catch{}
}
const labels={Mouse0:'Clic izq.',Mouse1:'Medio',Mouse2:'Clic der.',WheelUp:'Rueda ↑',WheelDown:'Rueda ↓',
  Mouse3:'Lateral 1',Mouse4:'Lateral 2',Space:'Espacio',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
  ControlLeft:'Ctrl izq.',ControlRight:'Ctrl der.',ShiftLeft:'Shift izq.',ShiftRight:'Shift der.'}
export const keyLabel=code=>labels[code]||code.replace(/^Key|^Digit/,'')||'—'
export const pointerCode=e=>e.type==='wheel'?(e.deltaY<0?'WheelUp':'WheelDown'):'Mouse'+e.button

export function bindingsPanel(panel,prefs){
  let capture=null
  const list=panel.querySelector('.bindings'),message=panel.querySelector('.bindingMessage')
  function render(){
    list.replaceChildren()
    for(const [action,[title]] of Object.entries(actions)){
      const label=document.createElement('span')
      label.textContent=title;list.append(label)
      prefs.keys[action].forEach((code,index)=>{
        const b=document.createElement('button')
        b.textContent=keyLabel(code)
        b.onclick=()=>{
          capture={action,index}
          b.textContent='…'
          message.textContent='Pulsá una tecla, botón o rueda. Supr borra y Esc cancela.'
        }
        list.append(b)
      })
    }
  }
  function set(e){
    if(!capture||!panel.open)return
    e.preventDefault();e.stopImmediatePropagation()
    const code=e.type==='keydown'?e.code:pointerCode(e)
    const {action,index}=capture
    const error=code==='Escape'?'':assign(prefs.keys,action,index,code==='Delete'?'':code)
    message.textContent=error||'Configuración local'
    if(!error)savePreferences(prefs)
    capture=null
    render()
  }
  for(const event of ['keydown','mousedown','wheel'])window.addEventListener(event,set,{capture:true,passive:false})
  panel.onclose=()=>{capture=null;render()}
  for(const b of panel.querySelectorAll('[data-profile]'))b.onclick=()=>{
    prefs.keys=preset(b.dataset.profile==='left');savePreferences(prefs);render()
    message.textContent='Perfil aplicado'
  }
  render()
}
