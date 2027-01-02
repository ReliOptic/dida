// Build a self-contained browser copy for use without a server.
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const get=name=>readFile('dist/'+name,'utf8')
const css=await get('style.css')
const license=(await Promise.all(['THREE','EXIFR','HASHES','ICONS','OPENUI','ZOD'].map(n=>get(n+'-LICENSE.txt')))).join('\n')
const code=(await get('bundle.js')).replaceAll(/<\/script/gi,'<\\/script')
const hash=createHash('sha256').update(code).digest('base64')
let html=(await get('index.html'))
  .replace('<link rel="icon" href="assets/dida.png">','')
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script defer src="bundle.js"></script>','')
  .replace("script-src 'self'","script-src 'sha256-"+hash+"'")
  .replace('</body>',()=>'<!-- '+license+' -->\n<script>'+code+'</script></body>')
for(const filename of ['dida.png','grip.png']){
  const image=await readFile('dist/assets/'+filename)
  html=html.replace('assets/'+filename,'data:image/png;base64,'+image.toString('base64'))
}
await mkdir('release',{recursive:true})
await writeFile('release/Dida-6.html',html)
