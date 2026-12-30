import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
const config=JSON.parse(readFileSync('utilero.json'))
for(const dir of process.argv.slice(2)){
  for(const name of readdirSync('assets/'+dir)){
    const key=dir+'-'+name.replaceAll('.','-')
    const data=readFileSync('assets/'+dir+'/'+name)
    const source=dir==='audio'?'Sound':dir==='pbr'?'Poly Haven':'Cero Tickets'
    config.catalogo[key]={destino:dir+'/'+name,manual:true,licencia:source==='Poly Haven'?'CC0-1.0':'Original · '+source,
      datos:{autor:source,bytes:String(data.length),sha256:createHash('sha256').update(data).digest('hex')}}
  }
}
writeFileSync('utilero.json',JSON.stringify(config,null,2)+'\n')
