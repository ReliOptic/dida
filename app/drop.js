// Finder exposes file bytes only during "drop". Look at the silhouette
// before DOM order: the popover overlaps part of the transparent canvas.
export function connectDrop(pet,inbox,actor,accept,reject,available,share,watch){
  let active,timeout,origin
  function position(event){
    const rect=pet.getBoundingClientRect()
    return [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height]
  }
  function target(event,[x,y]){
    const transfer=event.dataTransfer
    if(!transfer||!available())return
    if(!transfer.types.includes('Files')&&!transfer.files.length&&
      !(share&&transfer.types.some(t=>t==='text/uri-list'||t==='text/plain')))return
    // Keep the original grip while a reaching paw moves under the cursor.
    if(x>=0&&x<=1&&y>=0&&y<=1&&
      (actor.hit(x,y)||(active===pet&&Math.hypot(x-origin[0],y-origin[1])<.048)))return pet
    if(inbox.contains(event.target)&&inbox.getClientRects().length)return inbox
    // A near miss primes the ears and paws, but the transparent margin
    // can never claim a file or show a copy cursor.
    if(pet.contains(event.target)&&Math.hypot((x-.5)/.47,(y-.5)/.54)<1)return 'near'
  }
  function leave(){
    clearTimeout(timeout)
    if(!active)return
    if(active==='near')delete pet.dataset.anticipating
    else active.removeAttribute('data-receiving')
    active=null
    actor.stop()
  }
  function approach(event){
    event.preventDefault()
    const coords=position(event)
    const over=target(event,coords)
    if(event.dataTransfer)event.dataTransfer.dropEffect=over&&over!=='near'?'copy':'none'
    if(!over)return leave()
    if(active!==over){
      leave()
      origin=coords
      active=over
      if(over==='near')pet.dataset.anticipating=''
      else active.setAttribute('data-receiving','')
    }
    const [x,y]=coords
    actor.point((x-.4)*2,(.5-y)*2,over==='near' ? .52 : 1)
    clearTimeout(timeout)
    timeout=setTimeout(leave,1200)
  }
  window.addEventListener('dragenter',approach)
  window.addEventListener('dragover',approach)
  window.addEventListener('dragleave',event=>{
    const node=active==='near'?pet:active
    if(node?.contains(event.target)&&!node.contains(event.relatedTarget))leave()
  })
  window.addEventListener('dragend',leave)
  window.addEventListener('drop',event=>{
    event.preventDefault()
    const hit=target(event,position(event))
    leave()
    if(hit!==pet&&hit!==inbox)return
    const transfer=event.dataTransfer
    if([...transfer.items].some(item=>item.webkitGetAsEntry?.()?.isDirectory)){
      // One folder on its own is a place to keep an eye on.
      if(watch&&transfer.files.length===1)return watch(transfer.files[0])
      return reject(Error('Open the folder and drop the files inside it.'))
    }
    const files=Array.from(transfer.files)
    if(files.length)return accept(files)
    const url=transfer.getData('text/uri-list').split(/\r?\n/).find(line=>line&&!line.startsWith('#'))||
      transfer.getData('text/plain').trim()
    if(url&&share)share(url)
  })
}
