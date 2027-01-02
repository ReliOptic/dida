const {app,BrowserWindow,dialog,ipcMain,screen,shell,Menu}=require('electron')
const fs=require('node:fs')
const path=require('node:path')
const {original}=require('./forage.cjs')
const {Library}=require('./store.cjs')
const {Service,friendly}=require('./service.cjs')
const {Agents}=require('./agents.cjs')
const {Tiffin}=require('./tiffin.cjs')
const {Assistant}=require('./assistant.cjs')
const {linkInfo,sharedNote,dayOf}=require('../app/archive.js')

const {appearance,fit,layout,petBase,headroom}=require('../app/layout.js')
let visual=appearance(),position,promptOpen=false
let win, library, service, agents, assistant, anchor, panelOpen=false, dragging
let queue=Promise.resolve()
if(!app.requestSingleInstanceLock()) app.quit()
app.on('second-instance',()=>win?.show())

function resize(open=panelOpen,prompt=promptOpen){
  if(!panelOpen&&!promptOpen){
    anchor=win.getBounds()
    anchor.height-=position?.strip??0
  }
  promptOpen=prompt
  const work=screen.getDisplayMatching(anchor).workArea
  const side=panelOpen&&open?position.left:undefined
  position=layout(work,anchor,visual,open,side,promptOpen)
  panelOpen=open
  win.setBounds(position.bounds,false)
  win.webContents.send('panel-position',position)
}

async function run(command,payload){
  const parent=payload?.parent||''
  if(payload?.libraryId&&payload.libraryId!==library.root&&command!=='status')
    throw Error('보관함이 바뀌었어요. 저장 위치를 확인하세요.')
  switch(command){
    case 'disconnect':return service.disconnect()
    case 'options':return service.configure(payload)
    case 'sync':await service.tick(new Date(),true);break
    case 'brief':
    case 'report':{
      try{
        const brief=await service.brief(payload.day,command==='report')
        if(command==='report'&&!brief.entries.length)throw Error('이 날짜에 저장이 확인된 자료가 없어요.')
      }catch(e){throw Error(friendly(e))}
      break
    }
    case 'openEntry':{
      const entry=[...library.items,...library.remoteItems].find(x=>x.id===payload.id&&!x.folder)
      if(!entry)throw Error('이 항목을 찾을 수 없어요.')
      if(payload.origin&&entry.sourceId){
        const source=library.prefs.sources.find(x=>x.id===entry.sourceId)
        shell.showItemInFolder(await original(source,entry.originalPath))
      }
      else if(payload.origin&&entry.url)await shell.openExternal(linkInfo(entry.url).url)
      else if(entry.remoteId)await shell.openExternal('https://drive.google.com/open?id='+encodeURIComponent(entry.remoteId))
      else shell.showItemInFolder(await library.location(entry.id))
      break
    }
    case 'driveFolder':{
      const id=library.account?.rootId
      if(id)await shell.openExternal('https://drive.google.com/drive/folders/'+encodeURIComponent(id))
      break
    }
    case 'launchAtLogin':{
      if(process.platform!=='darwin'||!app.isPackaged)return {available:false}
      if(typeof payload?.enabled==='boolean')app.setLoginItemSettings({openAtLogin:payload.enabled})
      return {available:true,enabled:app.getLoginItemSettings().openAtLogin}
    }
    case 'openLink':await shell.openExternal(linkInfo(payload.url).url);break
    case 'share':{
      const saved=await library.note(sharedNote(payload),parent,payload.auto===true)
      return {...library.status(),skipped:saved?0:1}
    }
    case 'sourceAdd':{
      const {kind,token,url}=payload
      let dir
      if(kind==='Folder'){
        const answer=await dialog.showOpenDialog(win,{
          title:'디다가 살펴볼 Mac 폴더',
          message:(payload.include?'기존 자료와 새 자료를':'연결 후 추가하거나 바꾼 자료만')+
            (payload.recursive?' 하위 폴더까지 포함해 ':' 이 폴더에서 ')+library.status().label+'에 복사해요. 원본은 그대로 둡니다.',
          buttonLabel:'이 폴더에서 모으기',properties:['openDirectory']
        })
        if(answer.canceled)return null
        dir=answer.filePaths[0]
      }else if(kind==='Obsidian'){
        const answer=await dialog.showOpenDialog(win,{
          title:'Obsidian 보관함 또는 하위 폴더 선택',
          message:'선택한 폴더 아래의 모든 Markdown 노트를 현재 저장 위치로 복사합니다. 변경된 노트는 새 사본으로 보관해요.',
          buttonLabel:'이 폴더 연결',properties:['openDirectory']
        })
        if(answer.canceled)return null
        dir=answer.filePaths[0]
      }
      return service.sources.add({kind,url,token,dir,mode:payload.mode,include:payload.include,recursive:payload.recursive})
    }
    case 'sourcePause':return service.sources.pause(payload.id,payload.paused)
    case 'sourceRemove':return service.sources.remove(payload.id)
    case 'sourceSync':return service.sources.collect(true)
    case 'status':return library.status()
    case 'mkdir':return library.mkdir(parent,payload.name)
    case 'organize':return library.organize(parent)
    case 'add':return library.add(parent,payload.sources,payload.auto===true,payload.photoDays)
    case 'local':return library.switchTo()
    case 'reveal':{
      const err=await shell.openPath(await library.directory(parent))
      if(err)throw Error('폴더를 열 수 없어요.')
      break
    }
    case 'file':shell.showItemInFolder(await library.location(payload.id)); break
    case 'connect':{
      const location=path.join(app.getPath('home'),'Library','CloudStorage')
      const answer=await dialog.showOpenDialog(win,{
        title:'보관함을 만들 폴더 선택',
        message:'선택한 위치에 Dida 폴더를 만들어요. 데스크톱용 Google Drive 폴더도 선택할 수 있어요.',
        defaultPath:await driveStart(location),
        properties:['openDirectory','createDirectory'],buttonLabel:'여기에 보관'
      })
      if(!answer.canceled)return library.switchTo(answer.filePaths[0],payload.include===true)
      return null
    }
    default: throw Error('지원하지 않는 작업이에요.')
  }
  return library.status()
}

