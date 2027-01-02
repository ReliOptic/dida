// A file as it looks on the iPhone and in the inspector.
import {useEffect,useRef,useState} from 'react'
import {Archive,AudioLines,FileText,Film,Image as Picture,Link2,MessageSquare,NotebookText,Play,Pause,Presentation,Sheet,Braces,FolderOpen} from 'lucide-react'
import {cardFor} from './store'

export const symbols={photo:Picture,video:Film,audio:AudioLines,table:Sheet,code:Braces,archive:Archive,slides:Presentation,text:FileText,document:FileText,link:Link2,note:NotebookText,folder:FolderOpen}
export const Icon=({of:Of,size=18,...rest})=><Of size={size} strokeWidth={1.5} aria-hidden {...rest}/>
export const symbolOf=item=>item.source==='Slack'?MessageSquare:symbols[cardFor(item)]
const clock=s=>Math.floor(s/60)+':'+String(Math.round(s%60)).padStart(2,'0')
export const host=item=>{try{return new URL(item.url).hostname.replace('www.','')}catch{return ''}}
export const typeOf=item=>item.name.includes('.')?item.name.split('.').at(-1).toUpperCase():''

const Badge=({children,className=''})=><span className={'num absolute rounded-full bg-surface/90 px-2 py-1 text-[12px] leading-4 font-medium text-ink '+className}>{children}</span>

export function Wave({peek,live=false}){
  const [on,setOn]=useState(false),[at,setAt]=useState(0),audio=useRef()
  useEffect(()=>()=>audio.current?.pause(),[])
  function toggle(e){
    e.stopPropagation()
    if(!audio.current){
      audio.current=new Audio(peek.url)
      audio.current.ontimeupdate=()=>setAt(audio.current.currentTime/peek.seconds)
      audio.current.onended=()=>{setOn(false);setAt(0)}
    }
    if(on)audio.current.pause();else audio.current.play().catch(()=>setOn(false))
    setOn(!on)
  }
  return <div className="flex h-full w-full items-center gap-3 px-4">
    {live&&<button aria-label={on?'Pause':'Play'} onClick={toggle} className="grid size-11 shrink-0 place-items-center rounded-full bg-action text-white"><Icon of={on?Pause:Play}/></button>}
    <svg viewBox="0 0 192 48" preserveAspectRatio="none" className="h-12 min-w-0 flex-1 text-pine" aria-hidden>
      {peek.bars.map((b,i)=><rect key={i} x={i*4} y={24-Math.max(1,b*23)} width="2.4" height={Math.max(2,b*46)} rx="1.2" fill="currentColor" opacity={at&&i/48>at?.32:1}/>)}
    </svg>
  </div>
}

