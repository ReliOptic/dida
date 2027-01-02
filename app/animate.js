import {kind,paintSign} from './sign.js'
import {flock} from './pile.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {createDida} from './dida.js'
import {group,sin,cos,PI,clamp,smooth,chooseQuality} from './sculpt.js'

const pulse=(x,a,b,c,d)=>smooth(a,b,x)*(1-smooth(c,d,x))
const hop=(t,start,duration)=>{
  const f=clamp((t-start)/duration,0,1)
  return 4*f*(1-f)
}
function parcel(parent){
  const card=group(parent,'File')
  const paper=new T.Mesh(new RoundedBoxGeometry(278,277,14,4,7),
    new T.MeshStandardMaterial({name:'Paper',color:0xfff4d9,roughness:1}))
  const surface=document.createElement('canvas')
  surface.width=surface.height=512
  const print=new T.CanvasTexture(surface)
  print.colorSpace=T.SRGBColorSpace
  const photo=new T.Mesh(new T.PlaneGeometry(253,253),new T.MeshBasicMaterial({name:'Label',map:print}))
  photo.position.z=7.4
  card.add(paper,photo)
  let stamp=0
  card.setFile=async (file,count=1)=>{
    const id=++stamp,label=kind(file)
    paintSign(surface,label,count)
    print.needsUpdate=true
    if(label!=='Photo'||file.size>48e6)return
    try{
      const bitmap=await createImageBitmap(file,{resizeWidth:640})
      if(id===stamp){
        paintSign(surface,label,count,bitmap)
        print.needsUpdate=true
      }
      bitmap.close()
    }catch{/* The illustrated photo sign remains for unsupported formats. */}
  }
  card.setFile({name:'Dida.pdf'})
  paper.name='Paper'
  photo.name='Preview'
  return card
}

export function actor(parent,software=false,density=.15){
  chooseQuality(software)
  const m=createDida(parent)
  m.card=parcel(m.chest)
  flock(m.root,software ? .027 : density)
  return m
}

