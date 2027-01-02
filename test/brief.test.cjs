const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const os=require('node:os')
const {Library}=require('../desktop/store.cjs')
const {Service}=require('../desktop/service.cjs')
const {dayOf,briefFor,sharedNote,markdown}=require('../app/archive.js')

async function setup(t){
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'dida-test-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  return new Library(home).init()
}
test('Automatic brief runs once after the configured time, survives restart and preserves edited files',async t=>{
  const lib=await setup(t)
  const now=new Date()
  const day=dayOf(now)
  const service=new Service(lib,{})
  let count=0
  service.notify=()=>count++
  await service.configure({at:'19:30'})
  await lib.note(sharedNote({url:'https://example.org/post',title:'삼월 [제안서]'}))
  now.setHours(19,29)
  await service.tick(now)
  assert.equal(lib.items.length,1)
  now.setHours(19,30)
  await service.tick(now)
  const report=lib.items.find(x=>x.report)
  const file=await lib.location(report.id)
  const md=await fs.readFile(file,'utf8')
  assert.match(md,/노트와 링크 1개/)
  assert.match(md,/example.org\/post/)
  assert.equal(count,1)
  const after=await new Library(lib.home).init()
  const next=new Service(after,{})
  next.notify=()=>count++
  await next.tick(now)
  assert.equal(count,1)
  assert.equal(after.items.filter(x=>x.report).length,1)
  await fs.writeFile(file,'my edits')
  await next.brief(day,true)
  assert.equal(await fs.readFile(file,'utf8'),'my edits')
  assert.equal(after.items.filter(x=>x.report).length,2)
  assert.equal(briefFor(after.items,day).entries.length,1)
})
test('A single confirmed Mac and a remote iPhone photo share a brief, pending files stay out',async t=>{
  const lib=await setup(t)
  await lib.useDrive({id:'one',email:'private@example.org'})
  const day=dayOf()
  const mac={id:'local',name:'계약서.pdf',day,source:'Mac',digest:'abc',remoteId:'drive1'}
  lib.items.push(mac,{id:'pending',name:'private.pdf',day,source:'Mac',digest:'def'})
  const service=new Service(lib,{})
  let writes=0
  service.drive=()=>({
    day:async()=>[{...mac,id:'drive1'},{day,id:'iphone',name:'사진.HEIC',digest:'ghi',source:'iPhone',remoteId:'drive2'}],
    async put(library,report){
      writes++
      report.remoteId='brief'
      report.syncedDigest=report.digest
    }
  })
  await service.brief(day,true)
  const brief=await service.brief(day,true)
  assert.equal(writes,2,'the Markdown and its data are each sent once')
  assert.equal(brief.pending,1)
  assert.equal(brief.summary,'사진 1장, 파일 1개')
  assert.equal(lib.status().remoteItems.length,1)
  const body=markdown(brief)
  assert.match(body,/drive.google.com\/open\?id=drive2/)
  assert.doesNotMatch(body,/private/)
  await lib.switchTo()
  assert.deepEqual(lib.status().remoteItems,[])
})
test('Missed Drive days are backfilled without notifying for old reports',async t=>{
  const library=await setup(t)
  const service=new Service(library,{})
  await library.useDrive({id:'one'})
  library.prefs.cursor='2026-08-03'
  const checked=[]
  service.drive=()=>({
    folder:async()=>'root',
    day:async day=>{
      checked.push(day)
      return day==='2026-08-04'?[{day,name:'Sea.jpg',source:'iPhone',remoteId:'picture',digest:'key'}]:[]
    },
    async put(library,item){item.syncedDigest=item.digest}
  })
  service.notify=()=>assert.fail('unexpected notification')
  await service.tick(new Date(2026,7,6,10))
  assert.deepEqual(checked.sort(),['2026-08-03','2026-08-04','2026-08-05','2026-08-06'])
  assert.equal(library.items.find(x=>x.report).day,'2026-08-04')
  assert.equal(library.prefs.cursor,'2026-08-06')
})

