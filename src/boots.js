import {bar,box,contour,group} from './shapes.js'

const sole=0x13171b,leather=0x332f2c,rim=0x504c44,cord=0xa59678

// Sections from the big toe to the back of the heel. Round the sides but
// leave the tread flat. The arch lifts off the floor between heel and ball.
function last(g,color,side,rows,n=10){
  const shoe=contour(g,color,rows.map(([z,w,bottom,top])=>[z,w,(top-bottom)/2,-(top+bottom)/2]),n)
  for(const geo of [shoe.geometry,shoe.userData.coarse]){
    const p=geo.attributes.position
    for(let i=0;i<p.count;i++){
      const z=p.getY(i)
      const [,w,lo,hi]=rows.find(r=>Math.abs(z-r[0])<.00001)
      const round=a=>Math.sign(a)*Math.pow(Math.abs(a),.61)
      const center=-(hi+lo)/2,h=(hi-lo)/2
      const shift=side*(z<-.15?-.011:0)
      const level=round((p.getZ(i)-center)/h)
      // In the reduced mesh a single silhouette includes the sole and vamp.
      const top=color===sole&&geo===shoe.userData.coarse?
        (z<-.18?.063:z<-.1?.09:.135):hi
      p.setXYZ(i,shift+w*round(p.getX(i)/w),z,-lo-(top-lo)*(1-level)*.5)
    }
    geo.computeVertexNormals()
  }
  shoe.rotation.x=Math.PI/2
  shoe.userData.fabric=false
  return shoe
}

export function boot(g,side){
  last(g,sole,side,[[-.213,.024,.021,.042],[-.201,.053,.012,.044],
    [-.17,.072,.006,.044],[-.105,.077,.006,.04],[-.06,.068,.009,.041],
    [-.021,.059,.019,.043],[.014,.063,.007,.043],[.072,.066,.006,.045],[.092,.049,.008,.047]])
  last(g,leather,side,[[-.208,.028,.038,.056],[-.187,.063,.033,.079],
    [-.139,.072,.033,.091],[-.102,.071,.034,.108],[-.066,.064,.034,.146],
    [-.03,.062,.035,.169],[.051,.066,.037,.158],[.084,.054,.04,.117]]).userData.nearOnly=true
  last(g,0x242526,side,[[-.21,.029,.043,.06],[-.19,.064,.041,.083],
    [-.161,.071,.041,.09],[-.15,.072,.042,.092]],10).userData.nearOnly=true
  contour(g,0x2c2b2a,[[.079,.063,.071],[.126,.068,.082,-.005],
    [.171,.071,.078,.002],[.192,.076,.077,.006],[.211,.072,.074,.005]],12)
  const cuff=contour(g,sole,[[.175,.073,.08,.003],[.19,.079,.082,.006],[.204,.076,.079,.006]],12)
  cuff.userData.nearOnly=true
  for(const z of [-.164,-.127,-.09,.024,.064]){
    const w=z<-.08?.126:.111
    const block=box(g,0x202322,0,.007,z,w,.014,.016)
    block.userData.nearOnly=true
  }
  const tongue=group(g,0,.142,-.087)
  tongue.rotation.x=.48
  box(tongue,0x232427,0,0,.009,.076,.103,.025)
  for(const s of [-1,1]){
    bar(g,rim,[s*.065,.05,-.115],[s*.061,.121,-.055],.009)
    bar(g,rim,[s*.064,.052,.067],[s*.063,.131,.028],.011)
    bar(g,rim,[s*.07,.04,-.146],[s*.067,.04,.063],.005).userData.nearOnly=true
    bar(tongue,leather,[s*.039,-.046,0],[s*.039,.048,0],.021)
    for(let i=0;i<4;i++){
      const y=-.038+i*.021
      box(tongue,rim,s*.038,y,-.009,.015,.012,.007)
      bar(tongue,cord,[s*.038,y,-.013],[-s*.038,y+.02,-.014],.0047)
    }
  }
  box(g,sole,0,.171,.082,.029,.091,.012)
}
