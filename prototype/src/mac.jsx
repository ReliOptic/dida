import {useEffect,useRef,useState} from 'react'
import {ArrowRight,FileUp} from 'lucide-react'
import {groupOf,linkInfo} from 'product/archive.js'
import {petBase} from 'product/layout.js'
import {GlassButton,GlassTabs} from '@/components/liquid-glass'
import {extension,filesOf,samples,sets} from './files'
import {cardFor,medium,set,useStore} from './store'
import {phone} from './nav'
import {isClaude} from './agent'
import {MacFrame,refuse} from './frame'
import {spring,still} from './feel'
import {Card,Icon} from './cards'

export const moves={wash:'얼굴을 씻는다',cache:'땅에 묻는다',scout:'주위를 살핀다',snack:'도토리를 먹는다',look:'들여다보고 만다',happy:'폴짝 뛴다'}
export const cardNames={photo:'사진',video:'영상',audio:'소리',table:'표',code:'코드',archive:'묶음',slides:'슬라이드',text:'글',document:'문서',link:'링크',note:'노트'}

// A sample goes to the app as a drag, through the app's own drop code.
async function parcel(sample){
  if(!sample.link)return sample.folder?{folder:sample.name}:{files:await filesOf(sample)}
  try{linkInfo(sample.link);return {link:sample.link}}catch(error){return {error,link:sample.link}}
}
// The frame keeps its lower right corner, where Dida stands on a strip of 32.
const paws=box=>[box.right-petBase+petBase*.42,box.bottom-32-petBase+petBase*.6]

function Tray({frame}){
  const [tab,setTab]=useState('Photos'),[lift,setLift]=useState(null),ghost=useRef(),drag=useRef(),flying=useRef(false)
  const list=samples.filter(s=>s.set===tab),box=()=>frame.current.getBoundingClientRect()
  const place=(x,y)=>{if(ghost.current)ghost.current.style.transform='translate('+(x-40)+'px,'+(y-22)+'px)'}
  const fire=(type,x,y,data)=>{
    const b=box()
    if(x<b.left||y<b.top||x>b.right||y>b.bottom)return frame.current.contentWindow.postMessage({dida:1,leave:true},'*')
    if(type==='drop'&&data.error)refuse(data.error,data.link)
    frame.current.contentWindow.postMessage({dida:1,[type]:[x-b.left,y-b.top],files:data.files,link:data.link,folder:data.folder},'*')
  }
  async function fly(sample,el){
    if(flying.current)return
    flying.current=true
    const data=await parcel(sample),from=el.getBoundingClientRect()
    while(!('ready' in frame.current.dataset))await new Promise(ok=>setTimeout(ok,60))
    if(innerWidth<1120)frame.current.scrollIntoView({block:'center',inline:'end',behavior:still()?'instant':'smooth'})
    setLift(sample)
    const x0=from.left+40,y0=from.top+22
    requestAnimationFrame(()=>{
      const go=spring(0,p=>{
        const [x1,y1]=paws(box()),t=Math.min(1,p/1000),x=x0+(x1-x0)*t,y=y0+(y1-y0)*t-Math.sin(t*Math.PI)*90
        place(x,y);if(t>.5)fire('over',x,y,data)
      })
      go.to(1000,{with:{omega:9,zeta:1},then:()=>{const [x,y]=paws(box());fire('over',x,y,data);fire('drop',x,y,data);setLift(null);flying.current=false}})
    })
  }
  useEffect(()=>{
    const move=e=>{
      const d=drag.current
      if(!d||e.pointerId!==d.id)return
      if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<6)return;d.on=true;setLift(d.sample);parcel(d.sample).then(v=>d.data=v)}
      requestAnimationFrame(()=>place(e.clientX,e.clientY))
      if(d.data)fire('over',e.clientX,e.clientY,d.data)
    }
    const up=async e=>{
      const d=drag.current
      if(!d||e.pointerId!==d.id)return
      drag.current=null
      if(!d.on)return
      d.el.dataset.dragged='';setTimeout(()=>delete d.el.dataset.dragged,0)
      setLift(null)
      if(e.type==='pointerup'){d.data??=await parcel(d.sample);fire('over',e.clientX,e.clientY,d.data);fire('drop',e.clientX,e.clientY,d.data)}
      else fire('over',-1,-1,{})
    }
    addEventListener('pointermove',move);addEventListener('pointerup',up);addEventListener('pointercancel',up)
    return ()=>{removeEventListener('pointermove',move);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)}
  },[])
  const own=async files=>{if(files.length){const [x,y]=paws(box());fire('over',x,y,{files});fire('drop',x,y,{files})}}
  return <div className="tray flex flex-col gap-3">
    <div className="-mx-4 flex overflow-x-auto px-4 py-1"><GlassTabs aria-label="샘플 종류" options={sets.map(([value,label])=>({value,label}))} value={tab} onValueChange={setTab}/></div>
    <div className="flex gap-2 overflow-x-auto pb-1"><label className="chip relative shrink-0 cursor-pointer focus-within:outline-2"><Icon of={FileUp} className="text-pine"/>내 파일<input type="file" multiple className="sr-only" onChange={e=>{const f=[...e.target.files];e.target.value='';own(f)}}/></label>{list.map(s=><button key={s.name} className="chip shrink-0" title={s.about} data-sample={s.name} data-lifted={lift===s?'':undefined}
      onPointerDown={e=>{if(e.button===0&&!flying.current){e.currentTarget.setPointerCapture(e.pointerId);drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,sample:s,el:e.currentTarget}}}}
      onClick={e=>{if(!('dragged' in e.currentTarget.dataset))fly(s,e.currentTarget)}}><b className="num grid h-7 min-w-9 place-items-center rounded-md bg-well px-1.5 text-[12px] font-semibold text-pine">{extension(s)}</b>{s.name.replace(/\.[^.]+$/,'')}</button>)}</div>
    {lift&&<div ref={ghost} className="flying chip" aria-hidden style={{transform:'translate(-200px,-200px)'}}><b className="grid h-7 min-w-9 place-items-center rounded-md bg-well px-1.5 text-[12px] font-semibold text-pine">{extension(lift)}</b>{lift.name.replace(/\.[^.]+$/,'')}</div>}
  </div>
}

