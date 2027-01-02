import {press} from './menu.mjs'
import {_electron as electron} from 'playwright'
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {dayOf,dayPath} from '../app/archive.js'

const out=resolve('test-results')
await mkdir(out,{recursive:true})
const root=await mkdtemp(join(out,'agent-'))
const dir=join(root,'리서치')
const profile=join(root,'profile')
await mkdir(dir)
await writeFile(join(dir,'기존.pdf'),'previous')
const app=await electron.launch({executablePath:process.env.ELECTRON_BIN,
  args:[...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--ozone-override-screen-size=1440,900','--screen-info={1440x900}','--disable-gpu']:[]),'--user-data-dir='+profile,'.']})
try{
  await app.evaluate(({dialog,shell},folder)=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]})
    shell.showItemInFolder=path=>globalThis.revealed=path
  },dir)
  const page=await app.firstWindow()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(12000)
  const snap=async name=>{
    await page.waitForTimeout(360)
    await page.screenshot({path:join(out,'auto-'+name+'.png'),omitBackground:true})
  }
  const ready=()=>page.waitForSelector('#stage:not([data-busy])')
  const click=async id=>{await press(page,id);await ready()}
  await page.waitForTimeout(700)
  await click('squirrel')
  await click('add')
  await page.click('#places .spot:last-child')
  await page.selectOption('#fileMode','pdf')
  await snap('pick')
  await click('addConnection')
  await page.waitForSelector('.connection strong')
  await page.click('.connection')
  await click('sourceActive')
  assert.equal(await page.isChecked('#sourceActive'),false)
  assert.equal(await page.textContent('#sourceInfo'),'Paused')
  await click('sourceActive')
  assert.equal(await page.isChecked('#sourceActive'),true)
  await click('close')
  assert(await page.isHidden('#box'))
  await writeFile(join(dir,'메모.md'),'not a PDF')
  await writeFile(join(dir,'인터뷰 요약.pdf'),'interview')
  // No IPC commands or manual collection while the panel is closed.
  // Allow for two unmodified observations by the actual one-minute timer.
  await page.waitForFunction(()=>document.getElementById('notice').textContent.includes('1 collected'),null,{timeout:145000})
  assert(await page.isHidden('#box'))
  await snap('found')
  const collected=join(profile,'Dida',dayPath(dayOf()),'Files/인터뷰 요약.pdf')
  assert.equal(await readFile(collected,'utf8'),'interview')
  assert.equal(await readFile(join(dir,'인터뷰 요약.pdf'),'utf8'),'interview')
  const status=await page.evaluate(()=>window.mac.command('status',{}))
  assert.equal(status.items.filter(x=>!x.folder&&!x.report).length,1)
  await click('squirrel')
  await click('quickSources')
  await page.waitForTimeout(3800)
  await snap('watching')
  await click('back')
  await click('readBrief')
  await snap('brief')
  await page.click('.origin')
  await ready()
  assert.equal(await app.evaluate(()=>globalThis.revealed),join(dir,'인터뷰 요약.pdf'))
  assert.deepEqual(errors,[])
  console.log('Real timer collected only a new PDF while the panel was closed, kept the original and revealed it from the brief')
}catch(error){
  await (await app.firstWindow()).screenshot({path:join(out,'auto-failed.png')}).catch(()=>{})
  throw error
}finally{
  await app.close()
  await rm(root,{recursive:true,force:true})
}
