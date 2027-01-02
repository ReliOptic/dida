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
    const before=await page.evaluate(()=>document.querySelector('.mac .last').dataset.at)
    await chip.click()
    await page.waitForFunction(was=>{const at=document.querySelector('.mac .last').dataset.at;return at&&at!==was},before,{timeout:20000})
    const seen=await page.evaluate(()=>Object.fromEntries([...document.querySelectorAll('.mac .last dl>div')].map(d=>[d.children[0].textContent,d.children[1].textContent])))
    assert.equal(seen['동작'],row[6],sample)
    if(row[4]==='거절')assert.equal(seen['저장'],'안 함',sample)
    else if(!['각자','지켜보기'].includes(row[4])){
      assert.equal(seen['팻말'],row[3],sample);assert.equal(seen['분류'],row[4],sample)
      assert.equal(seen['iPhone 카드'],row[7]===row[8]?row[7]:row[7]+' → '+row[8],sample)
    }
  }
  if(set==='Documents'){
    await page.locator('[data-sample]').first().click();await page.waitForTimeout(3000)
    await page.waitForFunction(()=>document.querySelector('.mac .last').textContent.includes('이미 있는 파일'),null,{timeout:9000})
  }
  assert.deepEqual(errors,[]);await close()
}
jobs['real file, pointer drag']=async()=>{
  const {page,errors,close}=await visit();await page.waitForTimeout(2500)
  const box=await page.frameLocator('.desk iframe').locator('#squirrel').boundingBox(),x=box.x+box.width*.42,y=box.y+box.height*.6
  await page.frames()[1].evaluate(()=>{const d=new DataTransfer(),b=document.getElementById('squirrel').getBoundingClientRect();d.items.add(new File(['hello from disk'],'From disk.txt',{type:'text/plain'}));for(const t of ['dragenter','dragover','drop'])document.getElementById('squirrel').dispatchEvent(new DragEvent(t,{clientX:b.x+b.width*.42,clientY:b.y+b.height*.6,dataTransfer:d,bubbles:true,cancelable:true}))})
  await page.waitForFunction(()=>document.querySelector('.mac .last').textContent.includes('From disk.txt'),null,{timeout:9000})
  await page.waitForTimeout(500)
  const chip=await page.locator('[data-sample="Acorn mark.svg"]').boundingBox()
  await page.mouse.move(chip.x+30,chip.y+20);await page.mouse.down();await page.mouse.move(chip.x+40,chip.y-60,{steps:4});await page.waitForTimeout(300);await page.mouse.move(x,y,{steps:8});await page.waitForTimeout(200);await page.mouse.up()
  await page.waitForFunction(()=>document.querySelector('.mac .last').textContent.includes('Acorn mark.svg'),null,{timeout:12000})
  await page.locator('input[type=file]').setInputFiles({name:'picked.csv',mimeType:'text/csv',buffer:Buffer.from('a,b\n1,2\n')})
  await page.waitForFunction(()=>document.querySelector('.mac .last').textContent.includes('picked.csv'),null,{timeout:12000})
  assert.deepEqual(errors,[]);await close()
}
jobs['gestures']=async()=>{
  const {page,errors,close}=await visit({},'#phone'),on=()=>page.evaluate(()=>document.querySelector('.device').dataset.screen)
  await page.evaluate(()=>didaGo('brief'));await page.waitForTimeout(900)
  // The first use starts up software graphics, which takes seconds here. Measure the second.
  await page.locator('.device .card').nth(1).click();await page.waitForTimeout(3000);await page.getByLabel('Close',{exact:true}).first().click();await page.waitForTimeout(1200)
  const frames=await page.evaluate(()=>new Promise(ok=>{const out=[];document.querySelectorAll('.device .card')[1].click();const t=performance.now();(function f(){const e=document.querySelector('[aria-label="Meetup agenda.pdf"] .origin-top-left');if(e)out.push(+(e.style.transform.match(/scale\((.+)\)/)?.[1]));performance.now()-t<900?requestAnimationFrame(f):ok(out)})()}))
  assert.ok(frames[0]<.6&&Math.abs(frames.at(-1)-1)<.02,'card grows '+frames.length+': '+frames.slice(0,3)+' … '+frames.slice(-3));assert.ok(new Set(frames).size>4,'in steps')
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
    for(const v of ['mac','phone','rate','map','spec']){await page.evaluate(v=>{location.hash=v},v);await page.waitForTimeout(500);const over=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(over<=0,width+' '+v+' runs over by '+over)}
    assert.deepEqual(errors,[]);await close()
  }
}
const rows=page=>page.evaluate(()=>[...document.querySelectorAll('.rated')].map(el=>({id:el.dataset.id,line:!!document.querySelector('[data-line="'+el.dataset.id+'"]'),other:!!el.querySelector('h3 .underline')})))
// Two strokes of different components never cross outside the screen itself.
const crossed=page=>page.evaluate(()=>{
  const lines=[...document.querySelectorAll('[data-line]')].map(g=>[g.dataset.line,g.querySelector('polyline').getAttribute('points').split(' ').map(p=>p.split(',').map(Number))])
  const side=(a,b,c)=>Math.sign((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))
  const cut=(a,b,c,d)=>side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0
  const out=[]
  lines.forEach(([n,p],i)=>lines.slice(i+1).forEach(([m,q])=>{for(const k of [0,1])for(const j of [0,1])if(cut(p[k],p[k+1],q[j],q[j+1]))out.push(n+' × '+m)}))
  const boxes=[...document.querySelectorAll('.rated')].map(e=>[e.dataset.id,e.getBoundingClientRect()]),mid=document.querySelector('.ratecentre').getBoundingClientRect()
  boxes.forEach(([n,a],i)=>{if(a.right>mid.left&&a.left<mid.right)out.push(n+' covers the screen');boxes.slice(i+1).forEach(([m,b])=>{if(a.left<b.right&&b.left<a.right&&a.top<b.bottom-1&&b.top<a.bottom-1)out.push(n+' over '+m)})})
  return out
})
for(const group of ['Mac 앱','iPhone 앱','iPhone 제안'])jobs['rate '+group]=async()=>{
  const {page,errors,close}=await visit({},'#rate'),pick=page.locator('select[aria-label=화면]')
  await page.locator('.ratebar').getByText(group,{exact:true}).click();await page.waitForTimeout(800)
  const names=await pick.locator('option').allTextContents(),bad=[]
  for(let i=0;i<names.length;i++){
    await pick.selectOption(String(i));await page.waitForTimeout(1900)
    if(await pick.inputValue()!==String(i))bad.push(names[i]+' does not open')
    for(const r of await rows(page))if(!r.line&&!r.other&&r.id!=='mac-notice')bad.push(names[i]+': '+r.id+' has no line')
    bad.push(...(await crossed(page)).map(x=>names[i]+': '+x))
    if(group==='iPhone 앱'&&await page.getByText('움직이는 판',{exact:true}).count()){
      await page.getByText('움직이는 판',{exact:true}).click();await page.waitForTimeout(1600)
      for(const r of await rows(page))if(!r.line)bad.push(names[i]+' live: '+r.id+' has no line')
      bad.push(...(await crossed(page)).map(x=>names[i]+' live: '+x))
      await page.getByText('실제 화면',{exact:true}).click()
    }
  }
  if(group==='iPhone 제안')assert.equal(await page.locator('[data-lock=LOCKED]').count(),0,'a proposal cannot be locked')
  assert.deepEqual(bad,[]);assert.deepEqual(errors,[]);await close()
}
jobs['rating is kept']=async()=>{
  const {page,errors,close}=await visit({},'#rate');await page.waitForTimeout(1800)
  const left=()=>page.locator('[data-left]').getAttribute('data-left').then(Number),all=await left()
  assert.equal(await page.locator('.marks [aria-pressed=true]').count(),0,'nothing is filled in')
  const row=page.locator('[data-id=mac-prompt]')
  await row.getByRole('button',{name:'4점'}).click();assert.equal(await left(),all,'a score alone is half')
  await row.locator('[data-lock=LOCKED]').click();assert.equal(await left(),all-1)
  await page.reload();await page.waitForSelector('[data-id=mac-prompt]')
  assert.equal(await left(),all-1,'kept after reopening');assert.equal(await row.locator('[aria-pressed=true]').count(),2)
  await row.locator('[data-lock=LOCKED]').click();assert.equal(await left(),all,'a second press takes it back')
  await page.locator('[data-id=mac-squirrel] h3 button').first().click();await page.keyboard.press('5');await page.keyboard.press('q')
  assert.equal(await left(),all-1,'by keyboard')
  await page.locator('.ratebar').getByText('써 보기',{exact:true}).click()
  assert.equal(await page.locator('.lines,.rated').count(),0,'no lines while trying')
  const app=page.frameLocator('.rate iframe')
  await app.locator('#squirrel').click();await app.getByText('Today',{exact:true}).waitFor()
  assert.deepEqual(errors,[]);await close()
}
jobs['talk']=async()=>{
  const {page,errors,close}=await visit();await page.waitForTimeout(1800)
  const app=page.frameLocator('.desk iframe'),field=app.locator('#promptText'),last=app.locator('.turn').last()
  await app.locator('#promptToggle').click();await field.fill('What needs an answer this week?');await field.press('Enter')
  await last.locator('.figure').waitFor({timeout:15000});await last.locator('.thing').first().waitFor({timeout:15000})
  await field.fill('Draft the reply');await field.press('Enter');await last.locator('.choices button').first().waitFor({timeout:15000})
  await last.locator('.choices button').first().click();await last.locator('.draft').waitFor({timeout:20000})
  await field.fill('여행 비용 얼마 썼어?');await field.press('Enter');await last.locator('.bars').waitFor({timeout:15000})
  assert.equal(await app.locator('.turn').count(),4)
  await app.locator('#endTalk').click();assert.equal(await app.locator('.turn').count(),0)
  assert.deepEqual(errors,[]);await close()
}
jobs['month and sync']=async()=>{
  const {page,errors,close}=await visit({},'#phone');await page.evaluate(()=>didaGo('brief'));await page.waitForTimeout(900)
  const seen=()=>page.evaluate(()=>{const s=document.querySelector('.strip').getBoundingClientRect();return [...document.querySelectorAll('.month')].filter(m=>{const b=m.getBoundingClientRect();return b.right>s.left+8&&b.left<s.right}).map(m=>m.textContent)})
  for(const x of [1e5,1900,1400,900,300,0]){await page.evaluate(x=>document.querySelector('.strip').scrollTo({left:x,behavior:'instant'}),x);await page.waitForTimeout(60);assert.ok((await seen()).length,'a month shows at '+x)}
  await page.locator('[data-part=day]').click();await page.waitForTimeout(700)
  const name=()=>page.locator('[data-part=month] b').first().textContent(),first=await name()
  await page.getByLabel('Previous month').click();await page.waitForTimeout(300);assert.notEqual(await name(),first)
  await page.locator('[data-part=month] .turnmonth button').nth(9).click();await page.waitForTimeout(700)
  assert.equal(await page.locator('[data-part=month]').count(),0);assert.match(await page.locator('[data-part=day]').textContent(),/10$/)
  await page.locator('[data-part=sync]').click();assert.equal(await page.locator('[data-part=sync]').getAttribute('data-sync'),'busy')
  await page.waitForFunction(()=>document.querySelector('[data-part=sync]').dataset.sync==='done',null,{timeout:5000})
  assert.deepEqual(errors,[]);await close()
}
jobs['ahead, sources and shortcuts']=async()=>{
  const {page,errors,close}=await visit({},'#phone'),open=async id=>{await page.evaluate(id=>didaGo(id),id);await page.waitForTimeout(900)},phone=page.locator('.device')
  await open('brief');assert.equal(await phone.locator('[data-event]').count(),3);assert.ok(await phone.locator('[data-event]').first().locator('.size-8').count(),'the lease call brings its file')
  const faint=await phone.locator('[data-later]').evaluateAll(a=>a.map(x=>+getComputedStyle(x).opacity))
  assert.equal(faint.length,45);assert.ok(faint[0]<.73&&faint.at(-1)>=.54&&faint.every((x,i)=>!i||x<=faint[i-1]),'days fade as they go')
  await phone.locator('[data-later]').nth(2).click();await page.waitForTimeout(500);assert.match(await phone.locator('[data-part=count]').textContent(),/2planned/)
  await phone.locator('[data-part=day]').click();await page.waitForTimeout(700);await page.getByLabel('Next month').click();await page.waitForTimeout(300)
  assert.equal(await phone.locator('.turnmonth button:disabled').count(),0);const cell=await phone.locator('.turnmonth button').first().boundingBox();assert.ok(cell.width>=44&&cell.height>=44,'a day is a full target');assert.match(await phone.locator('[data-part=month] b').first().textContent(),/^[A-Z]/)
  await open('collect');assert.ok(await phone.getByText('Share sheet').isVisible());assert.equal(await phone.getByText('Downloads').count(),0,'the Mac stays out of the way')
  await open('macs');assert.equal(await phone.getByRole('switch').count(),3)
  await open('gcal');await phone.getByRole('switch').first().click();await open('event');await open('brief');assert.equal(await phone.locator('[data-event]').count(),0);await phone.getByText('Show what’s ahead').click();assert.equal(await phone.locator('[data-event]').count(),3)
  await open('flow');await phone.getByRole('button',{name:/^Try it now/}).first().click();await page.waitForTimeout(1800);await open('flows');assert.match(await phone.locator('[data-flow=shot]').textContent(),/Just now/)
  assert.deepEqual(errors,[]);await close()
}
jobs['library shows what was kept']=async()=>{
  const {page,errors,close}=await visit({viewport:{width:1440,height:970}},'#phone'),phone=page.locator('.device')
  await page.evaluate(()=>didaGo('brief'));await page.waitForTimeout(1500)
  const doc=await phone.locator('.card[aria-label="Meetup agenda.pdf"]').boundingBox(),exits=await phone.locator('[data-exit=read]').boundingBox()
  assert.ok(doc.y+doc.height<=exits.y+1,'the collected document is clear of the buttons: '+(doc.y+doc.height)+' '+exits.y)
  await page.evaluate(()=>didaGo('library'));await page.waitForTimeout(900)
  assert.ok(await phone.locator('[data-part=papers] .card').count()>3);assert.match(await phone.locator('[data-part=papers] .card').first().textContent(),/Welcome and introductions/)
  for(const [kind,look] of [['Photos',/photo|video/],['Files',/text|slides|table|document/],['Links',/link|note/]]){
    await phone.locator('[aria-label=Type]').getByText(kind,{exact:true}).click();await page.waitForTimeout(700)
    const looks=await phone.locator('[data-part=tiles] .card').evaluateAll(xs=>xs.map(x=>x.dataset.look));assert.ok(looks.length>2&&looks.every(x=>look.test(x)),kind+' '+looks);assert.equal(await phone.locator('[data-part=papers]').count(),0)
  }
  await phone.locator('[data-part=tiles] .card').first().click();await page.waitForTimeout(900);assert.ok(await phone.getByText('Saved',{exact:true}).count())
  assert.deepEqual(errors,[]);await close()
}
jobs['brief goes somewhere']=async()=>{
  const {page,errors,close}=await visit({},'#phone'),phone=page.locator('.device'),open=async id=>{await page.evaluate(id=>didaGo(id),id);await page.waitForTimeout(900)},exit=n=>phone.locator('[data-exit='+n+']')
  await open('brief');for(const n of ['read','tiffin','ai']){const b=await exit(n).boundingBox();assert.ok(b.height>=44&&b.width>=44,n)}
  const head=await phone.locator('[data-part=stage]').boundingBox();assert.ok(head.height<=180,'the day starts near the top')
  const over=async()=>page.evaluate(()=>{const r=q=>document.querySelector('.device '+q).getBoundingClientRect(),pet=r('[data-part=pet] img');return [pet.left-r('[data-part=day]').right,pet.left-r('[data-part=count]').right,r('[data-part=sync]').left-pet.right]})
  assert.ok((await over()).every(x=>x>=0),'Dida stands clear '+await over())
  await phone.locator('[data-part=strip] [aria-pressed=false]:not([data-later])').last().click();await page.waitForTimeout(600);assert.ok((await over()).every(x=>x>=0),'and next to Yesterday '+await over())
  await open('ahead');assert.ok((await over()).every(x=>x>=0),'and next to a day ahead '+await over());assert.equal(await phone.locator('[data-part=exits]').count(),0)
  await open('read');await open('brief');assert.ok(await phone.locator('[data-part=exits] button').count()<=3);await exit('tiffin').click();await page.waitForTimeout(900)
  const work=phone.locator('[data-part=work]');assert.match(await work.textContent(),/January|February|March|April|May|June|July|August|September|October|November|December/);await page.waitForFunction(()=>document.querySelector('[data-part=work]').ariaValueNow==='2',null,{timeout:15000})
  const wide=await work.boundingBox();for(let i=0;i<2;i++){await page.mouse.click(wide.x+wide.width*.8,wide.y+200);await page.waitForTimeout(500)}assert.match(await work.textContent(),/Dinner/);await page.mouse.move(wide.x+300,wide.y+200);await page.mouse.down();await page.mouse.move(wide.x+60,wide.y+200,{steps:4});await page.waitForTimeout(400);assert.doesNotMatch(await work.textContent(),/Dinner/,'a finger turns the hours back');await page.mouse.up();await phone.getByLabel('Close').click();await page.waitForTimeout(900);assert.equal(await work.count(),0)
  await open('hand');const text=await phone.locator('[data-part=hand-text]').textContent();await phone.getByRole('button',{name:'Claude'}).click();assert.match(text,/^Here is my Dida brief/)
  await page.evaluate(()=>didaGo('brief'));await page.waitForTimeout(600)
  await page.evaluate(()=>didaGo('read'));await page.waitForTimeout(600);assert.ok(await phone.locator('[data-part=read] .card').count());assert.equal(await phone.locator('[data-part=read] [data-exit]').count()>0,true)
  assert.deepEqual(errors,[]);await close()
}
// Keyboard and file picker only, the way an agent's browser works.
jobs['web for people and agents']=async()=>{
  for(const width of [1280,400]){
    const {page,errors,close}=await visit({viewport:{width,height:900}},'#web')
    await page.waitForSelector('.webpage');const wide=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(wide<=0,'no sideways scroll at '+width)
    await page.getByLabel('Add files').setInputFiles({name:'Notes from the web.txt',mimeType:'text/plain',buffer:Buffer.from('web '+width)})
    await page.getByRole('status').getByText('Saved to today').waitFor();assert.ok(await page.locator('.webcards').getByText('Notes from the web.txt').count())
    await page.getByLabel('Add files').setInputFiles({name:'Again.txt',mimeType:'text/plain',buffer:Buffer.from('web '+width)});await page.getByText('Already here').waitFor()
    const box=page.getByLabel('Find, or paste a link');await box.fill('https://example.com/agenda');await box.press('Enter');await page.getByRole('status').getByText('example.com').waitFor()
    await box.fill('lease');assert.ok(await page.locator('.webcards .card').count());await box.fill('')
    await page.getByRole('tab',{name:'에이전트'}).or(page.getByRole('radio',{name:'에이전트'})).first().click();assert.equal(await page.locator('[data-part=code]').textContent(),'47 29')
    await page.getByText('Show it on the iPhone').click();await page.waitForTimeout(900);await page.getByRole('button',{name:/^Let it in/}).first().click();await page.waitForTimeout(2200)
    assert.ok(await page.locator('.device').getByText('Pickle').count());await page.evaluate(()=>{location.hash='web'});await page.waitForSelector('.webpage')
    assert.equal(await page.getByText(/delete/i).count(),0);assert.deepEqual(errors,[]);await close()
  }
}
jobs['without WebGL']=async()=>{
  const {page,errors,close}=await visit({},'',['--disable-3d-apis']);await page.waitForTimeout(1200)
  await page.locator('[data-sample="Screenshot.png"]').click()
  await page.waitForFunction(()=>document.querySelector('.mac .last').textContent.includes('fe30')||document.querySelector('.mac .last dl'),null,{timeout:12000})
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
