import test from 'node:test'
import assert from 'node:assert/strict'
import {filters} from '../src/feedback.js'
test('perfil de oficina prevalece al volver y cada filtro es independiente',()=>{
 const p={tactical:true,blood:true,language:true,voice:true}
 const off={blood:false,language:false,voice:false}
 assert.deepEqual(filters(false,p),off)
 assert.deepEqual(filters(undefined,p),off)
 assert.deepEqual(filters(true,{...p,tactical:false}),off)
 assert.deepEqual(filters(true,{...p,blood:false}),{...off,language:true,voice:true})
})
