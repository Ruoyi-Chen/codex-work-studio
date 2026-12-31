// 只从当前轮的公开文本和计划摘句。摘要不联网，也不写入本地偏好。
const clip=(s,n)=>[...s].length>n?[...s].slice(0,n-1).join('')+'…':s
const generic=/^(?:未命名(?:会话)?|新(?:会话|对话|任务)|继续(?:吧|做|执行)?|好的?|行|可以|收到|开始(?:吧)?|没问题|这个|看看|下一步|new (?:chat|thread)|ok(?:ay)?|yes|continue|untitled|\d+)[！!。.？?…]*$/i
const prompt=/(?:请(?:你|您)?(?:先|在|帮|到|回到|将|把|选择|提供|上传|确认|登录|扫码|批准|授权|允许|点击|检查|打开|输入|补充|回复)|(?:需要|还差|等|等待|麻烦)(?:你|您)|[?？]|please\b|could you\b|can you\b)/i
const fail=/(?:失败|出错|报错|被拒|无法|不成功|不可用|未能|error\b|fail(?:ed|ure)\b)/i
function clean(input){
  if(typeof input!=='string')return ''
  return input
    .replace(/<oai-mem-citation>[\s\S]*|^# AGENTS\.md instructions for .*$/gim,'')
    .replace(/<(environment_context|app-context|system|developer|user_instructions|instructions|permissions|skills_instructions|turn_aborted|untrusted_text|script|style)\b[^>]*>[\s\S]*?(?:<\/\1>|$)/ig,' ')
    .replace(/(?:```|~~~)[\s\S]*?(?:```|~~~|$)/g,' ')
    .replace(/!?\[([^\]\n]*)\]\([^\n)]*\)/g,'$1')
    .replace(/<[^>\n]{1,220}>|::[\w-]+\{[^}\n]*\}/g,' ')
    .replace(/(?:https?:\/\/)?github\.com\/[\w.-]+\/([\w.-]+)[^\s\u3000-\u9fff]*/ig,(_,repo)=>repo.replace(/\.git$/i,''))
    .replace(/(?:\b[\w+.-]+:\/\/|\bwww\.|(?:sandbox:|~)?\/(?:Users|home|private|Volumes|Applications|tmp|var|mnt|opt|Library)\/)[^\s，。；！、？）)】》」]+/ig,' ')
    .replace(/(?:\b(?:bearer|basic)\s+[\w.+/=-]{8,}|\b(?:sk-|ghp_|github_pat_)[\w-]{8,}|(?:api[_-]?key|(?:access[_-]?)?token|secret|password|密钥|密码|验证码|口令)(?:[\s"']*(?:[:=：]|是|为)[\s"']*[^"\s,;，。'&；]+|\s+[a-z\d._+/-]{4,}))/ig,'〔已隐藏〕')
    .replace(/\b[\w.+-]+@[\w.-]+\.\w+\b|\b1[3-9]\d{9}\b/g,'〔已隐藏〕')
    .replace(/^\s*(?:\|.*|(?:[>#*+\-]+|\d+[.)、])\s+)|\*\*|__|`/gm,'')
    .replace(/[\t \u3000]+/g,' ').trim()
}
function units(s){
  return s.match(/[^\n。！!?？；;]+[?？]?/g)?.map(x=>x.trim()).filter(x=>x&&!generic.test(x))||[]
}
function topic(s){
  const title=units(s)[0]||''
  const plain=title.replace(/^(?:麻烦你?|请(?!求|假|款|示|教)你?|我希望你|我想让你)?\s*(?:帮我|给我)?\s*/,'')
  if(!plain||generic.test(plain)||/^〔已隐藏〕$/.test(plain))return ''
  const install=plain.match(/^([\w.-]+)\s*[,，]?\s*(?:帮我)?(?:安?装一下|安装)(?:这个)?(?:吧)?$/)
  return install?'安装 '+install[1]:plain
}
export function brief(t={}){
  const request=clean(t.request),name=topic(clean(t.title))
  const title=clip(name||topic(request)||topic(clean(t.project))||'未命名会话',40)
  const parts=units(clean(t.detail)),reason=clean(t.reason)
  let need=''
  if(t.status==='help'){
    if(/执行失败|任务失败/.test(reason)){
      need=parts.find(s=>fail.test(s))||'执行失败，请在原会话查看原因'
    }else if(clean(t.question)){
      need=units(clean(t.question)).join(' · ')||clean(t.question)
    }else{
      const questions=parts.filter(s=>prompt.test(s))
      need=questions.join(' · ')||parts.find(s=>/^(?:是否|哪[个一份种张些])|还是/.test(s))||''
      // 原生桥接会把待答问题本身放入 detail，问题不一定以问号结尾。
      if(!need&&/提出了问题|待确认的问题|需要你确认/.test(reason))need=parts[0]||''
      if(!need)need=reason||'请在原会话查看待处理的请求'
    }
  }
  const steps=Array.isArray(t.steps)?t.steps:[]
  const current=steps.find(s=>s?.status==='in_progress'||s?.status==='inProgress')
  let now=t.status==='working'||t.status==='help'?clean(current?.text):''
  if(!now){
    const statements=parts.filter(s=>!need.includes(s)&&!/^(?:已完成|完成了?|搞定了?|做好了?|处理好了?|好的?|最新进度|工作进度|结果|说明|以下是.*)[：:。！!]*$/.test(s))
    now=(t.status==='working'&&statements.find(s=>/正在|接下来|目前|当前|我会|现在|进行中/.test(s)))||statements[0]||''
  }
  if(t.status==='working')now=now.replace(/^.*?[，,]\s*(?=正在|接下来|目前|当前|现在)/,'')
  if(t.status==='help'&&!now){
    const split=need.match(/^(.+?)[，,]\s*((?:请|需要你|还差你|等你|麻烦你).+)$/)
    if(split&&!prompt.test(split[1])&&!fail.test(split[1])){now=split[1];need=split[2]}
  }
  if(!now&&t.status==='idle')now=reason
  if(!now&&!need){
    const latest=topic(request.split(/\n最近补充\n/).at(-1))
    if(latest&&latest!==title)now='任务 · '+latest
    else now=reason||({working:'等待进度更新',done:'本轮对话已结束',idle:'暂时没有新进度'}[t.status]||'')
  }
  return {title,now:clip(now,96),need:clip(need,128)}
}
