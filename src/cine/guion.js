// Guion de la intro. Todo es función del tiempo: se puede saltar a cualquier
// instante, repetir y capturar sin estado acumulado.
export const S={
  misil:2.1,impacto:5.2,bajada:6.3,puerta:9.3,planta:10.1,
  tickets:11.3,saca:13.5,plomo:14.15,fuego:14.7,huida:14.5,congela:16.3
}
// Tiempo de sala → tiempo de la historia. Hay cámara lenta en el impacto y
// la historia se detiene al final, con un breve reencuadre de cámara.
const pace=[[0,0],[5.2,5.2],[6.5,5.75],[7.6,6.5],[10.4,9.3],[15.4,14.3],[16.3,15.2],[18.4,16.12],[19.3,S.congela]]
// Toma agregada: la cámara se acerca al misil, la caída se frena para que se
// lea el rótulo y la cámara vuelve. Lo demás conserva su montaje original.
export const EXTRA=2
export const closeup={from:2.9,near:3.7,hold:5.1,back:7.2}
export function montage(t){
  const {from,near,hold,back}=closeup
  if(t<=from)return t
  if(t>=back)return t-EXTRA
  const knots=[[from,from,1],[near,3.32,.24],[hold,3.62,.24],[back,back-EXTRA,1]]
  let i=0
  while(t>knots[i+1][0])i++
  const [a,y0,m0]=knots[i],[b,y1,m1]=knots[i+1],h=b-a,u=(t-a)/h,u2=u*u,u3=u2*u
  return (2*u3-3*u2+1)*y0+(u3-2*u2+u)*h*m0+(3*u2-2*u3)*y1+(u3-u2)*h*m1
}
export const duration=19.3+EXTRA
export const settle=1.1

export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export const mixn=(a,b,t)=>a+(b-a)*t

// Cúbica monótona: no se pasa de largo ni retrocede entre claves.
export function curve(keys){
  const n=keys.length,x=keys.map(k=>k[0]),y=keys.map(k=>k[1])
  const d=x.slice(1).map((v,i)=>(y[i+1]-y[i])/(v-x[i]))
  const m=y.map((_,i)=>i===0?d[0]:i===n-1?0:d[i-1]*d[i]<=0?0:2/(1/d[i-1]+1/d[i]))
  return t=>{
    if(t<=x[0])return y[0]
    if(t>=x[n-1])return y[n-1]
    let i=0
    while(t>x[i+1])i++
    const h=x[i+1]-x[i],u=(t-x[i])/h,u2=u*u,u3=u2*u
    return (2*u3-3*u2+1)*y[i]+(u3-2*u2+u)*h*m[i]+(3*u2-2*u3)*y[i+1]+(u3-u2)*h*m[i+1]
  }
}
const told=curve(pace)
export const story=t=>told(montage(t))
// Cuánto pesa la toma del misil: la mirada llega antes que la cámara.
export const approach=t=>({
  look:smooth(closeup.from-.1,closeup.from+.45,t)*(1-smooth(closeup.hold+.1,closeup.hold+.95,t)),
  move:smooth(closeup.from,closeup.near,t)*(1-smooth(closeup.hold,closeup.hold+.85,t))
})
// Instante de sala en el que ocurre un momento de la historia.
export function when(s){
  let a=0,b=duration
  for(let i=0;i<40;i++){const m=(a+b)/2;if(story(m)<s)a=m;else b=m}
  return b
}

// Cámara: posición, punto de mira, campo visual e inclinación.
// Las claves van en el tiempo del montaje original, sin la toma del misil.
export const shots=[
  {t:0,at:[-47,7,58],to:[-2,52,0],fov:46,roll:-.05},
  {t:2.3,at:[-35,30,62],to:[6,82,3],fov:50,roll:-.03},
  {t:3.4,at:[-26,54,57],to:[15,97,8],fov:53,roll:.01},
  {t:4.5,at:[-15,69,51],to:[8,91,8],fov:52,roll:.03},
  {t:5.25,at:[-7,77,47],to:[.5,86.5,6],fov:47,roll:.02},
  {t:6.7,at:[6,79,38],to:[1,82,5],fov:50,roll:.05},
  {t:7.7,at:[11,68,36],to:[2,55,6],fov:58,roll:.1},
  {t:8.4,at:[10,46,36],to:[1.5,28,5],fov:60,roll:.09},
  {t:9.0,at:[5,19,31],to:[.8,6,4],fov:60,roll:.05},
  {t:9.6,at:[1.4,5.2,19],to:[.4,2.6,-2],fov:55,roll:.02},
  {t:10.4,at:[.4,2.1,5.5],to:[.2,1.7,-9],fov:48,roll:0},
  {t:11.2,at:[1.2,1.66,-3.4],to:[.15,1.38,-9],fov:42,roll:0},
  {t:12.4,at:[1.35,1.56,-4.5],to:[.35,1.56,-9],fov:40,roll:0},
  {t:14.2,at:[1.0,1.52,-5.1],to:[.42,1.6,-9],fov:38,roll:-.02},
  {t:15.1,at:[.6,1.4,-4.9],to:[.4,1.5,-9],fov:40,roll:-.03},
  {t:16.3,at:[.2,1.02,-3.0],to:[.2,1.34,-8],fov:45,roll:-.04},
  {t:18.4,at:[.06,.86,-2.35],to:[.02,1.3,-8],fov:46,roll:-.05},
  {t:19.3,at:[.04,.84,-2.3],to:[0,1.3,-8],fov:46,roll:-.05}
]
function hermite(p0,p1,p2,p3,t0,t1,t2,t3,t){
  const h=t2-t1,u=(t-t1)/h
  const m1=t2===t0?0:(p2-p0)/(t2-t0)*h,m2=t3===t1?0:(p3-p1)/(t3-t1)*h
  const u2=u*u,u3=u2*u
  return (2*u3-3*u2+1)*p1+(u3-2*u2+u)*m1+(3*u2-2*u3)*p2+(u3-u2)*m2
}
export function camera(room){
  const t=montage(room),n=shots.length
  let i=0
  while(i<n-2&&t>shots[i+1].t)i++
  const b=shots[i],c=shots[i+1],a=shots[Math.max(0,i-1)],d=shots[Math.min(n-1,i+2)]
  const x=clamp(t,b.t,c.t)
  const f=get=>hermite(get(a),get(b),get(c),get(d),a.t,b.t,c.t,d.t,x)
  return {at:[0,1,2].map(j=>f(s=>s.at[j])),to:[0,1,2].map(j=>f(s=>s.to[j])),fov:f(s=>s.fov),roll:f(s=>s.roll)}
}

// Disparos: el jefe tira en ráfagas cortas hacia el frente.
export const shotsFired=[]
for(const [start,n] of [[S.fuego,4],[S.fuego+.62,5],[S.fuego+1.28,6]])
  for(let i=0;i<n;i++)shotsFired.push(+(start+i*.085).toFixed(3))
export function lastShot(s){
  let last=-1
  for(let i=0;i<shotsFired.length;i++)if(shotsFired[i]<=s)last=i
  return last
}

// Las entradas de diálogo siguen el reloj de la sala, incluida la cámara lenta.
export const dialogue={
  tickets:when(S.tickets),
  plomo:when(S.plomo)-.38,
  huida:when(S.huida+.75)
}