const enqueue=task=>{
  const result=queue.then(task)
  queue=result.catch(()=>{})
  return result
}

// Waiting for a browser, an installer or an answer must never hold up a drop.
let connecting
const independent={
  agents:async payload=>{
    if(payload?.detect)await agents.detect()
    return agents.status()
  },
  async agentOptions(payload){await agents.configure(payload);return agents.status()},
  async agentConnect({id}){await agents.connect(id);return agents.status()},
  async agentCancel({id}){agents.cancel(id);return agents.status()},
  async agentDisconnect(){
    await agents.tiffin.disconnect()
    await agents.check('dida')
    return agents.status()
  },
  ask:({text})=>assistant.ask(text),
  async google(){
    if(connecting)return connecting.abort()
    connecting=new AbortController()
    try{
      const account=await service.connect(connecting.signal)
      const status=await enqueue(()=>service.use(account))
      return status
    }finally{connecting=null}
  }
}

async function enrich(day){
  const root=library.root
  try{
    if(agents.jobs.has('brief')||!await agents.job('brief',signal=>assistant.enrich(day,{signal})))return
    await enqueue(()=>library.root===root?service.brief(day,true):null)
  }catch{
    // The brief itself is already saved. Only its wording stays plain.
  }finally{
    if(!win.isDestroyed())win.webContents.send('library-updated',library.status())
  }
}

