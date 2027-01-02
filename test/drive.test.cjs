const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {Library}=require('../desktop/store.cjs')
const {Drive}=require('../desktop/drive.cjs')
const {login,GoogleAuth}=require('../desktop/auth.cjs')
const {recordInfo,validDay}=require('../app/archive.js')

const sha=body=>createHash('sha256').update(body).digest('hex')

test('OAuth uses a loopback-only callback, one-time state, offline access and PKCE',async()=>{
  let params
  const result=await login({client_id:'test.apps.googleusercontent.com',client_secret:'demo'},async url=>{
    params=new URL(url).searchParams
    assert.equal(params.get('scope'),'https://www.googleapis.com/auth/drive.file')
    assert.equal(params.get('access_type'),'offline')
    const callback=new URL(params.get('redirect_uri'))
    assert.equal(callback.hostname,'127.0.0.1')
    assert.equal((await fetch(callback)).status,400)
    callback.searchParams.set('state',params.get('state'))
    callback.searchParams.set('code','temporary')
    assert.equal((await fetch(callback)).status,200)
  },async(url,{body})=>{
    assert.equal(body.get('code'),'temporary')
    assert.equal(createHash('sha256').update(body.get('code_verifier')).digest('base64url'),params.get('code_challenge'))
    return Response.json({access_token:'test',refresh_token:'new'})
  })
  assert.equal(result.credentials.refresh_token,'new')
})

test('Drive refresh is account-bound and rejects untrusted upload URLs',async()=>{
  const vault={read:async()=>({google:{account:'test',refresh_token:'refresh'}})}
  const auth=new GoogleAuth(vault,async(url,init)=>{
    if(url.includes('oauth2.'))return Response.json({access_token:'renewed'})
    if(init.headers.Authorization==='Bearer old')return new Response(null,{status:401})
    return Response.json(init.headers.Authorization)
  })
  auth.session={account:'test',access:'old'}
  const api='https://www.googleapis.com/drive/v3/files'
  await assert.rejects(auth.send('test','https://example.com/upload'))
  await assert.rejects(auth.send('other',api))
  assert.equal(await (await auth.send('test',api)).json(),'Bearer renewed')
})

test('Daily archive, duplicate skip, checksum verification and interrupted response recovery',async t=>{
  await fs.mkdir('test-results',{recursive:true})
  const home=await fs.mkdtemp(path.resolve('test-results/cloud-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const lib=await new Library(home).init()
  const png=path.join(home,'해돋이.png')
  const other=path.join(home,'same.jpg')
  await fs.writeFile(png,'a photo')
  await fs.copyFile(png,other)
  await lib.useDrive({id:'demo'})
  const batch=await lib.add('',[png,other],false,['2024-02-29','2024-03-01'])
  assert.equal(batch.skipped,1)
  const entry=lib.items.find(x=>!x.folder)
  assert.equal(entry.parent,'2024/02/29/Photos')
  assert.equal(validDay('2025-02-29'),false)
  assert.equal(recordInfo('x.pdf','2025-01-01','Mac',new Date(2026,0,3)).day,'2026-01-03')
  const names=[]
  let stored,meta,puts=0
  const drive=new Drive(async(url,init={})=>{
    const u=new URL(url)
    if(u.pathname.endsWith('/generateIds'))return Response.json({ids:['photo1']})
    if(init.method==='PUT'){
      puts++
      const bytes=Buffer.from(await init.body.arrayBuffer())
      stored={...meta,size:String(bytes.length),sha256Checksum:sha(bytes)}
      throw new TypeError('Disconnected immediately after PUT')
    }
    if(init.method==='POST'){
      const data=JSON.parse(init.body)
      if(data.mimeType){
        names.push(data.name)
        return Response.json({id:'folder'+names.length})
      }
      meta=data
      return new Response(null,{headers:{location:'https://www.googleapis.com/upload/drive/v3/files?upload_id=test'}})
    }
    if(u.pathname.endsWith('/photo1'))return Response.json(stored)
    return Response.json({files:[]})
  })
  await assert.rejects(drive.put(lib,entry),/Disconnected/)
  assert.deepEqual(names,['Dida','2024','02','29','Photos'])
  const reloaded=await new Library(home).init()
  const pending=reloaded.items.find(x=>!x.folder)
  assert.equal(pending.uploadId,'photo1')
  assert.equal(pending.remoteId,undefined)
  stored.sha256Checksum='changed'
  await assert.rejects(drive.put(reloaded,pending))
  stored.sha256Checksum=entry.digest
  await drive.put(reloaded,pending)
  assert.equal(pending.remoteId,'photo1')
  assert.equal(puts,1)
  assert.equal(await fs.readFile(png,'utf8'),'a photo')
})

test('Drive day searches page through verified items and collapse duplicates across devices',async()=>{
  const date='2026-05-01'
  const file={id:'phone',name:'sunset.HEIC',sha256Checksum:'sample',
    properties:{didaSource:'iPhone',didaKey:'sample',didaRole:'item',didaDay:date}}
  let calls=0
  const drive=new Drive(async url=>{
    const params=new URL(url).searchParams
    assert.match(params.get('q'),/trashed = false/)
    assert.match(params.get('q'),/didaDay.*2026-05-01/)
    assert.match(params.get('q'),/didaRole.*item/)
    calls++
    return params.has('pageToken')?
      Response.json({files:[{...file,id:'second'},{...file,id:'edited',sha256Checksum:'changed'}]}):
      Response.json({files:[file],nextPageToken:'second-page'})
  })
  const entries=await drive.day(date)
  assert.equal(calls,2)
  assert.equal(entries.length,1)
  assert.equal(entries[0].source,'iPhone')
  assert.equal(entries[0].group,'Photos')
  await assert.rejects(drive.day("broken' or trashed = true"))
  assert.equal(calls,2)
})

test('Drive brief updates preserve a manual edit on the server',async t=>{
  const home=await fs.mkdtemp(path.join(require('node:os').tmpdir(),'dida-edited-'))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const library=await new Library(home).init()
  const report=await library.writeReport({day:'2026-05-11',summary:'new',sections:[]})
  const drive=new Drive(async(url,init={})=>{
    assert.equal(init.method,undefined)
    return Response.json({files:[{id:'old',sha256Checksum:'manual',properties:{didaRole:'brief',didaKey:'previous'}}]})
  })
  await assert.rejects(drive.put(library,report),/changed/)
})
