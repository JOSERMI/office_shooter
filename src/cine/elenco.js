import {S,clamp,smooth,curve,lastShot,shotsFired,dialogue,story} from './guion.js'
import {pose,timeline,mix} from './actor.js'

// Posición y rumbo de cada personaje en la planta baja (rumbo 0 mira a cámara).
export const places={
  jefe:{at:[.42,0,-9],yaw:-.06},
  valentina:{at:[1.34,0,-9.35],yaw:-.32},
  camila:{at:[-.5,0,-9.5],yaw:.3},
  renata:{at:[2.12,0,-10.1],yaw:-.42}
}
const still={hip:[.03,-.012,0],pelvis:[0,.05,-.035],spine:[.02,-.05,.05]}

// ------------------------------------------------------------------ jefe
const abre=pose({...still,head:[-.04,-.12,.04],
  handL:[.5,1.16,.34],elbowL:[.7,-.8,-.4],aimL:[.62,.16,.74],palmL:[-.15,.95,-.1],curlL:[.1,.12,.18,.25,.32],
  handR:[-.47,1.12,.36],elbowR:[-.7,-.8,-.4],aimR:[-.55,.12,.8],palmR:[.15,.95,-.1],curlR:[.1,.12,.18,.25,.32],
  footL:[.17,0,.07],footR:[-.17,0,-.05],face:{boca:.25,enojo:.5}})
const dedo=pose({hip:[-.02,-.02,.05],pelvis:[.04,.16,.02],spine:[.16,.14,0],head:[.02,-.2,.03],
  handR:[-.16,1.42,.56],elbowR:[-.9,-.5,-.1],aimR:[.05,-.04,1],palmR:[.25,-.95,0],curlR:[.55,0,.95,1,1],
  handL:[.27,1.04,.03],elbowL:[1,.05,-.45],aimL:[-.55,-.55,.5],palmL:[-.7,0,-.5],curlL:[.2,.35,.4,.45,.5],
  footL:[.17,0,-.06],footR:[-.16,0,.16],face:{enojo:1,boca:.35}})
const sacude=pose({handR:[-.13,1.49,.53],aimR:[.05,.22,1],spine:[.2,.12,0],head:[.07,-.18,-.02],face:{enojo:1,grito:.7}},dedo)
const busca=pose({pelvis:[0,-.2,0],spine:[.06,-.28,.03],head:[.05,.36,0],
  handR:[-.1,1.1,-.17],elbowR:[-1,-.1,-.2],aimR:[.6,-.5,-.3],palmR:[.2,0,1],curlR:[.4,.6,.7,.7,.7],
  handL:[.38,1.3,.38],elbowL:[.8,-.8,-.2],aimL:[.1,.55,.8],palmL:[-.3,.2,.9],curlL:[.1,.05,.1,.15,.2],
  footL:[.18,0,.05],footR:[-.17,0,-.05],face:{enojo:1,sonrisa:.6}})
// Arma de frente: las dos muñecas salen de los agarres del modelo.
export const aimed={at:[-.15,1.13,.33],pitch:.02,yaw:0}
const apunta=pose({hip:[0,-.055,.04],pelvis:[.03,-.3,0],spine:[.12,.2,0],neck:[.02,.05,0],head:[.05,.08,-.05],shrug:[.05,.1],
  handR:[-.177,1.0,.215],elbowR:[-1,-.25,-.7],aimR:[.16,-.12,1],palmR:[.97,.05,-.16],curlR:[.55,.55,.85,.9,.95],
  handL:[-.08,1.0,.585],elbowL:[.9,-.75,-.2],aimL:[-.42,.28,.86],palmL:[-.12,.95,-.3],curlL:[.35,.72,.76,.8,.84],
  footL:[.2,0,.24],footR:[-.2,0,-.2],turnR:-.5,face:{enojo:1,grito:1}})
