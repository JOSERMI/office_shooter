// index is a wire identifier. Distances in metres, intervals in seconds.
export const arms=[
  ['Bruma','Pistola','semi',12,48,.21,1.1,30,16,.009,.022,1,0],
  ['Rayo','Subfusil','burst',30,90,.075,1.45,22,12,.016,.031,1,450],
  ['Pulso','Fusil','auto',24,72,.12,1.55,34,29,.005,.033,1,750],
  ['Trueno','Escopeta','semi',6,24,.78,2.1,17,7,.079,.12,8,550],
  ['Faro','Precisión','semi',5,20,1.05,2.45,82,55,.002,.074,1,1100]
].map(([name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,price],id)=>
  ({name,type,mode,mag,stock,interval,reload,power,range,still,run,pellets,price,id}))
export const armor=[
  {name:'Sin protección',absorb:0,speed:1,price:0},
  {name:'Chaleco ligero',absorb:.2,speed:.97,price:150},
  {name:'Chaleco pesado',absorb:.4,speed:.87,price:400}
]
export function damage(w,zone,distance,vest=0){
  const scale=zone==='head'?3:zone==='legs'?.72:1-armor[vest].absorb
  return Math.round(w.power*scale*Math.max(.32,1-Math.max(0,distance-w.range)*.045))
}
export const supply=id=>({id,ammo:arms[id].mag,reserve:arms[id].stock})
export const kits=[[2,0],[1,1],[3,2]]
