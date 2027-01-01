import {connectDrop} from './drop.js'
import {inside,plan,join,category} from './files.js'
import {dayOf,briefFor,validDay,linkInfo} from './archive.js'
import {captureDay} from './prepare.js'
import {player} from './player.js'
import {preview,exportPreview} from './preview.js'
import {signs,paintSign} from './sign.js'
import {durationOf} from './animate.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const mac=window.mac, pet=$('squirrel'), box=$('box'), stage=$('stage')
for(const el of document.querySelectorAll('[data-icon]'))el.prepend(icon(el.dataset.icon))
if(mac){
  document.body.classList.add('native')
  mac.onPosition(({x,y,left})=>{
    stage.style.setProperty('--x',x+'px')
    stage.style.setProperty('--y',y+'px')
    box.classList.toggle('left',left)
  })
  $('reveal').hidden=$('quit').hidden=false
  $('sourcesTitle').textContent='자동 수집'
}
const dida=player($('character'),$('still'))
mac?.onNearby((x,y)=>{if(!holding&&!pet.hasAttribute('data-receiving'))dida.point(x,y)})
let state={items:[],label:''}, parent='', page='home', busy=false
let toastTimer,holding=false,driveFrom='home',demoTimer
const preferences={track:true,frequency:'normal',auto:false,daily:false}
const rates=[...document.querySelectorAll('[data-rate]')]
const demos=[...document.querySelectorAll('[data-play]')]
try{
  const saved=JSON.parse(localStorage.getItem('dida-preferences'))||{}
  if(rates.some(button=>button.dataset.rate===saved.frequency))preferences.frequency=saved.frequency
  for(const id of ['track','auto','daily'])if(typeof saved[id]==='boolean')preferences[id]=saved[id]
}catch{}
function applySettings(save=false){
  for(const b of rates)b.setAttribute('aria-pressed',String(preferences.frequency===b.dataset.rate))
  for(const id of ['track','auto','daily'])$(id).checked=preferences[id]
  dida.configure?.(preferences)
  if(save)try{localStorage.setItem('dida-preferences',JSON.stringify(preferences))}
  catch{message('이번 실행에만 적용돼요')}
}
applySettings()
for(const b of rates)b.onclick=()=>{
  preferences.frequency=b.dataset.rate
  applySettings(true)
}
for(const id of ['track','auto','daily'])$(id).onchange=()=>{
  if(mac&&id==='daily')return run('options',{daily:$(id).checked})
  preferences[id]=$(id).checked
  applySettings(true)
  if(id==='daily')render('drive')
}
function endDemo(){
  clearTimeout(demoTimer)
  for(const b of demos)b.classList.remove('playing')
}
for(const b of demos)b.onclick=()=>{
  if(busy)return
  if(holding)releaseSigns()
  if($('character').hidden)return message('3D 동작에는 WebGL 2가 필요해요')
  endDemo()
  b.classList.add('playing')
  const name=b.dataset.play
  dida.act(name,true)
  demoTimer=setTimeout(endDemo,1000*durationOf[name])
}
function isDaily(){return mac?!!state.options?.daily:preferences.daily}
function cloudStatus(){
  if(state.cloud.error)return 'Google Drive · 연결 확인'
  const pending=state.items.filter(f=>!f.folder&&f.syncedDigest!==f.digest).length
  if(pending)return 'Google Drive · '+pending+'개 대기'
  return state.cloud.rootId?'Google Drive · 연결됨':'Google Drive · 연결 중'
}
function shortLocation(){
  return state.external?state.label.split('/').slice(-2).map(x=>x.trim()).join(' / '):state.label
}

