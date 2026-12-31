import * as T from 'three'
import {mesh,vec,randomStream,PI} from './sculpt.js'

// Fine tapered guard hairs. Distribute roots by triangle area rather than
// UVs so the crown and the curled tip do not become bald or overgrown.
function comb(surface,material,count,random){
  const g=surface.geometry,ind=g.index.array
  const {position,normal,color}=g.attributes
  const wool=surface.material.name==='Spruce_Wool'
  const tail=surface.name==='Plume',ear=surface.name.startsWith('Auricle')
  const mask=surface.name==='Mask'
  const p=vec(),n=vec(),q=vec(),r=vec(),t=vec(),w=vec(),c=vec(),guide=vec()
  let area=0
  const cdf=new Float64Array(ind.length/3)
  for(let k=0;k<ind.length;k+=3){
    p.fromBufferAttribute(position,ind[k])
    q.fromBufferAttribute(position,ind[k+1]).sub(p)
    r.fromBufferAttribute(position,ind[k+2]).sub(p)
    area+=q.cross(r).length()
    cdf[k/3]=area
  }
  const out=new T.BufferGeometry()
  const vertices=new Float32Array(count*9),normals=new Float32Array(count*9),colors=new Float32Array(count*9)
  const offsets=g.morphAttributes.position?.map(()=>new Float32Array(count*9))||[]
  let k=0
  for(let i=0;i<count;i++){
    const d=(i+random())/count*area
    while(cdf[k]<d)k++
    const ia=ind[k*3],ib=ind[k*3+1],ic=ind[k*3+2]
    const u=Math.sqrt(random()),v=random()*u
    function sample(attr,x){
      return x.fromBufferAttribute(attr,ia).multiplyScalar(1-u)
        .addScaledVector(q.fromBufferAttribute(attr,ib),u-v)
        .addScaledVector(r.fromBufferAttribute(attr,ic),v)
    }
    sample(position,p)
    sample(normal,n).normalize()
    sample(color,c).multiplyScalar(.36+random()*.65)
    // Undyed fibres catch the light among the darker teal yarn.
    if(wool)c.addScalar(.105*Math.pow(random(),7))
    const a=random()*2*PI
    if(wool)guide.set(Math.sin(a),Math.cos(a),Math.sin(a*2))
    else if(tail)guide.set(.51*Math.sin((p.y-185)*.009),1,.04)
    else if(mask)guide.set(p.x*.004,p.y*.003+.18,-1)
    else guide.set(0,ear?1:-1,-.17)
    const jitter=wool ? .85 : .4
    guide.x+=(random()-.5)*jitter
    guide.z+=(random()-.5)*jitter
    t.copy(guide).addScaledVector(n,-n.dot(guide)).normalize()
    const length=(.35+random()*.7)*(wool?7:tail?18:ear?13:8)
    const h=(.38+random())*(wool?2.3:tail?5.1:ear?4:3.6)
    const width=(.35+random())*(wool ? .99 : tail ? .98 : .79)
    w.copy(t).cross(n).normalize().multiplyScalar(width)
    const base=i*9
    q.copy(p).addScaledVector(n,-.18).sub(w).toArray(vertices,base)
    q.copy(p).addScaledVector(n,-.18).add(w).toArray(vertices,base+3)
    q.copy(p).addScaledVector(t,length).addScaledVector(n,h).toArray(vertices,base+6)
    n.addScaledVector(w,(random()-.5)*.45).normalize()
    for(let j=0;j<9;j+=3){
      n.toArray(normals,base+j)
      c.toArray(colors,base+j)
    }
    for(let j=0;j<offsets.length;j++){
      sample(g.morphAttributes.position[j],p)
      for(let s=0;s<9;s+=3)p.toArray(offsets[j],base+s)
    }
  }
  for(const [name,data] of Object.entries({position:vertices,normal:normals,color:colors})){
    out.setAttribute(name,new T.BufferAttribute(data,3))
  }
  if(offsets.length){
    out.morphTargetsRelative=true
    out.morphAttributes.position=offsets.map((data,j)=>{
      const attr=new T.BufferAttribute(data,3)
      attr.name=g.morphAttributes.position[j].name
      return attr
    })
  }
  const tuft=mesh(surface,surface.name+'_Pile',out,material)
  tuft.raycast=()=>{}
  tuft.castShadow=false
  if(offsets.length)tuft.morphTargetInfluences=surface.morphTargetInfluences
}

export function flock(model,scale){
  if(!scale)return
  const random=randomStream(821)
  const material=new T.MeshPhysicalMaterial({name:'Nap',vertexColors:true,roughness:1,specularIntensity:.05})
  const budgets={Plume:93000,Mask:32000,Mantle:61000,Auricle:5400,Cape_Skirt:58500,
    Turned_Collar:20400,Forepaw:8200,Paw:4800}
  const surfaces=[]
  model.traverse(o=>{if(o.isMesh)surfaces.push(o)})
  for(const o of surfaces){
    const budget=budgets[o.name.replace(/_[LR]$/,'')]
    if(budget)comb(o,material,Math.ceil(budget*scale),random)
  }
}
