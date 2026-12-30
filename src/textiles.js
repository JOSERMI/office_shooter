import {BufferGeometry,BufferAttribute,MeshStandardMaterial,TextureLoader} from 'three'

// Linear dyes from the Blender study. Shared details use the player's
// selected colors for gloves and patches instead of overriding their kit.
const ink={
  sarga:[.028,.049,.076],ripstop:[.069,.086,.063],nailon:[.042,.049,.037],
  goma:[.041,.051,.05],strap:[.019,.026,.025],correa:[.031,.026,.019],
  guante:[.068,.094,.058],palm:[.019,.028,.022],metal:[.234,.192,.132],
  suela:[.011,.012,.013],toe:[.027,.021,.016],cuero:[.077,.043,.023],
  lug:[.154,.109,.062],lace:[.252,.193,.116],refuerzo:[.01,.014,.017]
}
const bytes=s=>Uint8Array.from(atob(s),ch=>ch.charCodeAt(0))

export function tailor(patterns,[map,normalMap,roughnessMap]){
  // The albedo atlas reserves headroom for light stitching on dark fabric.
  const material=new MeshStandardMaterial({vertexColors:true,map,normalMap,roughnessMap,
    aoMap:roughnessMap,metalnessMap:roughnessMap,roughness:1,metalness:1,envMapIntensity:.43})
  material.color.setScalar(3)
  material.normalScale.setScalar(.85)
  const cuts=new Map(),fitted=new WeakMap()
  for(const [name,p] of Object.entries(patterns)){
    const uv=new BufferAttribute(new Uint16Array(bytes(p.uv).buffer),2,true)
    cuts.set(name,{uv,ids:bytes(p.ids),slots:p.slots,variants:new Map()})
  }
  function sleeveUV(cut,zone,style){
    // Short jerseys leave the forearms bare. Keep skin and team trim
    // outside the woven panel. The two bare kits share the same UVs.
    const mode=style===5||style===6?'bare':style===3||style===4?'jersey':null
    if(!mode)return cut.uv
    if(!cut.variants.has(mode)){
      const uv=cut.uv.clone()
      for(let i=0;i<zone.count;i++){
        const id=zone.getX(i)
        if(id>=5||mode==='bare'&&id===1)uv.setXY(i,632/1280,960/1024)
      }
      cut.variants.set(mode,uv)
    }
    return cut.variants.get(mode)
  }
  function fit(mesh,style,glove){
    const base=mesh.geometry
    if(fitted.has(base))return fitted.get(base)
    const cut=cuts.get(mesh.name),{ids,slots}=cut
    const uv=mesh.name==='Guard_fabric'?sleeveUV(cut,base.attributes._zone,style):cut.uv
    const color=base.attributes.color.clone()
    if(color.count!==ids.length||uv.count!==ids.length)return
    for(let i=0;i<ids.length;i++){
      const slot=slots[ids[i]]
      if(style!==13&&(slot==='sarga'||slot==='ripstop'))continue
      if((slot==='guante'||slot==='palm')&&glove!==2){
        if(slot==='palm')color.setXYZ(i,color.getX(i)*.3,color.getY(i)*.3,color.getZ(i)*.3)
        continue
      }
      if(ink[slot])color.setXYZ(i,...ink[slot])
    }
    const geo=new BufferGeometry()
    geo.setIndex(base.index)
    for(const [key,value] of Object.entries(base.attributes))geo.setAttribute(key,value)
    geo.setAttribute('uv',uv)
    geo.setAttribute('color',color)
    fitted.set(base,geo)
    return geo
  }
  return (actor,style,glove)=>{
    for(const name of cuts.keys()){
      if(name==='Cloth'&&style!==13)continue
      const mesh=actor.getObjectByName(name)
      if(!mesh)continue
      const geo=fit(mesh,style,glove)
      if(geo){mesh.geometry=geo;mesh.material=material}
    }
  }
}

// One optional pack for both LAN and file://. The light profile never
// requests it. If unavailable, keep the original materials on the GLBs.
export async function textiles(){
  const url=document.documentElement.dataset.textiles
  if(!url)return
  const script=document.createElement('script')
  script.src=url
  try{
    await new Promise((ok,fail)=>{
      script.onload=ok;script.onerror=fail;document.head.append(script)
    })
    const {patterns,maps}=window.TicketsTextiles
    const loader=new TextureLoader()
    const apply=tailor(patterns,await Promise.all(maps.map(src=>loader.loadAsync(src))))
    document.documentElement.dataset.uniform='ready'
    return apply
  }catch{
    document.documentElement.dataset.uniform='fallback'
  }finally{
    script.remove()
    delete window.TicketsTextiles
  }
}
