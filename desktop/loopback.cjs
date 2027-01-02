const http=require('node:http')
const {randomBytes,createHash}=require('node:crypto')
const random=()=>randomBytes(32).toString('base64url')

// OAuth for an installed app: the system browser signs in and returns a
// one-time code to an ephemeral 127.0.0.1 listener, bound by state and PKCE.
// start() receives the exact redirect and returns the address to open.
async function loopback(start,open,signal){
  const state=random(),verifier=random()
  const challenge=createHash('sha256').update(verifier).digest('base64url')
  let finish,fail
  const result=new Promise((resolve,reject)=>{finish=resolve;fail=reject})
  result.catch(()=>{})
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    if(req.method!=='GET'||url.pathname!=='/callback'||url.searchParams.get('state')!==state){
      res.writeHead(400).end()
      return
    }
    const code=url.searchParams.get('code')
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'})
    res.end('<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Dida</title>'+
      '<body style="margin:0;height:100vh;display:grid;place-items:center;background:#b9c8b4;color:#17332b;font:500 24px -apple-system,sans-serif">'+
      (code?'You’re connected':'Connection canceled'))
    if(code)finish(code)
    else fail(Error('Sign-in canceled.'))
  })
  await new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.listen(0,'127.0.0.1',resolve)
  })
  const redirect_uri='http://127.0.0.1:'+server.address().port+'/callback'
  const timeout=setTimeout(()=>fail(Error('Sign-in timed out. Connect again.')),180000)
  const abort=()=>fail(new DOMException('Cancelled','AbortError'))
  signal?.addEventListener('abort',abort)
  if(signal?.aborted)abort()
  try{
    const params={redirect_uri,response_type:'code',state,code_challenge:challenge,code_challenge_method:'S256'}
    const code=await Promise.race([result,(async()=>{
      await open(await start(params))
      return result
    })()])
    return {code,verifier,redirect_uri}
  }finally{
    clearTimeout(timeout)
    signal?.removeEventListener('abort',abort)
    server.close()
    server.closeAllConnections()
  }
}
module.exports={loopback}
