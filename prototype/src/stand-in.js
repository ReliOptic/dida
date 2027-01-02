// Stands in for macOS around the real app page: the window, the archive and the
// answers. The page that holds this frame asks for a screen, and is told where
// each component is.
import {layout,petBase,headroom} from 'product/layout.js'
import {prepareBatch} from 'product/prepare.js'
import {dayOf,datedPath,fileGroup,linkInfo} from 'product/archive.js'
import {nextName} from 'product/files.js'

const $=id=>document.getElementById(id),tell=data=>parent.postMessage({dida:1,...data},'*')
const style=document.createElement('style')
style.textContent='#prompt{opacity:1!important}#stage:has([data-receiving]) #prompt{opacity:1!important}'
document.head.append(style)
try{localStorage.removeItem('dida-preferences')}catch{}

const back=n=>{const d=new Date();d.setDate(d.getDate()-n);return d}
function kept(n,name,url){
  const date=back(n),day=dayOf(date),source=url?linkInfo(url).source:'Mac',group=url?'Notes and links':fileGroup(name,source),id='a'+n+name
  return {id,name,parent:datedPath({day,group}),folder:false,day,group,source,url,digest:id,syncedDigest:id,remoteId:id,size:48000,collectedAt:date.toISOString(),excerpt:url?'Short answers to the questions we get every week.':''}
}
const fresh=()=>{
  const items=[kept(0,'Dolores Park.jpg'),kept(0,'Lease renewal.pdf'),kept(0,'Ferry Building hours','https://www.ferrybuildingmarketplace.com/'),kept(1,'Trip budget.xlsx'),kept(1,'Lands End.jpg'),
    kept(2,'Demo night.key'),kept(3,'Reading list','https://example.org/reading'),kept(3,'Poster draft.fig'),kept(3,'Twin Peaks.jpg'),kept(4,'Receipts.pdf'),kept(6,'Launch notes.md'),kept(6,'Ocean Beach.jpg')]
  const folders=new Set()
  for(const {parent} of items)parent.split('/').forEach((_,i,all)=>folders.add(all.slice(0,i+1).join('/')))
  return [...[...folders].map(path=>({id:'f'+path,folder:true,name:path.split('/').at(-1),parent:path.split('/').slice(0,-1).join('/')})),...items]
}
const status={id:'library',label:'Google Drive / Dida',external:true,items:fresh(),remoteItems:[],options:{at:'22:00',notify:true,daily:true},
  cloud:{email:'maya@example.com',rootId:'root',error:''},
  sources:[{id:'s1',kind:'Folder',label:'Screenshots',mode:'screenshots',paused:false,total:18,pending:0},{id:'s2',kind:'Obsidian',label:'Notes',paused:false,total:42,pending:2}]}
const agents={id:'claude',read:true,web:false,files:true,asking:false,presets:[['dida','Dida','signed-out'],['claude','Claude','ready'],['codex','ChatGPT','signed-out'],['gemini','Gemini','missing'],['grok','Grok','missing']].map(([id,name,state])=>({id,name,state,busy:false}))}
const cloud=status.cloud
let login=true
const on={},answers=new Map(),copy=()=>structuredClone(status)
const script={}

const area={x:0,y:0,width:1440,height:900},anchor={x:1000,y:500,width:petBase,height:petBase+headroom}
let open=false,prompt=false,look={},size='',latest=0
function place(){
  const turn=++latest,pos=layout(area,anchor,look,open,true,prompt),next=pos.bounds.width+'x'+pos.bounds.height
  if(next!==size){size=next;tell({size:[pos.bounds.width,pos.bounds.height]})}
  // The frame takes its new size first, as a window would.
  const arrive=(n=0)=>{if(turn!==latest)return;if(n<40&&(innerWidth!==pos.bounds.width||innerHeight!==pos.bounds.height))return requestAnimationFrame(()=>arrive(n+1));on.position?.(pos)}
  arrive()
}
window.mac={
  widget(name,value){
    if(name==='menu'){open=value;place()}
    if(name==='prompt'){prompt=value;place()}
    if(name==='appearance'){look=value;place()}
  },
  async command(name,args={}){
    if(name==='launchAtLogin'){if(args.enabled!==undefined)login=args.enabled;return {available:true,enabled:login}}
    if(name==='options')Object.assign(status.options,args)
    if(name==='sync')status.cloud.error=''
    if(name==='agentOptions')Object.assign(agents,args)
    if(name==='ask'){
      if(script.ask)return script.ask(args)
      return new Promise(ok=>{answers.set(args.id,ok);tell({ask:args})})
    }
    if(name==='agentCancel')tell({cancel:true})
    if(name==='agentForget'){script.end?.(null);tell({forget:true})}
    if(name.startsWith('agent'))return structuredClone(agents)
    if(name==='peek'){
      const item=status.items.find(x=>x.id===args.id)
      return {text:item?.text||(item?.url?item.excerpt+'\n\n'+item.url:'The lease renews on March 1.\nReply by February 10 to keep the current rate.')}
    }
    if(name==='mkdir')status.items.push({id:crypto.randomUUID(),folder:true,name:args.name,parent:args.parent||''})
    if(name==='add'){
      const batch=await prepareBatch(args.files,true,{source:'Mac'}),result=copy()
      let skipped=0
      for(const [i,file] of args.files.entries()){
        if(status.items.some(x=>x.digest===batch[i].digest)){skipped++;continue}
        const parent=datedPath(batch[i]);let k=0
        while(status.items.some(x=>x.parent===parent&&x.name===nextName(file.name,k)))k++
        status.items.push({...batch[i],id:crypto.randomUUID(),folder:false,name:nextName(file.name,k),parent,size:file.size})
      }
      setTimeout(()=>{for(const x of status.items)if(!x.folder){x.remoteId=x.id;x.syncedDigest=x.digest}on.update?.(copy())},3000)
      return {...copy(),skipped,id:result.id}
    }
    if(name==='share')status.items.push({...kept(0,args.title||linkInfo(args.url).title,args.url),remoteId:'',syncedDigest:''})
    if(name==='sourcePause')status.sources.find(s=>s.id===args.id).paused=args.paused
    if(name==='sourceRemove')status.sources=status.sources.filter(s=>s.id!==args.id)
    return copy()
  },
  ...Object.fromEntries(['Error','Agents','Brief','Found','Nearby','Position','Update','Answer','Material'].map(k=>['on'+k,f=>{on[k.toLowerCase()]=f}]))
}

