import {appearance} from './layout.js'
import {couplePanel,bindAppearance} from './panel.js'
import {connectDrop} from './drop.js'
import {inside,plan,join,category,count} from './files.js'
import {dayOf,briefFor,validDay,linkInfo} from './archive.js'
import {captureDay} from './prepare.js'
import {player} from './player.js'
import {preview,exportPreview} from './preview.js'
import {signs,paintSign,reactionTo} from './sign.js'
import {durationOf} from './animate.js'
import {tap} from './feedback.js'
import {icon} from './icons.js'
import {conversation} from './conversation.js'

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
  catch{message('This only lasts until you quit')}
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
  if($('character').hidden)return message('Moves need WebGL 2')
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
  return pending?pending+' waiting':state.cloud.rootId?'Synced':'Connecting'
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
  $('issue').textContent=e.message||'Couldn’t save that. Check the file and where it’s kept.'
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
  preferences:'Settings',appearance:'Size and opacity',drive:'Storage',behavior:'Character',schedule:'Daily brief',
  connections:'Auto-collect',connection:'Source',sourceForm:'Add a source',
  shareForm:'Add a link',brief:'Daily brief',make:'New folder',
  migration:'Keep in a folder',account:'Account',agents:'Agent',answer:'Dida'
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
  const menu=focus?.closest('.menu')
  ;(menu?openerOf(menu):focus)?.focus({preventScroll:true})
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
  const current=parent?parent.split('/').at(-1):'Today'
  $('heading').textContent=home?current:titles[page]
  $('back').hidden=home&&!parent
  closeMenus()
  $('add').hidden=$('metadata').hidden=!home
  for(const el of $('moreMenu').querySelectorAll('[data-home]'))el.hidden=!home||!mac&&el.id!=='settings'
  $('endTalk').hidden=page!=='answer'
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
      $('sourceCount').textContent=active?active+' on':sources.length?'Paused':'Off'
      $('scheduleTime').textContent=state.options?new Date('2000-01-01T'+state.options.at).toLocaleTimeString('en-US',{timeStyle:'short'}):''
      $('agentName').textContent=agents.presets.find(x=>x.id===agents.id)?.name||''
      $('rateName').textContent=$('frequency').selectedOptions[0].textContent
      break
    }
    case 'schedule':
      $('at').value=state.options.at
      $('notify').checked=state.options.notify
      $('scheduleNote').textContent='Saved to '+shortLocation()+' on days with something new.'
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
      if(!state.sources?.length)$('heading').textContent='Auto-collect'
      if(changed)$('sourceForm').reset()
      renderSourceForm()
      break
    case 'shareForm':if(changed)$('url').focus();break
    case 'make':
      if(changed){$('name').value='';$('name').focus()}
      break
  }
}

// Menus hold what is used now and then. The board itself shows the archive.
const openerOf=menu=>box.querySelector('[aria-controls='+menu.id+']')
function closeMenus(except){
  for(const menu of box.querySelectorAll('.menu'))if(menu!==except){
    menu.hidden=true
    openerOf(menu).setAttribute('aria-expanded','false')
  }
}
for(const menu of box.querySelectorAll('.menu')){
  const opener=openerOf(menu)
  const rows=()=>[...menu.querySelectorAll('button:not([hidden])')]
  opener.onclick=e=>{
    closeMenus(menu)
    menu.hidden=!menu.hidden
    opener.setAttribute('aria-expanded',String(!menu.hidden))
    if(!menu.hidden&&e.detail===0)rows()[0].focus()
  }
  menu.addEventListener('click',()=>closeMenus())
  menu.addEventListener('keydown',e=>{
    const step={ArrowDown:1,ArrowUp:-1}[e.key]
    if(!step)return
    e.preventDefault()
    const all=rows()
    all.at((all.indexOf(document.activeElement)+step)%all.length).focus()
  })
}
window.addEventListener('pointerdown',e=>{if(!e.target.closest('.menu,[aria-haspopup=menu]'))closeMenus()})

