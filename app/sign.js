import {category} from './files.js'

export function kind(file){
  const ext=file.name.split('.').at(-1).toLowerCase()
  const type=(file.type||'').toLowerCase()
  if(type==='text/uri-list'||ext==='webloc'||ext==='url')return 'Link'
  if(type==='application/pdf'||ext==='pdf')return 'PDF'
  if(type.startsWith('image/')||category(file.name)==='Images')return 'Photo'
  if(type.startsWith('video/'))return 'Video'
  if(type.startsWith('audio/'))return 'Audio'
  return {Documents:'Doc',Spreadsheets:'Sheet',Presentations:'Slides',Videos:'Video',Audio:'Audio',
    Design:'Design',Archives:'Zip'}[category(file.name)]||(file.name.includes('.')?ext.slice(0,5).toUpperCase():'File')
}

export function signs(files){
  const groups=new Map()
  for(const file of files){
    const label=kind(file)
    const group=groups.get(label)
    if(group)group.count++
    else groups.set(label,{label,file,count:1})
  }
  return [...groups.values()]
}

// What Dida does once the file is stashed. A mixed batch is buried.
const reactions={Photo:'wash',PDF:'cache',Doc:'cache',Video:'scout',Link:'scout'}
export const reactionTo=groups=>groups.length>1?'cache':reactions[groups[0].label]||'snack'

// Rasterise a label into the front surface of the little 3D placard.
// Images are decoded locally. No file bytes are transmitted for the preview.
export function paintSign(canvas,label,count=1,photo){
  const ctx=canvas.getContext('2d')
  const pdf=label==='PDF',picture=label==='Photo'
  const tint=pdf?'#aa382b':picture?'#21493e':'#60422e'
  function rect(x,y,w,h,r,c){
    ctx.fillStyle=c
    ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill()
  }
  function text(value,x,y,size,max,color){
    ctx.font='800 '+size+'px -apple-system, "Apple SD Gothic Neo", "Noto Sans CJK KR", sans-serif'
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.fillText(value,x,y,max)
  }
  rect(0,0,512,512,0,'#fff9e9')
  if(picture){
    ctx.save()
    rect(7,6,498,339,21,'#c5dace')
    ctx.clip()
    if(photo){
      const ratio=Math.max(498/photo.width,339/photo.height)
      const w=photo.width*ratio,h=photo.height*ratio
      ctx.drawImage(photo,256-w/2,175-h/2,w,h)
    }else{
      rect(328,68,105,105,52,'#f1ac47')
      ctx.fillStyle='#3d715e';ctx.beginPath()
      ctx.moveTo(0,305);ctx.lineTo(134,119);ctx.lineTo(269,248)
      ctx.lineTo(356,182);ctx.lineTo(512,305);ctx.lineTo(512,350);ctx.lineTo(0,350);ctx.fill()
    }
    ctx.restore()
    text('Photo',256,422,139,283,tint)
  }else{
    rect(72,44,265,22,11,tint)
    rect(72,92,184,19,10,'#d8bba2')
    ctx.fillStyle='#dfc7a6'
    ctx.beginPath();ctx.moveTo(383,7);ctx.lineTo(504,129);ctx.lineTo(383,129);ctx.fill()
    rect(5,157,502,226,24,tint)
    text(label,256,277,163,391,'#fffdf1')
    rect(156,439,200,13,7,'#d7b995')
  }
  if(count>1){
    rect(360,2,150,113,35,'#25352e')
    text('×'+count,435,61,73,124,'#fff')
  }
}
