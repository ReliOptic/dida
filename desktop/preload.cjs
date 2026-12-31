const {contextBridge,ipcRenderer,webUtils}=require('electron')
contextBridge.exposeInMainWorld('mac',{
  command:(name,payload)=>{
    if(name==='add'){
      const sources=payload.files.map(file=>webUtils.getPathForFile(file))
      if(sources.some(path=>!path))throw Error('Finder에서 파일을 선택해 주세요.')
      payload={parent:payload.parent,sources,auto:payload.auto===true}
    }
    return ipcRenderer.invoke('library',name,payload)
  },
  widget:(name,value)=>ipcRenderer.send('widget',name,value),
  onPosition:f=>ipcRenderer.on('panel-position',(_,pos)=>f(pos)),
  onNearby:f=>ipcRenderer.on('nearby',(_,x,y)=>f(x,y))
})
