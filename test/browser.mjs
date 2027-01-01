import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1192,height:764}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(24000)
  const click=sel=>page.locator(sel).click()
  const snapshot=name=>page.screenshot({path:'test-results/'+name+'.png',omitBackground:true})
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.goto('http://localhost:3000')
  await page.waitForTimeout(430)
  await snapshot('idle')
  await click('#squirrel')
  await page.waitForTimeout(250)
  await snapshot('menu')
  await click('#folder')
  await page.fill('#name','초록 숲')
  await click('#make button')
  await page.getByRole('heading',{name:'초록 숲'}).waitFor()
  const file={name:'가을.pdf',mimeType:'application/pdf',buffer:Buffer.from('oak')}
  await page.setInputFiles('#input',[file,file,{...file,name:'토리.jpg',mimeType:'image/jpeg'}])
  await page.getByText('가을 (2).pdf').waitFor()
  await page.waitForTimeout(740)
  await snapshot('files')
  await click('#sort')
  await page.locator('.file').getByText('이미지').waitFor()
  await page.reload()
  await click('#squirrel')
  await page.getByText('초록 숲').click()
  await page.locator('.file').getByText('문서').click()
  const wait=page.waitForEvent('download')
  await page.getByText('가을 (2).pdf').click()
  const download=await wait
  assert.equal(download.suggestedFilename(),'가을 (2).pdf')
  await page.keyboard.press('Escape')
  await page.setViewportSize({width:375,height:730})
  const bounds=await page.locator('#squirrel').boundingBox()
  await page.dispatchEvent('#squirrel','drop',{clientX:bounds.x+bounds.width*.35,
    clientY:bounds.y+bounds.height*.35,dataTransfer:await page.evaluateHandle(()=>{
    const transfer=new DataTransfer()
    transfer.items.add(new File(['abc'],'notes.md',{type:'text/plain'}))
    return transfer
  })})
  await page.waitForTimeout(860)
  await click('#squirrel')
  await page.getByText('notes.md').waitFor()
  await page.waitForTimeout(240)
  await snapshot('mobile')
  await click('#settings')
  await click('#prefsStorage')
  await snapshot('drive')
  await click('#close')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForTimeout(220)
  await snapshot('small')
  assert.deepEqual(errors,[])
  console.log('Browser actions, dropped files, persistence, download, mobile layout passed')
} finally { await browser.close() }
