import {appearance} from './layout.js'
import {couplePanel,bindAppearance} from './panel.js'
import {connectDrop} from './drop.js'
import {inside,plan,join,category} from './files.js'
import {dayOf,briefFor,validDay,linkInfo} from './archive.js'
import {captureDay} from './prepare.js'
import {player} from './player.js'
import {preview,exportPreview} from './preview.js'
import {signs,paintSign} from './sign.js'
import {durationOf} from './animate.js'
import {tap} from './feedback.js'
import {icon} from './icons.js'

const $=id=>document.getElementById(id)
const mac=window.mac, pet=$('squirrel'), box=$('box'), stage=$('stage')
for(const el of document.querySelectorAll('[data-icon]'))el.prepend(icon(el.dataset.icon))
if(mac){
  document.body.classList.add('native')
  for(const id of ['reveal','quit','quickSources','openSources','openSchedule','openAgents'])$(id).hidden=false
}
if(mac)bindPrompt()
const dida=player($('character'),$('still'))
const panel=couplePanel(mac,stage,pet,box,dida)
$('quickDrive').prepend(icon(mac?'drive':'folder'))
$('quickDrive').querySelector('span').textContent=mac?'Google Drive':'저장 폴더'
mac?.onNearby((x,y)=>{if(!holding&&!pet.matches('[data-receiving],[data-anticipating]'))dida.point(x,y)})
let state={items:[],label:''},parent='',page='home',busy=false
let toastTimer,holding=false,demoTimer,sourceId,shortcut=false
const preferences={...appearance(),track:true,feedbackSound:true,frequency:'normal',auto:false,daily:false}
try{
  const saved=JSON.parse(localStorage.getItem('dida-preferences'))||{}
  if([...$('frequency').options].some(opt=>opt.value===saved.frequency))preferences.frequency=saved.frequency
  Object.assign(preferences,appearance(saved))
  for(const id of ['track','auto','daily','feedbackSound'])if(typeof saved[id]==='boolean')preferences[id]=saved[id]
}catch{}
function applySettings(save=false){
  $('frequency').value=preferences.frequency
  $('track').checked=preferences.track
  $('feedbackSound').checked=preferences.feedbackSound
  dida.configure?.(preferences)
  if(save)saveSettings()
}
function saveSettings(){
  try{localStorage.setItem('dida-preferences',JSON.stringify(preferences))}
  catch{message('이번 실행에만 적용돼요')}
}
applySettings()
bindAppearance(preferences,panel.preview,saveSettings)
$('feedbackSound').onchange=()=>{
  preferences.feedbackSound=$('feedbackSound').checked
  saveSettings()
}
$('frequency').onchange=()=>{
  preferences.frequency=$('frequency').value
  applySettings(true)
}
$('track').onchange=()=>{
  preferences.track=$('track').checked
  applySettings(true)
}
function endDemo(){
  clearTimeout(demoTimer)
  $('play').classList.remove('playing')
}
$('play').onclick=()=>{
  if(busy)return
  if(holding)releaseSigns()
  if($('character').hidden)return message('3D 동작에는 WebGL 2가 필요해요')
  endDemo()
  $('play').classList.add('playing')
  const name=$('demo').value
  dida.act(name,true)
  demoTimer=setTimeout(endDemo,1000*durationOf[name])
}

// Earlier versions exposed two independent switches. Daily filing already
// took priority. Keep it per library on Mac, without rewriting old settings.
function isDaily(){return mac?!!state.options?.daily:preferences.daily}
function filingArgs(){return {auto:!isDaily()&&preferences.auto,daily:isDaily()}}
$('filing').onchange=async()=>{
  const value=$('filing').value,daily=value==='daily'
  if(mac&&isDaily()!==daily){
    if(!await run('options',{daily}))return
  }
  if(!mac)preferences.daily=daily
  if(!daily)preferences.auto=value==='category'
  applySettings(true)
  if(page==='drive')renderStorage()
}

