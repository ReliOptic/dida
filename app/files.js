const groups={
  이미지:'jpg jpeg png gif webp heic heif avif tiff tif bmp svg raw dng',
  문서:'pdf txt doc docx pages hwp hwpx rtf md odt epub',
  프레젠테이션:'ppt pptx key odp',
  스프레드시트:'xls xlsx csv tsv numbers ods',
  동영상:'mp4 webm mov mkv avi m4v',
  오디오:'wav mp3 m4a flac ogg aac aiff',
  디자인:'psd ai fig sketch blend indt indd',
  압축파일:'zip tar gz 7z rar bz2'
}
export function category(name){
  const ext=name.includes('.')?name.split('.').pop().toLowerCase():''
  return Object.keys(groups).find(k=>groups[k].split(' ').includes(ext))||'기타'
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
    Number(b.folder)-Number(a.folder)||a.name.localeCompare(b.name,'ko'))
}
export function plan(items,path){
  const files=inside(items,path).filter(x=>!x.folder&&!x.report)
  if(/^\d{4}\/\d\d\/\d\d\/(사진|파일|노트와 링크)$/.test(path))return []
  const leaf=path.split('/').pop()
  return files.filter(f=>category(f.name)!==leaf).map(f=>({...f,to:category(f.name)}))
}
export const join=(path,name)=>path?path+'/'+name:name

// Auto filing applies to the incoming batch only. Older items stay in place
// until the user confirms the separate "organize" operation.
export async function destination(items,parent,name,auto,make){
  const type=category(name)
  if(!auto||parent.split('/').at(-1)===type)return parent
  const found=items.find(e=>e.parent===parent&&e.name===type)
  if(!found)await make(parent,type)
  else if(!found.folder)throw Error(type+' 이름의 파일이 있어 분류 폴더를 만들 수 없어요.')
  return join(parent,type)
}

export async function copyTree(entries,items,make,copy){
  const folders=entries.filter(e=>e.folder).sort((a,b)=>a.parent.length-b.parent.length)
  for(const {parent,name} of folders){
    const found=items.find(e=>e.name===name&&e.parent===parent)
    if(!found)await make(parent,name)
    else if(!found.folder)throw Error('복사할 폴더와 이름이 같은 파일이 있어요.')
  }
  for(const entry of entries)if(!entry.folder)await copy(entry)
}