const bossLine=timeline([
  [0,abre],[S.planta+.5,abre],[S.tickets-.05,dedo,.42],[S.tickets+.45,sacude,.2],[S.tickets+.75,dedo,.22],
  [S.tickets+1.1,sacude,.2],[S.tickets+1.5,dedo,.25],[S.saca,busca,.42],[S.plomo+.12,apunta,.4]
])
// Apertura de mandíbula en las vocales de cada toma, en tiempo de pantalla.
const syllables=[[0,0],[.08,.55],[.24,1],[.4,.25],[.52,.6],[.64,.1],[.77,.83],[.93,.3],[1.06,.72],[1.31,0]]
const question=curve(syllables.map(([t,a])=>[story(dialogue.tickets+t),a]))
const shout=curve([[0,0],[.13,.6],[.28,.25],[.4,.92],[.51,.12],[.64,1],[.85,.26],[.98,1],[1.22,0]].map(([t,a])=>[story(dialogue.plomo+t),a]))
export function boss(s){
  let p=bossLine(s)
  const talk=Math.max(question(s),shout(s))
  if(s>S.tickets-.1)p={...p,face:{...p.face,grito:.12+.88*talk,boca:0}}
  // Retroceso: cada tiro empuja el arma, los hombros y la cadera.
  const i=lastShot(s),age=i<0?9:s-shotsFired[i]
  const kick=Math.exp(-age*26)*Math.min(1,age*80+.4)*(i>=0)
  const heat=i<0?0:clamp((i%5)/5+.2)
  const breath=Math.sin(s*2.1)*.006
  const arm={at:[aimed.at[0]+.006*Math.sin(i*2.4)*kick,aimed.at[1]+.012*kick+breath*.4,aimed.at[2]-.045*kick],
    pitch:.055*kick+.02*heat*(i>=0),kick}
  if(s>S.plomo-.25){
    const d=[arm.at[0]-aimed.at[0],arm.at[1]-aimed.at[1],arm.at[2]-aimed.at[2]]
    const add=v=>v.map((x,j)=>x+d[j])
    p={...p,handR:add(p.handR),handL:add(p.handL),spine:[p.spine[0]-.05*kick,p.spine[1]+.04*kick,p.spine[2]],head:[p.head[0]-.05*kick,p.head[1],p.head[2]+.02*Math.sin(i*1.7)*kick]}
  }
  // Avanza dos pasos mientras tira: cada pie queda clavado hasta su turno.
  const go=smooth(S.fuego+.2,S.fuego+1.15,s)*.85
  const right=smooth(S.fuego+.25,S.fuego+.68,s),left=smooth(S.fuego+.7,S.fuego+1.12,s)
  const foot=(f,step)=>[f[0],f[1]+.09*Math.sin(Math.PI*step),f[2]+.85*step-go]
  return {pose:{...p,spine:[p.spine[0]+breath,p.spine[1],p.spine[2]],footR:foot(p.footR,right),footL:foot(p.footL,left)},arm,go}
}

// ---------------------------------------------------------- acompañantes
const jarra=pose({hip:[-.045,-.01,0],pelvis:[0,.1,.075],spine:[-.02,-.06,-.1],head:[0,-.1,-.06],
  handL:[.215,1.0,.03],elbowL:[1,.05,-.5],aimL:[-.6,-.5,.45],palmL:[-.6,0,-.6],curlL:[.15,.3,.35,.4,.45],
  handR:[-.3,.86,.12],elbowR:[-.6,-.2,-.8],aimR:[-.05,-1,.18],palmR:[.95,0,-.2],curlR:[.15,.2,.28,.36,.42],
  footL:[.11,0,.1],footR:[-.1,0,-.02],face:{sonrisa:.55}})
const cruza=pose({hip:[.03,-.01,0],pelvis:[0,-.08,-.06],spine:[-.02,.05,.06],head:[.04,.16,.05],
  handL:[-.15,1.13,.23],elbowL:[.6,-.9,.35],aimL:[-.9,.18,-.12],palmL:[.1,-.2,-.95],curlL:[.1,.25,.3,.3,.35],
  handR:[.13,1.08,.255],elbowR:[-.6,-.9,.35],aimR:[.9,.25,.05],palmR:[.0,.0,-1],curlR:[.2,.35,.4,.4,.45],
  footL:[.1,0,-.02],footR:[-.12,0,.12],face:{sonrisa:.25}})
