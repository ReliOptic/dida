const fs = require('node:fs/promises')
const path = require('node:path')
const {constants} = require('node:fs')
const {randomUUID} = require('node:crypto')
const {valid, nextName, join, plan, destination, copyTree} = require('../app/files.js')

async function statOrNull(file){
  try{return await fs.lstat(file)}
  catch(e){if(e.code!=='ENOENT')throw e; return null}
}

class Library {
  constructor(home){
    this.home=home
    this.file=path.join(home,'dida-library.json')
    this.data={root:'',collections:{}}
  }
  async init(){
    await fs.mkdir(this.home,{recursive:true})
    try{this.data=JSON.parse(await fs.readFile(this.file,'utf8'))}
    catch(e){if(e.code!=='ENOENT')throw e}
    const local=path.join(this.home,'Dida')
    await fs.mkdir(local,{recursive:true})
    this.data.collections[local]??=[]
    this.local=local
    if(!this.data.root)this.data.root=local
    return this
  }
  get root(){return this.data.root}
  get items(){return this.data.collections[this.root]}
  status(){
    return {items:this.items, label:this.root===this.local?'이 Mac':this.root,external:this.root!==this.local}
  }
  async commit(){
    const tmp=this.file+'.'+randomUUID()
    await fs.writeFile(tmp,JSON.stringify(this.data),{mode:0o600,flag:'wx'})
    await fs.rename(tmp,this.file)
    return this.status()
  }
  async switchTo(parent,include=false){
    const previous=this.root
    const entries=this.items.slice()
    let target=this.local
    if(parent){
      parent=await fs.realpath(parent)
      if(this.data.collections[parent])target=parent
      else for(let i=0;;i++){
        target=path.join(parent,nextName('Dida',i))
        if(this.data.collections[target]){
          if(!(await statOrNull(target)))throw Error('기존 Dida 폴더를 찾을 수 없어요.')
          break
        }
        try{await fs.mkdir(target);break}
        catch(e){if(e.code!=='EEXIST')throw e}
      }
    }
    const sources=new Map()
    const migrate=include&&previous===this.local&&target!==previous
    if(migrate){
      for(const f of entries)if(!f.folder)sources.set(f.id,await this.location(f.id))
    }
    this.data.collections[target]??=[]
    this.data.root=target
    if(migrate){
      try{
        await copyTree(entries,this.items,this.mkdir.bind(this),f=>this.copy(sources.get(f.id),f.parent,f.name))
      }catch(e){
        this.data.root=previous
        await this.commit()
        throw Error("일부 항목을 복사하지 못했어요. 기존 보관함을 유지합니다. 선택한 폴더도 확인해 주세요.")
      }
    }
    return this.commit()
  }
  async directory(rel){
    if(typeof rel!=='string')throw Error('폴더를 찾을 수 없어요.')
    let dest=this.root, parent=''
    const root=await statOrNull(dest)
    if(!root?.isDirectory())throw Error('저장 폴더가 없어요. Drive 연결을 확인해 주세요.')
    for(const name of rel?rel.split('/'):[]){
      if(!valid(name)||!this.items.some(f=>f.folder&&f.parent===parent&&f.name===name))
        throw Error('보관함의 폴더가 아니에요.')
      dest=path.join(dest,name)
      const stat=await statOrNull(dest)
      if(!stat?.isDirectory())throw Error('폴더가 이동했거나 연결이 끊겼어요.')
      parent=join(parent,name)
    }
    return dest
  }
  async mkdir(parent,name){
    if(!valid(name))throw Error('이 폴더 이름은 쓸 수 없어요.')
    const dir=await this.directory(parent)
    if(this.items.some(x=>x.parent===parent&&x.name===name))throw Error('이미 같은 이름이 있어요.')
    await fs.mkdir(path.join(dir,name))
    this.items.push({id:randomUUID(),parent,name,folder:true})
    return this.commit()
  }
  async copy(source,parent,original){
    const dir=await this.directory(parent)
    const basename=original||path.basename(source)
    const originalStat=await fs.lstat(source)
    if(!valid(basename)||!originalStat.isFile())throw Error('일반 파일만 넣을 수 있어요.')
    for(let i=0;i<10000;i++){
      const name=nextName(basename,i)
      if(this.items.some(x=>x.parent===parent&&x.name===name))continue
      const target=path.join(dir,name)
      try{await fs.copyFile(source,target,constants.COPYFILE_EXCL)}
      catch(e){if(e.code==='EEXIST')continue;throw e}
      const stat=await fs.lstat(target)
      if(!stat.isFile()||stat.size!==originalStat.size)throw Error('저장된 파일 크기가 달라요. 연결을 확인해 주세요.')
      const record={id:randomUUID(),name,parent,size:stat.size,modified:stat.mtimeMs,folder:false}
      this.items.push(record)
      await this.commit()
      return record
    }
    throw Error('같은 이름의 파일이 너무 많아요.')
  }
  async add(parent,sources,auto=false){
    for(const source of sources){
      const dest=await destination(this.items,parent,path.basename(source),auto,this.mkdir.bind(this))
      await this.copy(source,dest)
    }
    return this.status()
  }
  async location(id){
    const entry=this.items.find(x=>x.id===id)
    if(!entry||entry.folder)throw Error('파일을 찾을 수 없어요.')
    const source=path.join(await this.directory(entry.parent),entry.name)
    if(!(await statOrNull(source))?.isFile())throw Error('파일이 이동했거나 연결이 끊겼어요.')
    return source
  }
  async organize(parent){
    for(const job of plan(this.items,parent)){
      const source=await this.location(job.id)
      const unmodified=async()=>{
        const stat=await fs.lstat(source)
        if(!stat.isFile()||stat.size!==job.size||stat.mtimeMs!==job.modified)
          throw Error('외부에서 바뀐 파일은 이동하지 않았어요.')
      }
      await unmodified()
      if(!this.items.some(x=>x.parent===parent&&x.folder&&x.name===job.to))
        await this.mkdir(parent,job.to)
      await this.copy(source,join(parent,job.to),job.name)
      // Only retire the managed copy after the new file and its record exist.
      await unmodified()
      await fs.unlink(source)
      this.items.splice(this.items.findIndex(x=>x.id===job.id),1)
      await this.commit()
    }
    return this.status()
  }
}
module.exports={Library}
