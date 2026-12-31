// Copy the embedded, lossless PNGs byte for byte, for material editors.
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
const dest=process.argv[2]||'release/character'
const binary=await readFile(join(dest,'model','Dida-B.glb'))
const end=20+binary.readUInt32LE(12)
const gltf=JSON.parse(binary.toString('utf8',20,end))
const dir=join(dest,'textures')
await mkdir(dir,{recursive:true})
for(const [source,label] of [['Copper_Flock','Fur'],['Spruce_Wool','Wool']]){
  const mat=gltf.materials.find(m=>m.name===source)
  for(const [key,slot] of Object.entries({Grain:mat.pbrMetallicRoughness.baseColorTexture,Normal:mat.normalTexture})){
    const image=gltf.images[gltf.textures[slot.index].source]
    const view=gltf.bufferViews[image.bufferView]
    const offset=end+8+(view.byteOffset||0)
    if(image.mimeType!=='image/png'||binary.toString('ascii',offset+1,offset+4)!=='PNG')throw Error('Missing texture')
    await writeFile(join(dir,label+'-'+key+'.png'),binary.subarray(offset,offset+view.byteLength))
  }
}
