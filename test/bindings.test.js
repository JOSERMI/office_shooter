import test from 'node:test'
import assert from 'node:assert/strict'
import {preset,assign,pointerCode} from '../src/bindings.js'
test('dos perfiles, duplicados, tecla de salida y mouse',()=>{
  const keys=preset(true)
  assert.equal(keys.forward[0],'KeyI')
  assert.match(assign(keys,'aim',1,'KeyI'),/uso/)
  assert.match(assign(keys,'fire',0,'Escape'),/reservada/)
  assert.equal(assign(keys,'jump',1,'Mouse3'),'')
  assert.equal(pointerCode({type:'wheel',deltaY:-5}),'WheelUp')
  assert.equal(preset().forward[0],'KeyW')
})
