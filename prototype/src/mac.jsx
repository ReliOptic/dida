import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,ArrowUp,Cloud,CloudUpload,FileUp,Folder,Image as Picture,Link2,MessageCircle,SlidersHorizontal,Square,X} from 'lucide-react'
import {player} from 'product/player.js'
import {connectDrop} from 'product/drop.js'
import {signs,reactionTo,kind} from 'product/sign.js'
import {durationOf} from 'product/animate.js'
import {count} from 'product/files.js'
import {conversation} from 'product/conversation.js'
import {groupOf,linkInfo} from 'product/archive.js'
import {GlassButton,GlassTabs} from '@/components/liquid-glass'
import {GlassInput} from '@/components/liquid-glass/glass-input'
import {RangeSlider} from '@/components/liquid-glass/controls/RangeSlider'
import {extension,filesOf,linkFile,samples,sets} from './files'
import {active,add,briefOn,cardFor,medium,set,shift,state,today,useStore,waiting,when} from './store'
import {phone} from './nav'
import {Talk,isClaude} from './agent'
import {spring,still} from './feel'
import {Card,Icon} from './cards'

export const moves={wash:'얼굴을 씻는다',cache:'땅에 묻는다',scout:'주위를 살핀다',snack:'도토리를 먹는다',look:'들여다보고 만다'}
const cardNames={photo:'사진',video:'영상',audio:'소리',table:'표',code:'코드',archive:'묶음',slides:'슬라이드',text:'글',document:'문서',link:'링크',note:'노트'}
export {cardNames}

// What main.js does with a drop, without its file system.
let dida,busy=false,lastDrop=0,say=()=>{}
async function displaySigns(groups,id){
  for(const [i,{file,label,count}] of groups.entries()){
    if(id!==lastDrop)return
    set({sign:{label,count}})
    dida.receive(file,count,i>0)
    await new Promise(ok=>setTimeout(ok,i?1450:1800))
  }
}
function release(action,reaction){set({sign:null});dida.stop();dida.act(action,false,reaction)}
function refuse(error,name){dida.act('look');say(error.message);set({last:{error:error.message,name,at:Date.now()}})}
export async function accept(files,share){
  if(busy)return
  busy=true
  const id=++lastDrop,groups=signs(share?[new File([],share.source+'.url',{type:'text/uri-list'})]:files),reaction=share?'scout':reactionTo(groups)
  say('Saving '+count(files.length,'item')+'…')
  set({last:null})
  try{
    const [{saved,skipped,batch}]=await Promise.all([add(files,share),displaySigns(groups,id)])
    const ok=saved.length>0
    release(ok?'stash':'look',ok?reaction:'')
    say(share?ok?'Link saved · on its way to Drive':'You already have that link':ok?(waiting(state.items)?'Saved · '+waiting(state.items)+' on the way to Drive':'Everything is in Drive'):'You already have that')
    set({last:{ids:saved.map(x=>x.id),name:files[0].name,groups,reaction:ok?reaction:'look',skipped,info:batch[0],at:Date.now()}})
  }catch(e){release('look','');refuse(e)}
  busy=false
}
function shareLink(url){
  try{
    const info=linkInfo(url),{note,file}=linkFile(url,samples.find(s=>s.link===url)?.name)
    accept([file],{url:info.url,source:info.source,excerpt:note.excerpt})
  }catch(e){refuse(e,url)}
}

// Samples arrive as drag events, so they pass through the product's own drop code.
async function parcel(sample){
  const base={dropEffect:'',getData:()=>'',items:[],files:[]}
  if(sample.link)return {...base,types:['text/uri-list'],getData:t=>t==='text/uri-list'?sample.link:''}
  if(sample.folder)return {...base,types:['Files'],items:[{webkitGetAsEntry:()=>({isDirectory:true})}]}
  return {...base,types:['Files'],files:await filesOf(sample)}
}
function fire(type,x,y,dataTransfer){
  const e=new MouseEvent(type,{clientX:x,clientY:y,bubbles:true,cancelable:true})
  Object.defineProperty(e,'dataTransfer',{value:dataTransfer})
  ;(document.elementFromPoint(x,y)||document.body).dispatchEvent(e)
}
function paws(){
  const box=document.querySelector('.pet').getBoundingClientRect()
  for(const [x,y] of [[.42,.55],[.42,.66],[.5,.6],[.36,.5],[.5,.75]])if(dida.hit(x,y))return [box.left+box.width*x,box.top+box.height*y]
  return [box.left+box.width*.45,box.top+box.height*.6]
}

