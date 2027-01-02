const {briefFor,dayOf,validDay}=require('../app/archive.js')
const {Sources}=require('./sources.cjs')
const {Drive}=require('./drive.cjs')
const {Vault,GoogleAuth,googleClient}=require('./auth.cjs')

function friendly(error){
  if(error instanceof TypeError||error.name==='TimeoutError')return 'Check your internet connection and try again.'
  if(error.code)return 'Check the archive folder and its permissions.'
  return error.message
}

class Service {
  constructor(library,electron){
    this.library=library
    this.electron=electron
    this.vault=new Vault(library.home,electron.safeStorage)
    this.auth=new GoogleAuth(this.vault)
    this.sources=new Sources(library,this.vault)
    this.syncing=false
  }
  drive(){
    const id=this.library.account.id
    return new Drive((url,init)=>this.auth.send(id,url,init))
  }
  // The browser step may take minutes, so the caller runs it outside the
  // library queue and only commits the finished account on it.
  connect(signal,client=googleClient()){
    return this.auth.connect(client,url=>this.electron.shell.openExternal(url),signal)
  }
  async use(account){
    await this.library.useDrive(account)
    return this.library.status()
  }
  async disconnect(){
    if(!this.library.account)throw Error('Drive isn’t connected.')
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
  async sync(drive){
    const {library}=this
    const {account}=library
    if(!account)return
    account.rootId??=await drive.folder()
    for(const entry of library.items){
      if(entry.folder||entry.report||entry.syncedDigest===entry.digest)continue
      try{
        await drive.put(library,entry)
        // An offline copy may be older than an already published brief.
        entry.confirmedAt=Date.now()
        this.progress?.()
      }
      catch(e){
        entry.error=friendly(e)
        if(e instanceof TypeError||e.name==='TimeoutError')throw e
      }
    }
    const failed=library.items.filter(x=>x.error)
    account.error=failed.length?failed.length+' failed · '+failed[0].error:''
  }
  async brief(day,save=false,drive){
    if(!validDay(day))throw Error('Check the date.')
    const {library}=this
    const {account,items}=library
    if(account){
      drive??=this.drive()
      account.byDay??={}
      account.byDay[day]=await drive.day(day)
    }
    const result=briefFor([...items,...library.remoteItems],day,!!account)
    if(result.entries.length&&(save||account)){
      const notes=library.data.summaries?.[library.root+'#'+day]
      // A connected library keeps today's data current for the iPhone widget.
      // The Markdown copy is only written at the chosen time or on request.
      const reports=account?[await library.writeData(result,notes)]:[]
      if(save)reports.push(await library.writeReport({...result,summary:notes?.summary||result.summary}))
      for(const report of reports){
        if(!account||report.syncedDigest===report.digest)continue
        try{await drive.put(library,report)}
        catch(e){report.error=friendly(e);throw e}
      }
    }
    await library.commit()
    return result
  }
  async automatic(now,drive,force){
    const {library}=this
    const {prefs,account}=library
    const today=dayOf(now)
    const minute=now.toTimeString().slice(0,5)
    const due=minute>=prefs.at
    const previous=new Date(now)
    previous.setDate(previous.getDate()-1)
    const yesterday=dayOf(previous)
    // Gather dates with new copies, including late imports and interrupted runs.
    const dates=new Set()
    const reports=new Map(library.items.filter(x=>x.report&&!x.data).map(x=>[x.day,x]))
    for(const report of library.items){
      if(account&&report.report&&report.day<today&&report.syncedDigest!==report.digest)dates.add(report.day)
    }
    for(const entry of library.items){
      if(!entry.day||entry.folder||entry.report||entry.day>=today||(account&&!entry.remoteId))continue
      const report=reports.get(entry.day)
      if(!report||report.error||report.modified<(entry.confirmedAt||entry.modified))dates.add(entry.day)
    }
    const refresh=force||!prefs.checkedAt||+now-prefs.checkedAt>=15*60000
    if(account){
      // Backfill at most a week per tick after sleep. Always check today first.
      let date=prefs.cursor||yesterday
      for(let i=0;date<today&&i<7;i++){
        dates.add(date)
        const next=new Date(date+'T12:00:00')
        next.setDate(next.getDate()+1)
        date=dayOf(next)
      }
      if(refresh)dates.add(yesterday)
      if(refresh||due&&prefs.completed!==today||library.items.some(x=>x.report&&x.day===today&&x.error)||
        library.items.some(x=>x.day===today&&!x.report&&x.remoteId&&(x.confirmedAt||x.modified)>=prefs.checkedAt)){
        const result=await this.brief(today,due,drive)
        if(due)this.alert(result)
        prefs.checkedAt=+now
        if(due)prefs.completed=today
      }
      for(const day of dates)await this.brief(day,true,drive)
      prefs.cursor=date
    }else{
      for(const day of dates)await this.brief(day,true)
      if(due&&library.items.some(x=>x.day===today&&!x.report)){
        const report=reports.get(today)
        if(!report||prefs.notified!==today&&prefs.notify||
          library.items.some(x=>x.day===today&&!x.report&&x.modified>report.modified)){
          this.alert(await this.brief(today,true))
        }
      }
    }
  }
  alert(result){
    const {prefs}=this.library
    if(!prefs.notify||prefs.notified===result.day||!result.entries.length)return
    this.notify?.(result)
    prefs.notified=result.day
  }
  async tick(now=new Date(),force=false){
    const {library}=this
    if(this.syncing)return
    this.syncing=true
    try{
      if(library.prefs.sources.length){
        const {added,found}=await this.sources.collect(force)
        if(added)this.found?.({added,found,root:library.root,cloud:!!library.account})
      }
      const drive=library.account?this.drive():null
      await this.sync(drive)
      await this.automatic(now,drive,force)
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