function pendingFiles(){
  return state.items.filter(f=>!f.folder&&f.syncedDigest!==f.digest).length
}
function cloudStatus(){
  const pending=pendingFiles()
  return pending?pending+'개 대기':state.cloud.rootId?'연결됨':'연결 중'
}
function shortLocation(){
  return state.external?state.label.split('/').slice(-2).map(x=>x.trim()).join(' / '):state.label
}

function message(text,ms=2100,receipt=false){
  clearTimeout(toastTimer)
  $('notice').replaceChildren(item('span',text))
  if(receipt){
    $('notice').prepend(icon('acorn'))
    if(preferences.feedbackSound)tap()
  }
  $('notice').hidden=!text
  toastTimer=setTimeout(()=>$('notice').hidden=true,ms)
}
function error(e){
  if(e.name==='AbortError')return
  if(box.hidden)toggle(true)
  if(state.locked)render('drive')
  $('issue').textContent=e.message||'저장할 수 없어요. 파일과 저장 위치를 확인해 주세요.'
  $('issue').hidden=false
  $('issue').scrollIntoView({block:'nearest'})
}
function item(tag,text,cls){
  const el=document.createElement(tag)
  el.textContent=text
  if(cls)el.className=cls
  return el
}
// A single path per task. Refreshing a view never navigates or resets a form.
const titles={
  preferences:'디다 설정',appearance:'크기와 투명도',drive:'저장 및 정리',behavior:'캐릭터',schedule:'브리프 예약',
  connections:'자동 수집',connection:'수집 설정',sourceForm:'수집할 곳 추가',
  shareForm:'링크 추가',brief:'데일리 브리프',make:'새 폴더',
  migration:'폴더에 저장',account:'계정 관리',agents:'에이전트',answer:'답변'
}
const views=[...box.querySelectorAll('[data-page]')]
const parents={
  appearance:['preferences','openAppearance'],
  drive:['preferences','prefsStorage'],behavior:['preferences','openCharacter'],
  schedule:['preferences','openSchedule'],agents:['preferences','openAgents'],answer:['home','readBrief'],connections:['preferences','openSources'],
  connection:['connections'],account:['drive','manage'],migration:['drive','chooseFolder'],
  brief:['home','readBrief'],preferences:['home','settings'],
  make:['home','folder'],shareForm:['home','oneLink']
}
function back(){
  if(page==='home'){
    parent=parent.split('/').slice(0,-1).join('/')
    render()
    return
  }
  let dest=parents[page]
  if(page==='sourceForm')dest=state.sources?.length?['connections','another']:parents.connections
  const [view,target]=dest||['home','pick']
  render(view)
  const focus=target?$(target):[...$('connectionsList').children].find(row=>row.dataset.source===sourceId)
  focus?.focus({preventScroll:true})
}
$('back').onclick=back
function render(next='home'){
  const changed=page!==next
  if(changed){
    $('sourceToken').value=''
    box.scrollTop=0
  }
  page=next
  const home=page==='home'
  const current=parent?parent.split('/').at(-1):'Dida'
  $('heading').textContent=home?current:titles[page]
  $('back').hidden=home&&!parent
  document.querySelector('.brand').hidden=!$('back').hidden
  $('settings').hidden=$('metadata').hidden=!home
  $('repair').hidden=true
  for(const el of views)el.hidden=el.id!==page
  $('issue').hidden=true
  if(changed&&!box.hidden)$('heading').focus({preventScroll:true})
  switch(page){
    case 'home':renderHome();break
    case 'preferences':{
      const sources=state.sources||[],active=sources.filter(s=>!s.paused).length
      $('dest').textContent=state.cloud?'Google Drive':shortLocation()
      $('prefsStorage').title=state.label
      $('sourceCount').textContent=active?active+'곳 수집 중':sources.length?'일시 정지':'사용 안 함'
      $('scheduleTime').textContent=state.options?.at||''
      $('agentName').textContent=agents.presets.find(x=>x.id===agents.id)?.name||''
      $('rateName').textContent=$('frequency').selectedOptions[0].textContent
      break
    }
    case 'schedule':
      $('at').value=state.options.at
      $('notify').checked=state.options.notify
      $('scheduleNote').textContent='모은 자료가 있는 날에만 '+shortLocation()+'에 브리프를 저장해요.'
      break
    case 'drive':renderStorage();break
    case 'agents':renderAgents();break
    case 'account':$('email').textContent=state.cloud.email;break
    case 'migration':
      if(changed)$('include').checked=false
      $('export').hidden=!!mac
      break
    case 'brief':renderBrief();break
    case 'connections':renderSources();break
    case 'connection':renderConnection();break
    case 'sourceForm':
      if(!state.sources?.length)$('heading').textContent='자동 수집'
      if(changed)$('sourceForm').reset()
      renderSourceForm()
      break
    case 'shareForm':if(changed)$('url').focus();break
    case 'make':
      if(changed){$('name').value='';$('name').focus()}
      break
  }
}

