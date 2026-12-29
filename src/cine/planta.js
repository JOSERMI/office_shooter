import * as T from 'three'
import {Obra,brand,random,FRENTE} from './ciudad.js'

export function canvas(w,h,draw){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  draw(c.getContext('2d'),w,h)
  const t=new T.CanvasTexture(c)
  t.colorSpace=T.SRGBColorSpace
  t.anisotropy=8
  return t
}
// Mármol propio: vetas por suma de senos deformados, en un mosaico repetible.
function marble(){
  return canvas(512,512,(g,w,h)=>{
    const img=g.createImageData(w,h),d=img.data,k=Math.PI*2/w
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=Math.sin(k*(2*x+y))+.6*Math.sin(k*(3*y-x)+1.7)+.4*Math.sin(k*(5*x+4*y)+.6)
      const b=Math.sin(k*(x-3*y)+a*1.7)+.5*Math.sin(k*(7*x+2*y)+a*2.4)
      const vein=Math.exp(-Math.abs(Math.sin(k*(x+2*y)+b*1.9))*13)
      const fine=Math.exp(-Math.abs(Math.sin(k*(4*x-3*y)+b*2.6))*22)
      const v=202+12*a-74*vein-30*fine,i=(y*w+x)*4
      d[i]=v*.93;d[i+1]=v*.95;d[i+2]=v;d[i+3]=255
      if(x%256<2||y%256<2){d[i]*=.6;d[i+1]*=.6;d[i+2]*=.62}
    }
    g.putImageData(img,0,0)
  })
}
// Tablero de la oficina: la pila de tickets que originó la discusión.
function board(){
  return canvas(1024,576,(g,w,h)=>{
    g.fillStyle='#08111f';g.fillRect(0,0,w,h)
    const names=['PENDIENTE','EN CURSO','EN REVISIÓN','LISTO'],n=[7,6,4,0],r=random(4)
    g.font='italic 900 44px Barlow Condensed, Arial Narrow, Arial'
    g.fillStyle='#fff';g.fillText('TICKETS ABIERTOS',34,62)
    g.fillStyle='#ff5a3c';g.fillText('9.999',w-160,62)
    names.forEach((name,i)=>{
      const x=30+i*246
      g.fillStyle='#12213a';g.fillRect(x,92,228,h-120)
      g.fillStyle='#8fb7e0';g.font='700 20px Barlow, Arial';g.fillText(name,x+14,122)
      for(let j=0;j<n[i];j++){
        g.fillStyle=['#5bc4f1','#f6a500','#e74e0f','#ffcb00','#51ad32'][Math.floor(r()*5)]
        const y=138+j*56
        g.fillRect(x+12,y,204,46)
        g.fillStyle='#0009';g.fillRect(x+22,y+10,100+r()*70,7);g.fillRect(x+22,y+25,60+r()*80,7)
      }
    })
    g.fillStyle='#51ad32';g.font='italic 900 34px Barlow Condensed, Arial Narrow, Arial';g.fillText('(vacío)',30+3*246+66,330)
  })
}

