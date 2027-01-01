// The actor and panel share a transparent window. Anchor the panel to the
// feet when there's room, and keep its point aimed at the chest near edges.
export function couplePanel(mac,stage,pet,box,dida){
  const popover=box.parentElement
  const reduce=matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)')
  let last='',left=true
  const clamp=(v,low,high)=>Math.max(low,Math.min(high,v))
  function place(){
    if(box.hidden){
      last=''
      dida.companion?.(0)
      return
    }
    // Opening the widget sends a resize and a separate anchor event. Do not
    // attach an underlay at the old collapsed window's dimensions.
    if(mac&&(innerWidth<348||!stage.style.getPropertyValue('--x')))return
    const b=pet.getBoundingClientRect()
    const h=box.offsetHeight
    const stacked=!mac&&matchMedia('(max-width: 680px)').matches
    dida.companion?.(stacked?0:left?-1:1)
    if(mac){
      const bottom=clamp(innerHeight-b.bottom+9,9,innerHeight-h-12)
      popover.style.bottom=bottom+'px'
    }
    const rect=box.getBoundingClientRect()
    const tip=clamp(b.top+b.height*.43-rect.top,36,h-36)
    popover.style.setProperty('--tip',tip+'px')
    if(!mac)return
    const radius=parseFloat(getComputedStyle(box).borderRadius)
    const bounds=reduce.matches?null:[rect.x,rect.y,rect.width,rect.height,radius].map(Math.round)
    const key=JSON.stringify(bounds)
    if(key!==last){
      mac.widget('surface',bounds)
      last=key
    }
  }
  mac?.onPosition(pos=>{
    left=pos.left
    stage.style.setProperty('--x',pos.x+'px')
    stage.style.setProperty('--y',pos.y+'px')
    stage.classList.toggle('right-panel',!left)
    last=''
    place()
  })
  mac?.onMaterial?.(mode=>{document.body.dataset.material=mode})
  const observer=new ResizeObserver(place)
  observer.observe(box)
  observer.observe(pet)
  reduce.addEventListener('change',place)
  window.addEventListener('resize',place)
  return place
}
