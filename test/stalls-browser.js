// Ningún programa gráfico debe compilarse con la partida en marcha: cada uno
// congela el juego. Falla si aparece un material que el ensayo previo no vio.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {startHost} from './peers.js'
const {server,origin}=await startHost()
const browser=await chromium.launch({channel:process.env.BROWSER||'chrome',headless:true})
try{
  // Several seeds: who falls, with which weapon and how close, changes what shows up.
  for(const [map,seed] of [[1,7],[0,7],[1,31],[2,5]]){
    const page=await browser.newPage({viewport:{width:1280,height:720}}),errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.addInitScript(()=>{
      let seed=Number(new URLSearchParams(location.search).get('azar')||7)
      Math.random=()=>(seed=seed*16807%2147483647)/2147483647
      window.linked=[]
      const link=WebGL2RenderingContext.prototype.linkProgram
      WebGL2RenderingContext.prototype.linkProgram=function(program){
        linked.push(document.getElementById('menu')?.hidden===true)
        return link.call(this,program)
      }
    })
    await page.goto(origin+'/?intro=0&azar='+seed)
    await page.waitForFunction(()=>!document.getElementById('loading')&&document.documentElement.dataset.rigState==='glb')
    await page.click('.maps [data-map="'+map+'"]')
    await page.selectOption('#practiceMinutes','1')
    // Sin espera: quien juega apenas abre también tiene que encontrar todo listo.
    await page.click('#play')
    await page.waitForSelector('#versus',{timeout:15000})
    await page.waitForSelector('#go',{timeout:15000})
    for(let i=0;i<12;i++){
      const key=['w','d','w','a'][i%4],turn=i%2?'ArrowLeft':'ArrowRight'
      await page.keyboard.down(key);await page.keyboard.down(turn)
      if(i%3===0)await page.keyboard.down('f')
      await page.waitForTimeout(600)
      for(const k of [key,turn,'f'])await page.keyboard.up(k)
      if(i===2)await page.keyboard.press('Digit1')
      if(i===3)await page.keyboard.press('Digit2')
      if(i===4)await page.keyboard.press('h')
      if(i===6)await page.keyboard.press('r')
    }
    const linked=await page.evaluate(()=>window.linked)
    assert.ok(linked.length>40,'el ensayo tiene que compilar los programas')
    assert.equal(linked.filter(Boolean).length,0,'programas compilados en partida, mapa '+map)
    assert.match(await page.innerText('#status'),/^\d+ FPS$/)
    assert.deepEqual(errors,[])
    await page.close()
    console.log('Mapa',map,'·',linked.length,'programas listos antes de jugar')
  }
}finally{await browser.close();server.close();server.closeAllConnections()}
