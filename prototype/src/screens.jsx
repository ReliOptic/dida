import {useEffect,useMemo,useRef,useState} from 'react'
import {Check,ChevronDown,ChevronLeft,ChevronRight,CloudCheck,CloudOff,CloudUpload,Ellipsis,File,HardDrive,Image as Picture,Link2,RefreshCw,Search,Settings,SlidersHorizontal} from 'lucide-react'
import {GlassActionButton,GlassButton,GlassTabs} from '@/components/liquid-glass'
import {GlassSearch} from '@/components/liquid-glass/glass-search'
import {GlassDropdownMenu,GlassDropdownMenuContent,GlassDropdownMenuItem,GlassDropdownMenuTrigger} from '@/components/liquid-glass/glass-dropdown-menu'
import {Checkbox} from '@/components/liquid-glass/controls/Checkbox'
import {groupOf} from 'product/archive.js'
import {active,add,briefOn,dayName,resume,set,shift,today,useStore,waiting,when} from './store'
import {phone,push} from './nav'
import {Card,host,Icon,symbolOf,typeOf} from './cards'
import {medium} from './store'
import {Round,Sheet} from './phone'
import {still} from './feel.js'

export function Squirrel({height=164,bump=0}){
  const [n,setN]=useState(0)
  return <button aria-label="Dida" onClick={()=>setN(n+1)} className="block shrink-0 rounded-3xl"><img key={n+':'+bump} src="./dida.png" alt="" draggable="false" className={n+bump?'hop':''} style={{height,transformOrigin:'50% 100%'}}/></button>
}
const Menu=()=>{
  const {scope,linked}=useStore()
  if(scope==='next')return <Round label="Settings" icon={Settings} onClick={()=>push('settings')}/>
  return <GlassDropdownMenu><GlassDropdownMenuTrigger aria-label="Menu" className="size-11 px-0"><Icon of={Ellipsis}/></GlassDropdownMenuTrigger><GlassDropdownMenuContent><GlassDropdownMenuItem>Photo and notification settings</GlassDropdownMenuItem>{linked&&<GlassDropdownMenuItem onClick={()=>set({linked:false})}>Disconnect Google Drive</GlassDropdownMenuItem>}</GlassDropdownMenuContent></GlassDropdownMenu>
}
function Stage({title,figure,unit,bump,children,ledge}){
  return <div className="scroll">
    <i data-part="bg" className="pointer-events-none absolute inset-x-0 top-0 h-[60px]"/>
    <div data-part="menu" className="absolute top-[56px] right-4 z-10"><Menu/></div>
    <div className="flex h-[224px] items-end justify-between pt-[54px] pl-1"><div className="pb-5">{title}<p data-part="count" className="num m-0 flex items-baseline gap-1.5"><b className="text-[56px] leading-[60px] font-medium tracking-[-.03em]">{figure}</b><span className="text-[20px]">{unit}</span></p></div><div data-part="pet" className="mr-8"><Squirrel bump={bump}/></div></div>
    <div data-part="ledge" className="group relative" style={{borderRadius:28}}>{ledge}</div>
    <div className="pt-3">{children}</div>
  </div>
}

// The line above the tab bar says where things are, and what to do when they are not.
export function Banner({day=today()}){
  const s=useStore(),left=waiting(s.items)
  const [icon,title,line,act]=!s.linked?[HardDrive,'Connect Google Drive','Make a folder your agents can read',()=>phone({cover:'connect'})]:
    s.condition==='error'?[RefreshCw,'Couldn’t reach Drive','Try again',()=>{set({condition:'ready'});resume()}]:
    s.condition==='offline'?[CloudOff,'Offline',left?left+' waiting for a connection':'Showing what’s kept on this iPhone']:
    s.condition==='loading'?[RefreshCw,'Dida/'+day.replaceAll('-','/'),'Syncing']:
    left?[CloudUpload,'Uploading '+left,'Dida/'+day.replaceAll('-','/')]:
    [CloudCheck,'Dida/'+day.replaceAll('-','/'),'Updated just now · Ready for your agents']
  const Tag=act?'button':'div'
  return <Tag data-part="banner" onClick={act} className="group num absolute inset-x-4 bottom-[100px] z-10 flex h-14 w-auto items-center gap-3 px-4 text-left" style={{borderRadius:28,width:'calc(100% - 32px)',boxShadow:'0 0 0 1px var(--edge),var(--shadow)'}}><Icon of={icon} className="text-pine"/><span className="min-w-0 flex-1" style={{border:0}}><b className="block truncate font-semibold">{title}</b><span className={'block truncate text-[12px] leading-4 '+(s.condition==='error'&&s.linked?'text-pine font-medium':'text-soft')}>{line}</span></span>{act&&<span style={{border:0}}><Icon of={ChevronRight} className="text-soft"/></span>}</Tag>
}

