const path=require('node:path')

// Only the trusted main process can obtain or pass a native pointer. Geometry
// comes from the visible renderer, in content coordinates (not Retina pixels).
function material(win,{app,nativeTheme}){
  if(process.platform!=='darwin')return ()=>{}
  let bridge,rect,mode
  try{
    bridge=require(path.join(app.isPackaged?process.resourcesPath:path.join(__dirname,'../dist'),'glass.node'))
  }catch(error){
    console.warn('Using CSS material:',error.message)
    return ()=>{}
  }
  function apply(){
    if(win.isDestroyed())return
    try{
      const next=bridge.update(win.getNativeWindowHandle(),...(rect||[0,0,0,0,0,1]))
      if(next!==mode){
        mode=next
        win.webContents.send('material-mode',mode)
      }
    }catch(error){
      console.warn('Unable to update the native material:',error.message)
    }
  }
  nativeTheme.on('updated',apply)
  win.once('closed',()=>nativeTheme.off('updated',apply))
  return bounds=>{
    if(bounds){
      if(!Array.isArray(bounds)||bounds.length!==6||!bounds.every(Number.isFinite))return
      const [x,y,w,h,r,alpha]=bounds
      const [width,height]=win.getContentSize()
      if(x<0||y<0||w<1||h<1||x+w>width+1||y+h>height+1||r<0||r>40||alpha<.25||alpha>1)return
    }
    rect=bounds
    apply()
  }
}
module.exports={material}
