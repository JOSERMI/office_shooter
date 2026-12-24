// Run after npm install --prefix .tmp/engine --no-save --ignore-scripts @babylonjs/core@9.40.0
import {build} from 'esbuild'
import {gzipSync} from 'node:zlib'
import {resolve} from 'node:path'

const samples={
  three:`
    import {WebGLRenderer,Scene,PerspectiveCamera,BoxGeometry,Mesh,MeshLambertMaterial,HemisphereLight} from 'three'
    const gl=new WebGLRenderer({canvas:document.querySelector('canvas')})
    const scene=new Scene(), cam=new PerspectiveCamera(65,1,.1,100)
    cam.position.z=4
    scene.add(new HemisphereLight(),new Mesh(new BoxGeometry(),new MeshLambertMaterial()))
    gl.render(scene,cam)`,
  babylon:`
    import {Engine} from '@babylonjs/core/Engines/engine.js'
    import {Scene} from '@babylonjs/core/scene.js'
    import {FreeCamera} from '@babylonjs/core/Cameras/freeCamera.js'
    import {Vector3} from '@babylonjs/core/Maths/math.vector.js'
    import {HemisphericLight} from '@babylonjs/core/Lights/hemisphericLight.js'
    import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
    import {StandardMaterial} from '@babylonjs/core/Materials/standardMaterial.js'
    const engine=new Engine(document.querySelector('canvas'))
    const scene=new Scene(engine)
    const cam=new FreeCamera('cam', new Vector3(0,0,-4),scene)
    cam.fov=1.134
    new HemisphericLight('light',new Vector3(0,1,0),scene)
    CreateBox('box',{},scene).material=new StandardMaterial('mat',scene)
    scene.render()`
}
for(const [name,contents] of Object.entries(samples)) {
  const result=await build({stdin:{contents,resolveDir:resolve('.tmp/engine')},
    bundle:true,write:false,format:'iife',minify:true,target:'es2022',legalComments:'inline'})
  const bytes=result.outputFiles[0].contents
  console.log(name,bytes.length,gzipSync(bytes,{level:9}).length)
}
