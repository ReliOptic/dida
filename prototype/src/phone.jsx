import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {BatteryFull,BookOpen,ChevronLeft,FolderOpen,Images,Signal,Wifi,WifiOff,X} from 'lucide-react'
import {followGlass,GlassButton} from '@/components/liquid-glass'
import {GlassTabBar,GlassTabBarPanel} from '@/components/liquid-glass/glass-tab-bar'
import {SLIDE,SETTLE,spring,useDrag} from './feel'
import {Icon,Inside} from './cards'
import {active,cardFor,dayName,resume,set,useStore,when} from './store'
import {back,gone,keep,phone} from './nav'
import {Brief,Filter,Library,Photos} from './screens'
import {Connect,Consent,Home,Shortcuts,Welcome} from './outside'
import {pages,Disconnect,Pair} from './settings'
import {Share} from './flows'
import {Hand,PlayDrawer} from './exits'

export function StatusBar(){
  const {condition}=useStore()
  return <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-[54px] items-center justify-between px-8 pt-2 text-[15px] font-semibold"><span className="num">9:41</span><span className="flex items-center gap-1.5"><Icon of={Signal} size={16}/><Icon of={condition==='offline'?WifiOff:Wifi} size={16}/><Icon of={BatteryFull} size={20}/></span></div>
}
export const Round=({label,icon,onClick,...rest})=><GlassButton aria-label={label} onClick={onClick} className="size-11 px-0" {...rest}><Icon of={icon} size={18}/></GlassButton>

// A pushed page. It can be caught on its way in, on its way out, or from the edge.
function Page({entry,children}){
  const ref=useRef(),move=useRef(),grab=useRef(0)
  const width=()=>ref.current.offsetWidth
  useLayoutEffect(()=>{
    const el=ref.current,w=width()
    move.current=spring(entry.instant?0:w,x=>{
      el.style.transform=x?'translateX('+x+'px)':''
      const under=el.previousElementSibling
      if(under)under.style.transform=x>0&&x<w?'translateX('+(x/w-1)*w*.28+'px)':''
      followGlass(el)
    })
    if(!entry.instant){el.style.transform='translateX('+w+'px)';move.current.to(0)}
    return ()=>{move.current.stop();const under=el.previousElementSibling;if(under)under.style.transform=''}
  },[])
  useEffect(()=>{if(entry.leaving)move.current.to(width(),{then:()=>gone(entry.key)})},[entry.leaving])
  useDrag(ref,{axis:'x',
    start:e=>{
      const moving=move.current.x>1
      if(!moving&&e.clientX-ref.current.getBoundingClientRect().left>32)return false
      grab.current=move.current.x
      if(moving)move.current.hold()
    },
    move:by=>move.current.hold(Math.max(0,grab.current+by)),
    end(by,speed){
      if(speed>400||(speed>-200&&move.current.x>width()/2)){move.current.to(width(),{speed,then:()=>gone(entry.key)});if(!entry.leaving)back()}
      else{move.current.to(0,{speed});keep(entry.key)}
    }})
  return <section ref={ref} className="screen still" style={{touchAction:'pan-y'}}>{children}</section>
}

export function Header({title}){
  return <header className="absolute inset-x-0 top-0 z-20 flex h-[112px] items-end bg-ground px-4 pb-3"><Round label="Back" icon={ChevronLeft} onClick={back}/><h2 className="flex-1 pr-11 text-center text-[17px] leading-[44px] font-semibold">{title}</h2></header>
}

