import {Game,DT} from './sim.js'
import {weapons,KNIFE,equip,spreadFor} from './arsenal.js'

export class Range extends Game {
  constructor(weapon){
    super(0)
    this.pickups=[];this.range=true;this.phase='live';this.left=3600
    for(const p of this.players){p.bot=false;p.hp=p.id===0||p.id===3||p.id===4?100:0}
    Object.assign(this.players[0],{x:0,z:10,name:'Local'})
    equip(this.players[0],weapon)
    Object.assign(this.players[3],{x:0,z:4,name:'Fijo'})
    Object.assign(this.players[4],{x:3,z:6,name:'Móvil'})
    this.total=this.spread=this.hits=0
  }
  applyHit(p,hit){
    if(!hit)return
    const before=hit.victim.hp
    super.applyHit(p,hit)
    this.total+=before-hit.victim.hp
    this.hits++
    hit.victim.hp=100
    this.drops.length=this.feed.length=0
  }
  shoot(p,hits){
    this.spread+=Math.hypot(...spreadFor(p,this.seed+811,0))
    super.shoot(p,hits)
  }
  tick(){
    this.left=3600
    this.players[4].x=2.6+1.4*Math.sin(this.time*1.7)
    super.tick()
  }
  summary(){
    const p=this.players[0]
    if(p.weapon===KNIFE)return 'Cuchillo · '+this.total+' daño · '+this.hits+' impactos · '+this.time.toFixed(1)+' s'
    return weapons[p.weapon].name+' · '+this.total+' daño · '+this.hits+' impactos · '+(this.spread*1000/Math.max(p.serial,1)).toFixed(1)+' mrad · '+this.time.toFixed(1)+' s'
  }
}
