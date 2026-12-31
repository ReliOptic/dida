import * as T from 'three'

export const color=hex=>new T.Color(hex)
export const vec=(...p)=>new T.Vector3(...p)
export const mix=(a,b,t)=>a+(b-a)*t
export const smooth=(lo,hi,t)=>T.MathUtils.smoothstep(t,lo,hi)
export const clamp=T.MathUtils.clamp
export const {PI,cos,sin,abs,pow,sqrt}=Math

export function group(parent,name,p=[0,0,0]){
  const g=new T.Group()
  g.name=name
  g.position.set(...p)
  parent.add(g)
  return g
}

let detail=1
export function chooseQuality(software){detail=software ? .45 : 1}
export function reduced(){return detail<1}

export function randomStream(seed){
  return ()=>{seed=(seed*16807)%2147483647;return seed/2147483647}
}

// A tile of overlapping fibres. The very same maps go into the GLB.
function weave(wool){
  const rnd=randomStream(wool?731:1943),n=reduced()?256:512,mask=n-1
  const pile=new Float32Array(n*n)
  const index=(x,y)=>(x&mask)+(y&mask)*n
  for(let i=0;i<n*n*.331;i++){
    const x=n*rnd(),y=n*rnd(),lit=rnd()-.5
    const tilt=wool?PI*2*rnd():.39*sin(x*PI/64+y*PI/128)+.16*cos(x*PI/16-y*PI/32)+(rnd()-.5)*.83
    const len=2+rnd()*(wool?13:15)
    for(let j=0;j<len;j++){
      const a=tilt+(wool ? .93 : .16)*sin(5*j/len)
      const u=x+sin(a)*j,v=y+cos(a)*j
      const f=sin(PI*j/len)*lit*.78
      const dx=u-Math.floor(u),dy=v-Math.floor(v)
      for(let k=0;k<4;k++){
        const off=index(Math.floor(u)+(k&1),Math.floor(v)+(k>>1))
        const w=(k&1?dx:1-dx)*(k>>1?dy:1-dy)
        pile[off]=pile[off]*(1-.35*w)+f*w
      }
    }
  }
  function tex(normal){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=n
    const ctx=canvas.getContext('2d'), pixels=ctx.createImageData(n,n)
    const unit=vec()
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const k=index(x,y)
      if(normal){
        unit.set(pile[index(x-1,y)]-pile[index(x+1,y)],pile[index(x,y+1)]-pile[index(x,y-1)],1).normalize()
        pixels.data.set([128+unit.x*127,128+unit.y*127,128+unit.z*127,255],4*k)
      }else{
        // A second scale keeps the yarn visible in reduced mip levels.
        const cluster=pile[index((x>>1)*2,(y>>1)*2)]*.41+pile[index((x>>2)*4,(y>>2)*4)]*.24
        const b=210+(pile[k]+cluster)*(wool?272:168)+20*(rnd()-.5)
        pixels.data.set([b,b,b,255],4*k)
      }
    }
    ctx.putImageData(pixels,0,0)
    const map=new T.CanvasTexture(canvas)
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.colorSpace=normal?T.NoColorSpace:T.SRGBColorSpace
    map.name=(wool?'Felt':'Velvet')+(normal?'_Normal':'_Grain')
    return map
  }
  return {map:tex(false), normalMap:tex(true)}
}

export function materials(){
  const cloth=(name,wool)=>{
    const opt=weave(wool)
    const base={name,roughness:1,vertexColors:true,...opt}
    const m=reduced()?new T.MeshStandardMaterial(base):new T.MeshPhysicalMaterial({
      ...base, specularIntensity:.085, sheen:1, sheenRoughness:.94,
      sheenColor:wool?'#3b4541':'#642e15'
    })
    m.normalScale.setScalar(wool?1.53:1.04)
    if(reduced())m.normalScale.setScalar(.87)
    m.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),3.);
        outgoingLight+=edge*(sqrt(diffuseColor.rgb)*.145+vec3(.003,.002,.001));
        #include <opaque_fragment>`)
    }
    return m
  }
  return {
    fur:cloth('Copper_Flock',false), wool:cloth('Spruce_Wool',true),
    wood:new T.MeshStandardMaterial({name:'Wood_and_Horn',vertexColors:true,roughness:.76}),
    eye:new T.MeshStandardMaterial({name:'Cocoa_Glass',color:'#180f11',roughness:.29}),
    nose:new T.MeshStandardMaterial({name:'Soft_Leather',color:'#4a2619',roughness:.91}),
    glint:new T.MeshBasicMaterial({name:'Softbox_Reflection',color:'#fff5e8'}),
    silk:new T.MeshStandardMaterial({name:'Ear_Silk',vertexColors:true,side:T.DoubleSide,roughness:1})
  }
}

