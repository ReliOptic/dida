import {compileGlass} from './glass.mjs'
import {packager} from '@electron/packager'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {mkdtemp,rm,symlink} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'

for(const arch of ['arm64','x64']){
  const [dir]=await packager({
    dir:'.',out:'release',overwrite:true,name:'Dida',platform:'darwin',arch,
    appVersion:'0.6.0',buildVersion:'6006',
    appBundleId:'com.relioptic.dida',appCategoryType:'public.app-category.productivity',
    extendInfo:{
      LSUIElement:true,
      NSDesktopFolderUsageDescription:'직접 선택한 데스크탑 폴더에서 지정한 종류의 새 자료를 찾아 복사합니다.',
      NSDownloadsFolderUsageDescription:'직접 선택한 다운로드 폴더에서 지정한 종류의 새 자료를 찾아 복사합니다.',
      NSDocumentsFolderUsageDescription:'선택한 문서와 폴더의 자료를 Dida에 보관합니다.'
    },
    asar:true,icon:'art/Dida.icns',electronZipDir:process.env.ELECTRON_ZIP_DIR,
    ignore:[/^\/dist\/glass\.node$/,/^\/(?!(?:app|desktop|dist)(?:\/|$)|package\.json$)/,
      /^\/app\/(?!(?:files|archive|layout)\.js$)/,/^\/desktop\/(?![a-z]+\.cjs$)/],
    prune:false
  })
  if(process.platform==='darwin'){
    compileGlass(arch,resolve(dir,'Dida.app/Contents/Resources/glass.node'))
    execFileSync('codesign',['--force','--deep','--sign','-',dir+'/Dida.app'])
  } else if(process.env.RCODESIGN){
    execFileSync(process.env.RCODESIGN,['sign',dir+'/Dida.app'],{stdio:'inherit'})
    // Ad-hoc builds have no CMS identity. Inspect the embedded CodeDirectory.
    const info=execFileSync(process.env.RCODESIGN,['print-signature-info',dir+'/Dida.app/Contents/MacOS/Dida'],{encoding:'utf8'})
    if(!info.includes('CodeSignatureFlags(ADHOC)')||!info.includes('identifier: com.relioptic.dida'))throw Error('Missing ad-hoc signature')
  }
  await rm(resolve('release/Dida-6-'+arch+'.zip'),{force:true})
  execFileSync('zip',['-q','-r','-y','-1',resolve('release/Dida-6-'+arch+'.zip'),'Dida.app'],{cwd:dir})
  if(process.platform==='darwin'){
    // The disk image only holds the app and a shortcut to Applications.
    const image=resolve('release/Dida-6-'+arch+'.dmg'),stage=await mkdtemp(join(tmpdir(),'dida-dmg-'))
    execFileSync('ditto',[dir+'/Dida.app',join(stage,'Dida.app')])
    await symlink('/Applications',join(stage,'Applications'))
    execFileSync('hdiutil',['create','-quiet','-ov','-volname','Dida','-srcfolder',stage,'-format','UDZO',image])
    await rm(stage,{recursive:true,force:true})
  }
  console.log('Packaged Dida for '+arch)
}
