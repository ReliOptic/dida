// What an answer may be made of. An agent writes OpenUI Lang, and Dida draws it
// with these components only (github.com/thesysdev/openui, MIT).
import {createLibrary,createStreamingParser,defineComponent} from '@openuidev/lang-core'
import {z} from 'zod'
import {read} from './talk.js'

const text=z.string()
const part=(name,description,props)=>defineComponent({name,description,props:z.object(props),component:null})
const parts=[
  part('Line','The answer itself in one short sentence, 90 characters at most. Use one, or none when the other components say it all.',{text}),
  part('Items','Things from the archive or the open folder, drawn as thumbnails that open on a click. Takes their refs, most relevant first. Never repeat their names in words.',{refs:z.array(text)}),
  part('Figure','One number, date or amount that matters, drawn large. Like Figure("February 10","Reply by","Keeps the current rate").',{value:text,label:text,note:text.optional()}),
  part('Bars','Compares amounts.',{rows:z.array(z.object({label:text,value:z.number(),shown:text.optional()}))}),
  part('Days','What happens when, in order. `day` is YYYY-MM-DD.',{rows:z.array(z.object({day:text,text}))}),
  part('Table','Compares a few things by the same properties. At most 3 columns and 8 rows, with a few words in a cell.',{head:z.array(text),rows:z.array(z.array(text))}),
  part('Steps','Things to do, each a few words. The person can tick them off.',{items:z.array(text)}),
  part('Draft','Writing the person will use elsewhere: a reply, a note, a document. `name` is a file name such as "Lease reply.md". `body` is the whole text with \\n for new lines.',{name:text,body:text}),
  part('Links','Web pages, as https addresses you have checked.',{rows:z.array(z.object({url:text,title:text}))}),
  part('Ask','A question back, with two to four short answers to pick from. Only when you cannot go on without it, and always last.',{question:text,options:z.array(text)})
]
const library=createLibrary({root:'Answer',components:[...parts,
  part('Answer','The whole answer, from one to four components.',{children:z.array(z.union(parts.map(x=>x.ref)))})]})
const schema=library.toJSONSchema()

export const format=library.prompt({
  preamble:'You answer by drawing a small interface. Reply with OpenUI Lang alone: no prose around it, no markdown and no code fence.',
  additionalRules:['Show rather than tell. Prefer Items, Figure, Bars, Days, Table and Steps to sentences.',
    'Text inside components is in the language of the request.','Say only what you have checked. When you found nothing, say so in one Line.'],
  examples:['Request: What needs an answer this week?\nroot = Answer([when, what, next])\nwhen = Figure("February 10", "Reply by", "Keeps the current rate")\nwhat = Items(["i3"])\nnext = Ask("Shall I draft the reply?", ["Short and friendly", "Formal"])',
    'Request: Receipts from the trip\nroot = Answer([all, sum])\nall = Items(["i7", "i9", "i12"])\nsum = Bars([{label: "Hotel", value: 412, shown: "$412"}, {label: "Food", value: 96, shown: "$96"}])']
})

const known=new Set(parts.map(x=>x.name))
const list=v=>Array.isArray(v)?v.filter(x=>x!==null&&x!==undefined):[]
const word=v=>typeof v==='string'||typeof v==='number'?String(v):''
// Streaming can leave any property missing or cut short. Only what can be drawn
// passes, and only https links do.
const shape={
  Line:p=>word(p.text)&&{text:word(p.text)},
  Items:(p,find)=>{
    const items=[...new Map(list(p.refs).map(x=>find?.(word(x))).filter(Boolean).map(x=>[x.id,x])).values()].slice(0,12)
    return items.length&&{items}
  },
  Figure:p=>word(p.value)&&{value:word(p.value),label:word(p.label),note:word(p.note)},
  Bars:p=>{
    const rows=list(p.rows).filter(x=>word(x.label)&&Number.isFinite(x.value)).slice(0,8).map(x=>({label:word(x.label),value:x.value,shown:word(x.shown)}))
    return rows.length&&{rows}
  },
  Days:p=>{
    const rows=list(p.rows).filter(x=>/^\d{4}-\d\d-\d\d$/.test(x.day)&&word(x.text)).slice(0,10).map(x=>({day:x.day,text:word(x.text)}))
    return rows.length&&{rows}
  },
  Table:p=>{
    const head=list(p.head).map(word).slice(0,3),rows=list(p.rows).filter(Array.isArray).slice(0,8).map(r=>head.map((_,i)=>word(r[i])))
    return head.length&&rows.length&&{head,rows}
  },
  Steps:p=>{
    const items=list(p.items).map(word).filter(Boolean).slice(0,10)
    return items.length&&{items}
  },
  Draft:p=>word(p.body)&&{name:word(p.name)||'Note.md',body:word(p.body)},
  Links:p=>{
    const rows=list(p.rows).filter(x=>/^https:\/\/\S+$/.test(x.url)).slice(0,5).map(x=>({url:x.url,title:word(x.title)||new URL(x.url).hostname}))
    return rows.length&&{rows}
  },
  Ask:p=>{
    const options=list(p.options).map(word).filter(x=>x&&x.length<=80).slice(0,5)
    return word(p.question)&&{question:word(p.question),options:options.length>1?options:[]}
  }
}
export const block=(type,props,key=type,partial=false)=>({type,props,key,partial})

// An answer in plain words still gets through, as the least it can be drawn with.
function words(raw){
  const {text,files,choices}=read(raw),out=[]
  const [last]=text.match(/[^\n.?!]+\?$/)||[]
  const said=choices.length&&last?text.slice(0,-last.length).trim():text
  if(said)out.push(block('Text',{text:said}))
  for(const [i,x] of files.entries())out.push(block('Draft',x,'Draft'+i))
  if(choices.length)out.push(block('Ask',{question:last?.trim()||'',options:choices}))
  return out
}

// One reader per answer. `find` turns a ref into the item it stands for.
export function reader(find){
  const parser=createStreamingParser(schema,'Answer')
  return (raw,complete=false)=>{
    const code=raw.replace(/^\s*```[a-z-]*\n/,'').replace(/\n```\s*$/,'')
    const at=code.search(/^root\s*=/m)
    if(at<0)return complete||raw.length>60&&!/^\s*(?:```|\w+\s*=)/.test(raw)?words(raw):[]
    const {root}=parser.set(code.slice(at),complete),out=[]
    for(const [i,x] of list(root?.props?.children).entries()){
      if(!known.has(x?.typeName))continue
      const props=shape[x.typeName](x.props||{},find)
      if(props)out.push(block(x.typeName,props,x.statementId||x.typeName+i,!complete&&!!x.partial))
    }
    return out
  }
}

// The one line that stands for an answer when it is folded away.
export function gist(ui){
  for(const {type,props:p} of ui){
    if(type==='Line'||type==='Text')return p.text.split('\n')[0]
    if(type==='Figure')return [p.label,p.value].filter(Boolean).join(' ')
    if(type==='Ask')return p.question||'Your turn'
    if(type==='Draft')return p.name
    if(type==='Items')return p.items.length===1?p.items[0].name:p.items.length+' items'
  }
  return ui.length?'Your turn':''
}
