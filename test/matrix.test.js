import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Room} from '../src/room.js'
import {order} from '../src/shop.js'
import {readFileSync,writeFileSync} from 'node:fs'

test('40 combinaciones, reserva, regreso, objetivo y cierre de ronda',()=>{
 const version=JSON.parse(readFileSync('package.json')).version
 const matrix=[]
 for(const size of [1,2,3,4,5])for(const fill of [false,true])for(const beacon of [false,true])for(const market of [false,true]){
   const map=(size+Number(fill)+Number(market))%2
   const r=new Room('matrix',{size,fill,beacon,market,map})
   const owner=r.join('Cero');owner.ready=true
   if(!fill)while(r.members.size<2*size)r.join('Persona').ready=true
   r.start()
   const g=r.game,p=g.players[owner.id]
   assert.ok(order(g,p,market?3:1,1))
   owner.ticket='local';r.reserve(owner,100)
   assert.equal(r.resume('local',200),owner)
   assert.equal(p.weapon,market?3:1)
   assert.equal(g.players.filter(q=>q.hp>0).length,size*2)
   while(g.phase==='ready')r.tick(250)
   assert.ok(!order(g,p,2,2))
   if(beacon){
     Object.assign(p,{x:g.beacon.x,z:g.beacon.z})
     p.u={use:true};g.tick();assert.ok(g.beacon.progress>0)
     p.hp=0;g.tick();assert.equal(g.beacon.progress,0)
   }
   for(const q of g.players)if(q.team===0)q.hp=0
   g.tick();assert.equal(g.winner,1);assert.deepEqual(g.score,[0,1])
   matrix.push({size,fill,beacon,market,map,ok:true})
 }
 writeFileSync('reports/matriz.json',JSON.stringify({
   passed:matrix,
   browserEvidence:[version+'-chrome.json',version+'-msedge.json'],
   notRun:['PCs físicas en la misma LAN','teclado español físico','certificado interno de la oficina'],
   knownBlockingFailures:[],
   reproduce:'npm test y npm run smoke con BROWSER=chrome y msedge sobre el directorio extraído en ZIP_ROOT'
 },null,2)+'\n')
})

test('uso sostenido tolera huecos breves, pero se interrumpe al perder conexión',()=>{
 const r=new Room('A',{size:1,beacon:true,fill:false})
 const a=r.join('Sol'),b=r.join('Mar')
 a.ready=b.ready=true;r.start()
 const g=r.game,p=g.players[a.id]
 Object.assign(p,{x:g.beacon.x,z:g.beacon.z});g.phase='live';g.left=75
 for(let i=1;i<65;i++){
   if(i%3===1)a.queue.push([[i,0,0,0,0,1024]])
   r.tick(i)
 }
 assert.equal(g.beacon.progress,64)
 r.reserve(a,70);r.tick(71)
 assert.equal(g.beacon.progress,0)
})