const apoya=pose({hip:[.04,-.01,0],pelvis:[0,.12,-.07],spine:[0,.08,.08],head:[-.02,.2,.07],
  handL:[.32,.9,.12],elbowL:[.6,-.2,-.8],aimL:[.1,-1,.2],palmL:[-.95,0,-.2],curlL:[.15,.2,.28,.36,.42],
  handR:[-.21,1.02,.02],elbowR:[-1,.05,-.5],aimR:[.6,-.5,.45],palmR:[.6,0,-.6],curlR:[.15,.3,.35,.4,.45],
  footL:[.1,0,.0],footR:[-.11,0,.11],face:{sonrisa:.7}})
// Sorpresa: se cubren los oídos o la boca y se apartan del arma.
const oidos=side=>pose({hip:[.07*side,-.06,-.07],pelvis:[-.02,.12*side,-.05*side],spine:[.12,.1*side,-.12*side],neck:[.1,0,-.06*side],head:[.08,.12*side,-.08*side],shrug:[.2,.2],
  handL:[.135,1.43,.03],elbowL:[1,-.25,.35],aimL:[-.12,.85,-.5],palmL:[-1,.05,.05],curlL:[.1,.12,.15,.2,.25],
  handR:[-.135,1.43,.03],elbowR:[-1,-.25,.35],aimR:[.12,.85,-.5],palmR:[1,.05,.05],curlR:[.1,.12,.15,.2,.25],
  footL:[.12,0,-.03],footR:[-.12,0,.05],kneeL:[-.05,0,1],kneeR:[.05,0,1],face:{susto:1,boca:.75}})
const tapa=pose({hip:[-.06,-.03,-.1],pelvis:[-.05,-.16,.05],spine:[-.1,-.14,.1],neck:[-.04,-.05,.05],head:[-.05,-.12,.1],shrug:[.16,.12],
  handL:[.07,1.36,.145],elbowL:[.9,-.6,.2],aimL:[-.62,.72,-.1],palmL:[-.1,.1,-1],curlL:[.15,.15,.2,.25,.3],
  handR:[-.36,1.28,.3],elbowR:[-.8,-.8,-.1],aimR:[-.35,.9,.25],palmR:[.1,.2,.97],curlR:[.05,.05,.08,.1,.15],
  footL:[.12,0,.04],footR:[-.13,0,-.1],face:{susto:1,boca:.6}})
const cast={
  valentina:timeline([[0,jarra],[S.tickets+.5,pose({head:[.02,-.3,-.04],face:{sonrisa:.9}},jarra),.6],[S.plomo+.25,tapa,.5]]),
  camila:timeline([[0,cruza],[S.tickets+.9,pose({head:[.08,.4,.08],face:{sonrisa:.8}},cruza),.6],[S.plomo+.42,oidos(-1),.55]]),
  renata:timeline([[0,apoya],[S.tickets+.7,pose({head:[0,-.12,-.05],face:{sonrisa:.4}},apoya),.5],[S.plomo+.5,oidos(1),.5]])
}
export function friend(name,s){
  const seed={valentina:0,camila:1.7,renata:3.1}[name]
  const p=cast[name](s),b=Math.sin(s*1.7+seed)
  const shake=smooth(S.fuego,S.fuego+.2,s)*.012
  const blink=Math.max(0,1-Math.abs(((s+seed)%3.1)-1.4)*11)
  return {...p,spine:[p.spine[0]+.008*b,p.spine[1]+.012*Math.sin(s*.9+seed),p.spine[2]],
    hip:[p.hip[0]+shake*Math.sin(s*47+seed),p.hip[1]+shake*.5*Math.sin(s*61+seed),p.hip[2]],
    face:{...p.face,parpadeo:Math.max(p.face.parpadeo??0,blink*(1-(p.face.susto??0)))}}
}

