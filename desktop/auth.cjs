const fs=require('node:fs/promises')
const path=require('node:path')
const {randomUUID}=require('node:crypto')
const {loopback}=require('./loopback.cjs')

const scope='https://www.googleapis.com/auth/drive.file'
const tokenURL='https://oauth2.googleapis.com/token'
// Installed-app identifier. It is public, unlike the value injected at build.
const clientId='1087748055993-9fvse5j55149su6d6k3bndupg46lqjee.apps.googleusercontent.com'

// Google's token endpoint asks desktop clients for a client_secret even with
// PKCE. scripts/build.mjs writes it to dist, which is never committed.
function googleClient(){
  let built={}
  try{built=require('../dist/google.json')}catch{}
  const client_secret=process.env.DIDA_GOOGLE_CLIENT_SECRET||built.client_secret
  if(!client_secret)throw Error('Google sign-in isn’t set up in this build.')
  return {client_id:built.client_id||clientId,client_secret}
}

// Only the Electron main process handles credentials. No plaintext fallback.
class Vault {
  constructor(home,safeStorage){
    this.path=path.join(home,'dida-secrets.bin')
    this.storage=safeStorage
    this.writes=Promise.resolve()
  }
  async read(){
    let data
    try{data=await fs.readFile(this.path)}
    catch(e){if(e.code==='ENOENT')return {};throw e}
    this.check()
    try{return JSON.parse(this.storage.decryptString(data))}
    catch{throw Error('Unlock your keychain and try again.')}
  }
  check(){
    if(!this.storage.isEncryptionAvailable()||
       (process.platform==='linux'&&this.storage.getSelectedStorageBackend?.()==='basic_text'))
      throw Error('Secure storage isn’t available on this device.')
  }
  // Sign-ins and token rotation may overlap. Never lose one to the other.
  set(key,value){
    const write=this.writes.then(()=>this.write(key,value))
    this.writes=write.catch(()=>{})
    return write
  }
  async write(key,value){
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
  if(!response.ok||!data.access_token)throw Error('Your Google sign-in expired or was declined. Connect it again.')
  return data
}

async function login({client_id,client_secret},open,request=fetch,signal){
  const {code,verifier,redirect_uri}=await loopback(params=>'https://accounts.google.com/o/oauth2/v2/auth?'+
    new URLSearchParams({...params,client_id,scope,access_type:'offline',prompt:'consent select_account'}),open,signal)
  const data=await exchange({client_id,client_secret,code,redirect_uri,code_verifier:verifier,grant_type:'authorization_code'},request)
  if(!data.refresh_token)throw Error('Google didn’t allow an ongoing connection. Connect it again.')
  return {credentials:{client_id,client_secret,refresh_token:data.refresh_token},access:data.access_token}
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
  async connect(client,open,signal){
    this.vault.check()
    const {credentials,access}=await login(client,open,this.request,signal)
    const response=await this.authorize('https://www.googleapis.com/drive/v3/about?fields=user(permissionId,emailAddress)',{},access)
    const {user}=await response.json()
    if(!response.ok||!user?.permissionId)throw Error('Check that this account can use Google Drive.')
    await this.vault.set('google',{...credentials,account:user.permissionId})
    this.session={account:user.permissionId,access}
    return {id:user.permissionId,email:user.emailAddress}
  }
  async send(account,url,init={}){
    const target=new URL(url)
    if(target.origin!=='https://www.googleapis.com'||!/^\/(upload\/)?drive\/v3\//.test(target.pathname))
      throw Error('The Drive upload address couldn’t be verified.')
    if(this.session?.account===account){
      const attempt=await this.authorize(url,init,this.session.access)
      if(attempt.status!==401)return attempt
    }
    const {google}=await this.vault.read()
    if(!google||google.account!==account)throw Error('Connect the same Google account again.')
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
module.exports={GoogleAuth,Vault,login,googleClient}
