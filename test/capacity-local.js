import {lobby} from '../server.js'
const server=lobby({capacityTest:true})
server.listen(0,'127.0.0.1',()=>{
  const host='http://127.0.0.1:'+server.address().port
  console.log('Prueba local 4v4 / 5v5 · Sin acceso desde otras PCs')
  console.log('Solo anfitrión  '+host+'/#host='+server.admin)
  console.log('Ctrl+C para detener')
})
