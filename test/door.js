// Fill in the LAN form the way a person does: a name and, when nobody is
// playing yet, how the match will be.
const hidden=['skill','teamA','teamB','standard','allowTactical','allowVoice']
export async function door(p,name,settings={}){
  await p.click('#play')
  await p.waitForSelector('#forms:not([hidden])')
  await p.fill('#playerName',name)
  if(Object.keys(settings).some(id=>hidden.includes(id))&&!await p.evaluate(()=>document.querySelector('#moreSettings').open))
    await p.click('#moreSettings summary')
  for(const [id,value] of Object.entries(settings)){
    if(typeof value==='boolean')await p.setChecked('#'+id,value)
    else if(id.startsWith('team'))await p.fill('#'+id,value)
    else await p.selectOption('#'+id,String(value))
  }
  await p.waitForSelector('#enterMatch:enabled',{timeout:20000})
  await p.click('#enterMatch')
}
