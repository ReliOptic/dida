const {createHash}=require('node:crypto')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {briefFor,dayOf,savedDay,linkInfo,sharedNote,groupOf}=require('../app/archive.js')
const {category,join,valid}=require('../app/files.js')
const {skill,manners,recall}=require('../app/talk.js')
// Bundled by scripts/ui.mjs, since the packaged app carries no node_modules.
const {format,reader,block,gist}=require('../dist/ui.cjs')

const web=/https:\/\/[^\s<>"'`)\]]+/g

function links(text){
  const found=new Map()
  for(const raw of text.match(web)||[]){
    try{
      const {url,title}=linkInfo(raw.replace(/[.,;:!?]+$/,''))
      found.set(url,{url,title})
    }catch{}
  }
  return [...found.values()]
}

// Agents never write to disk. What they drafted is filed by Dida through the
// same path as a drop, including duplicate checks and Drive.
const fileable=x=>valid(x.name)&&/\.(md|txt|csv|html|json)$/i.test(x.name)&&x.body.length<=1e6

// A request that only names a time or a kind is answered on this Mac at once.
const times=[[/\b(?:today|so far)\b|오늘/gi,0,0],[/\byesterday\b|어제/gi,1,1],[/\b(?:this|past|last) week\b|이번 ?주|지난 ?주|일주일/gi,6,0],[/\b(?:this|past|last) month\b|이번 ?달|한 ?달/gi,30,0]]
const kinds=[[/\b(?:photos?|pictures?|images?)\b|사진/gi,'Photos'],[/\b(?:files?|documents?|docs)\b|파일|문서/gi,'Files'],[/\b(?:links?|notes?)\b|링크|노트/gi,'Notes and links']]
const filler=/\b(?:what|which|show|me|my|all|the|everything|find|open|see|list|from|of|for|in|came|kept|did|i|keep|saved?|please|recent|newest)\b|보여 ?줘|보여 ?주세요|찾아 ?줘|찾아 ?주세요|열어 ?줘|모은|저장한|최근|자료|전부|모두|내|것|거|뭐|있어|들어온|들|을|를|의|에|은|는|이|가/gi
function plainly(question){
  let rest=question,from,to,group
  for(const [words,a,b] of times)if(rest.search(words)>=0){from=a;to=b;rest=rest.replace(words,' ');break}
  for(const [words,name] of kinds)if(rest.search(words)>=0){group=name;rest=rest.replace(words,' ');break}
  const words=rest.replace(/[?!.,]/g,' ')
  return {from,to,group,rest:words.replace(filler,' ').trim(),whole:words.trim()}
}

class Assistant {
  constructor(library,agents,enqueue,places){
    Object.assign(this,{library,agents,enqueue,places})
    this.forget()
  }
  // The conversation lives here, in memory, until the person ends it or quits.
  forget(){
    this.turns=[]
    this.latest=null
    this.refs=new Map()
    this.agents.cancel?.('ask')
  }
  entries(){
    const {items,remoteItems}=this.library
    return [...items,...remoteItems].filter(x=>!x.folder&&!x.report)
  }
  // A short name for an item, the same one for the whole conversation.
  ref(item,letter='i'){
    for(const [ref,x] of this.refs)if(x.id===item.id)return ref
    const ref=letter+(this.refs.size+1)
    this.refs.set(ref,item)
    return ref
  }
  shown(entry){
    if(entry.local)return entry
    return {id:entry.id,name:entry.name,kind:entry.url?'Link':category(entry.name),day:savedDay(entry),source:entry.source||'Mac',url:entry.url}
  }
  describe(entry,ref){
    return JSON.stringify({ref,id:ref?undefined:entry.id,name:entry.name,day:savedDay(entry),
      kind:groupOf(entry),from:entry.source,url:entry.url,note:ref&&entry.excerpt||undefined,
      path:this.agents.settings.read&&entry.parent!==undefined?join(entry.parent,entry.name):undefined})
  }
  // Something said while an answer is being written stops that answer. What was
  // already written stays in the conversation, so the next answer builds on it.
  ask(raw,{onUI,place}={}){
    const prompt=String(raw||'').trim().slice(0,2000)
    if(!prompt)throw Error('Type something to ask.')
    const turns=this.turns,turn={person:prompt,answer:''},earlier=this.talking
    turns.push(turn)
    this.latest=turn
    this.agents.cancel('ask')
    const talking=(async()=>{
      await earlier?.catch(()=>{})
      if(this.latest!==turn)throw new DOMException('Cancelled','AbortError')
      try{
        const result=await this.agents.job('ask',signal=>this.answer(prompt,turns.slice(0,-1),{signal,place,onUI:(ui,raw)=>{
          turn.answer=raw
          onUI?.(ui)
        }}))
        turn.answer=result.said
        return result
      }catch(e){
        if(e.name==='AbortError')turn.stopped=true
        else turns.splice(turns.indexOf(turn),1)
        throw e
      }
    })()
    this.talking=talking
    return talking
  }
  async answer(prompt,before,{signal,onUI,place}){
    const shared=links(prompt)
    let saved=0
    for(const {url} of shared){
      if(await this.enqueue(()=>this.library.note(sharedNote({url}),'',false)))saved++
    }
    const question=prompt.replace(web,' ').trim(),tell=(ui,said)=>({ui,said:said||gist(ui),text:gist(ui),files:0})
    if(!question){
      const kept=this.library.items.findLast(x=>x.url===shared[0]?.url)
      return tell([block('Line',{text:saved?'Link saved':'You already have that link'}),...(kept?[block('Items',{items:[this.shown(kept)]})]:[])])
    }
    const quick=place?null:this.quick(question)
    if(quick)return tell(quick)
    if(this.agents.settings.id==='dida')return tell(await this.search(question,signal,place))
    const recent=this.entries().sort((a,b)=>(savedDay(b)||'').localeCompare(savedDay(a)||'')).slice(0,80)
    const open=place?await this.places.look(place):null
    const earlier=recall(before),lines=[
      ...(open?['The person is looking at their '+open.name+' folder. Names only, newest first:',
        ...open.files.map(x=>JSON.stringify({ref:this.ref(x,'f'),name:x.name,day:dayOf(new Date(x.modified)),kilobytes:Math.ceil(x.size/1000),kept:x.kept||undefined})),'']:[]),
      'Archive:',...recent.map(x=>this.describe(x,this.ref(x)))]
    const read=reader(ref=>{const x=this.refs.get(ref);return x&&this.shown(x)})
    const answer=await this.agents.run([skill,manners,'',format,'','Today: '+dayOf(),...lines,
      ...(earlier.length?['','Conversation so far:',...earlier]:[]),'','Request: '+prompt].join('\n'),
      {signal,onText:raw=>onUI?.(read(raw),raw)})
    const ui=read(answer,true)
    let files=0
    for(const {type,props} of ui)if(type==='Draft'&&this.agents.settings.files&&fileable(props)){
      const item=await this.file(props)
      if(item)files++
      props.kept=true
    }
    return {...tell(ui.length?ui:[block('Line',{text:'The answer was empty'})],answer),files}
  }
  async file({name,body},queued=false){
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dida-file-'))
    try{
      const file=path.join(dir,name)
      await fs.writeFile(file,body,{mode:0o600})
      return await (queued?this.library.ingest('',file,false):this.enqueue(()=>this.library.ingest('',file,false)))?this.library.items.at(-1):null
    }finally{await fs.rm(dir,{recursive:true,force:true})}
  }
  // Time, kind, or a name that fits exactly one thing. No agent is asked.
  quick(question){
    const {from,to,group,rest,whole}=plainly(question)
    const entries=this.entries().sort((a,b)=>(savedDay(b)||'').localeCompare(savedDay(a)||''))
    if(rest||from===undefined&&!group){
      const asked=/^(?:open|show|find)\b|(?:열어|보여|찾아) ?(?:줘|주세요)?$/i.test(question.trim())&&rest
      const plain=x=>x.toLowerCase().normalize('NFC').replace(/[\s?!.,]+/g,' ')
      const hits=asked&&asked.length>1?entries.filter(x=>plain(x.name).includes(plain(asked))):[]
      return hits.length===1?[block('Items',{items:hits.map(x=>this.shown(x))})]:null
    }
    const back=n=>{const d=new Date();d.setDate(d.getDate()-n);return dayOf(d)}
    const found=entries.filter(x=>(!group||groupOf(x)===group)&&(from===undefined||savedDay(x)>=back(from)&&savedDay(x)<=back(to)))
    if(!found.length)return [block('Line',{text:/[가-힣]/.test(whole||question)?'아직 없어요':'Nothing yet'})]
    return [block('Items',{items:found.slice(0,12).map(x=>this.shown(x)),more:Math.max(0,found.length-12)})]
  }
  // Without an agent: names and notes already on this Mac, then shared works.
  async search(question,signal,place){
    const words=question.toLowerCase().normalize('NFC').split(/[\s,.?!]+/).filter(x=>x.length>1)
    const score=x=>{
      const text=(x.name+' '+(x.excerpt||'')+' '+(x.url||'')+' '+(x.source||'')+' '+(x.local?x.kind:groupOf(x))).toLowerCase().normalize('NFC')
      return words.filter(w=>text.includes(w)).length
    }
    const pool=place?(await this.places.look(place)).files:this.entries()
    const items=pool.map(x=>({x,n:score(x)})).filter(x=>x.n).sort((a,b)=>b.n-a.n).slice(0,6).map(({x})=>this.shown(x))
    let works=[]
    if(!place&&this.agents.states.dida==='ready')works=await this.agents.tiffin.find(question,signal).catch(e=>{
      if(signal.aborted)throw e
      return []
    })
    const ui=[...(items.length?[block('Items',{items})]:[]),...(works.length?[block('Links',{rows:works})]:[])]
    return ui.length?ui:[block('Line',{text:/[가-힣]/.test(question)?'맞는 것이 없어요':'Nothing matched'})]
  }
  // Improve wording only. Titles, links and counts always come from Dida.
  async enrich(day,{signal}={}){
    const {id}=this.agents.settings
    if(id==='dida'||this.agents.states[id]!=='ready')return false
    const {library}=this
    const {entries}=briefFor(this.entries(),day,!!library.account)
    if(!entries.length)return false
    const key=createHash('sha256').update(JSON.stringify([id,entries.map(x=>x.digest||x.id).sort()])).digest('hex')
    const store=library.data.summaries??={}
    const slot=library.root+'#'+day
    if(store[slot]?.key===key)return false
    // Record the attempt first so a failing agent is not called every minute.
    store[slot]={...store[slot],key}
    const answer=await this.agents.run([skill,'','Write the brief for one day. Output only this JSON.',
      '{"summary":"one or two sentences on what was collected that day, up to 140 characters, in the language most of the items use","excerpts":{"id":"the point of that item in one line, up to 80 characters"}}',
      'Leave out of excerpts any item whose contents you could not check.','','Date: '+day,'Items:',...entries.slice(0,60).map(x=>this.describe(x))].join('\n'),
      {signal,timeout:240000})
    let data
    try{data=JSON.parse(answer.slice(answer.indexOf('{'),answer.lastIndexOf('}')+1))}catch{throw Error('Couldn’t read the brief’s wording.')}
    const line=(v,n)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,n):''
    const excerpts={}
    for(const x of entries){
      const text=line(data.excerpts?.[x.id],100)
      if(text)excerpts[x.digest||x.id]=text
    }
    store[slot]={key,summary:line(data.summary,200),excerpts}
    for(const old of Object.keys(store).slice(0,-60))delete store[old]
    return true
  }
}
module.exports={Assistant,links}
