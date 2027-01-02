// Scores and locks. They are kept with the page, where the session can read them,
// and in this browser as a fallback. Nothing is stored that the person did not pick.
import {useSyncExternalStore} from 'react'
import {all} from './parts'

const KEY='dida-ratings',known=new Set(all.map(p=>p.id)),listeners=new Set()
let state={rated:{},place:'browser'},db
try{for(const [id,x] of Object.entries(JSON.parse(localStorage.getItem(KEY))||{}))if(known.has(id))state.rated[id]=x}catch{}
const emit=next=>{state={...state,...next};for(const run of listeners)run()}
export const useRatings=()=>useSyncExternalStore(f=>(listeners.add(f),()=>listeners.delete(f)),()=>state)
export const done=x=>!!x?.score&&!!x?.lock
const keep=()=>{try{localStorage.setItem(KEY,JSON.stringify(state.rated))}catch{}}

const sending=new Map()
async function send(id){
  if(!db)return
  if(sending.has(id)){sending.set(id,true);return}
  sending.set(id,false)
  emit({place:'saving'})
  try{
    const {score=null,lock=null,at}=state.rated[id]
    await db.doc('ratings/'+id).set({score,lock,at})
    const again=sending.get(id);sending.delete(id)
    if(again)return send(id)
    if(!sending.size)emit({place:'page'})
  }catch{sending.delete(id);emit({place:'browser'})}
}
export function rate(id,change){
  const part=all.find(p=>p.id===id)
  if(change.lock==='LOCKED'&&!part.inApp)return
  const before=state.rated[id]||{},next={...before,...change,at:Date.now()}
  for(const k of Object.keys(change))if(before[k]===change[k])next[k]=null
  emit({rated:{...state.rated,[id]:next}})
  keep()
  send(id)
}
;(async()=>{
  try{db=await window.claude?.use?.('db')}catch{}
  if(!db)return
  db.collection('ratings').onSnapshot(found=>{
    const rated={...state.rated}
    for(const doc of found.docs){
      const x=doc.data()
      if(known.has(doc.id)&&!(rated[doc.id]?.at>x.at))rated[doc.id]={score:x.score,lock:x.lock,at:x.at}
    }
    emit({rated,place:sending.size?'saving':'page'})
    keep()
    if(found.metadata?.fromCache)return
    // What was rated while the page could not be reached goes up now.
    const there=new Map(found.docs.map(d=>[d.id,d.data().at]))
    for(const [id,x] of Object.entries(rated))if(!(there.get(id)>=x.at)&&!sending.has(id))send(id)
  },()=>emit({place:'browser'}))
})()
