import {press} from './menu.mjs'
import {layout,petBase,headroom,panelBase} from '../app/layout.js'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Exercise the portable UI at the desktop panel's real size. Stub only IPC:
// no sign-in or access to the machine's login items is needed.
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-webgl']})
try{
  await mkdir('test-results',{recursive:true})
  const pos=layout({x:0,y:0,width:1440,height:900},{x:1024,y:460,width:petBase,height:petBase+headroom},{},true)
  const page=await browser.newPage({viewport:{width:pos.bounds.width,height:pos.bounds.height},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.addInitScript(position=>{
    const status={id:'library',label:'This Mac',items:[],sources:[],options:{at:'22:00',notify:true,daily:false}}
    localStorage.setItem('dida-preferences',JSON.stringify({frequency:'often',auto:true,track:false}))
    let login=false
    const agents={id:'dida',read:true,web:false,files:true,presets:[['dida','Dida','signed-out'],['claude','Claude','ready'],
      ['codex','ChatGPT','signed-out'],['gemini','Gemini','missing'],['grok','Grok','missing']].map(([id,name,state])=>({id,name,state,busy:false}))}
    const nearby=[{id:'downloads',name:'Downloads',source:null}]
    const wait=key=>new Promise(resolve=>{window[key]=resolve})
    window.mac={
      command:async(name,args)=>{
        if(name==='launchAtLogin'){
          if(args?.enabled!==undefined)login=args.enabled
          return {available:true,enabled:login}
        }
        if(name==='options')Object.assign(status.options,args)
        if(name==='sync')status.cloud.error=''
        if(name==='google'){
          window.logins=(window.logins||0)+1
          if(window.logins>1)return window.finishLogin(null)
          return wait('finishLogin')
        }
        if(name==='agentOptions')Object.assign(agents,args)
        if(name==='agentForget')window.forgotten=true
        if(name.startsWith('agent'))return structuredClone(agents)
        if(name==='ask'){(window.asked??=[]).push(args);return wait('answer'+args.id)}
        if(name==='places')return structuredClone(nearby)
        if(name==='look')return {id:args.id,name:'Downloads',count:2,fresh:1,files:['Invoice.pdf','Trip.jpg'].map(name=>({id:'place:downloads/'+name,name,kind:'Documents',local:true,kept:false}))}
        if(name==='watch'){nearby[0].source='w';status.sources.push({id:'w',kind:'Folder',label:'Downloads',mode:'papers',paused:false})}
        if(['keep','keepText','share','watch'].includes(name))(window.given??=[]).push([name,args])
        if(name==='keep')return {...structuredClone(status),added:args.ids.length,skipped:0}
        if(name==='peek')return {text:'# Meeting notes\nThe beta opens January 20.'}
        return structuredClone(status)
      },
      widget(kind,value){if(kind==='surface')window.frameSent=value},onError(){},onAnswer(f){window.part=f},onAgents(){},onBrief(){},onFound(){},onNearby(){},
      onPosition(f){window.reposition=f;f(position)},
      onUpdate(f){window.refresh=patch=>f(structuredClone(Object.assign(status,patch)))}
    }
  },pos)
  await page.route('**/*',route=>route.request().url()==='http://localhost/dida'?
    route.fulfill({path:resolve('release/Dida-6.html'),contentType:'text/html'}):route.abort())
  await page.goto('http://localhost/dida')
  const ready=()=>page.waitForSelector('#stage:not([data-busy])')
  const click=async id=>{await press(page,id);await ready()}
  const refresh=patch=>page.evaluate(value=>window.refresh(value),patch)
  const escape=()=>page.keyboard.press('Escape')
  const check=async screen=>{
    const metrics=await page.locator('#box').evaluate(el=>({
      primary:[...el.querySelectorAll('.solid')].filter(b=>b.getClientRects().length).map(b=>b.id),
      overflow:[el,document.getElementById('views')].map(x=>[x.scrollWidth-x.clientWidth,x.scrollHeight-x.clientHeight]).flat()
    }))
    assert.deepEqual(metrics.overflow,[0,0,0,0],screen+' should fit')
    assert(metrics.primary.length<=1,screen+': '+metrics.primary)
    await page.mouse.move(4,2)
    await page.screenshot({path:'test-results/ui-'+screen+'.png',omitBackground:true})
  }
  await ready()
  await click('squirrel')
  await check('home')
  const invalid=await page.evaluate(()=>[...document.querySelectorAll('svg.icon')].filter(svg=>{
    if(!svg.getClientRects().length)return false
    if(svg.getAttribute('viewBox')!=='0 0 24 24')return true
    if(/icon-(drive|claude|codex|gemini|grok|notion|slack|obsidian)\b/.test(svg.getAttribute('class')))return false
    const style=getComputedStyle(svg)
    return ![1.75,2,3].includes(parseFloat(style.strokeWidth))||style.strokeLinecap!=='round'||style.strokeLinejoin!=='round'
  }).map(svg=>svg.getAttribute('class')))
  assert.deepEqual(invalid,[])
  assert.equal(await page.textContent('#todaySummary'),'Nothing yet')
  // Force an overlap in the hit test. The silhouette must win even if
  // Chromium dispatches dragover to the foreground inbox.
  const priority=await page.evaluate(()=>{
    const pet=document.querySelector('#squirrel'),inbox=document.querySelector('#views')
    const b=pet.getBoundingClientRect(),dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File(['test'],'test.pdf'))
    inbox.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer,
      clientX:b.left+b.width*.41,clientY:b.top+b.height*.45}))
    const flags=[pet,inbox].map(el=>el.hasAttribute('data-receiving'))
    window.dispatchEvent(new Event('dragend'))
    return flags
  })
  assert.deepEqual(priority,[true,false])
  for(const id of ['sync','add','more','readBrief','week','composer'])assert(await page.isVisible('#'+id),id+' should be on the board')
  assert(await page.isHidden('#sort'))
  for(const [opener,rows] of [['more',['reveal','folder','quickSources','settings','close','quit']]]){
    await page.click('#'+opener)
    for(const id of rows)assert(await page.isVisible('#'+id),id+' should be one menu away')
    await check('menu-'+opener)
    await escape()
    assert(await page.isHidden('#'+rows[0]))
    assert(await page.isVisible('#home'))
  }
  await page.click('#week button:first-child')
  assert(await page.isVisible('#brief'))
  await escape()
  const baseline=await page.evaluate(()=>document.getElementById('squirrel').getBoundingClientRect().bottom-document.getElementById('box').getBoundingClientRect().bottom)
  assert(baseline>=0&&baseline<16)
  await page.waitForFunction(width=>window.frameSent?.[2]===width,panelBase)
  // One click signs in through the browser. Nothing else to fill in, and the
  // rest of the panel stays usable. A second click cancels.
  assert.equal(await page.getAttribute('#sync','data-state'),'off')
  await click('sync')
  assert(await page.isVisible('#home'))
  assert(await page.locator('#sync').evaluate(el=>el.classList.contains('waiting')))
  await click('sync')
  await page.waitForSelector('#sync:not(.waiting)')
  assert.equal(await page.locator('input[type=file]').count(),1)
  // One page takes anything. What was given decides how it is kept.
  await click('add')
  await page.waitForSelector('[data-place=downloads]')
  await check('add')
  await page.fill('#url','https://www.notion.so/example for the trip')
  assert.equal(await page.locator('#pasteMark .icon-notion').count(),1)
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.given?.length===1)
  await page.fill('#url','Buy acorns\nbefore Friday')
  await page.keyboard.press('Enter')
  await page.waitForFunction(()=>window.given.length===2)
  // Pasting needs no field at all.
  await page.click('#heading')
  await page.evaluate(()=>{
    const data=new DataTransfer()
    data.setData('text/plain','https://example.org/')
    document.activeElement.dispatchEvent(new ClipboardEvent('paste',{clipboardData:data,bubbles:true,cancelable:true}))
  })
  await page.waitForFunction(()=>window.given.length===3)
  const given=await page.evaluate(()=>window.given)
  assert.deepEqual(given.map(x=>x[0]),['share','keepText','share'])
  assert.deepEqual([given[0][1].url,given[0][1].note],['https://www.notion.so/example','for the trip'])
  // A folder on this Mac: look, keep one, keep what comes next, ask about it.
  await page.click('[data-place=downloads]')
  await page.waitForSelector('#placeFiles .take')
  await check('place')
  await page.click('#placeFiles .take')
  await page.waitForSelector('#placeFiles [data-kept]')
  await click('watchPlace')
  await page.waitForSelector('#placeMode:visible')
  assert.equal(await page.getAttribute('#promptText','placeholder'),'Ask about Downloads')
  await escape()
  await page.waitForSelector('[data-place=downloads][aria-description=On]')
  await refresh({sources:[]})
  await escape()
  assert(await page.locator('#add').evaluate(el=>el===document.activeElement))
  await page.click('#heading')
  await page.emulateMedia({colorScheme:'dark'})
  await check('dark')
  await click('settings')
  await check('settings-dark')
  await page.emulateMedia({colorScheme:'light'})
  await check('settings')
  await click('launchAtLogin')
  assert(await page.isChecked('#launchAtLogin'))
  await page.click('#agentPick [data-agent=claude]')
  await page.waitForSelector('#agentPick [data-agent=claude][aria-pressed=true]')
  // Pressing the one in use puts it down again.
  await page.click('#agentPick [data-agent=claude]')
  await page.waitForSelector('#agentPick [data-agent=claude][aria-pressed=false]')
  await click('openAgents')
  await page.waitForFunction(()=>document.querySelectorAll('#agentRows button').length===4)
  await check('agents')
  await page.click('#agentRows [data-agent=claude]')
  await page.waitForSelector('#agentRows [data-agent=claude][aria-pressed=true]')
  await click('agentWeb')
  assert(await page.isChecked('#agentWeb'))
  await check('agents-connected')
  await escape()
  assert.equal(await page.textContent('#agentName'),'Claude')
  await click('openAppearance')
  await check('appearance')
  assert.equal(await page.locator('#appearance input[type=range]').count(),4)
  await escape()
  await click('openCharacter')
  assert.equal(await page.inputValue('#frequency'),'often')
  assert.equal(await page.isChecked('#track'),false)
  assert.equal(await page.locator('#demo option').count(),5)
  await check('behavior')
  await escape()
  await click('prefsStorage')
  assert.equal(await page.inputValue('#filing'),'category')
  await check('storage')
  for(const mode of ['daily','manual','category']){
    await page.selectOption('#filing',mode)
    await ready()
    await refresh({})
    assert.equal(await page.inputValue('#filing'),mode)
  }
  assert(await page.isVisible('#googleLogin'))
  await escape()
  await click('openSchedule')
  await check('schedule')
  await escape()
  await click('openSources')
  assert(await page.isVisible('#adding'))
  await page.click('#services .spot >> text=Notion')
  assert(await page.isHidden('#slackKind'))
  await check('collect')
  await page.fill('#sourceUrl','https://www.notion.so/example')
  await page.fill('#sourceToken','in-progress')
  await refresh({})
  assert.equal(await page.inputValue('#sourceToken'),'in-progress')
  await escape()
  assert.equal(await page.inputValue('#sourceToken'),'')
  await escape()
  await escape()
  assert(await page.isVisible('#home'))
  await click('folder')
  await page.fill('#name','In progress')
  const items=Array.from({length:18},(_,i)=>({name:'Field notes '+i+'.pdf',parent:'',id:String(i),digest:'test',syncedDigest:'test'}))
  await refresh({items})
  assert.equal(await page.inputValue('#name'),'In progress')
  await escape()
  await check('files')
  assert(await page.isVisible('#sort'))
  await click('settings')
  await click('prefsStorage')
  await click('chooseFolder')
  await click('include')
  await refresh({})
  assert(await page.isChecked('#include'))
  await escape()
  await escape()
  await escape()
  await click('close')
  await page.waitForSelector('#prompt:visible')
  await page.click('#promptToggle')
  // The field is the foot of the bubble. With nothing said yet, it is all of it.
  assert(await page.isVisible('#promptText'))
  assert(await page.isHidden('header'))
  await page.screenshot({path:'test-results/ui-talk-empty.png',omitBackground:true})
  const say=async words=>{
    await page.fill('#promptText',words)
    await page.keyboard.press('Enter')
  }
  const part=(type,props,more={})=>({type,props,key:type,partial:false,...more})
  const stream=(id,...ui)=>page.evaluate(x=>window.part(x),{id,ui})
  const finish=(n,...ui)=>page.evaluate(([n,ui])=>window['answer'+n]({ui,text:'Reply by February 10',files:0}),[n,ui])
  await say('What needs an answer?')
  await page.waitForSelector('#answer:not([hidden])')
  assert.equal(await page.inputValue('#promptText'),'')
  assert.equal(await page.textContent('#heading'),'What needs an answer?')
  assert.equal(await page.getAttribute('#promptSend','aria-label'),'Stop')
  await check('talk-thinking')
  // Parts arrive one by one. What is already there is not drawn again.
  await stream(1,part('Figure',{value:'Febr',label:'Reply by'},{partial:true}))
  assert.equal(await page.textContent('.figure strong'),'Febr')
  const figure=part('Figure',{value:'February 10',label:'Reply by'})
  await stream(1,figure)
  await page.evaluate(()=>{document.querySelector('.figure').same=true})
  const files=part('Items',{items:[{id:'1',name:'Meeting notes.txt',kind:'Documents'}]})
  await stream(1,figure,files,part('Ask',{question:'Which',options:[]}))
  assert(await page.evaluate(()=>document.querySelector('.figure').same))
  assert.equal(await page.locator('.ask').count(),0,'a question waits until it is whole')
  await finish(1,figure,files,part('Ask',{question:'Which tone?',options:['Friendly','Formal']}))
  await page.waitForSelector('.choices')
  await page.click('.turn .thing')
  await page.waitForSelector('.turn .peek .lines')
  await page.screenshot({path:'test-results/ui-talk-peek.png',omitBackground:true})
  await page.click('.turn .thing')
  await check('talk-choices')
  // One click answers it. The choices leave with the turn they belong to.
  await page.click('.choices button')
  assert.equal(await page.evaluate(()=>window.asked.at(-1).text),'Friendly')
  assert.equal(await page.locator('.choices').count(),0)
  await stream(2,part('Line',{text:'The beta opens January 20.'}))
  // Words typed while it answers send at once. What was written stays.
  await page.fill('#promptText','Who owns icons?')
  assert.equal(await page.getAttribute('#promptSend','aria-label'),'Send')
  await page.keyboard.press('Enter')
  await page.evaluate(()=>window.answer2(null))
  await page.waitForSelector('.turn:nth-child(2).stopped .said')
  await finish(3,part('Draft',{name:'Reply.md',body:'Hi Dana',kept:true}),part('Steps',{items:['Send it']}),
    part('Bars',{rows:[{label:'Hotel',value:412,shown:'$412'}]}),part('Days',{rows:[{day:'2027-02-10',text:'Reply'}]}),
    part('Table',{head:['A','B'],rows:[['1','2']]}),part('Links',{rows:[{url:'https://example.org/',title:'Example'}]}))
  await page.waitForSelector('.draft .body')
  assert.equal(await page.locator('.turn:last-child .part').count(),6)
  // A draft can be changed and kept again.
  await page.click('.draft .body')
  await page.keyboard.type('!')
  await page.click('.draft [aria-label=Keep]')
  await page.waitForFunction(()=>window.given.at(-1)[0]==='keepText')
  assert.match((await page.evaluate(()=>window.given.at(-1)[1].body)),/!/)
  await page.screenshot({path:'test-results/ui-talk-parts.png',omitBackground:true})
  // Something else comes up. The answer waits in the line under Dida.
  await say('And the budget?')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert(await page.isHidden('#box'))
  assert.equal(await page.textContent('#promptSaid'),'And the budget?')
  assert(await page.isVisible('#promptStop'))
  await finish(4,figure)
  await page.waitForSelector('#prompt[data-news]')
  assert.equal(await page.textContent('#promptSaid'),'Reply by February 10')
  await page.screenshot({path:'test-results/ui-talk-news.png',omitBackground:true})
  await page.click('#promptToggle')
  assert(await page.isVisible('#answer'))
  assert.equal(await page.locator('#prompt[data-news]').count(),0)
  await say('Once more')
  await page.evaluate(()=>window.answer5({error:'Claude took too long. Try again.'}))
  await page.click('.failed .file')
  await finish(6,part('Line',{text:'Done.'}))
  await page.waitForFunction(()=>document.querySelector('.turn:last-child .said')?.textContent==='Done.')
  assert.equal(await page.locator('.turn.failed').count(),0)
  await page.click('#endTalk')
  assert(await page.isHidden('#box'))
  assert.equal(await page.locator('.turn').count(),0)
  assert(await page.evaluate(()=>window.forgotten))
  await click('squirrel')
  await click('settings')
  await click('prefsStorage')
  const cloud={email:'user@example.com',rootId:'root',error:''}
  await refresh({external:true,label:'Google Drive / Dida',cloud,options:{daily:true,at:'22:00',notify:true}})
  assert(await page.isHidden('#filing'))
  assert(await page.isHidden('#googleLogin'))
  assert(await page.isHidden('#syncDrive'))
  await check('connected')
  await click('manage')
  await page.evaluate(()=>{window.logins=0})
  await click('reconnect')
  assert(await page.isVisible('#account'))
  await click('reconnect')
  await page.waitForSelector('#reconnect:not(.waiting)')
  await escape()
  await refresh({cloud:{...cloud,error:'The upload stopped.'}})
  await escape()
  await escape()
  assert.equal(await page.getAttribute('#sync','data-state'),'error')
  await click('repair')
  assert(await page.isHidden('#repair'))
  await check('retry')
  await click('syncDrive')
  assert(await page.isHidden('#syncDrive'))
  await escape()
  assert(await page.isVisible('#home'))
  assert(await page.isHidden('#repair'))
  await click('close')
  await page.keyboard.press('Control+,')
  assert(await page.isVisible('#preferences'))
  await escape()
  assert(await page.isHidden('#box'))
  assert.deepEqual(errors,[])
  console.log('Single primary action, direct routes, panel fit, keyboard, live updates, preferences and Drive states passed')
}finally{await browser.close()}
