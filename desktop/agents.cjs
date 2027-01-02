const {spawn}=require('node:child_process')
const fs=require('node:fs/promises')
const os=require('node:os')
const path=require('node:path')
const {createHash,randomUUID}=require('node:crypto')

const home=os.homedir()
const places=['/opt/homebrew/bin','/usr/local/bin','.local/bin','.grok/bin','.claude/local','.npm-global/bin',
  '.bun/bin','.volta/bin','/usr/bin','/bin','/usr/sbin','/sbin'].map(x=>path.resolve(home,x))
const passed=['HOME','USER','LOGNAME','SHELL','TMPDIR','LANG','LC_ALL','DISPLAY',
  'HTTPS_PROXY','HTTP_PROXY','NO_PROXY','SSL_CERT_FILE','NODE_EXTRA_CA_CERTS']

// Nothing an assistant prints is kept. Errors shown to the person are masked.
function mask(text){
  return String(text).replace(/\x1b\[[\d;]*m/g,'')
    .replace(/\b(Bearer\s+|(?:access|refresh|id)_token["'=:\s]+|client_secret["'=:\s]+|code=)[^\s"'&]+/gi,'$1•••')
    .replace(/\b(sk-|ya29\.|1\/\/|GOCSPX-|AIza|xai-|gh[pousr]_|xox[a-z]-|eyJ)[\w.\-/]{8,}/g,'•••')
}

// Start on demand, in its own process group, and always come back: the promise
// settles on exit, timeout or cancellation with no process left behind.
function execute(file,args,{cwd,env,input='',signal,timeout=120000,limit=4e6}={}){
  return new Promise((resolve,reject)=>{
    if(signal?.aborted)return reject(new DOMException('Cancelled','AbortError'))
    const child=spawn(file,args,{cwd,env,detached:true,stdio:['pipe','pipe','pipe']})
    let stdout='',stderr='',reason
    const kill=sig=>{try{process.kill(-child.pid,sig)}catch{}}
    const stop=error=>{
      if(reason)return
      reason=error
      kill('SIGTERM')
      setTimeout(()=>kill('SIGKILL'),1500).unref()
    }
    const abort=()=>stop(new DOMException('Cancelled','AbortError'))
    const timer=setTimeout(()=>stop(Object.assign(Error('시간 안에 끝나지 않았어요. 다시 시도하세요.'),{late:true})),timeout)
    signal?.addEventListener('abort',abort)
    child.stdout.setEncoding('utf8').on('data',x=>{stdout+=x;if(stdout.length>limit)stop(Error('답이 너무 길어요.'))})
    child.stderr.setEncoding('utf8').on('data',x=>{stderr=(stderr+x).slice(-20000)})
    child.stdin.on('error',()=>{})
    child.stdin.end(input)
    const done=()=>{clearTimeout(timer);signal?.removeEventListener('abort',abort)}
    child.once('error',e=>{done();reject(e)})
    child.once('close',(code,crash)=>{
      done()
      if(reason)reject(reason)
      else resolve({code,crash,stdout,stderr})
    })
  })
}

function events(stdout){
  const rows=[]
  for(const line of stdout.split('\n')){
    if(!line.startsWith('{'))continue
    try{rows.push(JSON.parse(line))}catch{}
  }
  return rows
}
function object(stdout){
  const start=stdout.indexOf('{')
  try{return JSON.parse(stdout.slice(start,stdout.lastIndexOf('}')+1))}catch{return {}}
}
const exists=file=>fs.access(file).then(()=>true,()=>false)

// Each preset reads only inside the folder Dida opens for it, and never writes.
const presets={
  claude:{
    name:'Claude',script:'https://claude.ai/install.sh',hosts:['claude.ai','downloads.claude.ai'],
    status:async run=>object((await run(['auth','status'])).stdout).loggedIn===true,
    login:{args:['auth','login']},
    request({read,web}){
      const tools=[read&&'Read,Glob,Grep',web&&'WebSearch'].filter(Boolean).join(',')
      return {args:['-p','--output-format','stream-json','--verbose','--no-session-persistence','--safe-mode',
        '--strict-mcp-config','--permission-mode','dontAsk','--tools',tools,...(web?['--allowedTools','WebSearch']:[])]}
    },
    reply(stdout){
      const result=events(stdout).findLast(x=>x.type==='result')
      return result&&!result.is_error?{text:result.result}:{error:result?.result}
    }
  },
  codex:{
    name:'ChatGPT',script:'https://chatgpt.com/codex/install.sh',hosts:['chatgpt.com','releases.openai.com'],
    installEnv:{CODEX_NON_INTERACTIVE:'1'},
    status:async run=>(await run(['login','status'])).code===0,
    login:{args:['login']},
    request({read,web},cwd){
      return {args:['exec','--json','--sandbox','read-only','--skip-git-repo-check','--ephemeral','--ignore-user-config',
        '--disable','apps','--disable','plugins',...(read?[]:['--disable','shell_tool','--disable','unified_exec']),
        '--web-search',web?'cached':'disabled','-C',cwd,'-']}
    },
    reply(stdout){
      const rows=events(stdout)
      const text=rows.findLast(x=>x.type==='item.completed'&&x.item?.type==='agent_message')?.item.text
      const failed=rows.findLast(x=>x.type==='turn.failed'||x.type==='error')
      return text&&!rows.some(x=>x.type==='turn.failed')?{text}:{error:failed?.error?.message||failed?.message}
    }
  },
  gemini:{
    name:'Gemini',npm:'@google/gemini-cli',entry:'bundle/gemini.js',env:{GOOGLE_GENAI_USE_GCA:'true'},
    status:async()=>(await Promise.all(['oauth_creds.json','gemini-credentials.json'].map(x=>exists(path.join(home,'.gemini',x))))).some(Boolean),
    // Signing in is part of its first request. "y" accepts opening the browser.
    login:{args:['--skip-trust','-p','Reply with OK','--output-format','json'],input:'y\n'},
    request({read,web},cwd,policy){
      const allow=[...(read?['read_file','read_many_files','list_directory','glob','search_file_content','grep_search']:[]),...(web?['google_web_search']:[])]
      return {args:['--skip-trust','--output-format','json','--policy',policy,'-p','위 요청에 답하세요.'],
        policy:['[[rule]]','toolName = "*"','decision = "deny"','priority = 100',
          ...allow.flatMap(name=>['[[rule]]','toolName = "'+name+'"','decision = "allow"','priority = 200'])].join('\n')}
    },
    reply(stdout){
      const {response,error}=object(stdout)
      return response?{text:response}:{error:error?.message}
    }
  },
  grok:{
    name:'Grok',script:'https://x.ai/cli/install.sh',hosts:['x.ai'],
    status:async run=>{
      const {code,stdout,stderr}=await run(['models'])
      return code===0&&!/not authenticated/i.test(stdout+stderr)
    },
    login:{args:['login','--oauth']},
    request({read,web},cwd,policy,prompt){
      const tools=[...(read?['read_file','grep','list_dir']:[]),...(web?['web_search']:[])]
      return {args:['--prompt-file',prompt,'--output-format','json','--no-memory','--no-subagents','--permission-mode','dontAsk',
        '--tools',tools.join(',')||'none','--deny','MCPTool','--deny','Bash','--deny','Edit','--deny','Write',
        ...(web?['--allow','WebSearch']:['--disable-web-search'])]}
    },
    reply(stdout){
      const {text,is_error,error}=object(stdout)
      return text&&!is_error?{text}:{error:error?.message||error}
    }
  }
}

class Agents {
  constructor(library,{tiffin,open,request=fetch,runtime=process.execPath,extra=[]}){
    Object.assign(this,{library,tiffin,open,request,runtime,extra})
    this.tools=path.join(library.home,'tools')
    this.states={}
    this.jobs=new Map()
    this.line=Promise.resolve()
  }
  get settings(){
    return this.library.data.agent??={id:'dida',read:true,web:false,files:true}
  }
  status(){
    const {id,read,web,files}=this.settings
    const rows=[{id:'dida',name:'Dida 기본',state:this.states.dida||'signed-out'},
      ...Object.entries(presets).map(([id,p])=>({id,name:p.name,state:this.states[id]||'checking'}))]
    return {id,read,web,files,asking:this.jobs.has('ask'),
      presets:rows.map(x=>({...x,busy:this.jobs.has(x.id)}))}
  }
  async configure({id,read,web,files}){
    const {settings}=this
    if(id==='dida'||Object.hasOwn(presets,id)&&this.states[id]==='ready')settings.id=id
    for(const [key,value] of Object.entries({read,web,files}))if(typeof value==='boolean')settings[key]=value
    await this.library.commit()
  }
  // A Mac app opened from Finder has none of the PATH set in a shell profile.
  environment(){
    return this.env??=(async()=>{
      const env=Object.fromEntries(passed.filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
      let shell=''
      try{
        const {stdout}=await execute(process.env.SHELL||'/bin/zsh',['-ilc','printf "\\n@dida:%s\\n" "$PATH"'],{env,timeout:4000})
        shell=stdout.match(/@dida:(.*)/)?.[1]||''
      }catch{}
      env.PATH=[...new Set([...this.extra,...shell.split(':'),...(process.env.PATH||'').split(':'),...places])]
        .filter(x=>path.isAbsolute(x)).join(':')
      return env
    })()
  }
  async find(id){
    const env=await this.environment()
    const base={...env,...presets[id].env}
    for(const dir of env.PATH.split(':')){
      const file=path.join(dir,id)
      if(await fs.access(file,fs.constants.X_OK).then(()=>true,()=>false))return {file,args:[],env:base}
    }
    const {entry}=presets[id]
    const own=entry&&path.join(this.tools,id,'package',entry)
    if(own&&await exists(own))return {file:this.runtime,args:[own],env:{...base,ELECTRON_RUN_AS_NODE:'1'}}
  }
  async check(id){
    if(id==='dida'){
      this.states.dida=await this.tiffin.connected().catch(()=>false)?'ready':'signed-out'
      return
    }
    const tool=await this.find(id)
    if(!tool)this.states[id]='missing'
    else{
      const run=args=>execute(tool.file,[...tool.args,...args],{env:tool.env,cwd:home,timeout:15000})
      this.states[id]=await presets[id].status(run).catch(()=>false)?'ready':'signed-out'
    }
  }
  async detect(){
    await Promise.all(['dida',...Object.keys(presets)].map(id=>this.check(id)))
    this.changed?.()
  }
  stop(){for(const key of this.jobs.keys())this.cancel(key)}
  cancel(key){this.jobs.get(key)?.abort()}
  async job(key,task){
    if(this.jobs.has(key))return this.cancel(key)
    const control=new AbortController()
    this.jobs.set(key,control)
    this.changed?.()
    try{return await task(control.signal)}
    finally{this.jobs.delete(key);this.changed?.()}
  }
  // One button: install when missing, sign in when needed, then use it.
  connect(id){
    if(id!=='dida'&&!Object.hasOwn(presets,id))throw Error('지원하지 않는 에이전트예요.')
    return this.job(id,async signal=>{
      if(id==='dida')await this.tiffin.login(this.open,signal)
      else{
        if(!await this.find(id)){
          await this.install(id,signal)
          this.env=null
        }
        await this.check(id)
        this.changed?.()
        if(this.states[id]!=='ready'){
          const tool=await this.find(id)
          if(!tool)throw Error('설치를 마치지 못했어요. 다시 시도하세요.')
          const {args,input}=presets[id].login
          await execute(tool.file,[...tool.args,...args],{env:tool.env,cwd:home,input,signal,timeout:300000})
        }
      }
      await this.check(id)
      if(this.states[id]!=='ready')throw Error('로그인을 확인하지 못했어요. 다시 시도하세요.')
      await this.configure({id})
    })
  }
  async download(url,hosts,signal,max){
    const response=await this.request(url,{signal:AbortSignal.any([signal,AbortSignal.timeout(240000)])})
    const final=new URL(response.url||url)
    if(!response.ok||final.protocol!=='https:'||!hosts.includes(final.hostname))throw Error('설치 파일을 받지 못했어요. 인터넷 연결을 확인하세요.')
    const data=Buffer.from(await response.arrayBuffer())
    if(data.length>max)throw Error('설치 파일을 확인할 수 없어요.')
    return data
  }
  // The publisher's own installer, or for an npm-only tool its signed package
  // run by the runtime inside Dida. Neither needs a terminal or administrator.
  async install(id,signal){
    const preset=presets[id],env=await this.environment()
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dida-install-'))
    try{
      if(preset.script){
        const file=path.join(dir,'install.sh')
        const script=await this.download(preset.script,preset.hosts,signal,1e6)
        if(!script.toString('utf8',0,2).startsWith('#!'))throw Error('설치 파일을 확인할 수 없어요.')
        await fs.writeFile(file,script,{mode:0o600})
        const {code}=await execute('/bin/bash',[file],{cwd:dir,env:{...env,...preset.installEnv},signal,timeout:300000})
        if(code!==0)throw Error('설치를 마치지 못했어요. 다시 시도하세요.')
        return
      }
      const registry='registry.npmjs.org'
      const {dist}=JSON.parse(await this.download('https://'+registry+'/'+preset.npm+'/latest',[registry],signal,2e6))
      const archive=await this.download(dist.tarball,[registry],signal,2e8)
      if('sha512-'+createHash('sha512').update(archive).digest('base64')!==dist.integrity)throw Error('설치 파일을 확인할 수 없어요.')
      const file=path.join(dir,'tool.tgz'),target=path.join(this.tools,id),fresh=target+'.'+randomUUID()
      await fs.writeFile(file,archive)
      await fs.mkdir(fresh,{recursive:true})
      const {code}=await execute('/usr/bin/tar',['-xzf',file,'-C',fresh],{env,signal,timeout:120000})
      if(code!==0)throw Error('설치를 마치지 못했어요. 다시 시도하세요.')
      await fs.rm(target,{recursive:true,force:true})
      await fs.rename(fresh,target)
    }finally{await fs.rm(dir,{recursive:true,force:true})}
  }
  // One request at a time, whoever asks. Waiting requests can be cancelled.
  async run(prompt,{signal,timeout=180000}={}){
    const before=this.line
    let release
    this.line=new Promise(resolve=>{release=resolve})
    await before
    const dir=await fs.mkdtemp(path.join(os.tmpdir(),'dida-ask-'))
    try{
      const {id,read,web}=this.settings,preset=presets[id]
      const tool=await this.find(id)
      if(!tool){
        this.states[id]='missing'
        throw Error(preset.name+' 연결을 확인하세요.')
      }
      const cwd=read?this.library.root:dir
      const policy=path.join(dir,'policy.toml'),text=path.join(dir,'prompt.txt')
      const request=preset.request({read,web},cwd,policy,text)
      await fs.writeFile(text,prompt,{mode:0o600})
      if(request.policy)await fs.writeFile(policy,request.policy)
      let result
      for(let attempt=0;attempt<2;attempt++){
        result=await execute(tool.file,[...tool.args,...request.args],{cwd,env:tool.env,input:prompt,signal,timeout})
        // Retry a crash once. A normal exit with an error is an answer.
        if(!result.crash)break
      }
      const {text:answer,error}=preset.reply(result.stdout)
      if(typeof answer==='string'&&answer.trim())return answer.trim()
      await this.check(id)
      if(this.states[id]!=='ready')throw Error(preset.name+' 로그인이 만료됐어요. 다시 연결하세요.')
      throw Error(preset.name+': '+mask(error||'답을 받지 못했어요.').slice(0,160))
    }finally{
      await fs.rm(dir,{recursive:true,force:true})
      release()
    }
  }
}
module.exports={Agents,presets,execute,mask}
