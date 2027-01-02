import {press} from './menu.mjs'
import {_electron as electron} from 'playwright'
import assert from 'node:assert/strict'
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {petBase,panelBase,appearance} from '../app/layout.js'

// Isolated profile and no user files. The AppKit bridge checks its own frame
// and alpha. PNGs capture the renderer with a transparent desktop.
const dir=await mkdtemp(join(tmpdir(),'dida-material-'))
const packaged=process.env.DIDA_BUNDLE
const mac=process.platform==='darwin'
const version=mac?parseInt(execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'})):0
const expected=mac?(version>=26?'glass':'vibrancy'):'CSS'
const folder=join('test-results','appkit',(mac?'macOS-'+version:'linux')+(packaged?'-bundle':''))
await mkdir(folder,{recursive:true})
const defaults=appearance()
const custom=appearance({petScale:1.3,panelScale:.9,panelOpacity:.4})
const errors=[]
async function launch(restart=false){
  const app=await electron.launch({
    executablePath:packaged||process.env.ELECTRON_BIN,
    args:['--user-data-dir='+dir,...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--screen-info={1440x900}','--disable-gpu']:[]),...(packaged?[]:['.'])]
  })
  app.on('console',m=>{if(['warning','error'].includes(m.type()))console.log('Main:',m.text())})
  let closed=false
  app.once('close',()=>{closed=true})
  try{
    const page=await app.firstWindow()
    page.setDefaultTimeout(15000)
    page.on('pageerror',e=>errors.push(e.message))
    const waitIdle=async prefs=>{
      const size=Math.round(petBase*prefs.petScale)
      await page.waitForFunction(s=>innerWidth===s&&document.querySelector('#squirrel').offsetWidth===s,size)
      if(mac&&!restart)await page.waitForFunction(()=>document.body.dataset.material==='off')
    }
    await page.waitForSelector('#stage:not([data-busy])')
    await page.waitForTimeout(450)
    await app.evaluate(({ipcMain})=>{
      globalThis.surfaces=[]
      ipcMain.on('widget',(_,cmd,data)=>{
        if(cmd==='surface')globalThis.surfaces.push(data)
      })
    })
    const session=await page.context().newCDPSession(page)
    await session.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}})
    async function media(scheme='light',value='no-preference'){
      await session.send('Emulation.setEmulatedMedia',{features:[
        {name:'prefers-reduced-transparency',value},
        {name:'prefers-color-scheme',value:scheme},
        {name:'prefers-contrast',value:'no-preference'}
      ]})
      await page.waitForFunction(([s,v])=>matchMedia('(prefers-reduced-transparency: '+v+')').matches&&
        matchMedia('(prefers-color-scheme: '+s+')').matches,[scheme,value])
    }
    await media()
    const click=id=>press(page,id)
    async function check(label,prefs=defaults){
      const pet=Math.round(petBase*prefs.petScale),width=panelBase*prefs.panelScale
      await page.waitForFunction(([s,w])=>{
        const b=document.querySelector('#box').getBoundingClientRect()
        return innerWidth>s&&document.querySelector('#squirrel').offsetWidth===s&&Math.abs(b.width-w)<1
      },[pet,width])
      await page.waitForTimeout(330)
      const ui=await page.evaluate(()=>{
        const box=document.querySelector('#box'),actor=document.querySelector('#squirrel')
        const b=box.getBoundingClientRect(),p=actor.getBoundingClientRect()
        const tip=document.querySelector('.tail').getBoundingClientRect()
        const prompt=document.querySelector('#prompt'),bar=prompt.getBoundingClientRect()
        const separate=bar.left>=b.right||bar.right<=b.left||bar.top>=b.bottom||bar.bottom<=b.top
        const menu=getComputedStyle(box.parentElement)
        const r=parseFloat(getComputedStyle(box).borderRadius)*Number(menu.zoom)
        return {
          mode:document.body.dataset.material||'CSS',
          bounds:[...[b.x,b.y,b.width,b.height,r].map(Math.round),Number(menu.opacity)],
          petOpacity:Number(getComputedStyle(actor).opacity),
          size:[innerWidth,innerHeight],right:b.left>p.left,
          tipDelta:tip.top+tip.height/2-(p.top+p.height*.43),
          promptFits:separate&&bar.top>=p.bottom&&bar.left>=p.left&&bar.right<=p.right&&
            bar.bottom<=innerHeight&&prompt.scrollWidth<=prompt.clientWidth,
          fits:p.left>=0&&p.top>=0&&p.right<=innerWidth&&p.bottom<=innerHeight&&
            b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight,
          overflow:box.scrollWidth-box.clientWidth
        }
      })
      const native=await app.evaluate(({app,BrowserWindow,screen})=>{
        const win=BrowserWindow.getAllWindows()[0]
        const b=win.getBounds(),a=screen.getDisplayMatching(b).workArea
        return {packaged:app.isPackaged,content:win.getContentSize(),received:globalThis.surfaces.at(-1),
          fits:b.x>=a.x&&b.y>=a.y&&b.x+b.width<=a.x+a.width&&b.y+b.height<=a.y+a.height}
      })
      console.log(label,ui.mode,ui.bounds,'tip error',ui.tipDelta.toFixed(2),'pt',ui.right?'right':'left')
      assert.equal(ui.mode,expected)
      assert.equal(native.packaged,!!packaged)
      assert.equal(ui.overflow,0)
      assert.deepEqual(ui.size,native.content)
      assert.deepEqual(native.received,ui.bounds)
      assert.equal(ui.bounds[5],prefs.panelOpacity)
      assert.equal(ui.petOpacity,prefs.petOpacity)
      assert(ui.promptFits&&ui.fits&&native.fits,JSON.stringify({ui,native}))
      assert(Math.abs(ui.tipDelta)<1.1)
      return ui
    }
    async function captures(screen){
      const [width,height]=await page.evaluate(()=>[innerWidth,innerHeight])
      await page.mouse.move(2,2)
      for(const scheme of ['light','dark']){
        await media(scheme)
        for(const dpr of [1,2]){
          await session.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:dpr,mobile:false})
          await page.waitForTimeout(240)
          const path=join(folder,screen+'-'+scheme+'-'+dpr+'x.png')
          const {data}=await session.send('Page.captureScreenshot',{format:'png',fromSurface:true})
          const png=Buffer.from(data,'base64')
          await writeFile(path,png)
          console.log(path,await page.evaluate(()=>devicePixelRatio),png.readUInt32BE(16),png.readUInt32BE(20))
          assert.deepEqual([png.readUInt32BE(16),png.readUInt32BE(20)],[width*dpr,height*dpr])
        }
      }
      await session.send('Emulation.clearDeviceMetricsOverride')
      await media()
    }
    const sliders=async settings=>{
      for(const [id,v] of Object.entries(settings))await page.locator('#'+id).fill(String(v))
    }
    if(restart){
      await waitIdle(custom)
      await click('squirrel')
      await check('relaunch',custom)
      await click('settings')
      await click('openAppearance')
      for(const [key,v] of Object.entries(custom))assert.equal(Number(await page.inputValue('#'+key)),v)
      await click('resetAppearance')
      await check('reset',defaults)
      assert.deepEqual(appearance(await page.evaluate(()=>JSON.parse(localStorage.getItem('dida-preferences')))),defaults)
      const exited=app.waitForEvent('close',{timeout:10000})
      await click('quit').catch(e=>{if(!page.isClosed())throw e})
      await exited
      return
    }
    const idleHeight=await page.evaluate(()=>innerHeight)
    await click('promptToggle')
    await page.waitForFunction(h=>innerHeight>h,idleHeight)
    const field=page.locator('#promptText')
    assert(await field.evaluate(el=>el===document.activeElement))
    await field.fill('  ')
    assert(await page.isDisabled('#promptSend'))
    await field.fill('What did I save today?')
    await field.press('Enter')
    await page.waitForSelector('#notice:visible')
    // With no agent connected, Dida answers from its own archive.
    await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('Nothing matched'))
    assert.equal(await field.inputValue(),'')
    await field.fill('What did I save today?')
    assert(await page.isHidden('#box'))
    await field.press('Escape')
    await page.waitForFunction(h=>innerHeight===h,idleHeight)
    await click('squirrel')
    const home=await check('home')
    assert.equal(home.right,false)
    await captures('home')
    await click('promptToggle')
    assert.equal(await field.inputValue(),'What did I save today?')
    const expanded=await check('prompt + menu')
    assert.deepEqual(expanded.bounds,home.bounds)
    await captures('prompt')
    await field.press('Escape')
    assert(await page.isVisible('#box'))
    await check('collapsed prompt')
    await media('light','reduce')
    if(mac)await page.waitForFunction(()=>document.body.dataset.material==='off')
    assert.equal(await page.locator('#box').evaluate(el=>getComputedStyle(el).backdropFilter),'none')
    await media()
    if(mac)await page.waitForFunction(mode=>document.body.dataset.material===mode,expected)
    await click('settings')
    const prefs=await check('preferences')
    assert.notEqual(home.bounds[3],prefs.bounds[3])
    await click('prefsStorage')
    await check('storage')
    await click('back')
    await click('openAppearance')
    await check('sliders')
    await captures('controls')
    // Press and move the real thumb. Read the DOM during capture, before
    // pointerup, to ensure the preview is not deferred until change/blur.
    const opacity=await page.locator('#panelOpacity').boundingBox()
    await page.mouse.move(opacity.x+opacity.width-8,opacity.y+opacity.height/2)
    await page.mouse.down()
    await page.mouse.move(opacity.x+8,opacity.y+opacity.height/2,{steps:6})
    await check('opacity while dragging',{...defaults,panelOpacity:.25})
    await page.mouse.up()
    await click('resetAppearance')
    await page.locator('#petOpacity').press('ArrowLeft')
    await check('pet opacity only',{...defaults,petOpacity:.95})
    const biggest={petScale:1.50,petOpacity:.5,panelScale:1.25,panelOpacity:1}
    const smallest={petScale:.65,petOpacity:1,panelScale:.8,panelOpacity:.25}
    await click('promptToggle')
    for(const preset of [biggest,smallest,custom]){
      await sliders(preset)
      await check('Dock edge',preset)
    }
    await click('promptToggle')
    await check('independent',custom)
    await captures('independent')
    await click('close')
    await waitIdle(custom)
    await app.evaluate(({BrowserWindow,screen})=>{
      const {x,y}=screen.getPrimaryDisplay().workArea
      BrowserWindow.getAllWindows()[0].setPosition(x,y)
    })
    await page.waitForTimeout(300)
    await click('squirrel')
    const other=await check('left edge',custom)
    assert(other.right)
    await click('settings')
    await click('openAppearance')
    await click('promptToggle')
    await sliders({...biggest,panelScale:.8})
    await check('top edge',{...biggest,panelScale:.8})
    await sliders(custom)
    await check('restore custom',custom)
    // A find unfolds the conversation, inside the same native surface.
    await field.fill('https://example.org/acorns acorns')
    await field.press('Enter')
    await page.waitForSelector('.turn .result')
    await check('conversation',custom)
    await captures('conversation')
    await page.click('.turn .bar .file')
    await page.waitForSelector('.peek pre')
    await check('opened result',custom)
    await click('endTalk')
    await waitIdle(custom)
    assert.equal(await page.locator('.turn').count(),0)
    await session.detach()
  }finally{
    if(!closed)await app.close()
  }
}
try{
  await launch()
  await launch(true)
  assert.deepEqual(errors,[])
  console.log('Verified live bounds, material, opacity, anchoring, restart, reset and quit')
}finally{await rm(dir,{recursive:true,force:true})}
