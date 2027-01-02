import {Bell,CalendarDays,ChevronRight,Download,Globe,Images,Info,Laptop,Monitor,RefreshCw,ScanLine,Shield,Share,Sparkles} from 'lucide-react'
import {GlassActionButton,GlassButton,GlassSlideToConfirm,GlassTabs} from '@/components/liquid-glass'
import {GlassSelect} from '@/components/liquid-glass/glass-select'
import {GlassDateReel} from '@/components/liquid-glass/glass-date-reel'
import {GlassAccordion,GlassAccordionContent,GlassAccordionItem,GlassAccordionTrigger} from '@/components/liquid-glass/glass-accordion'
import {Switch} from '@/components/liquid-glass/controls/Switch'
import product from '../../package.json'
import {active,resume,set,setting,today,useStore,waiting,when} from './store'
import {go,phone,push} from './nav'
import {Icon,symbolOf} from './cards'
import {Mark,SyncButton,health as standing} from './sync'
import {Header,Sheet} from './phone'
import {Widget} from './outside'
import {Calendars,Event} from './ahead'
import {Flow,Flows} from './flows'
import {Read} from './exits'
import {eventsOn} from './plan'

export const Screen=({title,children})=><><Header title={title}/><div className="scroll" style={{paddingTop:112,paddingBottom:48}}>{children}</div></>
export const Group=({head,hint,children})=><section data-group={head}><h3 className="grouphead">{head}</h3><div className="group">{children}</div>{hint&&<p className="hint">{hint}</p>}</section>
const Value=({name,children})=><div className="row num justify-between"><span>{name}</span><span className="text-right text-soft">{children}</span></div>
export const Toggle=({name,line,on,set:put,disabled,lead})=><div className="row sw">{lead}<Switch label={name} description={line} labelSide="left" color="#2f9e62" checked={on} onChange={put} disabled={disabled}/></div>
const Link=({to,more,icon,mark,children,value})=><button className="row" onClick={()=>push(to,more)}>{icon&&<Icon of={icon} className="text-pine"/>}{mark&&<Mark of={mark}/>}<span className="flex-1">{children}</span>{value&&<span className="num text-soft">{value}</span>}<Icon of={ChevronRight} size={16} className="text-soft"/></button>

