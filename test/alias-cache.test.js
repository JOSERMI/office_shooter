import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,readFile,readdir} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {aliasCache,aliasText,rollCall,nameCut} from '../scripts/alias-cache.js'

const sample='assets/audio/locutor/demo.mp3'
const directory=()=>mkdtemp(join(tmpdir(),'tc-alias-'))
const fake=generate=>({async prepare(){},generate,close(){}})
test('el banco local y los nombres no válidos no llegan a Sound',()=>{
  for(const n of ['Juan','P1','Nico 2','Tano','BOT · Vega','../audio','[voz]','--','123',''])assert.equal(aliasText(n),'')
  assert.equal(aliasText('Fentanilo_42'),'Fentanilo 42')
  assert.equal(aliasText('Rogelio 2'),'Rogelio 2')
})
test('un solo productor, una toma por nombre, caché sin conexión y sin bloquear por otros alias',async()=>{
  const dir=await directory(),seen=[]
  let release,started
  const busy=new Promise(r=>{started=r})
  const source=fake(async text=>{
    seen.push(text)
    if(text==='Fentanilo'){started();await new Promise(r=>{release=r})}
    return sample
  })
  const c=aliasCache({dir,source})
  const results=await Promise.all(['Rogelio','ROGELIO','rogelio'].map(name=>c.obtain(name)))
  assert.deepEqual(seen,['Rogelio'])
  assert.ok(results.every(r=>r===results[0]))
  const one=c.obtain('Fentanilo')
  await busy
  const two=c.obtain('Matilde')
  assert.deepEqual(await c.obtain('Rogelio'),results[0])
  assert.deepEqual(seen,['Rogelio','Fentanilo'])
  release()
  await Promise.all([one,two])
  c.close()
  assert.deepEqual(seen,['Rogelio','Fentanilo','Matilde'])
  assert.ok(!(await readdir(dir)).join('').toLowerCase().includes('rogelio'))
  const offline=aliasCache({dir,source,limit:0})
  assert.deepEqual((await offline.obtain('Rogelio')).bytes,await readFile(sample))
  assert.ok(!await offline.obtain('Desconocido'))
  assert.equal(seen.length,3)
})
test('la cuota persiste tras reiniciar y no se vuelve a cobrar una toma incierta',async()=>{
  const dir=await directory()
  let calls=0
  const source=fake(async()=>{calls++;throw Error('incierta')})
  const cache=limit=>aliasCache({dir,source,limit,warn(){}})
  assert.ok(!await cache(1).obtain('Rogelio'))
  assert.ok(!await cache(3).obtain('Rogelio'))
  assert.ok(!await cache(1).obtain('Hernando'))
  assert.ok(!await cache(3).obtain('Hernando',false))
  assert.equal(calls,1)
})
test('se aísla la primera lectura completa y se rechazan los cortes vacíos',async()=>{
  const {stride,args}=rollCall('Rogelio')
  const wav=await readFile('capturas/voces/relato.wav')
  assert.equal(args.transcript[0].text,'¡Rogelio!')
  assert.ok(args.transcript.at(-1).end<args.seconds)
  const segment=Buffer.from(wav)
  segment.fill(0,44+48000*4)
  const clip=nameCut(segment,stride)
  assert.equal(clip.readUInt32LE(4),clip.length-8)
  assert.equal(clip.readUInt32LE(40),clip.length-44)
  assert.ok(clip.length<44+48000*4*1.1)
  segment.fill(0,44)
  assert.throws(()=>nameCut(segment,stride))
  assert.throws(()=>nameCut(Buffer.alloc(32),stride))
})
