import {packager} from '@electron/packager'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'

for(const arch of ['arm64','x64']){
  const [dir]=await packager({
    dir:'.',out:'release',overwrite:true,name:'Dida',platform:'darwin',arch,
    appBundleId:'com.relioptic.dida',appCategoryType:'public.app-category.productivity',
    extendInfo:{LSUIElement:true,NSDocumentsFolderUsageDescription:'선택한 파일을 Dida에 보관합니다.'},
    asar:true,icon:'art/Dida.icns',electronZipDir:process.env.ELECTRON_ZIP_DIR,
    ignore:[/^\/(?:test|scripts|art|docs|ios|release|node_modules|test-results|\.git)(?:\/|$)/,
      /^\/app\/(?!(?:files|archive)\.js$)/,/^\/\.github/,/^\/(README.md|package-lock.json|\.gitignore)$/],
    prune:false
  })
  if(process.platform==='darwin'){
    execFileSync('codesign',['--force','--deep','--sign','-',dir+'/Dida.app'])
  } else if(process.env.RCODESIGN){
    execFileSync(process.env.RCODESIGN,['sign',dir+'/Dida.app'],{stdio:'inherit'})
    // Ad-hoc builds have no CMS identity. Inspect the embedded CodeDirectory.
    const info=execFileSync(process.env.RCODESIGN,['print-signature-info',dir+'/Dida.app/Contents/MacOS/Dida'],{encoding:'utf8'})
    if(!info.includes('CodeSignatureFlags(ADHOC)')||!info.includes('identifier: com.relioptic.dida'))throw Error('Missing ad-hoc signature')
  }
  execFileSync('zip',['-q','-r','-y','-1',resolve('release/Dida-2-'+arch+'.zip'),'Dida.app'],{cwd:dir})
  console.log('Packaged Dida for '+arch)
}
