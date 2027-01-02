// The folders on this Mac, looked at only when the person opens one. Nothing is
// copied until they keep it, and originals never move.
const fs=require('node:fs/promises')
const path=require('node:path')
const {original,photoDay}=require('./forage.cjs')
const {category,valid}=require('../app/files.js')

const common=[['desktop','Desktop'],['downloads','Downloads'],['documents','Documents'],['pictures','Pictures']]
const mark='place:'

class Places {
  constructor(library,{locate}){
    Object.assign(this,{library,locate})
  }
  // A folder is known by its name here, never by a path from the window.
  list(){
    const {sources}=this.library.prefs,folders=sources.filter(x=>x.kind==='Folder')
    const rows=common.map(([id,name])=>({id,name,dir:this.locate(id)})).filter(x=>x.dir)
    for(const {id,label,dir} of folders)if(!rows.some(x=>x.dir===dir))rows.push({id,name:label,dir})
    return rows.map(x=>({...x,source:folders.find(s=>s.dir===x.dir)}))
  }
  // Names only, so that showing the folders never asks for permission.
  names(){return this.list().map(({id,name,source})=>({id,name,source:source?.id||null}))}
  find(id){
    const place=this.list().find(x=>x.id===id)
    if(!place)throw Error('That folder can’t be found.')
    return place
  }
  async look(id,limit=60){
    const {name,dir}=this.find(id),kept=new Set(this.library.items.filter(x=>!x.folder).map(x=>x.name+'/'+x.size)),rows=[]
    let entries
    try{entries=await fs.readdir(dir,{withFileTypes:true})}
    catch(e){throw Error(['EPERM','EACCES'].includes(e.code)?'Allow Dida to open '+name+' in System Settings.':'That folder can’t be opened.')}
    for(const entry of entries){
      if(!entry.isFile()||entry.name.startsWith('.')||!valid(entry.name)||/\.(crdownload|download|part|tmp)$/i.test(entry.name))continue
      const stat=await fs.lstat(path.join(dir,entry.name)).catch(()=>null)
      if(!stat?.size)continue
      rows.push({id:mark+id+'/'+entry.name,name:entry.name,kind:category(entry.name),size:stat.size,modified:stat.mtimeMs,
        local:true,kept:kept.has(entry.name+'/'+stat.size)})
    }
    rows.sort((a,b)=>b.modified-a.modified)
    return {id,name,count:rows.length,fresh:rows.filter(x=>x.modified>Date.now()-7*864e5).length,files:rows.slice(0,limit)}
  }
  owns(id){return typeof id==='string'&&id.startsWith(mark)}
  async file(id){
    const rest=id.slice(mark.length),cut=rest.indexOf('/'),name=rest.slice(cut+1),place=this.find(rest.slice(0,cut))
    if(cut<0||!name||path.basename(name)!==name)throw Error('That file can’t be found.')
    const dir=await fs.realpath(place.dir)
    return {name,place,full:await original({kind:'Folder',dir},name)}
  }
  async keep(ids){
    let added=0
    for(const id of ids.slice(0,60)){
      const {full,place}=await this.file(id)
      if(await this.library.ingest('',full,false,{source:'Mac · '+[...place.name].slice(0,26).join(''),photoDay:await photoDay(full),dated:true}))added++
    }
    return added
  }
}
module.exports={Places}
