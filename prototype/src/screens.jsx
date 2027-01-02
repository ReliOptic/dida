import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {CalendarDays,Check,ChevronDown,ChevronLeft,ChevronRight,CloudCheck,CloudOff,CloudUpload,Ellipsis,File,HardDrive,Image as Picture,Link2,RefreshCw,Search,Settings,SlidersHorizontal} from 'lucide-react'
import {GlassActionButton,GlassButton,GlassTabs} from '@/components/liquid-glass'
import {GlassSearch} from '@/components/liquid-glass/glass-search'
import {Checkbox} from '@/components/liquid-glass/controls/Checkbox'
import {groupOf} from 'product/archive.js'
import {active,add,briefOn,dayName,resume,set,shift,today,useStore,waiting,when} from './store'
import {phone,places,push} from './nav'
import {Card,host,Icon,symbolOf,typeOf} from './cards'
import {medium} from './store'
import {Round,Sheet} from './phone'
import {SETTLE,spring,still,useDrag} from './feel.js'
import {Preferences,SyncButton} from './sync'
import {ahead,eventsOn,planned} from './plan'
import {Plan} from './ahead'
import {Exits} from './exits'
import {fileOf,samples} from './files'

export function Squirrel({height=164,bump=0}){
  const [n,setN]=useState(0)
  return <button aria-label="Dida" onClick={()=>setN(n+1)} className="block shrink-0 rounded-3xl"><img key={n+':'+bump} src="./dida.png" alt="" draggable="false" className={n+bump?'hop':''} style={{height,transformOrigin:'50% 100%'}}/></button>
}
const Menu=()=>{
  const {scope,phone:p}=useStore()
  return <div className="flex gap-2"><SyncButton/><span data-part="menu">{scope==='next'?<Round label="Settings" icon={Settings} onClick={()=>push('settings')}/>:<Round label="Settings" icon={Ellipsis} aria-expanded={!!p.menu} onClick={()=>phone({menu:!p.menu})}/>}</span>{scope==='now'&&p.menu&&<Preferences/>}</div>
}
function Stage({title,figure,unit,bump,children,ledge}){
  return <div className="scroll">
    <i data-part="bg" className="pointer-events-none absolute inset-x-0 top-0 h-[60px]"/>
    <div className="absolute top-[56px] right-4 z-10"><Menu/></div>
    <div data-part="stage" className="relative flex h-[172px] items-end pl-1"><div className="pb-3">{title}<p data-part="count" className="num m-0 flex items-baseline gap-1.5"><b className="text-[48px] leading-[48px] font-medium tracking-[-.03em]">{figure}</b><span className="text-[20px]">{unit}</span></p></div><div data-part="pet" className="absolute bottom-0 left-[60%] -translate-x-1/2"><Squirrel height={116} bump={bump}/></div></div>
    <div data-part="ledge" className="group relative" style={{borderRadius:28}}>{ledge}</div>
    <div className="pt-3">{children}</div>
  </div>
}

// The line above the tab bar says where things are, and what to do when they are not.
export function Banner({day=today()}){
  const s=useStore(),left=waiting(s.items)
  const later=day>today(),read=s.phone.tab==='brief'&&briefOn(s.items,day).entries.length>0
  const [icon,title,line,act]=later&&s.linked&&s.condition==='ready'?[CalendarDays,'Google Calendar',s.calendar?'Updated just now':'Off']:!s.linked?[HardDrive,'Connect Google Drive','Make a folder your agents can read',()=>phone({cover:'connect'})]:
    s.condition==='error'?[RefreshCw,'Couldn’t reach Drive','Try again',()=>{set({condition:'ready'});resume()}]:
    s.condition==='offline'?[CloudOff,'Offline',left?left+' waiting for a connection':'Showing what’s kept on this iPhone',read&&(()=>push('read'))]:
    s.condition==='loading'?[RefreshCw,'Dida/'+day.replaceAll('-','/'),'Syncing']:
    left?[CloudUpload,'Uploading '+left,'Dida/'+day.replaceAll('-','/')]:
    [CloudCheck,'Dida/'+day.replaceAll('-','/'),'Updated just now · Ready for your agents']
  const Tag=act?'button':'div'
  return <Tag data-part="banner" onClick={act} className="group num absolute inset-x-4 bottom-[100px] z-10 flex h-14 w-auto items-center gap-3 px-4 text-left" style={{borderRadius:28,width:'calc(100% - 32px)',boxShadow:'0 0 0 1px var(--edge),var(--shadow)'}}><Icon of={icon} className="text-pine"/><span className="min-w-0 flex-1" style={{border:0}}><b className="block truncate font-semibold">{title}</b><span className={'block truncate text-[12px] leading-4 '+(s.condition==='error'&&s.linked?'text-pine font-medium':'text-soft')}>{line}</span></span>{act&&<span style={{border:0}}><Icon of={ChevronRight} className="text-soft"/></span>}</Tag>
}

