// Stands in for macOS around the real app page: the window, the archive and the
// answers. The page that holds this frame asks for a screen, and is told where
// each component is.
import {layout,petBase,headroom} from 'product/layout.js'
import {prepareBatch} from 'product/prepare.js'
import {dayOf,datedPath,fileGroup,linkInfo} from 'product/archive.js'
import {nextName,category} from 'product/files.js'

const $=id=>document.getElementById(id),tell=data=>parent.postMessage({dida:1,...data},'*')
const style=document.createElement('style')
style.textContent='#prompt{opacity:1!important}'
document.head.append(style)
try{localStorage.removeItem('dida-preferences')}catch{}

const back=n=>{const d=new Date();d.setDate(d.getDate()-n);return d}
function kept(n,name,url){
  const date=back(n),day=dayOf(date),source=url?linkInfo(url).source:'Mac',group=url?'Notes and links':fileGroup(name,source),id='a'+n+name
  return {id,name,parent:datedPath({day,group}),folder:false,day,group,source,url,digest:id,syncedDigest:id,remoteId:id,size:48000,collectedAt:date.toISOString(),excerpt:url?'Short answers to the questions we get every week.':''}
}
let given=null,live=false
const fresh=()=>{
  const items=given||[kept(0,'Dolores Park.jpg'),kept(0,'Lease renewal.pdf'),kept(0,'Ferry Building hours','https://www.ferrybuildingmarketplace.com/'),kept(1,'Trip budget.xlsx'),kept(1,'Lands End.jpg'),
    kept(2,'Demo night.key'),kept(3,'Reading list','https://example.org/reading'),kept(3,'Poster draft.fig'),kept(3,'Twin Peaks.jpg'),kept(4,'Receipts.pdf'),kept(6,'Launch notes.md'),kept(6,'Ocean Beach.jpg')]
  const folders=new Set()
  for(const {parent} of items)parent.split('/').forEach((_,i,all)=>folders.add(all.slice(0,i+1).join('/')))
  return [...[...folders].map(path=>({id:'f'+path,folder:true,name:path.split('/').at(-1),parent:path.split('/').slice(0,-1).join('/')})),...items]
}
// A page as Quick Look would draw it.
const sheet=(title,lines)=>'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="480" height="400" viewBox="0 0 480 400" font-family="Helvetica,Arial,sans-serif"><path fill="#fff" d="M0 0h480v400H0z"/><text x="40" y="72" font-size="34" font-weight="600" fill="#16352c">'+title+'</text><path fill="#176148" d="M40 92h72v5H40z"/><g font-size="20" fill="#46544f">'+lines.map((x,i)=>'<text x="40" y="'+(146+i*36)+'">'+x+'</text>').join('')+'</g></svg>')
const photos=[[/dolores/i,'dolores-park'],[/lands/i,'lands-end'],[/twin/i,'twin-peaks'],[/ocean/i,'ocean-beach'],[/coffee/i,'coffee'],[/bridge|fog|screenshot/i,'bridge-fog']]
function sight(name,item){
  const photo=photos.find(([x])=>x.test(name))
  if(category(name)==='Images')return {image:'../media/'+(photo?.[1]||'coffee')+'.jpg'}
  if(item?.url)return {text:[item.excerpt,item.url].filter(Boolean).join('\n\n')}
  if(/\.(md|txt|csv)$/i.test(name))return {text:'Launch notes\n\n1. Share it with the SF builders group\n2. Answer every reply the same day\n3. Ship the widget fix on Thursday'}
  if(/lease/i.test(name))return {image:sheet('Lease renewal',['The lease renews on March 1.','Reply by February 10 to keep','the current rate of $3,180.'])}
  if(/budget|receipt/i.test(name))return {image:sheet('Trip budget',['Hotel          $412','Food             $96','Train             $58'])}
  if(/fig|key/i.test(name))return {image:sheet('Demo night',['San Francisco, January 20','Doors at six'])}
  return {image:sheet(name.replace(/\.\w+$/,''),['Saved by Dida'])}
}
const folders={
  desktop:['Desktop',[['Screenshot 9.41.png',0],['Poster draft.fig',1],['Packing list.txt',2]]],
  downloads:['Downloads',[['Lease renewal.pdf',0,1],['Lands End.jpg',0],['Receipts.pdf',1],['Boarding pass.pdf',2],['Fog on the bridge.jpg',3],['Trip budget.xlsx',5],['Speaker agreement.pdf',9],['Twin Peaks.jpg',12],['Old resume.docx',40]]],
  documents:['Documents',[['Launch notes.md',1],['Insurance.pdf',20]]],
  pictures:['Pictures',[['Ocean Beach.jpg',2],['Coffee.jpg',4],['Dolores Park.jpg',6]]]
}
const inFolder=id=>folders[id][1].map(([name,n,own])=>({id:'place:'+id+'/'+name,name,kind:category(name),size:48000,modified:+back(n),local:true,kept:!!own||status.items.some(x=>x.name===name&&x.size===48001)}))
const asks=new Map()
const beyond=(name,data)=>new Promise(ok=>{const n=asks.size+1;asks.set(n,ok);tell({[name]:{n,...data}})})
const sources=()=>([{id:'s1',kind:'Folder',label:'Desktop',place:'desktop',mode:'screenshots',paused:false,total:18,pending:0},{id:'s2',kind:'Obsidian',label:'Notes',paused:false,total:42,pending:2}])
const status={id:'library',label:'Google Drive / Dida',external:true,items:fresh(),remoteItems:[],options:{at:'22:00',notify:true,daily:true},
  cloud:{email:'maya@example.com',rootId:'root',error:''},
  sources:sources()}
