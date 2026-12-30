import {equip} from '../src/arsenal.js'

// Matches draw a weapon for each life. Hand out the same rifle to everyone
// when a test measures damage, cadence or streaks.
export function rifles(g){
  for(const p of g.players)equip(p,2)
  return g
}
