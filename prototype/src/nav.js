// Where the iPhone is. Every screen in the map can be opened from anywhere.
import {active,set,shift,state,today} from './store'
import {screens} from './data'

export const places=['Mac','iPhone','Web','Obsidian','Notion','Slack','Link']
const rest={cover:null,tab:'brief',stack:[],sheet:null,outside:null,search:false,month:false,menu:false}
set({phone:rest,day:today(),filter:{kind:'all',sources:[...places],range:'any'},chosen:[0,1]})
export const phone=next=>set(s=>({phone:{...s.phone,...(typeof next==='function'?next(s.phone):next)}}))
let n=0
const page=(id,more)=>({id,key:++n,instant:true,...more})

// From outside the phone the account is connected again, except where connecting is the point.
export function visit(id){set({linked:!['welcome','connect','consent'].includes(id)});go(id)}
export function go(id){
  const needed=screens.find(s=>s.id===id)
  const scope=needed?.is==='next'?'next':state.scope
  const inSettings=(...ids)=>({...rest,tab:state.phone.tab,stack:['settings',...ids].map(x=>page(x))})
  const to={
    welcome:{...rest,cover:'welcome'},connect:{...rest,cover:'connect'},consent:{...rest,cover:'connect',sheet:'consent'},
    photos:{...rest,tab:'photos'},brief:rest,calendar:{...rest,month:true},ahead:rest,event:{...rest,stack:[page('event')]},read:{...rest,stack:[page('read')]},hand:{...rest,sheet:'hand'},play:{...rest,sheet:'play'},
    library:{...rest,tab:'library'},search:{...rest,tab:'library',search:true},filter:{...rest,tab:'library',sheet:'filter'},
    settings:inSettings(),macs:inSettings('collect','macs'),flow:inSettings('flows','flow'),pair:{...inSettings('agents'),sheet:'pair'},agent:inSettings('agents','agent'),disconnect:{...inSettings('account'),sheet:'disconnect'},
    home:{...rest,outside:'home'},shortcuts:{...rest,outside:'shortcuts'},share:{...rest,outside:'share'}
  }[id]
  if(['read','hand','play'].includes(id))set({day:today()})
  if(id==='ahead'||id==='event')set({day:shift(today(),id==='ahead'?3:0)})
  if(id==='detail'){
    const list=active(state.items),item=list.find(x=>x.peek?.look==='picture')||list[0]
    set({scope,day:item.day,phone:{...rest,stack:[page('detail',{item:item.id})]}})
  }else set({scope,phone:to||inSettings(id)})
}
export const push=(id,more)=>phone(p=>({stack:[...p.stack,{id,key:++n,...more}]}))
export const back=()=>phone(p=>({stack:p.stack.map((x,i)=>i===p.stack.findLastIndex(y=>!y.leaving)?{...x,leaving:true}:x)}))
export const keep=key=>phone(p=>({stack:p.stack.map(x=>x.key===key?{...x,leaving:false}:x)}))
export const gone=key=>phone(p=>({stack:p.stack.filter(x=>x.key!==key)}))
export function whereIs({phone:p,day}){
  return p.sheet||p.outside||p.cover||p.stack.findLast(x=>!x.leaving)?.id||(p.search?'search':p.tab!=='brief'?p.tab:p.month?'calendar':day>today()?'ahead':'brief')
}