const agents={id:'claude',read:true,web:false,files:true,asking:false,presets:[['dida','Dida','signed-out'],['claude','Claude','ready'],['codex','ChatGPT','signed-out'],['gemini','Gemini','missing'],['grok','Grok','missing']].map(([id,name,state])=>({id,name,state,busy:false}))}
const cloud=status.cloud
let login=true
const on={},answers=new Map(),copy=()=>structuredClone(status)
const script={}

const area={x:0,y:0,width:1440,height:900},anchor={x:1000,y:500,width:petBase,height:petBase+headroom}
let open=false,look={},size='',latest=0
function place(){
  const turn=++latest,pos=layout(area,anchor,look,open,true),next=pos.bounds.width+'x'+pos.bounds.height
  if(next!==size){size=next;tell({size:[pos.bounds.width,pos.bounds.height]})}
  // The frame takes its new size first, as a window would.
  const arrive=(n=0)=>{if(turn!==latest)return;if(n<40&&(innerWidth!==pos.bounds.width||innerHeight!==pos.bounds.height))return requestAnimationFrame(()=>arrive(n+1));on.position?.(pos)}
  arrive()
}
window.mac={
  widget(name,value){
    if(name==='menu'){open=value;place()}
    if(name==='appearance'){look=value;place()}
  },
  async command(name,args={}){
    if(name==='launchAtLogin'){if(args.enabled!==undefined)login=args.enabled;return {available:true,enabled:login}}
    if(name==='options')Object.assign(status.options,args)
    if(name==='sync'){
      await wait(1400)
      if(status.cloud)status.cloud.error=''
    }
    if(name==='google'){await wait(900);status.cloud=cloud;tell({linked:true})}
    if(name==='places')return Object.entries(folders).map(([id,[name]])=>({id,name,source:status.sources.find(s=>s.place===id)?.id||null}))
    if(name==='look'){const files=inFolder(args.id);return {id:args.id,name:folders[args.id][0],count:files.length,fresh:files.filter(x=>x.modified>Date.now()-7*864e5).length,files}}
    if(name==='watch'){
      const id=args.id||'dropped'
      if(!args.id){folders.dropped=[args.folder.name,[]];tell({watched:args.folder.name})}
      status.sources.push({id:'s'+Date.now(),kind:'Folder',place:id,label:folders[id][0],mode:'papers',paused:false,total:0,pending:0})
    }
    if(name==='sourceAdd')status.sources.push({id:'s'+Date.now(),kind:args.kind,label:args.kind==='Folder'?'Projects':'Notes',mode:args.mode,paused:false,total:0,pending:0})
    if(name==='sourceChange')status.sources.find(s=>s.id===args.id).mode=args.mode
    if(name==='keep'){
      if(live)return {...copy(),added:args.ids.length,skipped:0,...await beyond('keep',{names:args.ids.map(x=>x.split('/').at(-1))}),...{items:status.items}}
      for(const id of args.ids)status.items.push({...kept(0,id.split('/').at(-1)),size:48001})
      return {...copy(),added:args.ids.length,skipped:0}
    }
    if(name==='keepText'){
      const file=new File([args.body],args.name,{type:'text/plain'})
      return window.mac.command('add',{files:[file]})
    }
    if(name==='agentOptions')Object.assign(agents,args)
    if(name==='ask'){
      if(script.ask)return script.ask(args)
      return new Promise(ok=>{answers.set(args.id,ok);tell({ask:args})})
    }
    if(name==='agentCancel')tell({cancel:true})
    if(name==='agentForget'){script.end?.(null);tell({forget:true})}
    if(name.startsWith('agent'))return structuredClone(agents)
    if(name==='peek'){
      if(args.id.startsWith('place:'))return sight(args.id.split('/').at(-1))
      const item=status.items.find(x=>x.id===args.id)
      if(item?.text)return {text:item.text}
      if(given||!item){const found=await beyond('peek',{id:args.id});if(found?.image||found?.text)return found}
      return item?sight(item.name,item):{}
    }
    if(name==='mkdir')status.items.push({id:crypto.randomUUID(),folder:true,name:args.name,parent:args.parent||''})
    if(name==='add'&&live){
      const done=await beyond('add',{files:args.files})
      return {...copy(),...done,items:status.items}
    }
    if(name==='share'&&live){
      const done=await beyond('share',{url:args.url,note:args.note})
      if(done.error)return done
      return {...copy(),...done,items:status.items}
    }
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
const part=(type,props,key=type)=>({type,props,key,partial:false}),said=(...ui)=>({ui,text:ui[0].props.text||ui[0].props.name||'',files:0})
const own=name=>{const x=status.items.find(x=>x.name.startsWith(name));return x&&{id:x.id,name:x.name,url:x.url,source:x.source,kind:x.url?'Link':category(x.name)}}
const due=()=>said(part('Figure',{label:'Reply by',value:'February 10',note:'Keeps the current rate'}),part('Items',{items:[own('Lease renewal')].filter(Boolean)}))
const letter='Hi Dana,\n\nThank you for the renewal. I would like to stay at the current rate and am happy to sign for another year.\n\nCould you send the final copy this week?\n\nMaya'
async function say(text,answer,partial){
  script.ask=({id})=>{
    script.id=id
    if(partial)setTimeout(()=>on.answer({id,ui:partial}),60)
    return answer||new Promise(ok=>{script.end=ok})
  }
  $('promptText').value=text
  $('promptText').dispatchEvent(new Event('input'))
  $('composer').requestSubmit()
  await wait(180)
  delete script.ask
}
function drop(files){
  const b=$('squirrel').getBoundingClientRect(),dataTransfer=new DataTransfer()
  for(const [name,type,body] of files)dataTransfer.items.add(new File([body||name+Math.random()],name,{type}))
  for(const type of ['dragenter','dragover','drop'])$('squirrel').dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,dataTransfer,clientX:b.left+b.width*.41,clientY:b.top+b.height*.5}))
}
const talkOn=()=>click('promptToggle')
const pages={
  idle(){},board:()=>{},
  add:()=>click('add'),more:()=>click('more'),
  brief:()=>click('readBrief'),settings:()=>{click('more');click('settings')},
  drive:()=>{pages.settings();click('prefsStorage')},account:()=>{pages.drive();click('manage')},
  appearance:()=>{pages.settings();click('openAppearance')},character:()=>{pages.settings();click('openCharacter')},
  schedule:()=>{pages.settings();click('openSchedule')},agents:()=>{pages.settings();click('openAgents')},
  sources:()=>click('quickSources'),
  source:()=>{click('quickSources');document.querySelector('.connection').click()},
  async place(){click('add');await wait(40);document.querySelector('[data-place=downloads]').click();await wait(60)},
  async connect(){click('add');await wait(40);document.querySelector('#places .spot:last-child').click()},
  async token(){click('add');await wait(40);document.querySelector('#services .spot').click()},
  folder:()=>click('folder'),
  empty(){status.items=[];on.update(copy())},
  repair(){status.cloud.error='The upload stopped.';on.update(copy())},
  async talk(){
    talkOn()
    await say('What needs an answer this week?',due())
    await say('Draft the reply',said(part('Ask',{question:'Which tone?',options:['Short and friendly','Formal','Ask for a lower rate']})))
  },
  async due(){talkOn();await say('What needs an answer this week?',due())},
  async draft(){talkOn();await say('Short and friendly',said(part('Draft',{name:'Lease reply.md',body:letter,kept:true}),part('Steps',{items:['Read it once','Send it to Dana','Add March 1 to the calendar']})))},
  async parts(){
    talkOn()
    await say('What did the trip cost, and what is next?',said(part('Bars',{rows:[{label:'Hotel',value:412,shown:'$412'},{label:'Food',value:96,shown:'$96'},{label:'Train',value:58,shown:'$58'}]}),
      part('Days',{rows:[{day:dayOf(back(-3)),text:'Send the receipts'},{day:dayOf(back(-18)),text:'Demo night, doors at six'}]})))
  },
  loose(){
    Object.assign(status,{cloud:null,items:[...fresh(),{...kept(0,'Poster final.png'),parent:''},{...kept(0,'Packing list.txt'),parent:''}]})
    on.update(copy())
  },
  local(){pages.loose();pages.drive()},
  async peek(){
    await pages.due()
    document.querySelector('.turn .thing').click()
  },
  async failed(){
    talkOn()
    await say('What needs an answer this week?',new Promise(ok=>setTimeout(()=>ok(null),120)),due().ui.slice(0,1))
    await say('Draft the reply',{error:'The answer did not arrive. Try again.'})
  },
  async news(){
    talkOn()
    let arrive
    await say('What needs an answer this week?',new Promise(ok=>{arrive=ok}))
    dispatchEvent(new Event('blur'))
    await wait(60)
    arrive({...due(),text:'Reply by February 10'})
    await wait(60)
  },
  async waiting(){talkOn();await say('What needs an answer this week?')},
  async away(){await pages.waiting();dispatchEvent(new Event('blur'))},
  async thinking(){talkOn();await say('What needs an answer this week?',null,due().ui.slice(0,1))}
}
const names={home:'board',preferences:'settings',behavior:'character',connections:'sources',connection:'source',sourceForm:'connect',adding:'add',make:'folder'}
function now(){
  if($('box').hidden)return 'news' in $('prompt').dataset?'news':$('prompt').classList.contains('live')?'away':'idle'
  if(!$('moreMenu').hidden)return 'more'
  const page=[...document.querySelectorAll('[data-page]')].find(el=>!el.hidden)?.id
  if(page==='answer'){
    const last=document.querySelector('.turn:last-child')
    if(last?.matches('.failed'))return 'failed'
    if(last?.matches('[aria-busy]'))return last.querySelector('.part')?'thinking':'waiting'
    if(last?.querySelector('.peek:not([hidden])'))return 'peek'
    return last?.querySelector('.draft')?'draft':last?.querySelector('.bars')?'parts':last?.querySelector('.ask')?'talk':'due'
  }
  if(page==='home'&&!status.items.length)return 'empty'
  if(!status.cloud&&page==='home')return 'loose'
  if(!status.cloud&&page==='drive')return 'local'
  if(page==='sourceForm'&&!$('sourceToken').hidden)return 'token'
  return page==='home'&&!$('repair').hidden?'repair':names[page]||page
}
async function go(screen){
  delete script.ask
  click('endTalk')
  $('notice').hidden=true
  if(!$('box').hidden)click('close')
  if(!status.sources.length)status.sources=sources()
  if(!status.items.length||!status.cloud){status.items=fresh();status.cloud=cloud;on.update(copy())}
  if(status.cloud.error){status.cloud.error='';on.update(copy())}
  if(!['idle','talk','due','draft','parts','waiting','away','thinking','peek','failed','news'].includes(screen))click('squirrel')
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
    const {id}=script,[figure,items]=due().ui,value=figure.props.value
    for(let n=2;n<=value.length;n+=2){on.answer({id,ui:[{...figure,props:{...figure.props,value:value.slice(0,n),note:''},partial:true}]});await wait(60)}
    on.answer({id,ui:[figure]});await wait(260);on.answer({id,ui:[figure,items]})
  },
  async idle(){
    if($('box').hidden)click('squirrel')
    pages.character()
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
// Out of sight, nothing is drawn. It goes on from where it was.
const frame=window.requestAnimationFrame.bind(window),held=new Map()
let resting=false,heldId=0
window.requestAnimationFrame=run=>{
  if(!resting)return frame(run)
  held.set(--heldId,run)
  return heldId
}
const unframe=window.cancelAnimationFrame.bind(window)
window.cancelAnimationFrame=id=>id<0?held.delete(id):unframe(id)
function rest(value){
  resting=value
  if(!value){for(const run of held.values())frame(run);held.clear()}
}

const entryOf=DataTransferItem.prototype.webkitGetAsEntry
addEventListener('message',async({data,source})=>{
  if(source!==parent||!data?.dida)return
  if('rest' in data)rest(data.rest)
  if(data.parts){parts=data.parts;last=''}
  if(data.go){await go(data.go);last=''}
  if(data.play)plays[data.play]?.()
  if(data.show)document.querySelector(data.show)?.scrollIntoView({block:'nearest'})
  if(data.part)on.answer(data.part)
  if(data.items){
    given=data.items
    live=!!data.live
    if(data.drive!==undefined)status.cloud=data.drive?cloud:null
    status.items=fresh()
    on.update?.(copy())
  }
  if(data.reply){asks.get(data.n)?.(data.reply);asks.delete(data.n)}
  if(data.over||data.drop){
    const [x,y]=data.over||data.drop,dataTransfer=new DataTransfer()
    for(const file of data.files||[])dataTransfer.items.add(file)
    if(data.link)dataTransfer.setData('text/uri-list',data.link)
    if(data.folder){
      const folder=new File([],data.folder)
      dataTransfer.items.add(folder)
      // Only the system can put a real folder in a drag.
      DataTransferItem.prototype.webkitGetAsEntry=()=>({isDirectory:true})
      setTimeout(()=>{DataTransferItem.prototype.webkitGetAsEntry=entryOf})
    }
    const at=document.elementFromPoint(x,y)||document.body
    at.dispatchEvent(new DragEvent(data.over?'dragover':'drop',{bubbles:true,cancelable:true,dataTransfer,clientX:x,clientY:y}))
  }
  if(data.leave)dispatchEvent(new Event('dragend'))
  if(data.answer){
    for(const x of live?[]:data.answer.made||[])status.items.push({...kept(0,x.name),...x,remoteId:'',syncedDigest:''})
    answers.get(data.id)?.(data.answer.none?null:data.answer);answers.delete(data.id)
    on.update?.(copy())
  }
})
addEventListener('DOMContentLoaded',()=>setTimeout(()=>{place();look_();tell({ready:true})},60))
window.didaArchive=()=>status.items