function Tray(){
  const [tab,setTab]=useState('Photos'),[lift,setLift]=useState(null),ghost=useRef(),drag=useRef()
  const list=samples.filter(s=>s.set===tab)
  const place=(x,y)=>{if(ghost.current)ghost.current.style.transform='translate('+(x-40)+'px,'+(y-22)+'px)'}
  async function fly(sample,el){
    if(busy)return
    const data=await parcel(sample),from=el.getBoundingClientRect(),pet=document.querySelector('.pet')
    if(innerWidth<1120)pet.scrollIntoView({block:'center',behavior:still()?'instant':'smooth'})
    setLift(sample)
    const x0=from.left+40,y0=from.top+22
    requestAnimationFrame(()=>{
      const go=spring(0,p=>{
        const [x1,y1]=paws(),t=Math.min(1,p/1000),x=x0+(x1-x0)*t,y=y0+(y1-y0)*t-Math.sin(t*Math.PI)*90
        place(x,y);if(t>.5)fire('dragover',x,y,data)
      })
      go.to(1000,{with:{omega:9,zeta:1},then:()=>{const [x,y]=paws();fire('dragover',x,y,data);fire('drop',x,y,data);setLift(null)}})
    })
  }
  useEffect(()=>{
    const move=e=>{
      const d=drag.current
      if(!d||e.pointerId!==d.id)return
      if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;d.on=true;setLift(d.sample);parcel(d.sample).then(v=>d.data=v)}
      requestAnimationFrame(()=>place(e.clientX,e.clientY))
      if(d.data)fire('dragover',e.clientX,e.clientY,d.data)
    }
    const up=async e=>{
      const d=drag.current
      if(!d||e.pointerId!==d.id)return
      drag.current=null
      if(!d.on)return
      d.el.dataset.dragged='';setTimeout(()=>delete d.el.dataset.dragged,0)
      setLift(null)
      if(e.type==='pointerup'){d.data??=await parcel(d.sample);fire('dragover',e.clientX,e.clientY,d.data);fire('drop',e.clientX,e.clientY,d.data)}
      window.dispatchEvent(new Event('dragend'))
    }
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up)
    return ()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)}
  },[])
  return <div className="tray flex flex-col gap-3">
    <div className="-mx-4 flex overflow-x-auto px-4 py-1"><GlassTabs aria-label="샘플 종류" options={sets.map(([value,label])=>({value,label}))} value={tab} onValueChange={setTab}/></div>
    <div className="flex gap-2 overflow-x-auto pb-1"><label className="chip relative shrink-0 cursor-pointer focus-within:outline-2"><Icon of={FileUp} className="text-pine"/>내 파일<input type="file" multiple className="sr-only" onChange={e=>{const f=[...e.target.files];e.target.value='';if(f.length)accept(f)}}/></label>{list.map(s=><button key={s.name} className="chip shrink-0" title={s.about} data-sample={s.name} data-lifted={lift===s?'':undefined}
      onPointerDown={e=>{if(e.button===0&&!busy)drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,sample:s,el:e.currentTarget}}}
      onClick={e=>{if(!('dragged' in e.currentTarget.dataset))fly(s,e.currentTarget)}}><b className="num grid h-7 min-w-9 place-items-center rounded-md bg-well px-1.5 text-[12px] font-semibold text-pine">{extension(s)}</b>{s.name.replace(/\.[^.]+$/,'')}</button>)}</div>
    {lift&&<div ref={ghost} className="flying chip" aria-hidden style={{transform:'translate(-200px,-200px)'}}><b className="grid h-7 min-w-9 place-items-center rounded-md bg-well px-1.5 text-[12px] font-semibold text-pine">{extension(lift)}</b>{lift.name.replace(/\.[^.]+$/,'')}</div>}
  </div>
}

