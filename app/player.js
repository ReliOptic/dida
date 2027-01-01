import {stage} from './animate.js'

export function player(canvas,still){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'})
  const info=gl?.getExtension('WEBGL_debug_renderer_info')
  const software=info&&/swiftshader|llvmpipe|software|lavapipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  if(gl){
    canvas.hidden=false
    try{
      const live=stage(canvas,false,!!software)
      still.hidden=true
      return live
    }catch(e){console.warn('3D rendering unavailable',e);canvas.hidden=true}
  }
  // Preserve file collection even on older computers without WebGL 2.
  const helper=document.createElement('canvas')
  helper.width=helper.height=160
  const ctx=helper.getContext('2d',{willReadFrequently:true})
  function sample(){ctx.drawImage(still,0,0,160,160)}
  if(still.complete)sample()
  else still.onload=sample
  return {
    companion(side){still.classList.toggle('face-right',side>0)},
    hit(x,y){
      if(still.classList.contains('face-right')&&!still.hidden)x=1-x
      return ctx.getImageData(x*160,y*160,1,1).data[3]>40
    },
    act(){},point(){},stop(){},receive(){},turnBy(){}
  }
}