function initWindow(){
  const area=screen.getPrimaryDisplay().workArea
  anchor=fit({width:petBase,height:petBase+headroom,
    x:area.x+area.width-petBase-36,y:area.y+area.height-petBase-headroom-32},area)
  win=new BrowserWindow({
    ...anchor,show:false,frame:false,transparent:true,backgroundColor:'#00000000',
    hasShadow:false,alwaysOnTop:true,skipTaskbar:true,resizable:false,fullscreenable:false,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),sandbox:true,nodeIntegration:false,contextIsolation:true}
  })
  win.setVisibleOnAllWorkspaces(true,{visibleOnFullScreen:false})
  win.webContents.setWindowOpenHandler(()=>({action:'deny'}))
  win.webContents.on('will-navigate',e=>e.preventDefault())
  win.webContents.on('will-attach-webview',e=>e.preventDefault())
  win.once('ready-to-show',()=>win.showInactive())
  win.loadFile(path.join(__dirname,'../dist/index.html'))
  const refit=()=>resize()
  screen.on('display-metrics-changed',refit)
  screen.on('display-removed',refit)
  win.once('closed',()=>{
    screen.off('display-metrics-changed',refit)
    screen.off('display-removed',refit)
  })
  const surface=require('./material.cjs').material(win,require('electron'))
  const trusted=e=>e.sender===win.webContents && e.senderFrame===win.webContents.mainFrame
  let pending=false
  function schedule(){
    if(pending)return
    pending=true
    queue=queue.then(()=>{
      // Anything added from here on needs another pass.
      pending=false
      return service.tick()
    }).then(()=>{
      const now=new Date()
      if(now.toTimeString().slice(0,5)>=library.prefs.at)enrich(dayOf(now))
    }).catch(()=>{
      if(!win.isDestroyed())win.webContents.send('library-error','자동 저장을 완료하지 못했어요. 저장 위치와 권한을 확인하세요.')
    }).finally(()=>{
      if(!win.isDestroyed())win.webContents.send('library-updated',library.status())
    })
  }
  setInterval(schedule,60000).unref()
  win.webContents.once('did-finish-load',schedule)
  ipcMain.handle('library',(e,cmd,payload)=>{
    if(!trusted(e))throw Error('접근할 수 없어요.')
    const task=Object.hasOwn(independent,cmd)?Promise.resolve().then(()=>independent[cmd](payload)):
      enqueue(()=>run(cmd,payload))
    if(cmd==='google'||cmd==='ask')task.then(schedule,()=>{})
    if(cmd==='report')task.then(()=>enrich(payload.day),()=>{})
    if(['add','share','sourceAdd','sourceSync','local','connect','organize','options'].includes(cmd))schedule()
    return task.catch(error=>error.name==='AbortError'?null:({error:
      Object.hasOwn(independent,cmd)?friendly(error):error.code==='EEXIST'?'같은 이름이 이미 있어요.':
      error.code?'저장 폴더의 연결과 권한을 확인해 주세요.':error.message}))
  })
  ipcMain.on('widget',(e,cmd,data)=>{
    if(!trusted(e))return
    switch(cmd){
      case 'menu':
        if(!data)surface(null)
        resize(!!data)
        break
      case 'prompt':resize(panelOpen,data===true);break
      case 'appearance':
        visual=appearance(data)
        resize()
        break
      case 'surface':if(panelOpen)surface(data);break
      case 'exit':app.quit();break
      case 'start':
        dragging={pointer:screen.getCursorScreenPoint(),rect:win.getBounds()};break
      case 'move':{
        if(!dragging||panelOpen)break
        const p=screen.getCursorScreenPoint(), {pointer,rect}=dragging
        win.setBounds(fit({...rect,x:rect.x+p.x-pointer.x,y:rect.y+p.y-pointer.y},screen.getDisplayNearestPoint(p).workArea))
        break
      }
      case 'end':
        if(dragging&&promptOpen&&!panelOpen){
          const rect=win.getBounds()
          if(rect.x!==dragging.rect.x||rect.y!==dragging.rect.y)anchor={...rect,height:rect.height-position.strip}
        }
        dragging=null
        break
    }
  })
  // Keep the drop destination registered while Finder crosses the window.
  // The renderer tests the visible figure before accepting a drag.
  if(process.platform==='darwin'){
    let previous=''
    const watch=setInterval(()=>{
      if(win.isDestroyed())return clearInterval(watch)
      if(panelOpen||dragging)return
      const p=screen.getCursorScreenPoint(), b=win.getBounds()
      const size=b.width
      const x=(p.x-b.x)/size, y=(p.y-b.y-headroom)/size, key=x+' '+y
      if(previous!==key&&x>-.6&&x<1.6&&y>-.6&&y<1.6){
        win.webContents.send('nearby',(x-.41)*1.5,(.5-y)*1.5)
      }
      previous=key
    },100)
  }
}
app.whenReady().then(async()=>{
  library=await new Library(app.getPath('userData')).init()
  service=new Service(library,require('electron'))
  agents=new Agents(library,{tiffin:new Tiffin(service.vault),open:url=>shell.openExternal(url)})
  assistant=new Assistant(library,agents,enqueue)
  agents.changed=()=>{
    if(win&&!win.isDestroyed())win.webContents.send('agents',agents.status())
  }
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Dida',submenu:[{role:'quit',label:'Dida 종료'}]},
    {label:'편집',submenu:[{role:'undo'},{role:'redo'},{role:'cut'},{role:'copy'},{role:'paste'},{role:'selectAll'}]}
  ]))
  initWindow()
  win.webContents.once('did-finish-load',()=>agents.detect())
  service.found=details=>{
    if(!win.isDestroyed())win.webContents.send('source-found',details)
  }
  service.notify=({summary,day})=>{
    const {Notification}=require('electron')
    if(!Notification.isSupported())return
    const root=library.root
    const note=new Notification({title:'Dida · '+day+' 브리프',body:summary})
    note.on('click',()=>{
      if(win.isDestroyed()||library.root!==root)return
      win.show()
      win.webContents.send('show-brief',day)
    })
    note.show()
  }
}).catch(err=>{dialog.showErrorBox('Dida',err.message);app.quit()})
app.on('window-all-closed',()=>app.quit())
// Leave no agent or installer running behind.
app.on('will-quit',()=>agents?.stop())

// Drive for desktop mounts one account per directory on modern macOS.
// Only suggest a starting location. Finder confirms the actual destination.
async function driveStart(location){
  try{
    const mounts=(await fs.promises.readdir(location)).filter(n=>/^GoogleDrive(-|$)/i.test(n))
    if(mounts.length===1){
      const drive=path.join(location,mounts[0])
      for(const name of ['My Drive','내 드라이브']){
        const root=path.join(drive,name)
        if(fs.existsSync(root))return root
      }
      return drive
    }
    return location
  }catch{return app.getPath('home')}
}
