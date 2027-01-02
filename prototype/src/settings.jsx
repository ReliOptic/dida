import {useState} from 'react'
import {Bell,Bot,ChevronRight,Cloud,Ellipsis,FolderOpen,Info,Palette,RefreshCw,Shield,Sparkles} from 'lucide-react'
import {GlassActionButton,GlassButton,GlassSlideToConfirm,GlassTabs} from '@/components/liquid-glass'
import {GlassSelect} from '@/components/liquid-glass/glass-select'
import {GlassDateReel} from '@/components/liquid-glass/glass-date-reel'
import {GlassAccordion,GlassAccordionContent,GlassAccordionItem,GlassAccordionTrigger} from '@/components/liquid-glass/glass-accordion'
import {Switch} from '@/components/liquid-glass/controls/Switch'
import product from '../../package.json'
import {active,resume,set,setting,today,useStore,waiting} from './store'
import {go,phone,push} from './nav'
import {Icon} from './cards'
import {Header,Sheet} from './phone'
import {Widget} from './outside'

const Screen=({title,children})=><><Header title={title}/><div className="scroll" style={{paddingTop:112,paddingBottom:48}}>{children}</div></>
const Group=({head,hint,children})=><section data-group={head}><h3 className="grouphead">{head}</h3><div className="group">{children}</div>{hint&&<p className="hint">{hint}</p>}</section>
const Value=({name,children})=><div className="row num justify-between"><span>{name}</span><span className="text-right text-soft">{children}</span></div>
const Toggle=({name,line,on,set:put,disabled})=><div className="row sw"><Switch label={name} description={line} labelSide="left" color="#2f9e62" checked={on} onChange={put} disabled={disabled}/></div>
const Link=({to,more,icon,children,value})=><button className="row" onClick={()=>push(to,more)}>{icon&&<Icon of={icon} className="text-pine"/>}<span className="flex-1">{children}</span>{value&&<span className="num text-soft">{value}</span>}<Icon of={ChevronRight} size={16} className="text-soft"/></button>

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

