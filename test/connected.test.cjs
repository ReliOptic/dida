const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')
const {Service}=require('../desktop/service.cjs')
const {Library}=require('../desktop/store.cjs')
const {dayOf,parseDailyBrief}=require('../app/archive.js')

const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const day=dayOf()
const json=value=>Response.json(value)

test('From desktop consent to a shared iPhone and Mac daily brief, then restart and disconnect',async t=>{
  const home=await fs.mkdtemp(path.join(os.tmpdir(),'dida-consent-'))
  t.after(()=>fs.rm(home,{force:true,recursive:true}))
  const library=await new Library(home).init()
  const client={client_id:'local.apps.googleusercontent.com',client_secret:'client-test-value'}
  // Simulate browser consent and a system-held key.
  // The callback actually crosses the loopback HTTP listener.
  const keys=new Map()
  const electron={
    safeStorage:{
      isEncryptionAvailable:()=>true,getSelectedStorageBackend:()=>'test-only',
      encryptString:s=>{const key=randomUUID();keys.set(key,s);return Buffer.from(key)},
      decryptString:b=>keys.get(b.toString())
    },
    shell:{openExternal:async url=>{
      const auth=new URL(url)
      assert.equal(auth.origin,'https://accounts.google.com')
      const callback=new URL(auth.searchParams.get('redirect_uri'))
      callback.searchParams.set('state',auth.searchParams.get('state'))
      callback.searchParams.set('code','test-code')
      assert.equal((await fetch(callback)).status,200)
    }}
  }
  const files=[]
  let transfer,refreshes=0
  function save(file,data){
    const record={...file,size:String(data.length),sha256Checksum:digest(data),data:data.toString()}
    const prior=files.find(x=>x.id===file.id)
    if(prior)Object.assign(prior,record)
    else files.push(record)
  }
  save({id:'mobile',name:'오늘.HEIC',properties:{didaSource:'iPhone',didaDay:day,
    didaRole:'item',didaKey:digest('photo')}},Buffer.from('photo'))
  async function request(url,init){
    const {pathname,searchParams:p,origin}=new URL(url)
    if(origin==='https://oauth2.googleapis.com'){
      if(init.body.get('grant_type')==='refresh_token'){
        assert.equal(init.body.get('refresh_token'),'private-test-value')
        refreshes++
      }
      return json({access_token:'access',refresh_token:'private-test-value'})
    }
    assert.equal(origin,'https://www.googleapis.com')
    assert.equal(init.headers.Authorization,'Bearer access')
    if(pathname.endsWith('/about'))return json({user:{permissionId:'owner',emailAddress:'testing@example.org'}})
    if(pathname.endsWith('/generateIds'))return json({ids:[randomUUID()]})
    if(pathname.startsWith('/upload/')){
      if(init.method==='PUT'){
        save(transfer,Buffer.from(await init.body.arrayBuffer()))
        return json({id:transfer.id})
      }
      transfer=JSON.parse(init.body)
      if(init.method==='PATCH')transfer.id=pathname.split('/').at(-1)
      return new Response(null,{headers:{location:'https://www.googleapis.com/upload/drive/v3/files?upload_id=local'}})
    }
    if(init.method==='POST'){
      const folder={...JSON.parse(init.body),id:randomUUID()}
      files.push(folder)
      return json({id:folder.id})
    }
    if(p.has('q')){
      const q=p.get('q')
      const filters=Array.from(q.matchAll(/key='(\w+)' and value='([^']+)'/g))
      const parent=q.match(/'([^']+)' in parents/)?.[1]
      const name=q.match(/name = '([^']+)'/)?.[1]
      return json({files:files.filter(f=>(!parent||f.parents?.includes(parent))&&(!name||f.name===name)&&
        filters.every(([,key,value])=>f.properties?.[key]===value))})
    }
    return json(files.find(x=>x.id===pathname.split('/').at(-1)))
  }

  const service=new Service(library,electron)
  service.auth.request=request
  const source=path.join(home,'회의.pdf')
  await fs.writeFile(source,'Mac data')
  await library.add('',[source])
  await service.use(await service.connect(undefined,client))
  assert.equal(library.items.length,0,'local files must not be silently uploaded')
  assert.equal(library.prefs.daily,true)
  await library.add('',[source])
  await service.configure({at:'00:00'})
  await service.tick()
  assert.equal(library.account.error,'')
  const report=files.find(x=>x.properties?.didaRole==='brief')
  assert(report)
  assert.equal(report.name,'Daily brief.md')
  const data=files.find(x=>x.properties?.didaRole==='briefData')
  assert.equal(data.name,'daily-brief.json')
  assert.equal(data.parents[0],report.parents[0])
  assert.equal(data.sha256Checksum,data.properties.didaKey)
  const shared=parseDailyBrief(data.data)
  assert.deepEqual(shared.counts,{photos:1,files:1,links:0})
  assert(shared.items.every(x=>x.launchUrl.startsWith('https://drive.google.com/open?id=')))
  assert.match(report.data,/오늘\.HEIC/)
  assert.match(report.data,/회의\.pdf/)
  assert.match(report.data,/1 photo, 1 file/)
  assert.equal(library.status().remoteItems.length,1)
  assert.equal(files.filter(x=>x.name==='Dida').length,1)
  assert(!JSON.stringify(library.status()).includes('private-test-value'))
  for(const file of [library.file,service.vault.path]){
    assert(!(await fs.readFile(file,'utf8')).includes('private-test-value'))
  }

  const restored=await new Library(home).init()
  const again=new Service(restored,electron)
  again.auth.request=request
  const extra=path.join(home,'추가.pdf')
  await fs.writeFile(extra,'another PDF')
  await restored.add('',[extra])
  await again.tick(new Date(),true)
  assert.equal(restored.account.error,'')
  assert.equal(refreshes,1)
  assert.equal(files.filter(x=>x.properties?.didaRole==='brief').length,1)
  assert.match(report.data,/추가\.pdf/)
  assert.equal(files.filter(x=>x.properties?.didaRole==='briefData').length,1)
  assert.equal(parseDailyBrief(data.data).counts.files,2)
  await again.disconnect()
  assert.equal(restored.status().cloud,null)
  assert.equal(restored.items.length,1)
  assert.equal((await again.vault.read()).google,undefined)
})
