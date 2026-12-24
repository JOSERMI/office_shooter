import test from 'node:test'
import assert from 'node:assert/strict'
import {normalizeName,teamNames} from '../src/names.js'
test('alias españoles, sufijos, límites, nunca HTML ni marcas de bot',()=>{
  assert.equal(normalizeName('  Jose\u0301    ','P1',['JOSÉ']),'José 2')
  assert.equal(normalizeName('  BOT 01','P1'),'P1')
  assert.equal(normalizeName('<>','P2'),'P2')
  assert.equal(normalizeName('12345678901234567','P3',['1234567890123456']),'12345678901234 2')
  assert.deepEqual(teamNames(['Mar','Mar']),['Mar','Mar 2'])
})