// The inside of a card. `live` also plays sound and film.
export function Inside({item,live=false,wide=false}){
  const look=cardFor(item),p=item.peek||{}
  const mark=<div className="grid h-full place-items-center content-center gap-2 text-pine"><Icon of={symbolOf(item)} size={28}/>{typeOf(item)&&look!=='link'&&look!=='note'&&<span className="text-[12px] leading-4 font-semibold">{typeOf(item)}</span>}</div>
  if(look==='photo'&&p.image)return <><img src={p.image} alt="" draggable="false" className="size-full object-cover"/></>
  if(look==='video'&&p.image)return live?<video src={p.url} poster={p.image} controls playsInline className="size-full bg-black object-contain"/>:
    <><img src={p.image} alt="" draggable="false" className="size-full object-cover"/><span className="absolute top-1/2 left-1/2 grid size-12 -translate-1/2 place-items-center rounded-full bg-black/50 text-white"><Icon of={Play}/></span><Badge className="right-2 top-2">{clock(p.seconds)}</Badge></>
  if(look==='document'&&p.look==='paper')return <><div className="absolute inset-x-0 top-4 bottom-0 flex justify-center overflow-hidden"><img src={p.image} alt="" draggable="false" className="h-fit rounded-sm shadow-md" style={{width:live?272:wide?200:120}}/></div><Badge className="right-2 top-2">{p.pages===1?'1 page':p.pages+' pages'}</Badge></>
  if(look==='audio'&&p.bars)return <><Wave peek={p} live={live}/><Badge className="right-2 top-2">{clock(p.seconds)}</Badge></>
  if(look==='table')return <div className="absolute inset-x-3 top-3 bottom-0 overflow-hidden rounded-t-lg bg-surface text-[11px] leading-4">{p.rows.map((r,i)=><div key={i} className={'num grid auto-cols-fr grid-flow-col border-b border-edge '+(i?'':'font-semibold text-pine')}>{r.slice(0,wide||live?4:2).map((c,k)=><span key={k} className={'truncate px-2 py-1 '+(i&&/^[\d.,]+$/.test(c)?'text-right':'')}>{c}</span>)}</div>)}</div>
  if(look==='code')return <pre className="absolute inset-x-3 top-3 bottom-0 m-0 overflow-hidden rounded-t-lg bg-surface p-2 font-mono text-[11px] leading-4 text-ink">{p.lines.join('\n')}</pre>
  if(look==='archive')return <><ul className="absolute inset-x-3 top-3 bottom-0 overflow-hidden rounded-t-lg bg-surface p-2 text-[11px] leading-5">{p.entries.slice(0,8).map(n=><li key={n} className="truncate">{n}</li>)}</ul><Badge className="right-4 top-4 bg-well">{p.entries.length} files</Badge></>
  if(look==='slides')return <><div className={'absolute aspect-video rounded-lg bg-action p-4 text-white '+(wide&&!live?'top-3 bottom-3 left-1/2 -translate-x-1/2':'inset-x-4 top-4')}><b className="block font-semibold">{p.title}</b><span className="text-[12px] opacity-80">{p.line}</span></div><Badge className="right-6 bottom-2">{p.pages===1?'1 page':p.pages+' slides'}</Badge></>
  if(look==='text')return <div className="absolute inset-x-4 top-3 bottom-0 overflow-hidden rounded-t-lg bg-surface p-3 text-[12px] leading-4 text-soft">{p.lines.map((l,i)=><p key={i} className={'m-0 mb-1 '+(i?'':'text-[13px] font-semibold text-ink')}>{l}</p>)}</div>
  return mark
}

export function Card({item,wide,onOpen,hidden}){
  const look=cardFor(item),full=(look==='photo'||look==='video')&&item.peek?.image
  const label=item.name.replace(/\.md$/,item.url?'':'.md')
  return <button data-item={item.id} data-look={look} aria-label={label} onClick={e=>onOpen(item,e.currentTarget)} className={'card w-full '+(wide?'h-[188px]':'h-[180px]')} style={{visibility:hidden?'hidden':undefined}}>
    {look==='note'?<div className="flex h-full flex-col gap-2 p-4"><span className="flex items-center gap-2 text-[12px] leading-4 font-medium text-pine"><Icon of={symbolOf(item)} size={16}/>{item.source}</span><b className="line-clamp-2 text-[17px] leading-[22px] font-semibold">{label}</b>{item.excerpt&&<span className="line-clamp-4 text-soft">{item.excerpt}</span>}</div>:
    full?<div className="absolute inset-0 bg-well"><Inside item={item} wide={wide}/><Badge className="bottom-3 left-3 max-w-[calc(100%-24px)] truncate">{label}</Badge></div>:
    <div className="flex h-full flex-col"><div className="relative min-h-0 flex-1 bg-well"><Inside item={item} wide={wide}/>{look==='link'&&<Badge className="top-2 left-2 max-w-[calc(100%-16px)] truncate">{host(item)}</Badge>}</div><div className="px-3 py-2"><b className="block truncate leading-5 font-semibold">{label}</b><span className="block text-[12px] leading-4 text-soft">{item.remoteId?'Google Drive':'Waiting'}</span></div></div>}
  </button>
}
