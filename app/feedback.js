// One quiet, dry impact. Generate only a short burst of filtered noise.
let context
export async function tap(){
  if(!window.AudioContext)return
  try{
    context??=new AudioContext({latencyHint:'interactive'})
    if(context.state!=='running'){
      // Do not queue sounds that might play on a later user gesture.
      await Promise.race([context.resume(),new Promise(resolve=>setTimeout(resolve,150))])
      if(context.state!=='running')return
    }
    const buffer=context.createBuffer(1,Math.floor(.072*context.sampleRate),context.sampleRate)
    const samples=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++){
      const t=i/context.sampleRate
      samples[i]=(Math.random()*2-1)*Math.exp(-t*86)*Math.min(1,t*1100)*.34
    }
    const source=context.createBufferSource()
    const shell=context.createBiquadFilter()
    source.buffer=buffer
    shell.type='bandpass'
    shell.frequency.value=1180
    shell.Q.value=2.4
    source.connect(shell).connect(context.destination)
    source.start()
  }catch{/* Audio may be unavailable. The visual receipt still works. */}
}
