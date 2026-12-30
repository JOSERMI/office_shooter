import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {ranking} from '../src/ranking.js'
import {Room} from '../src/room.js'
import {Game} from '../src/sim.js'
import {rifles} from './rifles.js'
import {startHost,enter,connect} from './peers.js'

const folder=()=>mkdtempSync(join(tmpdir(),'ct-ranking-'))
const duel=(r,a,b,n)=>{while(n--)r.count(a,b)}

test('acumula por nombre sin distinguir mayúsculas y ordena por bajas, muertes y nombre',()=>{
  const r=ranking()
  duel(r,'Tano','Nico',3);duel(r,'nico','TANO',2);duel(r,'Ana','Beto',2)
  assert.deepEqual(r.top(9),[
    {place:1,name:'TANO',kills:3,deaths:2},{place:2,name:'Ana',kills:2,deaths:0},
    {place:3,name:'nico',kills:2,deaths:3},{place:4,name:'Beto',kills:0,deaths:2}
  ])
  assert.equal(r.top(2).length,2)
  assert.equal(r.of('BETO').place,4);assert.equal(r.of('Nadie'),null)
})

test('sobrevive a un reinicio y dos servidores en la misma carpeta se suman',()=>{
  const file=join(folder(),'ranking','ranking.json')
  const a=ranking(file),b=ranking(file)
  assert.equal(existsSync(file),false)
  duel(a,'Tano','Nico',5);a.save()
  duel(b,'Tano','Nico',2);duel(b,'Nico','Tano',1);b.save()
  a.save()
  const after=ranking(file)
  assert.deepEqual(after.top(5),[{place:1,name:'Tano',kills:7,deaths:1},{place:2,name:'Nico',kills:1,deaths:7}])
  // The second one also learnt what the first had written.
  assert.deepEqual(b.top(5),after.top(5))
  assert.deepEqual(readdirSync(join(file,'..')),['ranking.json'])
})

test('un archivo ilegible se aparta sin borrarlo y el ranking sigue',()=>{
  const dir=folder(),file=join(dir,'ranking.json'),notes=[]
  for(const bad of ['{"players":[{"name":"Tano","kills":4','{"players":[{"name":"Tano","kills":-1,"deaths":0}]}']){
    writeFileSync(file,bad)
    const r=ranking(file,{warn:m=>notes.push(m)})
    assert.deepEqual(r.top(5),[])
    r.count('Ana','Beto');r.save()
    assert.equal(JSON.parse(readFileSync(file,'utf8')).players.length,2)
    const copy=readdirSync(dir).filter(f=>f.endsWith('.ilegible')).at(-1)
    assert.equal(readFileSync(join(dir,copy),'utf8'),bad)
  }
  assert.equal(notes.length,2)
})

test('si no se puede guardar, avisa y no pierde lo pendiente',()=>{
  const dir=folder(),notes=[]
  writeFileSync(join(dir,'ocupado'),'')
  const file=join(dir,'ocupado','ranking.json')
  const r=ranking(file,{warn:m=>notes.push(m)})
  r.count('Ana','Beto');r.save();r.save()
  assert.ok(notes.length>=2)
  assert.equal(r.of('Ana').kills,1)
})

test('nombres inventados no hacen crecer el archivo sin fin ni desplazan a quien juega',()=>{
  const file=join(folder(),'ranking.json'),r=ranking(file,{limit:20})
  duel(r,'Tano','Nico',9);duel(r,'Nico','Tano',4)
  for(let i=0;i<60;i++)r.count('Falso '+i,'Otro '+i,i)
  r.save()
  const {players}=JSON.parse(readFileSync(file,'utf8'))
  assert.equal(players.length,20)
  assert.deepEqual(players.slice(0,2).map(p=>p.name),['Tano','Nico'])
})

test('suman sólo las bajas entre personas conectadas: ni bots, ni plazas reservadas',()=>{
  const r=new Room('R',{size:2,minutes:5}),seen=[]
  r.scored=(a,b)=>seen.push([a,b])
  const [ana,beto,cata]=['Ana','Beto','Cata'].map(n=>r.join(n))
  r.start()
  const g=rifles(r.game),p=m=>g.players[m.id],bot=g.players.find(q=>q.bot&&!q.off)
  g.phase='live'
  const kill=(a,b)=>{b.hp=1;g.applyHit(a,{victim:b,range:1})}
  assert.notEqual(r.team(ana.id),r.team(beto.id));assert.equal(r.team(cata.id),r.team(ana.id))
  kill(p(ana),p(beto))
  assert.deepEqual(seen,[['Ana','Beto']])
  kill(p(ana),bot);kill(bot,p(cata))
  assert.equal(seen.length,1)
  p(beto).hp=100;r.reserve(beto,0)
  kill(p(cata),p(beto))
  assert.equal(seen.length,1)
  r.restore(beto);p(beto).hp=100
  kill(p(beto),p(ana))
  assert.deepEqual(seen.at(-1),['Beto','Ana'])
})

test('el servidor muestra el ranking antes de entrar, en la sala y tras reiniciar',async t=>{
  const file=join(folder(),'ranking.json'),tick=Game.prototype.tick
  let game,step
  Game.prototype.tick=function(){game=this;return tick.call(this)}
  const open=[]
  t.after(()=>{
    Game.prototype.tick=tick
    for(const {server} of open){server.close();server.closeAllConnections()}
  })
  const options={ranking:file,schedule:fn=>{step=fn;return ()=>{}}}
  const h=await startHost(options)
  open.push(h)
  const a=await enter(h,'Ana',{size:1,minutes:1}),b=await enter(h,'Beto')
  assert.deepEqual(a.welcome.ranking,[])
  a.send('launch');await a.next('room',m=>m.phase==='ready')
  step(1,Date.now())
  game.phase='live';game.left=60
  game.players[3].hp=1
  for(let i=0;i<2;i++){
    game.applyHit(game.players[0],{victim:game.players[3],range:1})
  }
  assert.equal(game.players[0].kills,1,'una baja no cuenta dos veces')
  game.step=3599;step(2,Date.now())
  const end=await b.next('room',m=>m.phase==='match')
  assert.deepEqual(end.ranking,[{place:1,name:'Ana',kills:1,deaths:0},{place:2,name:'Beto',kills:0,deaths:1}])
  assert.equal(end.mine.place,2)
  assert.equal(JSON.parse(readFileSync(file,'utf8')).players.length,2,'se guarda al terminar la partida')
  // Ctrl+C in the middle of the next match keeps what was already scored.
  step(3,Date.now()+4000)
  a.send('launch');await a.next('room',m=>m.phase==='ready'&&m.match===2)
  step(4,Date.now())
  game.phase='live';game.players[0].hp=1
  game.applyHit(game.players[3],{victim:game.players[0],range:1})
  h.server.close();open.pop()
  const saved=JSON.parse(readFileSync(file,'utf8')).players
  assert.deepEqual(saved.map(p=>[p.name,p.kills,p.deaths]),[['Ana',1,1],['Beto',1,1]])
  a.ws.close();b.ws.close()
  const again=await startHost(options)
  open.push(again)
  const c=await connect(again)
  assert.deepEqual(c.welcome.ranking.map(p=>[p.place,p.name,p.kills,p.deaths]),[[1,'Ana',1,1],[2,'Beto',1,1]])
  c.ws.close()
})
