const groups={
  Images:'jpg jpeg png gif webp heic heif avif tiff tif bmp svg raw dng',
  Documents:'pdf txt doc docx pages hwp hwpx rtf md odt epub',
  Presentations:'ppt pptx key odp',
  Spreadsheets:'xls xlsx csv tsv numbers ods',
  Videos:'mp4 webm mov mkv avi m4v',
  Audio:'wav mp3 m4a flac ogg aac aiff',
  Design:'psd ai fig sketch blend indt indd',
  Archives:'zip tar gz 7z rar bz2'
}
// Folder names written by versions up to 0.6 beta 6. Existing archives keep theirs.
const earlier={Images:'이미지',Documents:'문서',Presentations:'프레젠테이션',Spreadsheets:'스프레드시트',
  Videos:'동영상',Audio:'오디오',Design:'디자인',Archives:'압축파일',Other:'기타'}
function folderFor(items,parent,type){
  const has=name=>items.some(e=>e.folder&&e.parent===parent&&e.name===name)
  return !has(type)&&has(earlier[type])?earlier[type]:type
}
export const count=(n,word)=>n+' '+word+(n===1?'':'s')
export function category(name){
  const ext=name.includes('.')?name.split('.').pop().toLowerCase():''
  return Object.keys(groups).find(k=>groups[k].split(' ').includes(ext))||'Other'
}
export function valid(name){
  return typeof name==='string'&&name.trim().length>0&&name.length<=200&&!/^[.]|[/:\x00-\x1f\\]/.test(name)
}
export function nextName(name,index){
  if(!index)return name
  const i=name.lastIndexOf('.')
  return i<1?name+' ('+(index+1)+')':name.slice(0,i)+' ('+(index+1)+')'+name.slice(i)
}
export function inside(items,path){
  return items.filter(item=>item.parent===path).sort((a,b)=>
    Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,'en'))
}
export function plan(items,path){
  const files=inside(items,path).filter(x=>!x.folder&&!x.report)
  if(/^\d{4}\/\d\d\/\d\d\/(Photos|Files|Notes and links|사진|파일|노트와 링크)$/.test(path))return []
  const leaf=path.split('/').pop()
  return files.map(f=>({...f,type:category(f.name)})).filter(f=>![f.type,earlier[f.type]].includes(leaf))
    .map(({type,...f})=>({...f,to:folderFor(items,path,type)}))
}
export const join=(path,name)=>path?path+'/'+name:name

// Auto filing applies to the incoming batch only. Older items stay in place
// until the user confirms the separate "organize" operation.
export async function destination(items,parent,name,auto,make){
  const kind=category(name)
  if(!auto||[kind,earlier[kind]].includes(parent.split('/').at(-1)))return parent
  const type=folderFor(items,parent,kind)
  const found=items.find(e=>e.parent===parent&&e.name===type)
  if(!found)await make(parent,type)
  else if(!found.folder)throw Error('A file named “'+type+'” is in the way of that folder.')
  return join(parent,type)
}

export async function copyTree(entries,items,make,copy){
  const folders=entries.filter(e=>e.folder).sort((a,b)=>a.parent.length-b.parent.length)
  for(const {parent,name} of folders){
    const found=items.find(e=>e.name===name&&e.parent===parent)
    if(!found)await make(parent,name)
    else if(!found.folder)throw Error('A file has the same name as a folder being copied.')
  }
  for(const entry of entries)if(!entry.folder)await copy(entry)
}
