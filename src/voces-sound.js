'use strict'
// The portable file contains only the demo. Personal voices are fetched
// exclusively from the dedicated loopback studio, never from a LAN host.
{
  const mode=$('soundMode'),browserMode=$('browserMode')
  const audio=$('takeAudio'),dialog=$('createDialog')
  const allowed=location.protocol==='http:'&&location.hostname==='127.0.0.1'
  const takes=[{text:$('takeText').textContent,urls:{mp3:audio.getAttribute('src')}}]
  let available=[],busy=false,online=false,chosen=''
  const demos=[...document.querySelectorAll('#demos button')]
  const demoUrl=audio.getAttribute('src')
  const labels={original:'Locutor argentino · Turno Cero',seco:'Comando seco · Turno Cero',futbol:'Relator de fútbol · Turno Cero'}
  function cast(v){
    if(v.original)return 'original'
    if(v.description.startsWith(labels.seco))return 'seco'
    if(v.description.startsWith(labels.futbol))return 'futbol'
    return ''
  }
  function chooseDemo(){
    const voice=available.find(v=>cast(v)===chosen)
    if(!voice){
      if(online)status('Esta muestra se puede escuchar, pero su voz no está en tu biblioteca.',true)
      return
    }
    $('casting').value=voice.key
    $('style').value=chosen==='seco'?'seco':'relato'
    showDescription()
    status()
  }
  function highlight(){
    for(const b of demos)b.setAttribute('aria-pressed',String($('history').value==='0'&&b.dataset.cast===(chosen||'original')))
  }
  for(const button of demos)button.onclick=()=>{
    chosen=button.dataset.cast
    takes[0].urls.mp3=button.dataset.audio||demoUrl
    selectTake(0)
    if(!busy)chooseDemo()
    audio.play().catch(e=>{if(e.name!=='AbortError')status('Pulsá reproducir en el control de audio.',true)})
  }
  function status(message='',error=false){
    $('progress').textContent=message
    $('progress').classList.toggle('alert',error)
  }
  // Read the controls once, at submission. Reviewing a recording must
  // never borrow the settings of a newer take or overwrite a draft.
  function captureSettings(input){
    return {
      voice:input.voice,label:$('casting').selectedOptions[0].textContent,
      description:$('description').textContent,style:input.style,
      interpretation:$('style').selectedOptions[0].textContent,
      seconds:input.seconds,automatic:$('autoTime').checked,note:input.note
    }
  }
  function showSettings(index){
    const {text,settings}=takes[index]
    const demo=chosen||'original'
    const s=settings||{label:labels[demo],seconds:4.8,
      interpretation:demo==='seco'?'Táctica':'Relato deportivo'}
    const durationMode=s.automatic?'Automática':'Manual'
    $('takeVoice').textContent=s.label
    $('takeStyle').textContent=s.interpretation
    $('takeDuration').textContent=s.seconds.toFixed(1).replace('.',',')+' s'+(settings?' · '+durationMode:'')
    $('takeNoteRow').hidden=!settings
    $('takeNote').textContent=s.note||'Sin indicaciones adicionales'
    $('takeDetails').open=false
    $('takeDetails').hidden=!s.description
    $('takeDescription').textContent=s.description||''
    $('reuseSettings').hidden=!settings
    const file=$('settingsFile')
    file.hidden=!settings
    file.removeAttribute('href')
    if(settings){
      const data={toma:index,guion:text,voz:s.label,descripcion:s.description,
        interpretacion:s.interpretation,segundos:s.seconds,duracion:durationMode,direccion:s.note}
      file.download='Turno-Cero-toma-'+index+'.json'
      file.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data,null,2))
    }
  }
  function addTake(take){
    const index=takes.push(take)-1
    const {label,interpretation}=take.settings
    const title='Toma '+index+' · '+label.replace(/ · Turno Cero$/,'')+' · '+interpretation
    $('history').append(new Option(title,index))
    $('historyLabel').hidden=false
    return index
  }
  const historyKey='turno-cero.voces.tomas.v1'
  function saveHistory(){
    if(!allowed||takes.length===1)return
    try{
      sessionStorage.setItem(historyKey,JSON.stringify({entries:takes.slice(1),index:$('history').value}))
    }catch{
      status('La pestaña no pudo guardar el historial. Descargá el audio y sus ajustes antes de recargar.',true)
    }
  }
  function restoreHistory(){
    if(!allowed)return
    try{
      const saved=JSON.parse(sessionStorage.getItem(historyKey))
      if(!Array.isArray(saved?.entries))return
      for(const take of saved.entries){
        const {settings:s,urls}=take
        if(!s||!Number.isFinite(s.seconds)||typeof s.label!=='string'||!urls?.wav)continue
        if(!['wav','mp3'].every(ext=>!urls[ext]||new RegExp('^/sound/take/[a-zA-Z0-9_-]+[.]'+ext+'$').test(urls[ext])))continue
        addTake(take)
      }
      const index=Number(saved.index)
      if(index>0&&takes[index])selectTake(index)
    }catch{} // Session storage may be disabled for this origin.
  }
  $('reuseSettings').onclick=()=>{
    const s=takes[Number($('history').value)]?.settings
    if(!s||busy||!online)return
    const matches=available.filter(v=>v.description===s.description)
    const voice=available.find(v=>v.key===s.voice)||(matches.length===1?matches[0]:null)
    if(!voice){
      status('La voz de esta toma ya no se puede identificar en tu biblioteca. Conservamos tus ajustes actuales.',true)
      return
    }
    $('casting').value=voice.key
    $('style').value=s.style
    $('autoTime').checked=s.automatic
    $('duration').value=s.seconds
    $('note').value=s.note
    showDescription()
    estimate()
    status('Ajustes cargados. Se conservó el guion que estás editando.')
  }
  function selectTake(index){
    const {text,urls}=takes[index]
    $('takeTitle').textContent=index?'Toma '+index:'Comparar locutores'
    $('takeText').textContent=text
    $('demos').hidden=index!==0
    showSettings(index)
    audio.pause()
    audio.src=urls.wav||urls.mp3
    for(const ext of ['wav','mp3']){
      const a=$(ext)
      a.download='Turno-Cero-'+(index?'toma-'+index:chosen||'original')+'.'+ext
      a.hidden=!urls[ext]
      if(urls[ext])a.href=urls[ext]
      else a.removeAttribute('href')
    }
    $('history').value=String(index)
    highlight()
  }
  $('history').append(new Option('Muestra',0))
  $('mp3').href=takes[0].urls.mp3
  showSettings(0)
  restoreHistory()
  $('history').onchange=()=>{
    selectTake(Number($('history').value))
    if(!busy)status()
    saveHistory()
  }
  audio.addEventListener('error',()=>{
    if($('history').value!=='0')status('El audio ya no está disponible en este servidor. Podés consultar y descargar sus ajustes.',true)
  })
  function controls(){
    const disabled=busy||!online
    $('soundOptions').disabled=disabled||!available.length
    $('generate').disabled=disabled||!available.length||!$('text').value.trim()
    $('generate').setAttribute('aria-busy',String(busy))
    $('newVoice').disabled=disabled
    $('reuseSettings').disabled=disabled
    for(const b of demos)b.disabled=busy&&online
    $('syncLibrary').disabled=busy||!allowed
    $('saveVoice').disabled=$('dismiss').disabled=busy
  }
  async function request(op,body={}){
    if(!allowed)throw Error('Abrí la página desde el generador local.')
    const response=await fetch('/sound/'+op,{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json','X-Turno-Cero':'sound'},body:JSON.stringify(body)})
    if(response.status===404||!response.headers.get('content-type')?.includes('application/json'))throw Error('Este servidor solo ofrece las pruebas del navegador.')
    const data=await response.json()
    if(!response.ok)throw Error(data.error||'No se pudo completar la operación.')
    return data
  }
  function showDescription(){
    $('description').textContent=available.find(v=>v.key===$('casting').value)?.description||''
  }
  function library(data){
    const key=data.selected||$('casting').value
    available=data.voices
    online=true
    $('connectHelp').hidden=true
    const entries=available.map((v,i)=>[v.key,labels[cast(v)]||v.description.slice(0,65)||'Voz '+(i+1)])
    options($('casting'),entries,available.some(v=>v.key===key)?key:available[0]?.key)
    showDescription()
    status(available.length?'':'No hay voces guardadas. Creá una para empezar.')
    if(chosen&&!data.selected&&!key)chooseDemo()
  }
  async function sync(){
    if(busy)return
    busy=true;controls();status('Conectando con tu biblioteca de Sound…')
    try{library(await request('voices'))}
    catch(e){
      online=false
      $('connectHelp').hidden=false
      status(e.message,true)
    }finally{busy=false;controls()}
  }
  function estimate(){
    const automatic=$('autoTime').checked
    $('duration').readOnly=automatic
    if(automatic){
      const text=$('text').value.trim()
      const words=text.split(/\s+/).length
      $('duration').value=Math.min(60,Math.max(2,1.1+text.length/12,words/3)).toFixed(1)
    }
  }
  $('casting').onchange=showDescription
  $('autoTime').onchange=estimate
  $('text').addEventListener('input',()=>{controls();estimate()})
  for(const el of document.querySelectorAll('[data-line],#clear'))el.addEventListener('click',()=>{controls();estimate()})
  $('syncLibrary').onclick=sync
  $('generate').onclick=async()=>{
    if(!online||busy||!$('duration').reportValidity())return
    const input={voice:$('casting').value,style:$('style').value,text:$('text').value.trim(),
      note:$('note').value.trim(),seconds:$('duration').valueAsNumber,consent:'generate'}
    if(!input.text)return
    if(input.text.split(/\s+/).length>input.seconds*4){
      status('Hay demasiadas palabras para esa duración. Aumentá los segundos o acortá la frase.',true)
      return
    }
    const settings=captureSettings(input)
    audio.pause()
    busy=true;controls()
    status('Generando en Sound… Dejá la página abierta hasta que termine.')
    try{
      const data=await request('render',input)
      const index=addTake({text:input.text,urls:data.urls,settings})
      selectTake(index)
      status('Toma lista para escuchar. '+(data.warning||''))
      saveHistory()
    }catch(e){status(e.message,true)}
    finally{busy=false;controls()}
  }
  $('newVoice').onclick=()=>{
    $('authorize').checked=false
    $('createStatus').textContent=''
    dialog.showModal()
  }
  $('dismiss').onclick=()=>dialog.close()
  dialog.oncancel=e=>{if(busy)e.preventDefault()}
  $('createForm').onsubmit=async e=>{
    e.preventDefault()
    if(busy||!$('authorize').checked)return
    const description=$('design').value.trim(),sample=$('scriptHint').value.trim()
    if(!description||sample.split(/\s+/).length<20){
      $('createStatus').textContent='Completá la descripción y escribí una muestra de al menos 20 palabras.'
      return
    }
    busy=true;controls()
    $('createStatus').textContent='Creando la voz privada en Sound…'
    try{
      library(await request('create',{description,sample,consent:'save-one-private-voice'}))
      dialog.close();status('Voz guardada y seleccionada para la próxima toma.')
    }catch(e){
      $('authorize').checked=false
      $('createStatus').textContent=e.message
    }finally{busy=false;controls()}
  }
  function switchMode(sound){
    finish('Detenido',true)
    audio.pause()
    document.body.classList.toggle('sound',sound)
    mode.setAttribute('aria-pressed',String(sound))
    browserMode.setAttribute('aria-pressed',String(!sound))
    for(const id of ['soundPanel','soundOutput','syncLibrary'])$(id).hidden=!sound
    for(const sel of ['.player','.desk > .settings:not(#soundPanel)','#soporte','#refresh','#counts','.browser','footer span']){
      document.querySelector(sel).hidden=sound
    }
    $('title').innerHTML=sound?'Generador de <em>voces</em>':'Probador de <em>voces</em>'
    $('subtitle').hidden=!sound
    $('textLabel').textContent=sound?'Guion del locutor':'Texto de prueba'
    if(sound){
      estimate();controls()
      if(!allowed)$('connectHelp').hidden=false
      else if(!online&&!busy)sync()
    }else draw()
  }
  function openMode(sound){
    window.history.replaceState(null,'',sound?'#sound':'#navegador')
    switchMode(sound)
  }
  mode.onclick=()=>openMode(true)
  browserMode.onclick=()=>openMode(false)
  window.addEventListener('hashchange',()=>switchMode(location.hash==='#sound'))
  window.addEventListener('beforeunload',e=>{if(busy){e.preventDefault();e.returnValue=true}})
  if(location.hash==='#sound')switchMode(true)
}
