import test from 'node:test'
import assert from 'node:assert/strict'
import {timing} from './timing.js'

test('la separación se mide por tick aun con relojes desfasados y pasos agrupados',()=>{
  const ticks=[3,6,15]
  const sent=[12,62,213].map((at,i)=>({tick:ticks[i],at,epoch:1000+at}))
  const received=[2000,2110,2201].map((at,i)=>({tick:ticks[i],at}))
  const report=timing(sent,received,[[1050,1150]])
  assert.equal(report.sendMS.max,151)
  assert.equal(report.receiveMS.max,110)
  assert.equal(report.top[0].differenceMS,60)
  assert.equal(report.top[1].hostPauseOverlapMS,88)
  assert.equal(report.top[1].steps,9)
  assert.equal(report.over100,1)
})