const camera=['dolores-park','twin-peaks','ocean-beach','bridge-fog'],shot=samples.find(x=>x.name==='Screenshot.png')
let taken
export function Photos(){
  const s=useStore(),[saved,setSaved]=useState(0),[grab,setGrab]=useState(taken),extra=s.scope==='next'&&s.settings.collect.shots
  const roll=extra?[...camera,'shot']:camera,chosen=s.chosen.filter(i=>i<roll.length)
  useEffect(()=>{if(extra&&!taken)fileOf(shot).then(f=>setGrab(taken=URL.createObjectURL(f)))},[extra])
  const none=s.condition==='empty',wait=s.condition==='loading'
  const pick=i=>set({chosen:chosen.includes(i)?chosen.filter(x=>x!==i):[...chosen,i]})
  async function save(){
    if(s.condition==='error'){await new Promise(ok=>setTimeout(ok,900));throw Error('Drive')}
    const files=await Promise.all(chosen.map(async i=>roll[i]==='shot'?fileOf(shot):new File([await (await fetch('./media/'+roll[i]+'.jpg')).arrayBuffer()],'IMG_21'+(40+i)+'.jpg',{type:'image/jpeg'})))
    const [done]=await Promise.all([add(files,{source:'iPhone'}),new Promise(ok=>setTimeout(ok,900))])
    setSaved(n=>n+done.saved.length)
  }
  const n=none?0:chosen.length
  return <>
    <Stage bump={saved} title={<h2 className="pb-1 text-[17px] leading-6 font-semibold">Today</h2>} figure={none?0:roll.length} unit="photos" ledge={<div className="flex h-14 items-center justify-between px-4"><span className="num font-medium">{when(today(),{weekday:'long',month:'short',day:'numeric'})}</span>{!none&&<button data-part="all" className="h-11 border-0! px-2 font-semibold text-pine" onClick={()=>set({chosen:chosen.length===roll.length?[]:roll.map((_,i)=>i)})}>{chosen.length===roll.length?'Deselect all':'Select all'}</button>}</div>}>
      {none?<Empty line="Photos you take today appear here"/>:<div className="grid grid-cols-2 gap-3">{roll.map((name,i)=>wait?<div key={i} className="ghost aspect-[3/4]"/>:<button key={name} aria-pressed={chosen.includes(i)} aria-label={'Photo '+(i+1)} onClick={()=>pick(i)} className="card aspect-[3/4]"><img src={name==='shot'?grab:'./media/'+name+'.jpg'} alt="" draggable="false" className={'size-full '+(name==='shot'?'bg-well object-contain':'object-cover')}/><span className={'absolute right-3 bottom-3 grid size-7 place-items-center rounded-full '+(chosen.includes(i)?'bg-action text-white':'bg-black/20 ring-2 ring-white')}>{chosen.includes(i)&&<Icon of={Check} size={16}/>}</span></button>)}</div>}
    </Stage>
    {s.condition==='status'&&<div data-part="status" className="absolute bottom-[168px] left-1/2 z-10 -translate-x-1/2 rounded-full bg-surface/90 px-4 py-3 text-[13px] leading-[18px] font-medium whitespace-nowrap shadow-sm">2 saved · 1 already in Drive</div>}
    {s.linked&&n>0&&!wait?<div data-part="save" className="absolute inset-x-4 bottom-[100px] z-10 flex justify-center"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" onAction={save} resetKey={chosen.join()} pendingLabel="Saving" successLabel="Saved" errorLabel="Couldn’t save" resetAfter={1800}>{n===1?'Save 1 photo':'Save '+n+' photos'}</GlassActionButton></div>:<Banner/>}
  </>
}

const Empty=({line,act,label})=><div data-part="empty" className="flex flex-col items-center gap-4 pt-16 text-center"><p className="m-0 max-w-[240px] text-[17px] leading-6 text-soft">{line}</p>{act&&<GlassButton onClick={act}>{label}</GlassButton>}</div>

const firstOf=day=>day.slice(0,7)+'-01',monthOf=(day,short)=>when(day,{month:short?'short':'long',...(!short&&day.slice(0,4)!==today().slice(0,4)?{year:'numeric'}:{})})
// Days ahead are there to be reached, not read: each step away is a little fainter.
const fade=d=>Math.max(.55,.73-Math.round((new Date(d)-new Date(today()))/864e5)*.01)
function Day({d,n,on,week,off,...rest}){
  const later=d>today(),size=n===0?4:later||n<3?6:n<6?7:9
  return <button disabled={off} aria-pressed={on} aria-label={when(d)+', '+(later?n+' planned':n===1?'1 item':n+' items')} data-later={later||undefined} {...rest} style={{...rest.style,...(later&&!on&&!off?{opacity:fade(d)}:{})}} className={'flex w-[44px] shrink-0 flex-col items-center justify-center border-0! transition-colors duration-150 '+(week?'h-[60px] rounded-[20px] ':'h-[44px] rounded-2xl ')+(on?'bg-action text-white':d===today()?'text-pine':off?'opacity-30':'')}>
    {week&&<span className="text-[11px] leading-[13px] font-medium opacity-80">{when(d,{weekday:'narrow'})}</span>}<span className={'num text-[17px] leading-[22px] '+(on||d===today()?'font-semibold':'')}>{+d.slice(8)}</span><span className="grid h-2.5 place-items-center"><i className={'block rounded-full '+(later&&!n?'invisible':later?'ring-[1.5px] ring-current':on?'bg-white':n?'bg-pine':'bg-ink/20')} style={{width:size,height:size}}/></span>
  </button>
}
// Days run left to right, past today into what is planned. Each month's name holds on to the
// leading edge while its days go by, and the next one pushes it away.
function DayStrip({counts}){
  const s=useStore(),strip=useRef(),place=useRef(true)
  const months=useMemo(()=>{
    const back=Math.round((new Date(today())-new Date(s.day))/864e5),far=Math.abs(back)>150,from=far?back+45:Math.max(59,back+7),to=s.scope==='now'?far?back-45:0:far?back-45:-Math.max(45,7-back)
    return [...Map.groupBy(Array.from({length:from-to+1},(_,i)=>shift(today(),i-from)),d=>d.slice(0,7)).values()]
  },[s.day,s.scope])
  useLayoutEffect(()=>{
    const el=strip.current,cell=el.querySelector('[aria-pressed=true]')
    if(cell)el.scrollTo({left:cell.getBoundingClientRect().left-el.getBoundingClientRect().left+el.scrollLeft-el.clientWidth/2+22,behavior:place.current||still()?'instant':'smooth'})
    place.current=false
  },[s.day,s.scope])
  return <div ref={strip} data-part="strip" className={'strip '+(s.condition==='loading'?'ghost':'')}>{months.map(days=><section key={days[0].slice(0,7)} className="shrink-0"><h3 className="month">{s.scope==='next'&&days[0].slice(0,4)!==today().slice(0,4)?when(days[0],{month:'short',year:'numeric'}):monthOf(days[0],days.length<3)}</h3><div className="flex gap-1">{days.map(d=><Day key={d} week d={d} n={counts[d]||0} on={d===s.day} onClick={()=>set({day:d})}/>)}</div></section>)}</div>
}
// The strip unfolds into its month right where it is.
function Month({counts}){
  const s=useStore(),[[first,way],setAt]=useState([firstOf(s.day),0]),ref=useRef()
  const date=new Date(first+'T12:00:00'),size=new Date(date.getFullYear(),date.getMonth()+1,0).getDate(),end=s.scope==='now'?today():shift(today(),365),last=first>=firstOf(end),now=first===firstOf(today())
  const step=by=>{if(by>0&&last)return;const d=new Date(date);d.setMonth(d.getMonth()+by);setAt([d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-01',by])}
  const pick=day=>{set({day});phone({month:false})}
  useDrag(ref,{axis:'x',start:()=>true,move(){},end:by=>{if(Math.abs(by)>48)step(by<0?1:-1)}})
  return <div ref={ref} data-part="month" className="touch-pan-y px-2 pb-3 select-none">
    <div className="flex h-12 items-center pl-2"><b className="flex-1 text-[17px] font-semibold">{monthOf(first)}</b>{(s.day!==today()||!now)&&<button className="h-11 px-2 font-semibold text-pine" onClick={()=>pick(today())}>Today</button>}<button aria-label="Previous month" className="grid size-11 place-items-center rounded-full" onClick={()=>step(-1)}><Icon of={ChevronLeft}/></button><button aria-label="Next month" disabled={last} className="grid size-11 place-items-center rounded-full disabled:opacity-30" onClick={()=>step(1)}><Icon of={ChevronRight}/></button></div>
    <div className="grid grid-cols-7 justify-items-center">{'SMTWTFS'.split('').map((d,i)=><span key={i} aria-hidden className="h-5 text-[11px] font-medium text-soft">{d}</span>)}</div>
    <div key={first} className="turnmonth grid grid-cols-7 justify-items-center gap-y-0.5" style={{'--way':way*48+'px'}}>{Array.from({length:size},(_,i)=>{const d=first.slice(0,8)+String(i+1).padStart(2,'0');return <Day key={d} d={d} n={counts[d]||0} on={d===s.day} off={d>end} onClick={()=>pick(d)} style={i?undefined:{gridColumnStart:date.getDay()+1}}/>})}</div>
  </div>
}
function Ledge({counts}){
  const {month}=useStore().phone,box=useRef(),inner=useRef(),move=useRef()
  useLayoutEffect(()=>{
    const el=box.current
    move.current=spring(inner.current.offsetHeight,h=>{el.style.height=h+'px'})
    const ro=new ResizeObserver(()=>move.current.to(inner.current.offsetHeight,{with:SETTLE}))
    ro.observe(inner.current)
    return ()=>{ro.disconnect();move.current.stop()}
  },[])
  return <div ref={box} className="overflow-hidden" style={{borderRadius:28}}><div ref={inner}><div key={month?'m':'s'} className="fade">{month?<Month counts={counts}/>:<DayStrip counts={counts}/>}</div></div></div>
}
// Two to a row. An odd one out gets the full width.
const pairs=(items,even)=>{const rows=[],rest=[...items];if(rest.length%2&&!even)rows.push([rest.shift()]);while(rest.length)rows.push(rest.splice(0,2));return rows}
const rank=['photo','video','document','link','note']
export function Brief({open,shown}){
  const s=useStore(),wait=s.condition==='loading'
  const list=active(s.items),counts={}
  for(const x of list)counts[x.day]=(counts[x.day]||0)+1
  const later=s.day>today(),events=eventsOn(s.day)
  if(s.condition!=='empty')Object.assign(counts,ahead())
  const empty=s.condition==='empty'||s.condition==='earlier',items=empty?[]:briefOn(s.items,s.day).entries.toSorted((a,b)=>rank.indexOf(medium(a))-rank.indexOf(medium(b)))
  // Under a plan the first two lie side by side, so what was collected shows without scrolling.
  const rows=pairs(items,events.length)
  return <>
    <Stage bump={list.length-(Brief.base??=list.length)} title={<button data-part="day" aria-expanded={!!s.phone.month} onClick={()=>phone({month:!s.phone.month})} className="num -mb-1.5 flex h-11 items-center gap-1 text-[17px] font-semibold whitespace-nowrap">{[-1,0,1].some(n=>s.day===shift(today(),n))?dayName(s.day):when(s.day,{weekday:'short'})}<span className="font-medium opacity-70">{when(s.day,{month:'short',day:'numeric'})}</span><Icon of={ChevronDown} size={16} style={{transition:'transform .2s',transform:s.phone.month?'rotate(180deg)':''}}/></button>} figure={later?events.length:items.length} unit={later?'planned':items.length===1?'item':'items'} ledge={<Ledge counts={empty?{}:counts}/>}>
      <div key={s.day} className="fade flex flex-col gap-3">{!wait&&s.condition!=='earlier'&&<Plan day={s.day}/>}{wait?<><div className="ghost h-[188px]"/><div className="flex gap-3"><div className="ghost h-[180px] flex-1"/><div className="ghost h-[180px] flex-1"/></div></>:
        s.condition==='earlier'?<div data-part="earlier" className="group p-5"><b className="block text-[17px] leading-6 font-semibold">Files</b><p className="mt-2 mb-4">Lease renewal.pdf<br/>Trip budget.xlsx</p><b className="block text-[17px] leading-6 font-semibold">Notes and links</b><p className="mt-2 mb-0">Ferry Building hours</p></div>:
        items.length?rows.map(r=><div key={r[0].id} className="grid auto-cols-fr grid-flow-col gap-3">{r.map(x=><Card key={x.id} item={x} wide={r.length===1} onOpen={open} hidden={shown===x.id}/>)}</div>):
        later?!events.length&&planned()&&<Empty line="Nothing planned" label="Go to today" act={()=>set({day:today()})}/>:
        <Empty line="Nothing saved yet" label={s.day===today()?'Pick today’s photos':'Go to today'} act={()=>s.day===today()?phone({tab:'photos'}):set({day:today()})}/>}</div>
    </Stage>
    {items.length>0&&!later&&s.linked&&!['loading','error','offline'].includes(s.condition)?<Exits day={s.day}/>:<Banner day={s.day}/>}
  </>
}

// Film sits with the photos, whatever folder it is in.
const kindOf=x=>medium(x)==='video'?'Photos':groupOf(x)
const kinds=[['all','All'],['Photos','Photos'],['Files','Files'],['Notes and links','Links']]
function useFound(){
  const {items,filter,settings,condition}=useStore()
  const since=filter.range==='week'?shift(today(),-7):filter.range==='month'?shift(today(),-30):''
  const kept=condition==='offline'?shift(today(),-settings.keep):''
  const list=condition==='empty'?[]:active(items).filter(x=>filter.sources.includes(places.includes(x.source)?x.source:'Web')&&x.day>=since).sort((a,b)=>b.day.localeCompare(a.day)||b.collectedAt.localeCompare(a.collectedAt))
  return {list:list.filter(x=>x.day>=kept),cut:kept&&list.some(x=>x.day<kept)?kept:null}
}
// The newest papers, side by side, as they look.
function Papers({items,open,shown}){
  const papers=items.filter(x=>kindOf(x)==='Files').slice(0,8)
  return papers.length>0&&<section data-part="papers" aria-label="Documents"><h3 className="grouphead">Documents</h3><div className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-2" style={{scrollbarWidth:'none'}}>{papers.map(x=><div key={x.id} className="w-[150px] shrink-0 snap-start"><Card item={x} onOpen={open} hidden={shown===x.id}/></div>)}</div></section>
}
// A file in a row, as a scrap of its own first page.
function Leaf({item}){
  const p=item.peek||{}
  if(p.look==='text')return <span aria-hidden className="block h-9 w-7 overflow-hidden rounded-[3px] bg-white p-[3px] text-left text-[4px] leading-[6px] text-[#12291f] shadow-sm"><b className="block font-semibold">{p.lines[0]}</b>{p.lines.slice(1).join(' ')}</span>
  if(p.look==='grid')return <span aria-hidden className="grid h-8 w-9 grid-cols-2 gap-px overflow-hidden rounded-[3px] bg-edge">{p.rows.slice(0,4).flat().map((_,i)=><i key={i} className={i<2?'bg-action':'bg-surface'}/>)}</span>
  if(p.look==='slide')return <span aria-hidden className="block h-6 w-10 overflow-hidden rounded-[3px] bg-action p-1 text-left text-[5px] leading-[7px] font-semibold text-white">{p.title}</span>
  return <Icon of={symbolOf(item)}/>
}
export function Library({open,shown}){
  const s=useStore(),{filter,phone:p}=s,{list,cut}=useFound()
  const rows=list.filter(x=>filter.kind==='all'||kindOf(x)===filter.kind),days=Map.groupBy(rows,x=>x.day)
  const narrowed=filter.sources.length<places.length||filter.range!=='any'
  const layers=[['Photos','Photos',Picture],['Files','Files',File],['Notes and links','Links',Link2]].map(([value,label,icon])=>({value,label,icon:<Icon of={icon}/>,items:list.filter(x=>kindOf(x)===value).map(x=>({value:x.id,label:x.name.replace(/\.md$/,''),description:dayName(x.day)===when(x.day,{weekday:'long'})?when(x.day,{month:'short',day:'numeric'}):dayName(x.day),keywords:[x.source,x.excerpt]}))}))
  return <>
    <div className="absolute inset-x-0 top-0 z-10 px-4 pt-[56px]">
      <div className="flex h-12 items-center gap-2"><h2 className="flex-1 pl-1 text-[28px] leading-8 font-semibold">{p.search?'Search':'Library'}</h2>{p.search?<button onClick={()=>phone({search:false})} className="h-11 px-2 font-semibold text-pine">Cancel</button>:<><Round label="Search" icon={Search} onClick={()=>phone({search:true})}/><Menu/></>}</div>
      {/* With reduced motion the kit makes room for its droplets but never lets them out, so they stay in. */}
      {p.search&&<div data-part="search"><GlassSearch arrive label="Search everything" placeholder="Name, source or day" layers={layers} layersAfter={still()?2e9:600} limit={8} empty="No matches" className="mt-4 w-full" onAction={hit=>{const item=s.items.find(x=>x.id===hit.value);phone({search:false});open(item)}}/></div>}
    </div>
    <div className="scroll" style={{paddingTop:120,maskImage:'linear-gradient(transparent 88px,#000 120px)'}}>
      <div className="flex items-center justify-between pb-2" style={{visibility:p.search?'hidden':undefined}}><GlassTabs aria-label="Type" options={kinds.map(([value,label])=>({value,label}))} value={filter.kind} onValueChange={kind=>set({filter:{...filter,kind}})}/><Round label={narrowed?'Filter, on':'Filter'} icon={SlidersHorizontal} onClick={()=>phone({sheet:'filter'})} {...(narrowed?{material:'tinted',className:'size-11 px-0 bg-action text-white'}:{})}/></div>
      {s.condition==='loading'?[0,1,2,3,4,5].map(i=><div key={i} className="ghost mt-3 h-[60px]"/>):!rows.length?<Empty line={narrowed||filter.kind!=='all'?'No matches':'Drop a file on your Mac to begin'} {...(narrowed||filter.kind!=='all'?{label:'Show everything',act:()=>set({filter:{kind:'all',range:'any',sources:[...places]}})}:{})}/>:
      <>{filter.kind==='all'&&<Papers items={rows} open={open} shown={shown}/>}
      {[...days].map(([day,xs])=><section key={day}><h3 className="grouphead num">{dayName(day)}{day<shift(today(),-1)&&', '+when(day,{month:'short',day:'numeric'})}</h3>{filter.kind!=='all'?<div data-part="tiles" className="flex flex-col gap-3">{pairs(xs).map(r=><div key={r[0].id} className="grid auto-cols-fr grid-flow-col gap-3">{r.map(x=><Card key={x.id} item={x} wide={r.length===1} onOpen={open} hidden={shown===x.id}/>)}</div>)}</div>:<div className="group">{xs.map(x=><button key={x.id} className="row" onClick={()=>open(x)}>
        <span data-item={x.id} className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl bg-well text-pine" style={{visibility:shown===x.id?'hidden':undefined}}>{x.peek?.image&&x.peek.look!=='paper'?<img src={x.peek.image} alt="" className="size-full object-cover"/>:<Leaf item={x}/>}</span>
        <span className="min-w-0 flex-1"><b className="block truncate font-medium">{x.name.replace(/\.md$/,x.url?'':'.md')}</b><span className="block truncate text-[13px] leading-[18px] text-soft">{x.url?(x.source==='Link'?host(x):x.source):typeOf(x)||'File'}{!x.remoteId&&' · Waiting'}</span></span>
      </button>)}</div>}</section>)}</>}
      {cut&&<p className="hint num pt-4 text-center">Older than {when(cut,{month:'long',day:'numeric'})} needs a connection</p>}
    </div>
    {(s.condition==='error'||s.condition==='offline'||!s.linked)&&<Banner/>}
  </>
}

export function Filter(){
  const {filter}=useStore(),{list}=useFound(),n=list.filter(x=>filter.kind==='all'||kindOf(x)===filter.kind).length
  const toggle=k=>set({filter:{...filter,sources:filter.sources.includes(k)?filter.sources.filter(x=>x!==k):[...filter.sources,k]}})
  return <Sheet title="Filter">
    <h3 className="grouphead pt-0!">When</h3>
    <GlassTabs aria-label="When" options={[['any','Any time'],['week','7 days'],['month','30 days']].map(([value,label])=>({value,label}))} value={filter.range} onValueChange={range=>set({filter:{...filter,range}})}/>
    <h3 className="grouphead">From</h3>
    <div className="group">{[['Mac','Your Mac'],['iPhone','This iPhone'],['Web','The web'],['Link','Web links'],['Obsidian','Obsidian'],['Notion','Notion'],['Slack','Slack']].map(([k,label])=><div key={k} className="row ck"><Checkbox label={label} checked={filter.sources.includes(k)} onChange={()=>toggle(k)} color="#17604a"/></div>)}</div>
    <GlassButton size="lg" material="tinted" className="mt-6 w-full bg-action text-white" onClick={()=>phone({sheet:null})}>{n===1?'Show 1 item':'Show '+n+' items'}</GlassButton>
  </Sheet>
}
