import {icon} from './icons.js'

const el=(tag,cls,text)=>{
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text!==undefined)node.textContent=text
  return node
}
const button=(cls,label,symbol,act)=>{
  const node=el('button',cls)
  node.type='button'
  if(symbol)node.append(icon(symbol))
  node.title=label
  node.setAttribute('aria-label',label)
  node.onclick=act
  return node
}
const symbols={Images:'photo',Link:'link',Videos:'video',Audio:'audio',Spreadsheets:'table'}
const host=url=>{try{return new URL(url).hostname.replace(/^www\./,'')}catch{return ''}}

// Draws things as what they are: a photo, a page, a few lines, an address.
// The preview of a page or photo is asked for once, and opens larger in place.
export function thumbnails({mac,open,keep}){
  const seen=new Map()
  const look=id=>{
    if(!seen.has(id))seen.set(id,mac.command('peek',{id}).catch(()=>({})))
    return seen.get(id)
  }
  function picture(item,large){
    const face=el('span','face-of')
    face.dataset.kind=item.url?'Link':item.kind||'Other'
    if(item.url&&!large){
      face.append(icon({Notion:'notion',Slack:'slack',Obsidian:'obsidian'}[item.source]||'link'),el('b','',host(item.url)||item.source||''))
      return face
    }
    face.append(icon(symbols[item.kind]||'file'))
    look(item.id).then(found=>{
      if(found?.image){
        const image=el('img')
        image.src=found.image
        image.alt=''
        image.draggable=false
        face.replaceChildren(image)
        face.classList.add('seen')
      }else if(found?.text){
        face.replaceChildren(el('span','lines',large?found.text:found.text.slice(0,240)))
        face.classList.add('read')
      }
    })
    return face
  }
  function tile(item,show){
    const node=el('div','tile'),name=item.url?item.name.replace(/\.md$/i,''):item.name
    const main=button('thing',name,null,()=>show(item,node))
    main.append(picture(item),el('span','name',name))
    node.append(main)
    if(item.local){
      const take=button('take',item.kept?'Kept':'Keep '+name,item.kept?'check':'plus',async()=>{
        if(item.kept||!await keep([item.id]))return
        item.kept=true
        take.replaceChildren(icon('check'))
        take.disabled=true
        node.dataset.kept=''
      })
      take.disabled=!!item.kept
      if(item.kept)node.dataset.kept=''
      node.append(take)
    }
    return node
  }
  return (items,more=0)=>{
    const box=el('div','things'),grid=el('div','grid'),peek=el('div','peek')
    grid.dataset.count=items.length===1?'one':items.length===2?'two':'many'
    peek.hidden=true
    let shown
    function show(item,node){
      const same=shown===node
      shown?.removeAttribute('data-open')
      shown=same?null:node
      peek.hidden=same
      peek.replaceChildren()
      if(same)return
      node.dataset.open=''
      const bar=el('div','bar')
      bar.append(el('strong','',item.name),button('round',item.local?'Show in Finder':'Open the original','original',()=>open(item)))
      peek.append(picture(item,true),bar)
      requestAnimationFrame(()=>peek.scrollIntoView({block:'nearest'}))
    }
    grid.append(...items.map(x=>tile(x,show)))
    box.append(grid,peek)
    if(more)box.append(el('small','','and '+more+' more'))
    return box
  }
}

const dayParts=day=>{
  const date=new Date(day+'T12:00:00')
  return [date.toLocaleDateString('en-US',{month:'short'}),date.getDate()]
}

