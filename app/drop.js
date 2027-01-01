// Finder exposes files only during "drop". Read the payload synchronously,
// then let both targets use the same storage, deduplication and sign logic.
export function connectDrop(pet,inbox,actor,accept,reject,available,share){
  let active,timeout,origin
  function position(event){
    const rect=pet.getBoundingClientRect()
    return [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height]
  }
  function target(event){
    const transfer=event.dataTransfer
    if(!transfer||!available())return
    if(!transfer.types.includes('Files')&&!transfer.files.length&&
      !(share&&transfer.types.some(t=>t==='text/uri-list'||t==='text/plain')))return
    if(inbox.contains(event.target)&&inbox.getClientRects().length)return inbox
    if(!pet.contains(event.target))return
    const [x,y]=position(event)
    // Accept the original point while a reaching paw moves under the cursor.
    if(actor.hit(x,y)||(active===pet&&Math.hypot(x-origin[0],y-origin[1])<.048))return pet
  }
  function leave(){
    clearTimeout(timeout)
    if(!active)return
    active.removeAttribute('data-receiving')
    active=null
    actor.stop()
  }
  function approach(event){
    event.preventDefault()
    const over=target(event)
    if(event.dataTransfer)event.dataTransfer.dropEffect=over?'copy':'none'
    if(!over)return leave()
    if(active!==over){
      leave()
      origin=position(event)
      active=over
      active.setAttribute('data-receiving','')
    }
    const [x,y]=position(event)
    actor.point((x-.4)*2,(.5-y)*2,true)
    clearTimeout(timeout)
    timeout=setTimeout(leave,1200)
  }
  window.addEventListener('dragenter',approach)
  window.addEventListener('dragover',approach)
  window.addEventListener('dragleave',event=>{
    if(active?.contains(event.target)&&!active.contains(event.relatedTarget))leave()
  })
  window.addEventListener('dragend',leave)
  window.addEventListener('drop',event=>{
    event.preventDefault()
    const hit=target(event)
    leave()
    if(!hit)return
    const transfer=event.dataTransfer
    if([...transfer.items].some(item=>item.webkitGetAsEntry?.()?.isDirectory)){
      return reject(Error('폴더 안에서 파일을 선택해 주세요.'))
    }
    const files=Array.from(transfer.files)
    if(files.length)return accept(files)
    const url=transfer.getData('text/uri-list').split(/\r?\n/).find(line=>line&&!line.startsWith('#'))||
      transfer.getData('text/plain').trim()
    if(url&&share)share(url)
  })
}
