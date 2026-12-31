// Re-import all five binaries into a browser decoder, including embedded
// textures, then replay every frame against the source rig.
import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'

const root=resolve(process.argv[2]||'release/character')
const files=['model/Dida-B-Lite','model/Dida-B','extras/Acorn','extras/Cape','extras/Plume']
const code=await build({entryPoints:['test/roundtrip.js'],bundle:true,globalName:'runner',write:false})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage()
  await page.route('http://dida.test/**',async route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html>'})
    if(!files.some(f=>path==='/'+f+'.glb'))return route.abort()
    await route.fulfill({contentType:'model/gltf-binary',path:resolve(root,path.slice(1))})
  })
  await page.goto('http://dida.test/')
  await page.addScriptTag({content:code.outputFiles[0].text})
  const proofs=process.argv.includes('--proofs')
  if(proofs)await mkdir(resolve(root,'render'),{recursive:true})
  for(const file of files){
    const checks=await page.evaluate(file=>window.runner.verify(file),file)
    console.log(file,JSON.stringify(checks))
    if(proofs){
      const png=await page.evaluate(file=>window.runner.proof(file),file)
      const name=file==='model/Dida-B'?'Dida-B-detail':file.split('/')[1]
      await writeFile(resolve(root,'render',name+'.png'),Buffer.from(png.split(',')[1],'base64'))
    }
  }
}finally{await browser.close()}
