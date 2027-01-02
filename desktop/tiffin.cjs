const {loopback}=require('./loopback.cjs')

// Shared agent infrastructure over MCP. Loosely coupled: everything is found
// by discovery, and only the text of a prompt the person sends leaves the Mac.
const home='https://tiffin.club'
const trusted=url=>{
  const {protocol,hostname}=new URL(url)
  return protocol==='https:'&&(hostname==='tiffin.club'||hostname.endsWith('.tiffin.club'))
}

class Tiffin {
  constructor(vault,request=fetch){
    this.vault=vault
    this.request=request
  }
  async json(url,init={}){
    for(let hops=0;hops<4;hops++){
      if(!trusted(url))throw Error('연결할 주소를 확인할 수 없어요.')
      const response=await this.request(url,{...init,redirect:'manual',signal:AbortSignal.timeout(20000)})
      const next=response.headers.get('location')
      if(response.status>=300&&response.status<400&&next&&!init.method){url=new URL(next,url).href;continue}
      const data=await response.json().catch(()=>({}))
      if(!response.ok)throw Object.assign(Error('연결을 마치지 못했어요. 잠시 후 다시 시도하세요.'),{status:response.status})
      return data
    }
    throw Error('연결할 주소를 확인할 수 없어요.')
  }
  async discover(){
    const {resource,authorization_servers:[issuer]}=await this.json(home+'/.well-known/oauth-protected-resource')
    const meta=await this.json(new URL('/.well-known/oauth-authorization-server',issuer).href)
    const urls={resource,authorize:meta.authorization_endpoint,token:meta.token_endpoint,register:meta.registration_endpoint}
    if(!Object.values(urls).every(trusted))throw Error('연결할 주소를 확인할 수 없어요.')
    return urls
  }
  async login(open,signal){
    this.vault.check()
    const urls=await this.discover()
    let client_id
    const {code,verifier,redirect_uri}=await loopback(async params=>{
      ({client_id}=await this.json(urls.register,{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({client_name:'Dida',redirect_uris:[params.redirect_uri],response_types:['code'],
          grant_types:['authorization_code','refresh_token'],token_endpoint_auth_method:'none'})}))
      return urls.authorize+'?'+new URLSearchParams({...params,client_id,resource:urls.resource,scope:'tiffins'})
    },open,signal)
    await this.store(urls,client_id,await this.token(urls,{grant_type:'authorization_code',code,redirect_uri,code_verifier:verifier,client_id}))
  }
  token(urls,params){
    return this.json(urls.token,{method:'POST',body:new URLSearchParams({...params,resource:urls.resource})})
  }
  async store(urls,client_id,{access_token,refresh_token,expires_in=3600},previous){
    if(!access_token||!(refresh_token||previous))throw Error('연결이 승인되지 않았어요. 다시 연결하세요.')
    const tiffin={urls,client_id,access:access_token,refresh:refresh_token||previous,until:Date.now()+(expires_in-60)*1000}
    await this.vault.set('tiffin',tiffin)
    return tiffin
  }
  async connected(){return !!(await this.vault.read()).tiffin}
  disconnect(){return this.vault.set('tiffin',null)}
  // Refresh tokens rotate, so a second refresh with the same one would revoke
  // the connection. Share a single refresh between callers.
  async access(force){
    const {tiffin}=await this.vault.read()
    if(!tiffin)throw Error('먼저 연결하세요.')
    if(!force&&Date.now()<tiffin.until)return tiffin
    this.refreshing??=this.token(tiffin.urls,{grant_type:'refresh_token',refresh_token:tiffin.refresh,client_id:tiffin.client_id})
      .then(data=>this.store(tiffin.urls,tiffin.client_id,data,tiffin.refresh))
      .catch(async e=>{
        if([400,401].includes(e.status)){
          await this.disconnect()
          throw Error('연결이 만료됐어요. 다시 연결하세요.')
        }
        throw e
      }).finally(()=>{this.refreshing=null})
    return this.refreshing
  }
  async call(name,args,signal){
    const body=JSON.stringify({jsonrpc:'2.0',id:1,method:'tools/call',params:{name,arguments:args}})
    for(const force of [false,true]){
      const {access,urls}=await this.access(force)
      if(!trusted(urls.resource))throw Error('연결할 주소를 확인할 수 없어요.')
      const limit=AbortSignal.timeout(45000)
      const response=await this.request(urls.resource,{method:'POST',body,redirect:'error',
        signal:signal?AbortSignal.any([signal,limit]):limit,
        headers:{Authorization:'Bearer '+access,'Content-Type':'application/json',Accept:'application/json, text/event-stream'}})
      if(response.status===401&&!force)continue
      if(!response.ok)throw Error('답을 가져오지 못했어요. 잠시 후 다시 시도하세요.')
      const raw=await response.text()
      const messages=response.headers.get('content-type')?.includes('event-stream')?
        raw.split(/\r?\n/).filter(x=>x.startsWith('data:')).map(x=>JSON.parse(x.slice(5))):[JSON.parse(raw)]
      const reply=messages.find(x=>x.id===1)
      if(!reply?.result||reply.result.isError)throw Error('답을 가져오지 못했어요. 잠시 후 다시 시도하세요.')
      return reply.result.content.filter(x=>x.type==='text').map(x=>x.text)
    }
  }
  // Only works the service itself says are about the subject.
  async find(about,signal){
    const works=[]
    for(const text of await this.call('find_in_lounge',{about:about.slice(0,200)},signal)){
      const match=text.match(/^pg_\w+, (https:\S+?); quoted title: "(.*)"$/m)
      if(match&&trusted(match[1])&&!/Not on this subject/.test(text))works.push({url:match[1],title:match[2]})
    }
    return works.slice(0,3)
  }
}
module.exports={Tiffin}