function Board({look,setLook,hidden}){
  const s=useStore(),list=active(s.items),brief=briefOn(s.items,today()),left=waiting(s.items),[tune,setTune]=useState(false)
  const days=Array.from({length:7},(_,i)=>shift(today(),i-6)),counts=days.map(d=>list.filter(x=>x.day===d).length),top=Math.max(...counts,1)
  return <aside id="board" lang="en" hidden={hidden} style={{opacity:look.board/100}}><div className="panel flex flex-col p-5">
    <div className="flex items-center justify-between"><h2 className="text-[20px] leading-7 font-semibold">Today</h2><GlassButton aria-label="Size and opacity" aria-expanded={tune} material="tinted" className="size-10 bg-well px-0 text-ink" onClick={()=>setTune(!tune)}><Icon of={SlidersHorizontal}/></GlassButton></div>
    <span className="num text-soft">{when(today())}</span>
    {tune&&<div className="fade flex flex-col gap-4 py-4"><RangeSlider label="Dida size" min={60} max={120} value={look.size} onChange={size=>setLook({...look,size})} color="#2f9e62"/><RangeSlider label="Dida opacity" min={40} max={100} value={look.pet} onChange={pet=>setLook({...look,pet})} color="#2f9e62"/><RangeSlider label="Board opacity" min={40} max={100} value={look.board} onChange={board=>setLook({...look,board})} color="#2f9e62"/></div>}
    <p className="num mt-4 flex items-baseline gap-2"><b className="text-[48px] leading-[52px] font-medium tracking-[-.02em]">{brief.entries.length}</b><span className="text-soft">{brief.summary}</span></p>
    <div className="num mt-4 grid grid-cols-7 items-end gap-2" role="img" aria-label="Items in the last seven days">{days.map((d,i)=><div key={d} className="flex flex-col items-center gap-1"><span className={'w-full rounded-md transition-[height] duration-300 '+(i===6?'bg-action':'bg-well')} style={{height:4+counts[i]/top*56}}/><span className="text-[12px] leading-4 text-soft">{when(d,{weekday:'narrow'})}</span></div>)}</div>
    <div className="rows mt-4">{[['Photos',Picture],['Files',Folder],['Notes and links',Link2]].map(([g,icon])=><div key={g} className="flex h-11 items-center gap-3"><Icon of={icon} className="text-pine"/><span className="flex-1">{g}</span><span className="num text-soft">{list.filter(x=>groupOf(x)===g).length}</span></div>)}
      <div className="flex h-11 items-center gap-3"><Icon of={left?CloudUpload:Cloud} className="text-pine"/><span className="flex-1">Google Drive</span><span className="num text-soft">{left?left+' waiting':'Synced'}</span></div></div>
  </div></aside>
}

function Last({onPhone}){
  const {last,items}=useStore()
  const item=last?.ids?.length?items.find(x=>x.id===last.ids[0]):null
  const open=()=>{set({day:item.day,scope:'next'});phone({cover:null,outside:null,sheet:null,tab:'brief',stack:[]});onPhone()}
  const Line=({name,children})=><div className="flex min-h-10 items-center justify-between gap-4 py-2"><dt className="shrink-0 text-soft">{name}</dt><dd className="num m-0 min-w-0 truncate text-right font-medium">{children}</dd></div>
  return <aside aria-live="polite" data-at={last?.at}><div className="panel p-5">
    <h2 className="text-[16px] font-semibold">방금 놓은 것</h2>
    {!last&&<p className="mt-2 mb-0 text-soft">파일을 다람쥐에게 끌어다 놓거나 샘플을 누르세요</p>}
    {last&&!item&&<><p className="mt-3 mb-0 font-medium">{last.error?<span lang="en">{last.error}</span>:'이미 있는 파일'}</p><p className="mt-1 mb-0 truncate text-soft">{last.name}</p><dl className="rows mt-3 mb-0"><Line name="저장">안 함</Line>{last.info&&<Line name="지문">{last.info.digest.slice(0,12)}</Line>}<Line name="동작">{moves.look}</Line></dl></>}
    {item&&<div className="fade"><div className="mt-3" lang="en"><Card item={item} wide onOpen={open}/></div>
      <dl className="rows mt-3 mb-0"><Line name="팻말">{last.groups.map(g=>g.label+(g.count>1?' ×'+g.count:'')).join(', ')}</Line><Line name="분류">{groupOf(item)}</Line><Line name="폴더">{item.parent}</Line><Line name="지문">{item.digest.slice(0,12)}</Line><Line name="동작">{moves[last.reaction]}</Line>
        <Line name="iPhone 카드">{medium(item)===cardFor(item,'next')?cardNames[medium(item)]:<>{cardNames[medium(item)]} <span className="text-pine">→ {cardNames[cardFor(item,'next')]}</span></>}</Line>{last.ids.length+last.skipped>1&&<Line name="함께">{last.ids.length}개 저장{last.skipped?', '+last.skipped+'개 중복':''}</Line>}</dl>
      <GlassButton material="tinted" className="mt-3 w-full bg-well text-ink" icon={<Icon of={ArrowRight}/>} onClick={open}>iPhone에서 보기</GlassButton></div>}
  </div></aside>
}

