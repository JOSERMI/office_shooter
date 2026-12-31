// Rasterize fixed geometry and the small name atlas once on the CPU.
// Dynamic markers and visibility are still taken from each current state.
export const radarScale=map=>274/Math.max(map.width,map.depth)
export function radarArt(){
  const layer=(width,height)=>{
    const el=document.createElement('canvas')
    el.width=width;el.height=height
    return el.getContext('2d',{willReadFrequently:true})
  }
  const base=layer(300,300),labels=layer(150,32*16)
  const names=new Map()
  let current
  function background(map){
    if(current!==map){
      current=map
      base.clearRect(0,0,300,300)
      base.fillStyle='#06111eef';base.fillRect(0,0,300,300)
      const scale=radarScale(map)
      base.save();base.translate(150,150);base.scale(scale,scale)
      base.fillStyle='#253548';base.fillRect(-map.width/2,-map.depth/2,map.width,map.depth)
      base.fillStyle='#72879c'
      for(const b of map.blocks){
        base.fillStyle=b.kind==='void'?'#06111e':b.kind==='glass'?'#60cbea':'#72879c'
        base.fillRect(b.left,b.near,b.w,b.d)
      }
      base.restore()
    }
    return base.canvas
  }
  function row(name){
    if(names.has(name))return names.get(name)
    if(names.size===16)names.clear()
    const top=names.size*32
    names.set(name,top)
    labels.clearRect(0,top,150,32)
    labels.font='18px Barlow';labels.textAlign='center';labels.lineWidth=5;labels.lineJoin='round'
    labels.strokeStyle='#06111e';labels.strokeText(name,75,top+22,136)
    labels.fillStyle='#eefaff';labels.fillText(name,75,top+22,136)
    return top
  }
  return {background,prepare(map,members){
    background(map)
    for(const m of members)row(m.name)
  },draw(c,name,x,y){
    c.drawImage(labels.canvas,0,row(name),150,32,Math.round(x)-75,Math.round(y)-22,150,32)
  },reset(){names.clear()}}
}
