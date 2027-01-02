// The real screens in the middle, and a line from every component to the place
// where it is scored and locked. Nothing here is filled in beforehand.
import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,Circle,CircleArrowUp,Cloud,HardDrive,Lock,Play} from 'lucide-react'
import {GlassButton,GlassTabs} from '@/components/liquid-glass'
import {active,resume,set,shift,state as store,today,useStore} from './store'
import {go,phone,whereIs} from './nav'
import {Device} from './phone'
import {Icon} from './cards'
import {Talk,isClaude} from './agent'
import {all,groups,locks} from './parts'
import {done,rate,useRatings} from './ratings'

const marks={LOCKED:Lock,'IMPROVE-ONLY':CircleArrowUp,OPEN:Circle}
const pages={now:{empty:'brief',menu:'brief',save:'photos',earlier:'brief',status:'photos'}}
const clip=(el,root)=>{
  let {x,y,width:w,height:h}=el.getBoundingClientRect()
  for(let p=el.parentElement;p&&p!==root.parentElement;p=p.parentElement){
    if(!/auto|hidden|scroll/.test(getComputedStyle(p).overflowY)&&p!==root)continue
    const c=p.getBoundingClientRect(),top=Math.max(y,c.y),end=Math.min(y+h,c.bottom)
    y=Math.min(top,c.bottom);h=Math.max(0,end-top)
  }
  return [x,y,w,h]
}

// The iPhone screens of the prototype, in the state that shows every component.
function prepare(group,id){
  set({scope:group,condition:['empty','earlier','status'].includes(id)?id:'ready',chosen:[0,1],linked:!['welcome','connect'].includes(id)&&!(group==='now'&&id==='photos')})
  go(group==='now'&&pages.now[id]||id)
  if(group==='now'&&id==='brief')set({day:shift(today(),-5)})
  if(group==='now'&&id==='menu')setTimeout(()=>{const b=document.querySelector('.rate .device [aria-label=Menu]');b?.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerType:'mouse'}));b?.click()},350)
  resume()
}

// The app's own page, in a frame as large as its window.
function MacFrame({screen,parts,onSize,onFound,onScreen,frame}){
  const [size,setSize]=useState([622,504]),ready=useRef(false),talk=useRef(new Talk()),want=useRef({})
  want.current={screen,parts}
  const post=data=>frame.current?.contentWindow?.postMessage({dida:1,...data},'*')
  useEffect(()=>{
    const hear=async({data,source})=>{
      if(source!==frame.current?.contentWindow||!data?.dida)return
      if(data.size){setSize(data.size);onSize?.()}
      if(data.ready){ready.current=true;post({parts:want.current.parts});post({go:want.current.screen})}
      if(data.found){onFound(data.found);onScreen(data.screen)}
      if(data.forget)talk.current.forget()
      if(data.cancel)talk.current.cancel()
      if(data.ask){
        const {id,text}=data.ask,answer=await talk.current.ask(text,active(store.items),raw=>post({part:{id,raw}}))
        post({id,answer:answer||{none:true}})
      }
    }
    addEventListener('message',hear)
    return ()=>{removeEventListener('message',hear);talk.current.forget()}
  },[])
  useEffect(()=>{if(ready.current){post({parts});post({go:screen})}},[screen])
  return <div className="macwindow" style={{width:size[0],height:size[1]}}><iframe ref={frame} src="./app/index.html" title="Dida Mac 앱" style={{width:size[0],height:size[1]}}/></div>
}

