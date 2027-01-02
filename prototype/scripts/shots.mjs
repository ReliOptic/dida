// Takes the pictures of the screen map from the running prototype.
import {createRequire} from 'node:module'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
const {chromium}=createRequire(import.meta.url)('playwright')
const out=new URL('../public/map/',import.meta.url)
await mkdir(out,{recursive:true})
const server=await createServer({server:{port:4190,fs:{allow:['..']}},logLevel:'error'})
await server.listen()
const launch=()=>chromium.launch({executablePath:process.env.CHROMIUM,args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']})
const only=process.argv.slice(2)
await Promise.all(['light','dark','wire'].map(async look=>{
  const browser=await launch()
  const began=Date.now(),page=await browser.newPage({viewport:{width:1300,height:970},colorScheme:look==='dark'?'dark':'light',reducedMotion:'reduce'})
  page.on('pageerror',e=>console.log(look,e.message))
  await page.goto('http://localhost:4190/#phone')
  await page.waitForSelector('.device')
  await page.addStyleTag({content:'.device{border-radius:0!important;box-shadow:none!important}'})
  const {screens}=await page.evaluate(()=>import('/src/data.js').then(m=>({screens:m.screens.map(s=>s.id)})))
  if(look==='wire')await page.getByLabel('와이어프레임으로 보기').check()
  for(const id of only.length?only:screens){
    await page.evaluate(id=>window.didaGo(id),id)
    await page.waitForTimeout(1100)
    if(id==='search'){await page.locator('.device input').first().click();await page.waitForTimeout(1900)}
    const png=await page.locator('.device').screenshot()
    const data=await page.evaluate(async b64=>{
      const img=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob()),c=new OffscreenCanvas(img.width,img.height)
      c.getContext('2d').drawImage(img,0,0)
      const b=new Uint8Array(await (await c.convertToBlob({type:'image/webp',quality:.82})).arrayBuffer())
      let s='';for(const x of b)s+=String.fromCharCode(x)
      return btoa(s)
    },png.toString('base64'))
    await writeFile(new URL(id+'-'+look+'.webp',out),Buffer.from(data,'base64'))
  }
  console.log(look,Math.round((Date.now()-began)/1000)+' s')
  await browser.close()
}))
await server.close()
