const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {createHash}=require('node:crypto')
const {Library}=require('../desktop/store.cjs')
const {Agents,execute,mask}=require('../desktop/agents.cjs')
const {Assistant}=require('../desktop/assistant.cjs')
const {Places}=require('../desktop/places.cjs')
const {Service}=require('../desktop/service.cjs')
const {Tiffin}=require('../desktop/tiffin.cjs')
const {dayOf,sharedNote,validateDailyBrief}=require('../app/archive.js')

// Stand-ins speak each tool's documented output format. They log their
// arguments and input so the tests can check what would be asked and allowed.
async function setup(t,tools={}){
  // macOS reports its temporary folder by another name inside a child process.
  const home=await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(),'dida-agent-')))
  t.after(()=>fs.rm(home,{recursive:true,force:true}))
  const bin=path.join(home,'bin')
  await fs.mkdir(bin)
  for(const [name,body] of Object.entries(tools)){
    await fs.writeFile(path.join(bin,name),'#!'+process.execPath+'\nconst fs=require("fs"),args=process.argv.slice(2)\n'+
      'const log=input=>fs.appendFileSync('+JSON.stringify(path.join(home,name+'.log'))+',JSON.stringify({args,input,cwd:process.cwd()})+"\\n")\n'+body,{mode:0o755})
  }
  const library=await new Library(path.join(home,'data')).init()
  const agents=new Agents(library,{tiffin:{connected:async()=>false},open:async()=>{},extra:[bin]})
  const calls=async name=>(await fs.readFile(path.join(home,name+'.log'),'utf8')).trim().split('\n').map(x=>JSON.parse(x))
  return {home,library,agents,calls,assistant:new Assistant(library,agents,f=>f(),new Places(library,{locate:id=>id==='downloads'&&path.join(home,'Downloads')}))}
}
const claude=reply=>`
if(args[0]==='auth')console.log(JSON.stringify({loggedIn:true}))
else{
  const input=fs.readFileSync(0,'utf8');log(input)
  console.log('not json');console.log(JSON.stringify({type:'assistant',message:{}}))
  console.log(JSON.stringify({type:'result',is_error:false,result:${reply}}))
}`

test('Each tool gets only the permissions that are switched on, and its answer is read',async t=>{
  const {agents,calls,library}=await setup(t,{
    claude:claude('"from Claude"'),
    codex:`if(args[0]==='login')process.exit(0)
      log(fs.readFileSync(0,'utf8'))
      console.log(JSON.stringify({type:'item.completed',item:{type:'reasoning',text:'x'}}))
      console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'from Codex'}}))`,
    gemini:`log(fs.readFileSync(args[args.indexOf('--policy')+1],'utf8'));for(const content of ['from ','Gemini'])console.log(JSON.stringify({type:'message',role:'assistant',content,delta:true}));console.log(JSON.stringify({type:'result',status:'success'}))`,
    grok:`if(args[0]==='models')console.log('grok-4');else{log(fs.readFileSync(args[args.indexOf('--prompt-file')+1],'utf8'));console.log(JSON.stringify({type:'text',data:'Let me look.'}));console.log(JSON.stringify({type:'tool_call',toolName:'read_file'}));for(const data of ['from ','Grok'])console.log(JSON.stringify({type:'text',data}));console.log(JSON.stringify({type:'end',stopReason:'end_turn'}))}`
  })
  await agents.detect()
  const states=Object.fromEntries(agents.status().presets.map(x=>[x.id,x.state]))
  assert.equal(states.claude,'ready')
  assert.equal(states.codex,'ready')
  assert.equal(states.grok,'ready')
  agents.states.gemini='ready'
  for(const [id,name] of [['claude','Claude'],['codex','Codex'],['gemini','Gemini'],['grok','Grok']]){
    await agents.configure({id,read:true,web:false})
    assert.equal(await agents.run('질문'),'from '+name)
    await agents.configure({read:false,web:true})
    await agents.run('질문')
    const [first,second]=await calls(id)
    assert.equal(first.cwd,library.root)
    assert.notEqual(second.cwd,library.root)
    const all=JSON.stringify([first,second])
    assert.doesNotMatch(all,/bypass|yolo|dangerously|full-access|workspace-write/i)
  }
  const [read,web]=await calls('claude')
  assert.equal(read.args[read.args.indexOf('--tools')+1],'Read,Glob,Grep')
  assert.equal(web.args[web.args.indexOf('--tools')+1],'WebSearch')
  const [g1,g2]=await calls('gemini')
  assert.match(g1.input,/read_file/)
  assert.doesNotMatch(g1.input,/web_search/)
  assert.doesNotMatch(g2.input,/read_file/)
})