// --------------------------------------------------------- desarrollador
const explica=pose({hip:[.02,-.012,0],pelvis:[0,.04,-.03],spine:[.08,.02,.03],head:[-.02,.06,0],
  handL:[.13,1.08,.33],elbowL:[.7,-.9,-.2],aimL:[-.55,.05,.85],palmL:[0,1,0],curlL:[.15,.1,.12,.14,.18],
  handR:[-.17,1.17,.4],elbowR:[-.8,-.8,-.2],aimR:[.3,.1,.95],palmR:[.3,-.9,.1],curlR:[.4,.05,.7,.8,.85],
  footL:[.13,0,.05],footR:[-.13,0,-.04],face:{boca:.3,susto:.2}})
const señala=pose({handR:[-.07,1.27,.42],aimR:[.45,-.35,.85],head:[.1,.02,.03],face:{boca:.6,susto:.4}},explica)
const ataja=pose({hip:[0,-.05,-.1],pelvis:[-.06,0,0],spine:[-.12,0,.02],neck:[-.02,0,0],head:[-.04,0,.02],shrug:[.2,.2],
  handL:[.24,1.2,.36],elbowL:[.9,-.6,-.2],aimL:[-.2,.4,.9],palmL:[-.5,.8,0],curlL:[.1,.1,.12,.14,.18],
  handR:[-.24,1.2,.36],elbowR:[-.9,-.6,-.2],aimR:[.2,.4,.9],palmR:[.5,.8,0],curlR:[.1,.1,.12,.14,.18],
  footL:[.14,0,.1],footR:[-.15,0,-.16],face:{susto:1,grito:.6}})
// Lanza la notebook por encima del hombro mientras gira.
const lanza=pose({hip:[0,-.09,.02],pelvis:[.08,-.2,.06],spine:[.02,-.35,.1],head:[-.05,.25,0],shrug:[.35,.3],
  handL:[.4,1.62,.12],elbowL:[1,-.1,.2],aimL:[.4,.9,-.1],palmL:[-.4,.2,.9],curlL:[0,0,0,.05,.1],
  handR:[-.34,1.6,.2],elbowR:[-1,-.1,.2],aimR:[-.35,.9,0],palmR:[.4,.2,.9],curlR:[0,0,0,.05,.1],
  footL:[.12,.0,.22],footR:[-.13,.02,-.22],tiltR:.5,toeR:-.4,face:{susto:1,grito:1}})