function renderHome(){
  const children=inside(state.items,parent)
  const count=children.filter(f=>!f.folder).length
  $('amount').hidden=!children.length
  $('amount').textContent=[children.length-count?'폴더 '+(children.length-count)+'개':'',count?'파일 '+count+'개':''].filter(Boolean).join(' · ')
  $('todayCount').textContent='오늘 '+currentBrief(dayOf()).entries.length+'개'
  $('location').textContent=state.cloud?'Google Drive · '+cloudStatus():shortLocation()
  $('location').title=state.label
  $('repair').hidden=!state.locked&&!state.cloud?.error
  $('metadata').hidden=$('location').hidden=!$('repair').hidden
  $('repair').textContent=state.locked?'폴더 권한 확인':'Drive 연결 확인'
  const focused=document.activeElement?.dataset.file
  const jobs=plan(state.items,parent)
  const groups=new Map()
  for(const job of jobs)groups.set(job.to,1+(groups.get(job.to)||0))
  $('sort').title=jobs.length?'현재 폴더에서 바로 정리 · '+[...groups].map(([name,n])=>name+' '+n+'개').join(', '):
    state.cloud?'Drive 날짜별 보관 상태':'새 파일 정리 방식 선택'
  $('quickDrive').title=mac?state.cloud?'Google Drive 관리':'Google Drive 연결':'저장 폴더 선택'
  const active=state.sources?.filter(s=>!s.paused).length||0
  $('quickSources').title=active?active+'곳 자동 수집 중':'자동 수집 설정'
  $('quickSources').classList.toggle('connected',active>0)
  $('quickDrive').classList.toggle('connected',!!state.cloud?.rootId&&!state.cloud.error)
  $('inbox').classList.toggle('populated',!!children.length)
  $('files').replaceChildren()
  for(const child of children){
    const row=item('button','','file')
    row.dataset.file=child.id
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
    if(focused&&row.dataset.file===focused)row.focus({preventScroll:true})
  }
}

