// Puts the real Mac app's own page into the prototype, next to a stand-in for
// the parts only macOS has. Nothing of the app is redrawn here.
import {createRequire} from 'node:module'
import {copyFile,mkdir,readFile,rm,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
const here=p=>fileURLToPath(new URL(p,import.meta.url)),out=here('../public/app/')
const {build}=createRequire(here('../../package.json'))('esbuild')
await rm(out,{recursive:true,force:true});await mkdir(out+'assets',{recursive:true})
const options={bundle:true,target:'es2022',format:'iife',loader:{'.svg':'text'},minify:true,legalComments:'inline'}
await build({...options,entryPoints:[here('../../app/main.js')],outfile:out+'bundle.js'})
await build({...options,entryPoints:[here('../src/stand-in.js')],outfile:out+'stand-in.js',alias:{product:here('../../app')}})
await copyFile(here('../../app/style.css'),out+'style.css')
for(const name of ['dida.png','grip.png'])await copyFile(here('../../app/assets/'+name),out+'assets/'+name)
const page=(await readFile(here('../../app/index.html'),'utf8')).replace('<script defer src="bundle.js"></script>','<script defer src="stand-in.js"></script>\n  <script defer src="bundle.js"></script>')
if(!page.includes('stand-in.js'))throw Error('The app page changed')
await writeFile(out+'index.html',page)
