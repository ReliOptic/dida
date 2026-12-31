// Finder hands us the files only during "drop". Capture them synchronously,
// before waiting for a frame or doing any library / filesystem work.
export function connectDrop(pet, actor, accept, reject, available, share){
  let active=false, timeout, origin
  function position(event){
    const rect=pet.getBoundingClientRect()
    return [(event.clientX-rect.left)/rect.width,(event.clientY-rect.top)/rect.height]
  }
  function onActor(event){
    if(!pet.contains(event.target)||!event.dataTransfer||!available())return false
    const transfer=event.dataTransfer
    if(!transfer.types.includes('Files')&&!transfer.files.length&&
      !(share&&transfer.types.some(t=>t==='text/uri-list'||t==='text/plain')))return false
    const [x,y]=position(event)
    // Retain the acquired point if the paw moves beneath a stationary pointer.
    return actor.hit(x,y)||(active&&Math.hypot(x-origin[0],y-origin[1])<.048)
  }
  function leave(){
    clearTimeout(timeout)
    if(!active)return
    active=false
    pet.removeAttribute('data-receiving')
    actor.stop()
  }
  function approach(event){
    // Prevent navigation if a file is released on the transparent surround.
    event.preventDefault()
    const over=onActor(event)
    if(event.dataTransfer)event.dataTransfer.dropEffect=over?'copy':'none'
    if(!over)return leave()
    if(!active){
      origin=position(event)
      active=true
      pet.setAttribute('data-receiving','')
    }
    const [x,y]=position(event)
    actor.point((x-.4)*2,(.5-y)*2,true)
    clearTimeout(timeout)
    timeout=setTimeout(leave,1200)
  }
  window.addEventListener('dragenter',approach)
  window.addEventListener('dragover',approach)
  window.addEventListener('dragleave',event=>{
    if(!event.relatedTarget||!pet.contains(event.relatedTarget))leave()
  })
  window.addEventListener('dragend',leave)
  window.addEventListener('drop',event=>{
    event.preventDefault()
    const hit=onActor(event)
    leave()
    if(!hit)return
    const transfer=event.dataTransfer
    if([...transfer.items].some(item=>item.webkitGetAsEntry?.()?.isDirectory)){
      return reject(Error('폴더 안에서 파일을 선택해 주세요.'))
    }
    const files=Array.from(transfer.files)
    if(files.length)return accept(files,position(event))
    const url=transfer.getData('text/uri-list').split(/\r?\n/).find(line=>line&&!line.startsWith('#'))||
      transfer.getData('text/plain').trim()
    if(url&&share)share(url)
  })
}
