const fs=require('node:fs/promises')
const path=require('node:path')
const {forage}=require('./forage.cjs')
const {randomUUID}=require('node:crypto')
const {linkInfo,sharedNote,safeName}=require('../app/archive.js')

const tokenRequired='Enter a token with read access.'
const notionVersion='2026-03-11'

function remoteSource(kind,raw,now=Date.now()){
  const {source,url}=linkInfo(raw)
  const link=new URL(url)
  const id=randomUUID()
  if(kind==='Notion'&&source===kind){
    const last=link.pathname.split('/').filter(Boolean).at(-1)||''
    const key=last.replaceAll('-','').match(/[a-fA-F0-9]{32}$/)?.[0]
    if(!key)throw Error('Check the Notion page link.')
    return {id,kind,key,url:link.origin+link.pathname,label:'Page · '+key.slice(-6)}
  }
  if(['Slack','Channel'].includes(kind)&&source==='Slack'){
    const match=link.pathname.match(/^\/archives\/([CGD][A-Z0-9]+)(?:\/p(\d{10,16}))?\/?$/)
    if(!match)throw Error('Paste a message link copied from Slack.')
    const [,channel,stamp]=match
    const base=link.origin+'/archives/'+channel
    const label=link.hostname.split('.')[0]+' · '+channel
    if(kind==='Channel'){
      if(channel[0]==='D')throw Error('Direct messages can only be added one at a time.')
      return {id,kind:'Slack',label:'New posts · '+label,url:base,channel,after:(now/1000).toFixed(6)}
    }
    if(!stamp||stamp.length!==16)throw Error('Use a link to a specific message.')
    const ts=stamp.slice(0,-6)+'.'+stamp.slice(-6)
    const thread=link.searchParams.get('thread_ts')
    if(thread&&!/^\d{10}\.\d{6}$/.test(thread))throw Error('Check the Slack thread link.')
    return {id,kind,label:'Message · '+label,channel,ts,thread,url:base+'/p'+stamp}
  }
  throw Error('Use a link copied from that service.')
}

async function api(request,url,token,headers={}){
  if(!token)throw Error(tokenRequired)
  const response=await request(url,{headers:{Authorization:'Bearer '+token,...headers},
    signal:AbortSignal.timeout(25000),redirect:'error'})
  if(response.status===429)throw Error('Too many requests. Try again in a moment.')
  if(!response.ok)throw Error('Check the token and access to that item. ('+response.status+')')
  return response.json()
}