function Last({onPhone}){
  const {last,items}=useStore()
  const item=last?.ids?.length?items.find(x=>x.id===last.ids[0]):null
  const open=()=>{set({day:item.day,scope:'next'});phone({cover:null,outside:null,sheet:null,tab:'brief',stack:[]});onPhone()}
  const Line=({name,children})=><div className="flex min-h-10 items-center justify-between gap-4 py-2"><dt className="shrink-0 text-soft">{name}</dt><dd className="num m-0 min-w-0 truncate text-right font-medium">{children}</dd></div>
  return <aside aria-live="polite" className="last" data-at={last?.at}>{last&&<div className="panel fade p-5">
    <h2 className="text-[16px] font-semibold">방금 놓은 것</h2>
    {!item&&<><p className="mt-3 mb-0 font-medium">{last.error?<span lang="en">{last.error}</span>:last.watched?'지켜보는 폴더':'이미 있는 파일'}</p><p className="mt-1 mb-0 truncate text-soft">{last.name}</p><dl className="rows mt-3 mb-0"><Line name="저장">{last.watched?'새 파일부터':'안 함'}</Line>{last.info&&<Line name="지문">{last.info.digest.slice(0,12)}</Line>}<Line name="동작">{last.watched?moves.happy:moves.look}</Line></dl></>}
    {item&&<><div className="mt-3" lang="en"><Card item={item} wide onOpen={open}/></div>
      <dl className="rows mt-3 mb-0"><Line name="팻말">{last.groups.map(g=>g.label+(g.count>1?' ×'+g.count:'')).join(', ')}</Line><Line name="분류">{groupOf(item)}</Line><Line name="폴더">{item.parent}</Line><Line name="지문">{item.digest.slice(0,12)}</Line><Line name="동작">{moves[last.reaction]}</Line>
        <Line name="iPhone 카드">{medium(item)===cardFor(item,'next')?cardNames[medium(item)]:<>{cardNames[medium(item)]} <span className="text-pine">→ {cardNames[cardFor(item,'next')]}</span></>}</Line>{last.ids.length+last.skipped>1&&<Line name="함께">{last.ids.length}개 저장{last.skipped?', '+last.skipped+'개 중복':''}</Line>}</dl>
      <GlassButton material="tinted" className="mt-3 w-full bg-well text-ink" icon={<Icon of={ArrowRight}/>} onClick={open}>iPhone에서 보기</GlassButton></>}
  </div>}</aside>
}

// The app itself, with nothing behind it. On a Mac that is the desktop.
export function Mac({off,onPhone}){
  const frame=useRef(),desk=useRef(),[claude,setClaude]=useState(null)
  useEffect(()=>{isClaude().then(setClaude)},[])
  return <main className="view mac" data-off={off?'':undefined} inert={off}>
    <section ref={desk} className="desk"><MacFrame live off={off} frame={frame} onSize={([w])=>requestAnimationFrame(()=>desk.current?.scrollTo({left:w>400?0:1e4}))}/></section>
    <Last onPhone={onPhone}/>
    <p className="who m-0 text-center text-[12px] leading-4 text-soft">{claude===null?'':claude?'말을 걸면 Claude가 답합니다':'말을 걸면 예시 대답이 나옵니다'}</p>
    <Tray frame={frame}/>
  </main>
}
