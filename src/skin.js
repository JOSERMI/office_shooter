// Keep the first three IDs stable for wardrobes saved before P14.
export const styles=[
  ['Chaqueta','Patrulla',0,0,'#3f9eb7'],
  ['Faena','Brigada',1,1,'#f0a454'],
  ['Táctico','Incursión',2,2,'#87a382'],
  ['Argentina','La diez',0,0,'#83d5f7'],
  ['Belgrano','El Pirata · Córdoba',0,1,'#29b6df'],
  ['Sin remera','Verano',1,0,'#ee9568'],
  ['El Oso','Pecho de lana',1,2,'#cb864f'],
  ['Doctor Doom','Señor de Latveria',2,1,'#398968'],
  ['Sistemas','Soporte técnico',0,0,'#68cbb9'],
  ['Gerencia','After office',1,1,'#cd3154'],
  ['Jesús','El Nazareno',1,2,'#efc479'],
  ['Zombi','Turno noche',2,2,'#a5c969'],
  ['Fentanilo','Infectado',0,2,'#ba86ef'],
  ['El Topo','Lobo con piel de cordero',2,0,'#e7cfad']
].map(([name,subtitle,glove,paint,color],style)=>({name,subtitle,color,kit:{style,glove,paint}}))

export function outfit(data){
  const id=(k,count=3)=>Number.isInteger(data?.[k])&&data[k]>=0&&data[k]<count?data[k]:0
  return {style:id('style',styles.length),glove:id('glove'),paint:id('paint')}
}
export function sameLook(a,b){
  return a.style===b.style&&a.glove===b.glove&&a.paint===b.paint
}