// Every screen is reached through the app's own buttons.
const wait=ms=>new Promise(ok=>setTimeout(ok,ms)),click=id=>$(id).click()
const said=(text,more={})=>({text,links:[],entries:[],choices:[],files:0,...more})
async function say(text,answer,partial){
  script.ask=({id})=>{
    script.id=id
    if(partial)setTimeout(()=>on.answer({id,raw:partial}),60)
    return answer||new Promise(ok=>{script.end=ok})
  }
  $('promptText').value=text
  $('promptText').dispatchEvent(new Event('input'))
  $('prompt').requestSubmit()
  await wait(180)
  delete script.ask
}
function drop(files){
  const b=$('squirrel').getBoundingClientRect(),dataTransfer=new DataTransfer()
  for(const [name,type,body] of files)dataTransfer.items.add(new File([body||name+Math.random()],name,{type}))
  for(const type of ['dragenter','dragover','drop'])$('squirrel').dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer,clientX:b.left+b.width*.41,clientY:b.top+b.height*.5}))
}
const pages={
  idle(){},board:()=>{},
  add:()=>click('add'),more:()=>click('more'),
  brief:()=>click('readBrief'),settings:()=>click('settings'),
  drive:()=>click('quickDrive'),account:()=>{click('quickDrive');click('manage')},
  appearance:()=>{click('settings');click('openAppearance')},character:()=>{click('settings');click('openCharacter')},
  schedule:()=>{click('settings');click('openSchedule')},agents:()=>{click('settings');click('openAgents')},
  sources:()=>click('quickSources'),
  source:()=>{click('quickSources');document.querySelector('.connection').click()},
  connect:()=>{click('quickSources');click('another')},
  link:()=>click('oneLink'),folder:()=>click('folder'),
  empty(){status.items=[];on.update(copy())},
  repair(){status.cloud.error='The upload stopped.';on.update(copy())},
  async talk(){
    click('promptToggle')
    await say('What needs an answer this week?',said('The lease renewal does. Reply by February 10 to keep the current rate.',{entries:[{id:'a0Lease renewal.pdf',name:'Lease renewal.pdf'}]}))
    await say('Draft the reply',said('Which tone?',{choices:['Short and friendly','Formal','Ask for a lower rate']}))
  },
  loose(){
    Object.assign(status,{cloud:null,items:[...fresh(),{...kept(0,'Poster final.png'),parent:''},{...kept(0,'Packing list.txt'),parent:''}]})
    on.update(copy())
  },
  local(){pages.loose();click('settings');click('prefsStorage')},
  token(){pages.connect();$('sourceKind').value='Notion';$('sourceKind').dispatchEvent(new Event('change'))},
  async peek(){
    click('promptToggle')
    await say('What needs an answer this week?',said('The lease renewal does. Reply by February 10 to keep the current rate.',{entries:[{id:'a0Lease renewal.pdf',name:'Lease renewal.pdf'}]}))
    document.querySelector('.result .file').click()
  },
  async failed(){
    click('promptToggle')
    await say('What needs an answer this week?',new Promise(ok=>setTimeout(()=>ok(null),120)),'The lease renewal does. Reply by')
    await say('Draft the reply',{error:'The answer did not arrive. Try again.'})
  },
  async news(){
    click('promptToggle')
    let arrive
    await say('What needs an answer this week?',new Promise(ok=>{arrive=ok}))
    dispatchEvent(new Event('blur'))
    await wait(60)
    arrive(said('The lease renewal does. Reply by February 10 to keep the current rate.'))
    await wait(60)
  },
  async waiting(){
    click('promptToggle')
    await say('What needs an answer this week?')
  },
  async thinking(){
    click('promptToggle')
    await say('What needs an answer this week?',null,'The lease renewal does. Reply by')
  }
}
const names={home:'board',preferences:'settings',behavior:'character',connections:'sources',connection:'source',sourceForm:'connect',shareForm:'link',make:'folder'}
function now(){
  if($('box').hidden)return 'news' in $('prompt').dataset?'news':'idle'
  if(!$('addMenu').hidden)return 'add'
  if(!$('moreMenu').hidden)return 'more'
  const page=[...document.querySelectorAll('[data-page]')].find(el=>!el.hidden)?.id
  if(page==='answer'&&document.querySelector('.turn.failed'))return 'failed'
  if(page==='answer'&&document.querySelector('.peek:not([hidden])'))return 'peek'
  if(page==='answer')return !document.querySelector('.turn:last-child[aria-busy]')?'talk':document.querySelector('.turn:last-child .thinking[hidden]')?'thinking':'waiting'
  if(page==='home'&&!status.items.length)return 'empty'
  if(!status.cloud&&page==='home')return 'loose'
  if(!status.cloud&&page==='drive')return 'local'
  if(page==='sourceForm'&&!$('sourceToken').hidden)return 'token'
  return page==='home'&&!$('repair').hidden?'repair':names[page]||page
}
async function go(screen){
  delete script.ask
  if(!$('endTalk').hidden||document.querySelector('.turn')){if($('box').hidden&&$('promptText').hidden)click('promptToggle');click('endTalk')}
  if(!$('promptText').hidden)click('promptToggle')
  delete $('prompt').dataset.news
  $('notice').hidden=true
  if(!$('box').hidden)click('close')
  if(!status.items.length||!status.cloud){status.items=fresh();status.cloud=cloud;on.update(copy())}
  if(status.cloud.error){status.cloud.error='';on.update(copy())}
  if(!['idle','talk','waiting','thinking','peek','failed','news'].includes(screen))click('squirrel')
  await wait(40)
  await pages[screen]?.()
  document.activeElement?.blur()
}
const plays={
  drop:()=>drop([['Dolores Park at noon.jpg','image/jpeg']]),
  mixed:()=>drop([['Trip budget.xlsx',''],['Lands End.jpg','image/jpeg'],['Voice memo.mp3','audio/mpeg']]),
  paper:()=>drop([['Lease.pdf','application/pdf']]),
  same:()=>drop([['Same.txt','text/plain','the same words']]),
  async stream(){
    const full='The lease renewal does. Reply by February 10 to keep the current rate. The signed copy goes to the same address as last year.',{id}=script
    for(let n=4;n<full.length;n+=4){on.answer({id,raw:full.slice(0,n)});await wait(40)}
  },
  async idle(){
    click('squirrel');click('settings');click('openCharacter')
    const list=[...$('demo').options];$('demo').selectedIndex=($('demo').selectedIndex+1)%list.length
    click('play');click('close')
  }
}

