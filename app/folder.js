import {copyTree,destination,join,nextName,plan,valid} from './files.js'

import {datedPath,ensurePath} from './archive.js'

const writeAccess={mode:'readwrite'}
export async function permitted(root){
  return !root.queryPermission||await root.queryPermission(writeAccess)==='granted'
}

async function exists(dir,name){
  try{await dir.getFileHandle(name);return true}
  catch(e){
    if(e.name==='TypeMismatchError')return true
    if(e.name==='NotFoundError')return false
    throw e
  }
}

async function fresh(dir,name,reserved=new Set()){
  for(let i=0;i<10000;i++){
    const candidate=nextName(name,i)
    if(!reserved.has(candidate)&&!await exists(dir,candidate))return candidate
  }
  throw Error('같은 이름의 파일이 너무 많아요.')
}

// A binding is kept in IndexedDB as structured data. It contains a directory
// handle and the index of files Dida created, never an arbitrary filesystem path.
export async function bindFolder(picked,known,save,entries){
  let binding
  for(const record of known){
    if(!record.root)continue
    if(await picked.isSameEntry(record.root)||await picked.isSameEntry(record.base)){
      binding=record
      break
    }
  }
  if(!binding){
    const name=await fresh(picked,'Dida')
    const root=await picked.getDirectoryHandle(name,{create:true})
    binding={id:crypto.randomUUID(),base:picked,root,items:[]}
    await save(binding)
  }
  const store=new DiskFolder(binding,save)
  await store.ensure()
  if(entries?.length)await copyTree(entries,store.items,store.mkdir.bind(store),
    f=>store.write(f.parent,f.blob,f.name,f))
  return store
}

export class DiskFolder {
  constructor(binding,save){
    this.binding=binding
    this.items=binding.items
    this.root=binding.root
    this.save=()=>save(binding)
  }
  async status(){
    const {base,root,items,id}=this.binding
    return {items,label:base.name+' / '+root.name,external:true,id,locked:!await permitted(root)}
  }
  async ensure(){
    if(!await permitted(this.root))throw Error('폴더 권한을 다시 연결해 주세요.')
    const actual=await this.binding.base.getDirectoryHandle(this.root.name)
    if(!await this.root.isSameEntry(actual))throw Error('저장 폴더가 바뀌었어요. 저장 위치를 다시 선택하세요.')
  }
  async dir(path){
    let out=this.root,p=''
    if(path)for(const name of path.split('/')){
      if(!valid(name)||!this.items.some(x=>x.folder&&x.parent===p&&x.name===name))
        throw Error('보관함의 폴더가 아니에요.')
      out=await out.getDirectoryHandle(name)
      p=join(p,name)
    }
    return out
  }
  async mkdir(parent,name){
    const dir=await this.dir(parent)
    if(!valid(name)||this.items.some(x=>x.parent===parent&&x.name===name)||await exists(dir,name))
      throw Error('이미 있는 이름이거나 사용할 수 없는 폴더 이름이에요.')
    await dir.getDirectoryHandle(name,{create:true})
    this.items.push({id:crypto.randomUUID(),folder:true,parent,name})
    await this.save()
  }
  async write(parent,blob,original,info={}){
    if(!valid(original))throw Error('파일 이름을 확인해 주세요.')
    const dir=await this.dir(parent)
    const reserved=new Set(this.items.filter(e=>e.parent===parent).map(e=>e.name))
    const name=await fresh(dir,original,reserved)
    const handle=await dir.getFileHandle(name,{create:true})
    const stream=await handle.createWritable({mode:'exclusive',keepExistingData:true})
    try{
      if((await handle.getFile()).size)throw Error('같은 이름의 파일이 생겼어요. 다시 시도하세요.')
      await stream.write(blob)
      await stream.close()
    }catch(e){
      await stream.abort().catch(()=>{})
      throw e
    }
    const disk=await handle.getFile()
    if(disk.size!==blob.size)throw Error('저장된 파일 크기가 달라요. 연결을 확인해 주세요.')
    const {day,source,group,collectedAt,digest,url}=info
    this.items.push({id:crypto.randomUUID(),parent,name,size:disk.size,modified:disk.lastModified,folder:false,
      day,source,group,collectedAt,digest,url})
    await this.save()
  }
  async file(entry){
    if(!entry||entry.folder)throw Error('파일을 찾을 수 없어요.')
    return (await (await this.dir(entry.parent)).getFileHandle(entry.name)).getFile()
  }
  async command(name,{parent='',files,id,auto,name:folderName,batch,daily},download){
    if(name==='status')return this.status()
    if(name==='authorize'){
      if(await this.root.requestPermission(writeAccess)!=='granted')throw Error('폴더에 저장하려면 읽기와 쓰기 권한이 필요해요.')
    }
    await this.ensure()
    if(name==='mkdir')await this.mkdir(parent,folderName)
    if(name==='file')download(await this.file(this.items.find(f=>f.id===id)))
    if(name==='add'){
      let skipped=0
      for(const [i,file] of files.entries()){
        const info=batch[i]
        const previous=info.digest&&this.items.find(x=>x.digest===info.digest)
        if(previous){
          const blob=await this.file(previous)
          if(blob.lastModified===previous.modified&&blob.size===previous.size){
            skipped++
            continue
          }
          delete previous.digest
        }
        const make=this.mkdir.bind(this)
        const dest=daily?await ensurePath(this.items,datedPath(info),make):
          await destination(this.items,parent,file.name,auto,make)
        await this.write(dest,file,file.name,info)
      }
      return {...await this.status(),skipped}
    }
    if(name==='organize'){
      for(const job of plan(this.items,parent)){
        const original=async()=>{
          const blob=await this.file(job)
          if(blob.size!==job.size||blob.lastModified!==job.modified)
            throw Error('외부에서 변경된 파일은 이동하지 않았어요.')
          return blob
        }
        const blob=await original()
        const dest=await destination(this.items,parent,job.name,true,this.mkdir.bind(this))
        await this.write(dest,blob,job.name,job)
        // Only retire Dida's managed copy after the destination was closed,
        // its byte count verified and its record committed.
        await original()
        await (await this.dir(parent)).removeEntry(job.name)
        this.items.splice(this.items.findIndex(f=>f.id===job.id),1)
        await this.save()
      }
    }
    return this.status()
  }
}
