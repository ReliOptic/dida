import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {chromium} from 'playwright'
import {drop} from './drop.mjs'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:960,height:660},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(18000)
  // Substitute the picker with Chromium's own temporary file system. The
  // handles, permission checks, streams, bytes and IndexedDB are real.
  await page.addInitScript(()=>{
    window.showDirectoryPicker=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('Sync',{create:true})
  })
  const data='a test document'
  const pdf='test-results/document.PDF'
  const image='app/assets/dida.png'
  await writeFile(pdf,data)
  const wait=()=>page.waitForSelector('#stage:not([data-busy])')
  const click=sel=>page.locator(sel).click()
  const capture=async name=>{
    await page.waitForTimeout(420)
    await page.screenshot({path:'test-results/'+name+'.png',omitBackground:true})
  }
  const verify=async(path,original)=>{
    const bytes=await page.evaluate(async name=>{
      let folder=await navigator.storage.getDirectory()
      const parts=('Sync/Dida/'+name).split('/')
      const leaf=parts.pop()
      for(const key of parts)folder=await folder.getDirectoryHandle(key)
      const f=await (await folder.getFileHandle(leaf)).getFile()
      return new Promise((resolve,reject)=>{
        const reader=new FileReader()
        reader.onload=()=>resolve(reader.result.split(',')[1])
        reader.onerror=reject
        reader.readAsDataURL(f)
      })
    },path)
    assert.deepEqual(Buffer.from(bytes,'base64'),await readFile(original))
  }
  await page.goto('http://localhost:3000')
  await wait()
  const pet=page.locator('#squirrel')
  const settings=page.locator('#preferences')
  assert(await settings.isHidden())
  await page.setInputFiles('#input',pdf)
  await wait()
  await pet.click({button:'right'})
  assert(await settings.isVisible())
  await click('[data-rate="often"]')
  await click('#track')
  await click('#auto')
  await click('#prefsStorage')
  await page.check('#include')
  await click('#confirm')
  await wait()
  assert.equal(await page.locator('#location').textContent(),'Sync / Dida')
  await verify('document.PDF',pdf)
  await click('#sort')
  await click('#confirm')
  await wait()
  await verify('문서/document.PDF',pdf)
  await click('#close')
  await page.reload()
  await wait()
  await pet.click({button:'right'})
  assert.equal(await page.locator('[data-rate=often]').getAttribute('aria-pressed'),'true')
  assert(await page.isChecked('#auto'))
  assert.equal(await page.isChecked('#track'),false)
  await capture('settings')
  const bounds=await page.locator('#box').evaluate(el=>[el.scrollHeight,el.clientHeight])
  assert.equal(bounds[0],bounds[1])
  await click('[data-play=wash]')
  assert(await page.isVisible('.playing'))
  await page.keyboard.press('Escape')
  assert(await settings.isHidden())
  await page.reload()
  await wait()
  assert(await drop(page,pdf,.4,.35))
  await wait()
  assert.equal(await pet.getAttribute('data-sign'),'PDF')
  await capture('sign-pdf')
  await verify('문서/document (2).PDF',pdf)
  assert(await drop(page,image,.4,.35))
  await wait()
  assert.equal(await pet.getAttribute('data-sign'),'사진')
  await capture('sign-photo')
  await verify('이미지/dida.png',image)
  await page.setInputFiles('#input',[pdf,pdf,image])
  await wait()
  assert.equal(await pet.getAttribute('data-quantity'),'2')
  await page.waitForSelector('[data-sign="사진"]')
  assert.equal(await pet.getAttribute('data-quantity'),'1')
  await page.waitForSelector('[data-sign]',{state:'detached'})
  await page.keyboard.press('Control+,')
  await click('#prefsStorage')
  await click('#local')
  await wait()
  assert(await page.getByText('document.PDF',{exact:true}).isVisible())
  assert.deepEqual(errors,[])
  console.log('Settings persistence, PDF and photo signs, mixed batches, migration, connected writes, organize, automatic sorting and local return passed')
}finally{await browser.close()}
