// One archive for both devices: what Dida files on the Mac shows up on the iPhone.
import {useSyncExternalStore} from 'react'
import {prepareBatch} from 'product/prepare.js'
import {briefFor,dailyBrief,datedPath,dayOf,fileGroup,linkInfo,savedDay,validateDailyBrief} from 'product/archive.js'
import {category,nextName} from 'product/files.js'
import {peek} from './peek'
import {decisions} from './data'

const listeners=new Set()
export let state={
  items:[],linked:true,allowed:true,condition:'ready',scope:'next',last:null,
  settings:{wifi:false,keep:'30',every:'hour',ready:true,failed:true,nudge:true,at:'21:00',show:'both',look:'forest',agents:{claude:true},sources:{downloads:true},collect:{photos:true,shots:true},calendars:{personal:true,work:true},planShared:true,haptics:true},
  calendar:true,marks:{},ran:{night:'9:00 PM'},browsers:[{id:'muse',name:'Muse',at:'Now'}],
  choices:Object.fromEntries(decisions.map(d=>[d.id,0]))
}
try{Object.assign(state.choices,JSON.parse(localStorage.getItem('dida-spec'))||{})}catch{}
export function set(next){
  state={...state,...(typeof next==='function'?next(state):next)}
  for(const run of listeners)run()
}
export const useStore=()=>useSyncExternalStore(f=>(listeners.add(f),()=>listeners.delete(f)),()=>state)
export const setting=(key,value)=>set(s=>({settings:{...s.settings,[key]:value}}))
export function choose(id,index){
  set(s=>({choices:{...s.choices,[id]:index}}))
  try{localStorage.setItem('dida-spec',JSON.stringify(state.choices))}catch{}
}

export const online=()=>state.linked&&state.condition!=='offline'&&state.condition!=='error'
export const waiting=items=>items.filter(x=>!x.remoteId).length
export const today=()=>dayOf()
export function shift(day,by){
  const d=new Date(day+'T12:00:00')
  d.setDate(d.getDate()+by)
  return dayOf(d)
}
export const briefOn=(items,day)=>briefFor(items,day)
export function jsonOn(items,day){
  const value=dailyBrief(briefFor(items,day,true))
  return {value,valid:validateDailyBrief(value)}
}
export const when=(day,options={weekday:'long',month:'long',day:'numeric'})=>new Date(day+'T12:00:00').toLocaleDateString('en-US',options)
export const dayName=day=>day===today()?'Today':day===shift(today(),-1)?'Yesterday':day===shift(today(),1)?'Tomorrow':when(day,{weekday:'long'})

// Medium.init in ios/Dida/Previews.swift. These are the cards the iPhone draws today.
export function medium(item){
  const ext=item.name.includes('.')?item.name.split('.').at(-1).toLowerCase():''
  if('jpg jpeg png heic heif gif webp'.split(' ').includes(ext))return 'photo'
  if('mov mp4 m4v'.split(' ').includes(ext))return 'video'
  if(!item.url)return 'document'
  return ['Obsidian','Notion','Slack'].includes(item.source)?'note':'link'
}
// What the proposal adds: a card for what is inside the file.
export function cardFor(item,scope=state.scope){
  const base=medium(item),look=item.peek?.look
  if(scope==='now'||base!=='document')return base
  return {picture:'photo',film:'video',wave:'audio',grid:'table',code:'code',box:'archive',slide:'slides',text:'text'}[look]||{Images:'photo',Videos:'video',Audio:'audio'}[category(item.name)]||'document'
}

let busy=false
async function upload(){
  if(busy)return
  busy=true
  for(;;){
    await new Promise(ok=>setTimeout(ok,1300))
    const next=online()&&state.items.find(x=>!x.remoteId)
    if(!next)break
    set(s=>({items:s.items.map(x=>x.id===next.id?{...x,remoteId:'sample-'+x.id}:x)}))
  }
  busy=false
}
export const resume=()=>{if(online()&&waiting(state.items))upload()}

// The same steps as the Mac app: date, group, fingerprint, then a name that is free.
export async function add(files,share){
  const batch=await prepareBatch(files,true,{source:'Mac',...share})
  const saved=[]
  let items=[...state.items],skipped=0
  for(const [i,file] of files.entries()){
    const info=batch[i]
    if(items.some(x=>x.digest===info.digest)){skipped++;continue}
    const parent=datedPath(info)
    let k=0
    while(items.some(x=>x.parent===parent&&x.name===nextName(file.name,k)))k++
    const item={...info,id:crypto.randomUUID(),name:nextName(file.name,k),parent,size:file.size,type:file.type,
      excerpt:share?.excerpt||'',peek:info.url?{look:'site'}:await peek(file)}
    items.push(item);saved.push(item)
  }
  set({items})
  upload()
  return {saved,skipped,batch}
}

