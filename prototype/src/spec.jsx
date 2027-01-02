import {useEffect,useState} from 'react'
import {RotateCcw} from 'lucide-react'
import {fileGroup,groupOf,recordInfo} from 'product/archive.js'
import {kind,reactionTo,signs} from 'product/sign.js'
import {GlassActionButton,GlassButton,GlassTabs} from '@/components/liquid-glass'
import {stepSpring} from '@/components/liquid-glass/engine'
import {contract} from './contract'
import {decisions,haptics,screens,springs,states} from './data'
import {agenda,cardFor,choose,medium,useStore} from './store'
import {extension,fileOf,samples} from './files'
import {peek} from './peek'
import {cardNames,moves} from './mac'
import {Icon} from './cards'

const inside={picture:'이미지',paper:'첫 쪽',film:'첫 장면, 재생',wave:'파형, 재생',grid:'표 앞 6줄',text:'앞 12줄',code:'앞 14줄',box:'파일 목록',slide:'첫 슬라이드',site:'주소 카드',none:'기호와 확장자'}
let rows
// Every row is worked out by the product's own functions on a real file.
export async function matrix(){
  return rows??=Promise.all(samples.map(async s=>{
    const row={ext:extension(s),name:s.name,mime:s.mime||'–'}
    if(s.folder)return {...row,sign:'–',group:'지켜보기',see:'–',move:moves.happy,now:'–',next:'–'}
    if(s.batch)return {...row,sign:'5종 차례로',group:'각자',see:'첫 파일',move:moves.cache,now:'–',next:'–'}
    if(s.link){
      if(!s.link.startsWith('https:')&&!s.link.startsWith('obsidian:'))return {...row,mime:'text/uri-list',sign:'–',group:'거절',see:'–',move:moves.look,now:'–',next:'–'}
      const source=s.ext==='https'?'Link':s.ext,card=medium({name:s.name+'.md',url:s.link,source})
      return {...row,mime:'text/uri-list',sign:'Link',group:fileGroup(s.name,source),see:inside.site,move:moves.scout,now:cardNames[card],next:cardNames[card]}
    }
    const file=await fileOf(s),p=await peek(file),item={name:s.name,source:'Mac',peek:p}
    return {...row,sign:kind(file),group:recordInfo(s.name,null,'Mac').group,see:inside[p.look],move:moves[reactionTo(signs([file]))],now:cardNames[medium(item)],next:cardNames[cardFor(item,'next')]}
  }))
}
const Table=({head,body,wide})=><div className="panel overflow-x-auto"><table className={'num w-full border-collapse text-left '+(wide||'min-w-[720px]')}><thead><tr>{head.map(h=><th key={h} className="px-4 py-3 text-[13px] font-medium whitespace-nowrap text-soft">{h}</th>)}</tr></thead><tbody>{body.map((r,i)=><tr key={i} className="border-t border-edge">{r.map((c,k)=><td key={k} className={'px-4 py-2.5 align-top '+(k?'':'font-medium whitespace-nowrap')}>{c}</td>)}</tr>)}</tbody></table></div>

function Curve({response,damping}){
  const s={x:0,v:0},feel={omega:2*Math.PI/response,zeta:damping},pts=[]
  for(let i=0;i<=72;i++){pts.push((i*2)+','+(44-s.x*32).toFixed(1));stepSpring(s,1,feel,1/60)}
  return <svg viewBox="0 0 144 48" className="h-12 w-36 text-pine" aria-hidden><path d="M0 12H144" stroke="var(--edge)" strokeWidth="1"/><polyline points={pts.join(' ')} fill="none" stroke="currentColor" strokeWidth="1.5"/></svg>
}
function Beat({events}){
  return <svg viewBox="0 0 160 32" className="h-8 w-40 text-pine" aria-hidden><path d="M0 31.5H160" stroke="var(--edge)"/>{events.map(([t,power,sharp],i)=><rect key={i} x={2+t/340*148} y={31-power*30} width={9-sharp*6} height={power*30} rx="1.5" fill="currentColor"/>)}</svg>
}
const parts=[['GlassTabBar','iPhone 탭, 끝에서 늘어남','TabView, .glassEffect(.regular.interactive())'],['GlassTabs','종류·기간·위젯 고르기','Picker 대신 GlassEffectContainer와 matchedGeometryEffect'],['GlassActionButton','사진 저장, 한 줄 복사','GlassEffectContainer(spacing: 14)에서 glassEffectID로 합치기'],['GlassSearch','Library 검색, 갈래 물방울','searchable, searchScopes'],['GlassInput','다람쥐 아래 한 줄, 지우기 물방울','TextField, .glassEffect, glassEffectTransition(.matchedGeometry)'],['GlassSlideToConfirm','Drive 연결 해제','DragGesture와 스프링, 끝에서 Done'],['GlassAccordion','권한 설명','DisclosureGroup, .spring'],['GlassDateReel','알림 시각','DatePicker(.wheel)'],['GlassSelect','주기와 보관 기간','Menu, Picker'],['Switch','모든 켜고 끄기','Toggle'],['RangeSlider','Mac의 크기와 투명도','Mac 전용'],['Checkbox','출처 거르기','Toggle(.checkbox) 모양'],['GlassButton','뒤로, 닫기, 공유','.buttonStyle(.glass), .glassProminent']]

