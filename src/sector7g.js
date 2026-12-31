// The plan is reflected across z=0, never rotated. Metres, +z is the original office.
// Rectangles also seal the paper outside the footprint: no invisible DM spawns.
export function sector7G(arena){
  const rows=[],height=3.45
  function rect(kind,x1,z1,x2,z2,h=height){
    rows.push([(x1+x2)/2,(z1+z2)/2,x2-x1,z2-z1,h,kind])
  }
  function horizontal(z,left,right,kind='wall'){rect(kind,left,z-.09,right,z+.09)}
  function vertical(x,near,far,kind='wall'){rect(kind,x-.09,near,x+.09,far)}
  rect('void',-20,-14,-10,14)
  // Conexión is continuous. Only the middle bay opens onto it. The two
  // transverse walls are the inner faces of the inaccessible solid volumes.
  rect('void',3,-1,20,1)
  vertical(3,-1,1)
  for(const s of [1,-1]){
    const start=rows.length
    rect('void',-5,3.5,3,14)
    horizontal(3.5,-5,3)
    vertical(-5,3.5,14)
    vertical(-10,0,14)
    vertical(3,1,14)
    rect('void',7.5,1,20,2.5)
    rect('void',14,2.5,20,6.5)
    horizontal(1,3,7.5)
    horizontal(2.5,7.5,14)
    horizontal(6.5,7.5,14)
    horizontal(10.25,7.5,14)
    vertical(7.5,1,3)
    vertical(7.5,4.6,7.5)
    vertical(7.5,9.1,11.5)
    vertical(7.5,13.1,14)
    rect('fridge',3.15,1.1,4.83,2.45,2.03)
    rect('sink',4.83,1.1,7.38,2.45,1)
    vertical(14,2.5,6.5)
    vertical(14,6.5,14,'glass')
    horizontal(6.5,14,20,'glass')
    vertical(19.94,6.5,14,'glass')
    horizontal(14,14,15,'glass')
    horizontal(14,16.65,20,'glass')
    for(const x of [15.45,16.72,17.99])rect('rack',x-.51,7.22,x+.51,8.72,2.2)
    for(const x of [17.75,19])rect('rack',x-.5,11.32,x+.5,12.96,2.2)
    // Two entrances from the open office: tree / logo, then logo / waiting.
    horizontal(14,-20,-15,'glass')
    horizontal(14,-15,-10)
    horizontal(14,-5,4.35)
    horizontal(14,6,14)
    rect('sofa',8.9,14.18,11.27,15.04,.95)
    vertical(-15,14,18.55,'glass')
    vertical(-15,20.25,21.5,'glass')
    horizontal(21.5,-20,-10,'glass')
    vertical(-10,21.5,22.2,'glass')
    vertical(-10,23.95,29,'glass')
    rect('private',-19.1,15.4,-16.1,17.77,1.23)
    rect('meeting',-18.62,23.68,-11.48,26.78,1.08)
    rect('tree',-14.78,14.28,-13.5,15.56,1.94)
    rect('counter',-13.65,16.02,-11.18,16.8,1.18)
    rect('counter',-12.02,16.8,-11.18,19.6,1.18)
    rect('coffee',18.72,17.05,19.97,21.55,1.08)
    vertical(14,22.5,29,'glass')
    horizontal(22.5,14,14.7,'glass')
    horizontal(22.5,16.4,20,'glass')
    rect('corner',16.07,24.22,18.72,27.22,1.23)
    vertical(-19.99,14,29)
    vertical(19.99,14,29)
    horizontal(29,-20,20,'windows')
    for(const x of [-6,1,8])for(const z of [18.5,25]){
      rect('desk',x-1.05,z-1.62,x+1.05,z+1.62,1.29)
      for(const dx of [-2.5,2.5])rect('planter',x+dx-.33,z-1.7,x+dx+.33,z+1.7,1.15)
    }
    if(s<0)for(let i=start;i<rows.length;i++)rows[i][1]*=-1
  }
  const m=arena('Sector 7G',40,58,rows)
  m.indoor=true
  m.ceiling=height
  // Keep jumping players below the frames of the five openings in each wing.
  m.lintels=[1,-1].flatMap(s=>[
    {left:-10,right:-5,near:s*14-.11,far:s*14+.11,h:2.55},
    {left:4.35,right:6,near:s*14-.11,far:s*14+.11,h:2.45},
    ...[12.25,8.25,3.8].map(z=>({left:7.38,right:7.62,near:s*z-.86,far:s*z+.86,h:2.45}))
  ])
  m.spawns=[1,-1].flatMap(s=>[-2.5,4.5,12,-.5,6.5].map(x=>({x,z:s*27.8,yaw:s===1?0:Math.PI})))
  m.station={x:-1,z:0}
  m.routes=[{x:-8.5,z:11},{x:-6.5,z:11}]
  m.arsenal=[[-17.4,19.55],[-14.7,22.7],[15.35,26.55],[3.5,21.7]]
  return m
}
