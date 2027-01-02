import {press} from './menu.mjs'
import {_electron as electron} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,rm,writeFile,readFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {petBase} from '../app/layout.js'
import {execFileSync} from 'node:child_process'

const root=await mkdtemp(join(tmpdir(),'dida-direct-'))
const mac=process.platform==='darwin'
const name=mac?'macOS-'+parseInt(execFileSync('sw_vers',['-productVersion'],{encoding:'utf8'})):'linux'
const out=resolve('test-results/appkit',name,'direct')
await mkdir(out,{recursive:true})
const pdf=join(root,'숲의 기록.pdf'),picture=resolve('app/assets/dida.png')
await writeFile(pdf,'%PDF-1.4\n% Dida sample\n%%EOF')
const app=await electron.launch({
  executablePath:process.env.ELECTRON_BIN,
  args:['--user-data-dir='+root,...(process.env.HEADLESS?['--no-sandbox','--ozone-platform=headless','--screen-info={1440x900}','--enable-unsafe-swiftshader']:[]),'.']
})
try{
  const page=await app.firstWindow()
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(30000)
  await page.emulateMedia({reducedMotion:'no-preference',colorScheme:'light'})
  const pet=page.locator('#squirrel')
  await page.waitForSelector('#stage:not([data-busy])')
  await page.waitForSelector('#character:visible')
  await page.waitForTimeout(500)
  // Observe actual Web Audio starts, leaving the audio engine untouched.
  await page.evaluate(()=>{
    const el=document.querySelector('#character')
    window.seen=[]
    new MutationObserver(()=>window.seen.push(el.dataset.motion)).observe(el,{attributes:true,attributeFilter:['data-motion']})
    window.taps=0
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      const result=start.apply(this,args)
      window.taps++
      return result
    }
  })
  const session=await page.context().newCDPSession(page)
  await session.send('Emulation.setDefaultBackgroundColorOverride',{color:{r:0,g:0,b:0,a:0}})
  const shot=async file=>{
    const {data}=await session.send('Page.captureScreenshot',{format:'png',fromSurface:true})
    await writeFile(join(out,file+'.png'),Buffer.from(data,'base64'))
  }
  const motion=async action=>page.waitForSelector('#character[data-motion="'+action+'"]')
  await shot('idle')
  // Exercise a direct drop at the custom scale after closing the settings.
  await pet.click({button:'right'})
  await page.click('#openAppearance')
  await page.locator('#petScale').fill('1.3')
  await press(page,'close')
  await page.waitForFunction(w=>innerWidth===w,Math.round(petBase*1.3))
  await page.waitForTimeout(500)
  const rect=await pet.boundingBox()
  async function send(type,src,x=.405,y=.46){
    const data=typeof src==='string'?{files:[src],items:[]}:{items:[src]}
    await session.send('Input.dispatchDragEvent',{type,x:rect.x+x*rect.width,y:rect.y+y*rect.height,
      data:{...data,dragOperationsMask:1}})
  }
  await send('dragEnter',pdf,.09,.53)
  await send('dragOver',pdf,.09,.53)
  assert.equal(await pet.getAttribute('data-anticipating'),'')
  assert.equal(await pet.getAttribute('data-receiving'),null)
  await page.waitForTimeout(380)
  await shot('near')
  for(const [src,label,action] of [[pdf,'PDF','cache'],[picture,'Photo','wash'],
    [{mimeType:'text/uri-list',data:'https://example.org/dida'},'Link','scout']]){
    if(src!==pdf)await send('dragEnter',src)
    await send('dragOver',src)
    assert.equal(await pet.getAttribute('data-receiving'),'')
    assert.equal(await pet.getAttribute('data-anticipating'),null)
    if(src===pdf){
      await page.waitForTimeout(450)
      await send('dragOver',src)
      await shot('welcome')
    }
    await page.evaluate(()=>{window.seen=[]})
    await send('drop',src)
    await page.waitForFunction(sign=>document.querySelector('#squirrel').dataset.sign===sign&&
      document.querySelector('#character').dataset.motion==='receive'&&document.querySelector('#notice .icon-acorn'),label)
    assert.match(await page.textContent('#notice'),/1 saved|Link saved/)
    assert(await page.isHidden('#box'))
    assert.equal(await pet.getAttribute('data-receiving'),null)
    if(typeof src==='string')assert.deepEqual(await readFile(join(root,'Dida',src.split('/').at(-1))),await readFile(src))
    await page.waitForTimeout(300)
    await shot('receive-'+action)
    await motion(action)
    assert.deepEqual(await page.evaluate(()=>window.seen),['receive','stash',action])
    assert.equal(await pet.getAttribute('data-sign'),null)
    await page.waitForTimeout(1300)
    await shot(action)
    console.log('Direct drag:',label,'→ receive → stash →',action)
    await motion('')
  }
  const items=await page.evaluate(async()=>(await window.mac.command('status')).items)
  assert.equal(items.filter(x=>!x.folder&&!x.report).length,3)
  assert(items.some(x=>x.url==='https://example.org/dida'))
  await session.detach()
  assert.deepEqual(errors,[])
  console.log('Saved 3 items, issued 3 receipts, Web Audio starts:',await page.evaluate(()=>window.taps))
}finally{
  await app.close()
  await rm(root,{recursive:true,force:true})
}
