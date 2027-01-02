const {test}=require('node:test')
const assert=require('node:assert/strict')
const os=require('node:os')
const fs=require('node:fs/promises')
const path=require('node:path')
const {Sources,remoteSource}=require('../desktop/sources.cjs')
const {Library}=require('../desktop/store.cjs')
const {linkInfo,sharedNote}=require('../app/archive.js')

async function setup(t,request){
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'dida-notes-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const library=await new Library(home).init()
  library.prefs.daily=true
  const creds={}
  const vault={set:async(k,v)=>{creds[k]=v},read:async()=>creds}
  return {library,sources:new Sources(library,vault,request),home,creds}
}

test('Link drops distinguish the three services and refuse executable URLs',()=>{
  assert.equal(linkInfo('obsidian://open?vault=Notes&file=Today').source,'Obsidian')
  assert.equal(sharedNote({url:'https://team.slack.com/archives/C1/p1234',title:'food / water'}).source,'Slack')
  assert.equal(sharedNote({url:'https://www.notion.so/page'}).source,'Notion')
  assert.throws(()=>sharedNote({url:'javascript:alert(1)'}))
  assert.throws(()=>linkInfo('https://password@example.org'))
  assert.throws(()=>linkInfo('obsidian://advanced-uri?vault=Notes'))
  assert.throws(()=>remoteSource('Slack','https://slack.com.badhost.com/archives/C1/p1111111111222233'))
  assert.throws(()=>remoteSource('Channel','https://team.slack.com/archives/D1234'))
})

test('Obsidian imports only selected notes, with incremental versions and no recursive copies',async t=>{
  const {library,sources,home}=await setup(t)
  const dir=path.join(home,'notes')
  await fs.mkdir(path.join(dir,'.obsidian'),{recursive:true})
  await fs.writeFile(path.join(dir,'.obsidian/private.md'),'private')
  await fs.writeFile(path.join(dir,'image.jpg'),'image')
  const name=path.join(dir,'project.md')
  await fs.writeFile(name,'first')
  await fs.symlink(name,path.join(dir,'link.md'))
  const state=await sources.add({kind:'Obsidian',dir})
  assert.equal(state.added,1)
  assert.equal((await sources.collect(true)).added,0)
  await fs.writeFile(name,'second')
  assert.equal((await sources.collect(true)).added,1)
  const notes=library.items.filter(x=>!x.folder)
  assert.equal(notes.length,2)
  assert(!notes[0].url.includes(home))
  assert.equal(linkInfo(notes[0].url).source,'Obsidian')
  assert.match(notes[0].parent,/Notes and links$/)
  assert.equal(await fs.readFile(await library.location(notes[0].id),'utf8'),'first')
  await sources.remove(state.sources[0].id)
  assert.equal(library.prefs.sources.length,0)
  assert.equal((await sources.add({kind:'Obsidian',dir:home})).failures,1)
})

test('One Notion page uses a fixed endpoint and no secret enters the library',async t=>{
  let truncated=false
  const id='12341234123412341234123412341234'
  const {library,sources,creds}=await setup(t,async(url,init)=>{
    assert.equal(url,'https://api.notion.com/v1/pages/'+id+'/markdown')
    assert.equal(init.headers.Authorization,'Bearer secret-test')
    assert.equal(init.redirect,'error')
    return Response.json({markdown:'# 노트\n\n내용',truncated})
  })
  const state=await sources.add({kind:'Notion',url:'https://www.notion.so/Name-'+id+'?track=1',token:'secret-test'})
  assert.equal(state.added,1)
  assert.equal(state.sources[0].label,'노트')
  assert.equal((await sources.collect(true)).added,0)
  truncated=true
  assert.equal((await sources.collect(true)).failures,1)
  assert(!(await fs.readFile(library.file,'utf8')).includes('secret-test'))
  assert(!JSON.stringify(state).includes('secret-test'))
  await sources.remove(state.sources[0].id)
  assert.equal(creds[state.sources[0].id],null)
})

test('Slack message collection is confined to the selected timestamp',async t=>{
  const {library,sources}=await setup(t,async url=>{
    const target=new URL(url)
    assert.equal(target.origin,'https://slack.com')
    assert.equal(target.searchParams.get('oldest'),'1750000000.123456')
    assert.equal(target.searchParams.get('latest'),'1750000000.123456')
    return Response.json({ok:true,messages:[{ts:'1750000000.123456',text:'selected'},{ts:'1750000000.123457',text:'outside'}]})
  })
  const state=await sources.add({kind:'Slack',url:'https://news.slack.com/archives/C123/p1750000000123456',token:'secret'})
  assert.equal(state.added,1)
  const note=await fs.readFile(await library.location(library.items.find(x=>!x.folder).id),'utf8')
  assert.match(note,/selected/)
  assert.doesNotMatch(note,/outside/)
})

test('Slack channel collection paginates from newest to oldest without skipping or duplicating messages',async t=>{
  let cycle=0
  const {library,sources}=await setup(t,async url=>{
    const p=new URL(url).searchParams
    if(cycle===0)return Response.json({ok:true,messages:[]})
    const next=cycle++
    if(next===1)return Response.json({ok:true,has_more:true,messages:[{ts:'1750000000.000003',text:'C'},{ts:'1750000000.000002',text:'B'}]})
    if(next===2){
      assert.equal(p.get('latest'),'1750000000.000002')
      return Response.json({ok:true,messages:[{ts:'1750000000.000001',text:'A'},{ts:'1749999999.000000',text:'old'}]})
    }
    assert.equal(p.get('oldest'),'1750000000.000003')
    return Response.json({ok:true,messages:[]})
  })
  await sources.add({kind:'Channel',url:'https://news.slack.com/archives/C123',token:'secret'})
  library.prefs.sources[0].after='1750000000.000000'
  cycle=1
  assert.equal((await sources.collect(true)).added,2)
  assert.equal((await sources.collect(true)).added,1)
  assert.equal((await sources.collect(true)).added,0)
  assert.equal(library.items.filter(x=>!x.folder).length,3)
})
