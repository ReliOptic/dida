import {packager} from '@electron/packager'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {rm} from 'node:fs/promises'

for(const arch of ['arm64','x64']){
  const [dir]=await packager({
    dir:'.',out:'release',overwrite:true,name:'Dida',platform:'darwin',arch,
    appVersion:'0.6.0',buildVersion:'6002',
    appBundleId:'com.relioptic.dida',appCategoryType:'public.app-category.productivity',
    extendInfo:{LSUIElement:true,NSDocumentsFolderUsageDescription:'선택한 파일을 Dida에 보관합니다.'},
    asar:true,icon:'art/Dida.icns',electronZipDir:process.env.ELECTRON_ZIP_DIR,
    ignore:[/^\/(?!(?:app|desktop|dist)(?:\/|$)|package\.json$)/,
      /^\/app\/(?!(?:files|archive)\.js$)/,/^\/desktop\/(?![a-z]+\.cjs$)/],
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
  await rm(resolve('release/Dida-6-'+arch+'.zip'),{force:true})
  execFileSync('zip',['-q','-r','-y','-1',resolve('release/Dida-6-'+arch+'.zip'),'Dida.app'],{cwd:dir})
  console.log('Packaged Dida for '+arch)
}
