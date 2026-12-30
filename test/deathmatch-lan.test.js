import test from 'node:test'
import assert from 'node:assert/strict'
import {Room,RuleError} from '../src/room.js'
import {lineupSeconds} from '../src/sim.js'
import {startHost,connect} from './peers.js'

test('rondas por defecto y duración validada por el anfitrión',()=>{
  assert.equal(new Room('X').minutes,0)
  for(const minutes of [-1,6,8,12,'5',true])assert.throws(()=>new Room('X',{minutes}),RuleError)
  for(const minutes of [1,5,7,9,10]){
    const room=new Room('X',{minutes,beacon:true})
    assert.equal(room.info().minutes,minutes)
    assert.equal(room.info().beacon,false)
  }
})
test('en Deathmatch una plaza libre puede incorporarse sin revivir ni llevarse los puntos del bot',()=>{
  const r=new Room('Z',{size:1,minutes:5})
  r.join('Cami').ready=true;r.start()
  const g=r.game,p=g.players[3]
  g.left=0;r.tick(0)
  p.kills=3;g.score[1]=3;p.hp=0;p.deathAt=g.step
  const m=r.join('Tano')
  assert.equal(m.late,false);assert.equal(m.id,3)
  assert.equal(p.kills,0);assert.equal(p.hp,0)
  for(let i=0;i<240;i++)r.tick(i)
  assert.equal(p.hp,100)
  assert.equal(g.score[1],3)
  assert.equal(r.results.departures[0].kills,3)
  r.reserve(m,250);r.tick(30251)
  assert.equal(p.bot,true)
})

test('partida LAN de cinco minutos, puntaje final empatado y revancha con todos los contadores a cero',async t=>{
  let pump
  const h=await startHost({schedule:fn=>{pump=fn;return ()=>{}},sendEvery:60})
  const a=await connect(h,true),b=await connect(h)
  t.after(()=>{a.ws.terminate();b.ws.terminate();h.server.close()})
  a.send('create',{minutes:5,size:1,fill:false})
  const {code}=await a.next('seat')
  b.send('join',{code})
  await b.next('seat')
  let tick=0
  async function until(end){
    while(tick<end){
      pump(++tick,Date.now())
      if(tick%60===0)await new Promise(resolve=>setImmediate(resolve))
    }
  }
  for(const match of [1,2]){
    a.send('ready',{value:true});b.send('ready',{value:true})
    await a.next('room',r=>r.members.length===2&&r.members.every(m=>m.ready))
    a.send('start')
    await a.next('room',r=>r.phase==='ready'&&r.match===match)
    const state=b.next('state',s=>s.match===match&&s.phase==='live')
    await until(tick+lineupSeconds*60+240)
    const g=await state
    assert.equal(g.minutes,5);assert.equal(g.round,1)
    assert.deepEqual(g.score,[0,0])
    if(match===1){
      const result=a.next('state',s=>s.phase==='match')
      await until(18300+lineupSeconds*60)
      assert.equal((await result).winner,-1)
      a.send('results')
      const history=await a.next('results')
      assert.equal(history.matches[0].mode,'Deathmatch · 5 min')
      assert.equal(history.matches[0].seconds,300)
    }
  }
})