const zanco=(l)=>{
  const a=l?'L':'R',b=l?'R':'L',x=l?1:-1
  return pose({hip:[0,-.05,.02],pelvis:[.2,-.16*x,0],spine:[.22,.3*x,.03*x],neck:[-.12,0,0],head:[-.16,-.06*x,0],shrug:[.12,.12],
    ['foot'+a]:[.09*x,.3,.42],['tilt'+a]:-.15,['foot'+b]:[-.1*x,.2,-.55],['tilt'+b]:1.15,['toe'+b]:-.3,
    ['hand'+a]:[.3*x,1.06,-.25],['elbow'+a]:[.4*x,-.2,-1],['aim'+a]:[.05*x,-.4,.7],['palm'+a]:[-x,0,0],['curl'+a]:[.4,.6,.6,.6,.6],
    ['hand'+b]:[-.2*x,1.32,.42],['elbow'+b]:[-.5*x,-1,-.2],['aim'+b]:[.1*x,.7,.6],['palm'+b]:[x,0,0],['curl'+b]:[.4,.6,.6,.6,.6],
    face:{susto:1,grito:.9}})
}
// Paso intermedio: una pierna sostiene y la otra pasa flexionada.
const paso=l=>{
  const a=l?'L':'R',b=l?'R':'L',x=l?1:-1
  return pose({hip:[0,-.015,.04],pelvis:[.16,0,0],spine:[.2,0,0],neck:[-.1,0,0],head:[-.14,0,0],shrug:[.12,.12],
    ['foot'+a]:[.08*x,0,-.02],['foot'+b]:[-.09*x,.36,-.2],['knee'+b]:[-.05*x,.2,1],['tilt'+b]:.9,
    ['hand'+a]:[.27*x,1.12,.12],['elbow'+a]:[.5*x,-.5,-1],['aim'+a]:[-.05*x,.2,1],['palm'+a]:[-x,0,0],['curl'+a]:[.4,.6,.6,.6,.6],
    ['hand'+b]:[-.27*x,1.12,.12],['elbow'+b]:[-.5*x,-.5,-1],['aim'+b]:[.05*x,.2,1],['palm'+b]:[x,0,0],['curl'+b]:[.4,.6,.6,.6,.6],
    face:{susto:1,grito:.95}})
}
// Cuadro final: en el aire, brazos abiertos, con el miedo a la vista.
const huida=pose({hip:[0,.12,.05],pelvis:[.22,.1,-.05],spine:[.12,.18,.06],neck:[-.1,.18,0],head:[-.16,.3,.08],shrug:[.3,.34],
  handL:[.56,1.55,.24],elbowL:[.8,-.75,-.3],aimL:[.42,.8,.35],palmL:[-.25,.1,.95],curlL:[.0,.0,.04,.08,.12],
  handR:[-.55,1.38,.36],elbowR:[-.8,-.8,-.3],aimR:[-.52,.62,.52],palmR:[.2,.25,.93],curlR:[.0,.0,.04,.08,.12],
  footL:[.12,.36,.52],kneeL:[.12,.5,1],tiltL:-.12,turnL:.05,footR:[-.13,.44,-.66],kneeR:[-.1,-.6,1],tiltR:1.35,toeR:-.35,
  face:{susto:1,grito:1}})
const h=S.huida
const devLine=timeline([
  [0,explica],[S.planta+.3,señala,.3],[S.planta+.7,explica,.3],[S.tickets-.1,señala,.3],[S.tickets+.35,ataja,.3],
  [S.saca,pose({spine:[-.02,0,0],face:{susto:.8,boca:.3}},explica),.5],[S.plomo+.15,ataja,.28],[h+.42,lanza,.34],
  [h+.68,zanco(true),.24],[h+.83,paso(true),.15],[h+.98,zanco(false),.15],[h+1.13,paso(false),.15],[h+1.28,zanco(true),.15],[h+1.43,paso(true),.15],[S.congela-.02,huida,.35]
])
const path={
  x:curve([[0,-.36],[h,-.38],[h+.5,-.42],[S.congela,-.68]]),
  z:curve([[0,-7.35],[S.plomo,-7.35],[h+.1,-7.1],[h+.5,-6.75],[S.congela,-4.95]]),
  yaw:curve([[0,Math.PI*.93],[S.tickets,Math.PI*.95],[h+.02,Math.PI*.9],[h+.52,.1],[S.congela,-.62]])
}
export function dev(s){
  let p=devLine(s)
  const run=smooth(h+.45,h+.7,s)*(1-smooth(S.congela-.4,S.congela,s))
  const bob=run*.035*Math.abs(Math.sin((s-h-.83)*Math.PI/.3))
  if(s<S.tickets&&s>S.planta-.5)p={...p,face:{...p.face,boca:.3+.5*Math.abs(Math.sin(s*11)*Math.sin(s*4.1))}}
  const tremble=smooth(S.tickets,S.tickets+.4,s)*(1-smooth(h,h+.3,s))*.006
  return {pose:{...p,hip:[p.hip[0]+tremble*Math.sin(s*51),p.hip[1]+bob,p.hip[2]],spine:[p.spine[0]+.01*Math.sin(s*2.3),p.spine[1],p.spine[2]]},
    at:[path.x(s),0,path.z(s)],yaw:path.yaw(s)}
}
export const release=h+.36
export {mix}
