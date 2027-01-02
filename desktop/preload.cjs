const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('mac',{
  command:async(name,payload)=>{
    if(name==='add'){
      // A pasted picture has no file yet, so its contents go along instead.
      const sources=await Promise.all(payload.files.map(async file=>webUtils.getPathForFile(file)||
        {name:file.name,data:file.size<=64e6?new Uint8Array(await file.arrayBuffer()):null}))
      if(sources.some(x=>x.data===null))throw Error('Choose the file in Finder.')
      payload={parent:payload.parent,libraryId:payload.libraryId,sources,auto:payload.auto===true,photoDays:payload.photoDays}
    }
    if(name==='watch'&&payload.folder){
      const dir=webUtils.getPathForFile(payload.folder)
      if(!dir)throw Error('Choose the folder in Finder.')
      payload={libraryId:payload.libraryId,dir}
    }else if(name==='watch')payload={libraryId:payload.libraryId,id:payload.id,mode:payload.mode}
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
