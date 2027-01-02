// Today's plan, one event, and the calendar it comes from.
import {CalendarDays,Check,MapPin} from 'lucide-react'
import {GlassButton} from '@/components/liquid-glass'
import {set,setting,today,useStore,when} from './store'
import {push} from './nav'
import {Card,Icon,symbolOf} from './cards'
import {Group,Screen,Toggle} from './settings'
import {clock,eventOf,eventsOn,readyFor,tick,until} from './plan'

const Todo=({id,children})=>{
  const on=!!useStore().marks[id]
  return <button role="checkbox" aria-checked={on} onClick={()=>tick(id)} className="flex min-h-11 w-full items-center gap-3 border-0! text-left"><span className={'grid size-[22px] shrink-0 place-items-center rounded-full transition-colors duration-150 '+(on?'bg-action text-white':'ring-[1.5px] ring-soft/60')}>{on&&<Icon of={Check} size={14} strokeWidth={2.5}/>}</span><span className={on?'text-soft line-through':''}>{children}</span></button>
}
const Near=({items})=><span className="flex shrink-0 -space-x-2">{items.slice(0,3).map(x=><span key={x.id} className="grid size-8 place-items-center overflow-hidden rounded-lg bg-well text-pine ring-2 ring-surface">{x.peek?.image?<img src={x.peek.image} alt="" className="size-full object-cover"/>:<Icon of={symbolOf(x)} size={16}/>}</span>)}</span>

// The next event opens up. The rest stay one line each.
export function Plan({day,onEvent=id=>push('event',{event:id})}){
  const s=useStore()
  if(s.scope!=='next'||!s.linked)return null
  if(!s.calendar)return day<today()?null:<button data-part="plan" onClick={()=>set({calendar:true})} className="group flex h-16 w-full items-center gap-3 px-4 text-left"><Icon of={CalendarDays} size={20} className="text-pine"/><b className="flex-1 border-0! font-semibold">Show what’s ahead</b><span className="border-0! text-[13px] text-soft">Google Calendar</span></button>
  const list=day<today()?[]:eventsOn(day)
  if(!list.length)return null
  return <section data-part="plan" aria-label="Ahead" className="group">{list.map((e,i)=>{
    const ready=readyFor(e,s.items),lead=!i
    return <div key={e.id} data-event={e.id} className="px-4">
      <button onClick={()=>onEvent(e.id)} className={'flex w-full items-center gap-3 text-left '+(lead?'min-h-16':'min-h-[52px]')}><span className={'num w-[68px] shrink-0 text-[13px] '+(lead?'font-semibold text-pine':'text-soft')}>{clock(e.at)}</span><b className={'min-w-0 flex-1 truncate '+(lead?'text-[17px] font-semibold':'font-medium')}>{e.title}</b><Near items={ready}/></button>
      {lead&&e.todo.length>0&&<div className="-mt-2 pb-2 pl-20">{e.todo.map((t,k)=><Todo key={t} id={e.id+'-'+k}>{t}</Todo>)}</div>}
    </div>})}</section>
}
export function Event({entry}){
  const s=useStore(),e=eventOf(entry.event||'')||eventsOn(today())[0]
  if(!e)return <Screen title="Event"><p className="hint pt-6">Connect Google Calendar to see what’s ahead</p></Screen>
  const ready=readyFor(e,s.items)
  return <><Screen title={e.day===today()?'Today':when(e.day,{weekday:'long',month:'short',day:'numeric'})}>
    <div data-part="event" className="px-1 pt-4"><h3 className="text-[28px] leading-8 font-semibold">{e.title}</h3><p className="num mt-2 mb-0 text-[17px] text-soft">{clock(e.at)} – {until(e)}</p>{e.place&&<p className="mt-1 mb-0 flex items-center gap-1.5 text-soft"><Icon of={MapPin} size={16}/>{e.place}</p>}</div>
    {e.todo.length>0&&<Group head="Before"><div className="px-4 py-1">{e.todo.map((t,k)=><Todo key={t} id={e.id+'-'+k}>{t}</Todo>)}</div></Group>}
    {ready.length>0&&<section data-group="Ready"><h3 className="grouphead">Ready</h3><div className="grid grid-cols-2 gap-3">{ready.map(x=><Card key={x.id} item={x} onOpen={()=>push('detail',{item:x.id})}/>)}</div></section>}
  </Screen><div data-part="event-open" className="absolute inset-x-4 bottom-8 z-10"><GlassButton size="lg" className="w-full">Open in Google Calendar</GlassButton></div></>
}
const calendars=[['personal','Personal'],['work','Work'],['holidays','Holidays']]
export function Calendars(){
  const {settings:t,calendar}=useStore(),wait=!calendar
  return <Screen title="Google Calendar">
    <div className="group mt-4"><Toggle name="Show what’s ahead" on={calendar} set={v=>set({calendar:v})}/></div>
    <Group head="Calendars">{calendars.map(([id,name])=><Toggle key={id} name={name} disabled={wait} on={!!t.calendars[id]} set={v=>setting('calendars',{...t.calendars,[id]:v})}/>)}</Group>
    <Group head="Your agents"><Toggle name="Read the plan" line="Titles and times, no guests or notes" disabled={wait} on={t.planShared} set={v=>setting('planShared',v)}/></Group>
  </Screen>
}
