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
  throw Error('Too many files share that name.')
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
    if(!await permitted(this.root))throw Error('Allow access to the folder again.')
    const actual=await this.binding.base.getDirectoryHandle(this.root.name)
    if(!await this.root.isSameEntry(actual))throw Error('The archive folder changed. Choose it again.')
  }
  async dir(path){
    let out=this.root,p=''
    if(path)for(const name of path.split('/')){
      if(!valid(name)||!this.items.some(x=>x.folder&&x.parent===p&&x.name===name))
        throw Error('That folder isn’t in the archive.')
      out=await out.getDirectoryHandle(name)
      p=join(p,name)
    }
    return out
  }
  async mkdir(parent,name){
    const dir=await this.dir(parent)
    if(!valid(name)||this.items.some(x=>x.parent===parent&&x.name===name)||await exists(dir,name))
      throw Error('That folder name is taken or can’t be used.')
    await dir.getDirectoryHandle(name,{create:true})
    this.items.push({id:crypto.randomUUID(),folder:true,parent,name})
    await this.save()
  }
  async write(parent,blob,original,info={}){
    if(!valid(original))throw Error('Check the file name.')
    const dir=await this.dir(parent)
    const reserved=new Set(this.items.filter(e=>e.parent===parent).map(e=>e.name))
    const name=await fresh(dir,original,reserved)
    const handle=await dir.getFileHandle(name,{create:true})
    const stream=await handle.createWritable({mode:'exclusive',keepExistingData:true})
    try{
      if((await handle.getFile()).size)throw Error('A file with that name just appeared. Try again.')
      await stream.write(blob)
      await stream.close()
    }catch(e){
      await stream.abort().catch(()=>{})
      throw e
    }
    const disk=await handle.getFile()
    if(disk.size!==blob.size)throw Error('The saved file is a different size. Check the connection.')
    const {day,source,group,collectedAt,digest,url}=info
    this.items.push({id:crypto.randomUUID(),parent,name,size:disk.size,modified:disk.lastModified,folder:false,
      day,source,group,collectedAt,digest,url})
    await this.save()
  }
  async file(entry){
    if(!entry||entry.folder)throw Error('The file can’t be found.')
    return (await (await this.dir(entry.parent)).getFileHandle(entry.name)).getFile()
  }
  async command(name,{parent='',files,id,auto,name:folderName,batch,daily},download){
    if(name==='status')return this.status()
    if(name==='authorize'){
      if(await this.root.requestPermission(writeAccess)!=='granted')throw Error('Dida needs permission to read and save in that folder.')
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
            throw Error('A file changed outside Dida, so it wasn’t moved.')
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
