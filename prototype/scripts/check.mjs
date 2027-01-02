// Drops every sample on Dida in a browser and compares what happens with the
// table in the spec. Also checks widths, missing WebGL and reduced motion.
// Usage: npm run build && npm run check
import {createRequire} from 'node:module'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {preview} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const server=await preview({preview:{port:4191},logLevel:'error'}),home='http://localhost:4191/'
const soft=['--use-angle=swiftshader','--enable-unsafe-swiftshader']
async function visit(options={},hash='',args=soft){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args}),page=await browser.newPage({viewport:{width:1440,height:900},...options}),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>m.type()==='error'&&!m.text().includes('404')&&errors.push(m.text()))
  await page.goto(home+hash);await page.waitForSelector('header.bar')
  return {page,errors,close:()=>browser.close()}
}
const jobs={}
for(const [set,name] of [['Photos','사진'],['Documents','문서'],['Media','영상·음성'],['Code','코드'],['Links','링크'],['Other','그 외']])jobs['drop '+set]=async()=>{
  const {page,errors,close}=await visit({reducedMotion:'reduce'},'#spec')
  await page.waitForFunction(()=>window.didaSpec)
  const table=(await page.evaluate(()=>window.didaSpec())).split('\n').filter(l=>l.startsWith('| ')).map(l=>l.slice(2,-2).split(' | '))
  await page.evaluate(()=>{location.hash='mac'});await page.waitForTimeout(1200)
  await page.locator('.tray').getByText(name,{exact:true}).click()
  for(const chip of await page.locator('[data-sample]').all()){
    const sample=await chip.getAttribute('data-sample'),row=table.find(r=>r[1]===sample)
    const before=await page.evaluate(()=>document.querySelector('.mac aside:last-of-type').dataset.at)
    await chip.click()
    await page.waitForFunction(was=>{const at=document.querySelector('.mac aside:last-of-type').dataset.at;return at&&at!==was},before,{timeout:20000})
    const seen=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.mac aside:last-of-type dl>div')].map(d=>[d.children[0].textContent,d.children[1].textContent])))
    assert.equal(seen['동작'],row[6],sample)
    if(row[4]==='거절')assert.equal(seen['저장'],'안 함',sample)
    else if(row[4]!=='각자'){
      assert.equal(seen['팻말'],row[3],sample);assert.equal(seen['분류'],row[4],sample)
      assert.equal(seen['iPhone 카드'],row[7]===row[8]?row[7]:row[7]+' → '+row[8],sample)
    }
  }
  if(set==='Documents'){
    await page.locator('[data-sample]').first().click();await page.waitForTimeout(3000)
    await page.waitForFunction(()=>document.querySelector('.mac aside:last-of-type').textContent.includes('이미 있는 파일'),null,{timeout:9000})
  }
  assert.deepEqual(errors,[]);await close()
}
jobs['real file, pointer drag']=async()=>{
  const {page,errors,close}=await visit();await page.waitForTimeout(2500)
  const box=await page.locator('.pet').boundingBox(),x=box.x+box.width*.42,y=box.y+box.height*.6
  await page.evaluate(([x,y])=>{const d=new DataTransfer();d.items.add(new File(['hello from disk'],'From disk.txt',{type:'text/plain'}));for(const t of ['dragenter','dragover','drop'])document.elementFromPoint(x,y).dispatchEvent(new DragEvent(t,{clientX:x,clientY:y,dataTransfer:d,bubbles:true,cancelable:true}))},[x,y])
  await page.getByText('2027').or(page.getByText('/Files')).first().waitFor({timeout:9000})
  await page.waitForFunction(()=>document.querySelector('.mac aside:last-of-type').textContent.includes('From disk.txt'),null,{timeout:9000})
  await page.waitForTimeout(500)
  const chip=await page.locator('[data-sample="Acorn mark.svg"]').boundingBox()
  await page.mouse.move(chip.x+30,chip.y+20);await page.mouse.down();await page.mouse.move(chip.x+40,chip.y-60,{steps:4});await page.waitForTimeout(300);await page.mouse.move(x,y,{steps:8});await page.waitForTimeout(200);await page.mouse.up()
  await page.waitForFunction(()=>document.querySelector('.mac aside:last-of-type').textContent.includes('Acorn mark.svg'),null,{timeout:12000})
  await page.locator('input[type=file]').setInputFiles({name:'picked.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n1,2\n')})
  await page.waitForFunction(()=>document.querySelector('.mac aside:last-of-type').textContent.includes('picked.csv'),null,{timeout:12000})
  assert.deepEqual(errors,[]);await close()
}
jobs['gestures']=async()=>{
  const {page,errors,close}=await visit({},'#phone'),on=()=>page.evaluate(()=>document.querySelector('.device').dataset.screen)
  await page.evaluate(()=>didaGo('brief'));await page.waitForTimeout(900)
  const frames=await page.evaluate(()=>new Promise(ok=>{const out=[];document.querySelectorAll('.device .card')[1].click();const t=performance.now();(function f(){const e=document.querySelector('[aria-label="Lands End.jpg"] .origin-top-left');if(e)out.push(+(e.style.transform.match(/scale\((.+)\)/)?.[1]));performance.now()-t<900?requestAnimationFrame(f):ok(out)})()}))
  assert.ok(frames[0]<.6&&Math.abs(frames.at(-1)-1)<.02,'card grows '+frames.slice(0,3));assert.ok(new Set(frames).size>4,'in steps')
  const d=await page.locator('.device').boundingBox()
  const pull=async(x,y,dx,dy)=>{await page.mouse.move(d.x+x,d.y+y);await page.mouse.down();await page.mouse.move(d.x+x+dx/2,d.y+y+dy/2,{steps:3});await page.mouse.move(d.x+x+dx,d.y+y+dy,{steps:3});await page.waitForTimeout(120);await page.mouse.up();await page.waitForTimeout(1100)}
  await pull(200,200,0,70);assert.equal(await on(),'detail','a short pull springs back')
  await pull(200,200,0,260);assert.equal(await on(),'brief','a long pull closes')
  await page.evaluate(()=>didaGo('about'));await page.waitForTimeout(700)
  await pull(12,760,90,0);assert.equal(await on(),'about');await pull(12,760,300,0);assert.equal(await on(),'settings','edge swipe goes back')
  await page.evaluate(()=>didaGo('filter'));await page.waitForTimeout(700);await page.keyboard.press('Escape');await page.waitForTimeout(900);assert.equal(await on(),'library')
  await page.evaluate(()=>didaGo('disconnect'));await page.waitForTimeout(800)
  const t=await page.getByText('Slide to disconnect').first().boundingBox();await page.mouse.move(d.x+40,t.y+t.height/2);await page.mouse.down();await page.mouse.move(d.x+370,t.y+t.height/2,{steps:14});await page.mouse.up();await page.waitForTimeout(3200)
  assert.equal(await on(),'settings');assert.match(await page.locator('.device').innerText(),/Not connected/)
  assert.deepEqual(errors,[]);await close()
}
jobs['search, reduced motion']=async()=>{
  const {page,errors,close}=await visit({reducedMotion:'reduce'},'#phone')
  await page.evaluate(()=>didaGo('search'));await page.waitForTimeout(800);await page.locator('.device input').first().click();await page.waitForTimeout(1500)
  const row=await page.evaluate(()=>{const i=document.querySelector('.device input').getBoundingClientRect();return i.width});assert.ok(row>280,'field keeps its width, '+row)
  await page.keyboard.type('coffee');await page.getByText('Coffee at Andytown.jpg').first().waitFor();assert.deepEqual(errors,[]);await close()
}
jobs['widths']=async()=>{
  for(const [width,height] of [[390,844],[700,900],[1024,768]]){
    const {page,errors,close}=await visit({viewport:{width,height}})
    for(const v of ['mac','phone','map','spec']){await page.evaluate(v=>{location.hash=v},v);await page.waitForTimeout(500);const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(over<=0,width+' '+v+' runs over by '+over)}
    assert.deepEqual(errors,[]);await close()
  }
}
jobs['without WebGL']=async()=>{
  const {page,errors,close}=await visit({},'',['--disable-3d-apis']);await page.waitForTimeout(1200)
  await page.locator('[data-sample="Screenshot.png"]').click()
  await page.waitForFunction(()=>document.querySelector('.mac aside:last-of-type').textContent.includes('fe30')||document.querySelector('.mac aside:last-of-type dl'),null,{timeout:12000})
  assert.deepEqual(errors.filter(e=>!/WebGL/i.test(e)),[]);await close()
}
jobs['same kit']=async()=>{
  const from=process.env.KIT
  if(from)execFileSync('diff',['-r','--exclude=LICENSE',from,'src/components/liquid-glass'])
}
const queue=Object.entries(jobs).filter(([n])=>!process.argv[2]||n.includes(process.argv[2]));let bad=0
await Promise.all(Array.from({length:3},async()=>{for(let job;job=queue.shift();){const t=Date.now();try{await job[1]();console.log('pass',job[0],Math.round((Date.now()-t)/1000)+' s')}catch(e){bad++;console.log('FAIL',job[0],e.message.slice(0,500))}}}))
await server.close()
process.exit(bad?1:0)
