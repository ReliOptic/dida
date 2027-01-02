import {icon} from './icons.js'
import {read} from './talk.js'

const el=(tag,cls,text)=>{
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!==undefined)node.textContent=text
  return node
}

// The turns on the board. What was said is kept by the main process while the
// conversation is open. This only shows it.
export function conversation(list,{mac,open,choose}){
  let count=0
  const turns=new Map()
  const stuck=()=>list.scrollHeight-list.scrollTop-list.clientHeight<32
  const follow=on=>{if(on)list.scrollTop=list.scrollHeight}

  function result(symbol,name,act){
    const row=el('button','file')
    row.type='button'
    row.append(icon(symbol),el('span','',name))
    row.title=name
    row.onclick=act
    return row
  }
  // A result opens where it was mentioned. The original is one step further.
  function entry({id,name}){
    const box=el('div','result'),head=result('file',name),view=el('div','peek'),original=el('button','round')
    original.type='button'
    original.append(icon('original'))
    original.title='Open the original'
    original.setAttribute('aria-label','Open '+name)
    original.onclick=()=>open('openEntry',{id})
    head.setAttribute('aria-expanded','false')
    view.hidden=true
    head.onclick=async()=>{
      view.hidden=!view.hidden
      head.setAttribute('aria-expanded',String(!view.hidden))
      if(view.hidden||view.childElementCount)return
      const found=await mac.command('peek',{id})
      if(!found?.text&&!found?.image){
        view.hidden=true
        head.setAttribute('aria-expanded','false')
        return open('openEntry',{id})
      }
      if(found.image){
        const image=el('img')
        image.src=found.image
        image.alt=name
        view.append(image)
      }else view.append(el('pre','',found.text))
      view.scrollIntoView({block:'nearest'})
    }
    const bar=el('div','bar')
    bar.append(head,original)
    box.append(bar,view)
    return box
  }

  mac.onAnswer(({id,raw})=>{
    const turn=turns.get(id)
    if(!turn||turn.done)return
    const keep=stuck(),part=read(raw)
    turn.text.textContent=part.text
    turn.wait.hidden=!!part.text&&!part.making
    turn.wait.lastChild.textContent=part.making?'Writing '+part.making:''
    follow(keep)
  })

  return {
    get empty(){return !turns.size},
    add(words){
      const id=++count,node=el('article','turn'),text=el('p','said'),wait=el('div','thinking waiting')
      for(const old of list.querySelectorAll('.choices'))old.remove()
      wait.append(icon('acorn'),el('span'))
      node.setAttribute('aria-busy','true')
      node.append(el('p','asked',words),text,wait)
      list.append(node)
      const turn={node,text,wait}
      turns.set(id,turn)
      follow(true)
      const end=()=>{
        turn.done=true
        wait.remove()
        node.removeAttribute('aria-busy')
      }
      return {id,
        finish({text:said,entries,links,choices}){
          const keep=stuck()
          end()
          text.textContent=said
          for(const x of entries)node.append(entry(x))
          for(const {url,title} of links){
            const row=result('link',title,()=>open('openLink',{url}))
            row.append(icon('original'))
            node.append(row)
          }
          if(choices.length&&node===list.lastElementChild){
            const group=el('div','choices')
            for(const choice of choices){
              const button=el('button','',choice)
              button.type='button'
              button.onclick=()=>choose(choice)
              group.append(button)
            }
            node.append(group)
          }
          follow(keep)
        },
        stop(){
          end()
          node.classList.add('stopped')
          if(!text.textContent)text.remove()
        },
        fail(message,again){
          end()
          text.textContent=message
          node.classList.add('failed')
          const retry=result('reset','Try again',()=>{
            node.remove()
            turns.delete(id)
            again()
          })
          node.append(retry)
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