function Row({part,x,on,setOn,missing,onSee,side,style,refer}){
  const r=x||{}
  return <section ref={refer} className="rated" data-id={part.id} data-on={on?'':undefined} data-done={done(r)?'':undefined} data-side={side} style={style} onPointerEnter={()=>setOn(part.id)} aria-label={part.name} title={part.file}>
    <h3 className="m-0 flex items-center gap-2 text-[14px] leading-5 font-semibold"><button className="text-left" onClick={()=>{setOn(part.id);onSee('show')}}>{part.name}</button>{part.play&&<button className="replay" aria-label={part.name+' 다시 보기'} onClick={()=>{setOn(part.id);onSee('play')}}><Icon of={Play} size={12}/></button>}{missing&&<button className="text-[12px] leading-4 font-medium text-pine underline underline-offset-2" onClick={()=>onSee('other')}>{missing}</button>}</h3>
    <p className="m-0 text-[12px] leading-4 text-soft">추천 {locks.find(l=>l[0]===part.rec)[1]}, {part.why}</p>
    <div className="marks">
      <div role="group" aria-label={part.name+' 점수'} className="score">{[1,2,3,4,5].map(n=><button key={n} aria-pressed={r.score===n} data-under={r.score>n?'':undefined} aria-label={n+'점'} onClick={()=>{setOn(part.id);rate(part.id,{score:n})}}>{n}</button>)}</div>
      <div role="group" aria-label={part.name+' 잠금'} className="lock">{locks.filter(([k])=>part.inApp||k!=='LOCKED').map(([k,name,title])=><button key={k} aria-pressed={r.lock===k} data-rec={part.rec===k?'':undefined} data-lock={k} title={title+(part.rec===k?' (추천)':'')} onClick={()=>{setOn(part.id);rate(part.id,{lock:k})}}><Icon of={marks[k]} size={12}/>{name}</button>)}</div>
    </div>
  </section>
}

