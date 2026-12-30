import test from 'node:test'
import assert from 'node:assert/strict'
import {rifles} from './rifles.js'
import {Room} from '../src/room.js'
import {Game} from '../src/sim.js'
test('un humano con el mismo alias que el bot se distingue en el aviso de baja',()=>{
  const g=rifles(new Game()),p=g.players[g.join('Atlas')]
  g.shoot(p,{victim:g.players[3],head:true})
  assert.deepEqual(g.feed[0].slice(0,2),['Atlas','BOT · Atlas'])
})

test('Marea sigue arriba 2 a 1 al cambiar de lado, aun con otros nombres',()=>{
  const r=new Room('X',{teams:['Sur','Norte']})
  r.join('Jugador').ready=true;r.start()
  const g=r.game,p=g.players[0]
  const z=p.z
  p.kills=3;g.score=[2,1];g.spawn()
  assert.equal(p.z,-z)
  assert.deepEqual(g.snapshot().teams,['Sur','Norte'])
  assert.equal(g.score[p.team],2)
  assert.equal(p.kills,3)
})
function duel(){
  const g=rifles(new Game())
  for(const p of g.players){p.bot=false;p.hp=p.id%3?0:100}
  g.phase='live';g.left=0
  return g
}
test('vida total, repetición y desempate corto por centro',()=>{
  const g=duel()
  g.players[3].hp=90;g.tick()
  assert.equal(g.reason,'Vida restante')
  assert.deepEqual(g.score,[1,0])
  for(let i=0;i<2;i++){g.spawn();g.phase='live';g.left=0;g.tick()}
  g.spawn();assert.ok(g.sudden)
  g.phase='live';g.left=25;g.players[0].z=3.8
  for(let i=0;i<180;i++)g.tick()
  assert.equal(g.reason,'Control del centro')
  assert.equal(g.winner,0)
})
test('el último paso admite baja simultánea y emite solo un final',()=>{
  const g=duel(),a=g.players[0],b=g.players[3]
  a.u=b.u={fire:true}
  g.trace=p=>({victim:p===a?b:a,head:true})
  const ends=[]
  g.emit=k=>{if(k==='result')ends.push(k)}
  g.tick();g.tick()
  assert.deepEqual([a.hp,b.hp,g.winner],[0,0,-1])
  assert.equal(ends.length,1)
})
test('resultado de 4 a 3 en eliminación',()=>{
  const g=duel()
  g.score=[3,3];g.players[3].hp=0
  g.tick()
  assert.equal(g.phase,'match');assert.deepEqual(g.score,[4,3])
})

test('asistencia, baja, daño efectivo limitado, sin duplicar objetivo o eliminación',()=>{
  const g=rifles(new Game()),[a,b,,v]=g.players
  a.bot=b.bot=false
  g.shoot(a,{victim:v,head:false})
  g.shoot(b,{victim:v,head:true});g.shoot(b,{victim:v,head:true})
  assert.deepEqual([a.assists,a.damage,a.points,b.kills,b.damage,b.points,v.deaths],[1,34,40,1,66,100,1])
  g.objective(b,'center');g.objective(b,'center')
  assert.equal(b.points,250)
  assert.deepEqual(g.score,[0,0])
})

import {standings} from '../src/board.js'
test('Tab agrupa seis alias, bots, vivos, estadísticas y oculta la vida rival',()=>{
  const g=new Game()
  g.players[4].name='ABCDEFGHIJKLMNOP'
  g.players[4].points=200
  const result=standings(g,0)
  assert.equal(result.rows[0].values.length,3)
  assert.ok(result.best.startsWith('ABCDEFGHIJKLMNOP'))
  assert.match(result.rows[1].label,/3 en pie/)
  assert.equal(result.rows[1].values[0].length,8)
})

import {columns} from '../src/board.js'
import {verdict} from '../src/outcome.js'
test('el final se muestra desde la perspectiva de cada equipo con las columnas correctas',()=>{
  const g=new Game()
  g.phase='match';g.winner=1;g.score=[2,4]
  assert.equal(verdict(g,0),'Derrota')
  assert.equal(verdict(g,3),'Victoria')
  g.winner=-1;g.minutes=7;g.score=[1,1]
  assert.equal(verdict(g,0),'Empate')
  Object.assign(g.players[0],{kills:1,deaths:3,assists:2,damage:142,points:180})
  const team=standings(g,0).rows[0]
  assert.deepEqual(columns,['Player','Kills','Deaths','Assists','Damage','Objectives','Points','Ping (ms)'])
  assert.deepEqual(team.values[0].slice(1,7),[1,3,2,142,0,180])
  assert.match(team.label,/1 Kill$/)
})
