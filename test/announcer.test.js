import test from 'node:test'
import assert from 'node:assert/strict'
import {rifles} from './rifles.js'
import {Game} from '../src/sim.js'
import {Announcer,chooseCall} from '../src/announcer.js'
import {callouts} from '../src/callouts.js'

const me={id:0,name:'Tano',team:0}
const own=(n,chain=1)=>['Tano','Rival',0,12,false,2,n,chain,false]
const against=(n,chain=1)=>['Rival','Tano',1,12,false,2,n,chain,false]
const state=(...feed)=>({round:1,match:1,phase:'live',time:12,feed})
test('las veinte frases son alcanzables y distinguen autor, equipo, víctima y espectador',()=>{
  const keys=new Set()
  function pick(row,expected,observer=false){
    const {key}=chooseCall(row,me,1,observer)
    assert.equal(key,expected);keys.add(key)
  }
  pick(own(1),'first')
  pick(own(2),'friend',true);pick(against(2),'loss',true)
  pick(against(2),'death')
  pick(own(2),'barbudo');pick(own(3),'down');pick(own(4),'finish');pick(own(5),'smash')
  const h=own(2);h[4]=true;pick(h,'head')
  const a=own(2),b=against(2);a[8]=b[8]=true
  pick(a,'sweep');pick(b,'defeat')
  for(const [i,kind] of ['double','triple','four','five'].entries()){
    pick(own(7,i+2),kind,true);pick(against(7,i+2),kind+'Against')
  }
  pick(own(5,5),'perfect')
  assert.deepEqual(keys,new Set(Object.keys(callouts)))
})

test('la simulación de diez puestos anuncia la mejor racha sin repetir snapshots',()=>{
  const g=rifles(new Game(0,771,false,5)),p=g.players[g.join('Tano')],a=new Announcer()
  g.phase='live';a.read(g,p,0,true)
  const shoot=i=>g.shoot(p,{victim:g.players[i],head:true})
  shoot(5);a.read(g,p,100,true)
  assert.equal(a.take(133,false),undefined)
  assert.equal(a.take(180,false),'first')
  shoot(6);a.read(g,p,440,true)
  assert.equal(a.take(600,true),undefined)
  shoot(7);shoot(8);shoot(9)
  a.read(g.snapshot(),p,800,true)
  assert.equal(a.take(1350,false),'perfect')
  a.read(g.snapshot(),p,1500,true)
  assert.equal(a.take(1800,false),undefined)
})

test('anuncios simultáneos, prioridad y vencimiento durante una pausa',()=>{
  const a=new Announcer()
  a.read(state(),me,0,true)
  a.read(state(against(4),own(3,3),own(2,2)),me,100,true)
  a.read(state(against(5)),me,150,true)
  assert.equal(a.take(210,false),'triple')
  a.read(state(own(6,4)),me,250,true)
  assert.equal(a.take(800,true),undefined)
  assert.equal(a.take(2600,false),undefined)
  a.read({...state(own(7)),time:16},me,2700,true)
  assert.equal(a.take(3000,false),undefined)
})

test('reconexión, mute, nueva ronda y revancha descartan el historial',()=>{
  const a=new Announcer()
  a.read(state(own(1)),me,0,true)
  assert.equal(a.take(300,false),undefined)
  a.read(state(own(2)),me,310,false)
  a.read(state(own(2)),me,500,true)
  assert.equal(a.take(600,false),undefined)
  a.read(state(own(3,3)),me,610,true)
  a.read({...state(),round:2},me,650,true)
  assert.equal(a.take(800,false),undefined)
  a.read({...state(own(1)),round:2},me,900,true)
  assert.equal(a.take(1100,false),'first')
  a.read({...state(own(4,4)),match:2},me,1300,true)
  assert.equal(a.take(1450,false),undefined)
  a.reset();a.read(state(own(5,5)),me,1550,true)
  assert.equal(a.take(1800,false),undefined)
})

test('modo destacados, galería y silenciamiento con un aviso en espera',()=>{
  const a=new Announcer()
  a.read(state(),me,0,true)
  a.read(state(own(2)),me,100,true,true)
  assert.equal(a.take(300,false),undefined)
  a.read(state(own(3,2)),me,400,true,true)
  assert.equal(a.take(500,false),'double')
  a.read({...state(own(4,3)),range:true},me,600,true)
  assert.equal(a.take(800,false),undefined)
  a.read(state(own(5,4)),me,900,true)
  a.read(state(own(5,4)),me,920,false)
  assert.equal(a.take(1200,false),undefined)
})
