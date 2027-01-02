// Where today's brief goes once it is made: read it here, play it in Tiffin, or hand it to an AI.
// Never more than three buttons. Whatever else a day needs goes in a drawer.
import {ArrowUpRight,BookOpen,Check,Copy,FolderOpen,MessageCircle,Play} from 'lucide-react'
import {useEffect,useMemo,useRef,useState} from 'react'
import {GlassButton} from '@/components/liquid-glass'
import {briefOn,cardFor,today,useStore,when} from './store'
import {phone,push} from './nav'
import {Card,host,Icon} from './cards'
import {agents,Screen} from './settings'
import {Mark} from './sync'
import {Sheet} from './phone'
import {clock,eventsOn} from './plan'
import {daylight,paint} from './light'

const plural=(n,one)=>n+' '+one+(n===1?'':'s')
const itemsOn=(s,day)=>briefOn(s.items,day).entries
const summary=(items,events)=>[items.length&&plural(items.length,'item'),events.length&&plural(events.length,'event')].filter(Boolean).join(', ')
export const handoff=(items,events,day)=>['Here is my Dida brief for '+when(day)+'. Tell me what matters most, then what to prepare.','',
  ...events.map(e=>clock(e.at)+' '+e.title),...(events.length?['']:[]),...items.map(x=>'- '+x.name+(x.url?.startsWith('https:')?' '+x.url:'')),...(items.length?['']:[]),'Files: my Google Drive, Dida/'+day.replaceAll('-','/')].join('\n')

const Away=({day,big})=><>
  {day===today()&&<GlassButton size="lg" data-exit="tiffin" className={'h-[48px]! px-4 '+(big?'flex-1':'')} onClick={()=>phone({sheet:'play'})}><Icon of={Play} size={16} fill="currentColor"/>Tiffin</GlassButton>}
  <GlassButton size="lg" data-exit="ai" className={'h-[48px]! px-4 '+(big?'flex-1':'')} onClick={()=>phone({sheet:'hand'})}><Icon of={MessageCircle}/>Your AI</GlassButton>
</>
export const Exits=({day})=><div data-part="exits" className="absolute inset-x-4 bottom-[100px] z-10 flex gap-2"><GlassButton size="lg" material="tinted" data-exit="read" className="h-[48px]! flex-1 bg-action px-4 text-white" onClick={()=>push('read')}><Icon of={BookOpen}/>Read</GlassButton><Away day={day}/></div>

// The whole day in one pass, top to bottom. Nothing has to be opened to know what it says.
export function Read(){
  const s=useStore(),items=itemsOn(s,s.day),events=s.day<today()?[]:eventsOn(s.day)
  return <Screen title="Brief">
    <article data-part="read" className="flex flex-col gap-8 px-1 pt-4">
      <header><h3 className="text-[28px] leading-8 font-semibold">{when(s.day,{weekday:'long'})}<br/>{when(s.day,{month:'long',day:'numeric'})}</h3><p className="num mt-2 mb-0 text-[17px] text-soft">{summary(items,events)}</p></header>
      {events.length>0&&<section className="flex flex-col gap-4">{events.map(e=><div key={e.id} className="flex gap-4 text-[17px] leading-6"><span className="num w-[80px] shrink-0 whitespace-nowrap text-soft">{clock(e.at)}</span><span className="min-w-0 flex-1"><b className="font-semibold">{e.title}</b>{e.place&&<span className="block text-[15px] leading-5 text-soft">{e.place}</span>}{e.todo.map(t=><span key={t} className="block pt-1 text-[15px] leading-5">{t}</span>)}</span></div>)}</section>}
      {items.map(x=><section key={x.id}><Card item={x} wide onOpen={()=>push('detail',{item:x.id})}/>{x.excerpt&&cardFor(x)!=='note'&&<p className="mt-3 mb-0 px-1 text-[17px] leading-6">{x.excerpt}</p>}{host(x)&&<p className="mt-1 mb-0 px-1 text-[13px] leading-[18px] text-soft">{host(x)}</p>}</section>)}
      <footer className="flex flex-col gap-3"><div className="flex gap-2"><Away day={s.day} big/></div><p className="num m-0 flex min-h-11 items-center justify-center gap-2 text-[13px] text-soft"><Icon of={FolderOpen} size={16}/>{'Dida/'+s.day.replaceAll('-','/')}</p></footer>
    </article>
  </Screen>
}

// What leaves is on screen before it leaves. On the iPhone this is the system share sheet.
export function Hand(){
  const s=useStore(),[sent,setSent]=useState(''),items=itemsOn(s,s.day),text=handoff(items,s.day<today()?[]:eventsOn(s.day),s.day)
  const go=async id=>{if(id==='copy')await navigator.clipboard.writeText(text).catch(()=>{});setSent(id)}
  return <Sheet title="Your AI"><div data-part="hand">
    <div className="grid grid-cols-5 gap-2">{[...agents,['copy','Copy']].map(([id,name])=><button key={id} aria-pressed={sent===id} onClick={()=>go(id)} className="flex flex-col items-center gap-2 py-2 text-[12px] leading-4"><span className={'grid size-14 place-items-center rounded-2xl '+(sent===id?'bg-action text-white':'bg-surface text-pine')}>{sent===id?<Icon of={Check} size={24}/>:id==='copy'?<Icon of={Copy} size={24}/>:<Mark of={id} size={28}/>}</span>{name}</button>)}</div>
    <p data-part="hand-text" className="group mt-4 mb-0 p-4 text-[13px] leading-[18px] whitespace-pre-wrap">{text}</p>
  </div></Sheet>
}

