// What is ahead: events from Google Calendar, and what was saved that belongs to them.
import {active,set,shift,state,today} from './store'

// Sample calendar, by days from today. `todo` is what an agent would propose.
const sample={
  '-1':[['15:00',45,'Design review','Studio',[]]],
  0:[['10:00',30,'Lease renewal call','Phone',['Decide on the 12-month term','Ask about the deposit']],['13:30',60,'Demo night run-through','Studio',['Cut the deck to ten slides']],['18:00',90,'Dinner, Ferry Building','Ferry Building',[]]],
  1:[['08:00',90,'Morning run','Lands End',[]]],
  3:[['11:00',60,'Trip budget review','Video call',['Add the train tickets']],['16:00',30,'Dentist','',[]]],
  5:[['19:00',120,'Demo night','Mission',['Bring the poster']]],
  9:[['09:10',100,'Flight to Portland','SFO',['Check in the day before']]],
  12:[['10:00',30,'Lease signing','Phone',[]]],20:[['14:00',60,'Studio visit','Outer Sunset',[]]],33:[['09:00',480,'Spring meetup','Dolores Park',[]]]
}
export const planned=()=>state.linked&&state.scope==='next'&&state.calendar&&state.condition!=='empty'
export const away=day=>Math.round((new Date(day+'T12:00:00')-new Date(today()+'T12:00:00'))/864e5)
export const eventsOn=day=>!planned()?[]:(sample[away(day)]||[]).map(([at,minutes,title,place,todo],i)=>({id:day+'-'+i,day,at,minutes,title,place,todo}))
export const ahead=()=>Object.fromEntries(Object.keys(sample).filter(n=>n>0).map(n=>[shift(today(),+n),planned()?sample[n].length:0]))
export const eventOf=id=>eventsOn(id.slice(0,10)).find(e=>e.id===id)

// Two shared words, or the same link, make a match. One word is a coincidence.
const words=s=>new Set(s.toLowerCase().replace(/\.[a-z0-9]+$/,'').split(/[^\p{L}\p{N}]+/u).filter(w=>w.length>2&&!['the','and','for','with'].includes(w)))
export function readyFor(event,items=state.items){
  const own=words(event.title+' '+event.place),seen=new Set()
  return active(items).map(x=>({x,n:[...words(x.name)].filter(w=>own.has(w)).length})).filter(m=>m.n>1).sort((a,b)=>b.n-a.n||b.x.day.localeCompare(a.x.day)).map(m=>m.x).filter(x=>{const k=[...words(x.name)].filter(w=>!/^\d+$/.test(w)).join();return !seen.has(k)&&seen.add(k)}).slice(0,3)
}
export const clock=t=>new Date('2026-01-01T'+t).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
export const until=({at,minutes})=>{const [h,m]=at.split(':').map(Number),e=h*60+m+minutes;return clock(String(Math.floor(e/60)%24).padStart(2,'0')+':'+String(e%60).padStart(2,'0'))}
export const tick=id=>set(s=>({marks:{...s.marks,[id]:!s.marks[id]}}))
