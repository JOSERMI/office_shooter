import * as T from 'three'
import brand from '../assets/original/cine/logo-dicsys-ai.svg'

// One instance buffer per material and wing. The opposite office is often
// completely behind the camera. No individual furniture lights or shadows.
function furnish(scene,map){
  const white=0xf8f6ed,wood=0xc89965,oak=0x97623c,steel=0x475364,black=0x1a2431
  const shapes={
    box:new T.BoxGeometry(),round:new T.CylinderGeometry(1,1,1,8),
    cone:new T.CylinderGeometry(.05,1,1,10),leaf:new T.OctahedronGeometry(1)
  }
  const lit=new T.MeshLambertMaterial(),flat=new T.MeshBasicMaterial()
  const glass=new T.MeshBasicMaterial({transparent:true,opacity:.15,depthWrite:false})
  const batches=new Map()
  const obj=new T.Object3D(),tint=new T.Color()
  function part(shape,color,x,y,z,w,h,d,ry=0,rz=0,rx=0,mat=lit){
    const key=shape+'-'+mat.id+'-'+(z>14?'a':z< -14?'b':'c')
    if(!batches.has(key))batches.set(key,{shape,mat,list:[]})
    obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz)
    obj.updateMatrix()
    batches.get(key).list.push([obj.matrix.clone(),color])
  }
  const box=(...a)=>part('box',...a)
  const glow=(c,x,y,z,w,h,d)=>box(c,x,y,z,w,h,d,0,0,0,flat)
  function sheet(texture,x,y,z,w,h,yaw=0,tilt=0){
    texture.colorSpace=T.SRGBColorSpace
    texture.anisotropy=4
    const face=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,alphaTest:.15}))
    face.position.set(x,y,z);face.rotation.set(tilt,yaw,0);scene.add(face)
  }
  function paint(w,h,draw){
    const canvas=document.createElement('canvas')
    canvas.width=w;canvas.height=h
    draw(canvas.getContext('2d'))
    return new T.CanvasTexture(canvas)
  }
  function sign(text,w,h,x,y,z,yaw=0,color='#183a59'){
    const tex=paint(512,128,c=>{
      c.fillStyle=color;c.fillRect(0,0,512,128)
      c.fillStyle='#ffbe43';c.fillRect(0,0,12,128)
      c.fillStyle='#fff';c.font='bold 74px Arial';c.textAlign='center'
      c.fillText(text,260,91,462)
    })
    sheet(tex,x,y,z,w,h,yaw)
  }
  // Static ambient occlusion around the footprints and light by the windows.
  const ground=paint(1024,1536,c=>{
    c.scale(1024/map.width,1536/map.depth);c.translate(20,29)
    c.fillStyle='#bbbdb9';c.fillRect(-20,-29,40,58)
    c.fillStyle='#dbb890';c.fillRect(-5,-3.5,8,7)
    c.fillStyle='#2632411c'
    for(let i=-29;i<=29;i++){
      c.fillRect(-20,i,40,.028);c.fillRect(i,-29,.028,58)
    }
    for(const s of [-1,1]){
      const light=c.createLinearGradient(0,s*29,0,s*21)
      light.addColorStop(0,'#fffbeaac');light.addColorStop(1,'#fffbea00')
      c.fillStyle=light;c.fillRect(-20,s*21,40,s*8)
    }
    c.shadowColor='#172638aa';c.shadowBlur=16
    for(const b of map.blocks){
      c.fillStyle=b.kind==='desk'||b.kind==='meeting'?'#25253a30':'#33364435'
      c.fillRect(b.left,b.near,b.w,b.d)
    }
  })
  sheet(ground,0,0,0,map.width,map.depth,0,-Math.PI/2)
  const ceiling=paint(1024,1536,c=>{
    c.fillStyle='#aaaead';c.fillRect(0,0,1024,1536)
    for(let i=0;i<40;i++)for(let j=0;j<58;j++){
      const x=i*25.6,z=j*1536/58,lamp=i%4===2&&j%4===2
      c.fillStyle=lamp?'#ffffff':i>=11&&i<=25&&((i+j*7)%5<2)?'#3674a8':'#e0e1dc'
      c.fillRect(x+.5,z+.5,24.6,25.5)
      if(lamp){
        c.shadowColor='#fffbe5';c.shadowBlur=18;c.fillRect(x+1,z+1,24,25);c.shadowBlur=0
      }
    }
  })
  sheet(ceiling,0,3.45,0,40,58,0,Math.PI/2)
  // Draw the vector mark at a fixed resolution even when the SVG only has a viewBox.
  const logo=paint(1200,300,()=>{})
  const mark=new Image()
  mark.onload=()=>{
    logo.image.getContext('2d').drawImage(mark,0,0,1200,300)
    logo.needsUpdate=true
  }
  mark.src=brand
  const mural=paint(1400,600,c=>{
    const blue=c.createLinearGradient(0,0,1400,600)
    blue.addColorStop(0,'#0e223b');blue.addColorStop(1,'#12416a')
    c.fillStyle=blue;c.fillRect(0,0,1400,600)
    for(let i=0;i<9;i++){
      c.strokeStyle=i===2?'#f7ba3e':'#3679a5';c.lineWidth=i===2?13:3
      c.beginPath();c.arc(1300,280,140+48*i,0,2*Math.PI);c.stroke()
    }
    c.fillStyle='#f8bc4b';c.fillRect(92,95,105,11)
    c.fillStyle='#95c9e9';c.font='bold 65px Arial';c.fillText('S E C T O R',89,219)
    c.fillStyle='#f4faff';c.font='900 350px Arial';c.fillText('7G',73,509)
    c.fillStyle='#f8bc4b';c.fillRect(1280,275,40,10);c.fillRect(1295,260,10,40)
  })
  sheet(mural,2.898,1.625,0,7,3,-Math.PI/2)
  for(const s of [1,-1]){
    const yaw=s>0?0:Math.PI
    sheet(logo,-1,1.84,s*14.102,5,1.25,yaw)
    sign('CONEXIÓN',2.35,.48,-7.5,2.85,s*14.16,yaw)
    box(white,-7.5,3,s*14,5,.9,.22)
    for(const [y,h,c] of [[1.25,.32,0x19476b],[1.5,.054,0xffc049]])
      box(c,-1,y,s*3.398,8,h,.019)
    // Mark each end of the connector and its separate service corridor.
    sign(s>0?'ALA  A':'ALA  B',1.68,.48,-7.5,2.85,s*13.86,yaw+Math.PI)
    box(white,5.175,2.95,s*14,1.66,1,.22)
    sign('01  /  02  /  03',1.49,.38,5.175,2.74,s*14.125,yaw)
    sign('SERVIDORES',2.3,.44,18,1.93,s*14.12,yaw)
    sign('REUNIONES',2.7,.49,-15,1.84,s*21.38,yaw+Math.PI)
    // Roller blinds and a ribbon of daylight along the outer wall.
    for(let i=0;i<12;i++){
      const x=-20+(i+.5)*40/12
      glow(0xfffce1,x,1.99,s*28.88,3.07,2.18,.04)
      const h=1.18+.24*(i%4)
      box(0xede6d2,x,3.1-h/2,s*28.84,3.03,h,.05)
      box(steel,x,3.1-h,s*28.81,3.04,.036,.043)
      box(white,x,.91,s*28.79,3.15,.08,.27)
    }
    for(const [i,z] of [12.25,8.25,3.8].entries()){
      box(white,7.5,2.95,z*s,.24,1,1.73)
      sign('0'+(i+1),.92,.36,7.36,2.72,z*s,-Math.PI/2)
      for(const side of [-1,1])box(steel,7.5,1.23,(z+.79*side)*s,.23,2.46,.06)
    }
    box(black,19.82,1.85,s*15.6,.14,1.16,2.05)
    sign('SECTOR  7G',1.95,.94,19.74,1.86,s*15.6,-Math.PI/2)
    box(black,19.31,1.41,s*18,.55,.68,.72)
    box(steel,19.01,1.52,s*18,.05,.29,.64)
    for(let k=0;k<3;k++)part('round',white,19.12,1.17,s*(19+k*.32),.08,.18,.08)
    sign('7G',1.4,.7,-9.89,1.6,7*s,Math.PI/2)
  }
  function chair(x,z,dx,dz){
    box(black,x,.49,z,.48,.095,.51)
    box(steel,x,.285,z,.07,.4,.07)
    box(black,x+dx*.23,.79,z+dz*.23,dx?.065:.5,.58,dz?.065:.5)
    for(const side of [-1,1]){
      box(steel,x,.096,z,.59,.042,.055,side*.8)
      for(const end of [-1,1])box(black,x+.2*side,.052,z+.2*end,.075,.1,.075)
    }
  }
  function station(x,z,s){
    chair(x+s*.8,z,s,0)
    box(steel,x+.13*s,1,z,.054,.44,.052)
    box(black,x+s*.16,1.11,z,.06,.39,.69)
    glow(0x213954,x+s*.194,1.11,z,.012,.333,.63)
    box(steel,x+s*.43,.792,z,.154,.025,.4)
    box(black,x+s*.44,.8,z+.29,.086,.04,.065)
  }
  // A single repeated oak texture for all the long planters.
  const grain=paint(512,128,c=>{
    c.fillStyle='#ebc69a';c.fillRect(0,0,512,128)
    for(let i=0;i<195;i++){
      c.strokeStyle=i%3?'#83491c26':'#fff6da5e'
      c.beginPath()
      for(let x=0;x<=512;x+=8)c.lineTo(x,i*.69+2*Math.sin(x*.028+i*.2)+Math.sin(x*.11+i))
      c.stroke()
    }
  })
  grain.colorSpace=T.SRGBColorSpace
  const veneer=new T.MeshLambertMaterial({map:grain})
  function table(x,z,w,d,color){
    box(color,x,.74,z,w,.074,d)
    for(const sx of [-1,1])for(const sz of [-1,1])box(steel,x+sx*(w/2-.09),.36,z+sz*(d/2-.1),.065,.72,.065)
  }
  for(const b of map.blocks){
    const {kind,x,z,w,d,h}=b,s=Math.sign(z)
    if(kind==='void')continue
    if(kind==='glass'){
      const along=w>d,len=Math.max(w,d)
      box(0x79d6f1,x,h/2,z,w,h,d,0,0,0,glass)
      for(const y of [.05,1.1,1.18,3.4])box(y<1||y>3?steel:0xbdd9dc,x,y,z,w+.012,y<1||y>3?.1:.032,d+.012)
      const n=Math.ceil(len/1.8)
      for(let i=0;i<=n;i++){
        const offset=len*(i/n-.5)
        box(steel,x+(along?offset:0),h/2,z+(along?0:offset),.075,h,.075)
      }
    }else if(kind==='wall'||kind==='windows'){
      box(white,x,h/2,z,w,h,d)
      box(0x707981,x,.065,z,w+.025,.13,d+.025)
      box(0xd0d6d8,x,3.28,z,w+.04,.33,d+.04)
    }else if(kind==='desk'){
      table(x,z,1.24,d,white)
      box(steel,x,.924,z,.034,.31,d)
      for(const side of [-1,1])for(let i=-1;i<=1;i++)station(x,z+1.06*i,side)
    }else if(kind==='planter'){
      box(white,x,.43,z,w-.055,.86,d-.05)
      box(0xffffff,x,.97,z,w,.36,d,0,0,0,veneer)
      box(0x523d2c,x,1.15,z,w-.075,.01,d-.08)
      for(let i=0;i<9;i++)for(let k=-1;k<=1;k++){
        const rise=.195+.093*Math.sin(i*14+k*5)
        part('leaf',[0x627733,0x34602b,0x789a36][k+1],x+k*.095,1.14+rise,z-1.42+.35*i,.034,rise+.055,.066,i*.4,-k*.64,.53*Math.sin(i+k))
      }
      for(let i=-1;i<=1;i++)for(const side of [-1,1]){
        box(steel,x+side*.31,.71,z+i,.019,.03,.165)
        box(0xb0b1a8,x+side*.31,.44,z+i+.5,.012,.82,.012)
      }
    }else if(kind==='meeting'){
      table(x,z,5.43,1.62,wood)
      for(const side of [-1,1]){
        for(const offset of [-2,-.68,.68,2])chair(x+offset,z+side*1.18,0,side)
        chair(x+side*3.1,z,side,0)
      }
    }else if(kind==='corner'||kind==='private'){
      table(x,z,1.25,2.16,white)
      station(x,z,kind==='corner'?1:-1)
      chair(x+(kind==='corner'?-.91:.91),z,-1,0)
    }else if(kind==='rack'){
      box(black,x,1.1,z,w,2.2,d)
      for(let i=0;i<10;i++){
        const y=.24+i*.192
        box(steel,x,y,z+s*d/2,w-.1,.156,.03)
        glow(i%4?0x65ed98:0x52cbfb,x-.32,y,z+s*(d/2+.022),.084,.039,.013)
        box(black,x+.11,y,z+s*(d/2+.022),.47,.063,.012)
      }
    }else if(kind==='tree'){
      part('round',oak,x,.19,z,.13,.39,.13)
      for(let i=0;i<3;i++)part('cone',0x186442,x,.73+.35*i,z,.61-i*.124,1.06,.61-i*.124)
      for(let i=0;i<36;i++){
        const y=.37+i*.039,r=.57-(y-.37)*.29
        part('leaf',[0xffba26,0xf03012,0x93edff][i%3],x+Math.cos(i*2.4)*r,y,z+Math.sin(i*2.4)*r,.065,.065,.065,0,0,0,flat)
      }
      part('box',0xffc43a,x,1.95,z,.17,.17,.17,0,Math.PI/4,0,flat)
    }else if(kind==='sofa'){
      for(const a of [-.58,.58]){
        box(0x17755c,x+a,.37,z,1.06,.42,d)
        box(0x1a604d,x+a,.72,z-s*.35,1.06,.55,.18)
      }
    }else{
      box(kind==='fridge'?0xcad1d2:white,x,h/2,z,w,h,d)
      if(kind==='fridge'){
        box(steel,x,1.43,z+s*d/2,w,.034,.04)
        box(steel,x-.61,1.08,z+s*(d/2+.04),.05,.53,.07)
      }else{
        box(wood,x,h,z,w+.02,.09,d+.02)
        if(kind==='sink'){
          box(steel,x,h+.053,z,1.06,.04,.71)
          box(steel,x,1.24,z-.39*s,.045,.45,.045)
          box(steel,x,1.46,z-.26*s,.049,.045,.3)
        }
      }
    }
  }
  for(const {shape,mat,list} of batches.values()){
    const mesh=new T.InstancedMesh(shapes[shape],mat,list.length)
    list.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,tint.setHex(color))})
    scene.add(mesh)
  }
}

export function officeWorld(scene,map){
  scene.background=new T.Color(0xe4ecf2)
  scene.fog=new T.FogExp2(0xd1dfec,.012)
  const sun=new T.DirectionalLight(0xfff1d7,1.16)
  sun.position.set(-6,10,4)
  scene.add(sun,new T.HemisphereLight(0xf5faff,0xaaa7a0,1.93))
  scene.skyline=new T.Group()
  scene.detail=()=>{}
  scene.populate=()=>{furnish(scene,map);scene.populate=null}
  return scene
}
