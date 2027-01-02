// Draws the forest behind Dida and the sample media. All of it is made here:
// no photograph, recording or artwork from anywhere else is used.
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import {mkdir,writeFile,rm} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)('playwright')

function random(seed){
  return ()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}
}
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('')
const n=v=>v.toFixed(1)

function ridge(r,w,base,rise,step=40){
  let d='M-20 2000V'+n(base),y=base
  for(let x=-20;x<=w+20;x+=step){
    const next=base+(r()-.5)*rise
    d+='S'+n(x+step*.4)+' '+n(next)+' '+n(x+step)+' '+n((y+next)/2)
    y=next
  }
  return d+'V2000Z'
}
function leaves(r,cx,cy,rx,ry,count,size,a,b){
  let out=''
  for(let i=0;i<count;i++){
    const t=r()*Math.PI*2,q=Math.sqrt(r()),x=cx+Math.cos(t)*rx*q,y=cy+Math.sin(t)*ry*q
    const s=size*(.5+r()),turn=r()*180
    out+='<ellipse cx="'+n(x)+'" cy="'+n(y)+'" rx="'+n(s)+'" ry="'+n(s*.46)+'" transform="rotate('+n(turn)+' '+n(x)+' '+n(y)+')" fill="'+mix(a,b,r()*.7+.3*(1-(y-cy+ry)/(2*ry)))+'" opacity="'+n(.55+r()*.45)+'"/>'
  }
  return out
}
function forest(dark){
  const r=random(41),W=2400,H=1500
  const c=dark?{top:'#1b2c25',mid:'#25392f',low:'#101a16',sun:'#6f9a80',far:'#2b4338',near:'#0a1310',leafA:'#16281f',leafB:'#3c6350',floorA:'#16231d',floorB:'#0a100e',bark:'#0d1713',edge:'#5b8570'}:
    {top:'#9fbda4',mid:'#d4e3d3',low:'#e9f0e4',sun:'#fdf8dc',far:'#b9cfbb',near:'#4d6a57',leafA:'#557a5f',leafB:'#c9ddb5',floorA:'#c3d4b9',floorB:'#8fab8c',bark:'#5b7061',edge:'#eef5dc'}
  let trees=''
  for(let layer=0;layer<5;layer++){
    const t=layer/4,count=[24,16,10,5,3][layer],foot=930+t*t*330
    const tone=mix(c.far,c.near,t*t*.92+.06)
    let g=''
    for(let i=0;i<count;i++){
      let x=(i+.5+(r()-.5)*.8)*W/count
      // The clearing stays open where Dida stands.
      if(layer>2)x=[120,330,1830,2110,2330][(i*2+layer)%5]+r()*60
      const w=(10+t*t*92)*(.75+r()*.5),lean=(r()-.5)*40
      const light=mix(tone,c.edge,.32*(1-t*.6))
      g+='<path d="M'+n(x-w*.72)+' '+n(foot+r()*26)+'C'+n(x-w*.46)+' 760 '+n(x-w*.4+lean)+' 300 '+n(x-w*.34+lean*2)+' -20H'+n(x+w*.34+lean*2)+'C'+n(x+w*.4+lean)+' 300 '+n(x+w*.46)+' 760 '+n(x+w*.72)+' '+n(foot+20)+'Z" fill="'+tone+'"/>'
      g+='<path d="M'+n(x+w*.3)+' '+n(foot)+'C'+n(x+w*.2)+' 760 '+n(x+w*.2+lean)+' 300 '+n(x+w*.16+lean*2)+' -20H'+n(x+w*.34+lean*2)+'C'+n(x+w*.4+lean)+' 300 '+n(x+w*.46)+' 760 '+n(x+w*.72)+' '+n(foot)+'Z" fill="'+light+'" opacity=".6"/>'
      if(layer>1)for(let k=0;k<3;k++){
        const y=120+r()*520,dir=r()>.5?1:-1,len=(90+r()*190)*(.5+t)
        g+='<path d="M'+n(x+lean)+' '+n(y)+'q'+n(dir*len*.5)+' '+n(-len*.1)+' '+n(dir*len)+' '+n(-len*.42)+'" fill="none" stroke="'+tone+'" stroke-width="'+n(w*.12)+'" stroke-linecap="round"/>'
      }
    }
    trees+=g
    trees+='<path d="'+ridge(r,W,foot-4,30+t*34,90)+'" fill="'+mix(c.floorA,c.floorB,t)+'" opacity="'+n(.7+.3*t)+'"/>'
    if(layer===1)trees+=leaves(r,W*.5,40,W*.62,250,700,26,mix(c.leafA,c.far,.55),mix(c.leafB,c.sun,.35))
    if(layer===2)trees+='<g opacity=".'+(dark?16:46)+'" fill="url(#shaft)"><path d="M1380 -40L760 1100H1030L1560 -40Z"/><path d="M1620 -40L1180 1120H1560L1790 -40Z"/><path d="M1120 -40L420 1060H560L1210 -40Z"/></g>'
  }
  let fern=''
  for(let i=0;i<46;i++){
    const x=r()*W,y=1210+r()*260,s=(70+r()*130)*(y-1000)/300,col=mix(c.leafA,c.leafB,r()*.55)
    if(x>760&&x<1640&&y<1400)continue
    for(let k=-4;k<=4;k++){
      const bend=k*s*.28,top=s*(1-.05*k*k)
      fern+='<path d="M'+n(x)+' '+n(y)+'q'+n(bend*.3)+' '+n(-top*.7)+' '+n(bend)+' '+n(-top)+'q'+n(-bend*.1+5)+' '+n(top*.55)+' '+n(-bend)+' '+n(top)+'Z" fill="'+col+'"/>'
    }
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" preserveAspectRatio="xMidYMid slice"><defs>'+
    '<linearGradient id="sky" x2="0" y2="1"><stop stop-color="'+c.top+'"/><stop offset=".5" stop-color="'+c.mid+'"/><stop offset="1" stop-color="'+c.low+'"/></linearGradient>'+
    '<radialGradient id="sun" cx=".57" cy=".3" r=".5"><stop stop-color="'+c.sun+'"/><stop offset=".4" stop-color="'+c.sun+'" stop-opacity=".55"/><stop offset="1" stop-color="'+c.sun+'" stop-opacity="0"/></radialGradient>'+
    '<linearGradient id="shaft" x2="0" y2="1"><stop stop-color="'+c.sun+'"/><stop offset="1" stop-color="'+c.sun+'" stop-opacity="0"/></linearGradient>'+
    '<radialGradient id="pool"><stop stop-color="'+c.sun+'" stop-opacity="'+(dark?.4:.95)+'"/><stop offset="1" stop-color="'+c.sun+'" stop-opacity="0"/></radialGradient></defs>'+
    '<path fill="url(#sky)" d="M0 0H2400V1500H0Z"/><path fill="url(#sun)" d="M0 0H2400V1500H0Z"/>'+trees+
    '<ellipse cx="1260" cy="1240" rx="720" ry="150" fill="url(#pool)"/>'+fern+
    leaves(r,60,40,560,260,330,44,c.leafA,mix(c.leafA,c.leafB,.7))+leaves(r,2370,20,500,300,330,46,c.leafA,mix(c.leafA,c.leafB,.7))+'</svg>'
}

// Six views for the sample photos, 3:4 or 4:3.
function photo(name,w,h,r){
  const grad=(id,...s)=>'<linearGradient id="'+id+'" x2="0" y2="1">'+s.map(([o,c])=>'<stop offset="'+o+'" stop-color="'+c+'"/>').join('')+'</linearGradient>'
  const full=f=>'<path d="M0 0H'+w+'V'+h+'H0Z" fill="'+f+'"/>'
  const svg=b=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+w+' '+h+'" width="'+w+'" height="'+h+'">'+b+'</svg>'
  const hills=(base,rise,fill,step)=>'<path d="'+ridge(r,w,base,rise,step)+'" fill="'+fill+'"/>'
  if(name==='ocean-beach'){
    let sea=''
    for(let i=0;i<90;i++){const y=h*.47+(i/90)**1.5*h*.27,len=30+r()*240*(i/90+.2);sea+='<path d="M'+n(r()*w)+' '+n(y)+'h'+n(len)+'" stroke="'+(r()>.5?'#ffdcae':'#3f6f86')+'" stroke-width="'+n(1+i/22)+'" stroke-linecap="round" opacity=".5"/>'}
    return svg(grad('a',[0,'#3d5f86'],[.5,'#e79a72'],[1,'#ffd9a0'])+grad('b',[0,'#8ea0a8'],[1,'#2f5f78'])+grad('c',[0,'#8d7768'],[1,'#c9a583'])+full('url(#a)')+
      '<circle cx="'+w*.62+'" cy="'+h*.4+'" r="58" fill="#fff0c8"/><path d="M0 '+h*.46+'H'+w+'V'+h*.76+'H0Z" fill="url(#b)"/>'+sea+
      '<path d="M0 '+h*.74+'C'+w*.3+' '+h*.69+' '+w*.6+' '+h*.79+' '+w+' '+h*.72+'V'+h+'H0Z" fill="#f6e3cc"/><path d="M0 '+h*.765+'C'+w*.3+' '+h*.715+' '+w*.6+' '+h*.81+' '+w+' '+h*.745+'V'+h+'H0Z" fill="url(#c)"/>')
  }
  if(name==='bridge-fog'){
    const tower=(x,s,c)=>'<path d="M'+(x-26*s)+' '+h+'V'+h*.16/s+'h'+13*s+'V'+h+'ZM'+(x+13*s)+' '+h+'V'+h*.16/s+'h'+13*s+'V'+h+'Z" fill="'+c+'"/>'+[.24,.36,.48,.6].map(k=>'<path d="M'+(x-26*s)+' '+h*k+'h'+52*s+'v'+14*s+'h'+-52*s+'Z" fill="'+c+'"/>').join('')
    let wires=''
    for(let x=0;x<w*.72;x+=24){const t=x/(w*.72),y=h*(.16+.5*(1-(2*t-1)**2)*.95);wires+='<path d="M'+x+' '+n(y)+'V'+h*.7+'" stroke="#b5452f" stroke-width="3"/>'}
    const bank=(y,o)=>Array.from({length:26},(_,i)=>'<ellipse cx="'+n(r()*w)+'" cy="'+n(y+r()*90)+'" rx="'+n(150+r()*170)+'" ry="'+n(40+r()*46)+'" fill="#f4f1ea" opacity="'+o+'"/>').join('')
    return svg(grad('a',[0,'#87aecb'],[.6,'#e8ddcf'],[1,'#f5efe4'])+full('url(#a)')+hills(h*.6,80,'#7f97a0',140)+'<path d="M0 '+h*.16+'Q'+w*.36+' '+h*1.1+' '+w*.72+' '+h*.16+'L'+w+' '+h*.52+'" fill="none" stroke="#a63d29" stroke-width="9"/>'+wires+
      '<path d="M0 '+h*.69+'H'+w+'v20H0Z" fill="#a63d29"/>'+tower(w*.72,1.5,'#c04e35')+bank(h*.76,.5)+bank(h*.88,.75))
  }
  if(name==='twin-peaks'){
    let city=''
    for(let i=0;i<560;i++){const y=h*.62+r()**1.3*h*.34;city+='<circle cx="'+n(r()*w)+'" cy="'+n(y)+'" r="'+n(1.4+(y/h-.6)*7*r())+'" fill="'+(r()>.3?'#ffd489':'#ff9d6b')+'" opacity="'+n(.4+r()*.6)+'"/>'}
    return svg(grad('a',[0,'#141c3c'],[.55,'#6a4d7c'],[.78,'#f0956f'],[1,'#ffc98a'])+full('url(#a)')+hills(h*.57,70,'#493d62',120)+hills(h*.64,40,'#1d2138',100)+city+
      Array.from({length:60},()=>'<circle cx="'+n(r()*w)+'" cy="'+n(r()*h*.36)+'" r="'+n(.8+r()*1.6)+'" fill="#fff" opacity="'+n(r()*.8)+'"/>').join(''))
  }
  if(name==='dolores-park'){
    const palm=(x,y,s)=>'<path d="M'+(x-7*s)+' '+y+'Q'+(x+16*s)+' '+(y-200*s)+' '+(x+4*s)+' '+(y-380*s)+'h'+10*s+'Q'+(x+30*s)+' '+(y-200*s)+' '+(x+10*s)+' '+y+'Z" fill="#6d5a45"/>'+
      Array.from({length:11},(_,i)=>{const a=Math.PI*(1.08+i*.084*1.0)+(.1*(i%2)),L=130*s;return '<path d="M'+(x+9*s)+' '+(y-380*s)+'q'+n(Math.cos(a)*L*.7)+' '+n(Math.sin(a)*L-22*s)+' '+n(Math.cos(a)*L*1.35)+' '+n(Math.sin(a)*L*.34+34*s)+'q'+n(-Math.cos(a)*L*.5)+' '+n(-56*s)+' '+n(-Math.cos(a)*L*1.35)+' '+n(-Math.sin(a)*L*.34-34*s)+'Z" fill="'+(i%2?'#3f7048':'#578a51')+'"/>'}).join('')
    const people=Array.from({length:34},()=>{const x=r()*w,y=h*.74+r()*h*.22,c=['#e0604a','#f2c14e','#4d7ea8','#fff6e6','#8a5a83'][Math.floor(r()*5)];return '<path d="M'+n(x)+' '+n(y)+'h34l12 18h-58Z" fill="'+c+'"/><circle cx="'+n(x+14)+'" cy="'+n(y-5)+'" r="6" fill="#7c523b"/>'}).join('')
    const towers=Array.from({length:22},(_,i)=>{const bw=18+r()*30,bh=30+r()*130*(i>8&&i<17?1.7:.7);return '<path d="M'+n(i*w/22)+' '+n(h*.56-bh)+'h'+n(bw)+'V'+h*.6+'h'+n(-bw)+'Z" fill="'+mix('#9db8c9','#c5d3d8',r())+'"/>'}).join('')
    return svg(grad('a',[0,'#6ba8d8'],[1,'#dcebef'])+grad('g',[0,'#9cc069'],[1,'#5e9150'])+full('url(#a)')+towers+hills(h*.58,26,'#7da381',90)+'<path d="M0 '+h*.66+'Q'+w*.5+' '+h*.56+' '+w+' '+h*.7+'V'+h+'H0Z" fill="url(#g)"/>'+palm(w*.16,h*.78,1)+palm(w*.8,h*.72,.8)+palm(w*.92,h*.75,.95)+people)
  }
  if(name==='lands-end'){
    return svg(grad('a',[0,'#c9dfe4'],[1,'#f6ecd9'])+grad('s',[0,'#6fa3ab'],[1,'#1f5766'])+full('url(#a)')+hills(h*.44,60,'#9ab4b5',150)+'<path d="M0 '+h*.48+'H'+w+'V'+h+'H0Z" fill="url(#s)"/>'+
      Array.from({length:60},(_,i)=>'<path d="M'+n(r()*w)+' '+n(h*.5+r()*h*.4)+'h'+n(20+r()*120)+'" stroke="#d9eef0" stroke-width="2" opacity=".4"/>').join('')+
      '<path d="M'+w+' '+h*.42+'C'+w*.8+' '+h*.45+' '+w*.74+' '+h*.62+' '+w*.52+' '+h*.7+'S'+w*.2+' '+h*.86+' 0 '+h*.9+'V'+h+'H'+w+'Z" fill="#51624a"/><path d="M'+w+' '+h*.55+'C'+w*.84+' '+h*.6+' '+w*.7+' '+h*.78+' '+w*.3+' '+h*.92+'L'+w*.2+' '+h+'H'+w+'Z" fill="#3a4b39"/>'+
      '<path d="M'+w*.76+' '+h*.66+'q-8 -150 -50 -250h16q40 90 54 250Z" fill="#2b352b"/>'+leaves(r,w*.68,h*.36,190,62,230,24,'#24382a','#5d7d55'))
  }
  // Coffee on a table, from above.
  return svg(grad('a',[0,'#c99a6b'],[1,'#9f6f48'])+full('url(#a)')+Array.from({length:16},(_,i)=>'<path d="M0 '+n(i*h/16)+'q'+w/2+' '+n((r()-.5)*40)+' '+w+' 0" stroke="#7d5233" stroke-width="2" fill="none" opacity=".4"/>').join('')+
    '<ellipse cx="'+(w*.5+26)+'" cy="'+(h*.5+34)+'" rx="300" ry="300" fill="#4d2f1c" opacity=".35"/><circle cx="'+w*.5+'" cy="'+h*.5+'" r="292" fill="#f5efe6"/><circle cx="'+w*.5+'" cy="'+h*.5+'" r="206" fill="#e2d8ca"/><circle cx="'+w*.5+'" cy="'+h*.5+'" r="186" fill="#fffaf2"/><circle cx="'+w*.5+'" cy="'+h*.5+'" r="164" fill="#8a5330"/>'+
    [1,.74,.48].map((s,i)=>'<path transform="translate('+w*.5+' '+h*.5+') scale('+s+')" d="M0 110C-150 20 -90 -110 0 -46C90 -110 150 20 0 110Z" fill="'+(i%2?'#8a5330':'#f3e0c4')+'"/>').join('')+
    '<path d="M'+w*.08+' '+h*.08+'l250 -40 60 330 -250 46Z" fill="#fbf7ef"/><path d="M'+(w*.08+40)+' '+(h*.08+40)+'l150 -26M'+(w*.08+50)+' '+(h*.08+90)+'l170 -30M'+(w*.08+58)+' '+(h*.08+140)+'l110 -20" stroke="#6d7f76" stroke-width="7" stroke-linecap="round"/>')
}

const out=new URL('../public/media/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
async function shoot(svg,w,h,file,quality){
  const page=await browser.newPage({viewport:{width:w,height:h}})
  await page.setContent('<style>*{margin:0}svg{display:block}</style>'+svg)
  const png=await page.screenshot()
  const data=await page.evaluate(async([b64,type,q])=>{
    const img=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob())
    const c=new OffscreenCanvas(img.width,img.height);c.getContext('2d').drawImage(img,0,0)
    const bytes=new Uint8Array(await (await c.convertToBlob({type,quality:q})).arrayBuffer())
    let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
    return btoa(s)
  },[png.toString('base64'),file.endsWith('webp')?'image/webp':'image/jpeg',quality])
  await writeFile(new URL(file,out),Buffer.from(data,'base64'))
  await page.close()
}
await shoot(forest(false),2400,1500,'forest-light.webp',.84)
await shoot(forest(true),2400,1500,'forest-dark.webp',.84)
for(const [i,[name,w,h]] of [['ocean-beach',1200,900],['bridge-fog',900,1200],['twin-peaks',1200,900],['dolores-park',1200,900],['lands-end',900,1200],['coffee',900,1200]].entries())
  await shoot(photo(name,w,h,random(7+i)),w,h,name+'.jpg',.82)
await browser.close()

// A few seconds of moving light and a short tune, drawn and sung by ffmpeg.
const run=(...args)=>execFileSync('ffmpeg',['-y','-v','error',...args],{cwd:out})
const pan=['-loop','1','-t','4','-i','ocean-beach.jpg','-vf',"scale=1200:900,crop=960:540:x='(iw-960)*t/4':y=150,fps=24,format=yuv420p"]
run(...pan,'-c:v','libx264','-crf','30','-movflags','+faststart','waves.mp4')
run(...pan,'-c:v','libvpx-vp9','-crf','42','-b:v','0','waves.webm')
const note=(f,t)=>`0.3*sin(2*PI*${f}*t)*exp(-3*(t-${t}))*gte(t,${t})`
const tune=[[392,0],[494,.3],[587,.6],[784,.9],[659,1.5],[587,1.9],[494,2.3],[392,2.7]].map(x=>note(...x)).join('+')
run('-f','lavfi','-i','aevalsrc='+"'"+tune+"'"+':d=4:s=22050','-b:a','48k','tune.mp3')
run('-f','lavfi','-i','aevalsrc='+"'"+tune+"'"+':d=2:s=8000','-c:a','pcm_u8','tune.wav')
