import {SRGBColorSpace,TextureLoader} from 'three'

// Independent from the illustrated UI icons. One decoded UV atlas per page,
// shared by every team, actor and LOD, including the dressing room.
export let atlasReady
let pending
async function source(){
  const data=document.documentElement.dataset
  if(location.protocol!=='file:')return data.portraits
  // Chrome blocks local WebGL image uploads from another file origin.
  // Load the same bytes as a data URL only in the stand-alone build.
  const script=document.createElement('script')
  script.src=data.localFaces
  try{
    await new Promise((ok,fail)=>{
      script.onload=ok;script.onerror=fail;document.head.append(script)
    })
    return window.TurnoFaces
  }finally{
    script.remove()
    delete window.TurnoFaces
  }
}
export function faceAtlas(){
  return pending??=source().then(async url=>{
    const texture=await new TextureLoader().loadAsync(url)
    texture.colorSpace=SRGBColorSpace
    texture.anisotropy=4
    atlasReady=texture
    return texture
  })
}
