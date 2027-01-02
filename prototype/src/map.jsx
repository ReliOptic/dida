import {areas,screens} from './data'
import {useState} from 'react'
import {GlassTabs} from '@/components/liquid-glass'
export function Map_({go,dark}){
  const [look,setLook]=useState('wire')
  return <main className="view mx-auto flex max-w-[1280px] flex-col px-4 pb-16"><div className="flex flex-wrap items-center justify-between gap-4 pt-4"><h1 className="num text-[28px] leading-9 font-semibold">iPhone 화면 {screens.length}장</h1><GlassTabs aria-label="보기" options={[{value:'wire',label:'와이어프레임'},{value:'real',label:'실제 화면'}]} value={look} onValueChange={setLook}/></div>
    {Object.entries(areas).map(([area,title])=>{const list=screens.filter(s=>s.area===area);return <section key={area} className="pt-8"><h2 className="num mb-4 flex items-baseline gap-2 text-[18px] font-semibold">{title}<span className="text-[14px] font-normal text-soft">{list.length}</span></h2>
      <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 lg:grid-cols-5">{list.map(s=><button key={s.id} onClick={()=>go(s.id)} className="group/map flex flex-col text-left"><span className="text-[13px] leading-[18px] text-soft">{s.via}</span><img loading="lazy" src={'./map/'+s.id+'-'+(look==='wire'?'wire':dark?'dark':'light')+'.webp'} alt={s.title+' 화면'} width="393" height="852" className="my-2 h-auto w-full rounded-2xl border border-edge transition-opacity duration-150 group-hover/map:opacity-85"/><span className="flex w-full items-center justify-between gap-2 font-semibold">{s.title}<span className={'text-[13px] font-medium '+(s.is==='now'?'text-soft':'text-pine')}>{s.is==='now'?'있음':'제안'}</span></span><span className="mt-1 text-soft">{s.say}</span></button>)}</div></section>})}
  </main>
}
