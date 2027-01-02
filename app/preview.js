import {plan,join,nextName,valid,destination} from './files.js'
import {DiskFolder,bindFolder} from './folder.js'

import {datedPath,ensurePath,sharedNote,briefFor,markdown} from './archive.js'
import {prepareBatch} from './prepare.js'

// Preserve existing local blobs when upgrading from the first release.
const result=req=>new Promise((ok,no)=>{
  req.onsuccess=()=>ok(req.result)
  req.onerror=()=>no(req.error)
})
let opened
async function database(){
  if(!opened){
    const req=indexedDB.open('dida-v1',2)
    req.onupgradeneeded=()=>{
      if(!req.result.objectStoreNames.contains('files'))req.result.createObjectStore('files',{keyPath:'id'})
      req.result.createObjectStore('destinations',{keyPath:'id'})
    }
    opened=result(req)
  }
  return opened
}
async function local(name,payload={}){
  const db=await database()
  const tx=db.transaction('files',name==='status'?'readonly':'readwrite')
  const done=new Promise((ok,no)=>{
    tx.oncomplete=ok
    tx.onabort=()=>no(tx.error)
  })
  const store=tx.objectStore('files')
  const items=await result(store.getAll())
  const parent=payload.parent||''
  const put=(entry)=>{
    if(!items.includes(entry))items.push(entry)
    store.put(entry)
  }
  const has=(dir,n)=>items.some(x=>x.parent===dir&&x.name===n)
  const available=(dir,n)=>{
    let i=0
    while(has(dir,nextName(n,i)))i++
    return nextName(n,i)
  }
  function folder(n,dir=parent){
    if(!valid(n))throw Error('That name can’t be used.')
    if(has(dir,n))throw Error('That name is already taken.')
    put({id:crypto.randomUUID(),folder:true,name:n,parent:dir})
  }
  if(name==='mkdir')folder(payload.name)
  let skipped=0
  if(name==='add'){
    if(payload.files.some(f=>!valid(f.name)))throw Error('Check the file name.')
    for(const [i,blob] of payload.files.entries()){
      const info=payload.batch[i]
      if(info.digest&&items.some(f=>f.digest===info.digest)){
        skipped++
        continue
      }
      const make=(dir,n)=>folder(n,dir)
      const dest=payload.daily?await ensurePath(items,datedPath(info),make):
        await destination(items,parent,blob.name,payload.auto,make)
      put({id:crypto.randomUUID(),name:available(dest,blob.name),parent:dest,folder:false,blob,size:blob.size,...info})
    }
  }
  if(name==='organize'){
    const jobs=plan(items,parent)
    for(const {to} of jobs){
      if(items.some(f=>f.parent===parent&&!f.folder&&f.name===to))throw Error('A file has the same name as a folder Dida needs.')
    }
    for(const {id,to} of jobs){
      if(!has(parent,to))folder(to)
      const entry=items.find(f=>f.id===id)
      const dest=join(parent,to)
      entry.name=available(dest,entry.name)
      entry.parent=dest
      put(entry)
    }
  }
  await done
  if(name==='file'){
    const entry=items.find(f=>f.id===payload.id)
    download(entry.blob,entry.name)
  }
  return {items:items.map(({blob,...entry})=>entry),label:'This browser',id:'local',skipped}
}

// A deliberate one-time export. No background write access is retained.
export async function exportPreview(){
  const dir=await window.showDirectoryPicker({mode:'readwrite'})
  const db=await database()
  const entries=await result(db.transaction('files').objectStore('files').getAll())
  const used=new Set()
  for await(const name of dir.keys())used.add(name)
  let i=0
  while(used.has(nextName('Dida',i)))i++
  const out=await dir.getDirectoryHandle(nextName('Dida',i),{create:true})
  for(const entry of entries){
    let dest=out
    if(entry.parent)for(const part of entry.parent.split('/')){
      dest=await dest.getDirectoryHandle(part,{create:true})
    }
    if(entry.folder)await dest.getDirectoryHandle(entry.name,{create:true})
    else{
      const file=await dest.getFileHandle(entry.name,{create:true})
      const writer=await file.createWritable()
      await writer.write(entry.blob)
      await writer.close()
    }
  }
  return out.name
}

function download(file,name=file.name){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}

async function saveRecord(record){
  const db=await database()
  const tx=db.transaction('destinations','readwrite')
  tx.objectStore('destinations').put(record)
  await new Promise((resolve,reject)=>{
    tx.oncomplete=resolve
    tx.onabort=()=>reject(tx.error)
  })
}
export async function preview(name,payload={}){
  // This call needs the original click's user activation. Do not wait for
  // IndexedDB or the cross-tab lock before opening the native picker.
  let chosen
  if(name==='share'){
    const share=sharedNote(payload)
    payload={...payload,files:[new File([share.content],share.name,{type:'text/markdown'})],share}
    name='add'
  }
  // Read metadata before opening the IndexedDB write transaction.
  if(name==='add')payload.batch=await prepareBatch(payload.files,payload.daily,payload.share)
  async function execute(){
    const db=await database()
    const get=()=>db.transaction('destinations').objectStore('destinations')
    const active=(await result(get().get('active')))?.value||'local'
    if(payload.libraryId&&payload.libraryId!==active&&name!=='status')
      throw Error('The archive changed in another window. Check where it’s saved.')
    if(name==='local'){
      await saveRecord({id:'active',value:'local'})
      return local('status')
    }
    if(chosen){
      const known=await result(get().getAll())
      const entries=payload.include&&active==='local'?
        await result(db.transaction('files').objectStore('files').getAll()):[]
      const store=await bindFolder(chosen,known,saveRecord,entries)
      const state=await store.status()
      await saveRecord({id:'active',value:state.id})
      return state
    }
    if(name==='report'){
      const state=active==='local'?await local('status'):await new DiskFolder(await result(get().get(active)),saveRecord).status()
      const brief=briefFor(state.items,payload.day)
      download(new Blob([markdown(brief)],{type:'text/markdown'}),brief.day+' brief.md')
      return state
    }
    if(active==='local')return local(name,payload)
    const binding=await result(get().get(active))
    if(!binding)throw Error('Choose the archive folder again.')
    return new DiskFolder(binding,saveRecord).command(name,payload,download)
  }
  try{
    if(name==='connect')chosen=await window.showDirectoryPicker({mode:'readwrite',id:'dida-library'})
    return navigator.locks?await navigator.locks.request('dida-write',execute):await execute()
  }catch(e){
    if(e.name==='NotFoundError')throw Error('A file or folder moved. Choose the archive folder again.')
    if(e.name==='NotAllowedError')throw Error('Open the folder and allow Dida to save there again.')
    if(e.name==='QuotaExceededError')throw Error('There isn’t enough storage space.')
    throw e
  }
}
