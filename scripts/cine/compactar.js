// Reduce los GLB de la intro sin decodificadores extra: normales, pesos,
// colores y UV pasan a enteros con KHR_mesh_quantization, que Three lee solo.
import {readFileSync,writeFileSync} from 'node:fs'

const types={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}
const arrays={5120:Int8Array,5121:Uint8Array,5122:Int16Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array}

export function compact(bytes){
  const jsonLength=bytes.readUInt32LE(12)
  const doc=JSON.parse(bytes.subarray(20,20+jsonLength))
  const bin=bytes.subarray(28+jsonLength)
  const read=(view,offset,type,count)=>{
    const v=doc.bufferViews[view],A=arrays[type]
    const at=(v.byteOffset??0)+(offset??0)
    return new A(bin.buffer.slice(bin.byteOffset+at,bin.byteOffset+at+count*A.BYTES_PER_ELEMENT))
  }
  const chunks=[],views=[]
  let length=0
  const store=(data,target,stride)=>{
    const raw=Buffer.from(data.buffer,data.byteOffset,data.byteLength)
    const pad=(4-length%4)%4
    if(pad){chunks.push(Buffer.alloc(pad));length+=pad}
    chunks.push(raw)
    views.push({buffer:0,byteOffset:length,byteLength:raw.length,...(stride&&{byteStride:stride}),...(target&&{target})})
    length+=raw.length
    return views.length-1
  }
  const roles=new Map()
  for(const mesh of doc.meshes??[])for(const p of mesh.primitives){
    roles.set(p.indices,'INDEX')
    for(const [k,a] of Object.entries(p.attributes))roles.set(a,k)
    for(const t of p.targets??[])for(const a of Object.values(t))roles.set(a,'MORPH')
  }
  let quantized=false
  doc.accessors.forEach((a,id)=>{
    const role=roles.get(id),n=types[a.type]
    if(a.sparse){
      const s=a.sparse
      s.indices={...s.indices,bufferView:store(read(s.indices.bufferView,s.indices.byteOffset,s.indices.componentType,s.count)),byteOffset:0}
      s.values={...s.values,bufferView:store(read(s.values.bufferView,s.values.byteOffset,a.componentType,s.count*n)),byteOffset:0}
      if(a.bufferView===undefined)return
    }
    if(a.bufferView===undefined)return
    const src=read(a.bufferView,a.byteOffset,a.componentType,a.count*n)
    delete a.byteOffset
    const pack=(A,type,size,max)=>{
      const out=new A(a.count*size)
      for(let i=0;i<a.count;i++)for(let j=0;j<Math.min(n,size);j++)out[i*size+j]=Math.round(src[i*n+j]*max)
      if(role==='WEIGHTS_0')for(let i=0;i<a.count;i++){
        // La suma tiene que dar 255 exacto o la malla se encoge.
        let top=0,sum=0
        for(let j=0;j<4;j++){sum+=out[i*4+j];if(out[i*4+j]>out[i*4+top])top=j}
        out[i*4+top]+=255-sum
      }
      a.componentType=type;a.normalized=true
      delete a.min;delete a.max
      quantized=true
      a.bufferView=store(out,34962,size*A.BYTES_PER_ELEMENT)
    }
    const real=a.componentType===5126
    if(role==='NORMAL'&&real)pack(Int8Array,5120,4,127)
    else if(role==='WEIGHTS_0'&&real)pack(Uint8Array,5121,4,255)
    else if(role==='COLOR_0'&&(real||a.componentType===5123)){
      if(!real)for(let i=0;i<src.length;i++)src[i]=src[i]/257
      const size=4,out=new Uint8Array(a.count*size).fill(255)
      for(let i=0;i<a.count;i++)for(let j=0;j<n;j++)out[i*size+j]=Math.round(real?src[i*n+j]*255:src[i*n+j])
      Object.assign(a,{componentType:5121,normalized:true,type:'VEC4'})
      delete a.min;delete a.max
      a.bufferView=store(out,34962,4)
    }else if(role==='TEXCOORD_0'&&real&&src.every(x=>x>=0&&x<=1))pack(Uint16Array,5123,2,65535)
    else a.bufferView=store(src,role==='INDEX'?34963:role?34962:undefined)
  })
  for(const image of doc.images??[]){
    const v=doc.bufferViews[image.bufferView]
    image.bufferView=store(Uint8Array.from(bin.subarray(v.byteOffset??0,(v.byteOffset??0)+v.byteLength)))
  }
  if(quantized)for(const key of ['extensionsUsed','extensionsRequired'])
    doc[key]=[...new Set([...(doc[key]??[]),'KHR_mesh_quantization'])]
  const body=Buffer.concat(chunks)
  doc.bufferViews=views
  doc.buffers=[{byteLength:body.length}]
  let json=Buffer.from(JSON.stringify(doc))
  json=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
  const tail=Buffer.concat([body,Buffer.alloc((4-body.length%4)%4)])
  const head=Buffer.alloc(20)
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(28+json.length+tail.length,8)
  head.writeUInt32LE(json.length,12);head.write('JSON',16)
  const mark=Buffer.alloc(8)
  mark.writeUInt32LE(tail.length,0);mark.write('BIN\0',4)
  return Buffer.concat([head,json,mark,tail])
}

for(const file of process.argv.slice(2)){
  const before=readFileSync(file),after=compact(before)
  writeFileSync(file,after)
  console.log(file,Math.round(before.length/1024),'→',Math.round(after.length/1024),'KB')
}
