import {execFileSync} from 'node:child_process'
import {dirname,resolve} from 'node:path'
import {existsSync} from 'node:fs'

// Node-API's stable C ABI lets both Electron slices use the installed Node
// headers. No node-gyp, unsigned downloads or private compositor APIs.
export function compileGlass(arch,output){
  const headers=process.env.NODE_INCLUDE_DIR||resolve(dirname(process.execPath),'../include/node')
  if(!existsSync(resolve(headers,'node_api.h')))throw Error('Set NODE_INCLUDE_DIR to the directory containing node_api.h')
  execFileSync('xcrun',['clang','-fobjc-arc','-O2','-arch',arch==='x64'?'x86_64':'arm64',
    '-mmacosx-version-min=12.0','-DNAPI_VERSION=8','-I',headers,
    '-bundle','-undefined','dynamic_lookup','-framework','AppKit','-framework','QuartzCore',
    'desktop/glass.m','-o',output],{stdio:'inherit'})
  execFileSync('codesign',['--force','--sign','-',output],{stdio:'inherit'})
}