const cell=x=>String(x).replaceAll('|','\\|')
const md=(head,body)=>'| '+head.join(' | ')+' |\n|'+head.map(()=>'---').join('|')+'|\n'+body.map(r=>'| '+r.map(cell).join(' | ')+' |').join('\n')+'\n'
const heads={drop:['확장자','샘플','MIME','팻말','분류','미리보기','다람쥐','iPhone 지금','iPhone 제안'],state:['화면','빈 상태','불러오는 중','오류','오프라인'],screen:['화면','지금','들어가는 길','하는 일','유리 컴포넌트','SwiftUI'],spring:['이름','쓰는 곳','원본 상수','response','dampingFraction'],haptic:['이름','언제','ms · 세기 · 날카로움'],part:['liquid-glass','쓴 곳','SwiftUI']}
const dropRow=r=>[r.ext,r.name,r.mime,r.sign,r.group,r.see,r.move,r.now,r.next]
const titleOf=id=>screens.find(s=>s.id===id).title
export async function document_(){
  return ['# Dida 스펙 시드','','시제품(`prototype/`)이 제품 함수와 실제 파일로 계산한 표입니다. `npm run spec`으로 다시 만듭니다. 손으로 고치지 마세요.','',...contract.flatMap(c=>['## '+c.title,'',c.note,'',md(c.head,c.rows)]),'## 놓은 파일의 처리','',md(heads.drop,(await matrix()).map(dropRow)),'## iPhone 화면','',md(heads.screen,screens.map(s=>[s.title,s.is==='now'?'있음':'제안',s.via,s.say,s.kit.join(', ')||'–',s.native])),'## 상태','',md(heads.state,states.map(s=>[titleOf(s.id),s.empty,s.loading,s.error,s.offline])),'## 유리 컴포넌트와 SwiftUI','',md(heads.part,parts),'## 스프링','','원본은 `bilalgursen/liquid-glass`의 상수이고 `response = 2π / omega`, `dampingFraction = zeta`로 옮겼습니다.','',md(heads.spring,springs.map(s=>[s.title,s.where,s.from,s.response,s.damping])),'## 햅틱','',md(heads.haptic,Object.values(haptics).map(h=>[h.title,h.when,h.events.map(e=>e.join(' · ')).join(', ')])),agenda().replace('# Dida 스펙 세션 안건','## 정할 것')].join('\n')
}

export function Spec({go}){
  const s=useStore(),[tab,setTab]=useState('open'),[list,setList]=useState([])
  useEffect(()=>{matrix().then(setList);window.didaSpec=document_},[])
  return <main className="view mx-auto flex max-w-[1120px] flex-col gap-4 px-4 pb-16">
    <div className="-mx-4 overflow-x-auto px-4 pt-4 pb-3"><GlassTabs aria-label="스펙" options={[['open','정할 것'],['do','구현 계약'],['drop','확장자'],['state','상태'],['part','컴포넌트'],['feel','움직임과 햅틱']].map(([value,label])=>({value,label}))} value={tab} onValueChange={setTab}/></div>
    {tab==='open'&&<><div className="flex flex-wrap items-center justify-between gap-4"><h1 className="text-[28px] leading-9 font-semibold">스펙 세션에서 정할 {decisions.length}가지</h1><GlassActionButton pendingLabel="복사 중" successLabel="복사함" errorLabel="복사 못 함" resetAfter={1800} onAction={()=>navigator.clipboard.writeText(agenda())}>안건 복사</GlassActionButton></div>
      <div className="grid gap-4 md:grid-cols-2">{decisions.map(d=><section key={d.id} className="panel flex flex-col p-5"><div className="flex min-h-8 items-start justify-between gap-4"><h2 className="text-[16px] leading-6 font-semibold">{d.ask}</h2>{d.see&&<button onClick={()=>go(d.see)} className="-my-2 -mr-2 h-11 shrink-0 px-2 font-semibold text-pine">화면 열기</button>}</div><p className="mt-1 mb-4 text-soft">{d.why}</p><div role="radiogroup" aria-label={d.ask} className="flex flex-col gap-1">{d.options.map((o,i)=><label key={o} className={'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 has-focus-visible:outline-2 '+(s.choices[d.id]===i?'bg-well font-medium':'hover:bg-well/50')}><input type="radio" name={d.id} checked={s.choices[d.id]===i} onChange={()=>choose(d.id,i)} className="size-4 accent-[var(--action)]"/>{o}</label>)}</div></section>)}</div></>}
    {tab==='do'&&contract.map(c=><section key={c.id} id={'do-'+c.id} className="pt-4"><h2 className="text-[20px] leading-7 font-semibold">{c.title}</h2><p className="mt-1 mb-4 max-w-[72ch] text-soft">{c.note}</p><Table head={c.head} body={c.rows} wide={c.head.length>5?'min-w-[1080px]':undefined}/></section>)}
    {tab==='drop'&&<Table head={heads.drop} body={list.map(r=>{const c=dropRow(r);if(r.now!==r.next)c[8]=<b className="font-semibold text-pine">{r.next}</b>;return c})} wide="min-w-[1040px]"/>}
    {tab==='state'&&<Table head={heads.state} body={states.map(x=>[<button className="h-8 font-semibold text-pine" onClick={()=>go(x.id)}>{titleOf(x.id)}</button>,x.empty,x.loading,x.error,x.offline])} wide="min-w-[960px]"/>}
    {tab==='part'&&<Table head={heads.part} body={parts}/>}
    {tab==='feel'&&<><Table head={['이름','쓰는 곳','곡선','원본 상수','response','dampingFraction']} body={springs.map(x=>[x.title,x.where,<Curve {...x}/>,x.from,x.response,x.damping])}/><Table head={['이름','언제','박자','ms · 세기 · 날카로움']} body={Object.values(haptics).map(h=>[h.title,h.when,<Beat events={h.events}/>,h.events.map(e=>e.join(' · ')).join(', ')])}/></>}
  </main>
}
