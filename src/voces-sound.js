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
  const labels={original:'Locutor argentino · Cero Tickets',seco:'Comando seco · Cero Tickets',futbol:'Relator de fútbol · Cero Tickets'}
  function cast(v){
    if(v.original)return 'original'
    if(v.description.startsWith('Comando seco · '))return 'seco'
    if(v.description.startsWith('Relator de fútbol · '))return 'futbol'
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
  function showSettings(index){
    const {text,settings}=takes[index]
    const demo=chosen||'original'
    const s=settings||{label:labels[demo],seconds:4.8,
      interpretation:demo==='seco'?'Táctica':'Relato deportivo'}
    const durationMode=s.automatic==null?'':s.automatic?'Automática':'Manual'
    $('takeStamp').hidden=!index
    $('takeStamp').textContent=index?stamp(takes[index]):''
    $('takeSettings').hidden=!!index&&!settings
    $('reuseText').hidden=!settings
    $('takeVoice').textContent=s.label
    $('takeStyle').textContent=s.interpretation
    $('takeDuration').textContent=s.seconds.toFixed(1).replace('.',',')+' s'+(durationMode?' · '+durationMode:'')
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
      file.download='Cero-Tickets-toma-'+index+'.json'
      file.href='data:application/json;charset=utf-8,'+encodeURIComponent(JSON.stringify(data,null,2))
    }
  }
  function addTake(take){
    const index=takes.push(take)-1
    const {settings:s}=take
    const title=s?s.label.replace(/ · (?:Turno Cero|Cero Tickets)$/,'')+' · '+s.interpretation:'Audio anterior'
    const label='Toma '+index+' · '+title+' · '+stamp(take)
    $('history').add(new Option(label,index),$('history').options[1]||null)
    $('historyLabel').hidden=false
    return index
  }
  const stamp=take=>new Date(take.createdAt).toLocaleString('es-AR',{dateStyle:'short',timeStyle:'short'})
  const historyKey='cero-tickets.voces.tomas.v1'
  const selectedKey='cero-tickets.voces.seleccion'
  function remember(){
    // Only the last selection belongs to this tab. The studio owns the files
    // and settings, even if browser storage is disabled.
    try{sessionStorage.setItem(selectedKey,takes[Number($('history').value)]?.key||'demo')}catch{}
  }
  function oldTab(){
    try{return JSON.parse(sessionStorage.getItem(historyKey))}catch{return null}
  }
  const oldKey=t=>/^\/sound\/take\/([a-f0-9-]{36})\.wav$/.exec(t?.urls?.wav)?.[1]
  async function migrate(saved,entries){
    if(!Array.isArray(saved?.entries))return false
    let changed=false,complete=true
    for(const old of saved.entries){
      const key=oldKey(old)
      const entry=entries.find(t=>t.key===key)
      if(!entry){complete=false;continue}
      if(entry.settings)continue
      try{
        await request('recover',{key,text:old.text,settings:old.settings})
        changed=true
      }catch{complete=false}
    }
    if(complete)try{sessionStorage.removeItem(historyKey)}catch{}
    return changed
  }
  function historyInfo(skipped=0){
    const count=takes.length-1
    $('historyInfo').textContent=(count===1?'1 toma guardada':count+' tomas guardadas')+' en esta PC'+(skipped?' · No se pudieron leer '+skipped:'')
    $('historyInfo').hidden=false
  }
  async function loadHistory(){
    try{
      let data=await request('history')
      const old=oldTab()
      if(await migrate(old,data.entries))data=await request('history')
      let key=oldKey(old?.entries?.[Number(old?.index)-1])
      try{key=sessionStorage.getItem(selectedKey)||key}catch{}
      takes.length=1
      $('history').length=1
      $('historyLabel').hidden=true
      for(const entry of data.entries)addTake(entry)
      const index=takes.findIndex(t=>t.key===key)
      selectTake(key==='demo'?0:index>0?index:takes.length-1)
      historyInfo(data.skipped)
    }catch{
      $('historyInfo').textContent='No se pudo leer el historial local. Usá Actualizar biblioteca para volver a consultarlo.'
      $('historyInfo').hidden=false
    }
  }
  $('reuseText').onclick=()=>{
    const take=takes[Number($('history').value)]
    if(!take?.text)return
    $('text').value=take.text
    $('text').dispatchEvent(new Event('input'))
    $('text').focus()
    status('Guion cargado. Se conservaron los ajustes del editor.')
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
    $('autoTime').checked=s.automatic===true
    $('duration').value=s.seconds
    $('note').value=s.note
    showDescription()
    estimate()
    status('Ajustes cargados. Se conservó el guion que estás editando.')
  }
  function selectTake(index){
    const {text,urls}=takes[index]
    $('takeTitle').textContent=index?'Toma '+index:'Comparar locutores'
    $('takeText').textContent=index&&!takes[index].settings?'Grabación anterior sin guion ni ajustes registrados.':text
    $('demos').hidden=index!==0
    showSettings(index)
    audio.pause()
    audio.src=urls.wav||urls.mp3
    for(const ext of ['wav','mp3']){
      const a=$(ext)
      a.download='Cero-Tickets-'+(index?'toma-'+index:chosen||'original')+'.'+ext
      a.hidden=!urls[ext]
      if(urls[ext])a.href=urls[ext]
      else a.removeAttribute('href')
    }
    $('history').value=String(index)
    highlight()
  }
  $('history').append(new Option('Muestras · Original, Seco y Fútbol',0))
  $('mp3').href=takes[0].urls.mp3
  showSettings(0)
  $('history').onchange=()=>{
    selectTake(Number($('history').value))
    if(!busy)status()
    remember()
  }
  audio.addEventListener('error',()=>{
    if($('history').value!=='0')status('El audio no está disponible. Revisá los archivos del servidor.',true)
  })
  function controls(){
    const disabled=busy||!online
    $('soundOptions').disabled=disabled||!available.length
    $('generate').disabled=disabled||!available.length||!$('text').value.trim()
    $('generate').setAttribute('aria-busy',String(busy))
    $('newVoice').disabled=disabled
    $('reuseSettings').disabled=disabled
    $('reuseText').disabled=busy
    for(const b of demos)b.disabled=busy&&online
    $('syncLibrary').disabled=busy||!allowed
    $('saveVoice').disabled=$('dismiss').disabled=busy
  }
  async function request(op,body={}){
    if(!allowed)throw Error('Abrí la página desde el generador local.')
    const response=await fetch('/sound/'+op,{method:'POST',redirect:'error',
      headers:{'Content-Type':'application/json','X-Cero-Tickets':'sound'},body:JSON.stringify(body)})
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
    await loadHistory()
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
      note:$('note').value.trim(),seconds:$('duration').valueAsNumber,automatic:$('autoTime').checked,consent:'generate'}
    if(!input.text)return
    if(input.text.split(/\s+/).length>input.seconds*4){
      status('Hay demasiadas palabras para esa duración. Aumentá los segundos o acortá la frase.',true)
      return
    }
    audio.pause()
    busy=true;controls()
    status('Generando en Sound… Dejá la página abierta hasta que termine.')
    try{
      const data=await request('render',input)
      if(!data.entry)throw Error('El servidor recibió la toma pero falta actualizar el servicio para guardar la ficha.')
      const index=addTake(data.entry)
      selectTake(index)
      remember()
      historyInfo()
      status('Toma guardada en esta PC. '+(data.warning||''))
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
