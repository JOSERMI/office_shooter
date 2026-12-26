import {captions,line,links} from './report.js'
import {names} from './recordings.js'
import {installedVoice} from './narration.js'
import {normalizeName} from './names.js'
import {savePreferences} from './bindings.js'

export function setupBooth(prefs,mix,activate){
  const $=id=>document.getElementById(id)
  const level=$('announcer'),mode=$('callMode'),test=$('testCaller'),hint=$('callHint')
  const sample=$('callSample'),named=$('sayNames'),alias=$('callAlias'),rival=$('callRival')
  for(const [,name] of names)$('recordedNames').append(new Option(name))
  const connectors=new Set(links)
  for(const key of [...links,...Object.keys(captions).filter(k=>!connectors.has(k))]){
    const label=connectors.has(key)?'… '+captions[key]+' …':captions[key]
    sample.add(new Option(label,key))
  }
  level.value=prefs.announcer
  mode.value=prefs.highlights?'highlights':'all'
  named.checked=prefs.sayNames
  alias.value=prefs.nickname
  function update(){
    $('callLevel').value=level.value+' %'
    test.disabled=!prefs.announcer
    for(const opt of sample.options)if(connectors.has(opt.value))opt.disabled=!named.checked
    if(!named.checked&&connectors.has(sample.value))sample.value='double'
    rival.disabled=!named.checked||!connectors.has(sample.value)
    hint.textContent=!prefs.announcer?'Locutor silenciado. Los demás sonidos siguen igual.':
      prefs.highlights?'En partida se anuncian la primera baja, las rachas y el equipo eliminado.':
      named.checked?'Elegí un nombre grabado o escribí uno para probar cómo suena.':'Los alias quedan solo en pantalla.'
  }
  level.oninput=()=>{
    prefs.announcer=Number(level.value)
    update();savePreferences(prefs)
  }
  mode.onchange=()=>{
    prefs.highlights=mode.value==='highlights'
    update();savePreferences(prefs)
  }
  named.onchange=()=>{
    prefs.sayNames=named.checked
    mix.silenceCall()
    update();savePreferences(prefs)
  }
  alias.onchange=()=>{
    prefs.nickname=alias.value=normalizeName(alias.value,'')
    savePreferences(prefs)
    update()
  }
  sample.onchange=update
  test.onclick=async()=>{
    test.disabled=true
    hint.textContent='Preparando la voz…'
    await activate()
    update()
    if(!$('help').open||!prefs.announcer)return
    mix.silenceCall()
    const a=normalizeName(alias.value,'Tano')
    const b=normalizeName(rival.value,'Nico',[a])
    const cue=line(sample.value,named.checked?a:'',b)
    const free=cue.parts.filter(p=>p.speech&&!mix.hasAlias(p.name))
    const recorded=cue.parts.some(p=>p.name&&mix.hasAlias(p.name))
    const voice=free.length&&installedVoice()
    if(free.some(p=>!p.spelling.length)&&!voice){
      hint.textContent='Ese alfabeto necesita una voz local en español. Probá otro alias.'
      return
    }
    hint.textContent=cue.text+(free.length?(voice?' · Voz local de la PC':' · Deletreo'):recorded?' · Locutor del servidor':'')
    if(!mix.say(cue,true))hint.textContent='No se pudo reproducir. Revisá el sonido del juego.'
  }
  $('help').addEventListener('close',()=>{if(mix.previewing)mix.silenceCall()})
  update()
}