const roll=['dolores-park','twin-peaks','ocean-beach','bridge-fog']
export function Photos(){
  const s=useStore(),[saved,setSaved]=useState(0),chosen=s.chosen
  const none=s.condition==='empty',wait=s.condition==='loading'
  const pick=i=>set({chosen:chosen.includes(i)?chosen.filter(x=>x!==i):[...chosen,i]})
  async function save(){
    if(s.condition==='error'){await new Promise(ok=>setTimeout(ok,900));throw Error('Drive')}
    const files=await Promise.all(chosen.map(async i=>new File([await (await fetch('./media/'+roll[i]+'.jpg')).arrayBuffer()],'IMG_21'+(40+i)+'.jpg',{type:'image/jpeg'})))
    const [done]=await Promise.all([add(files),new Promise(ok=>setTimeout(ok,900))])
    setSaved(n=>n+done.saved.length)
  }
  const n=none?0:chosen.length
  return <>
    <Stage bump={saved} title={<h2 className="text-[20px] leading-7 font-semibold">Today</h2>} figure={none?0:roll.length} unit="photos" ledge={<div className="flex h-14 items-center justify-between px-4"><span className="num font-medium">{when(today(),{weekday:'long',month:'short',day:'numeric'})}</span>{!none&&<button data-part="all" className="h-11 border-0! px-2 font-semibold text-pine" onClick={()=>set({chosen:chosen.length===roll.length?[]:roll.map((_,i)=>i)})}>{chosen.length===roll.length?'Deselect all':'Select all'}</button>}</div>}>
      {none?<Empty line="Photos you take today appear here"/>:<div className="grid grid-cols-2 gap-3">{roll.map((name,i)=>wait?<div key={i} className="ghost aspect-[3/4]"/>:<button key={name} aria-pressed={chosen.includes(i)} aria-label={'Photo '+(i+1)} onClick={()=>pick(i)} className="card aspect-[3/4]"><img src={'./media/'+name+'.jpg'} alt="" draggable="false" className="size-full object-cover"/><span className={'absolute right-3 bottom-3 grid size-7 place-items-center rounded-full '+(chosen.includes(i)?'bg-action text-white':'bg-black/20 ring-2 ring-white')}>{chosen.includes(i)&&<Icon of={Check} size={16}/>}</span></button>)}</div>}
    </Stage>
    {s.condition==='status'&&<div data-part="status" className="absolute bottom-[168px] left-1/2 z-10 -translate-x-1/2 rounded-full bg-surface/90 px-4 py-3 text-[13px] leading-[18px] font-medium whitespace-nowrap shadow-sm">2 saved · 1 already in Drive</div>}
    {s.linked&&n>0&&!wait?<div data-part="save" className="absolute inset-x-4 bottom-[100px] z-10 flex justify-center"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" onAction={save} resetKey={chosen.join()} pendingLabel="Saving" successLabel="Saved" errorLabel="Couldn’t save" resetAfter={1800}>{n===1?'Save 1 photo':'Save '+n+' photos'}</GlassActionButton></div>:<Banner/>}
  </>
}

const Empty=({line,act,label})=><div data-part="empty" className="flex flex-col items-center gap-4 pt-16 text-center"><p className="m-0 max-w-[240px] text-[17px] leading-6 text-soft">{line}</p>{act&&<GlassButton onClick={act}>{label}</GlassButton>}</div>

// Days run left to right and end today. A dot grows with what the day holds.
function DayStrip({counts}){
  const s=useStore(),strip=useRef(),days=useMemo(()=>Array.from({length:60},(_,i)=>shift(today(),i-59)),[])
  const place=useRef(true)
  useEffect(()=>{
    const el=strip.current,cell=el.querySelector('[aria-pressed=true]')
    if(cell)el.scrollTo({left:cell.offsetLeft-el.clientWidth/2+24,behavior:place.current?'instant':'smooth'})
    place.current=false
  },[s.day])
  return <div ref={strip} data-part="strip" className={'strip '+(s.condition==='loading'?'ghost':'')} style={{borderRadius:28}}>{days.map(d=>{
    const n=counts[d]||0,on=d===s.day,size=n===0?4:n<3?5:n<6?7:9
    return <button key={d} aria-pressed={on} aria-label={when(d)+', '+(n===1?'1 item':n+' items')} onClick={()=>set({day:d})} className={'flex h-[60px] w-11 shrink-0 flex-col items-center justify-center rounded-[20px] border-0! transition-colors duration-150 '+(on?'bg-action text-white':d===today()?'text-pine':'')} style={{scrollSnapAlign:'center'}}>
      <span className="text-[11px] leading-[13px] font-medium opacity-80">{when(d,{weekday:'narrow'})}</span><span className={'num text-[17px] leading-[22px] '+(on||d===today()?'font-semibold':'')}>{+d.slice(8)}</span><span className="grid h-2.5 place-items-center"><i className={'block rounded-full '+(on?'bg-white':n?'bg-pine':'bg-ink/20')} style={{width:size,height:size}}/></span>
    </button>})}</div>
}
const rank=['photo','video','document','link','note']
export function Brief({open,shown}){
  const s=useStore(),wait=s.condition==='loading'
  const list=active(s.items),counts={}
  for(const x of list)counts[x.day]=(counts[x.day]||0)+1
  const empty=s.condition==='empty'||s.condition==='earlier',items=empty?[]:briefOn(s.items,s.day).entries.toSorted((a,b)=>rank.indexOf(medium(a))-rank.indexOf(medium(b)))
  const rows=[],rest=[...items]
  if(rest.length%2)rows.push([rest.shift()])
  while(rest.length)rows.push(rest.splice(0,2))
  return <>
    <Stage bump={list.length-(Brief.base??=list.length)} title={<button data-part="day" onClick={()=>phone({sheet:'calendar'})} className="flex h-11 items-center gap-1 text-[20px] font-semibold">{dayName(s.day)}<Icon of={ChevronDown} size={16}/></button>} figure={items.length} unit={items.length===1?'item':'items'} ledge={<DayStrip counts={empty?{}:counts}/>}>
      <div key={s.day} className="fade flex flex-col gap-3">{wait?<><div className="ghost h-[188px]"/><div className="flex gap-3"><div className="ghost h-[180px] flex-1"/><div className="ghost h-[180px] flex-1"/></div></>:
        s.condition==='earlier'?<div data-part="earlier" className="group p-5"><b className="block text-[17px] leading-6 font-semibold">Files</b><p className="mt-2 mb-4">Lease renewal.pdf<br/>Trip budget.xlsx</p><b className="block text-[17px] leading-6 font-semibold">Notes and links</b><p className="mt-2 mb-0">Ferry Building hours</p></div>:
        items.length?rows.map(r=><div key={r[0].id} className="grid auto-cols-fr grid-flow-col gap-3">{r.map(x=><Card key={x.id} item={x} wide={r.length===1} onOpen={open} hidden={shown===x.id}/>)}</div>):
        <Empty line="Nothing saved yet" label={s.day===today()?'Pick today’s photos':'Go to today'} act={()=>s.day===today()?phone({tab:'photos'}):set({day:today()})}/>}</div>
    </Stage>
    <Banner day={s.day}/>
  </>
}

const kinds=[['all','All'],['Photos','Photos'],['Files','Files'],['Notes and links','Links']]
function useFound(){
  const {items,filter,settings,condition}=useStore()
  const since=filter.range==='week'?shift(today(),-7):filter.range==='month'?shift(today(),-30):''
  const kept=condition==='offline'?shift(today(),-settings.keep):''
  const list=condition==='empty'?[]:active(items).filter(x=>filter.sources.includes(x.source)&&x.day>=since).sort((a,b)=>b.day.localeCompare(a.day)||b.collectedAt.localeCompare(a.collectedAt))
  return {list:list.filter(x=>x.day>=kept),cut:kept&&list.some(x=>x.day<kept)?kept:null}
}
export function Library({open,shown}){
  const s=useStore(),{filter,phone:p}=s,{list,cut}=useFound()
  const rows=list.filter(x=>filter.kind==='all'||groupOf(x)===filter.kind),days=Map.groupBy(rows,x=>x.day)
  const narrowed=filter.sources.length<5||filter.range!=='any'
  const layers=[['Photos','Photos',Picture],['Files','Files',File],['Notes and links','Links',Link2]].map(([value,label,icon])=>({value,label,icon:<Icon of={icon}/>,items:list.filter(x=>groupOf(x)===value).map(x=>({value:x.id,label:x.name.replace(/\.md$/,''),description:dayName(x.day)===when(x.day,{weekday:'long'})?when(x.day,{month:'short',day:'numeric'}):dayName(x.day),keywords:[x.source,x.excerpt]}))}))
  return <>
    <div className="absolute inset-x-0 top-0 z-10 px-4 pt-[56px]">
      <div className="flex h-12 items-center gap-2"><h2 className="flex-1 pl-1 text-[28px] leading-8 font-semibold">{p.search?'Search':'Library'}</h2>{p.search?<button onClick={()=>phone({search:false})} className="h-11 px-2 font-semibold text-pine">Cancel</button>:<><Round label="Search" icon={Search} onClick={()=>phone({search:true})}/><Menu/></>}</div>
      {/* With reduced motion the kit makes room for its droplets but never lets them out, so they stay in. */}
      {p.search&&<div data-part="search"><GlassSearch arrive label="Search everything" placeholder="Name, source or day" layers={layers} layersAfter={still()?2e9:600} limit={8} empty="No matches" className="mt-4 w-full" onAction={hit=>{const item=s.items.find(x=>x.id===hit.value);phone({search:false});open(item)}}/></div>}
    </div>
    <div className="scroll" style={{paddingTop:120,maskImage:'linear-gradient(transparent 88px,#000 120px)'}}>
      <div className="flex items-center justify-between pb-2" style={{visibility:p.search?'hidden':undefined}}><GlassTabs aria-label="Type" options={kinds.map(([value,label])=>({value,label}))} value={filter.kind} onValueChange={kind=>set({filter:{...filter,kind}})}/><Round label={narrowed?'Filter, on':'Filter'} icon={SlidersHorizontal} onClick={()=>phone({sheet:'filter'})} {...(narrowed?{material:'tinted',className:'size-11 px-0 bg-action text-white'}:{})}/></div>
      {s.condition==='loading'?[0,1,2,3,4,5].map(i=><div key={i} className="ghost mt-3 h-[60px]"/>):!rows.length?<Empty line={narrowed||filter.kind!=='all'?'No matches':'Drop a file on your Mac to begin'} {...(narrowed||filter.kind!=='all'?{label:'Show everything',act:()=>set({filter:{kind:'all',range:'any',sources:['Mac','Obsidian','Notion','Slack','Link']}})}:{})}/>:
      [...days].map(([day,xs])=><section key={day}><h3 className="grouphead num">{dayName(day)}{day<shift(today(),-1)&&', '+when(day,{month:'short',day:'numeric'})}</h3><div className="group">{xs.map(x=><button key={x.id} className="row" onClick={()=>open(x)}>
        <span data-item={x.id} className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-well text-pine" style={{visibility:shown===x.id?'hidden':undefined}}>{x.peek?.image&&x.peek.look!=='paper'?<img src={x.peek.image} alt="" className="size-full object-cover"/>:<Icon of={symbolOf(x)}/>}</span>
        <span className="min-w-0 flex-1"><b className="block truncate font-medium">{x.name.replace(/\.md$/,x.url?'':'.md')}</b><span className="block truncate text-[13px] leading-[18px] text-soft">{x.url?(x.source==='Link'?host(x):x.source):typeOf(x)||'File'}{!x.remoteId&&' · Waiting'}</span></span>
      </button>)}</div></section>)}
      {cut&&<p className="hint num pt-4 text-center">Older than {when(cut,{month:'long',day:'numeric'})} needs a connection</p>}
    </div>
    {(s.condition==='error'||s.condition==='offline'||!s.linked)&&<Banner/>}
  </>
}

export function Filter(){
  const {filter}=useStore(),{list}=useFound(),n=list.filter(x=>filter.kind==='all'||groupOf(x)===filter.kind).length
  const toggle=k=>set({filter:{...filter,sources:filter.sources.includes(k)?filter.sources.filter(x=>x!==k):[...filter.sources,k]}})
  return <Sheet title="Filter">
    <h3 className="grouphead pt-0!">When</h3>
    <GlassTabs aria-label="When" options={[['any','Any time'],['week','7 days'],['month','30 days']].map(([value,label])=>({value,label}))} value={filter.range} onValueChange={range=>set({filter:{...filter,range}})}/>
    <h3 className="grouphead">From</h3>
    <div className="group">{[['Mac','Your Mac'],['Link','Web links'],['Obsidian','Obsidian'],['Notion','Notion'],['Slack','Slack']].map(([k,label])=><div key={k} className="row ck"><Checkbox label={label} checked={filter.sources.includes(k)} onChange={()=>toggle(k)} color="#17604a"/></div>)}</div>
    <GlassButton size="lg" material="tinted" className="mt-6 w-full bg-action text-white" onClick={()=>phone({sheet:null})}>{n===1?'Show 1 item':'Show '+n+' items'}</GlassButton>
  </Sheet>
}

export function Calendar(){
  const s=useStore(),[month,setMonth]=useState(s.day.slice(0,7))
  const first=new Date(month+'-01T12:00:00'),size=new Date(first.getFullYear(),first.getMonth()+1,0).getDate()
  const has=new Set(active(s.items).map(x=>x.day)),step=by=>{const d=new Date(first);d.setMonth(d.getMonth()+by);setMonth(d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0'))}
  return <Sheet title={first.toLocaleDateString('en-US',{month:'long',year:'numeric'})}>
    <div className="num grid grid-cols-7 justify-items-center gap-y-1 text-center">{'SMTWTFS'.split('').map((d,i)=><span key={i} className="pb-1 text-[12px] font-medium text-soft">{d}</span>)}
      {Array.from({length:size},(_,i)=>{const d=month+'-'+String(i+1).padStart(2,'0'),on=d===s.day,off=d>today();return <button key={d} disabled={off} aria-pressed={on} aria-label={when(d)} onClick={()=>{set({day:d});phone({sheet:null})}} style={i?undefined:{gridColumnStart:first.getDay()+1}} className={'relative size-11 rounded-full text-[17px] '+(on?'bg-action font-semibold text-white':off?'text-soft opacity-40':d===today()?'font-semibold text-pine':'')}>{i+1}{has.has(d)&&<i className={'absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full '+(on?'bg-white':'bg-pine')}/>}</button>})}</div>
    <div className="flex justify-between pt-4"><Round label="Previous month" icon={ChevronLeft} onClick={()=>step(-1)}/><GlassButton className="h-11" onClick={()=>{set({day:today()});phone({sheet:null})}}>Today</GlassButton><Round label="Next month" icon={ChevronRight} disabled={month===today().slice(0,7)} onClick={()=>step(1)}/></div>
  </Sheet>
}
