const {test}=require('node:test')
const assert=require('node:assert/strict')
const {appearance,layout,petBase,headroom,panelBase,inset}=require('../app/layout.js')

test('Appearance preserves existing user preferences and only admits finite slider steps',()=>{
  assert.deepEqual(appearance({track:false}),{petScale:1,petOpacity:1,panelScale:1,panelOpacity:1})
  assert.deepEqual(appearance({petScale:2,petOpacity:0,panelScale:.01,panelOpacity:.42}),
    {petScale:1.5,petOpacity:.25,panelScale:.8,panelOpacity:.4})
  assert.deepEqual(appearance({petOpacity:'0.4',petScale:null,panelScale:NaN,panelOpacity:Infinity}),appearance())
})

test('Every size step fits the work area, including side Docks and negative display coordinates',()=>{
  const areas=[{x:0,y:24,width:1440,height:790},{x:-1216,y:130,width:1216,height:680},
    {x:92,y:-768,width:936,height:734},{x:0,y:0,width:800,height:520}]
  for(const prompt of [false,true])for(const a of areas)for(const fx of [0,.5,1])for(const fy of [0,.5,1]){
    const anchor={width:petBase,height:petBase+headroom,
      x:a.x+Math.round((a.width-petBase)*fx),y:a.y+Math.round((a.height-petBase-headroom)*fy)}
    const side=layout(a,anchor,{},true).left
    for(let i=13;i<=30;i++)for(let j=16;j<=25;j++){
      const p={petScale:i/20,panelScale:j/20}
      const open=layout(a,anchor,p,true,side,prompt)
      const closed=layout(a,anchor,p,false,undefined,prompt)
      for(const {bounds:b,x,y,size,strip} of [closed,open]){
        assert(Object.values(b).every(Number.isInteger))
        assert(b.x>=a.x&&b.x+b.width<=a.x+a.width)
        assert(b.y>=a.y&&b.y+b.height<=a.y+a.height)
        assert(x>=0&&x+size<=b.width)
        assert(y>=headroom&&y+size+strip<=b.height)
      }
      assert.equal(closed.size,open.size)
      assert.equal(open.bounds.y+open.y,closed.bounds.y+closed.y)
      assert.equal(open.left,side)
      assert(open.scale<=p.panelScale)
      const edge=open.left?open.x:open.bounds.width-open.size
      assert.equal(edge+Math.round(open.size*.16),inset+Math.round(panelBase*open.scale))
      if(fx!==.5)assert.equal(open.bounds.x+open.x,closed.bounds.x)
    }
  }
})
