import {useState} from 'react'
import {BookOpen,Camera,Images,Link2,Play,Shield} from 'lucide-react'
import {GlassActionButton,GlassButton} from '@/components/liquid-glass'
import {briefOn,resume,set,today,useStore,when} from './store'
import {go,phone} from './nav'
import {Icon} from './cards'
import {Sheet} from './phone'
import {Squirrel} from './screens'
import {Days} from './settings'

const pause=ms=>new Promise(ok=>setTimeout(ok,ms))
const looks={forest:'linear-gradient(135deg,var(--canopy),var(--clearing))',paper:'var(--surface)',night:'#16211c'}
// The medium widget of ios/DidaWidget. Two taps reach the original.
export function Widget(){
  const s=useStore(),{show,look}=s.settings,brief=s.condition==='empty'?{entries:[]}:briefOn(s.items,today()),n=brief.entries.length
  const figure=(label,value,tab)=><button onClick={()=>go(tab)} className="min-w-16 rounded-xl text-left"><span className="block text-[12px] leading-4 font-medium opacity-80">{label}</span><b className="num block text-[30px] leading-9 font-medium">{value}</b></button>
  const links=brief.entries.slice(0,2)
  return <div data-part="widget" className={'wd relative h-[158px] w-full max-w-[338px] overflow-hidden rounded-[24px] p-4 '+(look==='night'?'text-white':'text-ink')} style={{background:looks[look]}}>
    <div data-part="widget-n" className="flex w-fit gap-4">{show!=='photos'&&figure('Brief',n,'brief')}{show!=='brief'&&figure('Photos',s.condition==='empty'?0:4,'photos')}</div>
    <div data-part="widget-links" className="mt-2 flex w-[190px] flex-col">{links.map(x=><button key={x.id} onClick={()=>go('brief')} className="h-7 truncate text-left text-[13px] font-medium">{x.name.replace(/\.(md|jpg)$/,'')}</button>)}</div>
    <img src="./dida.png" alt="" className="pointer-events-none absolute right-3 bottom-0 h-[132px]"/>
  </div>
}
export function Home(){
  return <section className="screen bg-cover bg-center" style={{backgroundImage:'url(./media/lands-end.jpg)'}}>
    <div className="flex flex-col items-center gap-6 px-6 pt-[72px]"><Widget/>
      <div className="grid w-full grid-cols-4 gap-4">{[['Dida',null],['Photos',Images],['Camera',Camera],['Shortcuts',Play]].map(([name,icon])=><button key={name} onClick={()=>name==='Dida'?go('brief'):name==='Shortcuts'&&go('shortcuts')} className="flex flex-col items-center gap-1 rounded-2xl text-[12px] font-medium text-[#12291f]"><span className="grid size-[60px] place-items-center overflow-hidden wd rounded-[14px] bg-[#fbfcf9] text-[#17604a]">{icon?<Icon of={icon} size={28}/>:<img src="./dida.png" alt="" className="h-14"/>}</span>{name}</button>)}</div>
    </div>
  </section>
}
export function Shortcuts(){
  const rows=[['Check today’s photos',Images,'photos','now'],['Open today’s brief',BookOpen,'brief','next'],['Save the copied link',Link2,'brief','next']]
  return <section className="screen still"><div className="scroll pt-[72px]!"><h2 className="pl-1 text-[28px] leading-8 font-semibold">Shortcuts</h2><h3 className="grouphead">Dida</h3><div className="grid grid-cols-2 gap-3">{rows.map(([name,icon,to])=><button key={name} onClick={()=>go(to)} className="wd flex h-[112px] flex-col justify-between rounded-[24px] bg-action p-4 text-left font-semibold text-white"><Icon of={icon} size={24}/>{name}</button>)}</div><p className="hint">Also by voice: “Check today’s photos in Dida”</p><div className="pt-6"><GlassButton onClick={()=>go('settings')}>Back to Dida</GlassButton></div></div></section>
}
export function Welcome(){
  return <section className="screen flex flex-col items-center justify-end px-6 pb-12 text-center"><div data-part="hello-pet"><Squirrel height={300}/></div><div data-part="hello-line" className="pt-6 pb-8"><h2 className="text-[28px] leading-8 font-semibold">Keep today’s best photos</h2><p className="mt-2 mb-0 text-[17px] leading-6 text-soft">Filed by date in your own Google Drive</p></div>
    <div data-part="hello-go" className="w-full"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" pendingLabel="Waiting" successLabel="Allowed" onAction={async()=>{await pause(700);setTimeout(()=>phone({cover:'connect'}),700)}}>Allow photo access</GlassActionButton></div></section>
}
export function Connect(){
  return <section className="screen flex flex-col px-6 pb-12"><div className="flex flex-1 flex-col justify-center"><h2 className="text-[28px] leading-8 font-semibold">One folder a day,<br/>in your own Drive</h2><div data-part="days" className="mt-8"><Days/></div><p className="mt-4 flex gap-3 text-soft"><Icon of={Shield} className="mt-0.5 shrink-0 text-pine"/>Dida sees only the files it saves. Your agents read the same folder.</p></div>
    <div data-part="connect" className="flex flex-col"><GlassButton size="lg" material="tinted" className="w-full bg-action text-white" onClick={()=>phone({sheet:'consent'})}>Connect Google Drive</GlassButton><button className="mt-2 h-11 font-semibold text-pine" onClick={()=>phone({cover:null,tab:'photos'})}>Not now</button></div></section>
}
// A stand-in. The real page is Google's own, in the system browser.
export function Consent(){
  return <Sheet title="Sign-in happens here">
    <div className="flex flex-col"><p className="m-0 text-[17px] leading-6 text-soft">In the app, Google’s own page opens in a secure browser sheet. This prototype skips it and asks for nothing.</p>
      <div className="group mt-6"><div className="row">See, edit, create and delete only the files Dida saves</div><div className="row text-soft">drive.file</div></div>
      <div className="mt-auto flex flex-col gap-2 pt-6"><GlassActionButton size="lg" material="tinted" className="w-full bg-action text-white" pendingLabel="Connecting" successLabel="Connected" onAction={async()=>{await pause(1100);setTimeout(()=>{set({linked:true});go('brief');resume()},800)}}>Continue as a sample</GlassActionButton></div></div>
  </Sheet>
}
