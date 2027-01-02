const fs = require('node:fs/promises')
const path = require('node:path')
const {constants,createReadStream} = require('node:fs')
const {randomUUID,createHash} = require('node:crypto')
const {valid, nextName, join, plan, destination, copyTree} = require('../app/files.js')

const {datedPath,dayPath,ensurePath,recordInfo,markdown,dailyBrief}=require('../app/archive.js')

async function hashFile(file){
  const hash=createHash('sha256')
  for await(const chunk of createReadStream(file,{flags:constants.O_RDONLY|constants.O_NOFOLLOW})){
    hash.update(chunk)
  }
  return hash.digest('hex')
}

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
    this.data.preferences??={}
    this.data.accounts??={}
    this.local=local
    if(!this.data.root)this.data.root=local
    return this
  }
  get root(){return this.data.root}
  get items(){return this.data.collections[this.root]}
  get account(){return this.data.accounts[this.root]}
  get prefs(){
    return this.data.preferences[this.root]??={
      daily:!!this.account,notify:true,at:'22:00',sources:[],notified:''
    }
  }
  get remoteItems(){
    const known=new Set(this.items.filter(x=>x.remoteId).map(x=>x.digest))
    return Object.values(this.account?.byDay||{}).flat().filter(x=>!known.has(x.digest))
  }
  status(){
    const account=this.account
    const label=account?'Google Drive / Dida':this.root===this.local?'This Mac':this.root
    const {daily,notify,at,sources}=this.prefs
    return {items:this.items,remoteItems:this.remoteItems,label,id:this.root,external:this.root!==this.local,
      cloud:account?{email:account.email,rootId:account.rootId,error:account.error}:null,
      options:{daily,notify,at},sources:sources.map(({id,kind,label,error,lastRun,paused,pending,total,mode,recursive})=>
        ({id,kind,label,error,lastRun,paused,pending,total,mode,recursive}))}
  }
  async useDrive({id,email}){
    const root=path.join(this.home,'Drive',createHash('sha256').update(id).digest('hex'))
    await fs.mkdir(root,{recursive:true})
    this.data.accounts[root]??={id}
    this.data.accounts[root].email=email
    this.data.collections[root]??=[]
    this.data.root=root
    return this.commit()
  }
  async commit(){
    const tmp=this.file+'.'+randomUUID()
    await fs.writeFile(tmp,JSON.stringify(this.data),{mode:0o600,flag:'wx'})
    await fs.rename(tmp,this.file)
    return this.status()
  }
  async switchTo(parent,include=false){
    const previous=this.root
    const entries=this.items.filter(f=>!f.report)
    let target=this.local
    if(parent){
      parent=await fs.realpath(parent)
      if(this.data.collections[parent])target=parent
      else for(let i=0;;i++){
        target=path.join(parent,nextName('Dida',i))
        if(this.data.collections[target]){
          if(!(await statOrNull(target)))throw Error('The existing Dida folder can’t be found.')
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
        await copyTree(entries,this.items,this.mkdir.bind(this),f=>this.copy(sources.get(f.id),f.parent,f.name,f))
      }catch(e){
        this.data.root=previous
        await this.commit()
        throw Error("Some items couldn’t be copied, so your archive stays where it is. Check the folder you chose.")
      }
    }
    return this.commit()
  }
  async directory(rel){
    if(typeof rel!=='string')throw Error('The folder can’t be found.')
    let dest=this.root, parent=''
    const root=await statOrNull(dest)
    if(!root?.isDirectory())throw Error('The archive folder is missing. Check that its drive is connected.')
    for(const name of rel?rel.split('/'):[]){
      if(!valid(name)||!this.items.some(f=>f.folder&&f.parent===parent&&f.name===name))
        throw Error('That folder isn’t in the archive.')
      dest=path.join(dest,name)
      const stat=await statOrNull(dest)
      if(!stat?.isDirectory())throw Error('The folder moved or was disconnected.')
      parent=join(parent,name)
    }
    return dest
  }
  async mkdir(parent,name){
    if(!valid(name))throw Error('That folder name can’t be used.')
    const dir=await this.directory(parent)
    if(this.items.some(x=>x.parent===parent&&x.name===name))throw Error('That name is already taken.')
    await fs.mkdir(path.join(dir,name))
    this.items.push({id:randomUUID(),parent,name,folder:true})
    return this.commit()
  }
  async copy(source,parent,original,info={}){
    const dir=await this.directory(parent)
    const basename=original||path.basename(source)
    const originalStat=await fs.lstat(source)
    if(!valid(basename)||!originalStat.isFile())throw Error('Dida can only keep regular files.')
    for(let i=0;i<10000;i++){
      const name=nextName(basename,i)
      if(this.items.some(x=>x.parent===parent&&x.name===name))continue
      const target=path.join(dir,name)
      try{await fs.copyFile(source,target,constants.COPYFILE_EXCL)}
      catch(e){if(e.code==='EEXIST')continue;throw e}
      const stat=await fs.lstat(target)
      if(!stat.isFile()||stat.size!==originalStat.size)throw Error('The saved file is a different size. Check the connection.')
      const {day,source:origin,group,collectedAt,digest,url,excerpt,remoteId,uploadId,syncedDigest,sourceId,originalPath}=info
      if(digest&&await hashFile(target)!==digest){
        await fs.unlink(target)
        throw Error('The file changed while it was being copied. Check the original.')
      }
      const record={id:randomUUID(),name,parent,size:stat.size,modified:stat.mtimeMs,folder:false,
        day,source:origin,group,collectedAt,digest,url,excerpt,remoteId,uploadId,syncedDigest,sourceId,originalPath}
      this.items.push(record)
      await this.commit()
      return record
    }
    throw Error('Too many files share that name.')
  }
  async ingest(parent,source,auto,options={}){
    const name=options.name||path.basename(source)
    const stat=await fs.lstat(source)
    if(!stat.isFile()||!valid(name))throw Error('Check the file and its name.')
    const info=recordInfo(name,options.photoDay,options.source,options.now)
    if(options.url)info.url=options.url
    if(options.excerpt)info.excerpt=options.excerpt
    if(options.sourceId){
      info.sourceId=options.sourceId
      info.originalPath=options.original
    }
    if(this.prefs.daily||options.source||this.account){
      info.digest=await hashFile(source)
      for(const old of this.items.filter(f=>f.digest===info.digest&&!f.report)){
        const file=path.join(await this.directory(old.parent),old.name)
        const existing=await statOrNull(file)
        if(existing?.isFile()&&existing.size===stat.size&&await hashFile(file)===info.digest)return false
      }
    }
    const make=this.mkdir.bind(this)
    const dest=this.prefs.daily||options.dated?await ensurePath(this.items,datedPath(info),make):
      await destination(this.items,parent,name,auto,make)
    await this.copy(source,dest,name,info)
    return true
  }
  async add(parent,sources,auto=false,photoDays=[]){
    let skipped=0
    for(const [i,source] of sources.entries()){
      if(!await this.ingest(parent,source,auto,{photoDay:photoDays[i]}))skipped++
    }
    return {...this.status(),skipped}
  }
  async note({content,...info},parent='',auto=false){
    const tmp=path.join(this.home,randomUUID()+'.md')
    await fs.writeFile(tmp,content,{flag:'wx',mode:0o600})
    try{return await this.ingest(parent,tmp,auto,info)}
    finally{await fs.unlink(tmp)}
  }
  async writeReport(brief){
    const parent=await ensurePath(this.items,dayPath(brief.day),this.mkdir.bind(this))
    const dir=await this.directory(parent)
    return this.saveReport(brief.day,'Daily brief.md',markdown(brief),parent,dir)
  }
  // The same facts as data. updatedAt only moves when something else did, so
  // an unchanged brief is never uploaded again.
  async writeData(brief,notes){
    const parent=await ensurePath(this.items,dayPath(brief.day),this.mkdir.bind(this))
    const dir=await this.directory(parent)
    const data=dailyBrief(brief,notes)
    const old=this.items.findLast(f=>f.data&&f.day===brief.day)
    if(old){
      const previous=await fs.readFile(path.join(dir,old.name),'utf8').then(JSON.parse).catch(()=>null)
      if(previous&&JSON.stringify({...data,updatedAt:previous.updatedAt})===JSON.stringify(previous))data.updatedAt=previous.updatedAt
    }
    return this.saveReport(brief.day,'daily-brief.json',JSON.stringify(data),parent,dir,true)
  }
  async saveReport(day,original,body,parent,dir,data=false){
    let record=this.items.findLast(f=>f.report&&!!f.data===data&&f.day===day)
    if(record){
      const file=path.join(dir,record.name)
      const stat=await statOrNull(file)
      if(!stat?.isFile()||!data&&await hashFile(file)!==record.digest){
        // Preserve manually edited reports. New versions receive a fresh name.
        record=null
      }else if(record.digest===createHash('sha256').update(body).digest('hex'))return record
    }
    if(!record){
      let name
      for(let i=0;;i++){
        name=nextName(original,i)
        if(this.items.some(x=>x.parent===parent&&x.name===name))continue
        try{await fs.writeFile(path.join(dir,name),body,{flag:'wx',mode:0o600});break}
        catch(e){if(e.code!=='EEXIST')throw e}
      }
      record={name,id:randomUUID(),folder:false,report:true,parent,day,...(data&&{data})}
      this.items.push(record)
    }else{
      const tmp=path.join(dir,'.'+randomUUID())
      await fs.writeFile(tmp,body,{flag:'wx',mode:0o600})
      await fs.rename(tmp,path.join(dir,record.name))
    }
    const stat=await fs.lstat(path.join(dir,record.name))
    record.digest=createHash('sha256').update(body).digest('hex')
    record.size=stat.size
    record.modified=stat.mtimeMs
    await this.commit()
    return record
  }
  async location(id){
    const entry=this.items.find(x=>x.id===id)
    if(!entry||entry.folder)throw Error('The file can’t be found.')
    const source=path.join(await this.directory(entry.parent),entry.name)
    if(!(await statOrNull(source))?.isFile())throw Error('The file moved or was disconnected.')
    return source
  }
  async organize(parent){
    for(const job of plan(this.items.filter(x=>!x.report),parent)){
      const source=await this.location(job.id)
      const unmodified=async()=>{
        const stat=await fs.lstat(source)
        if(!stat.isFile()||stat.size!==job.size||stat.mtimeMs!==job.modified)
          throw Error('A file changed outside Dida, so it wasn’t moved.')
      }
      await unmodified()
      if(!this.items.some(x=>x.parent===parent&&x.folder&&x.name===job.to))
        await this.mkdir(parent,job.to)
      await this.copy(source,join(parent,job.to),job.name,job)
      // Only retire the managed copy after the new file and its record exist.
      await unmodified()
      await fs.unlink(source)
      this.items.splice(this.items.findIndex(x=>x.id===job.id),1)
      await this.commit()
    }
    return this.status()
  }
}
module.exports={Library,hashFile}
