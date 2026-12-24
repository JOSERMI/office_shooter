import test from 'node:test'
import assert from 'node:assert/strict'
import {Game} from '../src/sim.js'
function start(){
 const g=new Game(0,1,false,true)
 for(const p of g.players){p.bot=false;p.hp=p.id%3?0:100;p.x=0;p.z=4}
 g.phase='live';g.left=40
 return g
}
function wait(g,n){while(n--)g.tick()}
test('interrupción, abandono y detención al vencer el reloj',()=>{
 const g=start(),a=g.players[0],b=g.players[3]
 a.u.use=true;wait(g,60);a.z=8;g.tick();assert.equal(g.beacon.progress,0)
 a.z=4;wait(g,65);a.u={};g.tick();assert.equal(g.beacon.progress,0)
 a.u.use=true;wait(g,120);assert.equal(g.beacon.active,true)
 a.hp=0;b.u.use=true;g.left=3;wait(g,181)
 assert.equal(g.winner,1);assert.equal(b.goals,1);assert.equal(a.goals,0)
})
test('después de activar manda el reloj de baliza',()=>{
 const g=start(),a=g.players[0];a.u.use=true;wait(g,120);a.hp=0
 wait(g,1505);assert.equal(g.winner,0);assert.equal(a.goals,1);assert.deepEqual(g.score,[1,0])
 g.spawn();assert.equal(g.beacon.attack,1)
})