function message(text,ms=2100){
  clearTimeout(toastTimer)
  $('notice').textContent=text
  $('notice').hidden=!text
  toastTimer=setTimeout(()=>$('notice').hidden=true,ms)
}
function error(e){
  if(e.name==='AbortError')return
  if(box.hidden)toggle(true)
  if(state.locked)render('drive')
  $('issue').textContent=e.message||'저장할 수 없어요. 파일과 저장 위치를 확인해 주세요.'
  $('issue').hidden=false
}
function item(tag,text,cls){
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
function render(next='home'){
  if(next==='drive'&&page!=='drive')driveFrom=page==='settings'?'settings':'home'
  page=next
  const current=parent?parent.split('/').at(-1):'Dida'
  const children=inside(state.items,parent)
  const jobs=plan(state.items.filter(x=>!x.report),parent)
  const home=page==='home'
  const titles={home:current,sort:'자동 정리',folder:'새 폴더',drive:'저장 위치',settings:'디다 설정',brief:'데일리 브리프',sources:'자료 연결'}
  $('heading').textContent=titles[page]
  $('back').hidden=home&&!parent
  document.querySelector('.brand').hidden=!$('back').hidden
  $('home').hidden=!home
  $('settings').hidden=!home
  $('preferences').hidden=page!=='settings'
  $('sort').disabled=!!state.cloud&&/^\d{4}\/\d\d\/\d\d\//.test(parent)
  $('detail').hidden=!['drive','sort','folder'].includes(page)
  $('description').hidden=false
  $('sources').hidden=page!=='sources'
  if(page==='sources')renderSources()
  else $('sourceToken').value=''
  $('brief').hidden=page!=='brief'
  if(page==='brief')renderBrief()
  $('dest').textContent=shortLocation()
  $('prefsStorage').title=state.label
  $('issue').hidden=true
  $('make').hidden=page!=='folder'
  $('driveOptions').hidden=page!=='drive'
  $('daily').checked=isDaily()
  $('daily').disabled=!!state.cloud
  $('confirm').hidden=true
  for(const id of ['local','migrate','authorize','export','topwindow'])$(id).hidden=true
  $('review').replaceChildren()
  if(home){
    $('todayCount').textContent=currentBrief(dayOf()).entries.length+'개'
    const count=children.filter(f=>!f.folder).length
    $('amount').textContent='폴더 '+(children.length-count)+'개 · 파일 '+count+'개'
    $('location').textContent=state.cloud?cloudStatus():state.locked?'폴더 권한 다시 허용':state.external?shortLocation():'Google Drive에 모으기'
    $('drive').title=state.external?'저장 위치 변경 · '+state.label:'저장 위치 선택'
    $('files').replaceChildren()
    if(!children.length){
      $('files').append(item('p','디다에게 파일을 끌어다 놓으세요.','empty'))
    }
    for(const child of children){
      const row=item('button','','file')
      const fileAction=mac?'Finder에서 보기':'내려받기'
      row.title=child.name+(child.folder?'':' · '+fileAction)
      row.append(icon(child.folder?'folder':'file'),item('span',child.name),
        icon(child.folder||mac?'next':'down'))
      if(state.cloud&&!child.folder){
        const badge=item('small',child.error?'재시도':child.remoteId?'Drive 확인':'대기 중')
        badge.className=child.error?'failed':''
        row.insertBefore(badge,row.lastChild)
      }
      row.onclick=()=>{
        if(state.cloud&&child.error)return run('sync')
        if(child.folder){parent=join(parent,child.name);render()}
        else run('file',{id:child.id})
      }
      $('files').append(row)
    }
  }
  if(page==='folder'){
    $('description').textContent='‘'+current+'’ 안에 폴더를 만들어요.'
    $('name').value=''
    $('name').focus()
  }
  if(page==='sort'){
    $('description').textContent=jobs.length?
      '이 폴더에 있는 파일 '+jobs.length+'개를 종류별로 나눠요.':
      '정리할 파일이 없어요. 하위 폴더의 파일은 그대로 둬요.'
    const counts=new Map()
    for(const job of jobs)counts.set(job.to,(counts.get(job.to)||0)+1)
    for(const [name,count] of counts){
      const row=item('div','','summary')
      row.append(icon('folder'),item('span',name),item('span',count+'개'))
      $('review').append(row)
    }
    if(jobs.length)confirmButton('정리하기',()=>run('organize'))
  }
  if(page==='drive'){
    const canPick=mac||window.showDirectoryPicker&&window.self===window.top
    const intro=''
    $('currentStorage').textContent=shortLocation()
    $('driveState').textContent=state.cloud?(state.cloud.email+' · '+(state.cloud.error||cloudStatus())):
      (isDaily()?'촬영일 또는 수집일 기준으로 보관합니다.':'열어 둔 폴더에 저장합니다.')
    $('cloudSettings').hidden=!mac
    $('googleLogin').textContent=state.cloud?'Google 계정 다시 연결':'Google Drive 직접 연결'
    $('syncDrive').hidden=$('disconnect').hidden=!state.cloud
    $('driveFolder').hidden=!state.cloud?.rootId
    $('oauthSetup').hidden=true
    $('description').hidden=!!state.cloud
    if(state.cloud){
      $('local').hidden=false
      return
    }
    $('local').hidden=!state.external
    $('local').textContent=(mac?'이 Mac':'브라우저')+' 보관함으로 돌아가기'
    $('authorize').hidden=!state.locked
    if(canPick){
      $('description').textContent=intro+(state.locked?'선택한 폴더에 저장하려면 쓰기 권한을 다시 허용하세요.':
        '파일을 놓으면 선택한 위치의 Dida 폴더에 복사해요. Google Drive로 동기화하려면 데스크톱용 Drive 안의 폴더를 선택하세요.')
      $('migrate').hidden=!!state.external||!state.items.length
      $('include').checked=false
      $('export').hidden=!!mac||$('migrate').hidden
      confirmButton('저장 폴더 선택',()=>run('connect',{include:$('include').checked}))
    }else{
      $('description').textContent=intro+'폴더를 연결하려면 Mac 앱이나 Chrome 또는 Edge의 새 창에서 디다를 여세요.'
      if(window.self!==window.top){
        $('topwindow').hidden=false
        $('topwindow').href=location.href
      }
    }
  }
}
let watching=false,adding=false
const modeNames={papers:'사진과 문서',pdf:'PDF',photos:'사진',screenshots:'스크린샷',documents:'문서'}
async function loginSetting(enabled){
  try{
    const result=await mac.command('launchAtLogin',{enabled})
    $('loginSetting').hidden=!result?.available
    $('launchAtLogin').checked=!!result?.enabled
    if(typeof enabled==='boolean'&&result?.enabled!==enabled)message('시스템 설정의 로그인 항목을 확인하세요')
  }catch(e){error(e)}
}
$('launchAtLogin').onchange=()=>loginSetting($('launchAtLogin').checked)
if(mac)loginSetting()
function renderSources(){
  $('sourceTabs').hidden=!mac
  $('shareForm').hidden=watching
  $('connections').hidden=!watching
  $('oneLink').setAttribute('aria-pressed',String(!watching))
  $('watchLinks').setAttribute('aria-pressed',String(watching))
  if(!watching){
    $('sourceToken').value=''
    return
  }
  const sources=state.sources||[]
  const active=sources.filter(x=>!x.paused)
  const pending=active.reduce((sum,row)=>sum+(row.pending||0),0)
  const total=sources.reduce((sum,row)=>sum+(row.total||0),0)
  $('collectionState').hidden=$('another').hidden=!sources.length
  $('sourceSync').disabled=!active.length
  $('watchTitle').textContent=active.length?active.length+'곳 살펴보는 중':'수집 일시 정지'
  $('watchCount').textContent='누적 '+total+'개'+(pending?' · 대기 '+pending+'개':'')+' · '+shortLocation()
  $('another').lastChild.textContent=adding?'추가 취소':'수집할 곳 추가'
  $('sourceForm').hidden=!!sources.length&&!adding
  $('connectionsList').replaceChildren()
  for(const source of sources){
    const group=item('div','','connection')
    const title=item('strong',(source.kind==='Folder'?source.label+' · '+modeNames[source.mode]:source.kind+' · '+source.label))
    title.title=title.textContent
    const pause=item('button',source.paused?'재개':'일시 정지','pause')
    pause.onclick=()=>run('sourcePause',{id:source.id,paused:!source.paused})
    const remove=item('button','해제','remove')
    remove.title=source.label+' 연결 해제'
    remove.onclick=()=>run('sourceRemove',{id:source.id})
    const last=source.lastRun?new Date(source.lastRun).toLocaleString('ko',{dateStyle:'short',timeStyle:'short'})+' 확인':'수집 대기'
    const info=source.paused?'일시 정지 중':source.error||last+(source.pending?' · 대기 '+source.pending+'개':'')
    group.append(title,pause,remove,item('small',info,source.error?'failed':''))
    $('connectionsList').append(group)
  }
  const kind=$('sourceKind').value
  const folder=kind==='Folder'
  const local=kind==='Obsidian'||folder
  $('watchFolder').hidden=!folder
  for(const id of ['sourceUrl','sourceToken'])$(id).hidden=$(id).disabled=local
  $('scopeText').textContent={
    Obsidian:'선택한 폴더 안의 .md 노트를 모두 복사해요. 숨김 폴더는 건너뜁니다.',
    Notion:'연결에 공유한 페이지 한 건을 Markdown으로 가져와요. 하위 페이지는 별도로 연결하세요.',
    Slack:'링크에 해당하는 메시지 한 건의 본문과 첨부 링크를 가져와요.',
    Channel:'메시지 링크로 채널을 지정하세요. 지금부터 새로 올라오는 채널 본문과 첨부 링크를 수집해요.'
  }[kind]+' 15분마다 '+shortLocation()+'에 저장합니다.'
  if(folder)$('scopeText').textContent='1분마다 '+($('existing').checked?'기존 자료와 새 자료를':'새로 추가하거나 바꾼 자료를')+' 최대 3개씩 '+shortLocation()+'에 복사해요. 원본은 그대로 둡니다.'
  $('addConnection').textContent=folder?'살펴볼 폴더 선택':local?'Obsidian 폴더 선택':'연결하고 수집'
}
$('openSources').onclick=()=>{watching=!!mac;adding=false;render('sources')}
$('existing').onchange=renderSources
$('another').onclick=()=>{
  adding=!adding
  $('sourceForm').reset()
  render('sources')
  if(adding)$('sourceKind').focus()
}
$('oneLink').onclick=()=>{watching=false;render('sources')}
$('watchLinks').onclick=()=>{watching=true;render('sources')}
$('shareForm').onsubmit=e=>{
  e.preventDefault()
  run('share',{url:$('url').value,title:$('linkName').value,note:$('memo').value,auto:preferences.auto,daily:isDaily()})
}
$('sourceKind').onchange=()=>{
  $('sourceToken').value=$('sourceUrl').value=''
  renderSources()
}
$('sourceForm').onsubmit=e=>{
  e.preventDefault()
  const token=$('sourceToken').value
  $('sourceToken').value=''
  run('sourceAdd',{kind:$('sourceKind').value,url:$('sourceUrl').value,token,
    mode:$('fileMode').value,recursive:$('subfolders').checked,include:$('existing').checked})
}
$('sourceSync').onclick=()=>run('sourceSync')

let selectedDay=dayOf()
function currentBrief(day){
  return briefFor([...state.items,...(state.remoteItems||[])],day,!!state.cloud)
}
function renderBrief(){
  const {entries,summary,pending,sections}=currentBrief(selectedDay)
  $('briefDay').value=selectedDay
  $('briefDay').max=dayOf()
  $('later').disabled=selectedDay>=dayOf()
  $('briefSummary').textContent=(summary||'보관한 자료가 없어요')+(pending?' · '+pending+'개 대기':'')
  const list=$('briefRows')
  list.replaceChildren()
  for(const section of sections){
    list.append(item('h2',section.group+' · '+section.items.length))
    for(const entry of section.items){
      const row=item('div','','between')
      const button=item('button','','file')
      button.append(icon(entry.url?'link':'file'),item('span',entry.name),item('small',entry.source||'Dida'))
      button.title=entry.name+(mac?entry.remoteId?' · Drive에서 열기':' · Finder에서 보기':' · 내려받기')
      button.onclick=()=>run(mac?'openEntry':'file',{id:entry.id})
      row.append(button)
      if(entry.url||entry.sourceId&&state.sources?.some(x=>x.id===entry.sourceId)){
        const open=item('button','↗','origin')
        open.title=entry.name+' 원본 열기'
        open.onclick=()=>mac?run('openEntry',{id:entry.id,origin:true}):window.open(entry.url,'_blank','noopener,noreferrer')
        row.append(open)
      }
      list.append(row)
    }
  }
  if(!entries.length)list.append(item('p',pending?'Drive 확인 후 여기에 표시돼요.':'다른 날짜를 고르거나 자료를 놓아 보세요.','empty'))
  $('schedule').hidden=!mac
  if(state.options){
    $('at').value=state.options.at
    $('notify').checked=state.options.notify
  }
  $('saveReport').disabled=!entries.length
  $('saveReport').textContent=mac?(state.cloud?'Drive에 브리프 저장':'날짜 폴더에 브리프 저장'):'브리프 내려받기 · MD'
}
function openBrief(day){
  if(!validDay(day)||day>dayOf())return
  if(box.hidden)toggle(true)
  selectedDay=day
  render('brief')
  if(state.cloud)run('brief',{day})
}
function moveDay(shift){
  const date=new Date(selectedDay+'T12:00:00')
  date.setDate(date.getDate()+shift)
  openBrief(dayOf(date))
}
$('readBrief').onclick=()=>openBrief(dayOf())
$('earlier').onclick=()=>moveDay(-1)
$('later').onclick=()=>moveDay(1)
$('briefDay').onchange=()=>openBrief($('briefDay').value)
$('at').onchange=()=>run('options',{at:$('at').value})
$('notify').onchange=()=>run('options',{notify:$('notify').checked})
$('saveReport').onclick=()=>run('report',{day:selectedDay})
mac?.onBrief(openBrief)

function confirmButton(label,fn){
  $('confirm').textContent=label
  $('confirm').hidden=false
  $('confirm').onclick=fn
}
function toggle(open){
  pet.setAttribute('aria-expanded',String(open))
  pet.setAttribute('aria-label',open?'디다 보관함 닫기':'디다 보관함 열기')
  mac?.widget('menu',open)
  stage.classList.toggle('open',open)
  box.hidden=!open
  if(open){
    if(!mac)pet.style.transform=''
    render()
    $('close').focus({preventScroll:true})
  }else{
    $('sourceToken').value=''
    stage.style.removeProperty('--x')
    stage.style.removeProperty('--y')
    pet.focus({preventScroll:true})
  }
}
const command=mac?.command||preview
async function run(cmd,args={}){
  if(busy)return
  busy=true
  stage.dataset.busy=''
  try{
    if(cmd==='add'&&mac)args.photoDays=await Promise.all(args.files.map(captureDay))
    const result=await command(cmd,{parent,libraryId:state.id,...args})
    if(!result)return
    if(result.error)throw Error(result.error)
    state=result
    if(holding&&['mkdir','organize','connect','local'].includes(cmd))releaseSigns()
    if(cmd==='mkdir'){
      parent=join(parent,args.name)
      dida.act('happy')
    }
    if(['connect','local','authorize','google','disconnect'].includes(cmd)){
      parent=''
      message('저장 위치 · '+shortLocation())
    }
    if(cmd==='organize'){dida.act('dig');message('종류별로 정리했어요')}
    if(cmd==='add'){
      const types=new Set(args.files.map(file=>category(file.name)))
      const where=args.auto&&types.size===1?[...types][0]:parent?parent.split('/').at(-1):shortLocation()
      const count=args.files.length-(result.skipped||0)
      if(!count)message('이미 보관한 파일이에요')
      else if(state.cloud)message('기기 저장 · '+count+'개 전송 대기')
      else message((isDaily()?'날짜별 보관':where)+' · '+count+'개 저장'+(result.skipped?' · 중복 '+result.skipped+'개 제외':''))
    }
    if(cmd==='report')message(mac?(state.cloud?'Drive에 브리프 저장 완료':'브리프 저장 완료'):'브리프 내려받기')
    if(cmd==='share'){
      message(result.skipped?'이미 보관한 링크예요':state.cloud?'링크 저장 · Drive 전송 대기':'링크를 보관했어요')
      $('shareForm').reset()
    }
    if(cmd==='sourcePause')message(args.paused?'자동 수집을 멈췄어요':'다시 살펴볼게요')
    if(cmd==='sourceRemove'){adding=false;message('연결을 해제했어요')}
    if(['sourceAdd','sourceSync'].includes(cmd)){
      if(cmd==='sourceAdd'){adding=false;$('sourceForm').reset()}
      message(result.failures?'연결 상태를 확인하세요':result.added?'새 자료 '+result.added+'개 보관':cmd==='sourceAdd'?'연결했어요. 새 자료를 살펴볼게요':'새 자료가 없어요')
    }
    render(['sourceAdd','sourcePause','sourceRemove','sourceSync','brief','report','openEntry','status','add','file','reveal','options','sync','driveFolder'].includes(cmd)?page:'home')
    return true
  }catch(e){
    if(['add','share','sourceAdd','sourceSync'].includes(cmd))message('')
    try{
      const current=await command('status')
      if(current.id!==state.id)parent=''
      state=current
      render(page)
    }catch{}
    error(e)
  }finally{
    busy=false
    delete stage.dataset.busy
  }
}
$('back').onclick=()=>{
  if(page==='home')parent=parent.split('/').slice(0,-1).join('/')
  render(page==='drive'?driveFrom:'home')
}
function settings(){
  if(box.hidden)toggle(true)
  render('settings')
  $('close').focus({preventScroll:true})
}
$('settings').onclick=settings
$('prefsStorage').onclick=()=>render('drive')
$('authorize').onclick=()=>run('authorize')
$('export').onclick=async()=>{
  try{const name=await exportPreview();render();message(name+' 폴더에 복사했어요')}
  catch(e){error(e)}
}
$('pick').onclick=()=>$('input').click()
$('close').onclick=()=>toggle(false)
$('quit').onclick=()=>mac.widget('exit')
$('folder').onclick=()=>render('folder')
$('sort').onclick=()=>render('sort')
$('drive').onclick=()=>render('drive')
$('googleLogin').onclick=()=>$('oauthSetup').hidden=!$('oauthSetup').hidden
$('oauthHelp').onclick=()=>mac.command('oauthHelp',{})
$('oauthFile').onclick=()=>run('google')
$('syncDrive').onclick=()=>run('sync')
$('driveFolder').onclick=()=>run('driveFolder')
$('disconnect').onclick=()=>run('disconnect')
mac?.onError(error)
mac?.onFound(({root,added,found,cloud})=>{
  if(root!==state.id||busy||holding||pet.hasAttribute('data-receiving'))return
  const label=found.length===1?found[0].label:found.length+'곳'
  message(label+'에서 '+added+'개 수집'+(cloud?' · 전송 대기':''),3800)
  if(!box.hidden||preferences.frequency==='off')return
  dida.act('scout')
  const before=lastDrop
  setTimeout(()=>{
    if(before===lastDrop&&!holding&&!grab&&box.hidden&&preferences.frequency!=='off'&&!pet.hasAttribute('data-receiving'))dida.act('cache')
  },durationOf.scout*1000)
})
mac?.onUpdate(next=>{
  if(busy||state.id!==next.id)return
  const lastPending=state.cloud&&state.items.some(f=>!f.folder&&f.syncedDigest!==f.digest)
  state=next
  if(lastPending&&next.cloud&&!next.cloud.error&&!next.items.some(f=>!f.folder&&f.syncedDigest!==f.digest))message('Drive에서 확인했어요')
  if(page==='sources'&&!$('connections').hidden)renderSources()
  if(page==='home'||page==='brief'&&!$('brief').contains(document.activeElement)||(page==='drive'&&$('oauthSetup').hidden))render(page)
})
$('reveal').onclick=()=>run('reveal')
$('local').onclick=()=>run('local')
$('make').onsubmit=e=>{
  e.preventDefault()
  const name=$('name').value.trim()
  if(name)run('mkdir',{name})
  else $('name').focus()
}
window.addEventListener('keydown',e=>{
  if((e.metaKey||e.ctrlKey)&&e.key===','){e.preventDefault();settings()}
  if(e.key==='Escape'&&!box.hidden){
    if(page==='home'||page==='settings')toggle(false)
    else $('back').click()
  }
})
stage.addEventListener('pointerdown',e=>{
  if(!box.hidden&&e.target===stage)toggle(false)
})

// Character dragging is separate from a Finder file drag.
let grab,moved=false
pet.onpointerdown=e=>{
  if(e.button!==0)return
  const r=pet.getBoundingClientRect()
  grab={rotate:e.shiftKey||e.altKey,lastX:e.clientX,x:e.clientX,y:e.clientY,sx:e.screenX,sy:e.screenY,
    dx:r.left+(r.width-innerWidth)/2,dy:r.top+(r.height-innerHeight)/2}
  moved=false
  pet.setPointerCapture(e.pointerId)
  mac?.widget('start')
}
pet.onpointerup=pet.onpointercancel=()=>{
  mac?.widget('end')
  if(moved&&!grab?.rotate&&!holding)dida.act('happy')
  grab=null
}
pet.onclick=e=>{
  if(moved&&e.detail!==0)return
  if(!holding)dida.act(box.hidden?'look':'happy')
  toggle(box.hidden)
}
pet.oncontextmenu=e=>{e.preventDefault();box.hidden||page!=='settings'?settings():toggle(false)}
function aim(e,files=false){
  const b=pet.getBoundingClientRect()
  dida.point(((e.clientX-b.x)/b.width-.41)*1.64,(.48-(e.clientY-b.y)/b.height)*1.64,files)
}
window.addEventListener('pointermove',e=>{
  if(!grab||!box.hidden){if(!pet.hasAttribute('data-receiving')&&!holding)aim(e);return}
  if(!moved&&Math.hypot(e.screenX-grab.sx,e.screenY-grab.sy)<5)return
  moved=true
  if(grab.rotate){
    dida.turnBy((e.clientX-grab.lastX)*Math.PI*2/pet.offsetWidth)
    grab.lastX=e.clientX
    return
  }
  if(mac)return mac.widget('move')
  const limit=(v,bound)=>Math.min(bound,Math.max(-bound,v))
  const b=pet.offsetWidth
  const x=limit(grab.dx+e.clientX-grab.x,(innerWidth-b)/2)
  const y=limit(grab.dy+e.clientY-grab.y,(innerHeight-b)/2)
  pet.style.transform='translate('+x+'px,'+y+'px)'
})
window.addEventListener('resize',()=>{if(!mac)pet.style.transform=''})

pet.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault()
    dida.turnBy((e.key==='ArrowRight'?1:-1)*Math.PI/12)
  }
})
connectDrop(pet,dida,accept,error,()=>!busy,async url=>{
  let source
  try{source=linkInfo(url).source}catch(e){return error(e)}
  const id=++lastDrop
  holding=true
  endDemo()
  const file=new File([],source+'.md',{type:'text/markdown'})
  const [ok]=await Promise.all([
    run('share',{url,auto:preferences.auto,daily:isDaily()}),displaySigns(signs([file]),id)
  ])
  if(id===lastDrop)releaseSigns(ok?'stash':'look')
})
$('input').onchange=e=>{accept([...e.target.files]);e.target.value=''}

