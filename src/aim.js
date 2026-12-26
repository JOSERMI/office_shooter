import {angle,clamp} from './sim.js'
import {bindingsPanel,savePreferences} from './bindings.js'

export function turn(prefs,yaw,pitch,dx,dy,aim){
  const scale=.00016*prefs.sensitivity*(aim?prefs.multiplier/100:1)
  return [angle(yaw+dx*scale),clamp(pitch+dy*scale*(prefs.vertical?1:-1),-1.3,1.3)]
}

export function settings(dialog,prefs){
  const help=dialog.querySelector('dl')
  help.outerHTML=`<div class="choice"><button data-profile="right">Diestro</button><button data-profile="left">Zurdo</button></div>
    <p class="bindingMessage">Elegí una acción para cambiar su tecla.</p><div class="bindings"></div>
    <div class="sliders"></div>
    <div class="targetTest"><span>Prueba de mira</span><b>+</b><small>Girás 0°</small></div>`
  dialog.querySelector('#sensitivity').closest('label').remove()
  const options=[
    ['sensitivity','Sensibilidad',3,30],['multiplier','Al apuntar (%)',25,100],['vertical','Invertir eje vertical'],
    ['toggle','Alternar apuntado'],['fov','Campo vertical (°)',58,90],['color','Color de mira'],['size','Tamaño de mira',14,38],
    ['hudSize','Escala del HUD (%)',80,130],['motion','Balanceo y sacudidas (%)',0,100],
    ['effects','Efectos',0,100],['music','Música de fondo',0,100],['cries','Gritos de impacto',0,100],
    ['ambience','Ambiente',0,100],['radio','Radio',0,100],
    ['subtitles','Subtítulos de avisos'],['contrast','Contraste fuerte'],['dark','Destello oscuro'],
    ['tactical','Perfil Táctico · adultos'],['blood','Sangre breve'],['voice','Respiración con poca vida'],['language','Texto fuerte']
  ]
  const container=dialog.querySelector('.sliders')
  const preview=dialog.querySelector('.targetTest')
  let yaw=0
  preview.onmousemove=e=>{
    yaw=turn(prefs,yaw,0,e.movementX,0,false)[0]
    preview.lastElementChild.textContent='Girás '+Math.round(yaw*180/Math.PI)+'°'
  }
  function paint(){
    document.documentElement.style.setProperty('--reticle',prefs.color)
    document.documentElement.style.setProperty('--hud',prefs.hudSize/100)
    document.documentElement.style.setProperty('--flash',prefs.dark?'#0e1624':'#8c989e')
    document.body.classList.toggle('contrast',prefs.contrast)
    document.documentElement.style.setProperty('--scale',prefs.size/22)
  }
  for(const [key,name,min,max] of options){
    const l=document.createElement('label'),control=document.createElement('input'),value=document.createElement('output')
    l.textContent=name
    control.id=key==='size'?'reticleSize':key
    control.type=min!==undefined?'range':key==='color'?'color':'checkbox'
    if(min!==undefined){control.min=min;control.max=max;value.textContent=prefs[key]}
    if(control.type==='checkbox')control.checked=prefs[key]
    else control.value=prefs[key]
    control.oninput=()=>{
      prefs[key]=min!==undefined?Number(control.value):key==='color'?control.value:control.checked
      if(min!==undefined)value.textContent=prefs[key]
      paint();savePreferences(prefs)
    }
    l.append(control,value);container.append(l)
  }
  paint()
  bindingsPanel(dialog,prefs)
}
