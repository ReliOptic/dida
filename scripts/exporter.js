import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {actor,poseDida} from '../app/animate.js'
import {group} from '../app/sculpt.js'
import {clips,sequence} from './clips.js'

function bake(model,name,duration,needed){
  const frames=duration*24
  const times=Array.from({length:frames+1},(_,i)=>i/24)
  const channels=[]
  model.root.traverse(node=>{
    for(const key of ['position','quaternion','scale','morphTargetInfluences']){
      if(node[key])channels.push({node,key,values:[]})
    }
  })
  for(const time of times){
    poseDida(model,...sequence(name,time))
    for(const {node,key,values} of channels){
      const value=node[key]
      values.push(...(value.toArray?value.toArray():value))
    }
  }
  const tracks=[]
  for(const {node,key,values} of channels){
    const stride=values.length/times.length
    if(values.some((v,i)=>Math.abs(v-values[i%stride])>1e-6))needed.add(node.uuid+'.'+key)
    const Track=key==='quaternion'?T.QuaternionKeyframeTrack:key==='morphTargetInfluences'?
      T.NumberKeyframeTrack:T.VectorKeyframeTrack
    tracks.push(new Track(node.uuid+'.'+key,times,values).optimize())
  }
  return new T.AnimationClip(name,duration,tracks)
}

function collection(){
  const scene=new T.Scene()
  const scale=group(scene,'Dida')
  scale.scale.setScalar(.0002)
  return {scene,scale}
}

async function glb(name,scene,animations=[]){
  const exporter=new GLTFExporter()
  const binary=await exporter.parseAsync(scene,{binary:true,animations,trs:true,onlyVisible:false})
  const bytes=new Uint8Array(binary)
  // Sending smaller buffers avoids the browser's maximum message size.
  for(let i=0;i<bytes.length;i+=524288){
    const part=bytes.subarray(i,i+524288)
    const data=await new Promise(resolve=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.readAsDataURL(new Blob([part]))
    })
    await window.writeAsset(name,data.split(',')[1],i===0)
  }
}

export async function exportDida(master,partsOnly=false){
  const {scene,scale}=collection()
  const m=actor(scale,false,master?1:.085)
  m.root.traverse(prepare)
  const needed=new Set()
  const animations=Object.entries(clips).map(([name,len])=>bake(m,name,len,needed))
  // Keep matching channels across clips, including static endpoints, so
  // NLA editors retain prop positions and scales between actions.
  for(const clip of animations)clip.tracks=clip.tracks.filter(track=>needed.has(track.name))
  poseDida(m,0)
  if(!partsOnly)await glb(master?'model/Dida-B.glb':'model/Dida-B-Lite.glb',scene,animations)
  if(master){
    for(const [name,node] of Object.entries({Acorn:m.acorn,Cape:m.cape,Plume:m.tail})){
      const asset=collection()
      const prop=node.clone()
      prop.position.set(0,name==='Cape'?-865:0,0)
      prop.rotation.set(0,0,0)
      prop.traverse(p=>p.morphTargetInfluences?.fill(0))
      asset.scale.add(prop)
      await glb('extras/'+name+'.glb',asset.scene)
    }
  }
}
// Keep the TBN frame portable. Supply an orthogonal tangent at the
// degenerate vertices at the pole of a loft.
function prepare(node){
  if(!node.isMesh)return
  const g=node.geometry, {color,normal}=g.attributes
  if(color){
    for(let i=0;i<color.array.length;i++){
      color.array[i]=T.MathUtils.clamp(color.array[i],0,1)
    }
  }
  const n=new T.Vector3(),t=new T.Vector3()
  for(let i=0;i<normal.count;i++){
    n.fromBufferAttribute(normal,i)
    if(n.lengthSq()<1e-10)n.set(0,1,0)
    n.normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
  if(!node.material.normalMap)return
  g.computeTangents()
  const tangent=g.attributes.tangent
  for(let i=0;i<tangent.count;i++){
    n.fromBufferAttribute(normal,i)
    t.fromBufferAttribute(tangent,i)
    t.addScaledVector(n,-n.dot(t))
    if(t.lengthSq()<1e-9){
      t.set(Math.abs(n.x)<.9?1:0,0,Math.abs(n.x)<.9?0:1)
      t.addScaledVector(n,-n.dot(t))
    }
    t.normalize()
    tangent.setXYZ(i,t.x,t.y,t.z)
  }
}
