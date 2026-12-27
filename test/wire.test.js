import test from 'node:test'
import assert from 'node:assert/strict'
import {inputPacket,expandInput,encode,InputQueue} from '../src/protocol.js'
import {statePrefix,encodeRows,stateReader,stateWriter} from '../src/wire.js'
import {Room} from '../src/room.js'
import {perspective} from '../src/view.js'
import {serialize} from '../src/sim.js'

test('diez perspectivas independientes y equivalentes en dos mapas',()=>{
  for(const map of [0,1]){
    const room=new Room('AC',{size:5,map,beacon:true,market:true})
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

test('se reponen sala y objetos visibles tras perder un cambio de base',()=>{
  const write=stateWriter(),read=stateReader(),cache={}
  const view={round:1,phase:'live',players:[{id:0}],score:[0,0],drops:[],observer:false}
  const send=tick=>{
    const delta=write({tick,match:1,round:view.round,players:view.players})
    return JSON.parse(encodeRows(statePrefix(view,tick,1),view,delta,tick,cache))
  }
  const first=read(send(3))
  const unchanged=send(6)
  assert.equal(unchanged.meta,null)
  assert.equal('drops' in unchanged,false)
  assert.deepEqual(read(unchanged).score,[0,0])
  view.drops.push({id:3,x:8})
  assert.equal(read(send(9)).drops[0].id,3)
  view.drops.length=0
  assert.deepEqual(read(send(12)).drops,[])
  view.score[1]++
  const missed=send(15)
  assert.deepEqual(missed.meta.score,[0,1])
  assert.equal(read(send(18)),undefined)
  const restored=read(send(63))
  assert.deepEqual(restored.score,[0,1])
  assert.deepEqual(first.score,[0,0])
  view.round++
  assert.ok(send(66).meta)
})

test('diez refrescos completos escalonados y una primera vista inmediata por asiento',()=>{
  const writes=Array.from({length:10},(_,id)=>stateWriter(id))
  for(let tick=0;tick<=120;tick+=3){
    const full=writes.filter(write=>write({tick,round:1,match:1,players:[]}).base===null)
    assert.equal(full.length,tick===0?10:tick%6?0:1)
  }
})

test('órdenes compactas conservan el lote y pasan por la validación de movimientos',()=>{
  const data={match:1,round:2,tick:42,frames:[encode(2,{yaw:1,pitch:0,fire:true})]}
  const packet=expandInput(JSON.parse(JSON.stringify(inputPacket(data))))
  assert.deepEqual(packet,{...data,type:'input'})
  assert.equal(expandInput(['i',1,2]),undefined)
  assert.equal(expandInput(['ping',1,2,3,[]]),undefined)
  const queue=new InputQueue()
  assert.ok(queue.push(packet.frames,packet.tick))
  assert.equal(queue.take().tick,42)
  packet.frames[0][1]=4
  assert.equal(queue.push(packet.frames,packet.tick),false)
})