function renderStorage(){
  const {cloud,external,locked}=state
  const canPick=!!mac||!!window.showDirectoryPicker&&window.self===window.top
  $('storageIcon').replaceChildren(icon(cloud?'drive':external?'folder':'disk'))
  $('currentStorage').textContent=shortLocation()
  $('currentStorage').title=state.label
  $('driveState').textContent=cloud?(cloud.error||cloudStatus()+' · 날짜별 보관'):
    locked?'이 폴더에 쓰려면 권한이 필요해요.':external&&mac?state.label:''
  $('driveState').hidden=!$('driveState').textContent
  $('driveState').classList.toggle('failed',!!cloud?.error||!!locked)
  $('authorize').hidden=!locked
  $('filingOptions').hidden=!!cloud
  $('filing').value=isDaily()?'daily':preferences.auto?'category':'manual'
  $('filingHint').textContent={
    manual:'직접 놓은 자료는 열어 둔 폴더에 저장해요.',
    category:'직접 놓은 자료는 문서, 이미지 등으로 나눠요.',
    daily:'사진은 촬영일, 나머지는 수집일에 따라 보관해요.'
  }[$('filing').value]
  $('googleLogin').hidden=!mac||!!cloud
  $('syncDrive').hidden=!cloud||(!cloud.error&&!!cloud.rootId&&!pendingFiles())
  $('driveFolder').hidden=!cloud?.rootId
  $('manage').hidden=!cloud
  $('chooseFolder').hidden=!!cloud||!canPick
  $('chooseFolder').querySelector('span').textContent=external?'다른 폴더 선택':'폴더에 저장'
  $('local').hidden=!external
  $('local').querySelector('span').textContent=(mac?'이 Mac':'브라우저')+' 보관함으로 돌아가기'
  $('pickerHelp').hidden=canPick
  $('topwindow').hidden=canPick||window.self===window.top
  if(!$('topwindow').hidden)$('topwindow').href=location.href
}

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

function sourceName(s){
  return s.kind==='Folder'?s.label+' · '+modeNames[s.mode]:s.kind+' · '+s.label
}
function sourceStatus(s){
  if(s.paused)return '일시 정지 중'
  if(s.error)return s.error
  const when=s.lastRun?new Date(s.lastRun).toLocaleString('ko',{dateStyle:'short',timeStyle:'short'})+' 확인':'수집 대기'
  return when+(s.pending?' · 대기 '+s.pending+'개':'')
}
function renderSources(){
  const sources=state.sources||[]
  const active=sources.filter(x=>!x.paused)
  const pending=active.reduce((sum,row)=>sum+(row.pending||0),0)
  const total=sources.reduce((sum,row)=>sum+(row.total||0),0)
  $('sourceSync').hidden=!active.length
  $('watchTitle').textContent=active.length?active.length+'곳 살펴보는 중':'수집 일시 정지'
  $('watchCount').textContent='누적 '+total+'개'+(pending?' · 대기 '+pending+'개':'')+' · '+shortLocation()
  const list=$('connectionsList')
  const focused=document.activeElement?.dataset.source
  list.replaceChildren()
  for(const s of sources){
    const row=item('button','','connection')
    row.dataset.source=s.id
    row.title=sourceName(s)
    row.append(item('strong',sourceName(s)),item('small',sourceStatus(s),s.error&&!s.paused?'failed':''),icon('next'))
    row.onclick=()=>{sourceId=s.id;render('connection')}
    list.append(row)
    if(s.id===focused)row.focus({preventScroll:true})
  }
}
function renderConnection(){
  const source=state.sources.find(s=>s.id===sourceId)
  if(!source)return render(state.sources.length?'connections':'preferences')
  $('sourceTitle').textContent=sourceName(source)
  $('sourceInfo').textContent=sourceStatus(source)
  $('sourceActive').checked=!source.paused
}
$('sourceActive').onchange=()=>run('sourcePause',{id:sourceId,paused:!$('sourceActive').checked})
$('removeSource').onclick=()=>run('sourceRemove',{id:sourceId})
function renderSourceForm(){
  const kind=$('sourceKind').value
  const folder=kind==='Folder'
  const local=kind==='Obsidian'||folder
  $('watchFolder').hidden=!folder
  for(const id of ['sourceUrl','sourceToken'])$(id).hidden=$(id).disabled=local
  const notes={
    Obsidian:'선택한 폴더 안의 .md 노트를 모두 복사해요. 숨김 폴더는 건너뜁니다.',
    Notion:'연결에 공유한 페이지 한 건을 Markdown으로 가져와요. 하위 페이지는 별도로 연결하세요.',
    Slack:'링크에 해당하는 메시지 한 건의 본문과 첨부 링크를 가져와요.',
    Channel:'메시지 링크로 채널을 지정하세요. 지금부터 새로 올라오는 채널 본문과 첨부 링크를 수집해요.'
  }
  const scope=$('existing').checked?'기존 자료와 새 자료를':'새로 추가하거나 바꾼 자료를'
  $('scopeText').textContent=folder?
    scope+' 1분마다 최대 3개씩 '+shortLocation()+'에 복사해요. 원본은 그대로 둬요.':
    notes[kind]+' 15분마다 '+shortLocation()+'에 저장해요.'
  $('addConnection').textContent=folder?'살펴볼 폴더 선택':local?'Obsidian 폴더 선택':'연결하고 수집'
}
$('openSources').onclick=$('quickSources').onclick=e=>{
  parents.connections=[page,e.currentTarget.id]
  render(state.sources?.length?'connections':'sourceForm')
}
$('existing').onchange=renderSourceForm
$('another').onclick=()=>render('sourceForm')
$('oneLink').onclick=()=>render('shareForm')
$('shareForm').onsubmit=e=>{
  e.preventDefault()
  run('share',{url:$('url').value,title:$('linkName').value,note:$('memo').value,...filingArgs()})
}
$('sourceKind').onchange=()=>{
  $('sourceToken').value=$('sourceUrl').value=''
  renderSourceForm()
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
        const open=item('button','','origin')
        open.append(icon('original'))
        open.setAttribute('aria-label',entry.name+' 원본 열기')
        open.title=entry.name+' 원본 열기'
        open.onclick=()=>mac?run('openEntry',{id:entry.id,origin:true}):window.open(entry.url,'_blank','noopener,noreferrer')
        row.append(open)
      }
      list.append(row)
    }
  }
  if(!entries.length)list.append(item('p',pending?'Drive 확인 후 여기에 표시돼요.':'다른 날짜를 고르거나 자료를 놓아 보세요.','empty'))
  $('saveReport').hidden=!entries.length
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
$('at').onchange=()=>{
  if(!$('at').value)return $('at').value=state.options.at
  if($('at').value!==state.options.at)run('options',{at:$('at').value})
}
$('notify').onchange=()=>run('options',{notify:$('notify').checked})
$('saveReport').onclick=()=>run('report',{day:selectedDay})
mac?.onBrief(openBrief)

