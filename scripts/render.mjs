import {chromium} from 'playwright'
import {build} from 'esbuild'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import png2icons from 'png2icons'
import {sequence} from './clips.js'

const work='test-results/frames'
const dest=join(process.argv[2]||'release/character','render')
for(const dir of [work,dest])await mkdir(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--enable-unsafe-swiftshader']})
try{
  const code=await build({entryPoints:['app/animate.js'],bundle:true,globalName:'rig',write:false})
  const method=process.argv[3]
  const habits=method==='--habits',signs=method==='--signs'
  async function scene(width,density,preview=false,capture=true){
    const page=await browser.newPage()
    await page.setContent('<canvas style="width:'+width+'px"></canvas>')
    await page.addScriptTag({content:code.outputFiles[0].text})
    await page.evaluate(([d,lite,mode])=>{window.capture=window.rig.stage(document.querySelector('canvas'),mode,lite,d)},[density,preview,capture])
    const render=async(name,...params)=>{
      const data=await page.evaluate(args=>window.capture(...args),params)
      await writeFile(name,Buffer.from(data.split(',')[1],'base64'))
    }
    render.photo=async()=>{
      const data=await readFile('app/assets/dida.png','base64')
      await page.evaluate(bytes=>{
        const png=Uint8Array.from(atob(bytes),v=>v.charCodeAt(0))
        return window.capture.setFile(new File([png],'Dida.png',{type:'image/png'}))
      },data)
    }
    return render
  }
  if(!method||method==='--fallback'||method==='--stills-only'){
    const receipt=await scene(768,.69,false,'cutout')
    await receipt('app/assets/grip.png',0,'receive',.5)
    console.log('Rendered transparent placard window')
  }
  if(!method||method==='--stills-only'){
    const portrait=await scene(2048,1)
    await portrait(join(dest,'Dida-B.png'),0,'idle',0)
    const icon=await scene(1024,.69)
    await icon('app/assets/dida.png',0,'idle',0)
    const icns=png2icons.createICNS(await readFile('app/assets/dida.png'),png2icons.BICUBIC,0)
    await writeFile('art/Dida.icns',icns)
    await icon(join(dest,'Dida-B-profile.png'),0,'',0,0,0,0,-.86)
    await icon(join(dest,'Dida-B-back.png'),0,'',0,0,0,0,Math.PI)
    await icon(join(dest,'Dida-B-receive.png'),...sequence('Collect',1.25))
    await icon(join(dest,'Dida-B-nibble.png'),...sequence('Nibble',1.19))
    console.log('Finished stills and icon')
  }
  if(!method||method==='--motion-only'||habits||signs){
    const frame=await scene(habits?460:512,.02,habits||signs)
    const fps=habits||signs?16:18
    const shots=signs?[['Signs',6]]:habits?[['Habits',10.5]]:[['Collect',3.5],['Turn',6]]
    for(const [name,len] of shots){
      for(let i=0;i<fps*len;i++){
        const t=i/fps
        const angle=(t/len-.5*Math.sin(2*Math.PI*t/len)/(2*Math.PI))*Math.PI*2
        if(signs&&i===fps*2.5)await frame.photo()
        const args=signs?(t<.75?sequence('Collect',t):t<4.125?[t,'receive',t-.75]:[t,'stash',t-4.125]):
          habits?(t<3.5?sequence('Scout',t):t<7.25?sequence('Wash',t-3.5):sequence('Cache',t-7.25)):
          name==='Turn'?[t,'',0,0,0,0,angle]:sequence(name,t)
        await frame(work+'/'+name+'-'+String(i).padStart(3,'0')+'.png',...args)
        if(i%fps===0)console.log(name,t)
      }
      execFileSync('ffmpeg',['-loglevel','error','-framerate',String(fps),'-i',work+'/'+name+'-%03d.png',
        '-frames:v',String(len*fps),'-c:v','libwebp_anim','-quality','88','-compression_level','3','-loop','0','-an','-y',join(dest,'Dida-B-'+name+'.webp')])
    }
  }
}finally{await browser.close()}
