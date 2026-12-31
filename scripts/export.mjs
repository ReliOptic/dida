import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

const dest=process.argv[2]||'release/character'
for(const part of ['model','extras'])await mkdir(join(dest,part),{recursive:true})
const code=await build({entryPoints:['scripts/exporter.js'],bundle:true,globalName:'rig',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM})
try{
  const page=await browser.newPage()
  page.on('console',msg=>console.log(msg.text().slice(0,280)))
  page.on('pageerror',e=>console.error(e))
  await page.exposeFunction('writeAsset',async(name,data,first)=>{
    if(!/^(model|extras)\/[a-zA-Z0-9-]+\.glb$/.test(name))throw Error('Invalid output')
    await writeFile(join(dest,name),Buffer.from(data,'base64'),{flag:first?'w':'a'})
    if(first)console.log('Writing',name)
  })
  await page.addScriptTag({content:code.outputFiles[0].text})
  const partsOnly=process.argv.includes("--parts-only")
  if(!partsOnly)await page.evaluate(()=>window.rig.exportDida(false))
  await page.evaluate(parts=>window.rig.exportDida(true,parts),partsOnly)
}finally{await browser.close()}