export const agents=[['claude','Claude'],['chatgpt','ChatGPT'],['gemini','Gemini'],['grok','Grok']]
const keeps={7:'7 days',30:'30 days',60:'60 days'},rates={hour:'About hourly',day:'About daily',open:'When opened'}
const clock=t=>new Date('2026-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
function health({linked,condition,items}){
  if(!linked)return ['Not connected','Connect Google Drive']
  if(condition==='error')return ['Google signed you out','Reconnect']
  if(condition==='offline')return ['Offline',waiting(items)?waiting(items)+' waiting':'Nothing waiting']
  const n=waiting(items)
  return [n?'Uploading '+n:'Up to date',null]
}

const Pane=({name,line,onClick,children,wide})=><button onClick={onClick} className={'pane '+(wide?'col-span-2':'')}>{children}<span className="mt-auto min-w-0"><b className="block text-[15px] leading-5 font-semibold">{name}</b><span className="num block truncate text-[13px] leading-[18px] text-soft">{line}</span></span></button>
function Root(){
  const s=useStore(),{settings:t}=s,[kind,now]=standing(s)
  const flip=id=>setting('agents',{...t.agents,[id]:!t.agents[id]})
  return <Screen title="Settings"><div className="flex flex-col gap-3 pt-4">
    <div data-group="Drive" className="pane h-20! flex-row! items-center gap-3">
      <button className="flex min-w-0 flex-1 items-center gap-3 self-stretch text-left" onClick={()=>s.linked?push('account'):phone({cover:'connect'})}><Mark of="drive" size={32}/><span className="min-w-0"><b className="block truncate text-[15px] leading-5 font-semibold">{s.linked?'maya@example.com':'Google Drive'}</b><span className={'num block text-[13px] leading-[18px] '+(kind==='error'?'text-warn':'text-soft')}>{now}</span></span></button><SyncButton flat/>
    </div>
    <div data-group="Your files" className="grid grid-cols-2 gap-3">
      <div className="pane col-span-2"><div role="group" aria-label="Agents" className="flex gap-3">{agents.map(([id,name])=><button key={id} aria-label={name} aria-pressed={!!t.agents[id]} onClick={()=>flip(id)} className="agent"><Mark of={id}/></button>)}</div><button className="mt-auto flex h-11 items-center justify-between text-left text-[15px] font-semibold" onClick={()=>push('agents')}>Agents<Icon of={ChevronRight} size={16} className="text-soft"/></button></div>
      <Pane name="Collect" line={['photos','shots'].filter(k=>t.collect[k]).map(k=>({photos:'Photos',shots:'screenshots'})[k]).join(', ')||'Shares only'} onClick={()=>push('collect')}><Icon of={Images} size={24} className="text-pine"/></Pane>
      <Pane name="Calendar" line={s.calendar?eventsOn(today()).length+' today':'Off'} onClick={()=>push('gcal')}><Icon of={CalendarDays} size={24} className="text-pine"/></Pane>
      <Pane name="Sync and offline" line={keeps[t.keep]+' kept here'} onClick={()=>push('sync')}><Icon of={RefreshCw} size={24} className="text-pine"/></Pane>
      <Pane name="Notifications" line={t.nudge?clock(t.at):t.ready?'On':'Off'} onClick={()=>push('notifications')}><Icon of={Bell} size={24} className="text-pine"/></Pane>
    </div>
    <div data-group="This iPhone" className="grid grid-cols-2 gap-3">
      <Pane name="Widget and look" line={{both:'Brief, photos',brief:'Brief',photos:'Photos'}[t.show]} onClick={()=>push('widget')}><span className="flex h-8 w-16 items-end justify-end overflow-hidden rounded-lg" style={{background:'linear-gradient(135deg,var(--canopy),var(--clearing))'}}><img src="./dida.png" alt="" className="h-7"/></span></Pane>
      <Pane name="Shortcuts" line="Siri, Action button" onClick={()=>push('flows')}><Icon of={Sparkles} size={24} className="text-pine"/></Pane>
    </div>
    <div data-group="Dida" className="flex gap-3">{[['privacy','Privacy',Shield],['about','About',Info]].map(([to,name,icon])=><button key={to} onClick={()=>push(to)} className="pane h-12! flex-1 flex-row! items-center gap-2 text-[15px] font-medium"><Icon of={icon} className="text-pine"/><span className="num">{name}</span></button>)}</div>
  </div></Screen>
}
function Account(){
  const s=useStore(),[now,act]=health(s),list=active(s.items)
  const size=list.reduce((n,x)=>n+x.size,0)/1e6
  return <Screen title="Account and folder">
    <Group head="Google Drive"><Value name="Account">maya@example.com</Value><Value name="Status"><span className={s.condition==='error'?'text-warn':''}>{now}</span></Value>{act&&<button className="row font-semibold text-pine" onClick={()=>s.condition==='error'?(set({condition:'ready'}),resume()):null}>{act}</button>}</Group>
    <Group head="Folder" hint="Dida can only see files it saved. The rest of your Drive stays out of reach."><div data-part="days" className="px-4 pt-5 pb-4"><Days/></div><Value name="Items">{list.length}</Value><Value name="Space used">{size.toFixed(1)} MB</Value><button className="row font-semibold text-pine">Open in Google Drive</button></Group>
    <div className="group mt-6"><button className="row justify-center font-medium text-warn" onClick={()=>phone({sheet:'disconnect'})}>Disconnect</button></div>
  </Screen>
}
// What is in the folder, as it will look: one stack for every day.
export function Days(){
  const {items}=useStore(),byDay=[...Map.groupBy(active(items).toSorted((a,b)=>b.day.localeCompare(a.day)),x=>x.day)].slice(0,3).reverse()
  return <ol aria-label="Dida, a folder for every day" className="num m-0 grid list-none grid-cols-3 gap-3 p-0 text-center">{byDay.map(([day,xs])=>{
    const show=xs.toSorted((a,b)=>!!b.peek?.image-!!a.peek?.image).slice(0,3)
    return <li key={day}><span className="stack">{show.toReversed().map((x,i)=><span key={x.id} style={{transform:'rotate('+(show.length-1-i)*-7+'deg) translate('+(show.length-1-i)*-5+'px,0)'}}>{x.peek?.image?<img src={x.peek.image} alt="" draggable="false"/>:<Icon of={symbolOf(x)} size={24}/>}</span>)}</span><b className="mt-3 block text-[13px] leading-4 font-semibold">{day===today()?'Today':when(day,{month:'short',day:'numeric'})}</b><span className="text-[12px] leading-4 text-soft">{xs.length}</span></li>})}</ol>
}
export function Disconnect(){
  return <Sheet title="Disconnect Google Drive">
    <div className="group"><Value name="Files in your Drive">Stay</Value><Value name="Photos on this iPhone">Stay</Value><Value name="New uploads">Stop</Value><Value name="Agents">Keep reading the folder</Value></div>
    <div className="pt-6"><GlassSlideToConfirm size="lg" className="w-full" pendingLabel="Disconnecting" successLabel="Disconnected" onConfirm={async()=>{await new Promise(ok=>setTimeout(ok,900));setTimeout(()=>set(s=>({linked:false,phone:{...s.phone,sheet:null,stack:s.phone.stack.slice(0,1)}})),900)}}>Slide to disconnect</GlassSlideToConfirm></div>
  </Sheet>
}
function Agents(){
  const {settings:t,condition}=useStore(),wait=condition==='loading'
  const {browsers}=useStore()
  return <Screen title="Agents">
    <Group head="Who reads your folder" hint={condition==='error'?'Couldn’t check. Try again in a moment.':undefined}>{agents.map(([id,name])=><Link key={id} to="agent" mark={id} more={{agent:id}} value={wait?'…':t.agents[id]?'On':'Off'}>{name}</Link>)}</Group>
    <Group head="Signed in on the web" hint="They read and add. They can’t delete or sign out.">{browsers.map(b=><div key={b.id} className="row"><Icon of={Globe} className="text-pine"/><span className="flex-1">{b.name}</span><span className="num text-soft">{b.at}</span><button className="-my-2 -mr-2 h-11 px-2 font-semibold text-pine" onClick={()=>set({browsers:browsers.filter(x=>x!==b)})}>Sign out</button></div>)}<button className="row font-semibold text-pine" onClick={()=>phone({sheet:'pair'})}>Let an agent in</button></Group>
  </Screen>
}
// What this iPhone brings in. The Mac keeps its own list, one step further.
function Collect(){
  const {settings:t,condition}=useStore(),c=t.collect,flip=k=>setting('collect',{...c,[k]:!c[k]})
  const tile=(k,name,line,icon)=><button key={k} aria-pressed={c[k]} onClick={()=>flip(k)} className="pane h-[132px]!"><span className={'grid size-11 place-items-center rounded-full transition-colors duration-150 '+(c[k]?'bg-action text-white':'bg-well text-soft')}><Icon of={icon} size={20}/></span><span className="mt-auto"><b className="block text-[15px] leading-5 font-semibold">{name}</b><span className="block text-[13px] leading-[18px] text-soft">{line}</span></span></button>
  return <Screen title="Collect">
    <section data-group="This iPhone"><h3 className="grouphead">This iPhone</h3><div className="grid grid-cols-2 gap-3">{tile('photos','Photos',c.photos?'You pick':'Off',Images)}{tile('shots','Screenshots',c.shots?'You pick':'Off',ScanLine)}
      <button className="pane col-span-2 h-20! flex-row! items-center gap-3" onClick={()=>go('share')}><span className="grid size-11 place-items-center rounded-full bg-action text-white"><Icon of={Share} size={20}/></span><span className="flex-1"><b className="block text-[15px] leading-5 font-semibold">Share sheet</b><span className="block text-[13px] leading-[18px] text-soft">From any app</span></span><Icon of={ChevronRight} size={16} className="text-soft"/></button></div></section>
    <Group head="Elsewhere"><Link to="macs" icon={Laptop} value={condition==='offline'?'Asleep':'Awake'}>Your Mac</Link></Group>
  </Screen>
}
function Macs(){
  const {settings:t,condition}=useStore(),wait=condition==='loading'
  return <Screen title="Your Mac">
    <Group head="Collects while awake" hint="Changes reach it the next time it’s awake.">{[['downloads','Downloads',<Icon of={Download} className="text-pine"/>],['screenshots','Screenshots',<Icon of={Monitor} className="text-pine"/>],['obsidian','Obsidian vault',<Mark of="obsidian" size={20}/>]].map(([k,name,lead])=><Toggle key={k} name={name} lead={lead} disabled={wait} on={!!t.sources[k]} set={v=>setting('sources',{...t.sources,[k]:v})}/>)}</Group>
  </Screen>
}
// An agent's browser shows a code. Approving it here signs that browser in, without a password there.
export function Pair(){
  const {browsers}=useStore()
  return <Sheet title="Let an agent in">
    <div data-part="pair" className="flex flex-col items-center gap-2 py-4 text-center"><span className="grid size-16 place-items-center rounded-full bg-well text-pine"><Icon of={Globe} size={28}/></span><b className="num mt-2 text-[40px] leading-[48px] font-medium tracking-[.04em]">47 29</b><span className="text-soft">The same number is on its screen</span></div>
    <div className="group"><Value name="Read and search">Yes</Value><Value name="Add to today">Yes</Value><Value name="Delete or sign out">No</Value></div>
    <div className="pt-6"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" pendingLabel="Letting in" successLabel="Signed in" onAction={async()=>{await new Promise(ok=>setTimeout(ok,700));setTimeout(()=>{set({browsers:[...browsers.filter(b=>b.id!=='pickle'),{id:'pickle',name:'Pickle',at:'Now'}]});phone({sheet:null})},800)}}>Let it in</GlassActionButton></div>
  </Sheet>
}
function Agent({entry}){
  const {settings:t}=useStore(),id=entry.agent||'claude',name=agents.find(x=>x[0]===id)[1]
  const line='Open the Dida folder in my Google Drive, read daily-brief.json in the newest day, and tell me what matters.'
  return <Screen title={name}>
    <div className="mt-4 group"><Toggle name={'Use '+name} on={!!t.agents[id]} set={v=>setting('agents',{...t.agents,[id]:v})}/></div>
    <Group head="Hand over the folder"><div className="row"><span className="num w-5 text-pine">1</span><span className="flex-1">Turn on Google Drive in {name}</span></div><div className="row"><span className="num w-5 text-pine">2</span><span className="flex-1">Paste this once</span></div><p className="m-0 p-4 text-soft">{line}</p></Group>
    <div className="pt-6"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" resetAfter={1800} pendingLabel="Copying" successLabel="Copied" errorLabel="Couldn’t copy" onAction={()=>navigator.clipboard.writeText(line)}>Copy</GlassActionButton></div>
  </Screen>
}
function Sync(){
  const s=useStore(),t=s.settings,n=waiting(s.items)
  return <Screen title="Sync and offline">
    <Group head="Now"><Value name="Waiting to upload">{n}</Value><Value name="Connection">{s.condition==='offline'?'Offline':'Wi-Fi'}</Value><Toggle name="Wi-Fi only" line="Photos wait until you’re on Wi-Fi" on={t.wifi} set={v=>setting('wifi',v)}/></Group>
    <h3 className="grouphead">How often</h3>
    <div className="flex flex-col gap-4 px-1"><GlassSelect label="Check for new items" options={Object.entries(rates).map(([value,label])=>({value,label}))} value={t.every} onValueChange={v=>v&&setting('every',v)}/><GlassSelect label="Keep on this iPhone" options={Object.entries(keeps).map(([value,label])=>({value,label}))} value={t.keep} onValueChange={v=>v&&setting('keep',v)}/></div>
    <p className="hint">iOS decides the exact moment. Opening Dida always checks.</p>
  </Screen>
}
function Notifications(){
  const {settings:t}=useStore()
  return <Screen title="Notifications">
    <Group head="Tell me when"><Toggle name="Brief is ready" line="Once a day" on={t.ready} set={v=>setting('ready',v)}/><Toggle name="Something didn’t upload" line="After three tries" on={t.failed} set={v=>setting('failed',v)}/><Toggle name="Today’s photos are waiting" line={t.nudge?'Every day at '+clock(t.at):'Every day'} on={t.nudge} set={v=>setting('nudge',v)}/></Group>
    {t.nudge&&<div className="reel fade flex justify-center pt-6"><GlassDateReel mode="time" aria-label="Reminder time" minuteStep={5} hourCycle={12} locale="en-US" value={t.at} onValueChange={v=>v&&setting('at',v.slice(0,5))}/></div>}
  </Screen>
}
function Look(){
  const {settings:t}=useStore()
  return <Screen title="Widget and look">
    <div className="flex justify-center rounded-3xl bg-well px-4 py-6 mt-4"><Widget/></div>
    <h3 className="grouphead">Shows</h3><GlassTabs aria-label="Shows" options={[['both','Both'],['brief','Brief'],['photos','Photos']].map(([value,label])=>({value,label}))} value={t.show} onValueChange={v=>setting('show',v)}/>
    <h3 className="grouphead">Color</h3><GlassTabs aria-label="Color" options={[['forest','Forest'],['paper','Paper'],['night','Night']].map(([value,label])=>({value,label}))} value={t.look} onValueChange={v=>setting('look',v)}/>
    <Group head="Feel" hint="Reduce Motion, Reduce Transparency and text size follow your iPhone."><Toggle name="Haptics" on={t.haptics} set={v=>setting('haptics',v)}/></Group>
  </Screen>
}
const rights=[['photos','Photos','Today’s photos, only to show them and to save the ones you pick.'],['drive','Google Drive','Only files Dida saved. It can’t list or open anything else.'],['calendar','Google Calendar','Reads your events to show what’s ahead. It never changes them.'],['notice','Notifications','Sent from this iPhone. Nothing about them leaves it.'],['phone','Kept on this iPhone','Recent briefs and previews, for offline reading. Removed when you disconnect.'],['never','What Dida never sees','Your other Drive files, your agents’ passwords, and what you ask them.']]
function Privacy(){
  return <Screen title="Privacy"><div className="pt-4"><GlassAccordion variant="tiles" defaultValue={['photos']}>{rights.map(([value,title,text])=><GlassAccordionItem key={value} value={value}><GlassAccordionTrigger>{title}</GlassAccordionTrigger><GlassAccordionContent><p>{text}</p></GlassAccordionContent></GlassAccordionItem>)}</GlassAccordion></div>
    <div className="group mt-6"><button className="row">Open iPhone Settings</button></div></Screen>
}
function About(){
  return <Screen title="About"><div className="flex flex-col items-center gap-2 pt-6"><img src="./dida.png" alt="" className="h-40"/><b className="text-[20px] font-semibold">Dida</b><span className="num text-soft">{product.version}</span></div>
    <Group head="More"><button className="row">Report a problem</button><button className="row">Licenses</button></Group></Screen>
}
export const pages={settings:Root,account:Account,agents:Agents,agent:Agent,collect:Collect,macs:Macs,gcal:Calendars,event:Event,read:Read,flows:Flows,flow:Flow,sync:Sync,notifications:Notifications,widget:Look,privacy:Privacy,about:About}