// Where things are, whenever it changes.
let parts=[],last=''
function look_(){
  const found={}
  for(const {id,at} of parts){
    const el=[...document.querySelectorAll(at)].find(e=>e.getClientRects().length)
    if(!el)continue
    let {x,y,width:w,height:h}=el.getBoundingClientRect()
    for(let p=el.parentElement;p&&p!==document.body;p=p.parentElement){
      if(!/auto|hidden|scroll/.test(getComputedStyle(p).overflowY))continue
      const c=p.getBoundingClientRect(),top=Math.max(y,c.y),end=Math.min(y+h,c.bottom)
      y=Math.min(top,c.bottom);h=Math.max(0,end-top)
    }
    found[id]=[x,y,w,h].map(Math.round)
  }
  const screen=now(),text=JSON.stringify([screen,found])
  if(text!==last){last=text;tell({screen,found})}
  requestAnimationFrame(look_)
}
addEventListener('message',async({data,source})=>{
  if(source!==parent||!data?.dida)return
  if(data.parts){parts=data.parts;last=''}
  if(data.go){await go(data.go);last=''}
  if(data.play)plays[data.play]?.()
  if(data.show)document.querySelector(data.show)?.scrollIntoView({block:'nearest'})
  if(data.part)on.answer(data.part)
  if(data.answer){
    for(const x of data.answer.made||[])status.items.push({...kept(0,x.name),...x,remoteId:'',syncedDigest:''})
    answers.get(data.id)?.(data.answer.none?null:data.answer);answers.delete(data.id)
    on.update?.(copy())
  }
})
addEventListener('DOMContentLoaded',()=>setTimeout(()=>{place();look_();tell({ready:true})},60))
window.didaArchive=()=>status.items
