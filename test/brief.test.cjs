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
  assert.equal(writes,1)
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
