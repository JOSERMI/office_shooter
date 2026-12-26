import {alphabet,names,sayings} from './recordings.js'
import {callouts} from './callouts.js'

const fold=s=>s.toLowerCase().normalize('NFD').replace(/n\u0303/g,'ñ').replace(/\p{M}/gu,'')
const roster=new Map(names.map(([key,text])=>[fold(text),key]))
const codes=new Map(alphabet.map(([key,c])=>[c,key]))
export const links=sayings.slice(0,11).map(([key])=>key)
export const linkFor=(round,n)=>links[(round+n-2)%links.length]
const phrases=Object.fromEntries(sayings.map(([key,label])=>[key,label]))
export const captions={...callouts,...phrases}

// Only strings from the normalized match feed can become names. Keep Ñ,
// duplicate suffixes and numeric handles. Never treat names as clip keys.
export function pronunciation(label){
  const name=[...label.replace(/^BOT · /,'').normalize('NFC')].slice(0,16).join('')
    .replace(/[^\p{L}\p{N} _-]/gu,'').trim()
  const words=fold(name).match(/[\p{L}]+|[\p{N}]+/gu)||[]
  const spelling=[]
  let unknown=false
  for(const word of words){
    const id=roster.get(word)
    if(id){spelling.push(id);continue}
    const letters=[...word].map(c=>codes.get(c))
    if(!letters.every(Boolean))return {name,spelling:[],speech:name}
    if(/[a-zñ]{2}/.test(word))unknown=true
    spelling.push(...letters)
  }
  return {name,spelling,speech:unknown?name.replace(/[_-]+/g,' '):''}
}

export function line(key,from='',to=''){
  const phrase=captions[key]
  const a=pronunciation(from),b=pronunciation(to)
  if(links.includes(key)){
    if(!a.name||!b.name)return line('friend')
    return {key,text:a.name+' '+phrase+' '+b.name,parts:[a,key,b]}
  }
  if(!a.name)return {key,text:phrase,parts:[key]}
  return {key,text:a.name+' · '+phrase,parts:[a,key]}
}

// No browser default. Some providers return cloud voices in the same list.
export function localVoice(voices){
  const local=voices.filter(v=>v.localService===true&&/^es(?:[-_]|$)/i.test(v.lang))
  return local.find(v=>/^es[-_]AR$/i.test(v.lang))||local[0]
}

// Resolve only when a cue actually wins. A single unsupported word must
// never leave an unfinished "liquidó a" or an unrelated player name.
export function partsFor(cue,voice){
  const parts=[]
  for(const part of cue.parts){
    if(typeof part==='string'){parts.push(part);continue}
    if(part.speech&&voice?.localService===true)parts.push({text:part.speech,voice,backup:part.spelling})
    else if(part.spelling.length)parts.push(...part.spelling)
    else return null
  }
  return parts
}

const variants={
  first:['first','firstMate','firstOffice'],
  double:['double','twoForOne','twoMate'],
  triple:['triple','threeMate','threeOffice'],
  four:['four','fourMate','fourOffice'],
  five:['five','fiveMate','fiveOffice'],
  perfect:['perfect','fiveOffice','fiveMate','machine'],
  doubleAgainst:['doubleAgainst','twoMate'],
  tripleAgainst:['tripleAgainst','threeMate'],
  fourAgainst:['fourAgainst','fourOffice'],
  fiveAgainst:['fiveAgainst','fiveOffice'],
  sweep:['sweep','clean','smoked'],defeat:['defeat','charge'],
  death:['death','chair','taxi','out'],loss:['loss','mate'],
  head:['head','forehead'],friend:['friend','smoked'],
  down:['down','out'],finish:['finish','taxi'],smash:['smash','mate'],barbudo:['barbudo','chair']
}
export class Reporter {
  counts=new Map()
  pick(group,choices){
    const i=this.counts.get(group)||0
    this.counts.set(group,(i+1)%choices.length)
    return choices[i]
  }
  report({key,from,to,wipe,priority,round,number},named){
    // Even the first kill is a wipe in a duel. Call both players there.
    if(named&&(priority<9||wipe&&key==='first')){
      return {...line(linkFor(round,number),from,to),fallback:key}
    }
    const selected=this.pick(key,variants[key])
    return {...line(selected,named?from:''),fallback:selected}
  }
}