// Sample days, in the shape the iPhone's review data has.
const names={
  Photos:[['Dolores Park.jpg','dolores-park'],['Twin Peaks at dusk.jpg','twin-peaks'],['Fog on the bridge.jpg','bridge-fog'],['Lands End.jpg','lands-end'],['Ocean Beach at six.jpg','ocean-beach']],
  Files:['Lease renewal.pdf','Trip budget.xlsx','Demo night.key','Receipts.pdf','Poster draft.fig'],
  Links:[['Ferry Building hours','https://www.ferrybuildingmarketplace.com/'],['Reading list','obsidian://open?vault=Notes&file=Reading%20list'],['Launch notes','https://didahq.notion.site/Launch-notes']]
}
const shape={'dolores-park':4/3,'twin-peaks':4/3,'bridge-fog':3/4,'lands-end':3/4,'ocean-beach':4/3,coffee:3/4}
const says={'Ferry Building hours':'Open daily from seven, farmers market on Saturday','Reading list':'Three essays on personal archives, and the one about folders by day.','Launch notes':'Ship on a Tuesday. Keep the first screen quiet, and show what was saved before asking for anything.'}
function past(day,name,extra={}){
  const id=day+name,source=extra.url?linkInfo(extra.url).source:'Mac',group=extra.url?'Notes and links':fileGroup(name,source)
  return {id,name,day,group,source,digest:id,remoteId:'sample-'+id,collectedAt:day+'T18:00:00.000Z',parent:datedPath({day,group}),size:184000+name.length*9173,excerpt:'',peek:{look:extra.url?'site':'none'},...extra}
}
const inside={
  'Meetup agenda.pdf':{look:'text',lines:['Meetup agenda','Saturday, 2 PM, Dolores Park','1. Welcome and introductions','2. What we saved this week','3. Three short demos','4. Questions and next dates']},
  'Lease renewal.pdf':{look:'text',lines:['Lease renewal','Unit 4, Guerrero Street','Twelve months from March 1 at the current rate. Month to month adds six percent.','Reply by February 10.']},
  'Trip budget.xlsx':{look:'grid',rows:[['Portland','USD'],['Hotel','412'],['Food','96'],['Train','78'],['Museum','25'],['Total','611']]},
  'Demo night.key':{look:'slide',title:'Demo night',line:'Ten slides, six minutes',pages:10},
  'Receipts.pdf':{look:'text',lines:['Receipts','Andytown Coffee  $7.50','Green Apple Books  $31.20','Muni pass  $86.00']},
  'Poster draft.fig':{look:'slide',title:'Spring meetup',line:'Poster, second draft',pages:1}
}
for(const k in inside)inside[k]={peek:inside[k]}
const pic=key=>({peek:{look:'picture',image:'./media/'+key+'.jpg',ratio:shape[key]}})
export function seed(){
  const t=today(),items=[
    past(t,'Coffee at Andytown.jpg',pic('coffee')),
    past(t,'Meetup agenda.pdf',inside['Meetup agenda.pdf']),
    past(t,'Reading list',{url:'obsidian://open?vault=Notes&file=Reading%20list%202',excerpt:'Three essays on personal archives, and the one about folders by day.'})
  ]
  for(const [back,total] of [[1,2],[3,6],[4,1],[6,9],[7,2],[9,4],[12,1],[16,3],[21,5],[30,2],[41,4]]){
    const day=shift(t,-back)
    for(let i=0;i<total;i++){
      const k=i+back
      if(i%3===0){const [n,key]=names.Photos[k%5];items.push(past(day,i>2?n.replace('.',' '+(i/3+1)+'.'):n,pic(key)))}
      else if(i%3===1)items.push(past(day,i>2?names.Files[k%5].replace('.',' '+Math.ceil(i/3)+'.'):names.Files[k%5],inside[names.Files[k%5]]))
      else{const [n,url]=names.Links[k%3];items.push(past(day,i>3?n+' '+Math.ceil(i/3):n,{url:url+(url.includes('?')?'&':'?')+'n='+k,excerpt:says[n]}))}
    }
  }
  const mix=shift(t,-5)
  items.push(past(mix,'Twin Peaks at dusk.jpg',pic('twin-peaks')),past(mix,'Lease renewal.pdf',inside['Lease renewal.pdf']),past(mix,'Ferry Building hours',{url:'https://www.ferrybuildingmarketplace.com/?m=1'}),
    past(mix,'Reading list',{url:'obsidian://open?vault=Notes&file=Reading%20list%205',excerpt:'Three essays on personal archives, and the one about folders by day.'}),past(mix,'Ocean Beach.mov',{peek:{look:'film',image:'./media/ocean-beach.jpg',seconds:14}}))
  set({items})
}
export const active=items=>items.filter(x=>!x.folder&&savedDay(x))
seed()

export function agenda(){
  const line=decisions.map((d,i)=>{
    const pick=state.choices[d.id]
    return (i+1)+'. **'+d.ask+'**\n   - 정한 안: '+d.options[pick]+(pick===0?' (시제품 기본안)':'')+'\n   - 다른 안: '+d.options.filter((_,k)=>k!==pick).join(' / ')+'\n   - 근거: '+d.why
  })
  return '# Dida 스펙 세션 안건\n\n'+line.join('\n')+'\n'
}