export const LARGO=24,ANCHO=13,ALTO=7.6
export function lobby(logo){
  const root=new T.Group(),o=new Obra(),r=random(61),z0=FRENTE-1.2
  // El salón se arma con el frente en z=0 y después se lleva a la torre.
  const tile=marble()
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  const floor=new T.MeshStandardMaterial({map:tile,color:0x868e9c,roughness:.46,metalness:.05})
  const white=new T.MeshStandardMaterial({color:0xc9ced6,roughness:.55})
  const dark=new T.MeshStandardMaterial({color:0x161c26,roughness:.5,metalness:.3})
  const wood=new T.MeshStandardMaterial({color:0x7a4c2c,roughness:.6})
  const steel=new T.MeshStandardMaterial({color:0xb4bcc6,roughness:.28,metalness:.9})
  const leaf=new T.MeshStandardMaterial({color:0x2f6b35,roughness:.8,side:T.DoubleSide})
  const glass=new T.MeshPhysicalMaterial({color:0xbfd8e6,roughness:.05,metalness:0,transparent:true,opacity:.17,depthWrite:false})
  const lamp=(color,k)=>{const m=new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(k)});m.userData.light=true;return m}
  const warm=lamp(0xffd9a8,2.6),cold=lamp(0xbfe2ff,2.2)
  const slab=new T.PlaneGeometry(ANCHO*2,LARGO).rotateX(-Math.PI/2),uv=slab.attributes.uv
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*ANCHO/2,uv.getY(i)*LARGO/4)
  o.add(floor,slab,0,0,-LARGO/2)
  // Guarda de color incrustada en el piso.
  brand.forEach((c,i)=>{
    const strip=new T.MeshStandardMaterial({color:c,roughness:.3})
    o.box(strip,.1,.004,LARGO-7,-5.9+i*.16,.002,-LARGO/2-.6);o.box(strip,.1,.004,LARGO-7,5.1+i*.16,.002,-LARGO/2-.6)
  })
  o.box(dark,ANCHO*2,.3,LARGO,0,ALTO+.15,-LARGO/2)
  for(let i=0;i<9;i++)o.box(i%2?warm:cold,i%2?.09:.05,.05,LARGO-3,-10+i*2.5,ALTO-.04,-LARGO/2)
  for(let i=0;i<30;i++)o.box(dark,ANCHO*2-.4,.32,.07,0,ALTO-.24,-1-i*.76)
  for(const s of [-1,1])o.box(dark,.7,.6,LARGO,s*(ANCHO-.33),ALTO-.28,-LARGO/2)
  // Fondo de listones de madera con el logo iluminado.
  o.box(dark,ANCHO*2,ALTO,.3,0,ALTO/2,-LARGO)
  for(let i=0;i<64;i++)if(Math.abs(i-31.5)>17||true)o.box(wood,.2,ALTO-.6,.12+.1*r(),-12.7+i*.4,ALTO/2,-LARGO+.24)
  o.box(white,9.6,2.5,.16,0,4.55,-LARGO+.5)
  o.box(cold,9.7,.05,.1,0,3.25,-LARGO+.52);o.box(cold,9.7,.05,.1,0,5.85,-LARGO+.52)
  const sign=logo.clone()
  sign.scale.setScalar(.34)
  sign.position.set(0,4.55,-LARGO+.64)
  sign.traverse(m=>{if(m.isMesh){m.material=m.material.clone();m.material.emissive=m.material.color.clone();m.material.emissiveIntensity=.42}})
  root.add(sign)
  // Laterales: ascensores a la derecha, tablero y jardín vertical a la izquierda.
  for(const s of [-1,1]){
    o.box(white,.3,ALTO,LARGO,s*(ANCHO+.15),ALTO/2,-LARGO/2)
    o.box(dark,.1,.3,LARGO,s*(ANCHO-.03),.15,-LARGO/2)
  }
  for(let i=0;i<4;i++){
    const z=-7-i*3.6
    o.box(dark,.12,3.1,2.4,ANCHO-.05,1.55,z);o.box(steel,.1,2.8,.98,ANCHO-.12,1.42,z-.51);o.box(steel,.1,2.8,.98,ANCHO-.12,1.42,z+.51)
    o.box(i===1?lamp(0xff4a2a,3):cold,.06,.16,.5,ANCHO-.12,3.28,z)
  }
  const screen=board()
  const panel=new T.MeshBasicMaterial({map:screen,color:0xd8d8d8})
  panel.userData.light=true
  o.box(dark,.14,3.5,6.1,-ANCHO+.1,3.3,-12)
  o.add(panel,new T.PlaneGeometry(5.8,3.26),-ANCHO+.19,3.3,-12,Math.PI/2)
  // Columnas con aro de luz.
  for(const x of [-7.6,7.6])for(const z of [-4,-11,-18]){
    o.add(white,new T.CylinderGeometry(.46,.46,ALTO,28),x,ALTO/2,z)
    o.add(steel,new T.CylinderGeometry(.5,.5,.4,28),x,.2,z);o.add(warm,new T.CylinderGeometry(.485,.485,.05,28),x,.45,z)
    o.add(warm,new T.CylinderGeometry(.485,.485,.05,28),x,ALTO-.8,z)
  }
  // Recepción.
  o.box(dark,6.4,1.06,.9,0,.53,-LARGO+5);o.box(white,6.8,.07,1.15,0,1.09,-LARGO+5);o.box(cold,6.3,.04,.03,0,.16,-LARGO+5.47)
  for(let i=0;i<16;i++)o.box(wood,.32,.76,.05,-3+i*.4,.6,-LARGO+5.47)
  for(const x of [-1.7,1.5]){o.box(dark,.78,.46,.04,x,1.5,-LARGO+4.9,.1);o.box(steel,.05,.25,.05,x,1.22,-LARGO+4.85)}
  // Molinetes.
  for(const x of [-6.2,-4.7,-3.2,3.6,5.1,6.6]){
    o.box(steel,.26,.98,1.5,x,.49,-13.5);o.box(dark,.28,.05,1.54,x,1.0,-13.5);o.box(lamp(x<0?0xff3b28:0x4bff7a,2.4),.1,.02,.3,x,1.035,-13)
    o.box(glass,.62,.8,.03,x+.46,.62,-13.5)
  }
  // Sillones y macetas.
  for(const s of [-1,1]){
    const x=s*9.8
    o.box(dark,1,.36,2.6,x,.3,-7);o.box(dark,.26,.62,2.6,x+s*.44,.62,-7);for(const e of [-1,1])o.box(dark,1,.3,.22,x,.58,-7+e*1.28)
  }
  const blade=new T.PlaneGeometry(.17,1.25,1,5).translate(0,.62,0),p=blade.attributes.position
  for(let i=0;i<p.count;i++){const y=p.getY(i)/1.25;p.setX(i,p.getX(i)*Math.sin(Math.PI*Math.min(.97,y*.86+.1)));p.setZ(i,.5*y*y)}
  blade.computeVertexNormals()
  for(const [x,z] of [[-10.6,-3],[10.6,-3],[-10.6,-17.6],[4.9,-18.6],[-4.9,-18.6],[-10.2,-9.6]]){
    o.add(white,new T.CylinderGeometry(.42,.3,.72,20),x,.36,z)
    for(let i=0;i<26;i++)o.add(leaf,blade,x+(r()-.5)*.2,.66+r()*.1,z+(r()-.5)*.2,i*2.4,-.12-r()*.45)
  }
  for(let i=0;i<150;i++)o.add(leaf,blade,-ANCHO+.05,1+r()*4.4,-17.4-r()*4.6,Math.PI/2+(r()-.5)*1.8,.3+r()*.7)
  // Frente vidriado con la entrada abierta en el medio.
  for(let x=-12;x<=12;x+=2)if(Math.abs(x)>1){o.box(dark,.1,ALTO,.24,x,ALTO/2,0);if(x!==12&&x!==-2)o.box(glass,1.9,ALTO-.2,.03,x+1,ALTO/2,0)}
  o.box(dark,ANCHO*2,.16,.26,0,3.3,0);o.box(glass,3.9,ALTO-3.5,.03,0,(ALTO+3.3)/2,0)
  o.box(steel,4.3,.24,1.5,0,3.42,.6);o.box(warm,3.9,.04,1.1,0,3.28,.6)
  for(const s of [-1,1]){o.box(glass,1.7,3.1,.03,s*2.75,1.6,-.24);o.box(steel,.06,3.1,.07,s*1.9,1.6,-.24)}
  // Vereda y plaza de acceso.
  const stone=new T.MeshStandardMaterial({color:0x5b5f66,roughness:.8})
  o.box(stone,44,.1,26,0,-.056,13);o.box(dark,3.6,.012,1.8,0,.006,1.6)
  for(const s of [-1,1])for(let i=0;i<3;i++){
    const z=5+i*6.5
    o.box(white,2.6,.56,2.6,s*8.5,.28,z)
    for(let j=0;j<22;j++)o.add(leaf,blade,s*8.5+(r()-.5)*1.7,.5,z+(r()-.5)*1.7,j*2.4,-.1-r()*.5)
    o.box(dark,.12,4.6,.12,s*5.4,2.3,z+2.4);o.box(warm,.5,.08,.2,s*5.2,4.6,z+2.4)
  }
  o.build(root)
  root.position.z=z0
  return root
}