async function notion(source,token,library,request){
  const result=await api(request,'https://api.notion.com/v1/pages/'+source.key+'/markdown',token,
    {'Notion-Version':notionVersion})
  if(typeof result.markdown!=='string'||result.truncated||result.unknown_block_ids?.length)
    throw Error('Couldn’t read the whole page. Check its access and size.')
  const heading=safeName(result.markdown.match(/^# (.+)$/m)?.[1]||'Notion '+source.key.slice(-6))
  const added=await library.note({source:'Notion',url:source.url,name:heading+'.md',
    content:result.markdown+'\n\nSource · <'+source.url+'>\n'})
  source.label=heading
  return Number(added)
}

async function slack(source,token,library,request){
  const replies=source.thread&&source.thread!==source.ts
  const args=new URLSearchParams({channel:source.channel,limit:'15',oldest:source.after||source.ts})
  if(!source.after){args.set('latest',source.ts);args.set('inclusive','true')}
  if(replies)args.set('ts',source.thread)
  if(source.before)args.set('latest',source.before)
  const data=await api(request,'https://slack.com/api/conversations.'+(replies?'replies':'history')+'?'+args,token)
  if(!data.ok||!Array.isArray(data.messages))
    throw Error('Check read access in Slack and that the app is in the channel.')
  const posts=data.messages.filter(m=>/^\d{10}\.\d{6}$/.test(m.ts)&&
    (source.after?m.ts>source.after&&(!source.before||m.ts<source.before):m.ts===source.ts))
  if(!posts.length&&!source.after)throw Error('Couldn’t read that message. Check the link and access.')
  posts.sort((a,b)=>a.ts.localeCompare(b.ts))
  let count=0
  for(const post of posts){
    const url=source.after?source.url+'/p'+post.ts.replace('.',''):source.url
    const files=(post.files||[]).map(x=>x.permalink).filter(u=>typeof u==='string'&&/^https:\/\//.test(u))
    const title='Slack · '+(post.text?.split('\n')[0].slice(0,38)||post.ts)
    const note=[post.text,...files].filter(Boolean).join('\n\n')
    if(await library.note(sharedNote({title,url,note})))count++
  }
  if(source.after){
    // Slack returns recent messages first. Don't advance the high-water mark
    // until all earlier pages of this interval have been committed locally.
    source.newest??=posts.at(-1)?.ts
    if(data.has_more&&posts.length)source.before=posts[0].ts
    else{
      source.after=source.newest||source.after
      delete source.newest
      delete source.before
    }
  }
  return count
}

function nested(parent,child){
  const rel=path.relative(parent,child)
  return rel===''||(!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel))
}

async function obsidian(source,library){
  const root=await fs.realpath(source.dir)
  const archives=await Promise.all(Object.keys(library.data.collections).map(p=>fs.realpath(p).catch(()=>p)))
  if(root!==source.dir||archives.some(p=>nested(root,p)||nested(p,root)))
    throw Error('Choose a notes folder outside the Dida archive.')
  let count=0
  let vault=root
  while(path.dirname(vault)!==vault){
    if((await fs.stat(path.join(vault,'.obsidian')).catch(()=>null))?.isDirectory())break
    vault=path.dirname(vault)
  }
  if(path.dirname(vault)===vault)vault=root
  const updated=Object.create(null)
  async function visit(folder){
    if(await fs.realpath(folder)!==folder)throw Error('The folder has moved.')
    for(const file of await fs.readdir(folder,{withFileTypes:true})){
      if(file.name.startsWith('.')||file.isSymbolicLink())continue
      const full=path.join(folder,file.name)
      if(file.isDirectory()){await visit(full);continue}
      if(!file.isFile()||!file.name.toLowerCase().endsWith('.md'))continue
      const relative=path.relative(root,full)
      const stat=await fs.lstat(full)
      updated[relative]=stat.mtimeMs+'-'+stat.size
      if(source.index?.[relative]===updated[relative])continue
      const url='obsidian://open?'+new URLSearchParams({vault:path.basename(vault),file:path.relative(vault,full)})
      if(await library.ingest('',full,false,{source:'Obsidian',url}))count++
    }
  }
  await visit(root)
  source.index=updated
  return count
}

class Sources {
  constructor(library,vault,request=fetch){
    this.library=library
    this.vault=vault
    this.request=request
  }
  async add({kind,url,token,dir,mode,include,recursive}){
    const rows=this.library.prefs.sources
    let source
    if(kind==='Obsidian'||kind==='Folder'){
      const location=await fs.realpath(dir)
      source={kind,id:randomUUID(),dir:location,label:path.basename(location)}
      if(kind==='Folder')Object.assign(source,{mode:mode||'papers',include:include===true,recursive:recursive===true})
    }else{
      source=remoteSource(kind,url)
      if(typeof token!=='string'||!token.trim()||/[\s\x00-\x1f]/.test(token.trim()))throw Error(tokenRequired)
    }
    if(rows.some(x=>x.kind===kind&&(source.dir?x.dir===source.dir:x.url===source.url))||
      rows.some(x=>source.after&&x.after&&x.channel===source.channel))throw Error('That’s already connected.')
    if(!source.dir)await this.vault.set(source.id,token.trim())
    rows.push(source)
    await this.library.commit()
    return this.collect(true,source.id)
  }
  // What a watched folder takes can change without connecting it again.
  async change(id,{mode,recursive}){
    const row=this.library.prefs.sources.find(x=>x.id===id&&x.kind==='Folder')
    if(!row)throw Error('That connection can’t be found.')
    if(mode)row.mode=mode
    if(typeof recursive==='boolean')row.recursive=recursive
    // Files that were already there stay out, as when it was connected.
    Object.assign(row,{started:row.include,index:null,queue:null,attempt:0})
    return this.library.commit()
  }
  async pause(id,paused){
    const row=this.library.prefs.sources.find(x=>x.id===id)
    if(!row)throw Error('That connection can’t be found.')
    row.paused=paused===true
    if(!row.paused)row.attempt=0
    return this.library.commit()
  }
  async remove(id){
    const {sources}=this.library.prefs
    const index=sources.findIndex(x=>x.id===id)
    if(index<0)throw Error('That connection can’t be found.')
    if(!sources[index].dir)await this.vault.set(id,null)
    sources.splice(index,1)
    return this.library.commit()
  }
  async collect(force=false,only){
    let added=0,failures=0
    const {prefs}=this.library
    const start=prefs.turn||0
    const ordered=[...prefs.sources.slice(start),...prefs.sources.slice(0,start)]
    let budget=3
    const found=[]
    for(const source of ordered){
      if(source.paused||only&&source.id!==only)continue
      const wait=source.kind==='Folder'?55_000:source.before?60_000:15*60_000
      if(!force&&Date.now()-source.attempt<wait)continue
      source.attempt=Date.now()
      try{
        let count
        if(source.kind==='Folder'){
          count=await forage(source,this.library,budget,force)
          budget-=count
        }else if(source.dir)count=await obsidian(source,this.library)
        else{
          const token=(await this.vault.read())[source.id]
          count=await (source.kind==='Notion'?notion:slack)(source,token,this.library,this.request)
        }
        if(count){
          added+=count
          source.total=(source.total||0)+count
          found.push({label:source.label,kind:source.kind,count})
        }
        source.lastRun=source.attempt
        source.error=source.problem||''
        if(source.error)failures++
      }catch(e){
        source.error=e.code?'Check the folder and its permissions.':
          e instanceof TypeError||e.name==='TimeoutError'?'Check your internet connection.':e.message
        failures++
      }
      await this.library.commit()
    }
    if(!force&&ordered.length)prefs.turn=(start+1)%ordered.length
    return {...this.library.status(),added,failures,found}
  }
}
module.exports={Sources,remoteSource}
