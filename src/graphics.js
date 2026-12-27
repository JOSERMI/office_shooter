export const profiles={
  integrado:{height:540,density:.78,near:3.8,shadow:0,hz:0,
    hint:'Hasta 540p · Modelos ligeros y sombras de contacto'},
  equilibrado:{height:900,density:1,near:5,shadow:1024,hz:0,
    hint:'Hasta 900p · GLB cercanos, reflejos y sombras fijas'},
  alto:{height:1080,density:1.4,near:11,shadow:2048,hz:15,
    hint:'Hasta 1080p · GLB a media distancia y sombras a 15 Hz'},
  automatico:{height:1080,density:1,near:11,shadow:1024,hz:15,
    hint:'Ajusta la resolución, el detalle de los personajes y las sombras durante la partida.'},
  ultra:{height:1440,density:2,near:20,shadow:2048,hz:30,
    hint:'Hasta 1440p · Supermuestreo, GLB lejanos y sombras a 30 Hz'}
}
export function quality(id){
  return Object.hasOwn(profiles,id)?id:'equilibrado'
}
export function density(config,width,height,dpr){
  const max=config.height*Math.sqrt(16/9/(width*height))
  return Math.min(max,config.density,dpr*(config===profiles.ultra?1.25:1))
}
