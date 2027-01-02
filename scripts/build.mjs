import {build} from 'esbuild'
import {compileGlass} from './glass.mjs'
import {buildUI} from './ui.mjs'
import {copyFile, mkdir, readFile, rm, writeFile} from 'node:fs/promises'
import {createServer} from 'node:http'
import {watch} from 'node:fs'
import {join} from 'node:path'

async function bundle(){
  await mkdir('dist',{recursive:true})
  const result = await build({
    entryPoints:['app/main.js'], bundle:true, target:'es2022', format:'iife',
    loader:{'.svg':'text'}, minify:true, write:false, legalComments:'inline'
  })
  await copyFile('app/index.html','dist/index.html')
  await copyFile('app/style.css','dist/style.css')
  await writeFile('dist/bundle.js',result.outputFiles[0].contents)
}
await mkdir('dist/assets',{recursive:true})
// dist is ignored by git. Supply the desktop client's secret from a local
// file downloaded from Google Cloud, or from a CI secret. Never commit it.
const {DIDA_GOOGLE_OAUTH,DIDA_GOOGLE_CLIENT_SECRET}=process.env
let google={client_secret:DIDA_GOOGLE_CLIENT_SECRET}
if(DIDA_GOOGLE_OAUTH){
  const {client_id,client_secret}=JSON.parse(await readFile(DIDA_GOOGLE_OAUTH,'utf8')).installed
  google={client_id,client_secret}
}
await rm('dist/google.json',{force:true})
if(google.client_secret)await writeFile('dist/google.json',JSON.stringify(google),{mode:0o600})
else console.log('Google Drive sign-in is off in this build: no client secret was supplied.')
if(process.platform==='darwin')compileGlass(process.arch,'dist/glass.node')
// Keep EXIF parsing available to the desktop collector without a web request.
await build({entryPoints:['exifr'],platform:'node',bundle:true,format:'cjs',
  outfile:'dist/exif.cjs',minify:true,target:'node24'})
await buildUI()
for(const name of ['dida.png','grip.png'])await copyFile('app/assets/'+name,'dist/assets/'+name)
await copyFile('node_modules/three/LICENSE','dist/THREE-LICENSE.txt')
await copyFile('node_modules/exifr/LICENSE','dist/EXIFR-LICENSE.txt')
await copyFile('node_modules/@openuidev/lang-core/LICENSE','dist/OPENUI-LICENSE.txt')
await copyFile('node_modules/zod/LICENSE','dist/ZOD-LICENSE.txt')
await copyFile('node_modules/@noble/hashes/LICENSE','dist/HASHES-LICENSE.txt')
const iconLicenses=['app/icons/SOURCES.txt','app/icons/TABLER-LICENSE.txt','node_modules/lucide/LICENSE']
await writeFile('dist/ICONS-LICENSE.txt',(await Promise.all(iconLicenses.map(p=>readFile(p,'utf8')))).join('\n'))
await bundle()
if(process.argv.includes('--serve')){
  let timer
  watch('app',()=>{clearTimeout(timer);timer=setTimeout(()=>bundle().catch(console.error),150)})
  const types={'index.html':'text/html','style.css':'text/css','bundle.js':'text/javascript'}
  types['assets/dida.png']=types['assets/grip.png']='image/png'
  createServer(async(req,res)=>{
    const path = new URL(req.url, 'http://localhost').pathname.slice(1) || 'index.html'
    if(!Object.hasOwn(types,path))return res.writeHead(404).end()
    res.setHeader('Content-Type',types[path]+'; charset=utf-8')
    res.setHeader('Cache-Control','no-store')
    res.end(await readFile(join('dist',path)))
  }).listen(3000,'0.0.0.0')
}
