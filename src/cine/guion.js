// Guion de la intro. Todo es función del tiempo: se puede saltar a cualquier
// instante, repetir y capturar sin estado acumulado.
export const S={
  misil:2.1,impacto:5.2,bajada:6.3,puerta:9.3,planta:10.1,
  tickets:11.3,saca:13.5,plomo:14.15,fuego:14.7,huida:14.5,congela:16.3
}
// Tiempo de sala → tiempo de la historia. Hay cámara lenta en el impacto y
// la historia se detiene al final, pero la cámara sigue viva.
const pace=[[0,0],[5.2,5.2],[6.5,5.75],[7.6,6.5],[10.4,9.3],[15.4,14.3],[16.3,15.2],[18.4,16.12],[19.3,S.congela]]
export const duration=19.3
export const settle=2.4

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
export const story=curve(pace)
// Instante de sala en el que ocurre un momento de la historia.
export function when(s){
  let a=0,b=duration
  for(let i=0;i<40;i++){const m=(a+b)/2;if(story(m)<s)a=m;else b=m}
  return b
}

// Cámara: posición, punto de mira, campo visual e inclinación.
// Las claves van en tiempo de sala. «corte» evita interpolar con la anterior.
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
export function camera(t){
  const n=shots.length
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

// Globos y onomatopeyas, en tiempo de la historia.
export const words=[
  {id:'silbido',text:'¡FIUUUU!',from:3.1,to:5.05,kind:'filo',color:'#ffffff',ink:'#0c2c5e',tilt:-.2},
  {id:'boom',text:'¡KA-BOOOM!',from:S.impacto+.03,to:S.bajada+.35,kind:'estrella',color:'#ffd21f',ink:'#d3200f',tilt:-.09},
  {id:'crash',text:'¡CRASH!',from:8.55,to:9.35,kind:'estrella',color:'#ffffff',ink:'#0075be',tilt:.12},
  {id:'tickets',text:['¿¿QUERÉS','TUS TICKETS???'],from:S.tickets,to:S.saca+.25,kind:'globo',color:'#ffffff',ink:'#15171c',tilt:-.02},
  {id:'plomo',text:['¡¡TOMÁ','PLOMO!!'],from:S.plomo,to:99,kind:'grito',color:'#ffe23d',ink:'#b3100f',tilt:-.05},
  {id:'ratata',text:'¡RATATATÁ!',from:S.fuego+.05,to:99,kind:'estrella',color:'#ff8a1f',ink:'#4a0b06',tilt:.1},
  {id:'nooo',text:'¡¡NOOO!!',from:S.huida+.75,to:99,kind:'filo',color:'#7fe0ff',ink:'#0a2348',tilt:.14}
]
// Aparición con rebote y salida rápida.
export function pop(word,s){
  if(s<word.from||s>word.to)return 0
  const a=(s-word.from)/.26,b=(word.to-s)/.14
  const rise=a>=1?1:1+2.7*(a-1)**3+1.7*(a-1)**2
  return Math.max(0,Math.min(rise,b<1?b:9))
}
