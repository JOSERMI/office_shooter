import {styles,outfit,sameLook} from './skin.js'
import {wearsCape} from './cape.js'
import {weapons,KNIFE} from './arsenal.js'

const $=id=>document.getElementById(id)
export function portrait(index){
  const icon=document.createElement('i')
  icon.className='portrait'
  if(index===7)icon.classList.add('doom')
  else icon.style.backgroundPosition=(index%4)*100/3+'% '+Math.floor(index/4)*100/3+'%'
  icon.setAttribute('aria-hidden','true')
  return icon
}
function picker(id,pick){
  const choices=styles.map(({name,subtitle,kit})=>{
    const btn=document.createElement('button')
    btn.type='button';btn.title=name+' · '+subtitle
    btn.setAttribute('aria-label',name)
    btn.dataset.skin=kit.style
    btn.append(portrait(kit.style))
    btn.onclick=()=>pick({...kit})
    return btn
  })
  $(id).replaceChildren(...choices)
  return current=>choices.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(current.style===i)))
}
export function roomLooks(send,edit){
  let local,own,team
  const apply=skin=>send('skin',{skin})
  const select=picker('quickLooks',apply)
  $('resetQuick').onclick=()=>apply(local)
  $('editQuick').onclick=()=>edit(own,team,apply)
  return (mine,saved,side,waiting,standard)=>{
    const panel=$('roomLooks')
    panel.hidden=!waiting
    if(!waiting)return
    local=saved;team=side;own=outfit(mine.skin)
    const entry=styles[own.style]
    $('quickName').textContent=entry.name
    $('quickDesc').textContent=standard?'Uniforme fijo en esta partida':
      $('glove').options[own.glove].text+' · '+$('paint').options[own.paint].text
    $('quickFace').replaceChildren(portrait(own.style))
    $('quickLooks').hidden=$('quickActions').hidden=standard
    $('resetQuick').disabled=sameLook(own,local)
    if(!standard)select(own)
  }
}
export function closet(scene,getMap,getLook,save){
  let confirm,rotation=0,closeUp=false
  const dialog=$('dressing')
  const sample=$('sampleMotion')
  const fields=['style','glove','paint']
  const read=()=>Object.fromEntries(fields.map(k=>[k,$(k).selectedIndex]))
  const select=picker('allLooks',set)
  $('style').replaceChildren(...styles.map(({name})=>new Option(name)))
  for(const a of weapons)$('exampleWeapon').add(new Option(a.name+' · '+a.type))
  function preview(){
    const kit=read(),entry=styles[kit.style],arm=weapons[$('exampleWeapon').selectedIndex]
    select(kit)
    $('fanModel').hidden=!wearsCape(kit.style)
    if(!wearsCape(kit.style))fan(false)
    $('skinTitle').textContent=entry.name
    $('skinSub').textContent=entry.subtitle
    $('outfitFace').replaceChildren(portrait(kit.style))
    const stats=[['Daño base',arm.power+(arm.pellets>1?' × '+arm.pellets:''),arm.power/82],
      ['Alcance',arm.range+' m',arm.range/55],arm.id===KNIFE?['Uso','Ilimitado',1]:['Cargador',arm.mag,arm.mag/30]]
    $('weaponStats').replaceChildren(...stats.map(([label,value,fraction])=>{
      const row=document.createElement('div'),line=document.createElement('i'),n=document.createElement('b')
      line.style.setProperty('--value',fraction*100+'%');n.textContent=value
      row.append(label,line,n)
      return row
    }))
    scene.preview(getMap(),$('previewTeam').selectedIndex,kit,arm.id,rotation,closeUp,sample.value)
  }
  function set(kit){
    for(const k of fields)$(k).selectedIndex=kit[k]
    preview()
  }
  function open(kit,team,apply){
    sample.value=''
    rotation=0;confirm=apply;zoom(false);fan(false)
    $('previewTeam').selectedIndex=team;$('exampleWeapon').selectedIndex=2
    $('saveStyle').textContent=apply?'Usar en esta partida':'Guardar vestuario'
    $('previewHint').textContent=apply?'Solo para esta partida. Tu vestuario guardado se conserva.':'La facción y el arma son solo para la vista previa.'
    dialog.showModal();dialog.scrollTop=0;set(kit)
  }
  $('closet').onclick=()=>open(getLook(),0)
  function fan(value){
    $('fanModel').setAttribute('aria-pressed',String(value))
    $('fanModel').textContent=value?'Parar viento':'Probar capa'
    scene.wind(value)
  }
  $('fanModel').onclick=()=>{
    const enabled=$('fanModel').getAttribute('aria-pressed')!=='true'
    if(enabled){sample.value='';rotation=2;zoom(false);preview()}
    fan(enabled)
  }
  function zoom(value){
    closeUp=value
    $('zoomModel').textContent=value?'Alejar':'Acercar'
    $('zoomModel').setAttribute('aria-pressed',String(value))
  }
  sample.onchange=()=>{if(sample.value){fan(false);zoom(false)}}
  $('zoomModel').onclick=()=>{sample.value='';zoom(!closeUp);preview()}
  $('turnModel').onclick=()=>{rotation=(rotation+1)%4;preview()}
  $('cancelStyle').onclick=()=>dialog.close()
  $('saveStyle').onclick=()=>{(confirm??save)(read());dialog.close()}
  dialog.onchange=preview
  dialog.onclose=()=>{
    confirm=null;fan(false)
    if($('hud').hidden)scene.preview(getMap(),0,getLook())
  }
  return open
}
