import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {mkdir,writeFile} from 'node:fs/promises'
import {drop} from './drop.mjs'
import assert from 'node:assert/strict'

await mkdir('test-results',{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-webgl']})
try{
  const errors=[]
  const page=await browser.newPage({viewport:{width:700,height:670}})
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  // Serve only the single built document. No relative assets are available.
  await page.route('**/*',route=>route.request().url()==='http://localhost/dida'?
    route.fulfill({path:resolve('release/Dida-6.html'),contentType:'text/html'}):route.abort())
  await page.goto('http://localhost/dida')
  await page.waitForSelector('#stage:not([data-busy])')
  assert(await page.locator('#character').isHidden())
  const path='test-results/offline.pdf'
  await writeFile(path,'local document')
  assert(await drop(page,path,.4,.4))
  await page.waitForSelector('[data-sign="PDF"]')
  await page.waitForSelector('#grip:visible')
  await page.waitForSelector('#stage:not([data-busy])')
  await page.reload()
  await page.locator('#squirrel').click()
  await page.getByText('offline.pdf').waitFor()
  assert.deepEqual(errors,[])
  console.log('Offline page, fallback sign, local disk drop and browser persistence passed')
}finally{await browser.close()}