// The conversation beside Dida. The turns are drawn by the app's own module, and
// kept only while the conversation is open.
function useTalk(off){
  const [open,setOpen]=useState(false),[turns,setTurns]=useState(0),[asking,setAsking]=useState(0),[news,setNews]=useState(false),[choosing,setChoosing]=useState(false),[claude,setClaude]=useState(null)
  const list=useRef(),field=useRef(),it=useRef({talk:new Talk(),made:new Map()}).current,live=useRef({})
  live.current={open,off}
  useEffect(()=>{isClaude().then(setClaude)},[])
  useLayoutEffect(()=>{
    list.current=document.createElement('div')
    list.current.className='turns'
    Object.assign(list.current,{role:'log',ariaLabel:'Conversation',tabIndex:0})
    const mac={onAnswer:f=>{it.hear=f},command:async(name,{id})=>{
      const item=state.items.find(x=>x.id===id),peek=item?.peek||{}
      return it.made.get(id)||(peek.image?{image:peek.image}:{text:peek.lines?.join('\n')||[item?.excerpt,item?.url].filter(Boolean).join('\n\n')||item?.name})
    }}
    it.view=conversation(list.current,{mac,open:(name,{id,url})=>{if(url)window.open(url,'_blank','noopener');else set({last:{ids:[id],name:'',groups:signs([state.items.find(x=>x.id===id)||{name:''}]),reaction:'scout',skipped:0}})},choose:text=>it.ask(text)})
  },[])
  it.ask=async text=>{
    const turn=it.view.add(text)
    it.current=turn
    setOpen(true);setTurns(n=>n+1);setNews(false);setChoosing(false);setAsking(n=>n+1)
    clearInterval(it.look)
    const look=()=>{if(!busy)dida?.act('scout')}
    look();it.look=setInterval(look,durationOf.scout*1000)
    const answer=await it.talk.ask(text,active(state.items).toSorted((a,b)=>b.day.localeCompare(a.day)),raw=>it.hear({id:turn.id,raw}))
    setAsking(n=>n-1)
    if(it.current!==turn)return turn.stop()
    clearInterval(it.look);if(!busy)dida?.stop()
    if(!answer)return turn.stop()
    if(answer.error)turn.fail(answer.error,()=>it.ask(text))
    else{
      for(const x of answer.made){
        const {saved}=await add([new File([x.text],x.name,{type:'text/plain'})])
        it.made.set(x.id,{text:x.text})
        if(saved[0]){it.made.set(saved[0].id,{text:x.text});answer.entries.find(e=>e.id===x.id).id=saved[0].id}
      }
      turn.finish(answer)
      setChoosing(answer.choices.length>0)
      if(!busy)dida?.act('happy')
    }
    if(live.current.open&&!live.current.off&&document.hasFocus())return
    if(!live.current.open||live.current.off)setNews(true)
    say((answer.error||answer.text).split('\n')[0])
  }
  const end=()=>{it.talk.forget();it.current=null;it.view.clear();clearInterval(it.look);dida?.stop();setOpen(false);setTurns(0);setNews(false);setChoosing(false)}
  const show=()=>{if(turns){setOpen(true);setNews(false);requestAnimationFrame(()=>it.view.follow())}}
  // Turning to something else folds it back to the one line.
  useEffect(()=>{
    if(!open)return
    const away=e=>{if(!e.target.closest('#talk,.askline'))setOpen(false)},key=e=>{if(e.key==='Escape')setOpen(false)}
    addEventListener('pointerdown',away);addEventListener('keydown',key)
    return ()=>{removeEventListener('pointerdown',away);removeEventListener('keydown',key)}
  },[open])
  return {open,turns,asking,news,choosing,claude,list,field,ask:it.ask,stop:()=>it.talk.cancel(),end,show,follow:()=>it.view.follow()}
}
function Turns({talk}){
  const slot=useRef()
  useLayoutEffect(()=>{slot.current.replaceWith(talk.list.current);talk.follow();return ()=>{talk.list.current.remove()}},[])
  return <aside id="talk"><div className="panel">
    <div className="flex items-center justify-between pb-3" lang="en"><h2 className="text-[20px] leading-7 font-semibold">Dida</h2><GlassButton aria-label="End conversation" material="tinted" className="size-10 bg-well px-0 text-ink" onClick={talk.end}><Icon of={X}/></GlassButton></div>
    <div ref={slot}/>
    <p className="mt-4 mb-0 text-[12px] leading-4 text-soft">{talk.claude?'Claude가 답합니다':'예시 대답입니다'}</p>
  </div></aside>
}