// App gestures and portable animation clips are sampled from this pose function.
export function poseDida(m,t,action='',p=0,aimX=0,aimY=0,reaching=0,turn=0,duration=6){
  // The shoulders lead the turn, followed by the head and then the plume.
  // Delay opposite paws so a wash and a raking stroke alternate naturally.
  const search=action==='scout'?pulse(p,0,.37,2.7,3.5):0
  const scanning=search*(.99*pulse(p,.38,.65,1.07,1.51)-.59*pulse(p,1.29,1.54,1.93,2.18))
  const spring=search*(hop(p,.61,.42)*71+hop(p,2.18,.49)*63)
  const offset=search*smooth(.6,1.01,p)*(1-smooth(2.19,2.68,p))
  const hunt=search*pulse(p,.96,1.24,1.82,2.15)
  const washing=action==='wash'?pulse(p,.28,.84,2.7,3.31):0
  const wipe=sin(11.3*p)*washing
  const bury=action==='cache'?pulse(p,.07,.87,2.37,3.16):0
  const pat=action==='cache'?pulse(p,.95,1.28,2.12,2.48):0
  const rake=sin(p*15)*pat
  const hiddenNut=action==='wash'?pulse(p,.03,.39,3.19,3.63):
    action==='cache'?pulse(p,.73,1.02,2.42,3.19):0
  const sleep=action==='sleep'?pulse(p,0,.93,duration-.66,duration):0
  const stash=action==='stash'?pulse(p,.09,.57,.79,1.34):0
  const dig=action==='dig'?pulse(p,.04,.43,1.33,1.95):0
  const snack=action==='snack'?pulse(p,.04,.62,1.49,2.06):0
  const happy=action==='happy'?pulse(p,.03,.22,.61,.94):0
  const look=action==='look'?pulse(p,.03,.35,.78,1.22):0
  const bounce=spring+(action==='happy'?hop(p,.11,.475)*53+hop(p,.602,.258)*19:
    action==='stash'?hop(p,1.13,.46)*29:0)
  const nibble=snack*sin(p*21), claws=sin(p*14)*dig
  const phase=t*PI/3,breath=sin(phase*2)
  const sniff=Math.max(hunt,pulse(t%6,1.25,1.49,1.89,2.16)*(1-sleep))
  const receive=action==='receive'||action==='file'
  const taking=receive?smooth(0,.32,p):action==='stash'?1-smooth(.18,.78,p):0
  const ready=receive?1-taking:action==='stash'?0:reaching
  const active=ready+taking
  const yaw=turn+.023*sin(phase)+.17*aimX-.15*dig-.047*stash+.38*scanning-.29*bury+.075*wipe+.15*washing
  m.root.position.set(144*offset,bounce,0)
  m.root.rotation.y=yaw
  m.spine.rotation.x=.129*dig+.085*stash+.03*sleep+.009*claws+.052*snack+.79*bury+.024*rake+.13*washing+.27*hunt
  m.spine.position.y=440+3*breath-12*dig-9*stash-7*sleep-85*bury-24*washing-28*hunt
  m.head.rotation.order='YXZ'
  m.head.rotation.x=.009+.019*breath-.138*aimY+.212*active+.199*stash+.232*sleep+.248*snack+.032*nibble+.081*look+.14*dig+.184*bury+.328*washing+.047*wipe+.11*hunt-.19*search+.18*hunt
  m.head.rotation.y=-.544+.021*cos(phase)+.368*aimX+.285*active+.19*stash+.44*snack+.211*dig-.25*look+.89*scanning+.54*washing+.33*bury
  m.head.rotation.z=.022+.018*sin(phase)-.047*aimX-.126*look+.068*happy+.157*sleep+.113*wipe-.118*scanning
  m.head.position.y=1186+2.8*breath+3*sniff*sin(t*24)-11*sleep+4*nibble-24*snack-80*washing-6*wipe
  m.nose.position.z=204+4.2*sniff*cos(t*24)
  m.nose.scale.y=1+.087*sin(t*18)*sniff
  m.tail.rotation.z=.026*sin(phase*2-.7)+.013*sin(phase*4)-.00036*bounce+.038*ready-.03*stash+.014*claws-.037*sleep-.11*bury-.083*search+.044*wipe+.028*rake
  m.tail.rotation.x=.024*sin(phase*2)-.075*ready+.135*bury-.101*search
  m.tail.rotation.y=.067*sin(phase)-.08*aimX+.24*scanning+.085*washing
  m.plume.morphTargetInfluences[0]=.39*sin(phase*2-1)+.17*sin(phase*4)+.52*sniff-.24*ready+.44*bury+.56*search*sin(p*6.1)
  m.plume.morphTargetInfluences[1]=.35*sin(phase*2-.73)+.26*dig
  const blink=Math.max(pulse(t%6,2.12,2.207,2.25,2.354),pulse(t%6,5.21,5.3,5.32,5.43),sleep,happy,.89*stash,washing,pulse(p,.7,.86,.94,1.1)*bury)
  for(const [i,lid] of m.eyes.entries()){
    const s=i?1:-1
    const flick=pulse((t+.19*i)%6,1,1.12,1.48,1.83)*sin((t+.19*i)*24)
    m.ears[i].rotation.z=-s*(.296+.018*breath+.123*flick+.248*sleep+.106*stash-.19*ready+.182*washing+.084*wipe*s-.088*search+.14*bury)
    m.ears[i].rotation.y=s*(.25+.056*flick+.23*scanning*s+.14*ready*aimX*s)
    lid.scale.y=1-.934*blink
    lid.scale.z=1-.44*blink
    lid.position.set(2.2*aimX,3*aimY-2.5*active,0)
    m.feet[i].rotation.x=-bounce*(i?1:-.66)*.002
    const rub=.22*(washing+s*wipe)
    const stroke=.18*(pat+s*rake)
    m.arms[i].morphTargetInfluences.splice(0,6,ready,taking,
      snack+nibble*.021+rub,washing-rub,bury-stroke,dig+s*claws*.213+stroke)
  }
  const hold=1-Math.max(active,dig,hiddenNut)
  m.acorn.scale.setScalar(Math.max(hold,.00001))
  m.acorn.rotation.set(-.042+.33*snack,-.17,-.053+.028*breath+.072*nibble)
  m.acorn.position.set(1,678+290*snack+6*nibble-95*dig-245*bury-93*washing,233+36*snack+83*bury)
  m.card.position.set(0,742+26*ready-22*stash,282+45*ready)
  m.card.rotation.set(-.05+.12*stash,.071,-.08+.028*breath)
  const file=receive?smooth(0,.155,p)*(.67+.33*taking):taking
  m.card.scale.setScalar(file)
  m.card.visible=file>0
  return yaw
}

