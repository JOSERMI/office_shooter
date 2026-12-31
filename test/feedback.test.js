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

import {defaults,loadPreferences,savePreferences} from '../src/bindings.js'
test('juego para adultos: todo encendido de entrada, también para quien ya había jugado, y después manda cada uno',t=>{
 const store=new Map()
 globalThis.localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}
 t.after(()=>{delete globalThis.localStorage})
 const on={blood:true,language:true,voice:true}
 assert.deepEqual(filters(true,defaults()),on)
 // Saved by an earlier version, when all of it was off without asking.
 const {adult,...old}=defaults()
 store.set('tc.preferences.2',JSON.stringify({...old,tactical:false,blood:false,voice:false,language:false,music:12}))
 const back=loadPreferences()
 assert.deepEqual(filters(true,back),on);assert.equal(back.music,12)
 back.blood=false;savePreferences(back)
 assert.deepEqual(filters(true,loadPreferences()),{...on,blood:false})
})
