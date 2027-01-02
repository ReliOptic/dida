const fs=require('node:fs/promises')
const path=require('node:path')
const {setTimeout:wait}=require('node:timers/promises')
const {category,valid}=require('../app/files.js')
const {validDay}=require('../app/archive.js')

const modes=new Set(['papers','photos','documents','pdf','screenshots'])
const papers=new Set(['Documents','Presentations','Spreadsheets'])
const stamp=stat=>[stat.ino,stat.size,stat.mtimeMs,stat.ctimeMs].join(':')
const inside=(dir,file)=>{
  const relative=path.relative(dir,file)
  return relative===''||relative!=='..'&&!relative.startsWith('..'+path.sep)&&!path.isAbsolute(relative)
}
function accepts(name,mode){
  if(!valid(name)||name.startsWith('~')||/^(?:(?:daily brief|브리프)(?: \(\d+\))?|desktop)\.md$/i.test(name))return false
  const type=category(name)
  if(mode==='pdf')return /\.pdf$/i.test(name)
  if(mode==='documents')return papers.has(type)
  if(mode==='screenshots')return type==='Images'&&/^(screen[ _-]?(shot|capture)|스크린샷|화면 캡처)/i.test(name.normalize('NFC'))
  if(mode==='photos')return type==='Images'
  return mode==='papers'&&(papers.has(type)||type==='Images')
}

async function photoDay(filename){
  if(category(filename)!=='Images')return
  try{
    const exifr=process.versions.electron?require('../dist/exif.cjs'):require('exifr')
    const data=await exifr.parse(filename,{pick:['DateTimeOriginal'],reviveValues:false})
    const value=data?.DateTimeOriginal?.slice(0,10).replaceAll(':','-')
    if(validDay(value))return value
  }catch{/* An image without readable EXIF uses its collection day. */}
}

async function roots(source,library){
  const root=await fs.realpath(source.dir)
  const stat=await fs.stat(root)
  if(!stat.isDirectory()||root!==source.dir||!modes.has(source.mode))throw Error('Choose the folder and what to collect again.')
  // A different directory or disk at the same path needs its own opt-in.
  if(source.folderId&&source.folderId!==String(stat.ino))throw Error('The folder you chose has changed. Connect it again.')
  source.folderId=String(stat.ino)
  const archives=await Promise.all([library.home,...Object.keys(library.data.collections)]
    .map(p=>fs.realpath(p).catch(()=>p)))
  if(archives.some(p=>inside(p,root)))throw Error('Dida can’t collect from its own archive.')
  return {root,archives}
}

async function scan(source,library){
  const {root,archives}=await roots(source,library)
  const rows=[]
  async function visit(dir){
    if(archives.some(p=>inside(p,dir))||await fs.realpath(dir)!==dir)return
    for(const entry of await fs.readdir(dir,{withFileTypes:true})){
      if(entry.name.startsWith('.')||entry.isSymbolicLink())continue
      const full=path.join(dir,entry.name)
      if(entry.isDirectory()&&source.recursive&&!/\.(app|bundle|photoslibrary|photolibrary|pkg|framework)$/i.test(entry.name)){
        if(entry.name!=='node_modules'&&entry.name!=='Library')await visit(full)
      }else if(entry.isFile()&&accepts(entry.name,source.mode)){
        const stat=await fs.lstat(full).catch(e=>{if(e.code!=='ENOENT')throw e})
        if(!stat?.isFile()||!stat.size)continue
        rows.push({name:path.relative(root,full),full,stamp:stamp(stat),modified:stat.mtimeMs})
      }
    }
  }
  await visit(root)
  return rows.sort((a,b)=>a.modified-b.modified||a.name.localeCompare(b.name))
}

async function original(source,name){
  if(!source||source.kind!=='Folder'||typeof name!=='string')throw Error('Check the connection to that folder.')
  const file=path.resolve(source.dir,name)
  const stat=await fs.lstat(file)
  if(!inside(source.dir,file)||await fs.realpath(file)!==file||!stat.isFile())
    throw Error('The original file has moved.')
  return file
}

// Automatic passes require two identical observations. A deliberate import
// performs the second check after a short wait for recently written files.
async function forage(source,library,limit,manual){
  const files=await scan(source,library)
  const index=Object.create(null)
  const pending=Object.create(null)
  const ready=[]
  for(const file of files){
    if((!source.started&&!source.include)||source.index?.[file.name]===file.stamp){
      index[file.name]=file.stamp
      continue
    }
    pending[file.name]=file.stamp
    if(manual||source.queue?.[file.name]===file.stamp)ready.push(file)
  }
  if(manual&&ready.some(row=>row.modified>Date.now()-5000))await wait(650)
  // Keep an unreadable file from blocking every later item in a long queue.
  const retry=new Set(source.retry)
  ready.sort((a,b)=>Number(retry.has(a.name))-Number(retry.has(b.name)))
  let added=0
  const failures=[]
  for(const row of ready.slice(0,limit)){
    try{
      const full=await original(source,row.name)
      if(stamp(await fs.lstat(full))!==row.stamp)continue
      const copied=await library.ingest('',full,false,{
        source:'Mac · '+[...source.label.normalize('NFC')].slice(0,26).join(''),sourceId:source.id,original:row.name,
        photoDay:await photoDay(full),dated:true
      })
      if(copied)added++
      index[row.name]=row.stamp
      delete pending[row.name]
    }catch(e){
      if(e.code!=='ENOENT')failures.push(row.name)
    }
  }
  source.started=true
  source.index=index
  source.queue=pending
  source.pending=Object.keys(pending).length
  source.retry=failures
  source.problem=failures.length?'Couldn’t read '+failures.length+(failures.length===1?' file':' files')+'. Check permissions.':''
  return added
}
module.exports={forage,original,accepts,photoDay}
