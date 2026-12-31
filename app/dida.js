import * as T from 'three'
import {color,group,vec,smooth,PI,sin,cos,abs,materials,mesh,loft,grid,ball,profile,morph,randomStream,reduced} from './sculpt.js'
import {makeCape,makeAcorn} from './wardrobe.js'

const espresso='#4f291d', copper='#b54924', cream='#ffd7a4'
const bell=x=>Math.exp(-x*x)
const shade=(c,k)=>c.multiplyScalar(k)

// An ear is a tapered shell with a scooped concha, a rolled rim and a
// lightly swept fan of guard hairs. The tuft follows the ear joint.
function makeEar(head,mat,s,side){
  const joint=group(head,'Pinna_'+side,[s*84,61,-23])
  loft(joint,'Auricle_'+side,mat.fur,[
    [-28,3,4],[-1,48,35],[42,56,36],[87,49,32],[133,34,23],[167,23,16],[197,12,9],[230,0,0]
  ],(x,y,z,t,a)=>{
    const w=smooth(0,45,y)*(1-smooth(167,196,y))
    const hollow=(1-smooth(.7,1.23,abs(a)))*w
    return color('#a2421a').lerp(color('#4b1d11'),hollow).multiplyScalar(1-.26*bell((y-38)/44)-.38*t)
  },{
    shape:(x,y,z,t,a)=>[x+s*10*t*t,y,z-27*smooth(0,48,y)*(1-smooth(135,197,y))*(1-smooth(0,1.18,abs(a)))-13*t*t],
    sides:44,steps:32,repeat:[.77,.68]
  })
  const random=randomStream(s+105),vertices=[],colours=[],indices=[]
  for(let i=0;i<(reduced()?23:147);i++){
    const lobe=(i%7-3)/6
    const spread=lobe+(random()-.5)*.16, length=48+random()*27+28*cos(13*lobe+s*.5)
    const stem=vec(10*s+spread*30,171+random()*17,-20+random()*12)
    const tone=color('#572110').lerp(color('#b54e22'),random()*.72)
    const width=(reduced()?2.9:1.25)*(.45+random())
    const offset=random()*18-10
    for(let j=0;j<7;j++){
      const t=j/6,w=width*(1-.99*t),v=vertices.length/3
      const x=stem.x+t*(spread*26+offset*.57)+t*t*(42*spread-16*s)
      const y=stem.y+length*t,z=stem.z+t*(stem.z-3)-9*t*t+5*lobe*t
      vertices.push(x-w,y,z,x+w,y,z+.36*w)
      colours.push(...tone.toArray(),...tone.toArray())
      if(j)indices.push(v-2,v-1,v,v,v-1,v+1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(joint,'Brush_'+side,geo,mat.silk)
  return joint
}

function makeHead(parent,mat){
  const head=group(parent,'Head',[0,1186,6])
  const eyes=[],ears=[]
  loft(head,'Mask',mat.fur,[
    [-138,0,0,47],[-132,54,60,45],[-116,87,106,49],[-91,113,141,42],[-64,129,160,36],
    [-43,135,156,33],[-21,136,145,24],[3,133,133,10],[35,127,123,2],
    [68,114,109,0],[96,94,89,0],[118,64,61,0],[129,35,31,0],[133,0,0,0]
  ],(x,y,z,t,a)=>{
    const ax=abs(x)
    const bib=-50+23*bell((ax-60)/38)-58*smooth(73,115,ax)
    const patch=(1-smooth(bib-7,bib+8,y))*smooth(.15,.74,cos(a)+.5*smooth(96,140,-y))
    const base=color('#ab4321').lerp(color('#c16133'),.6*smooth(-20,133,y)).lerp(color(cream),patch)
    const socket=bell((ax-98)/22)*bell((y-13)/27)*smooth(0,65,z)
    return shade(base,(1-.57*socket)*(1-.61*bell((y+46)/22)*smooth(179,204,z))*(1-.23*smooth(90,141,-y)))
  },{
    sides:128,steps:86,repeat:[2.15,1.19],
    shape:(x,y,z,t,a)=>[x,y,z+17*bell((y+43)/34)*bell(x/51)*smooth(88,176,z)]
  })
  for(const s of [-1,1]){
    const side=s>0?'L':'R'
    ears.push(makeEar(head,mat,s,side))
    const socket=group(head,'EyeSocket_'+side,[s*99,12,96])
    socket.rotation.y=s*.84
    socket.rotation.x=-.13
    const lid=group(socket,'Eye_'+side)
    ball(lid,'Iris_'+side,mat.eye,[0,0,0],[17.4,23,10.4])
    const light=ball(lid,'Catchlight_'+side,mat.glint,[-5,10,9.25],[1.9,1.95,1.3])
    light.castShadow=false
    eyes.push(lid)
  }
  const nose=ball(head,'Nose',mat.nose,[0,-43,204],[26,17,14],null,
    (x,y,z)=>[x*(1+.43*y),y,z])
  return {head,nose,eyes,ears}
}

function makeTail(root,mat){
  const tail=group(root,'PlumePivot',[0,203,-138])
  const plume=loft(tail,'Plume',mat.fur,[
    [154,0,0,-115,104],[184,107,72,-121,156],[232,165,123,-153,219],
    [312,184,130,-182,272],[436,189,149,-209,348],[574,202,166,-229,395],
    [708,211,164,-243,400],[812,197,148,-259,370],[932,168,131,-274,318],
    [1016,157,129,-279,293],[1102,184,135,-270,337],[1194,156,119,-257,409],
    [1266,109,92,-239,460],[1317,64,67,-228,484],[1362,35,45,-212,465],
    [1392,18,23,-208,432],[1412,8,10,-201,417],[1438,0,0,-195,422]
  ],(x,y,z,t,a)=>{
    const c=color('#923721').lerp(color('#d45e2a'),smooth(356,1400,y)*.87+.11)
    const side=sin(a)
    return shade(c,(.42+.58*smooth(274,1180,y))*(.23+.77*smooth(170,520,x))*(1.04-.12*side+.08*sin(6*a+12*t)))
  },{sides:90,steps:110,repeat:[3.5,3.36],
    shape:(x,y,z,t,a)=>[x+1.8*sin(a*7-12*t)*sin(a),y,z+2*sin(6*a+14*t)*cos(a)]})
  plume.position.set(0,-203,138)
  morph(plume,'Tip',p=>{
    const k=smooth(948,1454,p.y)
    return vec(88*k,32*k,-74*k)
  })
  morph(plume,'Sweep',p=>{
    const k=smooth(282,690,p.y)
    return vec(k*31*sin(p.y*.007-2),k*16*cos(p.y*.006),54*k)
  })
  return {tail,plume}
}

function makeBody(chest,root,mat){
  loft(chest,'Mantle',mat.fur,[
    [128,0,0],[136,86,91],[178,162,142],[261,209,192],[370,240,211],
    [480,225,200],[620,175,165],[798,149,139],[880,132,121],[976,94,87],
    [1055,82,77],[1141,74,68],[1193,0,0]
  ],(x,y,z,t,a)=>{
    const w=.594*smooth(121,319,y)+.22*smooth(710,1040,y)
    const bib=1-smooth(w-.05,w+.05,abs(a))
    const c=color(copper).lerp(color(cream),bib)
    return shade(c,(.55+.45*smooth(145,319,y))*(1-.73*bell((y-670)/133)*smooth(.37,.93,cos(a))-.62*bell((y-966)/46)-.54*bell((y-1067)/31)))
  },{sides:128,steps:88,repeat:[3.9,2.85]})
  const feet=[]
  for(const s of [-1,1]){
    const side=s>0?'L':'R'
    const foot=group(root,'Hindfoot_'+side,[s*92,47,4])
    foot.rotation.y=s*.735
    loft(foot,'Paw_'+side,mat.fur,[
      [-46,0,0,46],[-45,42,86,48],[-35,54,108,50],[-18,53,106,44],
      [1,47,88,29],[18,41,58,6],[46,37,44,0],[97,61,75,4],
      [161,71,83,6],[221,62,72,4],[268,0,0,0]
    ],(x,y,z,t,a)=>color('#52291b').lerp(color(copper),smooth(26,55,y)).multiplyScalar(.53+.21*smooth(-45,-12,y)),
    {sides:52,steps:42,repeat:[1.2,.92],shape:(x,y,z,t,a)=>{
      const fold=bell((abs(x)-17)/5.2)*smooth(80,144,z)
      return [x,y-4*fold,z-10*fold]
    }})
    feet.push(foot)
  }
  return feet
}

// Cross sections run along a single curved forelimb. All gestures share
// topology, including the transition into the darker fur on each paw.

export function createDida(scene){
  const mat=materials()
  const root=group(scene,'Dida_B')
  const spine=group(root,'Spine',[0,440,0])
  const chest=group(spine,'Body',[0,-440,0])
  const feet=makeBody(chest,root,mat)
  const arms=[makeArm(chest,mat,-1,'R'),makeArm(chest,mat,1,'L')]
  const cape=makeCape(chest,mat)
  const acorn=makeAcorn(chest,mat)
  return {root,spine,chest,feet,arms,cape,acorn,...makeTail(root,mat),...makeHead(chest,mat)}
}
function makeArm(parent,mat,s,side){
  const shoulder=[[123,832,57],[144,767,78]]
  const paths={
    Rest:[[155,708,123],[139,665,180],[108,650,224],[75,639,256],[44,629,268],[18,624,270],[4,623,269]],
    Welcome:[[171,708,127],[185,689,185],[196,693,236],[195,717,285],[178,738,322],[156,749,342],[141,750,349]],
    Grip:[[160,708,131],[167,675,200],[164,658,264],[149,653,303],[126,656,316],[109,665,320],[96,669,320]],
    Lift:[[158,700,124],[139,698,215],[108,783,271],[93,848,289],[73,900,297],[44,920,299],[17,932,296]],
    Wash:[[172,751,137],[158,756,234],[135,825,262],[104,921,248],[85,988,204],[66,1024,181],[49,1043,170]],
    Bury:[[152,674,116],[144,573,181],[120,489,245],[77,428,302],[47,406,338],[26,395,349],[16,391,349]],
    Rake:[[147,681,115],[143,610,159],[136,566,205],[121,530,240],[99,504,259],[76,490,270],[62,486,273]]
  }
  const radius=profile([23,44,46,45,41,40,37,28,.15].map(r=>[r,0,0]))
  // Parallel transport along the centre line keeps the cross sections
  // perpendicular even when the wrists turn back towards the muzzle.
  function sweep(points){
    const line=profile([...shoulder,...points])
    let last=-1,U=vec(1,0,0),V,C
    return (u,t)=>{
      if(t!==last){
        const dir=line(Math.min(1,t+.004)).sub(line(Math.max(0,t-.004))).normalize()
        U.addScaledVector(dir,-U.dot(dir)).normalize()
        V=dir.clone().cross(U)
        C=line(t)
        last=t
      }
      const a=2*PI*u,rad=radius(t).x
      const p=C.clone().addScaledVector(U,rad*cos(a)).addScaledVector(V,s*rad*sin(a))
      p.x*=s
      return p
    }
  }
  const rest=sweep(paths.Rest)
  const arm=grid(parent,'Forepaw_'+side,mat.fur,44,56,(u,t)=>{
    const p=rest(u,t)
    const tint=color(copper).lerp(color(espresso),smooth(.504,.548,t)).multiplyScalar(.28+.72*smooth(.133,.346,t))
    return [...p.toArray(),tint]
  },[.75,1.12])
  const uv=arm.geometry.attributes.uv
  for(const [name,points] of Object.entries(paths).slice(1)){
    const sample=sweep(points)
    morph(arm,name,(p,i)=>sample(uv.getX(i)/.75,uv.getY(i)/1.12).sub(p))
  }
  return arm
}
