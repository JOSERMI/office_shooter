import test from 'node:test'
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {runInNewContext} from 'node:vm'
import {callouts} from '../src/callouts.js'

test('cada frase del locutor tiene un MP3 propio en el banco de audio offline',async()=>{
  const {outputFiles}=await build({entryPoints:['src/samples.js'],format:'iife',globalName:'TicketsAudio',
    loader:{'.mp3':'dataurl'},bundle:true,write:false})
  const {samples}=runInNewContext(outputFiles[0].text+';TicketsAudio')
  const keys=Object.keys(callouts)
  assert.equal(keys.length,20)
  assert.equal(new Set(keys.map(key=>samples[key])).size,keys.length)
  for(const k of keys){
    assert.match(samples[k],/^data:audio\/mpeg;base64,/)
    assert.ok(callouts[k].length>4)
  }
})