let lastDrop=0
async function displaySigns(groups,id){
  for(const [i,{file,label,count}] of groups.entries()){
    if(id!==lastDrop)return
    pet.dataset.sign=label
    pet.dataset.quantity=count
    pet.setAttribute('aria-description',label+' '+count+'개 받는 중')
    dida.receive(file,count,i>0)
    if($('character').hidden){
      const sign=$('fallbackSign')
      sign.hidden=false
      $('still').hidden=true
      $('grip').hidden=false
      paintSign(sign,label,count)
      if(label==='사진'&&file.size<=48e6){
        createImageBitmap(file,{resizeWidth:480}).then(bitmap=>{
          if(id===lastDrop&&pet.dataset.sign===label)paintSign(sign,label,count,bitmap)
          bitmap.close()
        }).catch(()=>{})
      }
    }
    await new Promise(resolve=>setTimeout(resolve,i===0?1800:1450))
  }
}
const petHint=pet.getAttribute('aria-description')
async function accept(files){
  if(!files.length||busy)return
  const id=++lastDrop
  holding=true
  endDemo()
  message(files.length+'개 저장 중…',60000)
  // Keep the whole batch together for storage. Only the placards are grouped.
  const [saved]=await Promise.all([
    run('add',{files,auto:preferences.auto,daily:isDaily()}),displaySigns(signs(files),id)
  ])
  if(id===lastDrop)releaseSigns(saved?'stash':'look')
}
function releaseSigns(action){
  lastDrop++
  holding=false
  delete pet.dataset.sign
  delete pet.dataset.quantity
  pet.setAttribute('aria-description',petHint)
  if(!$('fallbackSign').hidden){
    $('fallbackSign').hidden=$('grip').hidden=true
    $('still').hidden=false
  }
  dida.stop()
  dida.act(action||'')
}
run('status')