function renderWeek(){
  const days=Array.from({length:7},(_,i)=>{
    const date=new Date()
    date.setHours(12)
    date.setDate(date.getDate()-6+i)
    const day=dayOf(date)
    return {date,day,size:currentBrief(day).entries.length}
  })
  const most=Math.max(...days.map(x=>x.size),1)
  $('week').replaceChildren(...days.map(({date,day,size},i)=>{
    const button=item('button','')
    const bar=item('i','')
    bar.style.setProperty('--fill',size?.25+.75*size/most:0)
    button.append(bar,item('span',date.toLocaleDateString('en-US',{weekday:'narrow'})))
    button.title=date.toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric'})+(size?' · '+count(size,'item'):'')
    button.setAttribute('aria-label',button.title)
    button.classList.toggle('now',i===6)
    button.onclick=()=>openBrief(day)
    return button
  }))
}

function renderHome(){
  const children=inside(state.items,parent)
  const files=children.filter(f=>!f.folder).length,folders=children.length-files
  const today=currentBrief(dayOf())
  $('metadata').textContent=parent?[folders?count(folders,'folder'):'',files?count(files,'file'):''].filter(Boolean).join(', '):
    new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'})
  $('metadata').hidden=!$('metadata').textContent
  $('today').hidden=!!parent
  $('todayCount').textContent=today.entries.length
  $('todaySummary').textContent=today.summary||'Nothing yet'
  if(!parent)renderWeek()
  $('repair').hidden=!state.locked&&!state.cloud?.error
  $('repair').textContent=state.locked?'Allow folder access':'Check the Drive connection'
  $('quickDrive').hidden=!$('repair').hidden
  $('place').replaceChildren(icon(state.cloud?'drive':state.external?'folder':'disk'))
  $('location').textContent=state.cloud?'Google Drive':shortLocation()
  $('location').title=state.label
  const synced=!!state.cloud?.rootId&&!pendingFiles()
  $('driveAction').textContent=state.cloud?cloudStatus():mac?'Connect Drive':'Change'
  if(synced)$('driveAction').prepend(icon('check'))
  $('driveAction').classList.toggle('action',!state.cloud)
  const focused=document.activeElement?.dataset.file
  const jobs=plan(state.items,parent)
  const groups=new Map()
  for(const job of jobs)groups.set(job.to,1+(groups.get(job.to)||0))
  $('sort').hidden=!jobs.length
  $('sort').lastElementChild.textContent='Tidy '+jobs.length
  $('sort').title='Sort into '+[...groups].map(([name,n])=>name+' ('+n+')').join(', ')
  $('shelf').hidden=!children.length||!!parent&&!jobs.length
  $('shelf').querySelector('h2').hidden=!!parent
  const active=state.sources?.filter(s=>!s.paused).length||0
  $('quickSources').querySelector('small').textContent=active?active+' on':''
  $('inbox').classList.toggle('populated',!!children.length)
  $('files').replaceChildren()
  for(const child of children){
    const row=item('button','','file')
    row.dataset.file=child.id
    const fileAction=mac?'Show in Finder':'Download'
    row.title=child.name+(child.folder?'':' · '+fileAction)
    row.append(icon(child.folder?'folder':child.url?'link':category(child.name)==='Images'?'photo':'file'),item('span',child.name),
      icon(child.folder||mac?'next':'down'))
    if(state.cloud&&!child.folder&&(child.error||!child.remoteId)){
      const badge=item('small',child.error?'Retry':'Waiting')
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
  $('driveState').textContent=cloud?(cloud.error||cloudStatus()+' · filed by date'):
    locked?'Dida needs permission to save here.':external&&mac?state.label:''
  $('driveState').hidden=!$('driveState').textContent
  $('driveState').classList.toggle('failed',!!cloud?.error||!!locked)
  $('authorize').hidden=!locked
  $('filingOptions').hidden=!!cloud
  $('filing').value=isDaily()?'daily':preferences.auto?'category':'manual'
  $('filingHint').textContent={
    manual:'Goes into whichever folder is open.',
    category:'Sorted into Documents, Images and so on.',
    daily:'Photos by date taken, the rest by date added.'
  }[$('filing').value]
  $('googleLogin').hidden=!mac||!!cloud
  $('syncDrive').hidden=!cloud||(!cloud.error&&!!cloud.rootId&&!pendingFiles())
  $('driveFolder').hidden=!cloud?.rootId
  $('manage').hidden=!cloud
  $('chooseFolder').hidden=!!cloud||!canPick
  $('chooseFolder').querySelector('span').textContent=external?'Choose another folder':'Keep in a folder'
  $('local').hidden=!external
  $('local').querySelector('span').textContent='Move back to this '+(mac?'Mac':'browser')
  $('pickerHelp').hidden=canPick
  $('topwindow').hidden=canPick||window.self===window.top
  if(!$('topwindow').hidden)$('topwindow').href=location.href
}

const modeNames={papers:'Photos and documents',pdf:'PDFs',photos:'Photos',screenshots:'Screenshots',documents:'Documents'}
async function loginSetting(enabled){
  try{
    const result=await mac.command('launchAtLogin',{enabled})
    $('loginSetting').hidden=!result?.available
    $('launchAtLogin').checked=!!result?.enabled
    if(typeof enabled==='boolean'&&result?.enabled!==enabled)message('Check Login Items in System Settings')
  }catch(e){error(e)}
}
$('launchAtLogin').onchange=()=>loginSetting($('launchAtLogin').checked)
if(mac)loginSetting()

function sourceName(s){
  return s.kind==='Folder'?s.label+' · '+modeNames[s.mode]:s.kind+' · '+s.label
}
function sourceStatus(s){
  if(s.paused)return 'Paused'
  if(s.error)return s.error
  const when=s.lastRun?'Checked '+new Date(s.lastRun).toLocaleString('en-US',{dateStyle:'medium',timeStyle:'short'}):'Not checked yet'
  return when+(s.pending?' · '+s.pending+' waiting':'')
}
function renderSources(){
  const sources=state.sources||[]
  const active=sources.filter(x=>!x.paused)
  const pending=active.reduce((sum,row)=>sum+(row.pending||0),0)
  const total=sources.reduce((sum,row)=>sum+(row.total||0),0)
  $('sourceSync').hidden=!active.length
  $('watchTitle').textContent=active.length?'Watching '+count(active.length,'place'):'Paused'
  $('watchCount').textContent=total+' collected'+(pending?' · '+pending+' waiting':'')+' · '+shortLocation()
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
    Obsidian:'Copies every .md note in the folder, except hidden folders.',
    Notion:'Copies one page you’ve shared with the connection. Add subpages separately.',
    Slack:'Copies one message and its attachment links.',
    Channel:'Paste any message link from the channel. Dida collects posts from now on.'
  }
  const scope=$('existing').checked?'Existing and new items are':'New and changed items are'
  $('scopeText').textContent=folder?
    scope+' copied to '+shortLocation()+', up to 3 a minute. Originals stay put.':
    notes[kind]+' Checks every 15 minutes.'
  $('addConnection').textContent=folder?'Choose folder':local?'Choose Obsidian folder':'Connect'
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
  $('briefSummary').textContent=(summary||'Nothing saved')+(pending?' · '+pending+' waiting':'')
  const list=$('briefRows')
  list.replaceChildren()
  for(const section of sections){
    list.append(item('h2',section.group))
    for(const entry of section.items){
      const row=item('div','','between')
      const button=item('button','','file')
      button.append(icon(entry.url?'link':section.group==='Photos'?'photo':'file'),item('span',entry.name),item('small',entry.source||'Dida'))
      button.title=entry.name+(mac?entry.remoteId?' · Open in Drive':' · Show in Finder':' · Download')
      button.onclick=()=>run(mac?'openEntry':'file',{id:entry.id})
      row.append(button)
      if(entry.url||entry.sourceId&&state.sources?.some(x=>x.id===entry.sourceId)){
        const open=item('button','','origin')
        open.append(icon('original'))
        open.setAttribute('aria-label','Open the original of '+entry.name)
        open.title='Open the original of '+entry.name
        open.onclick=()=>mac?run('openEntry',{id:entry.id,origin:true}):window.open(entry.url,'_blank','noopener,noreferrer')
        row.append(open)
      }
      list.append(row)
    }
  }
  if(!entries.length)list.append(item('p',pending?'Shows here once Drive has it':'Nothing from this day','empty'))
  $('saveReport').hidden=!entries.length
  $('saveReport').textContent=mac?(state.cloud?'Save brief to Drive':'Save brief'):'Download brief'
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
  pet.setAttribute('aria-label',open?'Close Dida':'Open Dida')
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
      message('Keeping in '+shortLocation())
    }
    if(cmd==='organize'){dida.act('dig');message('Tidied up')}
    if(cmd==='add'){
      const types=new Set(args.files.map(file=>category(file.name)))
      const where=args.auto&&types.size===1?[...types][0]:parent?parent.split('/').at(-1):shortLocation()
      const saved=args.files.length-(result.skipped||0)
      if(!saved)message('You already have that')
      else if(state.cloud)message('Saved · '+saved+' on the way to Drive',2800,true)
      else message(saved+' saved'+(isDaily()?'':' to '+where)+(result.skipped?' · '+count(result.skipped,'duplicate')+' skipped':''),2800,true)
    }
    if(cmd==='report')message(mac?(state.cloud?'Brief saved to Drive':'Brief saved'):'Brief downloaded')
    if(cmd==='share'){
      message(result.skipped?'You already have that link':state.cloud?'Link saved · on its way to Drive':'Link saved',2800,!result.skipped)
      $('shareForm').reset()
    }
    if(cmd==='sourcePause')message(args.paused?'Auto-collect paused':'Watching again')
    if(cmd==='sourceRemove'){
      $('connectionsList').replaceChildren()
      message('Disconnected')
    }
    if(['sourceAdd','sourceSync'].includes(cmd)){
      if(cmd==='sourceAdd')$('sourceForm').reset()
      message(result.failures?'Check the connection':result.added?count(result.added,'new item')+' saved':cmd==='sourceAdd'?'Connected. Watching for new items':'Nothing new')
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
    message('Choose your account in the browser',180000)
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
  message('Google Drive connected',2800,true)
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
    let note={missing:'Install','signed-out':'Sign in'}[status]||''
    if(id==='dida')note=!selected?'':status==='ready'?'Shared works on':'Add shared works'
    if(working)note='Cancel'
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
  try{const name=await exportPreview();render();message('Copied to '+name)}
  catch(e){error(e)}
}
$('pick').onclick=()=>$('input').click()
$('close').onclick=()=>toggle(false)
$('quit').onclick=()=>mac.widget('exit')
$('folder').onclick=()=>render('make')
$('sort').onclick=()=>run('organize')
$('manage').onclick=()=>render('account')
$('googleLogin').onclick=$('reconnect').onclick=connectDrive
$('syncDrive').onclick=()=>run('sync')
$('driveFolder').onclick=()=>run('driveFolder')
$('disconnect').onclick=()=>run('disconnect')
mac?.onError(error)
mac?.onFound(({root,added,found,cloud})=>{
  if(root!==state.id||busy||holding||pet.hasAttribute('data-receiving'))return
  const label=found.length===1?found[0].label:count(found.length,'place')
  message(added+' collected from '+label,3800)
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
  if(lastPending&&next.cloud&&!next.cloud.error&&!pendingFiles())message('Everything is in Drive')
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
  const form=$('prompt'),toggler=$('promptToggle'),field=$('promptText'),send=$('promptSend')
  const talk=conversation($('turns'),{mac,open:run,choose:ask})
  let asking=0,current,search
  form.hidden=false
  function expand(open){
    const label=open?'Hide the field':'Ask Dida'
    toggler.replaceChildren(icon(open?'collapse':'prompt'))
    toggler.setAttribute('aria-expanded',String(open))
    toggler.setAttribute('aria-label',label)
    toggler.title=label+' (⌘/)'
    field.hidden=send.hidden=!open
    form.classList.toggle('expanded',open)
    mac.widget('prompt',open)
    if(open&&!talk.empty)show()
    const target=open?field:toggler
    target.focus({preventScroll:true})
  }
  // The conversation unfolds beside Dida, and folds back to the one line.
  const seen=()=>!box.hidden&&page==='answer'
  function show(){
    if(box.hidden)toggle(true)
    if(page!=='answer')render('answer')
    delete form.dataset.news
    talk.follow()
    field.focus({preventScroll:true})
  }
  function fold(){
    if(seen())toggle(false)
  }
  function end(){
    mac.command('agentForget')
    talk.clear()
    current=null
    field.placeholder='Ask Dida'
    delete form.dataset.news
    fold()
    expand(false)
  }
  toggler.onclick=()=>expand(field.hidden)
  field.onfocus=()=>{if(!talk.empty&&!seen())show()}
  function offer(){
    const stop=asking&&!field.value.trim()
    send.replaceChildren(icon(stop?'stop':'send'))
    send.setAttribute('aria-label',stop?'Stop':'Send')
    send.disabled=!asking&&!field.value.trim()
  }
  field.oninput=offer
  function working(){
    form.classList.toggle('waiting',!!asking)
    offer()
    clearInterval(search)
    if(!asking)return dida.stop?.()
    // Dida looks around until the answer arrives.
    const look=()=>{if(!holding&&!grab)dida.act('scout')}
    look()
    search=setInterval(look,durationOf.scout*1000)
  }
  async function ask(text){
    // Without an agent Dida only looks through the archive. Unfold for finds.
    const quick=agents.id==='dida'&&talk.empty
    const turn=talk.add(text)
    current=turn
    if(!quick)show()
    asking++
    working()
    const result=await mac.command('ask',{text,id:turn.id})
    asking--
    working()
    if(current!==turn)return turn.stop()
    if(!result)return turn.stop()
    if(result.error)turn.fail(result.error,()=>ask(text))
    else{
      turn.finish(result)
      dida.act('happy')
      field.placeholder=result.choices.length?'Or say it your way':'Reply'
      if(quick&&!result.links.length&&!result.entries.length&&!result.choices.length){
        message(result.text,3600)
        talk.clear()
        field.placeholder='Ask Dida'
        return field.focus()
      }
    }
    if(quick)return show()
    if(seen()&&document.hasFocus())return
    // Nobody was watching. The line under Dida keeps a mark until it is read.
    if(!seen())form.dataset.news=''
    message((result.error||result.text).split('\n')[0]||result.entries[0]?.name||'Your turn',6000)
  }
  form.onsubmit=e=>{
    e.preventDefault()
    const text=field.value.trim()
    if(field.hidden)return
    if(!text){
      if(asking)mac.command('agentCancel',{id:'ask'})
      return
    }
    field.value=''
    offer()
    ask(text)
  }
  $('endTalk').onclick=end
  // Turning to something else folds the conversation. It goes on meanwhile.
  window.addEventListener('blur',()=>{
    fold()
    document.activeElement?.blur()
  })
  window.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if((e.metaKey||e.ctrlKey)&&e.key==='/'){
      e.preventDefault()
      expand(field.hidden)
    }else if(e.key==='Escape'&&!box.querySelector('.menu:not([hidden])')&&(seen()||form.contains(e.target)&&!field.hidden)){
      e.preventDefault()
      fold()
      expand(false)
    }
  })
}

window.addEventListener('keydown',e=>{
  if(e.defaultPrevented||e.isComposing)return
  if((e.metaKey||e.ctrlKey)&&e.key===','){e.preventDefault();settings()}
  if(e.key==='Escape'&&!box.hidden){
    const open=box.querySelector('.menu:not([hidden])')
    if(open){closeMenus();return openerOf(open).focus()}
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
    pet.setAttribute('aria-description','Receiving '+count+' × '+label)
    dida.receive(file,count,i>0)
    if($('character').hidden){
      const sign=$('fallbackSign')
      sign.hidden=false
      $('still').hidden=true
      $('grip').hidden=false
      paintSign(sign,label,count)
      if(label==='Photo'&&file.size<=48e6){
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
  message('Saving '+count(files.length,'item')+'…',60000)
  // Keep the whole batch together for storage. Only the placards are grouped.
  const groups=signs(files)
  const [saved]=await Promise.all([
    run('add',{files,...filingArgs()}),displaySigns(groups,id)
  ])
  if(id===lastDrop)releaseSigns(saved?'stash':'look',reactionTo(groups))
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
