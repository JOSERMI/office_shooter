import {lobby} from '../server.js'
const server=lobby()
server.listen(0,'127.0.0.1',()=>{
  const host='http://127.0.0.1:'+server.address().port
  console.log('Anfitrión local · Formatos 1v1 a 5v5')
  console.log('Solo anfitrión  '+host+'/#host='+server.admin)
  console.log('Ctrl+C para detener')
})