export function Mac({off,onPhone}){
  const talk=useTalk(off)
  const s=useStore(),canvas=useRef(),image=useRef(),pet=useRef(),shown=useRef(!off),[message,setMessage]=useState(''),[query,setQuery]=useState(''),[look,setLook]=useState({size:100,pet:100,board:100})
  shown.current=!off
  useEffect(()=>{
    let timer
    say=text=>{setMessage(text);clearTimeout(timer);timer=setTimeout(()=>setMessage(''),text.endsWith('…')?20000:4200)}
    if(dida||off)return
    dida=player(canvas.current,image.current)
    connectDrop(pet.current,document.getElementById('board'),dida,f=>accept(f),e=>refuse(e,'Trip folder'),()=>!busy&&shown.current,shareLink)
    window.didaDrop={accept,shareLink}
  },[off])
  const hits=useMemo(()=>{const q=query.trim().toLowerCase();return q?active(s.items).filter(x=>(x.name+' '+x.source+' '+groupOf(x)+' '+x.day).toLowerCase().includes(q)).sort((a,b)=>b.day.localeCompare(a.day)):[]},[query,s.items])
  const turn=useRef()
  return <main className="view mac" data-off={off?'':undefined} inert={off}>
    <Board look={look} setLook={setLook} hidden={talk.open}/>{talk.open&&<Turns talk={talk}/>}
    <section className="stagepet">
      <div ref={pet} className="pet" role="button" tabIndex={0} aria-label="Dida. 파일을 놓는 곳" style={{opacity:look.pet/100,scale:look.size/100,transformOrigin:'50% 100%'}}
        onPointerDown={e=>{turn.current=e.clientX;e.currentTarget.setPointerCapture(e.pointerId)}}
        onPointerMove={e=>{if(turn.current!==undefined){dida.turnBy((e.clientX-turn.current)*Math.PI*2/e.currentTarget.offsetWidth);turn.current=e.clientX}else if(!s.sign&&!busy){const b=e.currentTarget.getBoundingClientRect();dida.point(((e.clientX-b.x)/b.width-.41)*1.64,(.48-(e.clientY-b.y)/b.height)*1.64)}}}
        onPointerUp={()=>turn.current=undefined} onPointerCancel={()=>turn.current=undefined}
        onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();dida.turnBy((e.key==='ArrowRight'?1:-1)*Math.PI/12)}}}>
        <canvas ref={canvas}/><img ref={image} src="./dida.png" alt=""/>
      </div>
      <div className="relative z-10 flex w-full max-w-[420px] flex-col gap-2" lang="en">
        <p role="status" className="num m-0 flex h-9 items-center justify-center"><span className={message?'panel fade rounded-full! px-4 py-2 font-medium':''}>{message}</span></p>
        <form className="askline relative flex items-center gap-2" onFocus={talk.show} onSubmit={e=>{e.preventDefault();const text=query.trim();if(text){setQuery('');talk.ask(text)}else if(talk.asking)talk.stop()}}>
          <div className="relative min-w-0 flex-1"><GlassInput size="lg" clearable={false} start={<Icon of={MessageCircle}/>} placeholder={talk.turns?talk.choosing?'Or say it your way':'Reply':'Ask Dida'} aria-label="Ask Dida" maxLength={500} autoComplete="off" value={query} onValueChange={setQuery} className="w-full"/>{talk.news&&<i className="news" role="status" aria-label="New answer"/>}</div>
          <GlassButton type="submit" material="tinted" aria-label={talk.asking&&!query.trim()?'Stop':'Send'} disabled={!talk.asking&&!query.trim()} className="size-12 shrink-0 bg-action px-0 text-white"><Icon of={talk.asking&&!query.trim()?Square:ArrowUp}/></GlassButton>
        </form>
        {query.trim()&&hits.length>0&&!talk.turns&&<div className="panel fade absolute inset-x-0 bottom-14 flex max-h-56 flex-col overflow-auto p-2">{hits.slice(0,4).map(x=><button key={x.id} className="flex h-10 items-center justify-between gap-4 rounded-xl px-3 text-left hover:bg-well" onClick={()=>{set({last:{ids:[x.id],name:x.name,groups:[{label:x.url?'Link':kind(x),count:1}],reaction:x.url?'scout':reactionTo(signs([x])),skipped:0}});setQuery('')}}><span className="truncate font-medium">{x.name.replace(/\.md$/,x.url?'':'.md')}</span><span className="num shrink-0 text-soft">{when(x.day,{month:'short',day:'numeric'})}</span></button>)}</div>}
      </div>
    </section>
    <Last onPhone={onPhone}/>
    <Tray/>
  </main>
}
