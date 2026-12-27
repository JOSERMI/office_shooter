export function normalizeName(raw, fallback, unavailable=[]) {
  const used=new Set(unavailable.map(x=>x.normalize('NFC').toLocaleLowerCase('es')))
  let s=String(typeof raw==='string'?raw:'').normalize('NFC')
    .replace(/[^\p{L}\p{N} _-]/gu,'').replace(/ +/g,' ').trim()
  if([...s].length<2 || /^bot\b/i.test(s)) s=fallback
  for(let i=1;;i++){
    const suffix=i===1?'':' '+i
    const name=[...s].slice(0,16-suffix.length).join('').trimEnd()+suffix
    if(!used.has(name.toLocaleLowerCase('es')))return name
  }
}
export function validTeams(names){
  if(!Array.isArray(names)||names.length!==2)return false
  const clean=names.map(n=>normalizeName(n,''))
  return clean.every((n,i)=>n&&n===names[i].normalize('NFC').trim().replace(/ +/g,' '))&&
    clean[0].toLocaleLowerCase('es')!==clean[1].toLocaleLowerCase('es')
}
export function teamNames(raw=[]) {
  const a=normalizeName(raw?.[0],'Marea')
  return [a,normalizeName(raw?.[1],'Forja',[a])]
}