function Root(){
  const s=useStore(),{settings:t}=s,[now,act]=health(s),on=agents.filter(([k])=>t.agents[k])
  return <Screen title="Settings">
    <button className="group row mt-4 h-20" style={{borderRadius:24}} onClick={()=>s.linked?push('account'):phone({cover:'connect'})}>
      <span className="grid size-12 place-items-center rounded-full bg-well text-pine"><Icon of={Cloud} size={24}/></span>
      <span className="min-w-0 flex-1 border-0!"><b className="block font-semibold">{s.linked?'maya@example.com':'Google Drive'}</b><span className={'num flex items-center gap-2 text-[13px] '+(s.condition==='error'&&s.linked?'text-warn':'text-soft')}>{!act&&<i className="size-1.5 rounded-full bg-live"/>}{now}{act&&' · '+act}</span></span>
      <span className="border-0!"><Icon of={ChevronRight} size={16} className="text-soft"/></span>
    </button>
    <Group head="Your files"><Link to="agents" icon={Bot} value={on.length?on.map(x=>x[1]).join(', '):'Off'}>Agents and sources</Link><Link to="sync" icon={RefreshCw} value={keeps[t.keep]+' offline'}>Sync and offline</Link></Group>
    <Group head="This iPhone"><Link to="notifications" icon={Bell} value={t.nudge?clock(t.at):t.ready?'On':'Off'}>Notifications</Link><Link to="widget" icon={Palette} value={{both:'Brief, photos',brief:'Brief',photos:'Photos'}[t.show]}>Widget and look</Link><button className="row" onClick={()=>go('shortcuts')}><Icon of={Sparkles} className="text-pine"/><span className="flex-1">Shortcuts</span><Icon of={ChevronRight} size={16} className="text-soft"/></button></Group>
    <Group head="Dida"><Link to="privacy" icon={Shield}>Privacy</Link><Link to="about" icon={Info} value={product.version}>About</Link></Group>
  </Screen>
}
function Account(){
  const s=useStore(),[now,act]=health(s),list=active(s.items)
  const size=list.reduce((n,x)=>n+x.size,0)/1e6
  return <Screen title="Account and folder">
    <Group head="Google Drive"><Value name="Account">maya@example.com</Value><Value name="Status"><span className={s.condition==='error'?'text-warn':''}>{now}</span></Value>{act&&<button className="row font-semibold text-pine" onClick={()=>s.condition==='error'?(set({condition:'ready'}),resume()):null}>{act}</button>}</Group>
    <Group head="Folder" hint="Dida can only see files it saved. The rest of your Drive stays out of reach."><div className="p-4"><Tree/></div><Value name="Items">{list.length}</Value><Value name="Space used">{size.toFixed(1)} MB</Value><button className="row font-semibold text-pine">Open in Google Drive</button></Group>
    <div className="group mt-6"><button className="row justify-center font-medium text-warn" onClick={()=>phone({sheet:'disconnect'})}>Disconnect</button></div>
  </Screen>
}
export const Tree=()=><ol className="num m-0 flex list-none flex-col gap-1 p-0">{['Dida',...today().split('-')].map((name,i)=><li key={i} className={'flex h-7 items-center gap-2 '+(i===3?'font-semibold':'text-soft')} style={{paddingLeft:i*20}}><Icon of={FolderOpen} size={16} className="text-pine"/>{name}</li>)}</ol>
export function Disconnect(){
  return <Sheet title="Disconnect Google Drive">
    <div className="group"><Value name="Files in your Drive">Stay</Value><Value name="Photos on this iPhone">Stay</Value><Value name="New uploads">Stop</Value><Value name="Agents">Keep reading the folder</Value></div>
    <div className="pt-6"><GlassSlideToConfirm size="lg" className="w-full" pendingLabel="Disconnecting" successLabel="Disconnected" onConfirm={async()=>{await new Promise(ok=>setTimeout(ok,900));setTimeout(()=>set(s=>({linked:false,phone:{...s.phone,sheet:null,stack:s.phone.stack.slice(0,1)}})),900)}}>Slide to disconnect</GlassSlideToConfirm></div>
  </Sheet>
}
function Agents(){
  const {settings:t,condition}=useStore(),wait=condition==='loading'
  return <Screen title="Agents and sources">
    <Group head="Who reads your folder" hint={condition==='error'?'Couldn’t check. Try again in a moment.':'Each agent reads through its own Google Drive connection. Dida never holds its password.'}>{agents.map(([id,name])=><Link key={id} to="agent" more={{agent:id}} value={wait?'…':t.agents[id]?'On':'Off'}>{name}</Link>)}</Group>
    <Group head="Collected for you" hint="These run on your Mac. Changes here reach it the next time it’s awake.">{[['downloads','Downloads'],['screenshots','Screenshots'],['obsidian','Obsidian vault']].map(([k,name])=><Toggle key={k} name={name} disabled={wait} on={!!t.sources[k]} set={v=>setting('sources',{...t.sources,[k]:v})}/>)}</Group>
  </Screen>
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
const rights=[['photos','Photos','Today’s photos, only to show them and to save the ones you pick.'],['drive','Google Drive','Only files Dida saved. It can’t list or open anything else.'],['notice','Notifications','Sent from this iPhone. Nothing about them leaves it.'],['phone','Kept on this iPhone','Recent briefs and previews, for offline reading. Removed when you disconnect.'],['never','What Dida never sees','Your other Drive files, your agents’ passwords, and what you ask them.']]
function Privacy(){
  return <Screen title="Privacy"><div className="pt-4"><GlassAccordion variant="tiles" defaultValue={['photos']}>{rights.map(([value,title,text])=><GlassAccordionItem key={value} value={value}><GlassAccordionTrigger>{title}</GlassAccordionTrigger><GlassAccordionContent><p>{text}</p></GlassAccordionContent></GlassAccordionItem>)}</GlassAccordion></div>
    <div className="group mt-6"><button className="row">Open iPhone Settings</button></div></Screen>
}
function About(){
  return <Screen title="About"><div className="flex flex-col items-center gap-2 pt-6"><img src="./dida.png" alt="" className="h-40"/><b className="text-[20px] font-semibold">Dida</b><span className="num text-soft">{product.version}</span></div>
    <Group head="More"><button className="row">Report a problem</button><button className="row">Licenses</button></Group></Screen>
}
export const pages={settings:Root,account:Account,agents:Agents,agent:Agent,sync:Sync,notifications:Notifications,widget:Look,privacy:Privacy,about:About}
