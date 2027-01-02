import './index.css'
import {useEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Moon,Sun} from 'lucide-react'
import {GlassButton,GlassTabs} from '@/components/liquid-glass'
import {areas,conditions,screens} from './data'
import {resume,set,useStore} from './store'
import {visit as open,whereIs} from './nav'
import {Device} from './phone'
import {Mac} from './mac'
import {Web} from './web'
import {Map_} from './map'
import {Spec} from './spec'
import {Rate} from './rate'
import {Icon} from './cards'

const root=document.documentElement,night=matchMedia('(prefers-color-scheme:dark)')
const resolved=()=>root.dataset.theme||(night.matches?'dark':'light')
root.dataset.theme=resolved()

function Phone(){
  const s=useStore(),id=whereIs(s),here=screens.find(x=>x.id===id),[wire,setWire]=useState(false)
  const condition=value=>{set({condition:value});resume()}
  return <main className="view flex flex-wrap items-start justify-center gap-x-12 gap-y-6 pb-6 max-[599px]:pt-16 min-[600px]:px-6">
    <nav aria-label="iPhone 화면" className="order-1 hidden w-52 flex-col pt-2 min-[1100px]:flex">{Object.entries(areas).map(([area,title])=><section key={area} className="pb-4"><h2 className="px-3 pb-1 text-[13px] font-medium text-soft">{title}</h2>{screens.filter(x=>x.area===area).map(x=><button key={x.id} aria-current={x.id===id?'page':undefined} onClick={()=>open(x.id)} className={'flex h-8 w-full items-center rounded-lg px-3 text-left hover:bg-well '+(x.id===id?'bg-well font-semibold':'')}>{x.title}</button>)}</section>)}</nav>
    <div className={'order-2 max-[599px]:w-full '+(wire?'wire':'')}><Device/></div>
    <aside className="order-3 flex w-[300px] max-w-full flex-col gap-5 pt-2 max-[599px]:w-full max-[599px]:px-4">
      <select aria-label="화면" value={id} onChange={e=>open(e.target.value)} className="h-11 rounded-xl border border-edge bg-surface px-3 text-[16px] min-[1100px]:hidden">{screens.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select>
      <GlassTabs aria-label="판" options={[{value:'now',label:'지금 제품'},{value:'next',label:'제안'}]} value={s.scope} onValueChange={scope=>{set({scope});open(scope==='now'?'brief':id)}} className="self-start"/>
      <section><h1 className="text-[22px] leading-7 font-semibold">{here?.title}</h1><p className="mt-1 mb-0 text-soft">{here?.say}</p></section>
      <section><h2 className="mb-2 text-[13px] font-medium text-soft">상태</h2><div className="flex flex-wrap gap-2">{conditions.map(([k,label])=><button key={k} aria-pressed={s.condition===k} onClick={()=>condition(k)} className={'h-11 rounded-xl border px-4 font-medium '+(s.condition===k?'border-action bg-action text-white':'border-edge bg-surface hover:bg-well')}>{label}</button>)}</div></section>
      <dl className="rows m-0">{[['들어가는 길',here?.via],['유리 컴포넌트',here?.kit.join(', ')||'없음'],['SwiftUI',here?.native]].map(([k,v])=><div key={k} className="py-3"><dt className="text-[13px] text-soft">{k}</dt><dd className="m-0 font-medium">{v}</dd></div>)}</dl>
      <label className="flex h-11 cursor-pointer items-center gap-3"><input type="checkbox" checked={wire} onChange={e=>setWire(e.target.checked)} className="size-4 accent-[var(--action)]"/>와이어프레임으로 보기</label>
    </aside>
  </main>
}
const views=[['mac','Mac에 놓기','놓기'],['phone','iPhone','iPhone'],['web','웹','웹'],['rate','점수와 잠금','점수'],['map','화면 지도','지도'],['spec','스펙','스펙']]
function App(){
  const first=location.hash.slice(1),[view,setView]=useState(views.some(v=>v[0]===first)?first:'mac'),[dark,setDark]=useState(resolved()==='dark'),[slim,setSlim]=useState(innerWidth<640)
  useEffect(()=>{
    const watch=new MutationObserver(()=>{if(!root.dataset.theme)root.dataset.theme=night.matches?'dark':'light';setDark(root.dataset.theme==='dark')})
    watch.observe(root,{attributeFilter:['data-theme']})
    const size=()=>setSlim(innerWidth<640),hash=()=>{const h=location.hash.slice(1);if(views.some(v=>v[0]===h))setView(h)}
    addEventListener('resize',size);addEventListener('hashchange',hash)
    return ()=>{watch.disconnect();removeEventListener('resize',size);removeEventListener('hashchange',hash)}
  },[])
  const show=v=>{setView(v);history.replaceState(null,'','#'+v);scrollTo(0,0)}
  const visit=id=>{open(id);show('phone')}
  // The Mac app starts with its first visit, and stays as it was left.
  const mac=useRef(false);mac.current||=view==='mac'
  window.didaGo=visit
  return <><header className="bar"><b className="text-[18px] leading-none font-semibold max-[639px]:hidden">Dida</b><GlassTabs aria-label="시제품" options={views.map(([value,long,short])=>({value,label:slim?short:long}))} value={view} onValueChange={show}/><GlassButton aria-label={dark?'밝게':'어둡게'} className="size-10 px-0" onClick={()=>{root.dataset.theme=dark?'light':'dark'}}><Icon of={dark?Sun:Moon}/></GlassButton></header>
    {mac.current&&<Mac off={view!=='mac'} onPhone={()=>show('phone')}/>}
    {view==='phone'&&<Phone/>}{view==='web'&&<Web go={visit}/>}{view==='rate'&&<Rate dark={dark}/>}{view==='map'&&<Map_ go={visit} dark={dark}/>}{view==='spec'&&<Spec go={visit}/>}
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
