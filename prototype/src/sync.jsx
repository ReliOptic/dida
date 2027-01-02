// What is in step, and what can be changed, in the same corner of every screen.
import {useEffect,useRef} from 'react'
import {Bell,Check,CircleAlert,Cloud,HardDrive,Images,LogOut,RefreshCw} from 'lucide-react'
import claude from 'product/icons/claude.svg?raw'
import chatgpt from 'product/icons/codex.svg?raw'
import gemini from 'product/icons/gemini.svg?raw'
import grok from 'product/icons/grok.svg?raw'
import obsidian from 'product/icons/obsidian.svg?raw'
import drive from 'product/icons/drive.svg?raw'
import {GlassButton} from '@/components/liquid-glass'
import {resume,set,setting,state,useStore,waiting} from './store'
import {phone} from './nav'
import {Icon} from './cards'

const marks={claude,chatgpt,gemini,grok,obsidian,drive}
export const Mark=({of,size=24})=><span aria-hidden className="mark" style={{width:size,height:size}} dangerouslySetInnerHTML={{__html:marks[of]}}/>

async function sync(){
  if(!state.linked)return phone({cover:'connect',menu:false})
  if(state.syncing)return
  set(s=>({syncing:true,condition:s.condition==='error'?'ready':s.condition}))
  resume()
  await new Promise(ok=>setTimeout(ok,1100))
  set({syncing:false})
}
export function health({linked,condition,items,syncing}){
  if(!linked)return ['off','Not connected',Cloud]
  if(condition==='error')return ['error','Sync stopped',CircleAlert]
  if(condition==='offline')return ['away',waiting(items)?waiting(items)+' waiting':'Offline',Cloud]
  if(syncing||condition==='loading'||waiting(items))return ['busy',waiting(items)?waiting(items)+' on the way':'Syncing',RefreshCw]
  return ['done','In sync',Check]
}
// The ring is whole when everything is in step, and turns while it gets there.
export function SyncButton({flat}){
  const [kind,label,icon]=health(useStore())
  const Tag=flat?'button':GlassButton
  return <Tag aria-label={label+'. '+(kind==='off'?'Connect Google Drive':'Sync now')} data-part="sync" data-sync={kind} onClick={sync} className={flat?'relative grid size-11 shrink-0 place-items-center rounded-full border-0! bg-well':'size-11 px-0'}>
    <svg className="syncring" viewBox="0 0 28 28" aria-hidden><circle cx="14" cy="14" r="12.5" pathLength="100"/></svg><Icon of={icon} size={14} strokeWidth={2.5}/>
  </Tag>
}
// The app's settings today: they open out of their button.
export function Preferences(){
  const s=useStore(),ref=useRef(),[,label]=health(s),t=s.settings
  useEffect(()=>{
    ref.current.focus({preventScroll:true})
    const out=e=>{if(!ref.current?.contains(e.target)&&!e.target.closest?.('[data-part=menu]'))phone({menu:false})}
    addEventListener('pointerdown',out)
    return ()=>removeEventListener('pointerdown',out)
  },[])
  const knob=(icon,name,on,run)=><button key={name} aria-pressed={on} onClick={run} className="tile flex h-[88px] flex-1 flex-col items-center justify-center gap-1.5 text-[12px] leading-4 font-medium"><span className={'grid size-11 place-items-center rounded-full '+(on?'bg-action text-white':'bg-well')}><Icon of={icon} size={18}/></span>{name}</button>
  return <div ref={ref} tabIndex={-1} role="dialog" aria-label="Settings" data-part="prefs" className="prefs" onKeyDown={e=>e.key==='Escape'&&phone({menu:false})}>
    <div className="tile flex h-16 items-center gap-3 pr-2 pl-3"><Mark of="drive"/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] leading-5 font-semibold">{s.linked?'maya@example.com':'Google Drive'}</b><span className="num block text-[12px] leading-4 text-soft">{label}</span></span><SyncButton flat/></div>
    <div className="mt-2 flex gap-2">{knob(Images,'Photos',true,()=>{})}{knob(Bell,'Notify me',t.nudge,()=>setting('nudge',!t.nudge))}{s.linked&&knob(LogOut,'Sign out',false,()=>{set({linked:false});phone({menu:false})})}</div>
  </div>
}
