import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {voiceRoom} from '../src/voice-relay.js'
import {localCandidate,audioDescription} from '../src/voice-signal.js'
import {startHost,connect} from './peers.js'
import {assign,preset} from '../src/bindings.js'

const ice=addr=>'candidate:1 1 udp 123 '+addr+' 54231 typ host'
const sdp='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\nc=IN IP4 0.0.0.0\r\n'
test('voz restringida a candidatos privados y una pista de audio',()=>{
  for(const ip of ['10.1.2.3','172.18.22.1','192.168.1.10','e3ec4.local','fe80::5','fd52::1'])assert.ok(localCandidate(ice(ip)))
  for(const ip of ['ejemplo.com','172.32.1.3','203.0.113.1','192.168.333.2','10.1.2.3.ejemplo.org','fe80:example.org','2001:db8::1'])assert.ok(!localCandidate(ice(ip)))
  assert.ok(!localCandidate(ice('10.1.2.3').replace('host','relay')))
  assert.ok(audioDescription(sdp))
  for(const extra of ['m=video 9','a='+ice('8.1.2.3'),'c=IN IP4 203.0.113.10'])assert.ok(!audioDescription(sdp+extra))
  assert.ok(assign(preset(),'talk',0,'WheelUp'))
})

test('el servidor solo señaliza entre compañeros que aceptaron y siguen en juego',()=>{
  const r=new Room('A')
  const packets=[],v=voiceRoom(r,(ws,m)=>packets.push([ws,m]))
  const [a,b,c,d]=['Uno','Dos','Tres','Cuatro'].map(name=>r.join(name))
  for(const m of [a,b,c,d]){
    m.peer={ws:m.name};m.ready=true
    v.receive(m,{type:'voiceJoin',enabled:true,seat:m.id})
  }
  const send=(x,y)=>v.receive(x,{type:'voiceSignal',self:x.voice,to:y.voice,kind:'offer',value:sdp})
  packets.length=0
  send(a,b);send(b,c)
  assert.equal(packets.length,0)
  send(a,c)
  assert.equal(packets.length,1);assert.equal(packets[0][0],'Tres')
  r.start();r.game.phase='live'
  r.game.players[c.id].hp=0
  v.sync()
  packets.length=0;send(a,c);send(c,a)
  assert.equal(packets.length,0)
  r.game.players[c.id].hp=100
  r.reserve(c,1);send(a,c)
  assert.equal(packets.length,0)
  assert.equal(c.voice,null)
})

test('HTTP mantiene radio y no permite voz aunque la pida el cliente',async t=>{
  const host=await startHost()
  t.after(()=>host.server.close())
  const c=await connect(host,true)
  c.send('create',{allowVoice:true,name:'Sol'})
  const r=await c.next('room')
  assert.equal(r.voice,false)
  c.send('voiceJoin',{enabled:true,seat:0})
  c.send('ping',{at:99})
  assert.equal((await c.next('pong')).at,99)
  c.ws.close()
})
