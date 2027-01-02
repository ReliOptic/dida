// Makes real files for the sample tray, so that every drop runs on real bytes.
import {sharedNote} from 'product/archive.js'

const text=new TextEncoder()
const table=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?n>>>1^0xedb88320:n>>>1;return n})
function crc(data){let c=~0;for(const b of data)c=c>>>8^table[(c^b)&255];return ~c>>>0}

// A plain, uncompressed zip. Office files are zips of XML.
export function zip(entries){
  const parts=[],index=[]
  let at=0
  for(const [name,body] of entries){
    const data=typeof body==='string'?text.encode(body):body,title=text.encode(name)
    const head=new DataView(new ArrayBuffer(30))
    const fields=(view,start)=>{
      view.setUint16(start,20,true);view.setUint16(start+2,2048,true)
      view.setUint32(start+10,crc(data),true);view.setUint32(start+14,data.length,true)
      view.setUint32(start+18,data.length,true);view.setUint16(start+22,title.length,true)
    }
    head.setUint32(0,0x04034b50,true);fields(head,4)
    const row=new DataView(new ArrayBuffer(46))
    row.setUint32(0,0x02014b50,true);row.setUint16(4,20,true);fields(row,6);row.setUint32(42,at,true)
    parts.push(head,title,data);index.push(row,title)
    at+=30+title.length+data.length
  }
  const size=index.reduce((n,x)=>n+x.byteLength,0),end=new DataView(new ArrayBuffer(22))
  end.setUint32(0,0x06054b50,true);end.setUint16(8,entries.length,true);end.setUint16(10,entries.length,true)
  end.setUint32(12,size,true);end.setUint32(16,at,true)
  return new Blob([...parts,...index,end])
}

