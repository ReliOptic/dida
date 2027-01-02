// Gestures of this prototype, moved by the kit's own spring.
import {useEffect,useRef} from 'react'
import {stepSpring,SPRINGS} from '@/components/liquid-glass/engine'
import {TAB_BAR} from '@/components/liquid-glass/glass-tab-bar-motion'

const omega=({response,damping})=>({omega:2*Math.PI/response,zeta:damping})
export const SETTLE=omega(TAB_BAR.settle),SLIDE=SPRINGS.slide,DRAG=SPRINGS.drag
export const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches

// A value that can be caught and sent elsewhere at any moment, with its speed kept.
export function spring(x,apply){
  const s={x,v:0}
  let frame,last,target=x,feel=SETTLE,done
  function tick(now){
    const dt=Math.min(.032,(now-last)/1000);last=now
    const moving=stepSpring(s,target,feel,dt)&&(Math.abs(s.x-target)>.3||Math.abs(s.v)>4)
    if(!moving){s.x=target;s.v=0;frame=0}
    else frame=requestAnimationFrame(tick)
    apply(s.x)
    if(!moving){const f=done;done=null;f?.()}
  }
  return {
    get x(){return s.x},
    to(next,{speed,with:f=SETTLE,then}={}){
      target=next;feel=f;done=then
      if(speed!==undefined)s.v=speed
      if(still()){s.x=next;s.v=0;cancelAnimationFrame(frame);frame=0;apply(next);done=null;then?.();return}
      if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
    },
    hold(next){cancelAnimationFrame(frame);frame=0;done=null;s.v=0;if(next!==undefined){s.x=next;apply(next)}},
    stop(){cancelAnimationFrame(frame);frame=0}
  }
}

// One finger, one axis. `start` decides whether the gesture is ours.
export function useDrag(ref,{axis,start,move,end}){
  const live=useRef()
  live.current={axis,start,move,end}
  useEffect(()=>{
    const el=ref.current
    if(!el)return
    let d
    const at=e=>axis==='x'?e.clientX:e.clientY,other=e=>axis==='x'?e.clientY:e.clientX
    const down=e=>{
      if(d||e.button!==0||e.target.closest('[data-glass-host],input,select,[role=slider],[role=switch]'))return
      if(live.current.start(e)===false)return
      d={id:e.pointerId,from:at(e),across:other(e),on:false,trail:[[at(e),e.timeStamp]]}
    }
    const moved=e=>{
      if(e.pointerId!==d?.id)return
      const by=at(e)-d.from
      if(!d.on){
        if(Math.abs(other(e)-d.across)>10&&Math.abs(by)<10){d=null;return}
        if(Math.abs(by)<6)return
        d.on=true;d.from+=Math.sign(by)*6
        try{el.setPointerCapture(e.pointerId)}catch{}
      }
      d.trail.push([at(e),e.timeStamp])
      while(d.trail.length>2&&e.timeStamp-d.trail[0][1]>80)d.trail.shift()
      live.current.move(at(e)-d.from,e)
    }
    const up=e=>{
      if(e.pointerId!==d?.id)return
      const {on,trail,from}=d,[x,t]=trail[0]
      d=null
      if(!on)return
      const stop=c=>{c.stopPropagation();c.preventDefault()}
      el.addEventListener('click',stop,{capture:true,once:true})
      setTimeout(()=>el.removeEventListener('click',stop,{capture:true}),50)
      live.current.end(at(e)-from,e.type==='pointercancel'||e.timeStamp===t?0:(at(e)-x)/(e.timeStamp-t)*1000)
    }
    el.addEventListener('pointerdown',down)
    addEventListener('pointermove',moved);addEventListener('pointerup',up);addEventListener('pointercancel',up)
    return ()=>{
      el.removeEventListener('pointerdown',down)
      removeEventListener('pointermove',moved);removeEventListener('pointerup',up);removeEventListener('pointercancel',up)
    }
  },[])
}
