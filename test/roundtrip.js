import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {actor,poseDida} from '../app/animate.js'
import {clips,sequence} from '../scripts/clips.js'
const source=actor(new T.Scene(),true)
const loader=new GLTFLoader()
let reference,lastModel
function check(ok,reason){if(!ok)throw Error(reason)}
function close(a,b){return Math.abs(a-b)<.0002}

export async function verify(file){
  const {scene,animations}=await loader.loadAsync('/'+file+'.glb')
  lastModel=scene
  const part=file.startsWith('extras')
  const stats={meshes:0,materials:new Set(),frames:{},fileRange:[]}
  scene.traverse(o=>{
    if(!o.isMesh)return
    stats.meshes++
    const mat=o.material
    if(mat.name)stats.materials.add(mat.name)
    if(['Copper_Flock','Spruce_Wool'].includes(mat.name)){
      check(mat.map.image.width===512&&mat.normalMap.image.width===512,'Missing maps on '+o.name)
      check(mat.roughness===1&&mat.specularIntensity<.1&&mat.sheenRoughness>.9,'Wrong felt on '+o.name)
      check(o.geometry.attributes.color&&o.geometry.attributes.tangent,'Missing colour or tangent on '+o.name)
    }
    if(part){
      const original=reference.getObjectByName(o.name)
      check(original&&original.material.name===mat.name,'Unexpected prop material on '+o.name)
      for(const k of ['position','normal','color','uv','tangent']){
        const a=o.geometry.attributes[k]?.array,b=original.geometry.attributes[k]?.array
        if(a||b)check(a.length===b.length&&a.every((v,i)=>v===b[i]),'Changed '+k+' on '+o.name)
      }
      check(original.morphTargetInfluences?.length===o.morphTargetInfluences?.length,'Morphs lost on '+o.name)
    }
  })
  stats.materials=[...stats.materials]
  check(stats.meshes>0,'Empty asset')
  if(part){
    check(!scene.getObjectByName('File')&&!animations.length,'Unexpected content on '+file)
    return stats
  }
  if(!file.endsWith('Lite'))reference=scene
  check(animations.length===Object.keys(clips).length&&Object.keys(clips).every(n=>animations.find(c=>c.name===n)),'Clip set')
  const mixer=new T.AnimationMixer(scene)
  const card=scene.getObjectByName('File')
  check(card.scale.length()===0,'Card visible at rest')
  const pairs=[]
  source.root.traverse(o=>{
    if(!o.name)return
    const loaded=scene.getObjectByName(o.name)
    check(loaded,'Missing '+o.name)
    pairs.push([o,loaded])
  })
  for(const clip of animations){
    check(close(clip.duration,clips[clip.name]),'Duration of '+clip.name)
    const action=mixer.clipAction(clip)
    action.setLoop(T.LoopOnce,1)
    action.clampWhenFinished=true
    action.reset().play()
    const total=Math.round(24*clip.duration),visible=[]
    for(let f=0;f<total;f++){
      const t=f/24
      mixer.setTime(t)
      poseDida(source,...sequence(clip.name,t))
      const label=clip.name+' '+f
      if(card.scale.x>.0001)visible.push(f)
      check((card.scale.x>.0001)===(clip.name==='Collect'&&f>=19&&f<=57),'File timing '+label)
      for(const [live,decoded] of pairs){
        check(live.position.distanceTo(decoded.position)<.001&&live.scale.distanceTo(decoded.scale)<.001&&
          Math.abs(live.quaternion.dot(decoded.quaternion))>.99999,label+' transform '+live.name)
        live.morphTargetInfluences?.forEach((v,i)=>{
          const value=decoded.morphTargetInfluences[i]
          check(close(v,value),label+' shape '+live.name)
          const fur=decoded.children.find(c=>c.name.endsWith('_Pile'))
          if(fur)check(close(v,fur.morphTargetInfluences[i]),label+' detached pile '+live.name)
        })
      }
    }
    if(visible.length)stats.fileRange=[visible[0],visible.at(-1)]
    stats.frames[clip.name]=total
    action.stop()
  }
  return stats
}

// Proofs use the objects decoded by GLTFLoader, in a separate lighting setup.
let renderer
export function proof(file){
  renderer??=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
  const detail=file==='model/Dida-B'
  const size=detail?1440:1024
  renderer.setSize(size,size)
  const scene=new T.Scene()
  scene.add(lastModel)
  const part=file.startsWith('extras/')
  if(file.endsWith('Cape'))lastModel.rotation.y=-.31
  if(file.endsWith('Acorn'))lastModel.rotation.z=-.24
  const bounds=new T.Box3().setFromObject(lastModel,true)
  const center=bounds.getCenter(new T.Vector3())
  const dims=bounds.getSize(new T.Vector3())
  if(detail)center.set(.014, .22, 0)
  const d=detail ? .093 : Math.max(dims.x,dims.y)*.548
  const camera=new T.OrthographicCamera(-d,d,d,-d,.001,4)
  camera.position.copy(center).add(new T.Vector3(0,part ? .105 : .012,1))
  camera.lookAt(center)
  function light(col,power,x,y,z){
    const lamp=new T.DirectionalLight(col,power)
    lamp.position.set(x,y,z)
    scene.add(lamp)
  }
  light(0xfff3eb,3.23,-3.4,3.7,3.4)
  light(0xffd4ae,3.37,2.5,3,-4)
  light(0xffedcf,1.8,-4,1.8,-3)
  light(0xecefff,.54,3,2,2)
  scene.add(new T.HemisphereLight(0xfffaf5,0xffdcc8,.75))
  renderer.render(scene,camera)
  return renderer.domElement.toDataURL()
}