export function mesh(parent,name,geo,mat,xyz=[0,0,0]){
  const m=new T.Mesh(geo,mat)
  m.name=name
  m.position.set(...xyz)
  m.receiveShadow=m.castShadow=true
  parent.add(m)
  return m
}

export function ball(parent,name,mat,xyz,size,tint,shape){
  const n=Math.round(42*detail)
  const g=new T.SphereGeometry(1,n,Math.ceil(n*.74)),p=g.attributes.position,colors=[]
  for(let i=0;i<p.count;i++){
    let [x,y,z]=[p.getX(i),p.getY(i),p.getZ(i)]
    if(tint)colors.push(...(typeof tint==='function'?tint(x,y,z):color(tint)).toArray())
    if(shape)[x,y,z]=shape(x,y,z)
    p.setXYZ(i,x*size[0],y*size[1],z*size[2])
  }
  if(tint)g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.computeVertexNormals()
  return mesh(parent,name,g,mat,xyz)
}

// Live meshes and export meshes use the same parametric sections, with
// duplicated vertices on the UV seam and continuous shading across it.
export function grid(parent,name,mat,nu,nv,sample,repeat=[1,1],closed=true){
  nu=Math.max(8,Math.round(nu*detail));nv=Math.max(6,Math.round(nv*detail))
  const vertices=[],colours=[],indices=[],uv=[]
  for(let i=0;i<=nv;i++){
    const v=i/nv
    for(let j=0;j<=nu;j++){
      const u=j/nu
      const [x,y,z,c]=sample(u,v)
      vertices.push(x,y,z)
      colours.push(...c.toArray())
      uv.push(u*repeat[0],v*repeat[1])
      const k=i*(nu+1)+j
      if(i&&j)indices.push(k-nu-2,k-nu-1,k-1,k-1,k-nu-1,k)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  if(closed){
    const n=g.attributes.normal
    for(let i=0;i<=nv;i++){
      const k=i*(nu+1)
      const avg=vec().fromBufferAttribute(n,k).add(vec().fromBufferAttribute(n,k+nu)).normalize()
      n.setXYZ(k,avg.x,avg.y,avg.z)
      n.setXYZ(k+nu,avg.x,avg.y,avg.z)
    }
  }
  return mesh(parent,name,g,mat)
}

export function profile(points){
  const path=new T.CatmullRomCurve3(points.map(p=>vec(...p)),false,'catmullrom',.45)
  return t=>path.getPoint(t)
}

// Section format: height, width radius, depth radius, z centre, x centre.
export function loft(parent,name,mat,rows,paint,opts={}){
  const size=profile(rows.map(([y,w,d])=>[y,w,d]))
  const axis=profile(rows.map(([y,w,d,z=0,x=0],i)=>[x,i,z]))
  return grid(parent,name,mat,opts.sides||68,opts.steps||48,(u,t)=>{
    const a=2*PI*(u-.5),q=size(t),p=axis(t)
    let x=p.x+Math.max(.003,q.y)*sin(a), y=q.x,z=p.z+Math.max(.003,q.z)*cos(a)
    if(opts.shape)[x,y,z]=opts.shape(x,y,z,t,a)
    const c=typeof paint==='function'?paint(x,y,z,t,a):color(paint)
    return [x,y,z,c]
  },opts.repeat)
}

export function morph(m,name,change){
  const g=m.geometry,base=g.attributes.position
  g.morphTargetsRelative=true
  const data=new Float32Array(base.array.length)
  for(let i=0;i<base.count;i++){
    const p=vec().fromBufferAttribute(base,i)
    data.set(change(p,i).toArray(),i*3)
  }
  const attr=new T.BufferAttribute(data,3)
  attr.name=name
  ;(g.morphAttributes.position??=[]).push(attr)
  const tmp=new T.BufferGeometry()
  tmp.setIndex(g.index)
  const deformed=base.clone()
  for(let i=0;i<data.length;i++)deformed.array[i]+=data[i]
  tmp.setAttribute("position",deformed)
  tmp.computeVertexNormals()
  const normal=tmp.attributes.normal
  for(let i=0;i<data.length;i++)normal.array[i]-=g.attributes.normal.array[i]
  ;(g.morphAttributes.normal??=[]).push(normal)
  m.updateMorphTargets()
}
