// Who answers in the prototype. Claude itself where the page may ask it, through
// the same instructions as the app. Otherwise a few prepared answers, marked.
// Either way the answer is OpenUI Lang, read by the app's own reader.
import {skill,manners,recall} from 'product/talk.js'
import {block,format,gist,reader} from 'product/ui.js'
import {dayOf} from 'product/archive.js'
import {category} from 'product/files.js'

let sample
const ready=(async()=>{
  try{sample=await Promise.race([window.claude?.use?.('sample'),new Promise(ok=>setTimeout(()=>ok(null),8000))])}catch{}
  return !!sample
})()
export const isClaude=()=>ready
export const shown=x=>({id:x.id,name:x.name,kind:x.url?'Link':category(x.name),day:x.day,source:x.source,url:x.url})

// Prepared answers, in English or Korean like the question.
function prepared(prompt,turns,items,ref){
  const ko=/[가-힣]/.test(prompt),pick=(a,b)=>ko?a:b,find=name=>items.find(x=>x.name.startsWith(name)),lang=(...rows)=>['root = Answer(['+rows.map((_,i)=>'p'+i).join(', ')+'])',...rows.map((x,i)=>'p'+i+' = '+x)].join('\n')
  const call=(name,...args)=>name+'('+args.map(x=>JSON.stringify(x)).join(', ')+')',show=(...xs)=>call('Items',xs.filter(Boolean).map(ref))
  const words=prompt.toLowerCase().split(/[\s,.?!]+/).filter(w=>w.length>2),named=items.filter(x=>words.some(w=>x.name.toLowerCase().includes(w))).slice(0,6)
  const asked=turns.at(-1)?.ask
  if(asked||/short and friendly|formal|lower rate|짧고|정중|낮춰/i.test(prompt))return lang(call('Draft',pick('임대 답장.md','Lease reply.md'),pick('안녕하세요,\n\n갱신 안내 잘 받았습니다. 지금 조건으로 한 해 더 지내고 싶습니다.\n\n이번 주에 최종 계약서를 보내 주시겠어요?','Hi Dana,\n\nThank you for the renewal. I would like to stay at the current rate and am happy to sign for another year.\n\nCould you send the final copy this week?')))
  if(/답장|초안|써 ?줘|draft|reply|write/i.test(prompt))return lang(call('Ask',pick('어떤 말투로 쓸까요?','Which tone?'),pick(['짧고 편하게','정중하게','금액을 낮춰 달라고'],['Short and friendly','Formal','Ask for a lower rate'])))
  if(/비용|예산|얼마|쓴 돈|cost|budget|spen/i.test(prompt))return lang(call('Bars',[{label:pick('숙소','Hotel'),value:412,shown:'$412'},{label:pick('식사','Food'),value:96,shown:'$96'},{label:pick('기차','Train'),value:58,shown:'$58'}]),show(find('Trip budget'),find('Receipts')))
  if(/할 일|일정|이번 주 뭐|plan|next|to-do|todo/i.test(prompt)){
    const day=n=>{const d=new Date();d.setDate(d.getDate()+n);return dayOf(d)}
    return lang(call('Days',[{day:day(3),text:pick('영수증 보내기','Send the receipts')},{day:day(18),text:pick('발표, 여섯 시 입장','Demo night, doors at six')}]),call('Steps',pick(['마지막 장 채우기','포스터 확정하기'],['Finish the last slide','Settle the poster'])))
  }
  if(named.length)return lang(show(...named))
  return lang(call('Figure',pick('2월 10일','February 10'),pick('답장 기한','Reply by'),pick('지금 금액을 지킵니다','Keeps the current rate')),show(find('Lease renewal')))
}

export class Talk{
  turns=[]
  refs=new Map()
  forget(){this.control?.abort();this.turns=[];this.refs=new Map()}
  cancel(){this.control?.abort()}
  ref(x){
    for(const [ref,y] of this.refs)if(y.id===x.id)return ref
    const ref='i'+(this.refs.size+1)
    this.refs.set(ref,x)
    return ref
  }
  // Resolves like the app's own `ask`: the answer, or nothing when it was stopped.
  async ask(prompt,items,onUI){
    this.control?.abort()
    const control=this.control=new AbortController(),before=this.turns.slice(),turn={person:prompt,answer:''}
    this.turns.push(turn)
    const recent=items.toSorted((a,b)=>b.day.localeCompare(a.day)).slice(0,60)
    const read=reader(ref=>{const x=this.refs.get(ref);return x&&shown(x)})
    const hear=raw=>{if(!control.signal.aborted){turn.answer=raw;onUI(read(raw))}}
    let raw
    try{
      if(await ready){
        const earlier=recall(before)
        const {text}=await sample([{role:'user',content:[skill,manners,'',format,'','Today: '+dayOf(),'Archive:',
          ...recent.map(x=>JSON.stringify({ref:this.ref(x),name:x.name,day:x.day,from:x.source,...(x.excerpt?{note:x.excerpt}:{}),...(x.url?.startsWith('https')?{url:x.url}:{})})),
          ...(earlier.length?['','Conversation so far:',...earlier]:[]),'','Request: '+prompt].join('\n')}],
        {signal:control.signal,cache:false,onText:({text})=>hear(text)})
        raw=text
      }else{
        const full=prepared(prompt,before,recent,x=>this.ref(x))
        await new Promise(ok=>setTimeout(ok,500))
        for(let n=12;n<full.length&&!control.signal.aborted;n+=9){hear(full.slice(0,n));await new Promise(ok=>setTimeout(ok,28))}
        raw=full
      }
    }catch(e){
      if(control.signal.aborted||e.code==='cancelled'){turn.stopped=true;return null}
      this.turns.splice(this.turns.indexOf(turn),1)
      return {error:e.code==='not_granted'?'Claude was not allowed to answer here.':e.code==='rate_limited'?'Claude needs a short break. Try again in a moment.':'The answer did not arrive. Try again.'}
    }
    if(control.signal.aborted){turn.stopped=true;return null}
    const ui=read(raw,true)
    if(!ui.length)ui.push(block('Line',{text:'The answer was empty'}))
    turn.answer=raw;turn.ask=ui.at(-1).type==='Ask'
    const drafts=ui.filter(x=>x.type==='Draft')
    for(const x of drafts)x.props.kept=true
    return {ui,text:gist(ui),files:drafts.length,made:drafts.map(x=>({name:x.props.name,text:x.props.body}))}
  }
}