export function Sheet({title,children,close=()=>phone({sheet:null}),tall,dark,tools}){
  const ref=useRef(),veil=useRef(),move=useRef(),grab=useRef(0)
  const height=()=>ref.current.offsetHeight
  useLayoutEffect(()=>{
    const h=height()
    move.current=spring(h,y=>{
      ref.current.style.transform='translateY('+Math.max(-12,y)+'px)'
      veil.current.style.opacity=1-Math.min(1,y/h)
      followGlass(ref.current)
    })
    ref.current.style.transform='translateY('+h+'px)'
    move.current.to(0)
    ref.current.focus({preventScroll:true})
    return ()=>move.current.stop()
  },[])
  const leave=speed=>move.current.to(height(),{speed,then:close})
  useDrag(ref,{axis:'y',
    start:e=>{if(!e.target.closest('[data-grip]')&&move.current.x<1)return false;grab.current=move.current.x;move.current.hold()},
    move:by=>{const y=grab.current+by;move.current.hold(y<0?y*.2:y)},
    end:(by,speed)=>speed>500||(speed>-200&&move.current.x>height()*.4)?leave(speed):move.current.to(0,{speed})})
  return <>
    <div ref={veil} onClick={()=>leave()} className="absolute inset-0 z-40 bg-black/40" style={{opacity:0}}/>
    <section ref={ref} role="dialog" aria-label={title} tabIndex={-1} onKeyDown={e=>e.key==='Escape'&&leave()} className={'absolute inset-x-0 bottom-0 z-40 flex flex-col rounded-t-[32px] outline-none '+(dark?'h-[88%] bg-[#111112] text-white':'bg-ground pb-8 '+(tall?'h-[88%]':'max-h-[88%]'))}>
      <div data-grip="" className="flex shrink-0 touch-none flex-col items-center pt-2 select-none"><span className={'h-1 w-9 rounded-full '+(dark?'bg-white/40':'bg-ink/20')}/><div className="flex w-full items-center px-4 pt-2"><h2 className="flex-1 pl-1 text-[20px] leading-7 font-semibold">{title}</h2>{tools}{dark?<button aria-label="Close" className="grid size-11 place-items-center rounded-full" onClick={()=>leave()}><Icon of={X}/></button>:<Round label="Close" icon={X} onClick={()=>leave()}/>}</div></div>
      <div className={'min-h-0 flex-1 '+(dark?'pt-2':'overflow-auto px-4 pt-4')}>{children}</div>
    </section>
  </>
}

// The card grows where it lies, and goes back there. Drag the picture down at any time.
const HERO=360,FULL=1000
function Detail({entry,frame}){
  const s=useStore(),item=s.items.find(x=>x.id===entry.item)
  const body=useRef(),veil=useRef(),tools=useRef(),hero=useRef(),move=useRef(),shift=useRef(),from=useRef(),grab=useRef([0,0]),origin=useRef()
  const source=()=>{
    // The same file can lie on the shelf and in its day. Go back to the one that was tapped.
    if(!origin.current?.isConnected){const all=[...frame.current.querySelectorAll('[data-item="'+CSS.escape(entry.item)+'"]')];origin.current=all.find(x=>x.closest('button')===document.activeElement)||all[0]}
    const box=frame.current.getBoundingClientRect(),card=origin.current?.getBoundingClientRect()
    if(card&&card.bottom>box.top&&card.top<box.bottom)return {x:card.left-box.left,y:card.top-box.top,w:card.width,h:card.height}
    return {x:box.width*.2,y:box.height*.5,w:box.width*.6,h:180}
  }
  function paint(){
    const el=body.current
    if(!el||!move.current)return
    const p=move.current.x/FULL,q=Math.max(0,Math.min(1.02,p)),{x,y,w,h}=from.current,W=el.offsetWidth,H=el.offsetHeight
    const k=w/W*(1-q)+q,high=Math.min(H,h*(1-q)/k+H*q),top=Math.max(0,(HERO-h/k)/2)*(1-q)
    el.style.transform='translate('+x*(1-q)+'px,'+(y*(1-q)-top*k+(shift.current?.x||0))+'px) scale('+k+')'
    el.style.clipPath='inset('+top+'px 0 '+Math.max(0,H-top-high)+'px 0 round '+24/k*(1-q*.2)+'px)'
    veil.current.style.opacity=q
    tools.current.style.opacity=Math.max(0,q*5-4)
    tools.current.style.visibility=q>.8?'':'hidden'
  }
  useLayoutEffect(()=>{
    from.current=source()
    move.current=spring(entry.instant?FULL:0,paint);shift.current=spring(0,paint)
    paint()
    if(!entry.instant)move.current.to(FULL,{with:SLIDE})
    return ()=>{move.current.stop();shift.current.stop()}
  },[])
  function shut(speed){
    from.current=source()
    shift.current.to(0,{with:SLIDE})
    move.current.to(0,{with:SETTLE,speed,then:()=>gone(entry.key)})
  }
  useEffect(()=>{if(entry.leaving)shut()},[entry.leaving])
  useDrag(hero,{axis:'y',
    start:()=>{grab.current=[move.current.x,shift.current.x];move.current.hold();shift.current.hold()},
    move:by=>{const y=grab.current[1]+by;shift.current.hold(y<0?y*.2:y*.7);move.current.hold(Math.max(380,Math.min(FULL,grab.current[0]-Math.max(0,by)*1.1)))},
    end:(by,speed)=>{if(speed>500||(speed>-200&&by>140)){if(entry.leaving)shut();else back()}else{shift.current.to(0,{speed,with:SLIDE});move.current.to(FULL,{with:SLIDE});keep(entry.key)}}})
  if(!item)return null
  const lost=s.condition==='error',away=s.condition==='offline'&&!item.peek?.image&&!item.peek?.url
  const facts=[['Saved',when(item.day)],['Kind',{photo:'Photo',video:'Video',audio:'Sound',table:'Spreadsheet',code:'Code',archive:'Archive',slides:'Slides',text:'Text',document:'Document',link:'Link',note:'Note'}[cardFor(item)]],['From',item.url?item.source:'Your Mac'],...(item.url?[]:[['Size',item.size>1e6?(item.size/1e6).toFixed(1)+' MB':Math.max(1,Math.round(item.size/1000))+' KB']])]
  return <section className="absolute inset-0 z-10" aria-label={item.name}>
    <div ref={veil} className="absolute inset-0 bg-ground"/>
    <div ref={body} className="absolute inset-0 origin-top-left bg-ground">
      <div ref={hero} data-part="hero" className="relative cursor-grab touch-none overflow-hidden bg-well select-none" style={{height:HERO}}><Inside item={item} live wide/></div>
      <div className="px-4 pt-5">
        <h2 className="text-[22px] leading-7 font-semibold">{item.name.replace(/\.md$/,item.url?'':'.md')}</h2>
        {item.excerpt&&<p className="mt-2 text-soft">{item.excerpt}</p>}
        <dl className="group mt-4">{facts.map(([k,v])=><div key={k} className="num flex min-h-11 items-center justify-between px-4"><dt className="text-soft">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>)}</dl>
        <p className="hint num">{lost?'This file was moved or deleted in Drive':away?'Not kept on this iPhone. It opens when you’re back online.':'Dida/'+item.parent}</p>
      </div>
    </div>
    <div ref={tools}>
      <div className="absolute top-[56px] left-4"><Round label="Close" icon={X} onClick={back}/></div>
      <div data-part="acts" className="absolute inset-x-4 bottom-8 flex gap-3">
        <GlassButton size="lg" material="tinted" disabled={lost||away} className="flex-1 bg-action text-white">{item.url?'Open in '+(item.source==='Link'?'Safari':item.source):'Open in Drive'}</GlassButton>
        <GlassButton size="lg">Share</GlassButton>
      </div>
    </div>
  </section>
}

