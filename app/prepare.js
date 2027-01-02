import {parse} from 'exifr'
import {sha256} from '@noble/hashes/sha2.js'
import {bytesToHex} from '@noble/hashes/utils.js'
import {category} from './files.js'
import {recordInfo} from './archive.js'

export async function captureDay(file){
  if(category(file.name)!=='Images')return
  try{
    const tags=await parse(file,{pick:['DateTimeOriginal'],reviveValues:false})
    return tags?.DateTimeOriginal?.slice(0,10).replaceAll(':','-')
  }catch{/* Files without a usable EXIF date use the collection day. */}
}

export async function fingerprint(file){
  const hash=sha256.create()
  const reader=file.stream().getReader()
  try{
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      hash.update(value)
    }
    return bytesToHex(hash.digest())
  }finally{reader.releaseLock()}
}

export async function prepareBatch(files,daily,share){
  const batch=[]
  for(const file of files){
    const info=recordInfo(file.name,await captureDay(file),share?.source||'Web')
    if(share?.url)info.url=share.url
    if(daily||share)info.digest=await fingerprint(file)
    batch.push(info)
  }
  return batch
}
