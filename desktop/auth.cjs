const http=require('node:http')
const fs=require('node:fs/promises')
const path=require('node:path')
const {randomBytes,createHash,randomUUID}=require('node:crypto')

const scope='https://www.googleapis.com/auth/drive.file'
const tokenURL='https://oauth2.googleapis.com/token'
const random=()=>randomBytes(32).toString('base64url')

// Only the Electron main process handles credentials. No plaintext fallback.
class Vault {
  constructor(home,safeStorage){
    this.path=path.join(home,'dida-secrets.bin')
    this.storage=safeStorage
  }
  async read(){
    let data
    try{data=await fs.readFile(this.path)}
    catch(e){if(e.code==='ENOENT')return {};throw e}
    this.check()
    try{return JSON.parse(this.storage.decryptString(data))}
    catch{throw Error('키체인을 잠금 해제한 뒤 다시 시도하세요.')}
  }
  check(){
    if(!this.storage.isEncryptionAvailable()||
       (process.platform==='linux'&&this.storage.getSelectedStorageBackend?.()==='basic_text'))
      throw Error('이 기기에서 안전한 인증 저장소를 열 수 없어요.')
  }
  async set(key,value){
    this.check()
    const vault=await this.read()
    if(value)vault[key]=value
    else delete vault[key]
    const tmp=this.path+'.'+randomUUID()
    await fs.writeFile(tmp,this.storage.encryptString(JSON.stringify(vault)),{flag:'wx',mode:0o600})
    await fs.rename(tmp,this.path)
  }
}

async function exchange(params,request=fetch){
  const response=await request(tokenURL,{
    method:'POST',body:new URLSearchParams(params),signal:AbortSignal.timeout(25000),redirect:'error'
  })
  const data=await response.json()
  if(!response.ok||!data.access_token)throw Error('Google 인증이 만료되었거나 거절됐어요. 계정을 다시 연결하세요.')
  return data
}

async function login(config,open,request=fetch){
  const {client_id,client_secret}=config.installed||{}
  if(typeof client_id!=='string'||!client_id.endsWith('.apps.googleusercontent.com')||!client_secret)
    throw Error('Google Cloud의 데스크톱 앱용 OAuth JSON을 선택하세요.')
  const state=random(),verifier=random()
  const challenge=createHash('sha256').update(verifier).digest('base64url')
  let finish,fail
  const result=new Promise((resolve,reject)=>{finish=resolve;fail=reject})
  const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://127.0.0.1')
    if(req.method!=='GET'||url.pathname!=='/callback'||url.searchParams.get('state')!==state){
      res.writeHead(400).end()
      return
    }
    res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer'})
    res.end('Dida 창으로 돌아가 연결 결과를 확인하세요.')
    const code=url.searchParams.get('code')
    if(code)finish(code)
    else fail(Error('Google 로그인을 취소했어요.'))
  })
  await new Promise((resolve,reject)=>{
    server.once('error',reject)
    server.listen(0,'127.0.0.1',resolve)
  })
  const redirect_uri='http://127.0.0.1:'+server.address().port+'/callback'
  const query=new URLSearchParams({client_id,redirect_uri,response_type:'code',scope,state,
    code_challenge:challenge,code_challenge_method:'S256',access_type:'offline',prompt:'consent select_account'})
  const timeout=setTimeout(()=>fail(Error('로그인 시간이 지났어요. 다시 연결하세요.')),180000)
  try{
    const [code]=await Promise.all([result,open('https://accounts.google.com/o/oauth2/v2/auth?'+query)])
    const data=await exchange({client_id,client_secret,code,redirect_uri,code_verifier:verifier,grant_type:'authorization_code'},request)
    if(!data.refresh_token)throw Error('Google이 오프라인 연결을 승인하지 않았어요. 다시 연결하세요.')
    return {credentials:{client_id,client_secret,refresh_token:data.refresh_token},access:data.access_token}
  }finally{
    clearTimeout(timeout)
    server.close()
    server.closeAllConnections()
  }
}

class GoogleAuth {
  constructor(vault,request=fetch){
    this.vault=vault
    this.request=request
  }
  async authorize(url,init,token){
    return this.request(url,{...init,redirect:'error',signal:AbortSignal.timeout(120000),
      headers:{...init.headers,Authorization:'Bearer '+token}})
  }
  async connect(config,open){
    this.vault.check()
    const {credentials,access}=await login(config,open,this.request)
    const response=await this.authorize('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress)',{},access)
    const {user}=await response.json()
    if(!response.ok||!user?.permissionId)throw Error('Google Drive API와 계정 권한을 확인하세요.')
    await this.vault.set('google',{...credentials,account:user.permissionId})
    this.session={account:user.permissionId,access}
    return {id:user.permissionId,email:user.emailAddress}
  }
  async send(account,url,init={}){
    const target=new URL(url)
    if(target.origin!=='https://www.googleapis.com'||!/^\/(upload\/)?drive\/v3\//.test(target.pathname))
      throw Error('Drive 업로드 주소를 확인할 수 없어요.')
    if(this.session?.account===account){
      const attempt=await this.authorize(url,init,this.session.access)
      if(attempt.status!==401)return attempt
    }
    const {google}=await this.vault.read()
    if(!google||google.account!==account)throw Error('동일한 Google 계정으로 다시 연결하세요.')
    const {client_id,client_secret,refresh_token}=google
    const result=await exchange({client_id,client_secret,refresh_token,grant_type:'refresh_token'},this.request)
    if(result.refresh_token)await this.vault.set('google',{...google,refresh_token:result.refresh_token})
    this.session={access:result.access_token,account}
    return this.authorize(url,init,result.access_token)
  }
  async disconnect(){
    this.session=null
    await this.vault.set('google',null)
  }
}
module.exports={GoogleAuth,Vault,login}
