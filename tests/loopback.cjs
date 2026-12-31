// 只连接临时目录中的本地假模型，验证真 Codex 程序的消息入队和历史回传。
const path=require('node:path'),fs=require('node:fs'),os=require('node:os'),http=require('node:http')
const {spawn,execFileSync}=require('node:child_process'),{createInterface}=require('node:readline')
const {randomUUID}=require('node:crypto')
const assert=require('node:assert/strict')
const codex=execFileSync('/usr/bin/which',['codex'],{encoding:'utf8'}).trim()
const tmp=fs.mkdtempSync(path.resolve('tests/temp-home-')),env={CODEX_HOME:tmp,HOME:tmp,PATH:'/usr/bin:/bin:/usr/sbin:/sbin',LANG:'en_US.UTF-8',TMPDIR:os.tmpdir()}
const children=new Set()
let allowFirst,workStarted=false,imagesSent=0,reference=false
const holdFirst=new Promise(done=>{allowFirst=done})
const mock=http.createServer(async (req,res)=>{
  if(!req.url.includes('responses')){res.writeHead(404);res.end('not found');return}
  let data=''
  for await(const part of req)data+=part
  if(data.includes('工作室测试')&&process.env.MEDIA){
    imagesSent=(data.match(/"input_image"/g)||[]).length
    reference=data.includes('sample file.md')
    console.log('provider saw images',imagesSent,'and file reference',reference)
  }
  const id=randomUUID(),mid=randomUUID(),text='工作室回传成功。\n\n| 项目 | 数量 |\n|---|---:|\n| 示例 | 42 |'
  console.log('loopback request',req.url, data.includes('工作室测试')?'has queued input':'first input')
  res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'})
  const sse=(type,body)=>res.write('event: '+type+'\ndata: '+JSON.stringify({type,...body})+'\n\n')
  const msg={type:'message',id:mid,role:'assistant',phase:'final_answer',content:[{type:'output_text',text,annotations:[]}]}
  sse('response.created',{response:{id,object:'response',status:'in_progress',output:[]}})
  if(process.env.BUSY&&!data.includes('工作室测试')){
    workStarted=true
    await holdFirst
  }
  sse('response.output_item.added',{output_index:0,item:{...msg,content:[],status:'in_progress'}})
  sse('response.output_text.delta',{output_index:0,item_id:mid,content_index:0,delta:text})
  sse('response.output_item.done',{output_index:0,item:{...msg,status:'completed'}})
  sse('response.completed',{response:{id,status:'completed',object:'response',output:[msg],usage:{input_tokens:10,output_tokens:10,total_tokens:20}}})
  res.end()
})
function client(){
  const child=spawn(codex,['app-server','--stdio'],{env,cwd:tmp,stdio:['pipe','pipe','pipe']})
  children.add(child)
  const waiting=new Map(),notifications=[]
  const send=(v)=>child.stdin.write(JSON.stringify(v)+'\n')
  child.stderr.on('data',d=>{if(process.env.DEBUG_RPC)console.log(d.toString().slice(0,320))})
  createInterface({input:child.stdout}).on('line',line=>{
    const data=JSON.parse(line)
    if(data.id!=null&&waiting.has(data.id)){
      waiting.get(data.id)(data)
      waiting.delete(data.id)
    }else{
      if(data.method==='turn/completed'||data.method==='error')console.log(data.method,data.params.turn?.status||data.params?.error?.message?.slice(0,120))
      notifications.push(data)
    }
  })
  let key=0
  async function rpc(method,params={}){
    const id=++key
    const res=await new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>reject(new Error('timeout '+method)),16000)
      waiting.set(id,m=>{clearTimeout(timer);resolve(m)})
      send({method,id,params})
    })
    if(res.error)throw new Error(method+' '+JSON.stringify(res.error).slice(0,280))
    return res.result
  }
  async function init(){
    await rpc('initialize',{clientInfo:{name:'studio_local_test',title:'Studio local test',version:'1.0.0'},capabilities:{experimentalApi:true,requestAttestation:false}})
    send({method:'initialized',params:{}})
  }
  return {child,rpc,init,notifications}
}
async function until(cond,ms=9000){
 const end=Date.now()+ms
 while(Date.now()<end){if(cond())return true;await new Promise(resolve=>setTimeout(resolve,90))}
 return false
}
async function run(){
  const cfg='model = "gpt-5.2"\nmodel_provider = "loopback"\nweb_search = "disabled"\n[model_providers.loopback]\nname = "Local test"\nbase_url = "http://127.0.0.1:'+mock.address().port+'/v1"\nwire_api = "responses"\nrequires_openai_auth = false\n[analytics]\nenabled = false\n[features]\nshell_tool = false\n'
  fs.writeFileSync(path.join(tmp,'config.toml'),cfg)
  let owner=client()
  await owner.init()
  const {thread}=await owner.rpc('thread/start',{cwd:tmp,model:'gpt-5.2',modelProvider:'loopback',sandbox:'read-only',historyMode:'paginated',approvalPolicy:'on-request'})
  const id=thread.id
  const sendText=text=>[{type:'text',text,text_elements:[]}]
  const completed=()=>owner.notifications.filter(x=>x.method==='turn/completed'&&x.params.turn.status==='completed').length
  await owner.rpc('turn/start',{threadId:id,input:sendText('初始化模拟会话')})
  if(process.env.BUSY){
    assert.equal(process.env.NATIVE,undefined)
    assert.ok(await until(()=>workStarted),'no active turn')
  }else{
    assert.ok(await until(()=>completed()===1),'first response missing')
    if(process.env.RESUME){
      assert.equal(process.env.NATIVE,undefined)
      owner.child.stdin.end()
      assert.ok(await until(()=>owner.child.exitCode!==null||!!owner.child.signalCode))
    }
  }
  const clientId=randomUUID()
  if(process.env.NATIVE){
    const first=await owner.rpc('thread/read',{threadId:id,includeTurns:false})
    if(!first.readState?.firstUnread){
      assert.ok(first.readState?.revision)
      await owner.rpc('thread/readState/update',{threadId:id,operation:{type:'unread'},expectedRevision:first.readState.revision})
    }
    if(process.env.COLD){
      owner.child.stdin.end()
      assert.ok(await until(()=>owner.child.exitCode!==null||!!owner.child.signalCode))
      const history=path.join(tmp,'thread_history_1.sqlite')
      assert.ok(fs.existsSync(history))
      // macOS 可能保留空日志。只在隔离的临时库上模拟最后一个普通 SQLite 写入者退出。
      const {DatabaseSync}=require('node:sqlite')
      const db=new DatabaseSync(history)
      try{
        assert.equal(db.prepare('PRAGMA journal_mode').get().journal_mode,'wal')
        assert.equal(db.prepare('PRAGMA wal_checkpoint(TRUNCATE)').get().busy,0)
      }finally{db.close()}
      assert.ok(!fs.existsSync(history+'-wal')&&!fs.existsSync(history+'-shm'),'expected an idle database')
      console.log('opening history after the final writer closed')
    }
    fs.writeFileSync(path.join(tmp,'fixture'),id)
    const child=spawn(path.resolve('dist/Test.app/Contents/MacOS/CodexStudio'),['--mini'],{cwd:tmp,env:{...env,STUDIO_LOOPBACK:id,STUDIO_TEST_BACKGROUND:process.env.STUDIO_TEST_BACKGROUND||'0'},stdio:['ignore','pipe','inherit']})
    children.add(child)
    let status=''
    child.stdout.on('data',d=>{status+=d.toString();console.log(d.toString().slice(0,500))})
    if(process.env.COLD){
      assert.ok(await until(()=>status.includes('initial history ready'),30000),'cold history did not load')
      owner=client()
      await owner.init()
      await owner.rpc('thread/resume',{threadId:id,cwd:tmp,sandbox:'read-only',approvalPolicy:'on-request'})
      console.log('writer restarted after the history appeared')
    }
    assert.ok(await until(()=>child.exitCode!==null,42500))
    assert.equal(child.exitCode,0)
    console.log(process.env.STUDIO_TEST_BACKGROUND==='1'
      ? 'WKWebView showed the full reply without marking the background window as read.'
      : 'WKWebView began blue, showed the actual reply, and changed the lamp to green.')
  }else if(process.env.SWIFT_RELAY){
    const tool=path.resolve('tests/relay')
    const args=[id,clientId]
    if(process.env.MEDIA){
      fs.writeFileSync(path.join(tmp,'demo.png'),Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=','base64'))
      fs.writeFileSync(path.join(tmp,'sample file.md'),'Temporary document')
      args.push('--attachments')
    }
    const reply=execFileSync(tool,args,{encoding:'utf8',env,cwd:tmp,timeout:21000})
    console.log(reply.trim())
  }else{
    const sender=client()
    await sender.init()
    const {queuedSubmission}=await sender.rpc('thread/queue/add',{threadId:id,input:sendText('工作室测试'),clientUserMessageId:clientId})
    console.log('matching queue receipt',queuedSubmission?.clientUserMessageId===clientId)
    sender.child.stdin.end()
  }
  if(process.env.BUSY||process.env.RESUME){
    const check=execFileSync(path.resolve('tests/relay'),[id,'checkPending'],{encoding:'utf8',env,cwd:tmp,timeout:12000})
    console.log(check.trim())
  }
  if(process.env.BUSY)allowFirst()
  if(process.env.RESUME){
    owner=client()
    await owner.init()
    await owner.rpc('thread/resume',{threadId:id,cwd:tmp,sandbox:'read-only',approvalPolicy:'on-request'})
    console.log('owner resumed')
  }
  const expected=(process.env.RESUME||process.env.COLD)?1:2
  if(!await until(()=>completed()===expected,11000)){
    console.log('owner',owner.notifications.slice(-14).map(n=>n.method))
    console.log('queue',JSON.stringify(await owner.rpc('thread/queue/list',{threadId:id})).slice(0,460))
    console.log('thread',(await owner.rpc('thread/read',{threadId:id,includeTurns:false})).thread.status)
    assert.ok(await until(()=>completed()===expected,15000),'no second response')
  }
  const db=path.join(tmp,'thread_history_1.sqlite')
  const rows=JSON.parse(execFileSync('/usr/bin/sqlite3',['-readonly','-json',db,'select item_type, item_json from thread_items where item_type in (\'userMessage\',\'agentMessage\') order by rollout_ordinal'],{encoding:'utf8'}))
  const log=rows.map(x=>JSON.parse(x.item_json))
  console.log('visible events',log.map(x=>x.type),'client id matched',process.env.NATIVE?!!log[2]?.clientId:log[2]?.clientId===clientId)
  assert.equal(log.length,4)
  if(process.env.MEDIA){assert.equal(imagesSent,2);assert.ok(reference)}
  if(process.env.SWIFT_RELAY)assert.equal(log[2].clientId,clientId)
  assert.ok(log[2].content[0].text.includes('工作室测试'))
  assert.ok(log[3].text.includes('工作室回传成功'))
  if(process.env.SWIFT_RELAY)console.log(execFileSync(path.resolve('tests/relay'),[id,'history'],{encoding:'utf8',cwd:tmp,env}).trim())
}
mock.listen(0,'127.0.0.1',async()=>{
  try{await run()}catch(e){console.error(e);process.exitCode=1}
  finally{
    allowFirst()
    for(const child of children){child.stdin?.end();if(child.exitCode==null)child.kill('SIGTERM')}
    mock.closeAllConnections();mock.close()
    await until(()=>[...children].every(c=>c.exitCode!==null||c.signalCode!==null),1800)
    for(const child of children)if(child.exitCode===null&&!child.signalCode)child.kill('SIGKILL')
    fs.rmSync(tmp,{recursive:true,force:true})
  }
})
