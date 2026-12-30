// Get into the LAN room the way a person does: only a name. The first one can
// then choose how to play, inside the room.
const hidden=['skill','teamA','teamB','beacon','standard','allowTactical','allowVoice']
export async function door(p,name){
  await p.click('#play')
  await p.waitForSelector('#forms:not([hidden])')
  await p.fill('#playerName',name)
  await p.waitForSelector('#enterMatch:enabled',{timeout:20000})
  await p.click('#enterMatch')
}
export async function rules(p,settings){
  await p.waitForSelector('#settings:not([hidden])')
  if(Object.keys(settings).some(id=>hidden.includes(id))&&!await p.evaluate(()=>document.querySelector('#moreSettings').open))
    await p.click('#moreSettings summary')
  for(const [id,value] of Object.entries(settings)){
    const box=p.locator('#'+id)
    if(typeof value==='boolean')await box.setChecked(value)
    else if(id.startsWith('team')){await box.fill(value);await box.blur()}
    else await box.selectOption(String(value))
  }
}
export async function launch(p){
  await p.waitForSelector('#launch:enabled',{timeout:20000})
  await p.click('#launch')
  await p.waitForSelector('#hud:not([hidden])')
}
