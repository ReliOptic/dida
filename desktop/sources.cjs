const fs=require('node:fs/promises')
const path=require('node:path')
const {forage}=require('./forage.cjs')
const {randomUUID}=require('node:crypto')
const {linkInfo,sharedNote,safeName}=require('../app/archive.js')

const tokenRequired='읽기 권한을 가진 연결 토큰을 입력하세요.'
const notionVersion='2026-03-11'

function remoteSource(kind,raw,now=Date.now()){
  const {source,url}=linkInfo(raw)
  const link=new URL(url)
  const id=randomUUID()
  if(kind==='Notion'&&source===kind){
    const last=link.pathname.split('/').filter(Boolean).at(-1)||''
    const key=last.replaceAll('-','').match(/[a-fA-F0-9]{32}$/)?.[0]
    if(!key)throw Error('Notion 페이지 링크를 확인하세요.')
    return {id,kind,key,url:link.origin+link.pathname,label:'페이지 · '+key.slice(-6)}
  }
  if(['Slack','Channel'].includes(kind)&&source==='Slack'){
    const match=link.pathname.match(/^\/archives\/([CGD][A-Z0-9]+)(?:\/p(\d{10,16}))?\/?$/)
    if(!match)throw Error('Slack에서 복사한 메시지 링크를 붙여 넣으세요.')
    const [,channel,stamp]=match
    const base=link.origin+'/archives/'+channel
    const label=link.hostname.split('.')[0]+' · '+channel
    if(kind==='Channel'){
      if(channel[0]==='D')throw Error('개인 메시지는 한 건씩 선택하세요.')
      return {id,kind:'Slack',label:'새 글 · '+label,url:base,channel,after:(now/1000).toFixed(6)}
    }
    if(!stamp||stamp.length!==16)throw Error('특정 메시지의 링크가 필요해요.')
    const ts=stamp.slice(0,-6)+'.'+stamp.slice(-6)
    const thread=link.searchParams.get('thread_ts')
    if(thread&&!/^\d{10}\.\d{6}$/.test(thread))throw Error('Slack 스레드 링크를 확인하세요.')
    return {id,kind,label:'메시지 · '+label,channel,ts,thread,url:base+'/p'+stamp}
  }
  throw Error('연결할 서비스에서 복사한 링크인지 확인하세요.')
}

async function api(request,url,token,headers={}){
  if(!token)throw Error(tokenRequired)
  const response=await request(url,{headers:{Authorization:'Bearer '+token,...headers},
    signal:AbortSignal.timeout(25000),redirect:'error'})
  if(response.status===429)throw Error('요청이 많아요. 잠시 후 다시 시도하세요.')
  if(!response.ok)throw Error('연결 토큰과 자료의 접근 권한을 확인하세요. ('+response.status+')')
  return response.json()
}

async function notion(source,token,library,request){
  const result=await api(request,'https://api.notion.com/v1/pages/'+source.key+'/markdown',token,
    {'Notion-Version':notionVersion})
  if(typeof result.markdown!=='string'||result.truncated||result.unknown_block_ids?.length)
    throw Error('페이지 전체를 읽을 수 없어요. 하위 블록 권한과 크기를 확인하세요.')
  const heading=safeName(result.markdown.match(/^# (.+)$/m)?.[1]||'Notion '+source.key.slice(-6))
  const added=await library.note({source:'Notion',url:source.url,name:heading+'.md',
    content:result.markdown+'\n\n원본 · <'+source.url+'>\n'})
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
    throw Error('Slack의 읽기 권한과 대상 채널 참여 여부를 확인하세요.')
  const posts=data.messages.filter(m=>/^\d{10}\.\d{6}$/.test(m.ts)&&
    (source.after?m.ts>source.after&&(!source.before||m.ts<source.before):m.ts===source.ts))
  if(!posts.length&&!source.after)throw Error('이 메시지를 읽을 수 없어요. 링크와 권한을 확인하세요.')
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
    throw Error('Dida 보관함과 겹치지 않는 노트 폴더를 선택하세요.')
  let count=0
  let vault=root
  while(path.dirname(vault)!==vault){
    if((await fs.stat(path.join(vault,'.obsidian')).catch(()=>null))?.isDirectory())break
    vault=path.dirname(vault)
  }
  if(path.dirname(vault)===vault)vault=root
  const updated=Object.create(null)
  async function visit(folder){
    if(await fs.realpath(folder)!==folder)throw Error('폴더 위치가 달라졌어요.')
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
      rows.some(x=>source.after&&x.after&&x.channel===source.channel))throw Error('이미 연결한 자료예요.')
    if(!source.dir)await this.vault.set(source.id,token.trim())
    rows.push(source)
    await this.library.commit()
    return this.collect(true,source.id)
  }
  async pause(id,paused){
    const row=this.library.prefs.sources.find(x=>x.id===id)
    if(!row)throw Error('연결을 찾을 수 없어요.')
    row.paused=paused===true
    if(!row.paused)row.attempt=0
    return this.library.commit()
  }
  async remove(id){
    const {sources}=this.library.prefs
    const index=sources.findIndex(x=>x.id===id)
    if(index<0)throw Error('연결을 찾을 수 없어요.')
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
        source.error=e.code?'폴더 위치와 접근 권한을 확인하세요.':
          e instanceof TypeError||e.name==='TimeoutError'?'네트워크 연결을 확인하세요.':e.message
        failures++
      }
      await this.library.commit()
    }
    if(!force&&ordered.length)prefs.turn=(start+1)%ordered.length
    return {...this.library.status(),added,failures,found}
  }
}
module.exports={Sources,remoteSource}
