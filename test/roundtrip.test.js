import test from 'node:test'
import assert from 'node:assert/strict'
import {startHost,connect} from './peers.js'
import {encode,decode} from '../src/protocol.js'
import {Game} from '../src/sim.js'
import {equip} from '../src/arsenal.js'

for(const [map,size] of [[0,1],[1,2],[0,3],[1,4],[0,5],[1,5]])test('partida completa y revancha · mapa '+map+' · '+size+'v'+size,async t=>{
  // Keep the real 60 Hz rules and WebSockets. Drive the clock from the test,
  // sampling less often to avoid benchmarking the local socket queues here.
  let step,tick=0
  const host=await startHost({schedule:fn=>{step=fn;return ()=>{}},sendEvery:60})
  const clients=[]
  t.after(()=>{for(const c of clients)c.ws.terminate();host.server.close()})
  let code,local,layout
  for(let i=0;i<size*2;i++){
    const c=await connect(host,!i)
    c.send(i?'join':'create',{code,map,size,name:'Luna',fill:false})
    c.seat=await c.next('seat');code=c.seat.code
    clients.push(c)
  }
  const a=clients[0]
  function seatLocal(){
    for(const p of local.players)if(p.bot)p.hp=0
  }
  async function start(){
    local=new Game(map,771,false,Math.max(3,size))
    for(const c of clients)assert.equal(local.join('Luna'),c.seat.id)
    seatLocal()
    for(const c of clients)c.send('ready',{value:true})
    await a.next('room',r=>r.members.length===2*size&&r.members.every(m=>m.ready))
    a.send('start')
    return a.next('room',r=>r.phase==='ready'&&r.match===(tick?2:1))
  }
  let pulse=performance.now()
  async function advance(n,id,frames){
    for(let i=0;i<n;i++){
      // A 4,410-step fast-forward must not enqueue 73 snapshots per seat
      // in a single turn. Let real sockets drain at each publication.
      if(i&&tick%60===0)await new Promise(resolve=>setImmediate(resolve))
      step(++tick,Date.now())
      if(local.phase==='match')continue
      const round=local.round
      for(const p of local.players)p.u=p.id===id?decode(frames[i]):{}
      local.tick()
      if(local.round!==round)seatLocal()
    }
    await new Promise(resolve=>setImmediate(resolve))
  }
  async function sample(){
    // Quiet players also send heartbeats in the browser. Preserve the
    // production idle timeout even when a test machine is slow.
    if(performance.now()-pulse>=1500){
      pulse=Math.floor(performance.now())
      await Promise.all(clients.map(c=>{
        c.send('ping',{at:pulse})
        return c.next('pong',m=>m.at===pulse)
      }))
    }
    const start=tick,target=start+60-start%60
    const states=clients.map(c=>c.next('state',m=>m.tick===target).catch(error=>{
      throw new Error('Plaza '+c.seat.id+', tick '+target+', socket '+c.ws.readyState,{cause:error})
    }))
    await advance(60-start%60)
    const results=await Promise.all(states)
    // Each room draws its own supplies and weapons. Feed only the initial
    // placement to the reference simulation, never a player's state or live power.
    const key=results[0].match+'/'+results[0].round
    if(layout!==key){
      assert.equal(results[0].phase,'ready')
      local.pickups=results.slice(0,2).flatMap((view,team)=>{
        assert.equal(view.pickups.length,3)
        assert.ok(view.pickups.every(q=>q.team===team))
        return view.pickups
      })
      // A seat only knows what is in its own hands.
      for(const [i,view] of results.entries()){
        const id=clients[i].seat.id
        equip(local.players[id],view.players[id].weapon)
      }
      layout=key
    }
    for(const [i,g] of results.entries()){
      assert.equal(g.phase,local.phase)
      assert.equal(g.round,local.round)
      assert.deepEqual(g.score,local.score)
      assert.deepEqual(g.sides,local.sides)
      const id=clients[i].seat.id
      assert.deepEqual(g.pickups,local.pickups.filter(q=>q.team===local.players[id].team))
      assert.equal(g.players[id].boostUntil,local.players[id].boostUntil)
      for(const key of ['x','z','hp','points','ammo'])
        assert.ok(Math.abs(g.players[id][key]-local.players[id][key])<.001,key)
    }
    return results
  }
  async function until(phase){
    for(let i=0;i<85;i++){
      const states=await sample()
      if(states[0].phase===phase)return states
    }
    throw Error('No se llegó a '+phase)
  }
  for(const match of [1,2]){
    await start()
    for(const g of await sample()){
      assert.equal(g.match,match)
      assert.deepEqual(g.score,[0,0])
      assert.ok(g.players.every(p=>!p.points))
    }
    let round=0
    const expected=[0,0]
    for(const team of match===1?[0,0,1,0,0]:[1,1,1,1]){
      for(let draw=0;draw<2;draw++){
        round++
        await until('live')
        await advance(4410)
        await until('end')
        await until('ready')
      }
      round++
      await until('live')
      await new Promise(resolve=>setTimeout(resolve,1010))
      const mover=clients[team]
      const yaw=team===Number(expected[0]+expected[1]>=3)?0:Math.PI
      // Drive into the control zone from the actual spawn, including after a side swap.
      const runner=local.players[mover.seat.id]
      for(let i=0;i<40&&Math.abs(runner.z)>3.4;i++){
        const frames=Array.from({length:8},(_,j)=>encode(i*8+j+1,{f:1,r:map===1&&i<3?1:0,yaw,pitch:0}))
        mover.send('input',{match,round,frames})
        mover.send('ping',{at:i})
        await mover.next('pong')
        await advance(8,mover.seat.id,frames)
      }
      assert.ok(Math.hypot(runner.x,runner.z)<=4.5,'Llegó a la zona de control')
      await advance(180) // Hold for three full seconds, independent of the next snapshot.
      expected[team]++
      const states=await sample()
      for(const g of states){
        assert.deepEqual(g.score,expected)
        assert.equal(g.reason,'Control del centro')
        assert.equal(g.round,round)
      }
      if(match===1&&expected[0]===2&&expected[1]===1){
        const old=clients[1]
        old.ws.terminate()
        await a.next('room',r=>r.members.some(s=>s.away))
        const b=clients[1]=await connect(host)
        b.send('resume',old.seat)
        b.seat=await b.next('seat')
        assert.equal(b.seat.uid,old.seat.uid)
        for(const g of await sample())assert.deepEqual(g.score,[2,1])
      }
      if(expected[team]===4){
        assert.equal(states[0].phase,'match')
        break
      }
      await until('ready')
    }
  }
  const b=clients[1]
  b.send('clearResults')
  assert.match((await b.next('error')).message,/anfitrión/)
  a.send('results')
  const history=await a.next('results')
  assert.deepEqual(history.matches.map(m=>m.match),[2,1])
  assert.ok(history.matches.every(m=>m.seconds>0&&m.players.length===2*size&&m.score.includes(4)))
  assert.equal(history.allowExport,false)
  a.send('clearResults')
  assert.deepEqual((await a.next('results')).matches,[])
  a.send('close')
  await Promise.all(clients.map(c=>c.next('closed')))
  for(const c of clients)c.ws.close()
})
