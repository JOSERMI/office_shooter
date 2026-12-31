import {weaponSlots} from './arsenal.js'
import {pointerCode} from './bindings.js'

export class Buttons {
  held=new Set()
  taps=new Set()
  aiming=false
  jumps=0
  lastJump=false
  constructor(prefs){this.prefs=prefs}
  action(code){return Object.keys(this.prefs.keys).find(k=>this.prefs.keys[k].includes(code))}
  down(code){
    const a=this.action(code)
    if(!a||this.held.has(code))return
    this.held.add(code)
    if(this.prefs.toggle&&a==='aim')this.aiming=!this.aiming
    if(a==='jump')this.jumps=Math.min(2,this.jumps+1)
    // The wire slot is the weapon id plus one. Zero means no change.
    if(a.startsWith('slot'))this.slot=weaponSlots[Number(a.slice(4))-1].id+1
    this.taps.add(a)
    return a
  }
  up(code){this.held.delete(code)}
  has(a){return this.prefs.keys[a].some(k=>this.held.has(k))}
  active(a){return this.has(a)||this.taps.has(a)}
  get aim(){return this.prefs.toggle?this.aiming:this.active('aim')}
  read(yaw,pitch){
    // Preserve a second tap even if both key presses arrived in one slow frame.
    this.lastJump=this.jumps>0&&!this.lastJump
    if(this.lastJump)this.jumps--
    const u={yaw,pitch,f:+this.active('forward')-this.active('back'),
      r:+this.active('right')-this.active('left'),fire:this.active('fire'),reload:this.taps.has('reload'),
      use:this.active('use'),utility:this.taps.has('smoke')?1:this.taps.has('flash')?2:this.taps.has('fake')?3:0,switchGun:this.taps.has("switchGun"),slot:this.slot||0,crouch:this.active('duck'),aim:this.aim,jump:this.lastJump,slow:this.active('slow')}
    this.taps.clear();this.slot=0
    return u
  }
  reset(){this.jumps=0;this.lastJump=false;this.slot=0;this.held.clear();this.taps.clear();this.aiming=false}
}

export function listen(canvas,prefs,actions){
  const buttons=new Buttons(prefs)
  let drag=false
  function neutral(){
    drag=false;buttons.reset();actions.neutral()
  }
  function press(e,code){
    if(!actions.active()||e.target?.closest?.('input,select,textarea,[contenteditable]'))return
    if(code==='Escape'){e.preventDefault();actions.pause();return}
    if(!buttons.action(code))return
    e.preventDefault()
    const a=!e.repeat&&buttons.down(code)
    if(a==='talk'&&e.isTrusted)actions.talk(true)
    if(a==='mute')actions.mute()
    if(a==='call')actions.radio()
  }
  window.addEventListener('keydown',e=>press(e,e.code))
  function release(code){
    buttons.up(code)
    if(buttons.action(code)==='talk')actions.talk(false)
  }
  window.addEventListener('keyup',e=>release(e.code))
  canvas.addEventListener('mousedown',e=>{
    if(!actions.active())return
    drag=true
    if(document.pointerLockElement!==canvas)actions.lock()
    press(e,pointerCode(e))
  })
  window.addEventListener('mouseup',e=>{drag=false;release(pointerCode(e))})
  canvas.addEventListener('wheel',e=>{
    const code=pointerCode(e)
    press(e,code);release(code)
  },{passive:false})
  window.addEventListener('mousemove',e=>{
    if(actions.active()&&(drag||document.pointerLockElement===canvas))actions.look(e.movementX,e.movementY)
  })
  document.addEventListener('contextmenu',e=>{if(actions.active())e.preventDefault()})
  function blur(){
    neutral()
    if(actions.active())actions.pause()
  }
  window.addEventListener('blur',blur)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()})
  return {buttons,neutral}
}