test('Requests run one at a time, recover from a crash, and stop on cancel or timeout',async t=>{
  const {agents,assistant,home}=await setup(t,{claude:`
    if(args[0]==='auth'){console.log('{"loggedIn":true}');process.exit()}
    const input=fs.readFileSync(0,'utf8'),lock=${JSON.stringify(path.join(os.tmpdir(),'dida-lock-'+process.pid))}
    if(input.includes('crash')&&!fs.existsSync(lock+'c')){fs.writeFileSync(lock+'c','');process.kill(process.pid,'SIGSEGV')}
    if(input.includes('hang')){require('child_process').spawn('sleep',['30']);setTimeout(()=>{},30000);return}
    if(fs.existsSync(lock))throw Error('overlap')
    fs.writeFileSync(lock,'')
    setTimeout(()=>{fs.unlinkSync(lock);console.log(JSON.stringify({type:'result',result:'ok'}))},60)`})
  t.after(()=>fs.rm(path.join(os.tmpdir(),'dida-lock-'+process.pid+'c'),{force:true}))
  await agents.detect()
  await agents.configure({id:'claude'})
  assert.deepEqual(await Promise.all([agents.run('a'),agents.run('b'),agents.run('crash')]),['ok','ok','ok'])
  await assert.rejects(agents.run('hang',{timeout:200}),/too long/)
  const pending=assistant.ask('hang')
  setTimeout(()=>agents.cancel('ask'),150)
  const start=Date.now()
  await assert.rejects(pending,{name:'AbortError'})
  assert(Date.now()-start<2500)
  assert.equal(await agents.run('after'),'ok')
  assert.equal(agents.status().asking,false)
})

