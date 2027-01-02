import {icon} from './icons.js'
import {painter} from './answer.js'

const el=(tag,cls,text)=>{
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!==undefined)node.textContent=text
  return node
}

// The turns in the bubble. What was said is kept by the main process while the
// conversation is open. This only shows it.
export function conversation(list,ctx){
  let count=0
  const turns=new Map(),paint=painter(ctx)
  const stuck=()=>list.scrollHeight-list.scrollTop-list.clientHeight<32
  // The glass takes the bubble's new size in the same step, not a frame later.
  const follow=on=>{ctx.resized();if(on)list.scrollTop=list.scrollHeight}

  ctx.mac.onAnswer(({id,ui})=>{
    const turn=turns.get(id)
    if(!turn||turn.done||!ui)return
    const keep=stuck()
    paint(turn.parts,ui)
    turn.wait.hidden=ui.length>0&&!ui.at(-1).partial
    follow(keep)
  })

  return {
    get empty(){return !turns.size},
    add(words){
      const id=++count,node=el('article','turn'),parts=el('div','parts'),wait=el('div','thinking waiting')
      for(const old of list.querySelectorAll('.choices'))old.remove()
      wait.append(icon('acorn'))
      node.setAttribute('aria-busy','true')
      node.append(el('p','asked',words),parts,wait)
      list.append(node)
      const turn={node,parts,wait}
      turns.set(id,turn)
      follow(true)
      const end=()=>{
        turn.done=true
        wait.remove()
        node.removeAttribute('aria-busy')
      }
      return {id,
        finish({ui}){
          const keep=stuck(),last=node===list.lastElementChild
          end()
          paint(parts,last?ui:ui.map(x=>x.type==='Ask'?{...x,props:{...x.props,options:[]}}:x),true)
          follow(keep)
        },
        stop(){
          end()
          node.classList.add('stopped')
        },
        fail(message,again){
          end()
          node.classList.add('failed')
          const retry=el('button','file')
          retry.type='button'
          retry.append(icon('reset'),el('span','','Try again'))
          retry.onclick=()=>{
            node.remove()
            turns.delete(id)
            again()
          }
          parts.append(el('p','said',message),retry)
          follow(true)
        }}
    },
    clear(){
      turns.clear()
      list.replaceChildren()
    },
    follow:()=>follow(true)
  }
}
