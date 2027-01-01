import {_electron as electron,chromium} from 'playwright'
import {resolve,join} from 'node:path'
import {mkdtemp,mkdir,readFile,writeFile,rm} from 'node:fs/promises'
import {dayOf,dayPath} from '../app/archive.js'
import assert from 'node:assert/strict'

const out=resolve('test-results')
await mkdir(out,{recursive:true})
const temp=await mkdtemp(join(out,'daily-'))
const day=dayOf()
const remote='https://study.slack.com/archives/C0123456/p1750000000220000'

async function exercise(page,native){
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(10000)
  const ready=()=>page.waitForSelector('#stage:not([data-busy])')
  const capture=async name=>{
    await page.waitForTimeout(250)
    await page.screenshot({path:join(out,'daily-'+name+'.png'),omitBackground:true})
  }
  const pet=page.locator('#squirrel')
  await ready()
  await pet.click()
  await page.click('#settings')
  await page.click('#prefsStorage')
  if(native)await capture('drive')
  await page.selectOption('#filing','daily')
  await ready()
  assert.equal(await page.inputValue('#filing'),'daily')
  await page.click('#back')
  await page.click('#back')
  const file=join(temp,'시안 검토.pdf')
  await writeFile(file,'a pdf')
  await page.setInputFiles('#input',file)
  await ready()
  await page.setInputFiles('#input',file)
  await ready()
  assert.match(await page.textContent('#notice'),/이미/)
  await page.click('#more')
  await page.click('#oneLink')
  await page.fill('#url','https://www.notion.so/Shared')
  await page.fill('#linkName','오늘 회의')
  await page.fill('#memo','프로젝트 준비')
  await page.click('#shareForm button')
  await ready()
  await page.click('#close')
  await page.waitForTimeout(300)
  const session=await page.context().newCDPSession(page)
  const box=await pet.boundingBox()
  const data={items:[{mimeType:'text/uri-list',data:remote}],dragOperationsMask:1}
  for(const type of ['dragEnter','dragOver','drop'])await session.send('Input.dispatchDragEvent',{
    type,x:box.x+.4*box.width,y:box.y+.35*box.height,data
  })
  await session.detach()
  await ready()
  await pet.click()
  await page.click('#readBrief')
  assert.equal(await page.textContent('#briefSummary'),'파일 1개, 노트와 링크 2개')
  if(native){
    await page.waitForTimeout(2100)
    await capture('brief')
    await page.click('#back')
    await page.click('#settings')
    await page.click('#openSchedule')
    await page.uncheck('#notify')
    await ready()
    await page.fill('#at','18:35')
    await page.locator('#at').dispatchEvent('change')
    await ready()
    await page.click('#back')
    await page.click('#back')
    await page.click('#readBrief')
    await page.click('#saveReport')
    await ready()
    const root=join(temp,'user/Dida',dayPath(day))
    const markdown=await readFile(join(root,'브리프.md'),'utf8')
    assert(markdown.includes(remote))
    assert((await readFile(join(root,'노트와 링크/오늘 회의.md'),'utf8')).includes('프로젝트 준비'))
    const state=await page.evaluate(()=>window.mac.command('status',{}))
    assert.equal(state.options.notify,false)
    assert.equal(state.options.at,'18:35')
  }else{
    const pending=page.waitForEvent('download')
    await page.click('#saveReport')
    const content=await readFile(await (await pending).path(),'utf8')
    assert(content.includes(remote))
  }
  await page.click('#earlier')
  assert(await page.isHidden('#saveReport'))
  await page.click('#later')
  await page.click('#back')
  if(native){
    await page.click('#more')
    await page.click('#oneLink')
    await capture('link')
    await page.click('#back')
    await page.click('#settings')
    await page.click('#openSources')
    await page.selectOption('#sourceKind','Obsidian')
    await page.click('#addConnection')
    await ready()
    await page.locator('.connection strong').waitFor()
    await page.waitForTimeout(2100)
    await capture('sources')
    await page.click('#sourceSync')
    await ready()
    await page.click('.connection')
    await page.click('#removeSource')
    await ready()
    assert.equal(await page.locator('.connection').count(),0)
    assert.equal(await page.textContent('#sourceCount'),'사용 안 함')
    await page.click('#openSources')
    await page.selectOption('#sourceKind','Slack')
    await capture('slack')
    const file=join(temp,'user/Dida',dayPath(day),'노트와 링크/관찰.md')
    assert.equal(await readFile(file,'utf8'),'test note')
  }
  assert.deepEqual(errors,[])
}

try{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--disable-webgl']})
  try{
    const page=await browser.newPage()
    await page.goto('http://localhost:3000')
    await exercise(page,false)
  }finally{await browser.close()}
  const dir=join(temp,'Vault')
  await mkdir(dir)
  await writeFile(join(dir,'관찰.md'),'test note')
  const app=await electron.launch({executablePath:process.env.ELECTRON_BIN,
    args:[...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--ozone-override-screen-size=1440,900','--screen-info={1440x900}','--disable-gpu']:[]),'--user-data-dir='+join(temp,'user'),'.']})
  try{
    await app.evaluate(({dialog},path)=>{dialog.showOpenDialog=async()=>({canceled:false,filePaths:[path]})},dir)
    const page=await app.firstWindow()
    await page.waitForTimeout(900)
    await exercise(page,true)
  }finally{await app.close()}
  console.log('Daily archive, link drop, duplicate prevention, brief export and Obsidian folder verified')
}finally{await rm(temp,{recursive:true,force:true})}