function pdf(pages){
  const objects=['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids['+pages.map((_,i)=>4+i*2+' 0 R').join(' ')+']/Count '+pages.length+'>>','<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
  pages.forEach((lines,i)=>{
    const body=lines.map(([size,x,y,line])=>'BT /F1 '+size+' Tf '+x+' '+y+' Td ('+line.replace(/[()\\]/g,'\\$&')+') Tj ET').join('\n')+'\n0.09 0.38 0.29 rg 64 612 84 4 re f'
    objects.push('<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Resources<</Font<</F1 3 0 R>>>>/Contents '+(5+i*2)+' 0 R>>','<</Length '+body.length+'>>stream\n'+body+'\nendstream')
  })
  let out='%PDF-1.4\n';const at=[]
  objects.forEach((o,i)=>{at.push(out.length);out+=i+1+' 0 obj'+o+'endobj\n'})
  const xref=out.length
  return out+'xref\n0 '+(at.length+1)+'\n0000000000 65535 f \n'+at.map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer<</Size '+(at.length+1)+'/Root 1 0 R>>\nstartxref\n'+xref+'\n%%EOF'
}

const pad=n=>String(n).padStart(2,'0')
const stamp=d=>d.getFullYear()+':'+pad(d.getMonth()+1)+':'+pad(d.getDate())+' 17:42:08'
// Writes the date taken into a JPEG, where a camera would.
function taken(jpeg,date){
  const tiff=new Uint8Array(64),v=new DataView(tiff.buffer)
  tiff.set([0x4d,0x4d,0,42]);v.setUint32(4,8)
  v.setUint16(8,1);v.setUint16(10,0x8769);v.setUint16(12,4);v.setUint32(14,1);v.setUint32(18,26)
  v.setUint16(26,1);v.setUint16(28,0x9003);v.setUint16(30,2);v.setUint32(32,20);v.setUint32(36,44)
  tiff.set(text.encode(stamp(date)),44)
  const head=new Uint8Array([255,0xe1,0,72,69,120,105,102,0,0])
  return new Blob([jpeg.slice(0,2),head,tiff,jpeg.slice(2)],{type:'image/jpeg'})
}
const media=async name=>new Uint8Array(await (await fetch('./media/'+name)).arrayBuffer())
async function drawn(type,paint){
  const c=document.createElement('canvas');c.width=960;c.height=640
  paint(c.getContext('2d'))
  return new Promise(ok=>c.toBlob(ok,type,.86))
}
const sheet=rows=>'<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,k)=>'<c r="'+'ABCD'[k]+(i+1)+'"'+(typeof v==='number'?'><v>'+v+'</v>':' t="inlineStr"><is><t>'+v+'</t></is>')+'</c>').join('')+'</row>').join('')+'</sheetData></worksheet>'
const budget=[['Item','Budget','Spent'],['Venue',400,400],['Coffee',180,164],['Signs',60,52],['Stickers',90,118]]
const types=rows=>'<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+rows.map(([n,t])=>'<Override PartName="'+n+'" ContentType="application/vnd.openxmlformats-officedocument.'+t+'+xml"/>').join('')+'</Types>'
const rels=(...r)=>'<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+r.map(([t,to],i)=>'<Relationship Id="r'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/'+t+'" Target="'+to+'"/>').join('')+'</Relationships>'
const ago=d=>{const x=new Date();x.setDate(x.getDate()-d);return x}

const jpeg=(name,days)=>async()=>taken(await media(name+'.jpg'),ago(days))
const words='# Interview notes\n\nMaya runs a pottery studio in the Outer Sunset.\n\n- Photographs every kiln load\n- Loses the glaze recipes\n- Wants one place per day\n\n> “I know I saved it. I just never know where.”\n'
const settings={theme:'forest',board:{scale:1,opacity:0.9},sources:['Downloads','Screenshots'],brief:{at:'22:00',notify:true}}

// Each sample: name, MIME type, and how to make its bytes.
export const samples=[
  {set:'Photos',name:'Ocean Beach.jpg',mime:'image/jpeg',make:jpeg('ocean-beach',1),about:'촬영일이 어제인 사진'},
  {set:'Photos',name:'Fog on the bridge.jpg',mime:'image/jpeg',make:jpeg('bridge-fog',0)},
  {set:'Photos',name:'Screenshot.png',mime:'image/png',make:()=>drawn('image/png',x=>{x.fillStyle='#f1f5f1';x.fillRect(0,0,960,640);x.fillStyle='#17604a';x.fillRect(60,60,840,76);x.fillStyle='#fff';x.font='600 34px sans-serif';x.fillText('Saturday route',90,110);x.fillStyle='#dce7dd';[170,290,410].forEach((y,i)=>{x.fillRect(60,y,840,96);x.fillStyle='#12291f';x.font='500 28px sans-serif';x.fillText(['9:30  Ferry Building','11:00  North Beach','14:00  Dolores Park'][i],90,y+58);x.fillStyle='#dce7dd'})})},
  {set:'Photos',name:'Twin Peaks.webp',mime:'image/webp',make:async()=>{const b=await createImageBitmap(new Blob([await media('twin-peaks.jpg')]));return drawn('image/webp',x=>x.drawImage(b,0,0,960,720))}},
  {set:'Photos',name:'IMG_2041.heic',mime:'image/heic',make:()=>new Uint8Array([0,0,0,24,102,116,121,112,104,101,105,99,0,0,0,0,109,105,102,49,104,101,105,99]),about:'브라우저가 열 수 없는 사진'},
  {set:'Photos',name:'Acorn mark.svg',mime:'image/svg+xml',make:()=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="480" height="480"><path fill="#f4efe2" d="M0 0h120v120H0z"/><path fill="#d98d3b" d="M34 54h52c0 30-16 44-26 50-10-6-26-20-26-50Z"/><path fill="#7a4a2a" d="M28 54c0-16 14-24 32-24s32 8 32 24c0 4-64 4-64 0Z"/><path stroke="#7a4a2a" stroke-width="7" stroke-linecap="round" d="M60 30q0-9 7-13"/></svg>'},
  {set:'Documents',name:'Meetup agenda.pdf',mime:'application/pdf',make:()=>pdf([
    [[38,64,660,'Meetup agenda'],[18,64,630,'Saturday, 2 PM, Dolores Park'],...['Welcome and introductions','What we saved this week','Three short demos','Questions and next dates'].map((t,i)=>[21,64,540-i*58,i+1+'.  '+t])],
    [[38,64,660,'Notes'],[18,64,630,'Bring a blanket and a charger']],[[38,64,660,'Demos'],[18,64,630,'Five minutes each']]])},
  {set:'Documents',name:'Interview notes.md',mime:'text/markdown',make:()=>words},
  {set:'Documents',name:'Packing list.txt',mime:'text/plain',make:()=>'Packing list\n\nLight jacket\nCharger and cable\nNotebook\nWater bottle\nSunscreen\n'},
  {set:'Documents',name:'Venue letter.docx',mime:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',make:()=>zip([
    ['[Content_Types].xml',types([['/word/document.xml','wordprocessingml.document.main']])],['_rels/.rels',rels(['officeDocument','word/document.xml'])],
    ['word/document.xml','<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+['Venue letter','Thank you for hosting our spring meetup.','We expect about forty people and will set up from noon.','The room will be as we found it by five.'].map(t=>'<w:p><w:r><w:t>'+t+'</w:t></w:r></w:p>').join('')+'</w:body></w:document>']])},
  {set:'Documents',name:'Budget.xlsx',mime:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',make:()=>zip([
    ['[Content_Types].xml',types([['/xl/workbook.xml','spreadsheetml.sheet.main'],['/xl/worksheets/sheet1.xml','spreadsheetml.worksheet']])],['_rels/.rels',rels(['officeDocument','xl/workbook.xml'])],
    ['xl/workbook.xml','<?xml version="1.0"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Budget" sheetId="1" r:id="r1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels',rels(['worksheet','worksheets/sheet1.xml'])],['xl/worksheets/sheet1.xml',sheet(budget)]])},
  {set:'Documents',name:'Sign-ups.csv',mime:'text/csv',make:()=>'Name,Neighborhood,Bringing\nMaya,Outer Sunset,Mugs\nDevon,Mission,Speaker\nPriya,Noe Valley,Cookies\nSam,Richmond,Stickers\n'},
  {set:'Documents',name:'Demo night.pptx',mime:'application/vnd.openxmlformats-officedocument.presentationml.presentation',make:()=>zip([
    ['[Content_Types].xml',types([['/ppt/presentation.xml','presentationml.presentation.main']])],
    ...['Demo night','Save it once','Find it by day'].map((t,i)=>['ppt/slides/slide'+(i+1)+'.xml','<p:sld xmlns:p="p" xmlns:a="a"><a:t>'+t+'</a:t><a:t>'+['Spring meetup','Drop a file on Dida','Every day has one folder'][i]+'</a:t></p:sld>'])])},
  {set:'Media',name:'Waves.mp4',mime:'video/mp4',make:()=>media('waves.mp4')},
  {set:'Media',name:'Waves.webm',mime:'video/webm',make:()=>media('waves.webm')},
  {set:'Media',name:'Voice memo.mp3',mime:'audio/mpeg',make:()=>media('tune.mp3')},
  {set:'Media',name:'Chime.wav',mime:'audio/wav',make:()=>media('tune.wav')},
  {set:'Code',name:'settings.json',mime:'application/json',make:()=>JSON.stringify(settings,null,2)},
  {set:'Code',name:'tidy.py',mime:'text/x-python',make:()=>'from pathlib import Path\n\ndef tidy(folder):\n    """Group loose files by type."""\n    for file in Path(folder).iterdir():\n        if file.is_file():\n            home = file.parent / file.suffix[1:]\n            home.mkdir(exist_ok=True)\n            file.rename(home / file.name)\n'},
  {set:'Code',name:'index.html',mime:'text/html',make:()=>'<!doctype html>\n<html lang="en">\n  <title>Spring meetup</title>\n  <h1>Spring meetup</h1>\n  <p>Saturday at two in Dolores Park.</p>\n</html>\n'},
  {set:'Links',name:'Golden Gate Park',ext:'https',link:'https://goldengatepark.com/visit'},
  {set:'Links',name:'Project home',ext:'Notion',link:'https://didahq.notion.site/Project-home'},
  {set:'Links',name:'Team thread',ext:'Slack',link:'https://didahq.slack.com/archives/C01/p17'},
  {set:'Links',name:'Daily note',ext:'Obsidian',link:'obsidian://open?vault=Notes&file=Daily%2FReading%20list'},
  {set:'Links',name:'Bookmark.webloc',mime:'',make:()=>'<?xml version="1.0"?><plist version="1.0"><dict><key>URL</key><string>https://goldengatepark.com</string></dict></plist>',about:'링크가 든 파일'},
  {set:'Links',name:'Plain http',ext:'http',link:'http://example.com/',about:'받지 않는 링크'},
  {set:'Other',name:'Site assets.zip',mime:'application/zip',make:()=>zip([['site/index.html','<h1>Hi</h1>'],['site/style.css','body{}'],['site/images/hero.jpg','-'],['README.md','# Assets']])},
  {set:'Other',name:'Board.fig',mime:'',make:()=>'fig'},
  {set:'Other',name:'Acorn.stl',mime:'model/stl',make:()=>'solid acorn\nendsolid acorn',about:'규칙에 없는 확장자'},
  {set:'Other',name:'LICENSE',ext:'없음',mime:'',make:()=>'MIT License',about:'확장자 없는 파일'},
  {set:'Other',name:'Mixed drop',ext:'5개',batch:['Fog on the bridge.jpg','Screenshot.png','Meetup agenda.pdf','Budget.xlsx','Waves.mp4'],about:'여러 종류 한 번에'},
  {set:'Other',name:'Trip folder',ext:'폴더',folder:true,about:'폴더째 놓기'}
]
export const sets=[['Photos','사진'],['Documents','문서'],['Media','영상·음성'],['Code','코드'],['Links','링크'],['Other','그 외']]
export const extension=s=>s.ext||s.name.split('.').at(-1)

const made=new Map()
export async function fileOf(sample){
  if(!made.has(sample.name))made.set(sample.name,(async()=>new File([await sample.make()],sample.name,{type:sample.mime,lastModified:Date.now()}))())
  return made.get(sample.name)
}
export const filesOf=sample=>Promise.all(sample.batch?sample.batch.map(n=>fileOf(samples.find(s=>s.name===n))):[fileOf(sample)])
export function linkFile(url,title){
  const note=sharedNote({url,title})
  return {note,file:new File([note.content],note.name,{type:'text/markdown'})}
}