test('An offline Mac file verified days later updates an existing Drive report immediately',async t=>{
  const library=await setup(t)
  await library.useDrive({id:'one'})
  const service=new Service(library,{})
  const old='2026-04-05'
  const sample={day:old,id:'photo',name:'Sun.jpg',source:'iPhone',remoteId:'photo',digest:'photo'}
  const pushes=[]
  const drive={
    folder:async()=>'folder',
    day:async date=>date===old?[sample]:[],
    async put(lib,item){
      item.remoteId=item.id
      item.syncedDigest=item.digest
      if(item.report&&!item.data)pushes.push(await fs.readFile(await lib.location(item.id),'utf8'))
    }
  }
  service.drive=()=>drive
  await service.brief(old,true)
  const report=library.items.find(x=>x.report&&!x.data)
  // The local copy predates the first report but was still waiting for Drive.
  report.modified-=5000
  library.items.push({id:'pending',name:'늦은 문서.pdf',day:old,source:'Mac',
    digest:'local',modified:report.modified-5000})
  await service.tick(new Date(2026,3,12,13))
  assert.equal(pushes.length,2)
  assert.doesNotMatch(pushes[0],/늦은 문서/)
  assert.match(pushes[1],/늦은 문서/)
  assert.match(pushes[1],/Sun.jpg/)
})

const {dailyBriefSchema,parseDailyBrief,validateDailyBrief}=require('../app/archive.js')
const sample={
  day:'2024-02-29',updatedAt:'2024-03-01T01:02:03.000+09:00',summary:'링크 1개',
  counts:{photos:0,files:0,links:1},items:[{
    id:'link-1',title:'자료',kind:'local',excerpt:'',platformLabel:'Web',
    launchUrl:'https://example.org/path?x=1&y=2'
  }]
}
test('daily-brief.json round trip, empty days and supported original links',()=>{
  assert.equal(dailyBriefSchema.$id,'daily-brief.json')
  assert.deepEqual(parseDailyBrief(JSON.stringify(sample)),sample)
  assert(validateDailyBrief({...sample,updatedAt:'2024-03-01T00:00:00Z',summary:'',counts:{photos:0,files:0,links:0},items:[]}))
  const note={...sample.items[0],id:'2',launchUrl:'obsidian://open?file=Research%20log'}
  assert(validateDailyBrief({...sample,items:[...sample.items,note]}))
})
test('daily brief rejects malformed JSON, missing or mistyped fields and invalid calendar dates',()=>{
  assert.throws(()=>parseDailyBrief('{'),SyntaxError)
  for(const value of [null,[],true,{},...['day','summary','counts','items','updatedAt'].map(k=>({...sample,[k]:null})),
    {...sample,day:'2025-02-29'},{...sample,updatedAt:'2024-02-30T12:30:00Z'},
    {...sample,updatedAt:'2024-03-01T00:00:00'},{...sample,updatedAt:'2024-03-01T24:00:00Z'}]){
    assert.equal(validateDailyBrief(value),false)
    assert.throws(()=>parseDailyBrief(JSON.stringify(value)),TypeError)
  }
  for(const k of dailyBriefSchema.properties.items.items.required){
    const item={...sample.items[0]}
    delete item[k]
    assert.equal(validateDailyBrief({...sample,items:[item]}),false)
    item[k]=12
    assert.equal(validateDailyBrief({...sample,items:[item]}),false)
  }
})
test('daily brief rejects duplicate ids, unknown kinds, invalid counts and unsafe launch URLs',()=>{
  assert(!validateDailyBrief({...sample,items:[...sample.items,...sample.items]}))
  assert(!validateDailyBrief({...sample,items:[{...sample.items[0],kind:'mail'}]}))
  for(const counts of [[],{},{photos:0,files:0},...[{links:-1},{links:1.5},{links:'1'},{'':0}].map(x=>({...sample.counts,...x}))]){
    assert(!validateDailyBrief({...sample,counts}))
  }
  for(const launchUrl of ['','https:///bad','https://user:pass@example.org','file:///tmp/a','javascript:alert(1)',
    'http://example.org','dida://photos','obsidian://open?file=','obsidian://new?file=a']){
    assert(!validateDailyBrief({...sample,items:[{...sample.items[0],launchUrl}]}),launchUrl)
  }
})
