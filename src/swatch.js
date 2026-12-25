import * as T from 'three'

// One tile for the whole roster. Linear data, not sRGB.
// R = field dye, G = twill relief, B = brushing, A = surface grain.
function swatch(){
  const size=256,data=new Uint8Array(size*size*4)
  let state=81
  function noise(){
    state=Math.imul(1664525,state)+1013904223|0
    return (state>>>0)/4294967296
  }
  const grid=Float32Array.from({length:1024},noise)
  function octave(x,y,n){
    const u=x*n/size,v=y*n/size,a=Math.floor(u),b=Math.floor(v)
    const at=(i,j)=>grid[((a+i)%n)+32*((b+j)%n)]
    const row=j=>at(0,j)*(1-u+a)+at(1,j)*(u-a)
    return row(0)*(1-v+b)+row(1)*(v-b)
  }
  for(let y=0;y<size;y++){
    const line=noise()
    for(let x=0;x<size;x++){
      const i=(x+size*y)*4
      const u=x&~3,v=y&~3
      const field=.58*octave(u,v,5)+.26*octave(u,v,12)+.16*octave(u,v,32)
      data[i]=field<.38?35:field<.57?116:field<.65?175:238
      data[i+1]=28+164*(((x+y)&7)<4?x%2:y%2)+60*noise()
      data[i+2]=42+126*line+83*noise()
      data[i+3]=255*noise()
    }
  }
  const map=new T.DataTexture(data,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}
export const grain=swatch()
export function surface(shader){
  shader.uniforms.swatch={value:grain}
  shader.fragmentShader='uniform sampler2D swatch;\n'+shader.fragmentShader
}
