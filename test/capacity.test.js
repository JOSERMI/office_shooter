import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {startHost,connect} from './peers.js'
import {blocked,navigation,visible} from '../src/maps.js'
import {station} from '../src/beacon.js'
import {perspective} from '../src/view.js'
import {call} from '../src/radio.js'

test('el servidor de oficina ofrece diez plazas y rechaza el undécimo jugador',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  const a=await connect(host,true)
  assert.equal(a.welcome.maxTeamSize,5)
  a.send('create',{size:5})
  const {code}=await a.next('seat')
  assert.equal((await a.next('room')).size,5)
  const clients=[a]
  for(let i=1;i<=10;i++){
    const c=await connect(host)
    c.send('join',{code})
    if(i<10)await c.next('seat')
    else assert.match((await c.next('error')).message,/plazas/)
    clients.push(c)
  }
  const full=await a.next('room',r=>r.members.length===10)
  const [left,right]=full.members
  clients[1].send('swap',{a:left.uid,b:right.uid})
  assert.match((await clients[1].next('error')).message,/anfitrión/)
  a.send('swap',{a:left.uid,b:right.uid})
  const after=await a.next('room',r=>r.members.find(x=>x.uid===left.uid)?.id===right.id)
  assert.equal(after.members.find(x=>x.uid===right.uid).id,left.id)
  assert.equal(new Room('B',{size:6}).size,3)
  for(const c of clients)c.ws.close()
})
for(const size of [3,4,5])for(const map of [0,1]){
  test('formación, rutas, equipos y cambio de lado · mapa '+map+' · '+size+'v'+size,()=>{
    const r=new Room('A',{size,map,fill:false,beacon:true})
    for(let i=0;i<size*2;i++)r.join('Río').ready=true
    assert.throws(()=>r.join('Otra'),/plazas/)
    r.start()
    const g=r.game
    for(const side of [0,1]){
      if(side){g.score=[1,2];g.spawn();r.seatPlayers()}
      assert.equal(g.sides[0],side)
      assert.equal(g.players.length,2*size)
      const goal=station(g.map,g.round)
      for(const p of g.players){
        assert.equal(r.team(p.id),p.team)
        assert.ok(!blocked(g.map,p.x,p.z,1))
        for(const q of g.players)if(p!==q){
          assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=6)
          if(p.team!==q.team)assert.ok(!visible(g.map,p,q))
        }
        let here=p
        for(let i=0;i<100&&here!==goal;i++){
          here=navigation(g.map)(here,goal)
          assert.ok(here&&!blocked(g.map,here.x,here.z))
        }
        assert.equal(here,goal)
        const snapshot=perspective(g,r.members.get(p.id))
        assert.equal(snapshot.players.filter(q=>'ammo' in q).length,size)
      }
    }
    g.phase='live'
    const a=r.members.get(size-1),targets=[]
    call(r,a,1,2000,(m)=>targets.push(m.id))
    assert.equal(targets.length,size)
    assert.ok(targets.every(i=>i<size))
    a.ticket='prueba';r.reserve(a,100)
    assert.equal(r.resume('prueba',250).id,size-1)
  })
}