const WIDE=276,GAP=6,BEZEL=10
export function Rate({dark}){
  const {rated,place}=useRatings(),s=useStore()
  const first=()=>{for(const g of groups){const i=g.screens.findIndex(x=>x.parts.some(p=>!done(rated[p.id])));if(i>=0)return [g.id,i]}return ['mac',0]}
  const [[gid,index],setAt]=useState(()=>['mac',0]),[mode,setMode]=useState('rate'),[alive,setAlive]=useState(false),[on,setOn]=useState(null),[claude,setClaude]=useState(false)
  useEffect(()=>{isClaude().then(setClaude)},[])
  const group=groups.find(g=>g.id===gid),screen=group.screens[index],parts=screen.parts
  const real=gid==='now'&&screen.real&&!alive&&mode==='rate'
  const [found,setFound]=useState({}),stage=useRef(),centre=useRef(),frame=useRef(),rows=useRef({}),[room,setRoom]=useState({w:0,x:0,y:0,cw:0,ch:0}),[heights,setHeights]=useState({}),quiet=useRef(false)
  const spot=useRef();spot.current=gid+index
  const goTo=useCallback((g,i)=>{if(spot.current===g+i)return;setAt([g,i]);setFound({});setOn(null)},[])
  const left=all.filter(p=>!done(rated[p.id])).length,here=parts.filter(p=>!done(rated[p.id])).length

  // Phone screens: set the state, then watch where each component is.
  useEffect(()=>{
    if(gid==='mac'||real)return
    if(quiet.current)quiet.current=false
    else prepare(gid,screen.id)
  },[gid,index,real])
  useEffect(()=>{
    if(gid==='mac')return
    if(real){setFound(Object.fromEntries(parts.filter(p=>p.box).map(p=>[p.id,p.box])));return}
    let timer,last=''
    const look=()=>{
      const device=stage.current?.querySelector('.device')
      if(device){
        const o=device.getBoundingClientRect(),next={}
        for(const p of parts){
          const el=[...device.querySelectorAll(p.at),...(p.at.startsWith('[role=menu')?document.querySelectorAll(p.at):[])].filter(e=>e.getClientRects().length).at(p.at.startsWith('.card')?0:-1)
          if(!el)continue
          const [x,y,w,h]=clip(el,device)
          next[p.id]=[x-o.x,y-o.y,w,h].map(Math.round)
        }
        const text=JSON.stringify(next)
        if(text!==last){last=text;setFound(next)}
      }
      timer=setTimeout(look,60)
    }
    look()
    return ()=>clearTimeout(timer)
  },[gid,index,real])
  // Moving about inside the phone takes the lines along.
  const inside=whereIs(s)
  useEffect(()=>{
    if(gid==='mac'||real)return
    const settled=gid==='now'&&pages.now[screen.id]||screen.id,i=group.screens.findIndex(x=>x.id===inside)
    if(inside!==settled&&i>=0&&i!==index){quiet.current=true;goTo(gid,i)}
  },[inside])

  useLayoutEffect(()=>{
    const measure=()=>{
      if(!stage.current||!centre.current)return
      const a=stage.current.getBoundingClientRect(),b=centre.current.getBoundingClientRect()
      setRoom(r=>{const n={w:Math.round(a.width),x:Math.round(b.x-a.x),y:Math.round(b.y-a.y),cw:Math.round(b.width),ch:Math.round(b.height)};return JSON.stringify(n)===JSON.stringify(r)?r:n})
      setHeights(h=>{const n=Object.fromEntries(Object.entries(rows.current).filter(([,el])=>el).map(([k,el])=>[k,el.offsetHeight]));return JSON.stringify(n)===JSON.stringify(h)?h:n})
    }
    measure()
    const ro=new ResizeObserver(measure);ro.observe(stage.current);ro.observe(centre.current)
    for(const el of Object.values(rows.current))if(el)ro.observe(el)
    return ()=>ro.disconnect()
  },[gid,index,mode,real])

  const edge=gid==='mac'?0:BEZEL
  const side=(room.w-room.cw)/2,wide=mode==='rate'&&side>=WIDE+24+edge
  const sides=useRef({})
  const plan=useMemo(()=>{
    if(!wide||!room.cw)return null
    const key=gid+index+real,seen=parts.filter(p=>found[p.id])
    const spot=p=>{const [x,y,w,h]=found[p.id];return Math.max(0,Math.min(room.ch,y+h*(p.spot??.5)+(p.nudge||0)))}
    // Each line leaves by the nearer edge. Once a screen has settled its labels
    // keep their sides, so that nothing jumps across while it is being rated.
    const old=sides.current[key]
    if(!old||Date.now()-old.since<1500||seen.some(p=>!old[p.id])){
      const at={since:old?.since||Date.now()},count={l:0,r:0},put=(p,k)=>{at[p.id]=k;count[k]++}
      const lean=p=>{const [x,,w]=found[p.id];return p.at==='#squirrel'?0:x-(room.cw-x-w)}
      for(const p of seen)if(Math.abs(lean(p))>24)put(p,lean(p)<0?'l':'r')
      for(const p of seen.filter(p=>!at[p.id]).sort((a,b)=>spot(a)-spot(b)))put(p,count.l<=count.r?'l':'r')
      const most=Math.max(Math.ceil(parts.length/2),Math.floor(room.ch/84))
      for(const [from,to] of [['l','r'],['r','l']])while(count[from]>most){
        const p=seen.filter(p=>at[p.id]===from).sort((a,b)=>Math.abs(lean(a))-Math.abs(lean(b)))[0]
        if(!p)break
        count[from]--;put(p,to)
      }
      for(const p of parts)if(!at[p.id])put(p,count.l<=count.r?'l':'r')
      sides.current[key]=at
    }
    const at=sides.current[key],out={},top={l:0,r:0}
    for(const k of ['l','r']){
      const list=parts.filter(p=>at[p.id]===k),tied=list.filter(p=>found[p.id]&&found[p.id][2]).map(p=>({p,y:spot(p)})).sort((a,b)=>a.y-b.y)
      tied.forEach((t,i)=>{if(i)t.y=Math.max(t.y,tied[i-1].y+7)})
      const loose=list.filter(p=>!tied.some(t=>t.p===p)).map(p=>({p}))
      const row=[...tied,...loose].map(t=>({...t,h:(heights[t.p.id]||76)+GAP}))
      let y=0
      for(const t of row){t.top=Math.max(y,t.y===undefined?0:room.y+t.y-22);y=t.top+t.h}
      let end=Math.max(room.y+room.ch,row.reduce((n,t)=>n+t.h,0))
      for(const t of row.toReversed()){t.top=Math.min(t.top,end-t.h);end=t.top}
      top[k]=Math.max(0,...row.map(t=>t.top+t.h))
      for(const t of row){
        const line=t.y===undefined?null:(()=>{
          const [x,,w]=found[t.p.id],soft=t.p.at==='#squirrel'?w*.3:0
          const labelX=k==='l'?WIDE+4:room.w-WIDE-4,edgeX=k==='l'?room.x-edge:room.x+room.cw+edge,endX=k==='l'?room.x+Math.max(0,x+soft):room.x+Math.min(room.cw,x+w-soft)
          return [labelX,Math.round(t.top+18),edgeX,Math.round(room.y+t.y),Math.round(endX)]
        })()
        out[t.p.id]={side:k,top:Math.round(t.top),line}
      }
    }
    return {at:out,height:Math.max(top.l,top.r,room.y+room.ch)}
  },[found,room,heights,wide,gid,index,real])

  const see=part=>what=>{
    if(what==='other')return setAlive(!alive)
    if(gid==='mac'){frame.current?.contentWindow?.postMessage({dida:1,...(what==='play'?{play:part.play}:{show:part.at})},'*');return}
    ;[...stage.current.querySelectorAll('.device '+part.at.split(',')[0])].at(-1)?.scrollIntoView({block:'center',behavior:'smooth'})
  }
  const next=()=>{
    const flat=groups.flatMap(g=>g.screens.map((x,i)=>[g.id,i,x])),now=flat.findIndex(([g,i])=>g===gid&&i===index)
    const to=[...flat.slice(now+1),...flat.slice(0,now)].find(([,,x])=>x.parts.some(p=>!done(rated[p.id])))
    if(to)goTo(to[0],to[1])
  }
  // Digits score, Q W E lock. A finished component hands over to the one below it.
  useEffect(()=>{
    if(mode!=='rate')return
    const key=e=>{
      if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,select,.device,[role=tablist],[role=radiogroup]'))return
      const order=plan?[...parts].sort((a,b)=>(plan.at[a.id].side+String(plan.at[a.id].top).padStart(5,0)).localeCompare(plan.at[b.id].side+String(plan.at[b.id].top).padStart(5,0))):parts
      const i=Math.max(0,order.findIndex(p=>p.id===on)),part=order[i]
      let change
      if(/^[1-5]$/.test(e.key))change={score:+e.key}
      const k=['q','w','e'].indexOf(e.key.toLowerCase())
      const code=['KeyQ','KeyW','KeyE'].indexOf(e.code)
      if(k>=0||code>=0)change={lock:locks[k>=0?k:code][0]}
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();setOn(order[(i+(e.key==='ArrowDown'?1:-1)+order.length)%order.length].id);return}
      if(!change||change.lock==='LOCKED'&&!part.inApp)return
      e.preventDefault()
      setOn(part.id)
      const was=rated[part.id]||{},field=Object.keys(change)[0]
      if(was[field]!==change[field])rate(part.id,change)
      const full={...was,...change}
      if(done(full)){const rest=[...order.slice(i+1),...order.slice(0,i)].find(p=>!done(rated[p.id]));if(rest)setOn(rest.id)}
    }
    addEventListener('keydown',key)
    return ()=>removeEventListener('keydown',key)
  },[mode,plan,parts,on,rated])

  const lit=on&&found[on],rowsOf=parts.map(p=>{
    const missing=gid==='now'&&!found[p.id]&&(real?'움직이는 판에서 보기':p.box&&screen.real?'실제 화면에서 보기':'')
    return <Row key={p.id} part={p} x={rated[p.id]} on={on===p.id} setOn={setOn} missing={missing} onSee={see(p)} side={plan?.at[p.id].side} refer={el=>{rows.current[p.id]=el}}
      style={plan?{position:'absolute',top:plan.at[p.id].top,[plan.at[p.id].side==='l'?'left':'right']:0,width:WIDE}:undefined}/>
  })
  return <main className="view rate px-6 pb-8 max-[599px]:px-4">
    <div className="ratebar">
      <GlassTabs aria-label="모드" options={[{value:'try',label:'써 보기'},{value:'rate',label:'매기기'}]} value={mode} onValueChange={setMode}/>
      <GlassTabs aria-label="기기" options={groups.map(g=>({value:g.id,label:g.title}))} value={gid} onValueChange={g=>goTo(g,0)}/>
      <div className="flex items-center gap-1"><button className="step" aria-label="이전 화면" disabled={!index} onClick={()=>goTo(gid,index-1)}><Icon of={ChevronLeft}/></button>
        <select aria-label="화면" value={index} onChange={e=>goTo(gid,+e.target.value)} className="num h-11 w-[204px] rounded-xl border border-edge bg-surface px-3 text-[16px]">{group.screens.map((x,i)=>{const n=x.parts.filter(p=>!done(rated[p.id])).length;return <option key={x.id} value={i}>{x.title}{n?' · '+n:' ✓'}</option>})}</select>
        <button className="step" aria-label="다음 화면" disabled={index===group.screens.length-1} onClick={()=>goTo(gid,index+1)}><Icon of={ChevronRight}/></button></div>
      {gid==='now'&&screen.real&&mode==='rate'&&<GlassTabs aria-label="보는 것" options={[{value:'real',label:'실제 화면'},{value:'live',label:'움직이는 판'}]} value={alive?'live':'real'} onValueChange={v=>setAlive(v==='live')}/>}
      <div className="num ml-auto flex items-center gap-4" aria-live="polite"><span className="flex items-center gap-1.5 text-[13px] text-soft" data-place={place}><Icon of={place==='browser'?HardDrive:Cloud} size={16}/>{{browser:'이 브라우저에 저장',saving:'저장 중',page:'저장됨'}[place]}</span>
        <button className="left" data-left={left} onClick={next} disabled={!left}>{left?<>남은 컴포넌트 <b>{left}</b><Icon of={ArrowRight} size={16}/></>:'모두 매겼습니다'}</button></div>
    </div>
    <div ref={stage} className="ratestage" data-wide={wide?'':undefined} style={plan?{height:plan.height}:undefined}>
      <div ref={centre} className="ratecentre">
        {gid==='mac'?<MacFrame screen={screen.id} parts={parts.map(({id,at})=>({id,at}))} frame={frame} onFound={setFound} onScreen={id=>{const i=group.screens.findIndex(x=>x.id===id);if(i>=0)setAt(a=>{if(a[0]!=='mac'||a[1]===i)return a;return a})}}/>:
          real?<img className="realphone" src={'./real/'+screen.real+(['photos','brief','empty'].includes(screen.real)?dark?'-dark':'-light':'')+'.webp'} alt={'실제 iPhone 앱의 '+screen.title} draggable="false"/>:<Device/>}
        {mode==='rate'&&lit&&<div className="ring" style={{left:lit[0],top:lit[1],width:lit[2],height:lit[3]}}/>}
      </div>
      {plan&&<svg className="lines" width={room.w} height={plan.height} aria-hidden>{parts.map(p=>{const l=plan.at[p.id].line;return l&&<g key={p.id} data-line={p.id} data-on={on===p.id?'':undefined} data-done={done(rated[p.id])?'':undefined}><polyline points={l[0]+','+l[1]+' '+l[2]+','+l[3]+' '+l[4]+','+l[3]}/><circle cx={l[4]} cy={l[3]} r="3"/></g>})}</svg>}
      {mode==='rate'&&(wide?rowsOf:<div className="ratelist">{rowsOf}</div>)}
    </div>
    {mode==='try'&&gid==='mac'&&<p className="mt-4 mb-0 text-center text-[12px] leading-5 text-soft">{claude?'말을 걸면 Claude가 답합니다':'말을 걸면 예시 대답이 나옵니다'}</p>}
    {mode==='rate'&&<p className="num mt-4 mb-0 flex min-h-5 flex-wrap justify-center gap-x-6 text-[12px] leading-5 text-soft">{on&&byId(on)?.file&&<code className="font-sans">{byId(on).file}</code>}<span className="max-[1099px]:hidden">1–5 점수, Q 잠금, W 개선만, E 자유, ↑↓ 이동</span></p>}
  </main>
}
const byId=id=>all.find(p=>p.id===id)
