import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {exportMatches} from '../src/results.js'

test('historial acotado, privado y separado de la simulación y la sala vecina',()=>{
  const r=new Room('A',{allowExport:true,teams:['Alfa','Bravo']})
  const m=r.join('Nombre')
  for(let i=1;i<=12;i++){
    m.ready=true;r.start()
    const g=r.game
    g.phase='live';g.time=51;g.score=[3,0];g.players[0].points=i
    for(const p of g.players)if(p.team===1)p.hp=0
    r.tick(1);r.tick(2)
    g.score[0]=0;g.players[0].points=-1
  }
  const {matches}=r.results
  assert.equal(r.results.allowExport,true)
  assert.equal(matches.length,10)
  assert.deepEqual(matches.map(x=>x.match),[12,11,10,9,8,7,6,5,4,3])
  assert.equal(matches[0].players[0].points,12)
  assert.equal(matches[0].score[0],4)
  assert.equal(matches[0].seconds,51)
  assert.equal(exportMatches(matches,true)[0].players[0].name,'Nombre')
  assert.doesNotMatch(JSON.stringify(exportMatches(matches)),/Nombre|Alfa|Bravo|ticket|uid|ping|skin|ammo/)
  assert.equal(r.info().results,undefined)
  assert.equal(new Room('B').results.matches.length,0)
  r.results.clear();assert.equal(r.results.matches.length,0)
})

test('aportes de quien deja la partida y de quien lo reemplaza',()=>{
  const r=new Room('A',{size:1})
  const a=r.join('Mar')
  a.ready=true;r.start()
  const g=r.game
  g.players[0].damage=41
  r.disconnect(a)
  g.phase='live';g.players[0].damage=13;g.players[3].hp=0;g.score=[3,0]
  r.tick(1)
  const {players}=r.results.matches[0]
  assert.equal(players.find(p=>p.name==='Mar').damage,41)
  assert.equal(players.find(p=>p.bot&&p.team===0).damage,13)
})
