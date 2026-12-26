import {callouts} from './callouts.js'
import {savePreferences} from './bindings.js'

export function setupBooth(prefs,mix,activate){
  const $=id=>document.getElementById(id)
  const level=$('announcer'),mode=$('callMode'),test=$('testCaller'),hint=$('callHint')
  const sample=$('callSample')
  for(const [key,line] of Object.entries(callouts))sample.add(new Option(line,key))
  sample.value='double'
  level.value=prefs.announcer
  mode.value=prefs.highlights?'highlights':'all'
  function update(){
    $('callLevel').value=level.value+' %'
    test.disabled=!prefs.announcer
    hint.textContent=!prefs.announcer?'Locutor silenciado. Los demás sonidos siguen igual.':
      prefs.highlights?'Primera baja, rachas y equipo eliminado.':'Incluye bajas propias, de compañeros y de rivales.'
  }
  level.oninput=()=>{
    prefs.announcer=Number(level.value)
    update();savePreferences(prefs)
  }
  mode.onchange=()=>{
    prefs.highlights=mode.value==='highlights'
    update();savePreferences(prefs)
  }
  test.onclick=async()=>{
    test.disabled=true
    hint.textContent='Preparando la voz…'
    await activate()
    update()
    if(!$('help').open||!prefs.announcer)return
    mix.silenceCall()
    if(!mix.say(sample.value,true))hint.textContent='No se pudo reproducir. Revisá el sonido del juego.'
  }
  $('help').addEventListener('close',()=>{if(mix.previewing)mix.silenceCall()})
  update()
}