export const durationOf={happy:1,stash:1.88,dig:2,look:1.32,snack:2.25,sleep:6,scout:3.5,wash:3.75,cache:3.25}
export function stage(canvas,capture=false,software=false,density=capture?1:.28){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
  renderer.setClearColor(0x000000,0)
  renderer.shadowMap.enabled=!software&&density>.02
  renderer.shadowMap.type=T.VSMShadowMap
  const camera=new T.OrthographicCamera(-842,842,842,-842,100,9300)
  camera.position.set(0,861,6050)
  camera.lookAt(0,775,0)
  const scene=new T.Scene(),pivot=group(scene,'Center')
  const m=actor(pivot,software,density)
  const card=m.card
  // A depth-tested cutout for computers without WebGL 2. Rendering the
  // label last with zero alpha preserves any paw in front of the paper.
  if(capture==='cutout'){
    const face=card.getObjectByName('Preview')
    face.renderOrder=10
    face.material=new T.MeshBasicMaterial({transparent:true,blending:T.NoBlending,opacity:0})
  }
  const key=new T.DirectionalLight(0xfff2e6,3.12)
  key.position.set(-1990,2340,1830)
  key.target.position.y=764
  key.castShadow=true
  Object.assign(key.shadow.camera,{left:-971,right:971,top:971,bottom:-971,near:1200,far:4400})
  key.shadow.mapSize.set(512,512)
  key.shadow.radius=12
  key.shadow.blurSamples=16
  key.shadow.intensity=.65
  key.shadow.bias=-.0003
  key.shadow.normalBias=3.2
  const rim=new T.DirectionalLight(0xffdec5,3.8)
  rim.position.set(2.2,2.8,-3.7)
  const fill=new T.DirectionalLight(0xe5edff,.37)
  fill.position.set(4,2,3)
  const edge=new T.DirectionalLight(0xffd5a3,1.85)
  edge.position.set(-3.5,1.7,-3)
  scene.add(key,key.target,edge,rim,fill,new T.HemisphereLight(0xfff9f5,0xffdccf,.72))

  let panelSide=0
  let last=0,clock=0,action='',elapsed=0,duration=0,aimX=0,aimY=0,reaching=0
  let targetX=0,targetY=0,drag=false,nextSnack=9,turn=0
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let idleTime=0,dirty=true,frequency='normal',track=true,index=0,after=''
  const routine=['scout','snack','wash','cache','scout','sleep']
  const interval=()=>frequency==='often'?7:16
  function resize(){
    const w=canvas.clientWidth
    dirty=true
    renderer.setPixelRatio(capture?1:Math.min(3,Math.max(1.5,devicePixelRatio),(software?420:1100)/w))
    renderer.setSize(w,w,false)
  }
  resize()
  if(!capture)new ResizeObserver(resize).observe(canvas)
  reduced.addEventListener('change',()=>{action='';clock=0;dirty=true})

  function pose(t){
    const yaw=poseDida(m,t,action,elapsed,aimX,aimY,reaching,turn,duration)
    pivot.position.x=-162*cos(yaw)+68*sin(yaw)
    if(capture==='cutout')card.rotation.set(0,0,0)
    if(!capture&&canvas.dataset.motion!==action)canvas.dataset.motion=action
    renderer.render(scene,camera)
  }
  const gl=renderer.getContext()
  let pending
  function loop(now){
    requestAnimationFrame(loop)
    // Avoid building up a queue of GPU work on virtual displays.
    if(pending){
      if(gl.clientWaitSync(pending,0,0)===gl.TIMEOUT_EXPIRED)return
      gl.deleteSync(pending)
      pending=null
    }
    const dt=(now-last)/1000
    if(reduced.matches&&!dirty&&(!action||action==='receive'))return
    if(dt<1/(software?14:action||drag?42:26)||document.hidden||!canvas.checkVisibility({visibilityProperty:true}))return
    dirty=false
    last=now
    const delta=Math.min(.16,dt)
    if(!reduced.matches)clock+=delta
    idleTime+=delta
    const weight=1-Math.exp(-delta*9)
    // In the absence of a nearby pointer, face the open companion panel.
    const resting=track&&panelSide?(panelSide>0?1.46:-.43):0
    aimX+=((idleTime<3?targetX:resting)-aimX)*weight
    aimY+=((idleTime<3?targetY:0)-aimY)*weight
    reaching+=(Number(drag)-reaching)*weight
    if(action&&(elapsed+=delta)>duration){
      action=after
      after=''
      elapsed=0
      duration=durationOf[action]||1
    }
    if(!action&&!drag&&!reduced.matches&&frequency!=='off'&&clock>=nextSnack){
      action=routine[index++%routine.length]
      if(action==='sleep'&&idleTime<14)action='look'
      duration=durationOf[action]
      nextSnack=clock+duration+interval()
    }
    if(reduced.matches){aimX=0;aimY=0;reaching=drag?1:0}
    pose(clock)
    if(software){
      pending=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
    }
  }
  if(capture)return Object.assign((time,name,at,x=0,y=0,reach=0,heading=0)=>{
    action=name;elapsed=at;duration=durationOf[name]||2
    aimX=x;aimY=y;reaching=reach;turn=heading
    pose(time)
    return canvas.toDataURL()
  },{setFile:card.setFile})
  const ray=new T.Raycaster()
  pose(0)
  requestAnimationFrame(loop)
  return {
    hit(x,y){
      const uv=new T.Vector2(x*2-1,1-y*2)
      ray.setFromCamera(uv,camera)
      const intersections=ray.intersectObject(m.root,true)
      return intersections.some(({object})=>{
        for(let part=object;part;part=part.parent)if(!part.visible)return false
        return true
      })
    },
    companion(side){
      if(side===panelSide)return
      panelSide=side
      if(!drag)idleTime=3
      dirty=true
    },
    configure(options){
      frequency=options.frequency
      track=options.track
      if(!track)targetX=targetY=0
      if(frequency==='off'&&action!=='receive')action=after=''
      nextSnack=clock+Math.min(6,interval())
      dirty=true
    },
    turnBy(radians){turn+=radians;dirty=true},
    receive(file,count=1,swap=false){
      after=''
      turn=0
      card.setFile(file,count).then(()=>{dirty=true})
      action='receive';elapsed=(swap||reduced.matches) ? .5 : 0;duration=Infinity;dirty=true
    },
    act(name,preview=false,follow=''){
      if(preview)turn=0
      dirty=true
      action=reduced.matches&&!preview?'':name
      elapsed=0
      duration=durationOf[name]||1
      after=action==='stash'?follow:''
      nextSnack=clock+duration+interval()
    },
    point(x,y,files=false){
      if(drag!==files)dirty=true
      if(action==='sleep'||files&&action!=='receive')action=after=''
      drag=files
      if(!track&&!files)return
      targetX=clamp(x,-1,1)
      targetY=clamp(y,-1,1)
      idleTime=0
    },
    stop(){dirty=true;drag=false;targetX=0;targetY=0}
  }
}
