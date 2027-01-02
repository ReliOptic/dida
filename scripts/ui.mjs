import {build} from 'esbuild'
import {pathToFileURL} from 'node:url'

// The packaged app carries no node_modules, so the main process reads answers
// through this one file.
export const buildUI=()=>build({entryPoints:['app/ui.js'],platform:'node',bundle:true,format:'cjs',
  outfile:'dist/ui.cjs',minify:true,target:'node24',legalComments:'inline'})
if(import.meta.url===pathToFileURL(process.argv[1]).href)await buildUI()
