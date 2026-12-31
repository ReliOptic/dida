import {resolve} from 'node:path'
import {mkdir, readFile, writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'

// Exercise Chromium's external file drag, with actual OS file paths.
export async function drop(page,src,x=.38,y=.35,record=false){
  const session=await page.context().newCDPSession(page)
  const box=await page.locator('#squirrel').boundingBox()
  const data={items:[],files:[resolve(src)],dragOperationsMask:1}
  const send=type=>session.send('Input.dispatchDragEvent',{
    type,x:box.x+x*box.width,y:box.y+y*box.height,data
  })
  await send('dragEnter')
  await send('dragOver')
  const active=await page.locator('#squirrel').getAttribute('data-receiving')
  if(record){
    await page.waitForTimeout(440)
    await send('dragOver')
    await page.screenshot({path:'test-results/reaching.png',omitBackground:true})
  }
  await send('drop')
  await session.detach()
  if(record){
    await page.waitForTimeout(380)
    await page.screenshot({path:'test-results/held.png',omitBackground:true})
  }
  return active!==null
}

async function test(){
  await mkdir('test-results',{recursive:true})
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:760,height:704}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
    page.setDefaultTimeout(30000)
    await page.goto('http://localhost:3000')
    await page.waitForSelector('#character:visible')
    await page.waitForTimeout(400)
    await page.screenshot({path:'test-results/three.png',omitBackground:true})
    assert.equal(await drop(page,'README.md',.02,.03),false)
    console.log('Transparent corner rejected')
    await writeFile('test-results/샘플.txt','direct drop')
    assert.equal(await drop(page,'test-results/샘플.txt',.39,.35,true),true)
    assert.equal(await page.locator('#box').isHidden(),true)
    await page.waitForTimeout(1100)
    await page.locator('#squirrel').click()
    await page.getByText('샘플.txt').waitFor()
    assert.equal(await page.getByText('README.md').count(),0)
    const done=page.waitForEvent('download')
    await page.getByText('샘플.txt').click()
    assert.equal(await readFile(await (await done).path(),'utf8'),'direct drop')
    await page.keyboard.press('Escape')
    await page.locator('#squirrel').focus()
    const rect=await page.locator('#squirrel').boundingBox()
    await page.mouse.move(rect.x+rect.width*.39,rect.y+rect.height*.4)
    await page.keyboard.down('Shift')
    await page.mouse.down()
    await page.mouse.move(rect.x+rect.width*.89,rect.y+rect.height*.4,{steps:4})
    await page.mouse.up()
    await page.keyboard.up('Shift')
    await page.waitForTimeout(630)
    await page.screenshot({path:'test-results/rotated.png',omitBackground:true})
    assert.equal(await page.locator('#box').isHidden(),true)
    assert.deepEqual(errors,[])
    console.log('File received directly, contents verified, 3D rotation completed')
  }finally{await browser.close()}
}
if(process.argv[1]===resolve('test/drop.mjs'))await test()
