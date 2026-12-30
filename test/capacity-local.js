import {lobby} from '../server.js'
const server=lobby()
server.listen(0,'127.0.0.1',()=>{
  const host='http://127.0.0.1:'+server.address().port
  console.log('Servidor local · Formatos 1v1 a 5v5')
  console.log('Partida  '+host+'/?lan=1')
  console.log('Ctrl+C para detener')
})
