const fs=require('node:fs/promises')
const {Drive}=require('./drive.cjs')
const {Vault,GoogleAuth}=require('./auth.cjs')

function friendly(error){
  if(error instanceof TypeError||error.name==='TimeoutError')return '인터넷 연결을 확인하고 다시 시도하세요.'
  if(error.code)return '저장 위치의 파일과 권한을 확인하세요.'
  return error.message
}

class Service {
  constructor(library,electron){
    this.library=library
    this.electron=electron
    this.vault=new Vault(library.home,electron.safeStorage)
    this.auth=new GoogleAuth(this.vault)
    this.syncing=false
  }
  drive(){
    const id=this.library.account.id
    return new Drive((url,init)=>this.auth.send(id,url,init))
  }
  async login(win){
    const {dialog,shell}=this.electron
    const result=await dialog.showOpenDialog(win,{
      title:'Google 데스크톱 OAuth 클라이언트 선택',properties:['openFile'],
      filters:[{name:'Google OAuth',extensions:['json']}]
    })
    if(result.canceled)return null
    const path=result.filePaths[0]
    let config
    try{
      if((await fs.stat(path)).size>65536)throw Error()
      config=JSON.parse(await fs.readFile(path,'utf8'))
    }catch{throw Error('Google에서 내려받은 OAuth 클라이언트 JSON 파일을 선택하세요.')}
    const account=await this.auth.connect(config,url=>shell.openExternal(url))
    await this.library.useDrive(account)
    return this.library.status()
  }
  async disconnect(){
    if(!this.library.account)throw Error('연결된 Drive가 없어요.')
    await this.auth.disconnect()
    return this.library.switchTo()
  }
  async configure({daily,at,notify}){
    const {prefs,account}=this.library
    if(typeof daily==='boolean'&&!account)prefs.daily=daily
    if(typeof notify==='boolean')prefs.notify=notify
    if(typeof at==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(at))prefs.at=at
    return this.library.commit()
  }
  async sync(){
    const {library}=this
    const {account}=library
    if(!account)return
    const drive=this.drive()
    account.rootId=await drive.folder()
    for(const entry of library.items){
      if(entry.folder||entry.report||entry.syncedDigest===entry.digest)continue
      try{await drive.put(library,entry)}
      catch(e){
        entry.error=friendly(e)
        if(e instanceof TypeError||e.name==='TimeoutError')throw e
      }
    }
    const failed=library.items.filter(x=>x.error)
    account.error=failed.length?failed.length+'개 전송 실패 · '+failed[0].error:''
  }
  async tick(){
    const {library}=this
    if(this.syncing)return
    this.syncing=true
    try{
      await this.sync()
    }catch(e){
      if(library.account)library.account.error=friendly(e)
      else throw e
    }finally{
      this.syncing=false
      await library.commit()
    }
  }
}
module.exports={Service,friendly}
