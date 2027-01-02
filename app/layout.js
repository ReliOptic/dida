// All native geometry is measured in screen points, including on Retina.
export const ranges={
  petScale:[.65,1.5],petOpacity:[.25,1],
  panelScale:[.8,1.25],panelOpacity:[.25,1]
}
export const petBase=336, panelBase=320, panelHeight=440, inset=20, headroom=32
export const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))

export function appearance(values={}){
  return Object.fromEntries(Object.entries(ranges).map(([key,[low,high]])=>{
    const raw=values?.[key]
    return [key,Number.isFinite(raw)?clamp(Math.round(raw*20)/20,low,high):1]
  }))
}

export function fit(rect,area){
  return {...rect,
    x:clamp(rect.x,area.x,area.x+area.width-rect.width),
    y:clamp(rect.y,area.y,area.y+area.height-rect.height)}
}

// Preserve the centre of the feet when resizing. Keep the preferred anchor
// separate from the temporary fit so resizing back never drifts along a Dock.
export function layout(area,anchor,values,open,left,prompt=false){
  // Reserve room below the feet without stretching the actor hit map or
  // the menu's AppKit surface. Anchor height excludes this strip.
  const strip=prompt?52:32
  const pos=place({ ...area,height:area.height-strip },anchor,values,open,left)
  return {...pos,strip,bounds:{...pos.bounds,height:pos.bounds.height+strip}}
}

function place(area,anchor,values,open,left){
  const {petScale,panelScale}=appearance(values)
  const size=Math.min(Math.round(petBase*petScale),area.height-headroom,area.width)
  const idle=fit({
    x:Math.round(anchor.x+(anchor.width-size)/2),
    y:anchor.y+anchor.height-size-headroom,
    width:size,height:size+headroom
  },area)
  if(!open)return {bounds:idle,x:0,y:headroom,size,open}
  const before=idle.x-area.x,after=area.width-size-before
  left??=before>=after
  // Only the outer, transparent margin of the actor overlaps the popover.
  const overlap=Math.round(size*.16)
  const scale=Math.min(panelScale,(area.width-size+overlap-inset)/panelBase)
  const extent=inset+Math.round(panelBase*scale)-overlap
  const width=size+extent
  const height=Math.min(area.height,Math.max(idle.height,Math.ceil(panelHeight*scale)+headroom))
  const bounds=fit({width,height,x:idle.x-(left?extent:0),y:idle.y+idle.height-height},area)
  return {bounds,x:left?extent:0,y:idle.y+headroom-bounds.y,size,open,left,scale}
}
