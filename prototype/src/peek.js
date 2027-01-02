// Looks inside a file for its preview. Everything is read on this device.
const decoder=new TextDecoder()
async function unzip(file){
  const bytes=new Uint8Array(await file.arrayBuffer()),v=new DataView(bytes.buffer)
  let end=bytes.length-22
  while(end>=0&&v.getUint32(end,true)!==0x06054b50)end--
  if(end<0)throw Error('not a zip')
  const list=[]
  let at=v.getUint32(end+16,true)
  for(let i=0;i<v.getUint16(end+10,true);i++){
    const how=v.getUint16(at+10,true),size=v.getUint32(at+20,true),n=v.getUint16(at+28,true),start=v.getUint32(at+42,true)
    const name=decoder.decode(bytes.subarray(at+46,at+46+n))
    const full=v.getUint32(at+24,true)
    list.push({name,async text(){
      if(full>2e7)return ''
      const from=start+30+v.getUint16(start+26,true)+v.getUint16(start+28,true),data=bytes.slice(from,from+size)
      if(how===0)return decoder.decode(data)
      return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text()
    }})
    at+=46+n+v.getUint16(at+30,true)+v.getUint16(at+32,true)
  }
  return list
}
const xml=s=>new DOMParser().parseFromString(s,'application/xml')
const all=(doc,tag)=>[...doc.getElementsByTagName('*')].filter(x=>x.localName===tag)

let pdfjs
async function paper(file){
  if(!pdfjs)pdfjs=Promise.all([import('pdfjs-dist'),import('pdfjs-dist/build/pdf.worker.min.mjs?worker&inline')]).then(([lib,{default:Worker}])=>{
    lib.GlobalWorkerOptions.workerPort=new Worker()
    return lib
  })
  const lib=await pdfjs
  const doc=await lib.getDocument({data:await file.arrayBuffer(),isEvalSupported:false}).promise
  const page=await doc.getPage(1),base=page.getViewport({scale:1}),viewport=page.getViewport({scale:640/base.width})
  const canvas=document.createElement('canvas')
  canvas.width=viewport.width;canvas.height=viewport.height
  await page.render({canvas,viewport,background:'#fff'}).promise
  const image=await new Promise(ok=>canvas.toBlob(ok,'image/webp',.85))
  return {look:'paper',image:URL.createObjectURL(image),ratio:viewport.width/viewport.height,pages:doc.numPages}
}
function picture(url){
  return new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok({look:'picture',image:url,ratio:i.naturalWidth/i.naturalHeight||1,size:i.naturalWidth+' × '+i.naturalHeight});i.onerror=no;i.src=url})
}
async function film(url){
  const v=document.createElement('video')
  v.muted=true;v.playsInline=true;v.preload='auto';v.src=url
  await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=no;setTimeout(no,15000)})
  const c=document.createElement('canvas')
  c.width=640;c.height=640*v.videoHeight/v.videoWidth
  c.getContext('2d').drawImage(v,0,0,c.width,c.height)
  return {look:'film',image:c.toDataURL('image/jpeg',.8),ratio:c.width/c.height,seconds:v.duration,url}
}
async function wave(file,url){
  const sound=await new OfflineAudioContext(1,1,22050).decodeAudioData(await file.arrayBuffer())
  const data=sound.getChannelData(0),n=48,step=Math.floor(data.length/n)
  const bars=Array.from({length:n},(_,i)=>{let m=0;for(let k=i*step;k<(i+1)*step;k+=8)m=Math.max(m,Math.abs(data[k]));return m})
  const top=Math.max(...bars,.01)
  return {look:'wave',bars:bars.map(x=>x/top),seconds:sound.duration,url}
}
const split=(s,by)=>s.trim().split(/\r?\n/).slice(0,6).map(r=>r.split(by).slice(0,4).map(x=>x.replace(/^"|"$/g,'')))

async function look(file){
  const ext=file.name.includes('.')?file.name.split('.').at(-1).toLowerCase():'',is=list=>list.split(' ').includes(ext)
  const url=()=>URL.createObjectURL(file)
  if(ext==='pdf')return paper(file)
  if(file.type.startsWith('image/')||is('jpg jpeg png gif webp avif bmp svg heic heif'))return picture(url())
  if(file.type.startsWith('video/')||is('mp4 webm mov m4v'))return film(url())
  if(file.type.startsWith('audio/')||is('mp3 wav m4a ogg flac aac'))return wave(file,url())
  if(is('csv tsv'))return {look:'grid',rows:split(await file.slice(0,20000).text(),ext==='tsv'?'\t':',')}
  if(ext==='xlsx'){
    const book=await unzip(file),shared=book.find(x=>x.name==='xl/sharedStrings.xml')
    const words=shared?all(xml(await shared.text()),'si').map(x=>x.textContent):[]
    const page=xml(await book.find(x=>/worksheets\/sheet1\.xml$/.test(x.name)).text())
    return {look:'grid',rows:all(page,'row').slice(0,6).map(r=>all(r,'c').slice(0,4).map(c=>c.getAttribute('t')==='s'?words[+c.textContent]||'':c.textContent))}
  }
  if(ext==='docx')return {look:'text',lines:all(xml(await (await unzip(file)).find(x=>x.name==='word/document.xml').text()),'p').map(x=>x.textContent).filter(Boolean).slice(0,12)}
  if(ext==='pptx'){
    const slides=(await unzip(file)).filter(x=>/^ppt\/slides\/slide\d+\.xml$/.test(x.name))
    const first=all(xml(await slides[0].text()),'t').map(x=>x.textContent).filter(Boolean)
    return {look:'slide',title:first[0]||file.name,line:first[1]||'',pages:slides.length}
  }
  if(ext==='zip')return {look:'box',entries:(await unzip(file)).filter(x=>!x.name.endsWith('/')).map(x=>x.name)}
  if(is('md markdown txt rtf'))return {look:'text',lines:(await file.slice(0,6000).text()).split(/\r?\n/).map(x=>x.replace(/^#+\s*|^[->*]\s+/,'').trim()).filter(Boolean).slice(0,12)}
  if(is('json js mjs ts tsx jsx py html css swift go rs rb java c cpp h sh yml yaml toml xml sql')||file.type.startsWith('text/'))return {look:'code',lines:(await file.slice(0,6000).text()).split(/\r?\n/).slice(0,14)}
  return {look:'none'}
}
export const peek=file=>look(file).catch(()=>({look:'none'}))