export function notebook(){
  const root=new T.Group(),o=new Obra()
  const shell=new T.MeshStandardMaterial({color:0xaeb6c0,roughness:.35,metalness:.8}),keys=new T.MeshStandardMaterial({color:0x15181d,roughness:.7})
  const code=canvas(512,320,(g,w,h)=>{
    const r=random(8)
    g.fillStyle='#0b1220';g.fillRect(0,0,w,h)
    g.fillStyle='#c4291c';g.fillRect(0,0,w,46)
    g.fillStyle='#fff';g.font='700 26px Consolas, monospace';g.fillText('ERROR: 47 tickets vencidos',18,32)
    for(let i=0;i<13;i++){
      let x=20+(i%4)*18
      for(let j=0;j<4;j++){g.fillStyle=['#5bc4f1','#ffcb00','#7ee07a','#ff8b5c','#dfe8f5'][Math.floor(r()*5)];const n=24+r()*80;g.fillRect(x,64+i*19,n,9);x+=n+12}
    }
  })
  const screen=new T.MeshBasicMaterial({map:code,color:new T.Color(1.25,1.25,1.25)})
  screen.userData.light=true
  o.box(shell,.35,.016,.24,0,0,0);o.box(keys,.31,.003,.12,0,.0095,-.03)
  // La tapa gira sobre la bisagra trasera.
  const a=-.32,y=.118*Math.cos(a),z=-.12+.118*Math.sin(a)
  o.box(shell,.35,.236,.009,0,y,z,0,a);o.add(screen,new T.PlaneGeometry(.33,.212),0,y+.0015,z+.0056,0,a)
  brand.forEach((c,i)=>o.box(new T.MeshBasicMaterial({color:c}),.012,.05,.001,-.04+i*.016,y,z-.0056,0,a))
  o.build(root)
  return root
}