function toggle(open){
  pet.setAttribute('aria-expanded',String(open))
  pet.setAttribute('aria-label',open?'디다 보관함 닫기':'디다 보관함 열기')
  mac?.widget('menu',open)
  stage.classList.toggle('open',open)
  box.hidden=!open
  shortcut=false
  if(open){
    if(!mac)pet.style.transform=''
    render()
    $('heading').focus({preventScroll:true})
  }else{
    $('sourceToken').value=''
    stage.style.removeProperty('--x')
    stage.style.removeProperty('--y')
    pet.focus({preventScroll:true})
  }
  panel.place()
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
    if(['connect','local','authorize','disconnect'].includes(cmd)){
      parent=''
      message('저장 위치 · '+shortLocation())
    }
    if(cmd==='organize'){dida.act('dig');message('종류별로 정리했어요')}
    if(cmd==='add'){
      const types=new Set(args.files.map(file=>category(file.name)))
      const where=args.auto&&types.size===1?[...types][0]:parent?parent.split('/').at(-1):shortLocation()
      const count=args.files.length-(result.skipped||0)
      if(!count)message('이미 보관한 파일이에요')
      else if(state.cloud)message('기기 저장 · '+count+'개 전송 대기',2800,true)
      else message(count+'개 저장 · '+(isDaily()?'날짜별 보관':where)+(result.skipped?' · 중복 '+result.skipped+'개 제외':''),2800,true)
    }
    if(cmd==='report')message(mac?(state.cloud?'Drive에 브리프 저장 완료':'브리프 저장 완료'):'브리프 내려받기')
    if(cmd==='share'){
      message(result.skipped?'이미 보관한 링크예요':state.cloud?'링크 1개 저장 · Drive 전송 대기':'링크 1개 저장',2800,!result.skipped)
      $('shareForm').reset()
    }
    if(cmd==='sourcePause')message(args.paused?'자동 수집을 멈췄어요':'다시 살펴볼게요')
    if(cmd==='sourceRemove'){
      $('connectionsList').replaceChildren()
      message('연결을 해제했어요')
    }
    if(['sourceAdd','sourceSync'].includes(cmd)){
      if(cmd==='sourceAdd')$('sourceForm').reset()
      message(result.failures?'연결 상태를 확인하세요':result.added?'새 자료 '+result.added+'개 보관':cmd==='sourceAdd'?'연결했어요. 새 자료를 살펴볼게요':'새 자료가 없어요')
    }
    if(cmd==='sourceAdd'||cmd==='sourceRemove')render(state.sources.length?'connections':parents.connections[0])
    else if(['mkdir','organize','share','connect','local','authorize','disconnect'].includes(cmd))render()
    else render(page)
    if(cmd==='add')return args.files.length-(result.skipped||0)
    if(cmd==='share')return !result.skipped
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
function settings(){
  const direct=box.hidden
  if(direct)toggle(true)
  shortcut=direct
  render('preferences')
}
$('settings').onclick=settings
function storage(from){
  parents.drive=[page,from]
  render('drive')
}
$('prefsStorage').onclick=$('repair').onclick=e=>storage(e.currentTarget.id)
$('quickDrive').onclick=()=>{
  if(!mac||state.cloud)return storage('quickDrive')
  connectDrive()
}
// One click opens the browser. A second click while waiting cancels.
let connecting=false
async function connectDrive(){
  const buttons=['quickDrive','googleLogin','reconnect'].map($)
  const first=!connecting
  if(first){
    connecting=true
    for(const el of buttons)el.classList.add('waiting')
    message('브라우저에서 계정을 선택하세요',180000)
  }
  const result=await mac.command('google',{})
  if(!first)return
  connecting=false
  for(const el of buttons)el.classList.remove('waiting')
  message('')
  if(result?.error)return error(Error(result.error))
  if(!result)return
  state=result
  parent=''
  message('Google Drive에 연결했어요',2800,true)
  if(!box.hidden)render(page==='account'?'drive':page)
}

let agents={id:'dida',presets:[]}
function renderAgents(){
  const focused=document.activeElement?.dataset.agent
  $('agentRows').replaceChildren()
  for(const {id,name,state:status,busy:working} of agents.presets){
    const selected=agents.id===id
    const row=item('button',name,'row')
    row.dataset.agent=id
    row.setAttribute('role','radio')
    row.setAttribute('aria-checked',String(selected))
    row.classList.toggle('waiting',working)
    let note={missing:'설치','signed-out':'로그인'}[status]||''
    if(id==='dida')note=!selected?'':status==='ready'?'공유 작품 연결됨':'공유 작품 연결'
    if(working)note='취소'
    row.append(item('small',note))
    const mark=item('i','')
    mark.append(icon(working?'stop':selected?'check':status==='missing'?'down':status==='signed-out'&&id!=='dida'?'login':'next'))
    row.append(mark)
    row.disabled=status==='checking'
    row.onclick=()=>{
      if(working)return agentCommand('agentCancel',{id})
      if(id==='dida'&&selected)return agentCommand(status==='ready'?'agentDisconnect':'agentConnect',{id})
      agentCommand(status==='ready'||id==='dida'?'agentOptions':'agentConnect',{id})
    }
    $('agentRows').append(row)
    if(id===focused)row.focus({preventScroll:true})
  }
  for(const [el,key] of [['agentRead','read'],['agentWeb','web'],['agentFiles','files']])$(el).checked=!!agents[key]
}
function showAgents(next){
  if(!next?.presets)return
  agents=next
  if(!box.hidden&&['agents','preferences'].includes(page))render(page)
}
async function agentCommand(name,args){
  const result=await mac.command(name,args)
  if(result?.error)error(Error(result.error))
  else showAgents(result)
}
for(const [id,key] of [['agentRead','read'],['agentWeb','web'],['agentFiles','files']])
  $(id).onchange=()=>agentCommand('agentOptions',{[key]:$(id).checked})
$('openAgents').onclick=()=>{
  render('agents')
  agentCommand('agents',{detect:true})
}
mac?.onAgents(showAgents)
if(mac)agentCommand('agents',{})

function showAnswer({text,links=[],entries=[]}){
  if(box.hidden)toggle(true)
  render('answer')
  $('answerText').textContent=text
  const list=$('answerRows')
  list.replaceChildren()
  const add=(symbol,label,open)=>{
    const row=item('button','','file')
    row.append(icon(symbol),item('span',label),icon('original'))
    row.title=label
    row.onclick=open
    list.append(row)
  }
  for(const entry of entries)add('file',entry.name,()=>run('openEntry',{id:entry.id}))
  for(const {url,title} of links)add('link',title,()=>run('openLink',{url}))
}
$('openAppearance').onclick=()=>render('appearance')
$('openCharacter').onclick=()=>render('behavior')
$('openSchedule').onclick=()=>render('schedule')
$('authorize').onclick=()=>run('authorize')
$('chooseFolder').onclick=()=>{
  if(!state.external&&state.items.length)return render('migration')
  run('connect',{include:false})
}
$('connect').onclick=()=>run('connect',{include:$('include').checked})
$('export').onclick=async()=>{
  try{const name=await exportPreview();render();message(name+' 폴더에 복사했어요')}
  catch(e){error(e)}
}
$('pick').onclick=()=>$('input').click()
$('close').onclick=()=>toggle(false)
$('quit').onclick=()=>mac.widget('exit')
$('folder').onclick=()=>render('make')
$('sort').onclick=()=>{
  if(plan(state.items,parent).length)return run('organize')
  storage('sort')
  if(!state.cloud)$('filing').focus()
}
$('manage').onclick=()=>render('account')
$('googleLogin').onclick=$('reconnect').onclick=connectDrive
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
    if(before===lastDrop&&!holding&&!grab&&box.hidden&&preferences.frequency!=='off'&&!pet.matches('[data-receiving],[data-anticipating]'))dida.act('cache')
  },durationOf.scout*1000)
})
mac?.onUpdate(next=>{
  if(busy||state.id!==next.id)return
  const lastPending=state.cloud&&pendingFiles()
  state=next
  if(lastPending&&next.cloud&&!next.cloud.error&&!pendingFiles())message('Drive에서 확인했어요')
  // Keep typed names, pending copy choices, secrets and in-progress times intact.
  if(box.hidden)return
  if(['home','preferences','connections','connection','drive'].includes(page)||
     page==='brief'&&!$('brief').contains(document.activeElement))render(page)
})
$('reveal').onclick=()=>run('reveal')
$('local').onclick=()=>run('local')
$('make').onsubmit=e=>{
  e.preventDefault()
  const name=$('name').value.trim()
  if(name)run('mkdir',{name})
  else $('name').focus()
}
function bindPrompt(){
  const form=$('prompt'),toggle=$('promptToggle'),field=$('promptText'),send=$('promptSend')
  form.hidden=false
  function expand(open){
    const label=open?'입력창 접기':'입력창 펼치기'
    toggle.replaceChildren(icon(open?'collapse':'prompt'))
    toggle.setAttribute('aria-expanded',String(open))
    toggle.setAttribute('aria-label',label)
    toggle.title=label+' (⌘/)'
    field.hidden=send.hidden=!open
    form.classList.toggle('expanded',open)
    mac.widget('prompt',open)
    const target=open?field:toggle
    target.focus({preventScroll:true})
  }
  toggle.onclick=()=>expand(field.hidden)
  field.oninput=()=>{send.disabled=!field.value.trim()}
  let asking=false,search
  function working(on){
    asking=on
    form.classList.toggle('waiting',on)
    field.readOnly=on
    send.replaceChildren(icon(on?'stop':'send'))
    send.setAttribute('aria-label',on?'멈추기':'보내기')
    clearInterval(search)
    if(!on)return dida.stop?.()
    // Dida looks around until the answer arrives.
    const look=()=>{if(!holding&&!grab)dida.act('scout')}
    look()
    search=setInterval(look,durationOf.scout*1000)
  }
  form.onsubmit=async e=>{
    e.preventDefault()
    if(asking)return mac.command('agentCancel',{id:'ask'})
    const text=field.value.trim()
    if(field.hidden||!text)return
    working(true)
    const result=await mac.command('ask',{text})
    working(false)
    if(!result)return field.focus()
    if(result.error)return error(Error(result.error))
    field.value=''
    send.disabled=true
    dida.act('happy')
    if(!result.links.length&&!result.entries.length&&result.text.length<28){
      message(result.text,3600)
      return field.focus()
    }
    showAnswer(result)
  }
  window.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if((e.metaKey||e.ctrlKey)&&e.key==='/'){
      e.preventDefault()
      expand(field.hidden)
    }else if(e.key==='Escape'&&form.contains(e.target)&&!field.hidden){
      e.preventDefault()
      expand(false)
    }
  })
}

