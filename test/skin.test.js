import test from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {outfit,styles} from '../src/skin.js'
import {enter,startHost} from './peers.js'

test('cada plaza conserva su atuendo al cambiar de equipo y ya no cambia en combate',async t=>{
  let step
  const host=await startHost({schedule:fn=>{step=fn;return ()=>{}}})
  t.after(()=>host.server.close())
  const a=await enter(host,'Ana',{teams:['Córdoba','Rosario']}),b=await enter(host,'Beto')
  const {uid}=b.seat
  b.send('skin',{skin:styles.at(-1).kit,uid:'ajeno'})
  const changed=await a.next('room',r=>r.members.some(m=>m.skin.style===13))
  const member=r=>r.members.find(x=>x.uid===uid)
  assert.equal(member(changed).skin.style,13)
  assert.equal(changed.members[0].skin.style,0)
  assert.deepEqual(changed.teams,['Córdoba','Rosario'])
  b.send('team',{team:0})
  const moved=await b.next('room',r=>member(r)?.id===1)
  assert.equal(member(moved).skin.style,13)
  a.send('launch')
  await a.next('room',r=>r.phase==='ready')
  const state=a.next('state')
  step(1,Date.now())
  assert.equal((await state).players[1].style,13)
  b.send('skin',{skin:styles[0].kit})
  assert.match((await b.next('error')).message,/final/)
  b.send('team',{team:1})
  assert.match((await b.next('error')).message,/final/)
})

test('uniforme obligatorio y validación de combinaciones',()=>{
  for(const standard of [false,true]){
    const r=new Room('A',{standard}),m=r.join('Luna')
    assert.throws(()=>r.changeSkin(m,{style:999,glove:0,paint:0}))
    if(standard)assert.throws(()=>r.changeSkin(m,styles[7].kit))
    else for(const {kit} of styles)assert.deepEqual(outfit(kit),kit)
  }
})
test('vestuario permitido, desconocido y estándar sin ventaja',()=>{
 const skin={style:1,glove:2,paint:1}
 assert.deepEqual(outfit({paint:901,style:'1',glove:-1}),outfit())
 const stats=[]
 for(const standard of [false,true]){
   const r=new Room('code',{standard}),m=r.join('Sol',-1,skin)
   r.start()
   const p=r.game.players[0]
   assert.deepEqual(outfit(p),standard?outfit():skin)
   stats.push([p.hp,p.stowed[0].id,p.x,p.z])
 }
 assert.deepEqual(stats[0],stats[1])
})

test('en 5v5 lleno, el pedido de cambio requiere consentimiento y mantiene las skins',()=>{
  const room=new Room('full',{size:5})
  const [a,b,c]=Array.from({length:10},(_,i)=>room.join('Jugador '+i,-1,styles[i].kit))
  assert.throws(()=>room.trade(b,a.uid))
  room.trade(a)
  assert.throws(()=>room.trade(c,a.uid))
  room.trade(b,a.uid)
  assert.deepEqual([a.id,b.id,a.skin.style,b.skin.style],[room.stride,0,0,1])
  assert.ok(!a.trade&&!b.trade)
  assert.throws(()=>room.trade(b,a.uid))
  room.trade(a);room.trade(a)
  assert.ok(!a.trade)
})
