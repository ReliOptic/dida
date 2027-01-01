import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Exercise the portable UI at the desktop panel's real size. Stub only IPC:
// no sign-in or access to the machine's login items is needed.
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-webgl']})
try{
  await mkdir('test-results',{recursive:true})
  const page=await browser.newPage({viewport:{width:594,height:462},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(5000)
  await page.addInitScript(()=>{
    const status={id:'library',label:'이 Mac',items:[],sources:[],options:{at:'22:00',notify:true,daily:false}}
    localStorage.setItem('dida-preferences',JSON.stringify({frequency:'often',auto:true,track:false}))
    let login=false
    window.mac={
      command:async(name,args)=>{
        if(name==='launchAtLogin'){
          if(args?.enabled!==undefined)login=args.enabled
          return {available:true,enabled:login}
        }
        if(name==='options')Object.assign(status.options,args)
        if(name==='sync')status.cloud.error=''
        if(name==='google')return null
        return structuredClone(status)
      },
      widget(){},onError(){},onBrief(){},onFound(){},onNearby(){},
      onPosition(f){f({left:true,x:356,y:224})},
      onUpdate(f){window.refresh=patch=>f(structuredClone(Object.assign(status,patch)))}
    }
  })
  await page.route('**/*',route=>route.request().url()==='http://localhost/dida'?
    route.fulfill({path:resolve('release/Dida-6.html'),contentType:'text/html'}):route.abort())
  await page.goto('http://localhost/dida')
  const ready=()=>page.waitForSelector('#stage:not([data-busy])')
  const click=async id=>{await page.click('#'+id);await ready()}
  const refresh=patch=>page.evaluate(value=>window.refresh(value),patch)
  const escape=()=>page.keyboard.press('Escape')
  const check=async (screen,count)=>{
    const metrics=await page.locator('#box').evaluate(el=>({
      buttons:[...el.querySelectorAll('button')].filter(b=>b.getClientRects().length).map(b=>b.id||b.textContent),
      overflow:[el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]
    }))
    assert.deepEqual(metrics.overflow,[0,0],screen+' should fit')
    if(count)assert.equal(metrics.buttons.length,count,screen+': '+metrics.buttons)
    await page.mouse.move(4,2)
    await page.screenshot({path:'test-results/ui-'+screen+'.png',omitBackground:true})
  }
  await ready()
  await click('squirrel')
  await check('home',5)
  await click('more')
  assert(await page.isHidden('#sort'))
  await check('actions')
  await page.keyboard.press('ArrowDown')
  assert(await page.locator('#folder').evaluate(el=>el===document.activeElement))
  await escape()
  assert(await page.locator('#more').evaluate(el=>el===document.activeElement))
  await click('more')
  await click('settings')
  assert(await page.isHidden('#actions'))
  await check('settings',7)
  await click('launchAtLogin')
  assert(await page.isChecked('#launchAtLogin'))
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
  await click('googleLogin')
  await check('login')
  await click('oauthFile')
  assert(await page.isVisible('#oauthSetup'))
  await escape()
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
  await click('more')
  await click('folder')
  await page.fill('#name','입력 중')
  const items=Array.from({length:18},(_,i)=>({name:'정리할 파일 '+i+'.pdf',parent:'',id:String(i),digest:'test',syncedDigest:'test'}))
  await refresh({items})
  assert.equal(await page.inputValue('#name'),'입력 중')
  await escape()
  await check('files')
  await click('more')
  await check('file-actions')
  assert(await page.isVisible('#sort'))
  await escape()
  await click('settings')
  await click('prefsStorage')
  await click('chooseFolder')
  await click('include')
  await refresh({})
  assert(await page.isChecked('#include'))
  await escape()
  const cloud={email:'user@example.com',rootId:'root',error:''}
  await refresh({external:true,label:'Google Drive / Dida',cloud,options:{daily:true,at:'22:00',notify:true}})
  assert(await page.isHidden('#filing'))
  assert(await page.isHidden('#googleLogin'))
  assert(await page.isHidden('#syncDrive'))
  await check('connected')
  await click('manage')
  await click('reconnect')
  await escape()
  assert(await page.isVisible('#account'))
  await escape()
  await refresh({cloud:{...cloud,error:'전송이 중단되었어요.'}})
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
  console.log('Panel fits, 5 home and 7 settings buttons, keyboard, previous preferences, live updates and Drive states passed')
}finally{await browser.close()}
