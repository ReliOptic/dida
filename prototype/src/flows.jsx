// Where else Dida can be started from. A flow is one trigger and one action.
import {useState} from 'react'
import {ArrowRight,BookOpen,CalendarDays,Camera,Clock,Download,Images,Mic,ScanLine,SquareArrowOutUpRight,Smartphone} from 'lucide-react'
import {GlassActionButton,GlassButton} from '@/components/liquid-glass'
import {add,set,useStore} from './store'
import {go,push} from './nav'
import {Icon} from './cards'
import {Group,Screen} from './settings'
import {fileOf,samples} from './files'

// Every action the app offers the system. `to` is where it lands, if it opens the app.
export const actions=[
  {id:'save',name:'Save to Dida',icon:Download},
  {id:'pick',name:'Pick today’s photos',icon:Images,to:'photos'},
  {id:'check',name:'Check today’s photos',icon:Camera,to:'photos'},
  {id:'brief',name:'Open today’s brief',icon:BookOpen,to:'brief'},
  {id:'next',name:'What’s next',icon:CalendarDays,to:'event'}
]
export const flows=[
  {id:'shot',when:'Screenshot',from:ScanLine,act:'save',steps:['In Shortcuts, add an automation for Screenshot','Choose Save to Dida, then Run Immediately'],open:'Open Shortcuts'},
  {id:'night',when:'9:00 PM',from:Clock,act:'check',steps:['In Shortcuts, add an automation for Time of Day','Choose Check today’s photos, then Run Immediately'],open:'Open Shortcuts'},
  {id:'button',when:'Action button',from:Smartphone,act:'pick',steps:['In Settings, open Action Button','Choose Controls, then Pick today’s photos'],open:'Open Settings'},
  {id:'siri',when:'“What’s next in Dida”',from:Mic,act:'next',steps:[]}
]
const actOf=f=>actions.find(a=>a.id===f.act)
const Wire=({flow,big})=>{const a=actOf(flow),box='grid shrink-0 place-items-center '+(big?'size-20 rounded-[24px]':'size-11 rounded-[14px]');return <span aria-hidden className={'flex items-center '+(big?'gap-4':'gap-2')}><span className={box+' bg-well text-pine'}><Icon of={flow.from} size={big?32:20}/></span><Icon of={ArrowRight} size={big?20:14} className="text-soft"/><span className={box+' bg-action text-white'}><Icon of={a.icon} size={big?32:20}/></span></span>}
export function Flows(){
  const {ran}=useStore()
  return <Screen title="Shortcuts"><div className="flex flex-col gap-3 pt-4">{flows.map(f=><button key={f.id} data-flow={f.id} onClick={()=>push('flow',{flow:f.id})} className="pane h-[84px]! flex-row! items-center gap-4"><Wire flow={f}/><span className="min-w-0 flex-1"><b className="block truncate text-[15px] leading-5 font-semibold">{f.when}</b><span className="block truncate text-[13px] leading-[18px] text-soft">{actOf(f).name}</span></span><span className={'num text-[13px] '+(ran[f.id]?'font-medium text-pine':'text-soft')}>{ran[f.id]||(f.id==='siri'?'Ready':'Not yet')}</span></button>)}</div></Screen>
}
export function Flow({entry}){
  const f=flows.find(x=>x.id===entry.flow)||flows[0],a=actOf(f)
  async function run(){
    await new Promise(ok=>setTimeout(ok,700))
    if(f.act==='save')await add([await fileOf(samples.find(x=>x.name==='Screenshot.png'))],{source:'iPhone'})
    set(s=>({ran:{...s.ran,[f.id]:'Just now'}}))
    if(a.to)setTimeout(()=>go(a.to),900)
  }
  return <Screen title={f.when}>
    <div data-part="wire" className="flex flex-col items-center gap-4 pt-8 pb-2"><Wire flow={f} big/><b className="text-[20px] font-semibold">{a.name}</b></div>
    {f.steps.length>0&&<Group head="Set up once">{f.steps.map((t,i)=><div key={t} className="row"><span className="num w-5 text-pine">{i+1}</span><span className="flex-1">{t}</span></div>)}</Group>}
    <div data-part="flow-acts" className="flex flex-col gap-3 pt-6">{f.open&&<GlassButton size="lg" material="tinted" className="w-full bg-action text-white" onClick={()=>f.open==='Open Shortcuts'&&go('shortcuts')}>{f.open}</GlassButton>}<GlassActionButton size="lg" className="w-full" pendingLabel="Running" successLabel="Done" errorLabel="Didn’t run" resetAfter={1800} onAction={run}>Try it now</GlassActionButton></div>
  </Screen>
}
// The share sheet, over another app. Sharing is saving: there is nothing to fill in.
export function Share(){
  const [state,setState]=useState('saved')
  return <section className="screen still bg-surface!"><div className="px-6 pt-[72px]" aria-hidden><img src="./media/bridge-fog.jpg" alt="" className="h-56 w-full rounded-2xl object-cover"/><b className="mt-4 block text-[24px] leading-8 font-semibold">How fog crosses the bridge</b><i className="mt-4 block h-3 rounded bg-well"/><i className="mt-3 block h-3 rounded bg-well"/><i className="mt-3 block h-3 w-3/5 rounded bg-well"/></div>
    <div className="absolute inset-0 bg-black/40"/>
    <div data-part="share" className="absolute inset-x-3 bottom-6 rounded-[32px] bg-ground p-5 pt-0"><img src="./dida.png" alt="" className="hop mx-auto -mt-20 h-36"/><div className="flex items-center gap-3 pt-3"><img src="./media/bridge-fog.jpg" alt="" className="size-14 rounded-xl object-cover"/><span className="min-w-0 flex-1" role="status"><b className="block truncate font-semibold">{state==='saved'?'Saved to today':'Not saved'}</b><span className="block truncate text-[13px] text-soft">How fog crosses the bridge</span></span><button className="h-11 px-2 font-semibold text-pine" onClick={()=>setState(state==='saved'?'gone':'saved')}>{state==='saved'?'Undo':'Save'}</button></div><GlassButton size="lg" className="mt-4 w-full" onClick={()=>go('brief')}><Icon of={SquareArrowOutUpRight} size={16}/>Open Dida</GlassButton></div>
  </section>
}
