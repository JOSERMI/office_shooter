import test from 'node:test'
import assert from 'node:assert/strict'
import {rifles} from './rifles.js'
import {Game} from '../src/sim.js'
import {bulletin} from '../src/notices.js'

test('la racha persiste al salir la primera baja del historial y se reinicia cada ronda',()=>{
  const g=rifles(new Game(0,771,false,5))
  const p=g.players[g.join('Sol')]
  for(let i=0;i<5;i++){
    g.time+=9
    g.shoot(p,{victim:g.players[5+i],head:true})
    const entry=g.snapshot().feed[0]
    assert.deepEqual(entry.slice(6),[i+1,i+1,i===4])
    assert.equal(bulletin(entry,g.round).title,['Primera baja','¡Doble baja!','¡Triplete!','¡Cuatro al hilo!','¡Se bajó a los cinco!'][i])
  }
  g.spawn();rifles(g)
  g.shoot(p,{victim:g.players[5],head:true})
  assert.deepEqual(g.feed[0].slice(6),[1,1,false])
})
test('racha individual con ventana móvil, barrida de equipo y alias de ambos lados',()=>{
  const g=rifles(new Game())
  g.shoot(g.players[0],{victim:g.players[3],head:true})
  g.shoot(g.players[1],{victim:g.players[4],head:true})
  assert.equal(g.feed[0][7],1)
  g.time+=10.2
  g.shoot(g.players[0],{victim:g.players[5],head:true})
  const b=bulletin(g.feed[0],1)
  assert.equal(b.title,'¡Los barrieron!')
  assert.equal(b.to,'BOT · Roco')
  assert.equal(b.from,'BOT · Vega')
  assert.match(b.detail,/cabeza/)
  assert.deepEqual(Array.from({length:6},(_,i)=>bulletin(['A','B',0,0,false,1,i+1,i?2:1],1).verb),
    ['mató a','liquidó a','hizo puré a','mandó a ver al Barbudo a','reventó a','le dio fin a'])
})
