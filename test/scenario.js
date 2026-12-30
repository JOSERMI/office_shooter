import {Game} from '../src/sim.js'
import {rifles} from './rifles.js'
import {clear} from '../src/utility.js'
import {locationMix} from '../src/spatial.js'
export function scenario(g,draw){
  const a=g.players[0],b=g.players[3]
  rifles(g)
  for(const p of g.players){p.hp=p.id%3?0:100;p.bot=false}
  const wait=n=>{while(n--)g.tick()}
  wait(182);a.z=12;b.z=4.3
  a.u={fire:true,aim:true};wait(1);a.u={}
  const damage=100-b.hp
  a.u={utility:1};wait(1)
  const smoke=!clear(g,a,b)
  a.u={reload:true};wait(1);a.u={};wait(55)
  draw()
  const frames=[a.z,b.z,a.reload,a.ammo,locationMix(g.map,a,b).gain]
  wait(60);a.u={switchGun:true};wait(1);a.u={};wait(30)
  const pistol=a.weapon
  a.u={f:1};wait(81);a.u={use:true};wait(125)
  const active=g.beacon.active
  b.u={use:true};wait(181)
  return {frames,damage,smoke,pistol,active,reason:g.reason,score:g.score}
}
