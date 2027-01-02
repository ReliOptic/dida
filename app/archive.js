import {category,count,join} from './files.js'

const pad=n=>String(n).padStart(2,'0')
export function dayOf(date=new Date()){
  return [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-')
}

export function validDay(day){
  if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false
  const d=new Date(day+'T12:00:00Z')
  return Number.isFinite(+d)&&d.toISOString().startsWith(day)
}

// Records saved up to 0.6 beta 6 carry the earlier names.
const earlier={'사진':'Photos','파일':'Files','노트와 링크':'Notes and links'}
export const groupOf=x=>earlier[x.group]||x.group||fileGroup(x.name,x.source)
export function fileGroup(name,source){
  if(['Obsidian','Notion','Slack','Link','링크'].includes(source)||/\.md$/i.test(name))return 'Notes and links'
  return category(name)==='Images'?'Photos':'Files'
}

export function recordInfo(name,photoDay,source='Mac',now=new Date()){
  const group=fileGroup(name,source)
  const day=group==='Photos'&&validDay(photoDay)?photoDay:dayOf(now)
  return {day,group,source,collectedAt:now.toISOString()}
}

// Legacy records only have a modification time. Use it for the retrospective
// view without modifying the original files or re-filing their folders.
export function savedDay(item){
  return item.day||(item.modified?dayOf(new Date(item.modified)):null)
}

export function dayPath(day){
  if(!validDay(day))throw Error('Check the date.')
  return day.replaceAll('-','/')
}

export async function ensurePath(items,path,mkdir){
  let parent=''
  for(const name of path.split('/')){
    const item=items.find(row=>row.parent===parent&&row.name===name)
    if(!item)await mkdir(parent,name)
    else if(!item.folder)throw Error('A file has the same name as a folder Dida needs.')
    parent=join(parent,name)
  }
  return parent
}

export function datedPath(info){
  return join(dayPath(info.day),info.group)
}

export function linkInfo(raw){
  let link
  try{link=new URL(raw.trim())}catch{throw Error('Enter a link.')}
  if(link.username||link.password||link.href.length>4096)throw Error('Check the link.')
  if(link.protocol==='obsidian:'&&link.hostname==='open'&&link.searchParams.has('file')){
    return {url:link.href,source:'Obsidian',title:link.searchParams.get('file').split('/').at(-1)}
  }
  if(link.protocol!=='https:')throw Error('Dida keeps https and Obsidian links.')
  const host=link.hostname
  let source='Link'
  if(/(^|\.)notion\.(so|site|com)$/.test(host))source='Notion'
  if(/(^|\.)slack\.com$/.test(host))source='Slack'
  return {url:link.href,source,title:source==='Link'?host:source+' · '+host.split('.')[0]}
}

export function safeName(title){
  return title.replace(/[\\/:*?"<>|\x00-\x1f]/g,' ').trim().replace(/^\.+/,'').slice(0,68).trim()||'Note'
}

export function sharedNote({url,title='',note=''}){
  const info=linkInfo(url)
  const heading=safeName(title.trim()||info.title)
  const content=['# '+heading,'',note.trim().slice(0,50000),'','Source · <'+info.url+'>',''].join('\n')
  return {name:heading+'.md',source:info.source,url:info.url,content,excerpt:note.trim().replace(/\s+/g,' ').slice(0,140)}
}

const nouns={Photos:'photo',Files:'file','Notes and links':'link'}
export function briefFor(items,day,cloud=false){
  const rows=items.filter(x=>!x.folder&&!x.report&&savedDay(x)===day)
  const entries=rows.filter(x=>!cloud||x.remoteId).sort((a,b)=>
    String(a.collectedAt||'').localeCompare(String(b.collectedAt||''))||a.name.localeCompare(b.name,'en'))
  const sections=['Photos','Files','Notes and links'].map(group=>({
    group,items:entries.filter(x=>groupOf(x)===group)
  })).filter(s=>s.items.length)
  const summary=sections.map(s=>count(s.items.length,nouns[s.group])).join(', ')
  return {day,entries,sections,summary,pending:rows.length-entries.length}
}

function escapeText(text){
  return text.replace(/[\r\n]/g,' ').replace(/[\\[\]<>*_]/g,'\\$&')
}

export function markdown(brief){
  const lines=['# '+brief.day+' · Daily brief','',brief.summary,'']
  for(const section of brief.sections){
    lines.push('## '+section.group,'')
    for(const item of section.items){
      const title=escapeText(item.name)
      const target=item.remoteId?'https://drive.google.com/open?id='+encodeURIComponent(item.remoteId):
        encodeURI('../../../'+join(item.parent,item.name)).replaceAll('#','%23').replaceAll('?','%3F')
      const origin=item.url?' · [Source](<'+item.url+'>)':''
      lines.push('- ['+title+'](<'+target+'>) · '+escapeText(item.source||'Dida')+origin)
    }
    lines.push('')
  }
  return lines.join('\n')
}

// daily-brief.json is the contract with the iPhone widget and with Tiffin.
// counts describes the day's collection (photos, files, links). kind says
// where an item opens. Items without an address other devices can open are
// counted but not listed.
const kinds=['tiffin','drive','obsidian','notion','slack','local']
const totals=['photos','files','links']
const briefText={type:'string',pattern:'\\S'}
const briefItem={
  type:'object',
  required:['id','title','kind','excerpt','platformLabel','launchUrl'],
  properties:{
    id:briefText,title:briefText,kind:{enum:kinds},excerpt:{type:'string'},platformLabel:briefText,
    launchUrl:{type:'string',format:'uri',maxLength:4096,pattern:'^(https://|obsidian://open\\?)'}
  }
}
export const dailyBriefSchema={
  $schema:'https://json-schema.org/draft/2020-12/schema',
  $id:'daily-brief.json',
  type:'object',
  required:['day','updatedAt','summary','counts','items'],
  properties:{
    day:{type:'string',format:'date'},updatedAt:{type:'string',format:'date-time'},
    summary:{type:'string'},
    counts:{type:'object',required:totals,additionalProperties:{type:'integer',minimum:0}},
    items:{type:'array',items:briefItem}
  }
}

const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const required=(v,schema)=>record(v)&&schema.required.every(k=>Object.hasOwn(v,k))
const timestamp=/^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/
function launchable(raw){
  if(!/^(https:\/\/[^/?#]|obsidian:\/\/open\?)/.test(raw)||/[\s\\\x00-\x1f\x7f]/.test(raw))return false
  try{
    const {source}=linkInfo(raw)
    return source!=='Obsidian'||!!new URL(raw).searchParams.get('file')
  }catch{return false}
}

export function validateDailyBrief(value){
  if(!required(value,dailyBriefSchema))return false
  const {day,updatedAt,summary,counts,items}=value
  if(!validDay(day)||typeof updatedAt!=='string'||!timestamp.test(updatedAt)||
     !validDay(updatedAt.slice(0,10))||!Number.isFinite(Date.parse(updatedAt))||
     typeof summary!=='string'||!record(counts)||!Array.isArray(items))return false
  const ids=new Set()
  for(const item of items){
    if(!required(item,briefItem)||briefItem.required.some(k=>typeof item[k]!=='string'||
      (k!=='excerpt'&&!item[k].trim())))return false
    if(ids.has(item.id)||!launchable(item.launchUrl)||!kinds.includes(item.kind))return false
    ids.add(item.id)
  }
  return totals.every(k=>Object.hasOwn(counts,k))&&
    Object.entries(counts).every(([k,n])=>k.trim()&&Number.isInteger(n)&&n>=0)
}

export function parseDailyBrief(json){
  const value=typeof json==='string'?JSON.parse(json):json
  if(!validateDailyBrief(value))throw new TypeError('Invalid daily-brief.json')
  return value
}

function offset(date){
  const local=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,-5)
  const shift=-date.getTimezoneOffset(),size=Math.abs(shift)
  return local+(shift<0?'-':'+')+pad(Math.floor(size/60))+':'+pad(size%60)
}

// notes holds wording from a connected agent. It never supplies an address.
export function dailyBrief({day,entries,sections},notes={},now=new Date()){
  const size=group=>sections.find(s=>s.group===group)?.items.length||0
  const counts={photos:size('Photos'),files:size('Files'),links:size('Notes and links')}
  const items=[]
  for(const entry of entries){
    const launchUrl=entry.url||(entry.remoteId?'https://drive.google.com/open?id='+encodeURIComponent(entry.remoteId):'')
    if(!launchable(launchUrl))continue
    let kind='drive',platformLabel='Google Drive'
    if(entry.url){
      const {source}=linkInfo(entry.url),host=source==='Obsidian'?'':new URL(entry.url).hostname
      kind=/(^|\.)tiffin\.club$/.test(host)?'tiffin':{Obsidian:'obsidian',Notion:'notion',Slack:'slack'}[source]||'local'
      platformLabel=kind==='local'?host.replace(/^www\./,''):{tiffin:'Tiffin'}[kind]||source
    }
    items.push({id:entry.digest||entry.id,title:entry.url?entry.name.replace(/\.md$/i,''):entry.name,kind,
      excerpt:notes.excerpts?.[entry.digest||entry.id]||entry.excerpt||'',platformLabel,launchUrl})
  }
  const summary=notes.summary||totals.filter(k=>counts[k]).map(k=>count(counts[k],k.slice(0,-1))).join(', ')
  return {day,updatedAt:offset(now),summary,counts,items}
}
