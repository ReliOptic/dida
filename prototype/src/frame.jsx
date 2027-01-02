// The Mac app's own page, in a frame as large as its window. What only the page
// around it has, the archive and who answers, goes back and forth as messages.
import {useEffect,useRef,useState} from 'react'
import {Talk} from './agent'
import {active,add,set,state,useStore} from './store'
import {reactionTo,signs} from 'product/sign.js'
import {linkInfo} from 'product/archive.js'
import {linkFile,samples} from './files'

const forApp=x=>({id:x.id,name:x.name,parent:x.parent,folder:false,day:x.day,group:x.group,source:x.source,url:x.url,digest:x.digest,syncedDigest:x.remoteId?x.digest:'',remoteId:x.remoteId||'',size:x.size,collectedAt:x.collectedAt,excerpt:x.excerpt||''})
function inside(id){
  const item=state.items.find(x=>x.id===id),peek=item?.peek||{}
  if(peek.image)return {image:new URL(peek.image,location).href}
  return {text:peek.text||peek.lines?.join('\n')||[item?.excerpt,item?.url].filter(Boolean).join('\n\n')}
}
const last=(files,groups,reaction,{saved,skipped,batch})=>set({last:{ids:saved.map(x=>x.id),name:files[0].name,groups,reaction:saved.length?reaction:'look',skipped,info:batch[0],at:Date.now()}})
export const refuse=(error,name)=>set({last:{error:error.message,name,at:Date.now()}})
// What the app hands over to be kept.
const jobs={
  async add({files}){
    const groups=signs(files),done=await add(files)
    last(files,groups,reactionTo(groups),done)
    return {added:done.saved.length,skipped:done.skipped}
  },
  async share({url,note}){
    const info=linkInfo(url),{note:shared,file}=linkFile(url,samples.find(s=>s.link===url)?.name)
    const done=await add([file],{url:info.url,source:info.source,excerpt:note||shared.excerpt})
    last([file],signs([new File([],info.source+'.url',{type:'text/uri-list'})]),'scout',done)
    return {skipped:done.skipped}
  },
  async keep({names}){
    return jobs.add({files:names.map(name=>new File(['From this Mac: '+name],name))})
  },
  peek:({id})=>inside(id)
}

export function MacFrame({screen,parts,onSize,onFound,onScreen,frame,live,off}){
  const [size,setSize]=useState(live?[336,400]:[622,504]),ready=useRef(false),talk=useRef(new Talk()),want=useRef({}),s=useStore()
  want.current={screen,parts,off}
  const post=data=>frame.current?.contentWindow?.postMessage({dida:1,...data},'*')
  const archive=()=>live&&ready.current&&post({items:active(state.items).map(forApp),live:true,drive:state.linked})
  useEffect(()=>{
    const hear=async({data,source})=>{
      if(source!==frame.current?.contentWindow||!data?.dida)return
      if(data.size){setSize(data.size);onSize?.(data.size)}
      if(data.ready){
        ready.current=true
        frame.current.dataset.ready=''
        archive()
        if(want.current.off)post({rest:true})
        if(want.current.parts)post({parts:want.current.parts})
        if(want.current.screen)post({go:want.current.screen})
      }
      if(data.found){onFound?.(data.found);onScreen?.(data.screen)}
      if(data.watched)set({last:{watched:true,name:data.watched,at:Date.now()}})
      if(data.linked)set({linked:true})
      if(data.forget)talk.current.forget()
      if(data.cancel)talk.current.cancel()
      if(data.ask){
        const {id,text}=data.ask,answer=await talk.current.ask(text,active(state.items),ui=>post({part:{id,ui}}))
        if(live)for(const x of answer?.made||[])await add([new File([x.text],x.name,{type:'text/plain'})])
        archive()
        post({id,answer:answer||{none:true}})
      }
      for(const [name,run] of Object.entries(jobs))if(data[name]){
        let reply
        try{reply=await run(data[name])}catch(e){reply={error:e.message}}
        archive()
        post({n:data[name].n,reply})
      }
    }
    addEventListener('message',hear)
    return ()=>{removeEventListener('message',hear);talk.current.forget()}
  },[])
  useEffect(()=>{if(ready.current)post({rest:!!off})},[off])
  useEffect(()=>{archive()},[s.items,s.linked])
  useEffect(()=>{if(ready.current&&screen){post({parts});post({go:screen})}},[screen])
  return <div className="macwindow" style={{width:size[0],height:size[1]}}><iframe ref={frame} src="./app/index.html" title="Dida Mac 앱" style={{width:size[0],height:size[1]}}/></div>
}