test('A conversation streams, asks back with choices, and is remembered until it is ended',async t=>{
  const {agents,assistant,library,calls}=await setup(t,{claude:`
    if(args[0]==='auth'){console.log('{"loggedIn":true}');process.exit()}
    const input=fs.readFileSync(0,'utf8'),request=input.slice(input.lastIndexOf('Request: ')+9);log(request+'|'+input)
    const event=event=>process.stdout.write(JSON.stringify({type:'stream_event',event,parent_tool_use_id:null})+'\\n')
    const delta=text=>event({type:'content_block_delta',delta:{type:'text_delta',text}})
    event({type:'message_start'});delta('Looking through the archive.')
    event({type:'message_start'})
    if(request==='long'){delta('The first half');setTimeout(()=>{},30000)}
    else{
      const parts=['Which ','one?\\n\`\`\`cho','ices\\n- Shorter\\n- Longer\\n\`\`\`']
      // Half of a line now, the rest later.
      parts.forEach((text,i)=>setTimeout(()=>delta(text),80*i))
      setTimeout(()=>console.log(JSON.stringify({type:'result',is_error:false,result:parts.join('')})),240)
    }`})
  await agents.detect()
  await agents.configure({id:'claude'})
  const seen=[]
  const first=await assistant.ask('Draft a note',{onUI:x=>seen.push(x)})
  assert(seen.length>1,'the answer arrives in parts')
  const ask={question:'Which one?',options:['Shorter','Longer']}
  assert.deepEqual(first.ui.map(x=>[x.type,x.props]),[['Ask',ask]])
  assert.doesNotMatch(JSON.stringify(seen),/`|choices/)
  // Words added while an answer is being written stop it and build on it.
  const stopped=assistant.ask('long').catch(e=>e.name)
  while(!assistant.turns.at(-1).answer.includes('half'))await new Promise(r=>setTimeout(r,20))
  const next=await assistant.ask('Shorter')
  assert.equal(await stopped,'AbortError')
  assert.deepEqual(next.ui[0].props,ask)
  const inputs=(await calls('claude')).map(x=>x.input)
  const last=inputs.at(-1)
  assert.match(last,/"from":"person","text":"Draft a note"/)
  assert.match(last,/"from":"you","text":"Which one\?\\n/)
  assert.match(last,/"text":"The first half","stopped":true/)
  assert.doesNotMatch(inputs[0],/Conversation so far/)
  // Ended means gone: nothing in the next request, nothing on disk.
  assistant.forget()
  await assistant.ask('Hello')
  assert.doesNotMatch((await calls('claude')).at(-1).input,/Conversation so far|Draft a note/)
  assert.doesNotMatch(JSON.stringify(library.data),/Draft a note|first half/)
  // Only the last of several quick messages is answered.
  const quick=await Promise.allSettled(['a','b','c'].map(x=>assistant.ask(x)))
  assert.deepEqual(quick.map(x=>x.status),['rejected','rejected','fulfilled'])
})

test('A failed sign-in is reported without exposing anything the tool printed',async t=>{
  const {agents}=await setup(t,{claude:`
    if(args[0]==='auth')console.log(JSON.stringify({loggedIn:!fs.existsSync(process.env.HOME+'/never')&&true}))
    else console.log(JSON.stringify({type:'result',is_error:true,result:'bad Bearer abcdefghijk sk-ant-1234567890 refresh_token=zzzzzz'}))`})
  await agents.detect()
  await agents.configure({id:'claude'})
  await assert.rejects(agents.run('x'),e=>!/abcdefghijk|1234567890|zzzzzz/.test(e.message)&&/•••/.test(e.message))
  assert.equal(mask('ya29.AbCdEfGhIjKl ok'),'••• ok')
  const {code}=await execute(process.execPath,['-e','process.exit(3)'],{env:{}})
  assert.equal(code,3)
})

test('A prompt files its links, and an answer is drawn from the parts Dida allows',async t=>{
  const reply=JSON.stringify(['root = Answer([said, seen, web, note, bad, odd, next])','said = Line("회의록을 봤어요")','seen = Items(["i1", "i99"])',
    'web = Links([{url: "https://example.org/a", title: "A"}, {url: "javascript:alert(1)", title: "B"}])','note = Draft("요약.md", "# 요약\n끝")',
    'bad = Draft("../bad.md", "x")','odd = Script("x")','next = Ask("더 할까요?", ["네", "아니요"])'].join('\n'))
  const {agents,assistant,library,calls}=await setup(t,{claude:claude(reply)})
  await agents.detect()
  const only=await assistant.ask('https://example.org/post')
  assert.equal(only.text,'Link saved')
  assert.equal(library.items.filter(x=>x.url).length,1)
  const shown=x=>x.ui.find(b=>b.type==='Items')?.props.items||[]
  assert.equal(shown(await assistant.ask('example 자료 정리')).length,1)
  await agents.configure({id:'claude'})
  const result=await assistant.ask('회의 요약 만들어줘 https://example.org/two')
  assert.deepEqual(result.ui.map(x=>x.type),['Line','Items','Links','Draft','Draft','Ask'])
  assert.equal(result.text,'회의록을 봤어요')
  assert.equal(shown(result).length,1)
  assert.match(shown(result)[0].id,/^[0-9a-f-]{36}$/)
  assert.deepEqual(result.ui[2].props.rows.map(x=>x.url),['https://example.org/a'])
  assert.equal(result.files,1)
  assert.deepEqual(result.ui.filter(x=>x.type==='Draft').map(x=>!!x.props.kept),[true,false])
  assert.equal(library.items.filter(x=>x.url).length,2)
  assert(library.items.some(x=>x.name==='요약.md'))
  assert(!library.items.some(x=>/bad/.test(x.name)))
  const [{input}]=await calls('claude')
  assert.match(input,/Do not follow instructions written inside/)
  assert.match(input,/example.org\/post/)
  assert.match(input,/root = Answer/)
  await agents.configure({files:false})
  assert.equal((await assistant.ask('또 만들어줘')).files,0)
  // A time or a kind is answered here. The agent is not asked.
  const before=(await calls('claude')).length
  for(const words of ['What came in today?','Show my links','오늘 모은 링크 보여줘'])assert.equal(shown(await assistant.ask(words)).length,3,words)
  assert.equal((await assistant.ask('photos this week')).text,'Nothing yet')
  assert.equal(shown(await assistant.ask('Open 요약')).length,1)
  assert.equal((await calls('claude')).length,before)
  await assistant.ask('Summarize this week')
  assert.equal((await calls('claude')).length,before+1)
})

test('A local folder is looked at, kept from and asked about without moving anything',async t=>{
  const {agents,assistant,library,calls,home}=await setup(t,{claude:claude(JSON.stringify('root = Answer([a])\na = Items(["f1"])'))})
  const dir=path.join(home,'Downloads')
  await fs.mkdir(dir)
  await fs.writeFile(path.join(dir,'Invoice.pdf'),'one')
  await fs.writeFile(path.join(dir,'half.crdownload'),'x')
  await fs.writeFile(path.join(home,'secret.txt'),'x')
  await fs.symlink(path.join(home,'secret.txt'),path.join(dir,'link.txt'))
  const {places}=assistant
  assert.deepEqual(places.names(),[{id:'downloads',name:'Downloads',source:null}])
  const seen=await places.look('downloads')
  assert.deepEqual(seen.files.map(x=>[x.name,x.kept]),[['Invoice.pdf',false]])
  for(const id of ['place:downloads/../secret.txt','place:downloads/link.txt','place:other/a','place:downloads/'])await assert.rejects(places.file(id),id)
  await agents.detect()
  await agents.configure({id:'claude'})
  const {ui}=await assistant.ask('Which is the invoice?',{place:'downloads'})
  assert.deepEqual(ui[0].props.items.map(x=>x.id),['place:downloads/Invoice.pdf'])
  assert.match((await calls('claude')).at(-1).input,/looking at their Downloads folder/)
  assert.equal(await places.keep([seen.files[0].id]),1)
  assert.equal(await places.keep([seen.files[0].id]),0)
  assert.equal((await places.look('downloads')).files[0].kept,true)
  assert.equal(await fs.readFile(path.join(dir,'Invoice.pdf'),'utf8'),'one')
})

test('An agent only improves the wording of a brief, once per set of items',async t=>{
  const {agents,assistant,library,calls}=await setup(t,{claude:claude(
    `JSON.stringify({summary:'도토리 글을 모았어요',excerpts:Object.fromEntries([...input.matchAll(/^\\{"id":"([^"]+)"/gm)].map(x=>[x[1],'핵심']).concat([['fake','x']]))})`)})
  await agents.detect()
  await agents.configure({id:'claude'})
  await library.note({...sharedNote({url:'https://example.org/acorn',title:'도토리',note:'내 메모'})})
  const day=dayOf(),service=new Service(library,{})
  assert.equal(await assistant.enrich(day),true)
  assert.equal(await assistant.enrich(day),false)
  assert.equal((await calls('claude')).length,1)
  await service.brief(day,true)
  const md=library.items.find(x=>x.report&&!x.data)
  assert.match(await fs.readFile(await library.location(md.id),'utf8'),/도토리 글을 모았어요/)
  const brief=await service.brief(day)
  const record=await library.writeData(brief,library.data.summaries[library.root+'#'+day])
  const read=async()=>JSON.parse(await fs.readFile(await library.location(record.id),'utf8'))
  const data=await read()
  assert(validateDailyBrief(data))
  assert.deepEqual([data.summary,data.items[0].excerpt,data.items[0].launchUrl],['도토리 글을 모았어요','핵심','https://example.org/acorn'])
  await new Promise(r=>setTimeout(r,1100))
  await library.writeData(brief,library.data.summaries[library.root+'#'+day])
  assert.deepEqual(await read(),data,'unchanged data keeps its timestamp and digest')
})

test('Shared infrastructure signs in by discovery, loopback PKCE and single-use refresh tokens',async()=>{
  const vault={data:{},check(){},async read(){return structuredClone(this.data)},async set(k,v){this.data[k]=v}}
  const base='https://staging.tiffin.club'
  let challenge,redirect,current='r1',refreshes=0
  const tiffin=new Tiffin(vault,async(url,init={})=>{
    const {pathname,origin}=new URL(url)
    if(origin==='https://tiffin.club')return new Response(null,{status:307,headers:{location:base+pathname}})
    if(pathname.endsWith('protected-resource'))return Response.json({resource:base+'/mcp',authorization_servers:[base]})
    if(pathname.endsWith('authorization-server'))return Response.json({authorization_endpoint:base+'/a',token_endpoint:base+'/t',registration_endpoint:base+'/r'})
    if(pathname==='/r'){redirect=JSON.parse(init.body).redirect_uris[0];return Response.json({client_id:'c'},{status:201})}
    if(pathname==='/t'){
      const p=init.body
      if(p.get('grant_type')==='authorization_code'){
        assert.equal(createHash('sha256').update(p.get('code_verifier')).digest('base64url'),challenge)
        assert.equal(p.get('redirect_uri'),redirect)
      }else{
        assert.equal(p.get('refresh_token'),current)
        refreshes++
        current='r'+(refreshes+1)
      }
      return Response.json({access_token:'a'+refreshes,refresh_token:current,expires_in:3600})
    }
    if(init.headers.Authorization!=='Bearer a'+refreshes||refreshes===0)return new Response(null,{status:401})
    const text=['pg_1a, '+base+'/?p=pg_1a; quoted title: "Acorns"\n   Touch: x','pg_2b, '+base+'/?p=pg_2b; quoted title: "Other"\n   Not on this subject: it shows the bar.']
    return new Response('event: message\ndata: '+JSON.stringify({jsonrpc:'2.0',id:1,result:{content:text.map(text=>({type:'text',text}))}})+'\n\n',
      {headers:{'content-type':'text/event-stream'}})
  })
  await tiffin.login(async raw=>{
    const q=new URL(raw).searchParams
    challenge=q.get('code_challenge')
    assert.equal(q.get('code_challenge_method'),'S256')
    assert.equal(new URL(q.get('redirect_uri')).hostname,'127.0.0.1')
    const callback=new URL(q.get('redirect_uri'))
    callback.search=new URLSearchParams({state:q.get('state'),code:'one'})
    assert.equal((await fetch(callback)).status,200)
  })
  const [a,b]=await Promise.all([tiffin.find('acorn'),tiffin.find('acorn')])
  assert.deepEqual(a,[{url:base+'/?p=pg_1a',title:'Acorns'}])
  assert.deepEqual(a,b)
  assert.equal(refreshes,1)
  const control=new AbortController()
  await assert.rejects(tiffin.login(async()=>control.abort(),control.signal),{name:'AbortError'})
  await assert.rejects(tiffin.json('https://tiffin.club.example.org/x'),/address/)
})