window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return
  if((e.metaKey||e.ctrlKey)&&e.key===','){e.preventDefault();settings()}
  if(e.key==='Escape'&&!box.hidden){
    if(page==='home'||page==='preferences'&&shortcut)toggle(false)
    else back()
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
pet.oncontextmenu=e=>{e.preventDefault();box.hidden||page!=='preferences'?settings():toggle(false)}
function aim(e,files=false){
  const b=pet.getBoundingClientRect()
  dida.point(((e.clientX-b.x)/b.width-.41)*1.64,(.48-(e.clientY-b.y)/b.height)*1.64,files)
}
window.addEventListener('pointermove',e=>{
  if(!grab||!box.hidden){if(!pet.matches('[data-receiving],[data-anticipating]')&&!holding)aim(e);return}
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
connectDrop(pet,$('inbox'),dida,accept,error,()=>!busy,async url=>{
  let source
  try{source=linkInfo(url).source}catch(e){return error(e)}
  const id=++lastDrop
  holding=true
  endDemo()
  const file=new File([],source+'.url',{type:'text/uri-list'})
  const [ok]=await Promise.all([
    run('share',{url,...filingArgs()}),displaySigns(signs([file]),id)
  ])
  if(id===lastDrop)releaseSigns(ok?'stash':'look','scout')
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
const fileReactions={사진:'wash',PDF:'cache',문서:'cache',동영상:'scout',링크:'scout'}
async function accept(files){
  if(!files.length||busy)return
  const id=++lastDrop
  holding=true
  endDemo()
  message(files.length+'개 저장 중…',60000)
  // Keep the whole batch together for storage. Only the placards are grouped.
  const groups=signs(files)
  const [saved]=await Promise.all([
    run('add',{files,...filingArgs()}),displaySigns(groups,id)
  ])
  const reaction=groups.length>1?'cache':fileReactions[groups[0].label]||'snack'
  if(id===lastDrop)releaseSigns(saved?'stash':'look',reaction)
}
function releaseSigns(action,reaction){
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
  dida.act(action||'',false,reaction)
}
run('status')
