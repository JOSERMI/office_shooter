import * as T from 'three'
import {words,pop} from './guion.js'
import {random} from './ciudad.js'

// Letras y globos de historieta. Se dibujan una vez y se muestran sobre la
// escena, sin el mapeo de tonos, para que los colores queden planos.
const face='italic 900 180px "Barlow Condensed","Arial Narrow",Arial,sans-serif'
function burst(g,w,h,points,seed,inner=.72){
  const r=random(seed)
  g.beginPath()
  for(let i=0;i<points*2;i++){
    const a=i*Math.PI/points-Math.PI/2,k=i%2?inner+r()*.07:.9+r()*.1
    g.lineTo(w/2+Math.cos(a)*w/2*k,h/2+Math.sin(a)*h/2*k)
  }
  g.closePath()
}
function dots(g,w,h,color){
  g.fillStyle=color
  for(let y=0,j=0;y<h;y+=17,j++)for(let x=j%2?8:0;x<w;x+=17){
    const k=Math.max(0,y/h-.38)*11
    if(k>.6){g.beginPath();g.arc(x,y,k,0,7);g.fill()}
  }
}
function drawing(word){
  const c=document.createElement('canvas'),lines=[word.text].flat(),g=c.getContext('2d')
  g.font=face
  const wide=Math.max(...lines.map(l=>g.measureText(l).width)),tall=lines.length*158
  const pad={estrella:[.62,1.5],globo:[.2,.62],grito:[.42,.9],filo:[.12,.35]}[word.kind]
  const w=c.width=Math.ceil(wide*(1+pad[0])+60),h=c.height=Math.ceil(tall*(1+pad[1])+(word.kind==='globo'?90:50))
  g.lineJoin='round'
  let cy=h/2
  if(word.kind==='estrella'||word.kind==='grito'){
    burst(g,w-24,h-24,word.kind==='grito'?17:13,word.id.length*7)
    g.translate(12,12)
    g.save();g.clip();g.fillStyle=word.color;g.fillRect(0,0,w,h);dots(g,w,h,word.kind==='grito'?'#ff9d1c88':'#ff4a1a55');g.restore()
    g.strokeStyle='#0d0e12';g.lineWidth=13;g.stroke()
  }else if(word.kind==='globo'){
    const b=h-84
    cy=b/2+8
    g.beginPath();g.ellipse(w/2,b/2+8,w/2-14,b/2-6,0,0,7)
    g.fillStyle='#fff'
    // El pico se une al óvalo tapando la línea del medio.
    const tail=()=>{g.beginPath();g.moveTo(w*.57,b*.92);g.quadraticCurveTo(w*.6,h*.93,w*.74,h-6);g.quadraticCurveTo(w*.7,h*.92,w*.7,b*.86)}
    g.strokeStyle='#0d0e12';g.lineWidth=22;g.stroke();tail();g.stroke();tail();g.fill()
    g.beginPath();g.ellipse(w/2,b/2+8,w/2-14,b/2-6,0,0,7);g.fill()
  }
  g.font=face;g.textAlign='center';g.textBaseline='middle'
  lines.forEach((line,i)=>{
    const y=cy+(i-(lines.length-1)/2)*(word.kind==='globo'?172:160)+6
    if(word.kind!=='globo'){
      g.lineWidth=34;g.strokeStyle='#0d0e12';g.strokeText(line,w/2+5,y+7)
      g.lineWidth=20;g.strokeStyle=word.kind==='filo'?word.ink:'#fff';g.strokeText(line,w/2,y)
    }
    g.fillStyle=word.kind==='filo'?word.color:word.ink
    g.fillText(line,w/2,y)
  })
  return c
}
export async function captions(){
  if(document.fonts?.load)await document.fonts.load(face.replace('180','40'),'¡QUERÉS!').catch(()=>{})
  const scene=new T.Scene(),list=words.map(word=>{
    const c=drawing(word),map=new T.CanvasTexture(c)
    map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
    const mesh=new T.Mesh(new T.PlaneGeometry(c.width/c.height,1),new T.MeshBasicMaterial({map,transparent:true,depthTest:false,depthWrite:false,toneMapped:false,fog:false}))
    mesh.frustumCulled=false
    scene.add(mesh)
    return {word,mesh}
  })
  // anchors: id → {at, size} en la escena. La altura se mide en metros.
  scene.at=(s,t,camera,anchors,fade)=>{
    list.forEach(({word,mesh},i)=>{
      const k=pop(word,s),a=anchors[word.id]
      mesh.visible=k>0&&!!a&&(fade[word.id]??1)>0
      if(!mesh.visible)return
      mesh.position.copy(a.at)
      mesh.quaternion.copy(camera.quaternion)
      mesh.rotateZ(word.tilt+.018*Math.sin(t*(7+i))*(k>.98?1:0))
      mesh.scale.setScalar(a.size*k*(1+.018*Math.sin(t*11+i)))
      mesh.material.opacity=fade[word.id]??1
      mesh.renderOrder=20+i
    })
  }
  return scene
}
