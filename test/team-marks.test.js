import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Group,PlaneGeometry,MeshBasicMaterial,Vector3} from 'three'
import {operator} from '../src/models.js'
import {identify,teamTone} from '../src/team-marks.js'
import {actorMarks} from '../src/actor-marks.js'
import {loadPreferences,defaults} from '../src/bindings.js'

const pen=new Proxy({},{get:()=>()=>{},set:()=>true})
const canvas={createElement:()=>({getContext:()=>pen})}
function dressed(team){
  const actor=operator(team,8),before=new Map()
  actor.traverse(m=>{if(m.isMesh)before.set(m,m.material)})
  globalThis.document=canvas
  try{identify(actor,team)}finally{delete globalThis.document}
  return {actor,before}
}
test('cada equipo lleva su contorno y un solo brazalete, sin alterar la ropa compartida',()=>{
  const [blue,red]=[dressed(0),dressed(1)]
  for(const {actor,before} of [blue,red]){
    let bands=0,lit=0
    actor.traverse(m=>{
      if(m.name==='armband')bands++
      if(before.has(m)&&m.material!==before.get(m))lit++
    })
    assert.equal(bands,1)
    assert.ok(lit>3)
    actor.updateMatrixWorld(true)
    assert.ok(actor.getObjectByName('armband').getWorldPosition(new Vector3()).x<-.2,'va en el brazo izquierdo')
  }
  const tone=a=>a.getObjectByName('armband').children[0].material.color.getHex()
  assert.deepEqual([tone(blue.actor),tone(red.actor)],teamTone)
  const shared=[...blue.before.values()].filter(m=>[...red.before.values()].includes(m))
  assert.ok(shared.length)
  // Al caer se apaga la luz y vuelve el material original.
  blue.actor.identify(false)
  for(const [mesh,material] of blue.before)assert.equal(mesh.material,material)
})
test('el rombo de los compañeros usa el color del equipo propio',()=>{
  const marks=actorMarks(new PlaneGeometry(),new MeshBasicMaterial())
  for(const team of [0,1]){
    marks.update(new Group(),[],team)
    assert.equal(marks.allies.material.color.getHex(),teamTone[team])
  }
})
test('la música sube para quien no la había tocado y respeta lo elegido',()=>{
  const read=saved=>{
    globalThis.localStorage={getItem:()=>saved&&JSON.stringify(saved)}
    try{return loadPreferences().music}finally{delete globalThis.localStorage}
  }
  const {mix,...old}=defaults()
  assert.equal(read(null),70)
  assert.equal(read({...old,music:34}),70)
  assert.equal(read({...old,music:0}),0)
  assert.equal(read({...old,music:55}),55)
  assert.equal(read({...old,music:34,mix}),34)
})
