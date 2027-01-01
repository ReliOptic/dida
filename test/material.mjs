import {_electron as electron} from 'playwright'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'

// No screen recording or user credentials. Ask the bridge which AppKit view
// actually attached to the live window and verify teardown at the idle size.
const dir=await mkdtemp(join(tmpdir(),'dida-material-'))
const packaged=process.env.DIDA_BUNDLE
const mac=process.platform==='darwin'
const expected=mac&&parseInt(execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'}))>=26?'glass':'vibrancy'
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
  await page.waitForSelector('#stage:not([data-busy])')
  await page.waitForTimeout(400)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await app.evaluate(({ipcMain})=>{
    globalThis.panelEvents=[]
    ipcMain.on('widget',(_,cmd,data)=>{
      if(cmd==='surface')globalThis.panelEvents.push(data)
    })
  })
  // Hosted Mac images can run with Reduce Transparency on. Check both
  // branches through Chromium's media emulator without changing OS settings.
  const session=await page.context().newCDPSession(page)
  const transparency=async value=>{
    await session.send('Emulation.setEmulatedMedia',{features:[
      {name:'prefers-reduced-transparency',value},
      {name:'prefers-contrast',value:'no-preference'}
    ]})
    await page.waitForFunction(v=>matchMedia('(prefers-reduced-transparency: '+v+')').matches,value)
  }
  await transparency('no-preference')
  const check=async id=>{
    await page.locator('#'+id).click()
    await page.waitForFunction(()=>innerWidth>500)
    await page.waitForTimeout(360)
    const bounds=await page.locator('#box').evaluate(el=>{
      const r=el.getBoundingClientRect()
      return [r.x,r.y,r.width,r.height,parseFloat(getComputedStyle(el).borderRadius)].map(Math.round)
    })
    const native=await app.evaluate(({app,BrowserWindow})=>{
      const win=BrowserWindow.getAllWindows()[0]
      return {packaged:app.isPackaged,content:win.getContentSize(),events:globalThis.panelEvents}
    })
    const received=native.events.at(-1)
    const result=await page.evaluate(()=>({
      mode:document.body.dataset.material||'CSS',
      opaque:matchMedia('(prefers-reduced-transparency: reduce)').matches,
      contrast:matchMedia('(prefers-contrast: more)').matches
    }))
    console.log(id,bounds,native,result)
    if(mac)assert.equal(result.mode,expected)
    assert.deepEqual(received,bounds)
    return bounds
  }
  const home=await check('squirrel')
  await transparency('reduce')
  if(mac)await page.waitForFunction(()=>document.body.dataset.material==='off')
  assert.equal(await page.locator('#box').evaluate(el=>getComputedStyle(el).backdropFilter),'none')
  await transparency('no-preference')
  if(mac)await page.waitForFunction(mode=>document.body.dataset.material===mode,expected)
  const prefs=await check('settings')
  assert.notEqual(home[3],prefs[3])
  await check('prefsStorage')
  await page.click('#close')
  await page.waitForFunction(()=>innerWidth===238)
  if(mac)await page.waitForFunction(()=>document.body.dataset.material==='off')
  await app.evaluate(({BrowserWindow,screen})=>{
    const {x,y}=screen.getPrimaryDisplay().workArea
    BrowserWindow.getAllWindows()[0].setPosition(x+18,y+20)
  })
  await page.waitForTimeout(300)
  const other=await check('squirrel')
  assert(other[0]>home[0]&&other[1]>=8)
  await session.detach()
  const exited=app.waitForEvent('close',{timeout:10000})
  await page.click('#quit').catch(e=>{if(!page.isClosed())throw e})
  await exited
  assert.deepEqual(errors,[])
  console.log('Verified panel bounds, material, repositioning, closure and header exit')
}finally{
  if(!closed)await app.close()
  await rm(dir,{recursive:true,force:true})
}
