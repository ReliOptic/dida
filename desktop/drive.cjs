const {openAsBlob}=require('node:fs')
const {hashFile}=require('./store.cjs')
const {dayPath,fileGroup}=require('../app/archive.js')

const api='https://www.googleapis.com/drive/v3/files'
const upload='https://www.googleapis.com/upload/drive/v3/files'
const fields='id,name,properties,createdTime,size,sha256Checksum,trashed,parents,mimeType'
const folderType='application/vnd.google-apps.folder'
const quote=value=>"'"+value.replaceAll('\\','\\\\').replaceAll("'","\\'")+"'"
const property=(key,value)=>'properties has { key='+quote(key)+' and value='+quote(value)+' }'
const idPath=id=>encodeURIComponent(id)

function problem(response){
  if([401,403].includes(response.status))return Error('Check Google Drive access and storage.')
  if(response.status===429)return Error('Drive is busy. Dida will try again shortly.')
  return Error('The Drive upload didn’t finish. Try again. ('+response.status+')')
}

class Drive {
  constructor(send){
    this.send=send
    this.paths=new Map()
  }
  async json(url,init){
    const response=await this.send(url,init)
    if(!response.ok)throw problem(response)
    return response.json()
  }
  async list(condition){
    const files=[]
    const params=new URLSearchParams({q:'trashed = false and '+condition,spaces:'drive',
      fields:'nextPageToken,files('+fields+')',pageSize:'1000'})
    do{
      const result=await this.json(api+'?'+params)
      files.push(...result.files)
      if(!result.nextPageToken)break
      params.set('pageToken',result.nextPageToken)
    }while(true)
    return files.sort((a,b)=>a.id.localeCompare(b.id))
  }
  async folder(path=''){
    if(this.paths.has(path))return this.paths.get(path)
    const parts=path.split('/')
    const name=path?parts.pop():'Dida'
    const parent=path?await this.folder(parts.join('/')):'root'
    const clause=path?'name = '+quote(name):property('didaRoot','1')
    const matches=await this.list(quote(parent)+' in parents and mimeType = '+quote(folderType)+' and '+clause)
    let folder=matches[0]
    if(!folder){
      const meta={name,mimeType:folderType,parents:[parent]}
      if(!path)meta.properties={didaRoot:'1'}
      folder=await this.json(api+'?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(meta)})
    }
    this.paths.set(path,folder.id)
    return folder.id
  }
  async day(day){
    dayPath(day)
    const files=await this.list(property('didaDay',day)+' and '+property('didaRole','item'))
    const seen=new Set()
    const rows=[]
    for(const file of files){
      const p=file.properties
      if(!p.didaKey||p.didaKey!==file.sha256Checksum||seen.has(p.didaKey))continue
      seen.add(p.didaKey)
      const source=p.didaSource||'Drive'
      rows.push({id:file.id,remoteId:file.id,day,digest:p.didaKey,name:file.name,
        source,group:fileGroup(file.name,source),collectedAt:file.createdTime})
    }
    return rows
  }
  async get(id){
    const response=await this.send(api+'/'+idPath(id)+'?fields='+fields)
    if(response.status===404)return null
    if(!response.ok)throw problem(response)
    const file=await response.json()
    return file.trashed?null:file
  }
  async transfer(meta,blob,existing){
    const url=upload+(existing?'/'+idPath(existing):'')+'?uploadType=resumable&fields=id'
    const response=await this.send(url,{
      method:existing?'PATCH':'POST',body:JSON.stringify(meta),
      headers:{'Content-Type':'application/json; charset=UTF-8','X-Upload-Content-Length':String(blob.size),
        'X-Upload-Content-Type':blob.type||'application/octet-stream'}
    })
    if(!response.ok)throw problem(response)
    const session=response.headers.get('location')
    if(!session)throw Error('Drive didn’t return an upload address.')
    const result=await this.send(session,{method:'PUT',headers:{'Content-Type':blob.type||'application/octet-stream'},body:blob})
    if(!result.ok)throw problem(result)
  }
  async put(library,entry){
    const file=await library.location(entry.id)
    if(await hashFile(file)!==entry.digest)throw Error('The file changed after it was saved. Drop it again.')
    const role=entry.data?'briefData':entry.report?'brief':'item'
    const unique=entry.report?property('didaDay',entry.day):property('didaKey',entry.digest)
    const candidates=await this.list(property('didaRole',role)+' and '+unique)
    const previous=candidates[0]||(entry.uploadId?await this.get(entry.uploadId):null)
    if(previous&&previous.sha256Checksum!==entry.digest&&!entry.data&&
      (!entry.report||previous.sha256Checksum!==previous.properties?.didaKey))
      throw Error('The copy in Drive was changed. Check the original.')
    const blob=await openAsBlob(file,{type:entry.data?'application/json':entry.name.endsWith('.md')?'text/markdown':''})
    let id=previous?.id
    if(!previous||previous.sha256Checksum!==entry.digest){
      const properties={didaDay:entry.day,didaRole:role,didaKey:entry.digest,didaSource:entry.source||'Dida'}
      const meta={properties}
      if(!previous){
        // Persist a preallocated id before sending bytes. A lost final response
        // can then be reconciled by id even before Drive search catches up.
        if(!entry.uploadId){
          const ids=await this.json(api+'/generateIds?count=1&space=drive')
          entry.uploadId=ids.ids[0]
          await library.commit()
        }
        id=entry.uploadId
        meta.id=id
        meta.name=entry.name
        meta.parents=[await this.folder(entry.parent)]
      }
      await this.transfer(meta,blob,previous?.id)
    }
    const verified=await this.get(id)
    if(!verified||Number(verified.size)!==blob.size||verified.sha256Checksum!==entry.digest||
      verified.properties?.didaRole!==role)throw Error('Drive couldn’t confirm the file’s size and contents.')
    entry.remoteId=id
    entry.day=verified.properties.didaDay
    delete entry.error
    entry.syncedDigest=entry.digest
    await library.commit()
  }
}
module.exports={Drive}
