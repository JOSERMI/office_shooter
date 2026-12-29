import test from 'node:test'
import assert from 'node:assert/strict'
import {lineup} from '../src/lineup.js'
import {styles} from '../src/skin.js'

function harness(){
  const jobs=[],made=[]
  let playing=false
  const stage=lineup(Promise.resolve(),(team,kit,near)=>made.push([team,kit.style,near]),()=>playing,cb=>jobs.push(cb))
  async function tick(){
    await Promise.resolve()
    assert.equal(jobs.length,1)
    jobs.shift()()
    await Promise.resolve()
  }
  return {stage,tick,jobs,made,start(){playing=true}}
}
const player=(id,style)=>({id,skin:styles[style].kit})

test('prepara una sola variante por cuadro, sin duplicar el uniforme ni armar al jugador local',async()=>{
  const {stage,tick,made,jobs}=harness()
  const group=[player(0,9),player(1,3),player(2,3),player(5,3)]
  stage(group,5,0)
  for(let i=1;i<=4;i++){
    await tick()
    assert.equal(made.length,i)
    stage(group,5,0)
  }
  assert.deepEqual(made,[[0,3,false],[0,3,true],[1,3,false],[1,3,true]])
  assert.equal(jobs.length,0)
})

test('cambiar de plaza o conjunto reemplaza lo pendiente y empezar la partida cancela la cola',async()=>{
  const {stage,tick,made,jobs,start}=harness()
  stage([player(1,7)],3,0)
  await tick()
  stage([player(3,13)],3,0)
  await tick()
  start()
  await tick()
  assert.deepEqual(made,[[0,7,false],[1,13,false]])
  assert.equal(jobs.length,0)
})

test('al irse de la sala se descartan las apariencias que faltan preparar',async()=>{
  const {stage,tick,made,jobs}=harness()
  stage([player(3,8)],3,0)
  await tick()
  stage(null)
  await tick()
  assert.deepEqual(made,[[1,8,false]])
  assert.equal(jobs.length,0)
})

import {spawnPreview} from '../src/lineup.js'

test('la precarga ubica al jugador y su equipo actual sin tocar la sala ni simular entradas',()=>{
  for(const size of [1,2,3,4,5]){
    const local=Math.max(3,size)
    const members=[player(0,7),player(local,8)]
    if(size>1)members.push({...player(local+1,13),skin:{...styles[13].kit,hp:0,x:999}})
    const snapshot=JSON.stringify(members)
    const {game,local:id}=spawnPreview(0,styles[4].kit,{size,local,members})
    assert.equal(id,local)
    assert.equal(game.players[id].style,8)
    assert.equal(game.players[id].team,1)
    assert.notEqual(game.players[0].style,7)
    if(size>1){
      assert.equal(game.players[id+1].style,13)
      assert.equal(game.players[id+1].hp,100)
      assert.notEqual(game.players[id+1].x,999)
    }
    assert.equal(game.step,0)
    assert.equal(JSON.stringify(members),snapshot)
  }
})
