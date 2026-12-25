import test from 'node:test'
import assert from 'node:assert/strict'
import {stateReader,stateWriter} from '../src/wire.js'
import {Room} from '../src/room.js'
import {perspective} from '../src/view.js'
import {serialize} from '../src/sim.js'

test('diez perspectivas independientes y equivalentes en dos mapas',()=>{
  for(const map of [0,1]){
    const room=new Room('AC',{size:5,map,beacon:true,market:true},true)
    const links=Array.from({length:10},()=>{
      const m=room.join('Río')
      m.ready=true
      return {m,encode:stateWriter(),read:stateReader()}
    })
    room.start()
    const g=room.game
    g.phase='live';g.left=75
    let sent=0,old=0
    for(let i=0;i<240;i++){
      for(const p of g.players)p.u={f:1,yaw:p.yaw,fire:true}
      g.tick()
      if(i%3)continue
      for(const link of links){
        const state={type:'state',tick:i,match:1,...perspective(g,link.m)}
        const raw=serialize(link.encode(state))
        sent+=Buffer.byteLength(raw);old+=Buffer.byteLength(serialize(state))
        assert.deepEqual(link.read(JSON.parse(raw)),JSON.parse(serialize(state)))
      }
    }
    console.log('Mapa',map,'antes',old,'ahora',sent)
    assert.ok(sent<old*.5)
  }
})

test('cobertura borra datos, salto de base espera refresco y la revancha reinicia',()=>{
  const read=stateReader(),write=stateWriter()
  const snapshot=(tick,p,match=1,round=1)=>write({type:'state',tick,match,round,players:[p]})
  const first=read(snapshot(3,{id:0,x:3,z:4,seen:true}))
  assert.deepEqual(read(snapshot(6,{id:0})).players,[{id:0}])
  assert.equal(first.players[0].x,3)
  snapshot(9,{id:0,x:5})
  assert.equal(read(snapshot(12,{id:0,x:6})),undefined)
  assert.equal(read(snapshot(63,{id:0,x:7})).players[0].x,7)
  assert.equal(snapshot(66,{id:0},1,2).base,null)
  assert.equal(snapshot(69,{id:0},2).base,null)
  assert.equal(stateWriter()({players:[{id:0}],tick:70}).base,null)
})
