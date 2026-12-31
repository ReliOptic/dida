import {color,group,mix,PI,cos,sin,abs,pow,smooth,loft,grid,reduced} from './sculpt.js'

// Turn the fabric back at its hem. The reverse side and rolled seam are
// geometry, so the cape keeps its volume when the character turns away.
function garment(parent,name,mat,shape,sections,repeat){
  const cloth=grid(parent,name,mat,128,sections,(u,v)=>{
    const q=2*v,back=q>1
    const t=.5-.5*cos(PI*q),lining=sin(PI*q)
    const thick=Math.tanh(lining*7)*smooth(0,.018,Math.min(u,1-u))
    const [x,y,z,c]=shape(u,t,thick)
    return [x,y,z,c.multiplyScalar(back ? .51 : 1)]
  },repeat,false)
  return cloth
}

export function makeCape(parent,mat){
  const cape=group(parent,'Cape')
  const wool=color('#1c3333')
  garment(cape,'Cape_Skirt',mat.wool,(u,t,h)=>{
    const gap=.158*pow(1-smooth(0,.65,t),1.75)-.01+.034*smooth(.7,1,t)+.097*(1-smooth(0,.221,t))
    const a=gap+2*(PI-gap)*u
    const f=cos(a),fw=Math.max(0,f),w=sin(a)
    const hem=750+23*fw**3-25*pow(abs(w),6)-83*Math.max(0,-f)
    const neck=1016-96*pow(fw,6)
    const fold=2.7*sin(9*a+2*t)+2.2*cos(12*a+1.4*t)
    const X=mix(259,97,t)+12*sin(PI*t)+9*h+fold
    const Z=mix(217,104,t)+10*sin(PI*t)+9*h+fold
    const y=mix(hem,neck,t)+1.2*cos(11*a)
    const c=wool.clone().multiplyScalar(1.08+.18*fold/5-.53*smooth(859,918,y)-.16*pow(fw,124)-.49*Math.exp(-((y-876-w*32)**2)/390)*pow(fw,21))
    return [X*w,y,Z*f,c]
  },56,[4.2,1.94])
  garment(cape,'Turned_Collar',mat.wool,(u,t,h)=>{
    const gap=.178*(1-t)+.036
    const a=gap+2*(PI-gap)*u
    const f=cos(a),fw=Math.max(0,f),w=sin(a)
    const corner=pow(fw,7)
    const top=1028-102*corner
    const lower=928-37*pow(fw,3)+46*pow(fw,29)+20*pow(abs(w),4)
    const hang=1-smooth(0,.43,t)
    const roll=12.8*h+8.9*sin(t*PI)
    const X=mix(149,99,t)+roll+6*hang
    const Z=mix(162,96,t)+roll+4*hang+5*fw
    const y=mix(lower,top,t)+2*sin(a*5)
    return [X*w,y,Z*f,wool.clone().multiplyScalar(1.32-.14*pow(fw,24)+.08*cos(6*a))]
  },44,[3.1,.78])
  const toggle=loft(cape,'Horn_Toggle',mat.wood,[
    [-58,.2,.2],[-55,4,5],[-42,7,7],[2,13,12],[44,21,19],[54,20,18],[58,15,15],[59,0,0]
  ],(x,y,z,t,a)=>{
    const grain=.25*sin(19*a+sin(y*.37))+.22*sin(8*a+2*cos(.21*y))+.18*cos(29*a+y*.13)
    return color('#573323').lerp(color('#c98744'),smooth(4,47,y)).multiplyScalar(.85+grain+.23*sin(.24*y+cos(a)))
  },{sides:78,steps:45})
  toggle.position.set(-4,882,151)
  toggle.rotation.z=-1.35
  return cape
}

export function makeAcorn(parent,mat){
  const acorn=group(parent,'Acorn')
  loft(acorn,'Seed',mat.wood,[
    [-78,0,0],[-72,11,10],[-64,21,21],[-37,43,43],[-8,53,53],[14,54,54],[31,47,47],[36,0,0]
  ],(x,y,z,t,a)=>{
    const grain=.14*sin(34*a+1.1*sin(4*t))+.088*cos(67*a+sin(3*a-4*t))
    return color('#cc6421').multiplyScalar(.87+grain-.6*smooth(-8,26,y)-.53*smooth(10,71,-y))
  })
  // Staggered rows of overlapping scales on the acorn cup.
  grid(acorn,'Cupule',mat.wood,reduced()?78:184,reduced()?33:68,(u,t)=>{
    const a=2*PI*u,b=t*PI*.76-.7
    const lat=5*t
    const v1=cos(17*a+PI*lat),v2=cos(17*a-PI*lat)
    const ridges=pow(Math.max(.001,(1+v1)*(1+v2)*.25),.31)
    const relief=ridges*smooth(0,.29,t)*(1-smooth(.78,1,t))
    const r=(60+6.8*relief)*Math.max(.001,cos(b))
    const y=21+49*sin(b)+5*relief
    const c=color('#361808').lerp(color('#925330'),relief).multiplyScalar(.24+.76*smooth(-4,37,y))
    return [r*sin(a),y,r*cos(a),c]
  })
  loft(acorn,'Stem',mat.wood,[
    [56,12,12],[70,9,9],[83,10,10],[91,14,14],[97,12,12],[101,0,0]
  ],'#5f3421',{steps:15,sides:19,shape:(x,y,z)=>[x+.13*(y-60),y,z]})
  return acorn
}
