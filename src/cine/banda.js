import mix from '../../assets/audio/cine/secuencia.mp3'

// El mismo montaje se usa en el video liviano y en la versión WebGL.
// El reloj de audio mantiene cada impacto en su cuadro incluso con pocos FPS.
export function soundtrack(volume=.8){
  const player=new Audio()
  player.preload='none'
  player.volume=volume
  player.src=mix
  return {
    async start(){
      player.currentTime=0
      await player.play()
    },
    get time(){return player.paused?null:player.currentTime},
    stop(){player.pause();player.currentTime=0}
  }
}
