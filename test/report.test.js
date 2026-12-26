import test from 'node:test'
import assert from 'node:assert/strict'
import {bulletin} from '../src/notices.js'
import {callouts} from '../src/callouts.js'
import {Announcer,chooseCall} from '../src/announcer.js'
import {segments} from '../src/recordings.js'
import {captions,line,links,localVoice,partsFor,pronunciation,Reporter} from '../src/report.js'

const read=parts=>parts.map(x=>typeof x==='string'?segments.get(x)?.text||captions[x]:x.text)
test('el nombre asignado se pronuncia con tildes, guiones, código y sufijo de duplicado',()=>{
  for(const [a,b] of [['BOT · Río',['Río']],['MaRTiN 2',['Martín','2']],['Tano_X7',['Tano','x','7']],
    ['Juan-Pablo',['Juan','Pablo']],['P10',['p','1','0']],['Gabí',['Gabi']]]){
    const p=pronunciation(a)
    assert.equal(p.speech,'')
    assert.deepEqual(read(p.spelling),b)
  }
  assert.equal(pronunciation('BOT · Río').name,'Río')
  assert.deepEqual(read(pronunciation('Peña').spelling),['p','e','ñ','a'])
  assert.equal(pronunciation('n'.repeat(80)).name.length,16)
})
test('un alias libre tiene voz local o deletreo y nunca se interpreta como nombre de audio',()=>{
  const c=line('finished','constructor','BOT · Mora')
  assert.equal(c.text,'constructor liquidó a Mora')
  const cloud={lang:'es-AR',localService:false}
  const v={lang:'es-AR',localService:true}
  assert.equal(localVoice([cloud,{lang:'es-MX',localService:true},v]),v)
  assert.equal(localVoice([cloud,{lang:'en-US',localService:true}]),undefined)
  assert.deepEqual(partsFor(c,cloud),partsFor(c,null))
  const [first,link,last]=partsFor(c,v)
  assert.equal(first.voice,v)
  assert.equal(first.text,'constructor')
  assert.equal(link,'finished')
  assert.equal(segments.get(last).text,'Mora')
  assert.deepEqual(read(partsFor(c,null)),[...'constructor','liquidó a','Mora'])
  assert.equal(partsFor(line('shot','東京','Mati'),null),null)
  assert.equal(line('shot','---','').text,captions.friend)
})
test('la baja corriente y el duelo anuncian ambos nombres y rotan los once verbos',()=>{
  const r=new Reporter(),keys=new Set()
  for(let i=0;i<11;i++){
    const c=r.report({key:i?'death':'first',round:1,number:i+1,priority:i?6:9,wipe:!i,from:'Nico',to:'Flor'},true)
    keys.add(c.key)
    assert.equal(bulletin(['Nico','Flor',0,12,false,2,i+1,1,!i],1).verb,captions[c.key])
    assert.equal(c.text,'Nico '+captions[c.key]+' Flor')
    assert.equal(read(partsFor(c,null)).join(' '),c.text)
  }
  assert.deepEqual(keys,new Set(links))
})
test('las 50 expresiones se pueden escuchar, con o sin nombres y con rachas del rival',()=>{
  const r=new Reporter(),keys=new Set(links)
  for(const key of Object.keys(callouts)){
    const c={key,from:'Tano',to:'Juli',priority:12}
    for(let i=0;i<5;i++){
      const anonymous=r.report(c,false)
      assert.equal(anonymous.parts.length,1)
      keys.add(anonymous.key)
    }
  }
  assert.deepEqual(keys,new Set(Object.keys(captions)))
  const rival=chooseCall(['BOT · Mora','Tano',1,5,false,1,3,3],{name:'Tano',team:0},2)
  const rivalReporter=new Reporter()
  const say=()=>rivalReporter.report({...rival,from:'BOT · Mora'},true).text
  assert.equal(say(),'Mora · ¡Triplete rival!')
  assert.equal(say(),'Mora · ¡Tres al hilo, che!')
})
test('el aviso elegido conserva al autor de la mejor jugada aunque cambie el historial',()=>{
  const a=new Announcer(),r=new Reporter(),me={id:0,team:0,name:'Tano'}
  const g={round:1,time:12,match:1,feed:[],phase:'live'}
  a.read(g,me,0,true)
  g.feed=[['Nico','Pato',0,12,false,2,4,1],['Flor','Agus',0,12,false,2,3,3]]
  a.read(g,me,100,true)
  g.feed[1][0]='Otro'
  assert.equal(a.take(200,false,c=>r.report(c,true)).text,'Flor · ¡Triplete!')
  assert.equal(a.take(300,false),undefined)
})
