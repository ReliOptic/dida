const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')

test('everything the app loads at launch is packaged',()=>{
  const packed=fs.readFileSync('scripts/pack.mjs','utf8').match(/app\\\/\(\?!\(\?:([\w|]+)\)/)[1].split('|')
  const seen=new Set()
  const follow=file=>{
    if(seen.has(file)||!/^(app|desktop)\/.*js$/.test(file))return
    seen.add(file)
    for(const [,found] of fs.readFileSync(file,'utf8').matchAll(/(?:require\(|from )'(\.[^']+)'/g))follow(path.join(path.dirname(file),found))
  }
  follow('desktop/main.cjs')
  const needed=[...seen].filter(x=>x.startsWith('app/')).map(x=>path.basename(x,'.js'))
  assert.ok(needed.length>3)
  assert.deepEqual(needed.filter(x=>!packed.includes(x)),[])
})
