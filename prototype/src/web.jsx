// Dida in a browser. The Mac app opens this same page and adds what only a Mac can do.
import {useRef,useState} from 'react'
import {ArrowUp,ChevronLeft,ChevronRight,FileUp,Globe,Search,Smartphone,X} from 'lucide-react'
import {GlassButton,GlassTabs} from '@/components/liquid-glass'
import {linkInfo} from 'product/archive.js'
import {active,add,dayName,set,shift,state,today,useStore,when} from './store'
import {Card,Icon,Inside,host,typeOf} from './cards'
import {clock,eventsOn,readyFor,until} from './plan'
import {Plan} from './ahead'
import {Squirrel} from './screens'
import {Mark} from './sync'
import {linkFile} from './files'

function SignIn({agent,onIn,go}){
  const [code,setCode]=useState(agent)
  return <div className="grid min-h-[560px] flex-1 place-items-center p-6"><div className="flex w-full max-w-[320px] flex-col items-center text-center">
    <img src="./dida.png" alt="" className="h-36"/>
    {code?<><h2 className="mt-4 text-[20px] leading-7 font-semibold">Approve on your iPhone</h2><b data-part="code" className="num mt-2 text-[56px] leading-[64px] font-medium tracking-[-.02em]">47 29</b><GlassButton size="lg" className="mt-6 w-full" onClick={()=>go('pair')}>Show it on the iPhone</GlassButton><button className="mt-2 h-11 font-semibold text-pine" onClick={()=>setCode(false)}>Use Google instead</button></>:
      <><h2 className="mt-4 text-[28px] leading-9 font-semibold">One folder a day, in your own Drive</h2><button onClick={onIn} className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-full border border-edge bg-surface font-semibold hover:bg-well"><Mark of="drive" size={20}/>Continue with Google</button><button className="mt-2 flex h-11 items-center gap-2 font-semibold text-pine" onClick={()=>setCode(true)}><Icon of={Smartphone}/>Use your iPhone</button></>}
  </div></div>
}

// Everything here has a name, a place in the page and a plain control, so a person's
// keyboard, a screen reader and an agent's browser all work it the same way.
function Today({agent}){
  const s=useStore(),[q,setQ]=useState(''),[said,setSaid]=useState(null),[over,setOver]=useState(false),[open,setOpen]=useState(null),[event,setEvent]=useState(null),[bump,setBump]=useState(0),dialog=useRef()
  const words=q.trim().toLowerCase(),link=/^(https:|obsidian:)/.test(words),find=words&&!link
  const all=active(s.items),list=all.filter(x=>find?(x.name+' '+x.source+' '+x.excerpt).toLowerCase().includes(words):x.day===s.day).sort((a,b)=>b.day.localeCompare(a.day)||b.collectedAt.localeCompare(a.collectedAt)).slice(0,24)
  const week=Array.from({length:11},(_,i)=>shift(s.day,i-5)),from={source:agent||'Web'}
  const done=(r,name)=>{setSaid(r.saved.length?{ids:r.saved.map(x=>x.id),text:r.saved.length===1?'Saved to today':r.saved.length+' saved to today',name}:{text:'Already here',name});if(r.saved.length){setBump(n=>n+1);set({day:r.saved[0].day})}}
  const keep=async files=>{if(files.length)done(await add(files,from),files[0].name)}
  async function send(e){
    e.preventDefault()
    if(!link)return
    try{const url=q.trim(),info=linkInfo(url),{note,file}=linkFile(url);done(await add([file],{url:info.url,source:info.source,excerpt:note.excerpt}),host({url})||info.source);setQ('')}catch(x){setSaid({text:x.message,name:q})}
  }
  const show=(item,plan)=>{setOpen(item);setEvent(plan);dialog.current.showModal()}
  return <div className="webpage" data-over={over||undefined} onDragOver={e=>{e.preventDefault();setOver(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOver(false)}} onDrop={e=>{e.preventDefault();setOver(false);keep([...e.dataTransfer.files])}}>
    <aside className="webside">
      <div className="flex justify-center"><Squirrel height={176} bump={bump}/></div>
      <label className="flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full bg-action font-semibold text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2"><Icon of={FileUp}/>Add files<input type="file" multiple aria-label="Add files" className="sr-only" onChange={e=>{const f=[...e.target.files];e.target.value='';keep(f)}}/></label>
      <div role="status" aria-live="polite" className="websaid">{said&&<div className="fade group flex h-14 items-center gap-3 px-4" style={{borderRadius:20}}><span className="min-w-0 flex-1"><b className="block truncate font-semibold">{said.text}</b><span className="block truncate text-[12px] leading-4 text-soft">{said.name}</span></span>{said.ids&&!agent&&<button className="h-11 border-0! font-semibold text-pine" onClick={()=>{set({items:state.items.filter(x=>!said.ids.includes(x.id))});setSaid(null)}}>Undo</button>}</div>}</div>
    </aside>
    <main className="min-w-0 flex-1">
      <form role="search" onSubmit={send} className="flex h-12 items-center gap-3 rounded-full border border-edge bg-surface pr-1 pl-4 focus-within:outline-2"><Icon of={link?ArrowUp:Search} className="text-soft"/><input type="text" value={q} onChange={e=>setQ(e.target.value)} aria-label="Find, or paste a link" placeholder="Find, or paste a link" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none"/>{link?<button className="h-10 rounded-full bg-action px-4 font-semibold text-white">Save</button>:q&&<button type="button" aria-label="Clear" className="grid size-10 place-items-center" onClick={()=>setQ('')}><Icon of={X}/></button>}</form>
      <div className="flex items-baseline gap-2 pt-6 pb-3"><h2 className="text-[28px] leading-9 font-semibold">{find?'Found':dayName(s.day)}</h2><span className="num text-[17px] text-soft">{find?list.length:when(s.day,{month:'long',day:'numeric'})}</span>{!find&&s.day!==today()&&<button className="ml-auto h-11 font-semibold text-pine" onClick={()=>set({day:today()})}>Today</button>}</div>
      {!find&&<nav aria-label="Days" className="group flex items-center p-1" style={{borderRadius:20}}><button aria-label="Earlier" className="grid size-11 shrink-0 place-items-center border-0!" onClick={()=>set({day:shift(s.day,-7)})}><Icon of={ChevronLeft}/></button><div className="webdays flex min-w-0 flex-1 justify-around border-0!">{week.map(d=>{const n=d>today()?eventsOn(d).length:all.filter(x=>x.day===d).length,on=d===s.day,later=d>today();return <button key={d} aria-current={on?'date':undefined} aria-label={when(d)+', '+n+(later?' planned':' items')} onClick={()=>set({day:d})} className={'num flex h-14 w-11 shrink-0 flex-col items-center justify-center rounded-2xl border-0! '+(on?'bg-action text-white':later?'opacity-55':'')}><span className="text-[11px] leading-4">{when(d,{weekday:'short'})}</span><b className={'text-[16px] leading-5 '+(on?'font-semibold':'font-medium')}>{+d.slice(8)}</b><i className={'mt-1 size-1.5 rounded-full '+(!n?'':later?'ring-[1.5px] ring-current':on?'bg-white':'bg-pine')}/></button>})}</div><button aria-label="Later" className="grid size-11 shrink-0 place-items-center border-0!" onClick={()=>set({day:shift(s.day,7)})}><Icon of={ChevronRight}/></button></nav>}
      <div className="flex flex-col gap-3 pt-3">{!find&&<Plan day={s.day} onEvent={id=>show(null,id)}/>}
        {list.length?<div className="webcards">{list.map(x=><Card key={x.id} item={x} onOpen={show}/>)}</div>:(find||!eventsOn(s.day).length)&&<p className="m-0 py-16 text-center text-[17px] text-soft">{find?'No matches':s.day>today()?'Nothing planned':'Nothing saved'}</p>}</div>
    </main>
    <dialog ref={dialog} aria-label={open?.name||'Event'} onClick={e=>e.target===e.currentTarget&&e.currentTarget.close()} onClose={()=>{setOpen(null);setEvent(null)}} className="webopen">{open&&<Opened item={open} close={()=>dialog.current.close()}/>}{event&&<Planned id={event} close={()=>dialog.current.close()} show={x=>{setEvent(null);setOpen(x)}}/>}</dialog>
  </div>
}
const Head=({title,line,close})=><div className="flex items-start gap-4"><div className="min-w-0 flex-1"><h3 className="text-[20px] leading-7 font-semibold break-words">{title}</h3><p className="num m-0 text-soft">{line}</p></div><button aria-label="Close" onClick={close} className="grid size-11 shrink-0 place-items-center rounded-full bg-well"><Icon of={X}/></button></div>
const Opened=({item,close})=><><Head title={item.name} line={when(item.day)+' · '+(item.url?host(item)||item.source:typeOf(item))} close={close}/><div className="relative my-4 h-[320px] overflow-hidden rounded-2xl bg-well"><Inside item={item} live wide/></div><GlassButton size="lg" className="w-full">{item.url?'Open the original':'Open in Drive'}</GlassButton></>
const Planned=({id,close,show})=>{const e=eventsOn(id.slice(0,10)).find(x=>x.id===id),ready=readyFor(e);return <><Head title={e.title} line={clock(e.at)+' – '+until(e)+(e.place?' · '+e.place:'')} close={close}/>{ready.length>0&&<div className="webcards mt-6">{ready.map(x=><Card key={x.id} item={x} onOpen={show}/>)}</div>}<GlassButton size="lg" className="mt-6 w-full">Open in Google Calendar</GlassButton></>}

const who=[['person','사람'],['agent','에이전트']],kept={who:'person',person:true,agent:false}
export function Web({go}){
  const s=useStore(),[as,setAs]=useState(kept.who),[,turn]=useState(0),pick=v=>{kept.who=v;setAs(v)}
  const paired=s.browsers.find(b=>b.id==='pickle'),inside=as==='person'?kept.person:!!paired
  const sign=v=>{kept[as]=v;if(as==='agent'&&!v)set({browsers:s.browsers.filter(b=>b.id!=='pickle')});turn(n=>n+1)}
  if(s.scope!=='next'||!s.linked)queueMicrotask(()=>set({scope:'next',linked:true}))
  return <main className="view mx-auto flex max-w-[1180px] flex-col gap-4 px-4 pb-10">
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2"><GlassTabs aria-label="누가 쓰나" options={who.map(([value,label])=>({value,label}))} value={as} onValueChange={pick}/>{inside&&<button className="h-11 px-2 font-semibold text-pine" onClick={()=>sign(false)}>로그인 전 화면 보기</button>}</div>
    <div className="browser" lang="en"><div className="browserbar"><span className="flex gap-2" aria-hidden><i/><i/><i/></span><span className="flex h-7 max-w-[360px] flex-1 items-center justify-center gap-2 rounded-lg bg-well text-[13px] text-soft"><Icon of={Globe} size={14}/>Dida</span><span className="flex min-w-[72px] justify-end text-[13px] font-medium text-soft">{inside&&(as==='agent'?'Pickle':'Maya')}</span></div>
      {inside?<Today key={as} agent={as==='agent'?'Pickle':''}/>:<SignIn key={as} agent={as==='agent'} onIn={()=>sign(true)} go={go}/>}</div>
  </main>
}
