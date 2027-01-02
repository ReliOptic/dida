// Who answers in the prototype. Claude itself where the page may ask it, through
// the same instructions as the app. Otherwise a few prepared answers, marked.
import {read,skill,manners,making,recall} from 'product/talk.js'
import {dayOf,linkInfo} from 'product/archive.js'

let sample
const ready=(async()=>{
  try{sample=await Promise.race([window.claude?.use?.('sample'),new Promise(ok=>setTimeout(()=>ok(null),8000))])}catch{}
  return !!sample
})()
export const isClaude=()=>ready

// Prepared answers, in English or Korean like the question.
function prepared(prompt,turns,items){
  const ko=/[가-힣]/.test(prompt),last=turns.at(-1)?.answer||'',pick=(a,b)=>ko?a:b
  const named=items.filter(x=>prompt.toLowerCase().split(/[\s,.?!]+/).some(w=>w.length>2&&x.name.toLowerCase().includes(w))).slice(0,3)
  if(/짧|short/i.test(prompt)&&last)return pick('2월 10일까지 답장하면 지금 조건이 유지됩니다.','Reply by February 10 to keep the current rate.')
  if(/만들|파일|체크|목록|file|list|draft|write|초안|써/i.test(prompt)&&!/할 일 목록|A to-do list/.test(last)&&!turns.some(t=>/이번 주 할 일|To do this week/.test(t.answer)))
    return pick('어떤 모양으로 만들까요?\n```choices\n할 일 목록\n짧은 답장\n한 쪽 요약\n```','What shape should it take?\n```choices\nA to-do list\nA short reply\nA one-page summary\n```')
  if(/목록|답장|요약|to-do|reply|summary/i.test(prompt))
    return pick('모아 둔 자료로 만들었습니다.\n```file:이번 주 할 일.md\n# 이번 주 할 일\n\n- 임대 계약 답장, 2월 10일까지\n- 여행 예산 확인\n- 발표 자료 마지막 장 채우기\n```','Made from what you kept.\n```file:To do this week.md\n# To do this week\n\n- Reply about the lease, by February 10\n- Check the trip budget\n- Finish the last slide for demo night\n```')
  if(named.length)return pick('찾으시는 것은 ','This looks like it: ')+named.map(x=>x.name).join(', ')
  return pick('오늘 모은 것 가운데 답이 필요한 것은 임대 계약 하나입니다. 2월 10일까지 답하면 지금 조건이 유지됩니다. 답장을 만들어 드릴까요?','One thing you kept needs an answer: the lease. Reply by February 10 to keep the current rate. Shall I draft it?')
}

export class Talk{
  turns=[]
  forget(){this.control?.abort();this.turns=[]}
  cancel(){this.control?.abort()}
  // Resolves like the app's own `ask`: the answer, or nothing when it was stopped.
  async ask(prompt,items,onText){
    this.control?.abort()
    const control=this.control=new AbortController(),before=this.turns.slice(),turn={person:prompt,answer:''}
    this.turns.push(turn)
    const hear=raw=>{if(!control.signal.aborted){turn.answer=read(raw).text;onText(raw)}}
    let raw
    try{
      if(await ready){
        const earlier=recall(before)
        const {text}=await sample([{role:'user',content:[skill,manners,making,'','Today: '+dayOf(),'Archive:',
          ...items.slice(0,60).map(x=>JSON.stringify({name:x.name,day:x.day,from:x.source,...(x.excerpt?{note:x.excerpt}:{}),...(x.url?.startsWith('https')?{url:x.url}:{})})),
          ...(earlier.length?['','Conversation so far:',...earlier]:[]),'','Request: '+prompt].join('\n')}],
        {signal:control.signal,cache:false,onText:({text})=>hear(text)})
        raw=text
      }else{
        const full=prepared(prompt,before,items)
        await new Promise(ok=>setTimeout(ok,700))
        for(let n=3;n<full.length&&!control.signal.aborted;n+=4){hear(full.slice(0,n));await new Promise(ok=>setTimeout(ok,28))}
        raw=full
      }
    }catch(e){
      if(control.signal.aborted||e.code==='cancelled'){turn.stopped=true;return null}
      this.turns.splice(this.turns.indexOf(turn),1)
      return {error:e.code==='not_granted'?'Claude was not allowed to answer here.':e.code==='rate_limited'?'Claude needs a short break. Try again in a moment.':'The answer did not arrive. Try again.'}
    }
    if(control.signal.aborted){turn.stopped=true;return null}
    const {text,choices,files}=read(raw),links=[]
    for(const url of new Set(text.match(/https:\/\/[^\s<>"'`)\]]+/g)||[]))try{links.push(linkInfo(url.replace(/[.,;:!?]+$/,'')))}catch{}
    const made=files.slice(0,5).map(({name,body})=>({id:crypto.randomUUID(),name,text:body.trim()}))
    turn.answer=[text,...choices,...made.map(x=>x.name)].join('\n')
    return {text:text||(made.length?'File saved':''),choices,links:links.slice(0,4),made,files:made.length,
      entries:[...made,...items.filter(x=>text.includes(x.name)).slice(0,4)].map(({id,name})=>({id,name}))}
  }
}
