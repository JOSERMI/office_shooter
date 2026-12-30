import {SRGBColorSpace,TextureLoader} from 'three'

// Independent from the illustrated UI icons. One decoded UV atlas per page,
// shared by every team, actor and LOD, including the dressing room.
export let atlasReady,clothReady
let pending,faces,cloth
async function source(){
  const data=document.documentElement.dataset
  if(location.protocol!=='file:')return [data.portraits,data.cloth]
  // Chrome blocks local WebGL image uploads from another file origin.
  // Load the same bytes as a data URL only in the stand-alone build.
  const script=document.createElement('script')
  script.src=data.localFaces
  try{
    await new Promise((ok,fail)=>{
      script.onload=ok;script.onerror=fail;document.head.append(script)
    })
    return window.TicketsFaces
  }finally{
    script.remove()
    delete window.TicketsFaces
  }
}
function load(index){
  pending??=source()
  return pending.then(async urls=>{
    const texture=await new TextureLoader().loadAsync(urls[index])
    texture.colorSpace=SRGBColorSpace
    texture.anisotropy=4
    return texture
  })
}
export function faceAtlas(){
  return faces??=load(0).then(texture=>atlasReady=texture)
}
export function clothAtlas(){
  return cloth??=load(1).then(texture=>clothReady=texture)
}
