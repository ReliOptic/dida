import {press} from './menu.mjs'
import {petBase} from '../app/layout.js'
import {_electron as electron} from 'playwright'
import {resolve} from 'node:path'
import {mkdir, mkdtemp, writeFile,readFile,rm} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {drop} from './drop.mjs'
await mkdir('test-results',{recursive:true})
const testHome=await mkdtemp(resolve('test-results/desktop-'))
const app=await electron.launch({
  executablePath:process.env.ELECTRON_BIN,
  args:[...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--ozone-override-screen-size=1440,900','--screen-info={1440x900}','--disable-gpu']:[]),'--user-data-dir='+testHome,'.'],
  timeout:15000
})
try{
  const page=await app.firstWindow({timeout:9000})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(24000)
  await page.waitForTimeout(700)
  await page.screenshot({path:"test-results/native-idle.png",omitBackground:true})
  assert.equal(await page.evaluate(()=>innerWidth),petBase)
  const direct=resolve(testHome,'direct.txt')
  await writeFile(direct,'file in hand')
  assert.equal(await drop(page,direct,.03,.02),false)
  assert.equal(await drop(page,direct,.4,.33),true)
  await page.waitForFunction(()=>!document.querySelector('#stage').hasAttribute('data-busy'))
  assert.equal(await page.locator('#box').isHidden(),true)
  assert.equal(await readFile(resolve(testHome,'Dida/direct.txt'),'utf8'),'file in hand')
  assert.equal(await readFile(direct,'utf8'),'file in hand')
  await page.locator('#squirrel').click()
  await page.getByText('direct.txt').waitFor()
  await page.waitForTimeout(360)
  await page.screenshot({path:'test-results/native.png',omitBackground:true})
  await press(page,'folder')
  await page.fill('#name','디다')
  await page.locator('#make button').click()
  await page.getByRole('heading',{name:'디다'}).waitFor()
  const input=resolve(testHome,'상수리.pdf')
  await writeFile(input,'a small acorn')
  await page.setInputFiles('#input',input)
  await page.getByText('상수리.pdf').waitFor()
  await page.locator('#sort').click()
  // The review panel also says Documents while the disk operation is pending.
  // Wait for the destination folder in the refreshed library, not its preview.
  await page.locator('#files').getByText('Documents',{exact:true}).waitFor()
  assert.equal(await readFile(resolve(testHome,'Dida/디다/Documents/상수리.pdf'),'utf8'),'a small acorn')
  assert.equal(await readFile(input,'utf8'),'a small acorn')
  await press(page,'close')
  await page.waitForTimeout(320)
  await page.screenshot({path:'test-results/native-closed.png',omitBackground:true})
  // Use a test directory in place of the native panel. Exercise the actual
  // Electron bridge, disk copies, drag handling and persisted preferences.
  const sync=resolve(testHome,'Sync')
  await mkdir(sync)
  await app.evaluate(({dialog},folder)=>{
    dialog.showOpenDialog=async()=>({canceled:false,filePaths:[folder]})
  },sync)
  const pet=page.locator('#squirrel')
  await pet.click({button:'right'})
  await page.locator('#preferences').waitFor()
  await page.click('#openCharacter')
  await page.selectOption('#frequency','often')
  await page.click('#back')
  await page.waitForTimeout(2100)
  await page.waitForTimeout(260)
  await page.screenshot({path:'test-results/native-settings.png',omitBackground:true})
  assert(await page.locator('#box').evaluate(b=>b.scrollHeight<=b.clientHeight))
  await page.locator('#prefsStorage').click()
  await page.selectOption('#filing','category')
  await page.click('#chooseFolder')
  await page.check('#include')
  await page.locator('#connect').click()
  await page.getByText('Sync / Dida',{exact:true}).filter({visible:true}).waitFor()
  assert.equal(await readFile(resolve(sync,'Dida/디다/Documents/상수리.pdf'),'utf8'),'a small acorn')
  await press(page,'close')
  await page.waitForTimeout(400)
  assert(await drop(page,input,.4,.35))
  await page.waitForFunction(()=>!document.querySelector('#stage').hasAttribute('data-busy'))
  assert.equal(await pet.getAttribute('data-sign'),'PDF')
  assert.equal(await readFile(resolve(sync,'Dida/Documents/상수리.pdf'),'utf8'),'a small acorn')
  await page.waitForTimeout(550)
  await page.screenshot({path:'test-results/native-pdf.png',omitBackground:true})
  const png=resolve('app/assets/dida.png')
  assert(await drop(page,png,.4,.35))
  await page.waitForFunction(()=>!document.querySelector('#stage').hasAttribute('data-busy'))
  assert.equal(await pet.getAttribute('data-sign'),'Photo')
  assert.deepEqual(await readFile(resolve(sync,'Dida/Images/dida.png')),await readFile(png))
  await page.waitForTimeout(550)
  await page.screenshot({path:'test-results/native-photo.png',omitBackground:true})
  await page.reload()
  await pet.click({button:'right'})
  await page.click('#prefsStorage')
  assert.equal(await page.inputValue('#filing'),'category')
  assert.equal(await page.locator('#dest').textContent(),'Sync / Dida')
  assert.deepEqual(errors,[])
  console.log('Electron window, IPC, native file transfer and sorting passed')
}finally{
  await app.close()
  await rm(testHome,{recursive:true,force:true})
}
