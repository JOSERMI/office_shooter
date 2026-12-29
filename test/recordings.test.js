import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {build} from 'esbuild'
import {runInNewContext} from 'node:vm'
import {names,alphabet,sayings,segments} from '../src/recordings.js'
import {Game} from '../src/sim.js'

test('142 cortes locales sin colisiones, entre ellos todos los bots y los dígitos',async()=>{
  const manifest=JSON.parse(readFileSync('utilero.json')).catalogo
  const {outputFiles}=await build({entryPoints:['src/samples.js'],format:'iife',globalName:'Audio',
    loader:{'.mp3':'dataurl'},bundle:true,write:false})
  const {samples}=runInNewContext(outputFiles[0].text+';Audio')
  const victory=Buffer.from(samples.victory.split(',')[1],'base64')
  assert.equal(createHash('sha256').update(victory).digest('hex'),manifest['locutor-victory'].datos.sha256)
  assert.equal(segments.size,142)
  assert.equal(new Set(names.map(r=>r[1])).size,75)
  assert.equal(sayings.length,30)
  assert.equal(alphabet.map(r=>r[1]).join(''),'abcdefghijklmnñopqrstuvwxyz0123456789')
  for(const p of new Game(0,771,false,false,5).players)assert.ok(names.some(row=>row[1]===p.name))
  let total=0
  for(const [bank,rows] of [['names',names],['calls',sayings],['codes',alphabet]]){
    const file=manifest['locutor-'+bank]
    const bytes=Buffer.from(samples[bank].split(',')[1],'base64')
    assert.equal(createHash('sha256').update(bytes).digest('hex'),file.datos.sha256)
    let end=0
    for(const [id,text,start,len] of rows){
      assert.ok(start>=end+10&&len>15&&len<200)
      assert.deepEqual(segments.get(id),{bank,text,start:start/100,duration:len/100})
      end=start+len
    }
    total+=bytes.length
  }
  assert.ok(total<1000000)
})
