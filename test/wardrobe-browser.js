import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {startHost,connect} from './peers.js'
import {styles} from '../src/skin.js'
import {mkdirSync} from 'node:fs'
import {report} from './report.js'
const h=await startHost(),channel=process.env.BROWSER||'chrome'
const browser=await chromium.launch({channel,headless:true})
const guests=[],errors=[],dir='.tmp/p18-'+channel
mkdirSync(dir,{recursive:true})
async function player(admin){
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.setDefaultTimeout(30000)
  page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.error(m.text().slice(0,160))}})
  await page.goto(h.origin+'/LAN.html'+(admin?'#host='+h.server.admin:''))
  await page.waitForSelector('#loading',{state:'detached'})
  await page.waitForFunction(()=>document.documentElement.dataset.rigState==='glb')
  await page.waitForFunction(()=>document.documentElement.dataset.faces==='ready')
  return page
}
const snap=(p,name)=>p.screenshot({path:dir+'/'+name+'.jpg',quality:91})
const wait=(p,id,value)=>p.waitForFunction(([id,value])=>document.querySelector(id)?.textContent.includes(value),[id,value])
const tile=(parent,id)=>parent+' button[data-skin="'+id+'"]'
async function noOverflow(p,selector){
  assert.ok(await p.locator(selector).evaluate(el=>el.scrollWidth<=el.clientWidth+1),selector+' desborda')
}
try{
  const a=await player(true)
  await a.click('#closet')
  assert.equal(await a.locator('#allLooks button').count(),styles.length)
  for(const {kit} of styles){
    await a.click(tile('#allLooks',kit.style))
    assert.deepEqual(await a.evaluate(()=>['style','glove','paint'].map(k=>document.getElementById(k).selectedIndex)),Object.values(kit))
    await wait(a,'#skinTitle',styles[kit.style].name)
    const hasCape=[7,10,13].includes(kit.style)
    assert.equal(await a.isVisible('#fanModel'),hasCape)
    await snap(a,'skin-'+kit.style)
    if(kit.style===8){
      await a.click('#turnModel')
      await snap(a,'perfil')
      for(let i=0;i<3;i++)await a.click('#turnModel')
    }
    if(kit.style===9||kit.style===7){
      await a.click('#zoomModel')
      await snap(a,'detalle-'+kit.style)
      await a.click('#zoomModel')
    }
    if(hasCape){
      await a.click('#fanModel')
      await a.waitForSelector('#fanModel[aria-pressed=true]')
      const clip={x:700,y:320,width:450,height:300}
      const start=await a.screenshot({clip})
      await a.waitForTimeout(650)
      await snap(a,'viento-'+kit.style)
      assert.notDeepEqual(await a.screenshot({clip}),start)
      await a.click('#fanModel')
      await a.click('#turnModel');await a.click('#turnModel')
    }
  }
  await a.click('#turnModel');await a.click('#turnModel');await snap(a,'capa')
  await a.selectOption('#exampleWeapon',{index:4})
  await wait(a,'#weaponStats','55 m')
  await a.selectOption('#glove',{index:1})
  await a.click('#saveStyle')
  await a.reload()
  await a.click('#closet')
  await wait(a,'#skinTitle','El Topo')
  await a.click('#cancelStyle')
  await a.click('#play')
  await a.fill('#playerName','Rogelio')
  await a.selectOption('#size','5')
  await a.click('#createGame')
  assert.ok(await a.isVisible('#createPanel'))
  await a.selectOption('#roomMode','rounds');await a.fill('#teamA','Alberdi');await a.fill('#teamB','alberdi');await a.click('#createGame')
  assert.ok(await a.isVisible('#createPanel'))
  await a.fill('#teamB','Las Sierras');await a.click('#createGame')
  await wait(a,'#quickName','El Topo')
  await wait(a,'#quickDesc','Cuero')
  const icons=await a.locator('#quickLooks i').evaluateAll(items=>items.map(i=>getComputedStyle(i).backgroundImage))
  for(const [index,url] of icons.entries())assert.ok(url.includes(index===7?'/doom-':'/iconos-'))
  assert.equal(icons.length,14)
  assert.ok(await a.locator('#squads .unclaimed .portrait').evaluateAll(items=>items.length===9&&items.every(i=>getComputedStyle(i).backgroundImage.includes('/iconos-'))))
  const code=await a.innerText('#roomCode')
  const b=await player(false)
  await b.click('#play');await b.fill('#playerName','Luna');await b.fill('#code',code);await b.click('#joinGame')
  await wait(a,'#squads','Luna')
  await b.click('#squads .change')
  await wait(a,'#squads article:first-child','Luna')
  await b.click('#ready')
  await b.click(tile('#quickLooks',4))
  await wait(a,'#squads','Belgrano')
  await b.waitForSelector('#ready[aria-pressed=false]')
  await b.click('#squads .change')
  await wait(a,'#squads article:last-child','Belgrano')
  await a.click(tile('#quickLooks',6))
  await wait(b,'#squads','El Oso')
  await a.click('#resetQuick')
  await wait(a,'#quickDesc','Cuero')
  await b.click('#editQuick')
  assert.equal(await b.locator('#roomPanel').evaluate(el=>getComputedStyle(el).opacity),'0')
  await snap(b,'personalizar')
  await b.click(tile('#allLooks',8))
  await b.selectOption('#paint',{index:2})
  await b.click('#saveStyle')
  await wait(a,'#squads','Sistemas')
  await wait(b,'#quickDesc','Desgaste')
  // Remote seats use every cape and both unarmored and armored styles.
  for(let i=0;i<8;i++){
    const guest=await connect(h)
    guests.push(guest)
    guest.send('join',{code,name:'Prueba '+i,skin:styles[[7,9,10,13,3,6,12,7][i]].kit})
    await guest.next('seat')
  }
  await wait(b,'#squads .change','Pedir intercambio')
  await b.click('#squads .change')
  await wait(a,'#squads .change','Intercambiar con Luna')
  await a.click('#squads .change')
  await wait(b,'#squads article:last-child','El Topo')
  await wait(a,'#squads article:first-child','Sistemas')
  await a.click('#squads .change')
  await wait(b,'#squads .change','Intercambiar con Rogelio')
  await b.click('#squads .change')
  await wait(a,'#squads article:last-child','Sistemas')
  await wait(a,'#squads','Doctor Doom')
  await wait(b,'#squads','Gerencia')
  for(const guest of guests)guest.send('ready',{value:true})
  await b.click('#ready');await a.click('#ready')
  await a.waitForSelector('#startMatch:enabled')
  assert.equal(await b.isVisible('#startMatch'),false)
  await noOverflow(a,'#roomPanel')
  await snap(a,'sala')
  await b.setViewportSize({width:850,height:640})
  await noOverflow(b,'#roomPanel')
  await snap(b,'invitado')
  assert.equal(await a.isVisible('#hud'),false)
  await a.click('#startMatch')
  for(const p of [a,b])await p.waitForSelector('#hud')
  await wait(a,'#blue','Alberdi');await wait(b,'#red','Las Sierras')
  await snap(a,'juego')
  await a.keyboard.down('ArrowRight')
  await a.waitForTimeout(820)
  await a.keyboard.up('ArrowRight')
  await snap(a,'flanco')
  assert.deepEqual(errors,[])
  report('p18-sala-'+channel,{styles:styles.length,capes:3,classicIcons:13,doomIcon:true,zoom:true,players:2,format:'5v5',socketPlayers:8,bots:0,teams:true,tenSeatSwap:true,persistence:true,hostStart:true,errors})
  console.log(channel,'OK · sala, dos jugadores, 5v5 con ocho pares WebSocket, capas, atuendos, persistencia y arranque manual')
}catch(e){
  for(const [i,p] of browser.contexts().flatMap(c=>c.pages()).entries())await snap(p,'error'+i).catch(()=>{})
  throw e
}finally{
  for(const guest of guests)guest.ws.close()
  await browser.close()
  h.server.close();h.server.closeAllConnections()
}