// The parts an answer may be made of. Each takes the properties app/ui.js let
// through, and is drawn again only when they change.
export function painter(ctx){
  const things=thumbnails(ctx)
  const draw={
    Line:({text})=>el('p','said',text),
    Text:({text})=>el('p','said long',text),
    Items:({items,more})=>things(items,more),
    Figure({value,label,note}){
      const node=el('div','figure')
      if(label)node.append(el('small','',label))
      node.append(el('strong','',value))
      if(note)node.append(el('small','',note))
      return node
    },
    Bars({rows}){
      const node=el('dl','bars'),most=Math.max(...rows.map(x=>x.value),0)||1
      for(const {label,value,shown} of rows){
        const line=el('div'),bar=el('i')
        bar.style.setProperty('--part',Math.max(.02,value/most))
        line.append(el('dt','',label),bar,el('dd','',shown||value.toLocaleString('en-US')))
        node.append(line)
      }
      return node
    },
    Days({rows}){
      const node=el('ol','days')
      for(const {day,text} of rows){
        const line=el('li'),date=el('time'),[month,number]=dayParts(day)
        date.dateTime=day
        date.append(el('small','',month),el('b','',number))
        line.append(date,el('span','',text))
        node.append(line)
      }
      return node
    },
    Table({head,rows}){
      const node=el('table','table'),row=(cells,tag)=>{
        const line=el('tr')
        line.append(...cells.map(x=>el(tag,'',x)))
        return line
      }
      node.append(row(head,'th'),...rows.map(x=>row(x,'td')))
      return node
    },
    Steps({items}){
      const node=el('div','steps')
      for(const text of items){
        const line=el('label','step'),box=el('input')
        box.type='checkbox'
        line.append(box,el('span','',text))
        node.append(line)
      }
      return node
    },
    Draft({name,body,kept},partial){
      const node=el('div','draft'),bar=el('div','bar'),text=el('div','body',body)
      bar.append(el('strong','',name))
      if(!partial){
        text.contentEditable='plaintext-only'
        text.spellcheck=false
        text.setAttribute('role','textbox')
        text.setAttribute('aria-label',name)
        const said=(b,symbol)=>{b.replaceChildren(icon('check'));setTimeout(()=>b.replaceChildren(icon(symbol)),1400)}
        const copy=button('round','Copy','copy',async()=>{await navigator.clipboard.writeText(text.innerText);said(copy,'copy')})
        const save=button('round',kept?'Kept':'Keep',kept?'check':'down',async()=>{if(await ctx.keepText({name,body:text.innerText}))said(save,'down')})
        // Kept as it was written. A changed one can be kept again.
        save.disabled=!!kept
        text.oninput=()=>{save.disabled=false;save.title='Keep';save.setAttribute('aria-label','Keep');save.replaceChildren(icon('down'))}
        bar.append(copy,save)
      }
      node.append(bar,text)
      return node
    },
    Links({rows}){
      const node=el('div','links')
      for(const {url,title} of rows){
        const row=button('file',title,null,()=>ctx.open({url}))
        row.append(icon('web'),el('span','',title),el('small','',host(url)),icon('original'))
        node.append(row)
      }
      return node
    },
    Ask({question,options}){
      const node=el('div','ask')
      if(question)node.append(el('p','said',question))
      if(options.length){
        const group=el('div','choices')
        for(const choice of options){
          const pick=button('',choice,null,()=>ctx.choose(choice))
          pick.textContent=choice
          group.append(pick)
        }
        node.append(group)
      }
      return node
    }
  }
  // Parts arrive one after another. What is already there stays untouched.
  return (list,ui,done)=>{
    const old=new Map([...list.children].map(x=>[x.dataset.key,x]))
    const next=[]
    for(const {type,props,key,partial} of ui){
      if(!draw[type]||type==='Ask'&&!done)continue
      const state=JSON.stringify([props,partial]),was=old.get(key)
      if(was?.dataset.state===state){next.push(was);continue}
      const node=draw[type](props,partial)
      node.classList.add('part')
      node.dataset.key=key
      node.dataset.part=type
      node.dataset.state=state
      if(was)node.dataset.again=''
      next.push(node)
    }
    if(next.length!==list.children.length||next.some((x,i)=>x!==list.children[i]))list.replaceChildren(...next)
  }
}
