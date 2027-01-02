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
      overflow:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]
    }))
    assert.deepEqual(metrics.overflow,[0,0],screen+' should fit')
    assert(metrics.primary.length<=1,screen+': '+metrics.primary)
    await page.mouse.move(4,2)
    await page.screenshot({path:'test-results/ui-'+screen+'.png',omitBackground:true})
  }
  await ready()
  await click('squirrel')
  await check('home')
  const invalid=await page.evaluate(()=>[...document.querySelectorAll('svg.icon')].filter(svg=>{
    if(svg.getAttribute('viewBox')!=='0 0 24 24')return true
    if(svg.classList.contains('icon-drive'))return false
    const style=getComputedStyle(svg)
    return parseFloat(style.strokeWidth)!==1.75||style.strokeLinecap!=='round'||style.strokeLinejoin!=='round'
  }).map(svg=>svg.getAttribute('class')))
  assert.deepEqual(invalid,[])
  assert.equal(await page.textContent('#todaySummary'),'Nothing yet')
  // Force an overlap in the hit test. The silhouette must win even if
  // Chromium dispatches dragover to the foreground inbox.
  const priority=await page.evaluate(()=>{
    const pet=document.querySelector('#squirrel'),inbox=document.querySelector('#inbox')
    const b=pet.getBoundingClientRect(),dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File(['test'],'test.pdf'))
    inbox.dispatchEvent(new DragEvent('dragover',{bubbles:true,cancelable:true,dataTransfer,
      clientX:b.left+b.width*.41,clientY:b.top+b.height*.45}))
    const flags=[pet,inbox].map(el=>el.hasAttribute('data-receiving'))
    window.dispatchEvent(new Event('dragend'))
    return flags
  })
  assert.deepEqual(priority,[true,false])
  for(const id of ['add','more','readBrief','week','quickDrive'])assert(await page.isVisible('#'+id),id+' should be on the board')
  assert(await page.isHidden('#sort'))
  for(const [opener,rows] of [['add',['pick','oneLink','folder']],['more',['reveal','quickSources','settings','close','quit']]]){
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
  await click('quickDrive')
  // One click signs in through the browser. Nothing else to fill in, and the
  // rest of the panel stays usable. A second click cancels.
  assert(await page.isVisible('#home'))
  assert(await page.locator('#quickDrive').evaluate(el=>el.classList.contains('waiting')))
  await click('quickDrive')
  await page.waitForSelector('#quickDrive:not(.waiting)')
  assert.equal(await page.locator('input[type=file]').count(),1)
  await click('quickSources')
  assert(await page.isVisible('#sourceForm'))
  await escape()
  await click('oneLink')
  assert(await page.isVisible('#url'))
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
  await click('openAgents')
  await page.waitForFunction(()=>document.querySelectorAll('#agentRows button').length===5)
  await check('agents')
  await page.click('[data-agent=claude]')
  await page.waitForSelector('[data-agent=claude][aria-checked=true]')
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
  assert(await page.isHidden('#connections'))
  await check('collect')
  await page.selectOption('#sourceKind','Notion')
  await page.fill('#sourceUrl','https://www.notion.so/example')
  await page.fill('#sourceToken','in-progress')
  await refresh({})
  assert.equal(await page.inputValue('#sourceToken'),'in-progress')
  await escape()
  assert.equal(await page.inputValue('#sourceToken'),'')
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
  await page.click('#promptToggle')
  // The conversation unfolds beside Dida and streams there.
  const say=async words=>{
    await page.fill('#promptText',words)
    await page.keyboard.press('Enter')
  }
  const said=()=>page.locator('.turn:last-child .said').textContent()
  await say('Summarize the meeting')
  await page.waitForSelector('#answer:not([hidden])')
  assert.equal(await page.inputValue('#promptText'),'')
  assert.equal(await page.getAttribute('#promptSend','aria-label'),'Stop')
  await check('talk-thinking')
  await page.evaluate(()=>window.part({id:1,raw:'Which mee'}))
  assert.equal(await said(),'Which mee')
  await page.evaluate(()=>window.part({id:1,raw:'Which meeting?\n```choices\n- Mon'}))
  assert.equal(await said(),'Which meeting?')
  await page.evaluate(()=>window.answer1({text:'Which meeting?',choices:['Monday, beta plan','Thursday, icons','Both'],links:[],entries:[],files:0}))
  await page.waitForSelector('.choices')
  await check('talk-choices')
  // One click answers it. The choices leave with the turn they belong to.
  await page.click('.choices button')
  assert.equal(await page.evaluate(()=>window.asked.at(-1).text),'Monday, beta plan')
  assert.equal(await page.locator('.choices').count(),0)
  await page.evaluate(()=>window.part({id:2,raw:'The beta opens January 20.'}))
  // Words typed while it answers send at once. What was written stays.
  await page.fill('#promptText','Who owns icons?')
  assert.equal(await page.getAttribute('#promptSend','aria-label'),'Send')
  await page.keyboard.press('Enter')
  await page.evaluate(()=>window.answer2(null))
  await page.waitForSelector('.turn:nth-child(2).stopped')
  await page.evaluate(()=>window.answer3({text:'The design team owns them. Signing is still open.',choices:[],
    links:[{url:'https://example.org/',title:'example.org'}],entries:[{id:'1',name:'Meeting notes.txt'}],files:0}))
  await page.click('.turn:last-child .bar .file')
  await page.waitForSelector('.peek pre')
  await check('talk-result')
  // Something else comes up. The answer waits behind a mark on the one line.
  await say('And the budget?')
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  assert(await page.isHidden('#box'))
  await page.evaluate(()=>window.answer4({text:'No budget in your notes.',choices:[],links:[],entries:[],files:0}))
  await page.waitForSelector('#prompt[data-news]')
  assert.equal(await page.textContent('#notice'),'No budget in your notes.')
  await page.screenshot({path:'test-results/ui-talk-news.png',omitBackground:true})
  await page.click('#promptToggle')
  await page.click('#promptToggle')
  assert(await page.isVisible('#answer'))
  assert.equal(await page.locator('#prompt[data-news]').count(),0)
  await say('Once more')
  await page.evaluate(()=>window.answer5({error:'Claude took too long. Try again.'}))
  await page.click('.failed .file')
  await page.evaluate(()=>window.answer6({text:'Done.',choices:[],links:[],entries:[],files:0}))
  await page.waitForFunction(()=>document.querySelector('.turn:last-child .said').textContent==='Done.')
  assert.equal(await page.locator('.turn.failed').count(),0)
  await page.click('#endTalk')
  assert(await page.isHidden('#box'))
  assert(await page.isHidden('#promptText'))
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
  assert(await page.isHidden('#location'))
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
