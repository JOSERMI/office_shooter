import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {musicLibrary} from '../src/music-library.js'
import {matchTrack} from '../src/playlist.js'
import {startHost} from './peers.js'

test('la sala comparte tema en cada partida y recorre toda la lista antes de repetir',()=>{
  const tracks=Array.from({length:27},(_,i)=>String(i+2))
  const rotation=tracks.map((_,i)=>matchTrack(tracks,'CERO',i+1))
  assert.equal(new Set(rotation).size,27)
  assert.equal(matchTrack(tracks,'CERO',28),rotation[0])
  assert.equal(matchTrack(tracks.slice(),'CERO',11),rotation[10])
  assert.notEqual(matchTrack(tracks,'OTRA',11),rotation[10])
  assert.equal(matchTrack(['solo'],'CERO',22),'solo')
  assert.equal(matchTrack([],'CERO',1),'')
})

test('el host reserva el tema 02 para el menú y sirve los otros MP3 sin exponer otras rutas',async t=>{
  const musicDir=mkdtempSync(join(tmpdir(),'tc-musica-'))
  t.after(()=>rmSync(musicDir,{recursive:true,force:true}))
  assert.equal(musicLibrary(join(musicDir,'sin-carpeta')).paths.size,0)
  const menu='02-unreal-tournament-menu.mp3'
  for(const name of ['03-b.mp3','02-a.mp3',menu,'01-otra.mp3','Mi canción #2.MP3','notas.txt','02-script.js']){
    writeFileSync(join(musicDir,name),'0123456789')
  }
  const {server,origin}=await startHost({musicDir})
  t.after(()=>server.close())
  const catalog=await fetch(origin+'/musica.js')
  assert.equal(catalog.headers.get('cache-control'),'no-store')
  assert.equal(await catalog.text(),'window.TicketsMenuTrack="'+menu+'";\nwindow.TicketsTracks=["01-otra.mp3","02-a.mp3","03-b.mp3","Mi canción #2.MP3"];\n')
  const folder=origin+'/assets/audio/musica/ut/'
  assert.equal(await (await fetch(folder+menu)).text(),'0123456789')
  assert.equal(await (await fetch(folder+encodeURIComponent('Mi canción #2.MP3'))).text(),'0123456789')
  const url=folder+'02-a.mp3'
  const info=await fetch(url,{method:'HEAD'})
  assert.equal(info.headers.get('content-type'),'audio/mpeg')
  assert.equal(info.headers.get('content-length'),'10')
  assert.equal(info.headers.get('accept-ranges'),'bytes')
  assert.equal(await info.text(),'')
  assert.equal(await (await fetch(url)).text(),'0123456789')
  for(const [range,result] of [['2-5','2345'],['-2','89'],['7-','789'],['9-22','9']]){
    const r=await fetch(url,{headers:{range:'bytes='+range}})
    assert.equal(r.status,206)
    assert.equal(await r.text(),result)
    assert.ok(r.headers.get('content-range').endsWith('/10'))
  }
  for(const range of ['11-','5-2','-0','-','1-3,6-7']){
    const r=await fetch(url,{headers:{range:'bytes='+range}})
    assert.equal(r.status,416)
    assert.equal(r.headers.get('content-range'),'bytes */10')
  }
  for(const name of ['notas.txt','../02-a.mp3','%2e%2e%2f02-a.mp3','02-script.js']){
    assert.equal((await fetch(folder+name)).status,404)
  }
  assert.equal((await fetch(url,{method:'POST'})).status,404)
})

test('la pista de menú nunca entra a una partida aunque sea el único archivo',t=>{
  const root=mkdtempSync(join(tmpdir(),'tc-menu-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  assert.equal(musicLibrary(root).script,'window.TicketsMenuTrack="";\nwindow.TicketsTracks=[];\n')
  writeFileSync(join(root,'02-Unreal-Tournament-Menu.MP3'),'menu')
  assert.equal(musicLibrary(root).script,'window.TicketsMenuTrack="02-Unreal-Tournament-Menu.MP3";\nwindow.TicketsTracks=[];\n')
})
