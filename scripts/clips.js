import {smooth} from '../app/sculpt.js'

export const clips={
  Idle:6, Collect:3.5, Nibble:2.25, Sort:2, Listen:1.5, Hop:1, Sleep:6, Scout:3.5, Wash:3.75, Cache:3.25
}

// Return to the exact resting pose at both ends of each reusable clip.
// The file sample is a neutral PDF card. The app fills it at drop time.
export function sequence(name,at){
  const duration=clips[name]
  if(name==='Idle')return [at,'',0]
  const phase=at/duration
  const time=duration===6?at:duration*.19*(1-Math.cos(phase*2*Math.PI))
  if(name==='Collect'){
    if(at<.75)return [time,'',0,0,0,smooth(.08,.65,at)]
    if(at<1.625)return [time,'receive',at-.75]
    return [time,'stash',at-1.625]
  }
  const action={Nibble:'snack',Sort:'dig',Listen:'look',Hop:'happy',Sleep:'sleep',Scout:'scout',Wash:'wash',Cache:'cache'}[name]
  return [time,action,at,0,0,0,0,duration]
}
