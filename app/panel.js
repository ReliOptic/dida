import {appearance,ranges,clamp,petBase,panelBase,panelHeight,headroom,inset} from './layout.js'

// Keep the character, measured glass surface and arrow in the same system
// of screen points. CSS zoom lays out text at the selected scale.
export function couplePanel(mac,stage,pet,box,dida){
  const popover=box.parentElement
  const reduce=matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)')
  const stacked=matchMedia('(max-width: 680px)')
  const set=(name,v)=>stage.style.setProperty('--'+name,v)
  set('panel-width',panelBase+'px')
  set('pet-size',petBase+'px')
  set('headroom',headroom+'px')
  set('inset-x',inset+'px')
  let last='',position,values=appearance()
  function place(){
    if(box.hidden){
      last=''
      dida.companion?.(0)
      return
    }
    // A window resize and its IPC message can arrive in either order.
    if(mac&&(!position?.open||innerWidth!==position.bounds.width||innerHeight!==position.bounds.height))return
    const scale=mac?position.scale:Math.min(values.panelScale,(innerWidth-32)/panelBase)
    const column=!mac&&stacked.matches
    set('panel-scale',scale)
    dida.companion?.(column?0:position?.left===false?1:-1)
    const petRect=pet.getBoundingClientRect()
    const chest=petRect.top+petRect.height*.43
    const guard=32*scale
    if(mac){
      const h=box.getBoundingClientRect().height
      // With a large pet and small menu the chest can be above the menu.
      // Lift the menu just enough to keep the tail off the rounded corners.
      const base=innerHeight-petRect.bottom+petRect.height*.038
      const bottom=clamp(clamp(base,innerHeight-chest-h+guard,innerHeight-chest-guard),10,innerHeight-position.strip-h-12)
      popover.style.bottom=Math.round(bottom)/scale+'px'
    }
    const r=box.getBoundingClientRect()
    popover.style.setProperty('--tip',clamp(chest-r.top,guard,r.height-guard)/scale+'px')
    if(!mac)return
    const radius=parseFloat(getComputedStyle(box).borderRadius)*scale
    const surface=reduce.matches?null:[...[r.x,r.y,r.width,r.height,radius].map(Math.round),values.panelOpacity]
    const key=JSON.stringify(surface)
    if(key!==last){
      mac.widget('surface',surface)
      last=key
    }
  }
  function preview(settings){
    const next=appearance(settings)
    const resized=!position||values.petScale!==next.petScale||values.panelScale!==next.panelScale
    values=next
    set('pet-opacity',values.petOpacity)
    set('panel-opacity',values.panelOpacity)
    set('pet-scale',values.petScale)
    if(mac&&resized)mac.widget('appearance',values)
    else place()
  }
  mac?.onPosition(pos=>{
    position=pos
    set('pet-size',pos.size+'px')
    set('x',pos.x+'px')
    set('y',pos.y+'px')
    if(pos.open){
      set('panel-scale',pos.scale)
      set('max-panel-height',Math.min(panelHeight,(pos.bounds.height-pos.strip-headroom)/pos.scale)+'px')
      stage.classList.toggle('right-panel',!pos.left)
    }
    last=''
    place()
  })
  mac?.onMaterial?.(mode=>{document.body.dataset.material=mode})
  const observer=new ResizeObserver(place)
  observer.observe(box)
  observer.observe(pet)
  reduce.addEventListener('change',place)
  window.addEventListener('resize',place)
  return {place,preview}
}

export function bindAppearance(settings,preview,save){
  const inputs=Object.keys(ranges).map(id=>document.getElementById(id))
  const factor=v=>v.toFixed(2)+'×'
  function update(){
    for(const input of inputs){
      const v=settings[input.id]
      input.value=v
      const label=input.id.endsWith('Scale')?factor(v):Math.round(v*100)+'%'
      input.setAttribute('aria-valuetext',label)
      input.nextElementSibling.value=label
    }
    document.getElementById('scaleSummary').textContent=factor(settings.petScale)+' / '+factor(settings.panelScale)
    preview(settings)
  }
  for(const input of inputs){
    const [min,max]=ranges[input.id]
    Object.assign(input,{min,max,step:.05})
    if(input.id.endsWith('Scale'))anchorSlider(input,min,max)
    input.oninput=()=>{
      settings[input.id]=input.valueAsNumber
      update()
      save()
    }
  }
  document.getElementById('resetAppearance').onclick=()=>{
    Object.assign(settings,appearance())
    update()
    save()
  }
  update()
}

// Resizing moves both the window and the range under the pointer. Use the
// original track in screen coordinates for one gesture. Arrow keys, VoiceOver
// and regular opacity controls retain their native range behaviour.
function anchorSlider(input,min,max){
  input.addEventListener('pointerdown',e=>{
    if(e.button!==0||!e.isPrimary)return
    e.preventDefault()
    input.focus({preventScroll:true})
    const rect=input.getBoundingClientRect()
    const edge=8*rect.width/input.offsetWidth
    const start=e.screenX-e.clientX+rect.left+edge
    const span=rect.width-2*edge
    function move(event){
      if(event.pointerId!==e.pointerId)return
      const previous=input.value
      input.valueAsNumber=clamp(min+(max-min)*(event.screenX-start)/span,min,max)
      if(input.value!==previous)input.dispatchEvent(new Event('input',{bubbles:true}))
    }
    input.setPointerCapture(e.pointerId)
    input.addEventListener('pointermove',move)
    input.addEventListener('lostpointercapture',()=>{
      input.removeEventListener('pointermove',move)
      input.dispatchEvent(new Event('change',{bubbles:true}))
    },{once:true})
    move(e)
  })
}
