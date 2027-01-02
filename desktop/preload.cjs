const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('mac',{
  command:(name,payload)=>{
    if(name==='add'){
      const sources=payload.files.map(file=>webUtils.getPathForFile(file))
      if(sources.some(path=>!path))throw Error('Choose the files in Finder.')
      payload={parent:payload.parent,libraryId:payload.libraryId,sources,auto:payload.auto===true,photoDays:payload.photoDays}
    }
    return ipcRenderer.invoke('library',name,payload)
  },
  widget:(name,value)=>ipcRenderer.send('widget',name,value),
  onFound:f=>ipcRenderer.on('source-found',(_,details)=>f(details)),
  onBrief:f=>ipcRenderer.on('show-brief',(_,day)=>f(day)),
  onMaterial:f=>ipcRenderer.on('material-mode',(_,mode)=>f(mode)),
  onPosition:f=>ipcRenderer.on('panel-position',(_,pos)=>f(pos)),
  onAgents:f=>ipcRenderer.on('agents',(_,status)=>f(status)),
  onAnswer:f=>ipcRenderer.on('answer',(_,part)=>f(part)),
  onUpdate:f=>ipcRenderer.on('library-updated',(_,state)=>f(state)),
  onError:f=>ipcRenderer.on('library-error',(_,message)=>f(new Error(message))),
  onNearby:f=>ipcRenderer.on('nearby',(_,x,y)=>f(x,y))
})
