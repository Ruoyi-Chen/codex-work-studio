const week=7*24*3600
const job=/(制作|做个|做一|做成|实现|开发|搭建|写个|写一|帮我写|修复|新增|生成|创建|修改|加上|改成|优化|完善|补充|汇总|更新|上线|提交|排查|诊断|部署|重构|设计|整理|输出|撰写|评估|对比|翻译|导出|重写|调研|复盘|沟通|安排|编写|移除|核对|验证|监测|监控|分析|申请|批量|跑一|清理|统计|迭代|处理|build|implement|create|refactor|fix |debug|deploy|investigate|generate|prepare|update)/i
const casual=/(什么|怎么|为啥|为什么|如何|多久|多少|几天|几岁|哪里|在哪|能否|是不是|可以吗|[吗么呢嘛？?]$|^what |^why |^how |^when )/i
export function classify(thread,choices={}){
  const {id,request='',status,turns=0,actions=0,steps=[],artifact}=thread
  if(choices[id]==='fired')return [false,'已开除']
  if(choices[id]==='out')return [false,'手动移出']
  if(choices[id]==='in')return [true,'手动入驻']
  if(status==='idle')return [false,'暂无进行中的任务']
  const text=request.trim(),task=job.test(text),asked=casual.test(text)
  if(!text&&!turns&&!artifact)return [false,'没有用户任务']
  if(status==='help')return [true,'需要协助']
  if(thread.previousWork)return [true,'近 7 天有执行记录']
  if(artifact||steps.length)return [true,artifact?'有交付记录':'有执行计划']
  if(turns<=1&&!task&&(actions<3||asked&&text.length<90))return [false,'可能是随口问答']
  if(status==='working'&&(task||turns>1||actions>1))return [true,'正在执行任务']
  if(status!=='done')return [false,'尚无明确任务']
  if(actions>=3&&(task||turns>=2||actions>=10))return [true,'有实际执行记录']
  if(task&&!asked&&text.length>=24&&thread.detail?.length>=200)return [true,'有明确交付要求']
  return [false,'可能是简短问答']
}
export const statusPriority={help:0,working:1,done:2,idle:3}
export function members(threads,choices={},now=Date.now()/1000){
  return threads.filter(t=>Number.isFinite(t.updated)&&now-t.updated<=week).map(t=>{
    const [included,why]=classify(t,choices)
    return {...t,included,why}
  }).sort((a,b)=>statusPriority[a.status]-statusPriority[b.status]||b.updated-a.updated)
}
