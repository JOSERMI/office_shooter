import {readFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {config,interfaces} from './src/host.js'
import {lobby} from './server.js'
import {start} from './src/host.js'
if(Number(process.versions.node.split('.')[0])<22)throw Error('Se requiere Node.js 22 o posterior')
const read=f=>JSON.parse(readFileSync(f,'utf8').replace(/^\uFEFF/,''))
const files=read('hashes.json')
for(const [file,expected] of Object.entries(files)){
 const hash=createHash('sha256').update(readFileSync(file)).digest('hex')
 if(hash!==expected)throw Error('El paquete cambió. Volvé a extraer el ZIP. Archivo '+file)
}
const settings=existsSync('host.json')?read('host.json'):{}
for(const key of ['PORT','ROOMS','TC_CERT','TC_KEY'])if(settings[key])process.env[key]=String(settings[key])
if(settings.TC_NOMBRES!=null)process.env.TC_NOMBRES=String(settings.TC_NOMBRES)
if(settings.BIND)process.argv.push('--bind',String(settings.BIND))
console.log('Cero Tickets '+read('package.json').version+' · Node '+process.versions.node+' · Archivos verificados')
console.log('Interfaces locales',interfaces().join(', '))
if(process.argv.includes('--check'))config([],process.env)
else start(lobby)