const covers={welcome:Welcome,connect:Connect}
const sheets={consent:Consent,filter:Filter,disconnect:Disconnect,pair:Pair,hand:Hand,play:PlayDrawer}
export function Device(){
  const s=useStore(),p=s.phone,frame=useRef()
  const tabs=[['photos','Photos',Images],['brief','Brief',BookOpen],...(s.scope==='next'?[['library','Library',FolderOpen]]:[])]
  const top=p.stack.findLast(x=>!x.leaving),Cover=covers[p.cover],Over=sheets[p.sheet]
  const open=item=>phone(q=>({stack:[...q.stack,{id:'detail',key:'d'+item.id+Date.now(),item:item.id}]}))
  const shown=p.stack.find(x=>x.id==='detail')?.item
  return <div ref={frame} className="device" lang="en" data-screen={p.sheet||p.outside||p.cover||top?.id||(p.month&&p.tab==='brief'?'calendar':p.tab)}>
    <StatusBar/>
    {p.outside?({home:<Home/>,shortcuts:<Shortcuts/>,share:<Share/>}[p.outside]):Cover?<Cover/>:<>
      <section className="screen" inert={!!top||!!p.sheet}>
        <GlassTabBar items={tabs.map(([value,label,icon])=>({value,label,icon:<Icon of={icon}/>}))} value={p.tab} onValueChange={tab=>phone({tab,search:false,month:false,menu:false})} className="absolute bottom-6 left-1/2 z-20 -translate-x-1/2" aria-label="Tabs">
          <GlassTabBarPanel keepMounted={false} value="photos"><Photos/></GlassTabBarPanel>
          <GlassTabBarPanel keepMounted={false} value="brief"><Brief open={open} shown={shown}/></GlassTabBarPanel>
          {s.scope==='next'&&<GlassTabBarPanel keepMounted={false} value="library"><Library open={open} shown={shown}/></GlassTabBarPanel>}
        </GlassTabBar>
      </section>
      {p.stack.map(x=>{const Body=pages[x.id];return x.id==='detail'?<Detail key={x.key} entry={x} frame={frame}/>:<Page key={x.key} entry={x}><Body entry={x}/></Page>})}
    </>}
    {Over&&<Over/>}
  </div>
}
