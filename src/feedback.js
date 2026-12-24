export function filters(ceiling,p){
 const enabled=ceiling===true&&p.tactical===true
 return {blood:enabled&&p.blood===true,voice:enabled&&p.voice===true,language:enabled&&p.language===true}
}
export function feedback(node,audio,prefs){
 let cycle='',hurt=false,lastBreath=0
 return function(g,p,allowed,active){
   const f=filters(allowed,prefs),key=[g.match,g.round,p.id,f.blood,active].join('/')
   if(cycle!==key){node.replaceChildren();cycle=key;lastBreath=0;hurt=false}
   if(!active)return
   if(p.hurt&&!hurt){
     if(f.voice)audio.play('effort',0,.58)
     for(let i=0;i<8;i++){
       const dot=document.createElement('i')
       dot.className=f.blood?'stain':'spark'
       const a=(i+g.step)*2.4
       dot.style.left=(50+44*Math.sin(a))+'%';dot.style.top=(50+43*Math.cos(a))+'%'
       node.append(dot)
       dot.onanimationend=()=>dot.remove()
       if(node.childElementCount>24)node.firstChild.remove()
     }
     if(prefs.subtitles){
       const text=document.createElement('b')
       text.textContent=f.language?'¡Mierda, me dieron!':'Impacto recibido'
       node.append(text);text.onanimationend=()=>text.remove()
     }
   }
   hurt=!!p.hurt
   if(f.voice&&p.hp<35&&g.time>lastBreath){
      audio.play('breath',0,.38);lastBreath=g.time+4
   }
 }
}
