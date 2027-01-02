import {press} from './menu.mjs'
import {_electron as electron} from 'playwright'
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'

const out=resolve('test-results')
await mkdir(out,{recursive:true})
const root=await mkdtemp(join(out,'inbox-'))
const app=await electron.launch({
  executablePath:process.env.ELECTRON_BIN,
  args:[...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--screen-info={1440x900}','--disable-gpu']:[]),'--user-data-dir='+root,'.']
})
try{
  await app.evaluate(({shell})=>{
    shell.openPath=async path=>{globalThis.lastRevealed=path;return ''}
  })
  const page=await app.firstWindow()
  page.setDefaultTimeout(12000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const ready=()=>page.waitForSelector('#stage:not([data-busy])')
  const click=async id=>{await press(page,id);await ready()}
  const session=await page.context().newCDPSession(page)
  const drag=async(data,record=false)=>{
    const box=await page.locator('#views').boundingBox()
    const event={data:{items:[],dragOperationsMask:1,...data},x:box.x+box.width*.44,y:box.y+22}
    const send=type=>session.send('Input.dispatchDragEvent',{...event,type})
    await send('dragEnter')
    await send('dragOver')
    await page.waitForSelector('#views[data-receiving]')
    if(record){
      await page.waitForTimeout(390)
      await send('dragOver')
      await page.screenshot({path:join(out,'inbox-hover.png'),omitBackground:true})
    }
    await send('drop')
    await ready()
    assert(await page.isHidden('#views[data-receiving]'))
  }
  await ready()
  await page.waitForTimeout(600)
  await click('squirrel')
  await page.waitForSelector('#views:visible')
  await page.waitForTimeout(300)
  await click('reveal')
  assert.equal(await app.evaluate(()=>globalThis.lastRevealed),join(root,'Dida'))
  const pdf=join(root,'리서치.pdf')
  await writeFile(pdf,'research')
  await drag({files:[pdf]},true)
  assert.equal(await page.getAttribute('#squirrel','data-sign'),'PDF')
  assert.equal(await readFile(join(root,'Dida','리서치.pdf'),'utf8'),'research')
  await drag({items:[{mimeType:'text/uri-list',data:'https://example.org/research'}]})
  // The scheduled 22:00 brief can also create a year folder.
  const entries=()=>page.locator('#files button span').allTextContents()
  assert.deepEqual((await entries()).filter(name=>!/^\d{4}$/.test(name)).sort(),['리서치.pdf','example.org.md'].sort())
  await click('sort')
  assert.equal(await readFile(join(root,'Dida','Documents','리서치.pdf'),'utf8'),'research')
  assert.equal(await readFile(pdf,'utf8'),'research')
  await click('add')
  const picking=page.waitForEvent('filechooser')
  await click('pick')
  const picker=await picking
  await picker.setFiles(resolve('app/assets/dida.png'))
  await ready()
  assert.equal(await page.getAttribute('#squirrel','data-sign'),'Photo')
  await click('back')
  assert.deepEqual((await entries()).filter(name=>!/^\d{4}$/.test(name)).sort(),['Documents','dida.png'].sort())
  await click('folder')
  assert(await page.isVisible('#name'))
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#home'))
  assert.deepEqual(errors,[])
  console.log('Single-click Finder, automatic filing, folder and picker. Empty and full inbox accepted real files and links.')
}finally{
  await app.close()
  await rm(root,{recursive:true,force:true})
}