// A Tiffin link plays in a drawer over the brief: a dark floor, the work to its edges, playing as it opens.
// The iPhone loads the link itself. tiffin.club can't be framed by another page, so here a work of our own stands in:
// the day as light over the Golden Gate. A finger turns the hours, and each event waits under its own sky.
const LONG=7,still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
const hourOf=t=>{const [h,m]=t.split(':').map(Number);return h+m/60}
const ease=x=>x*x*(3-2*x)
function Work({day}){
  const events=eventsOn(day),{rise}=useMemo(()=>daylight(day),[day])
  const scenes=[{hour:rise+.35,head:when(day,{weekday:'long'}),line:when(day,{month:'long',day:'numeric'})},...events.map(e=>({hour:hourOf(e.at),kick:clock(e.at),head:e.title,line:e.todo[0]||e.place}))]
  const whole=scenes.length*LONG,at=useRef(LONG*.3),grab=useRef(null),box=useRef(),view=useRef(),[n,setN]=useState(0),[flat,setFlat]=useState(false)
  // Each scene travels to its hour, then lets it drift.
  const hour=t=>{const i=Math.floor(t/LONG)%scenes.length,part=t/LONG%1,to=scenes[i].hour,from=i?scenes[i-1].hour+.2:scenes.at(-1).hour+.2-24;return part<.5?from+(to-from)*ease(part*2):to+(part-.5)*.4}
  useEffect(()=>{
    const light=paint(view.current,day)
    if(!light)setFlat(true)
    let frame,last,begun=performance.now()
    const tick=now=>{
      const calm=still()
      if(!grab.current&&!calm)at.current=(at.current+Math.min(.1,(now-(last??now))/1000))%whole
      last=now
      const i=Math.floor(at.current/LONG)
      light?.draw(calm&&!grab.current?scenes[i].hour:hour(at.current),calm?4:(now-begun)/1000)
      setN(i)
      frame=requestAnimationFrame(tick)
    }
    frame=requestAnimationFrame(tick)
    return ()=>{cancelAnimationFrame(frame);light?.stop()}
  },[day,whole])
  const turn=e=>{const {x,from}=grab.current;at.current=Math.max(0,Math.min(whole*.999,from+(e.clientX-x)/box.current.offsetWidth*whole*.6));if(Math.abs(e.clientX-x)>6)grab.current.moved=true}
  const step=by=>{at.current=((Math.floor(at.current/LONG)+by+scenes.length)%scenes.length+.5)*LONG}
  const done=e=>{const g=grab.current;grab.current=null;if(g&&!g.moved&&e.type==='pointerup'){const r=box.current.getBoundingClientRect();step(e.clientX-r.left<r.width*.3?-1:1)}}
  const now=scenes[n]||scenes[0]
  return <div ref={box} data-part="work" role="slider" tabIndex={0} aria-label="The day, by its light" aria-valuemin={1} aria-valuemax={scenes.length} aria-valuenow={n+1} aria-valuetext={[now.kick,now.head].filter(Boolean).join(', ')} onKeyDown={e=>{const by={ArrowRight:1,ArrowLeft:-1}[e.key];if(by)step(by)}} className="relative h-full cursor-grab touch-none overflow-hidden rounded-t-[28px] bg-[#0b1420] select-none active:cursor-grabbing"
    onPointerDown={e=>{grab.current={x:e.clientX,from:at.current};e.currentTarget.setPointerCapture(e.pointerId)}} onPointerMove={e=>grab.current&&turn(e)} onPointerUp={done} onPointerCancel={done}>
    {flat?<img src="./media/bridge-fog.jpg" alt="" className="absolute inset-0 size-full object-cover"/>:<canvas ref={view} className="absolute inset-0 size-full"/>}
    <div className={'pointer-events-none absolute inset-x-0 bottom-0 px-6 pb-10 text-white '+(flat?'bg-black/55 pt-6':'')}><div key={n} className="fade">{now.kick&&<span className="num block text-[17px] leading-6 opacity-90">{now.kick}</span>}<b className="block text-[34px] leading-10 font-medium tracking-[-.02em] text-balance">{now.head}</b><span className="mt-1 block h-6 text-[17px] leading-6 opacity-90">{now.line}</span></div></div>
  </div>
}
export function PlayDrawer(){
  const s=useStore()
  return <Sheet title="Tiffin" dark tools={<a href="https://tiffin.club" target="_blank" rel="noopener" aria-label="Open in Tiffin" className="grid size-11 place-items-center rounded-full"><Icon of={ArrowUpRight}/></a>}><Work day={s.day}/></Sheet>
}
