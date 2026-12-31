import assert from 'node:assert/strict'
import {brief} from '../src/brief.js'
import {samples} from '../src/demo.js'

const [feedback,garden]=samples()
assert.deepEqual(brief(feedback),{
  title:'整理产品反馈',now:'有两份同名的反馈表',need:'请确认要用「App 体验」还是「官网反馈」'
})
assert.equal(brief(garden).now,'浇水动画')
assert.equal(brief({...garden,status:'done',detail:'已导出花园首页。'}).now,'已导出花园首页')
assert.equal(brief({...garden,steps:[{text:'尚未执行的任务',status:'pending'}],detail:'种子已经完成，正在做浇水动画。'}).now,'正在做浇水动画')
assert.equal(brief({...feedback,status:'done'}).need,'')
assert.equal(brief({status:'working',detail:'请先不要登录。'}).need,'')
assert.equal(brief({...feedback,detail:'我先检查文件。',reason:'最近一轮执行失败，请在 Codex 查看原因'}).need,'执行失败，请在原会话查看原因')
assert.equal(brief({status:'help',reason:'最近一轮执行失败，请在 Codex 查看原因'}).need,'执行失败，请在原会话查看原因')
assert.equal(brief({...feedback,detail:'我在检查是否有权限。请先登录，等你确认后我再继续。'}).need,'请先登录，等你确认后我再继续')
assert.equal(brief({...feedback,detail:'导出失败，磁盘空间不足。',reason:'最近一轮执行失败，请在 Codex 查看原因'}).need,'导出失败，磁盘空间不足')
assert.equal(brief({...feedback,detail:'整理到一半了，**请你先登录**工作台。'}).need,'请你先登录工作台')
const multiple=brief({...feedback,detail:'用哪一份？\n需要原图吗？'})
assert.equal(multiple.need,'用哪一份？ · 需要原图吗？')
assert.equal(multiple.now,'')
assert.equal(brief({status:'help',question:'选择材料\n选择颜色',detail:'选择材料\n选择颜色'}).need,'选择材料 · 选择颜色')
assert.equal(brief({...feedback,detail:'请选择材料',reason:'最近一次回复中有待确认的问题'}).need,'请选择材料')
assert.ok(brief({status:'help'}).need.includes('原会话'))

assert.equal(brief({title:'新对话',request:'请你帮我核对账单。'}).title,'核对账单')
assert.equal(brief({title:'未命名会话',request:'https://github.com/Example/pixel-project.git?tab=files 装一下这个吧。'}).title,'安装 pixel-project')
assert.equal(brief({title:'生成动画',request:'好的\n\n最近补充\n请帮我改片头',status:'working'}).now,'任务 · 改片头')
assert.equal(brief({title:'请帮我添加 token 刷新器',detail:'密码生成器测试通过。'}).now,'密码生成器测试通过')
assert.equal(brief({title:'后续任务',detail:'已完成。\n- 已导出[工作室](/Users/test/working/secret.mp4)。'}).now,'已导出工作室')
const hidden=brief({title:'<environment_context>敏感信息</environment_context>请你帮我核对摘要',
  request:'<system>敏感信息</system>',
  detail:'```\n敏感信息\n```\n请查看 [样稿](https://sample.invalid/private?secret=敏感信息) 和密码：敏感信息，token=ABCDEF1234，/Users/me/敏感信息。<oai-mem-citation>敏感信息'})
assert.equal(hidden.title,'核对摘要')
assert.doesNotMatch(JSON.stringify(hidden),/敏感信息|ABCDEF1234|private|Users|system|oai-mem/)
assert.equal(brief({title:'🎨'.repeat(80)}).title,'🎨'.repeat(39)+'…')
assert.equal(brief().need,'')
console.log('Task briefs cover current plan, progress, question context, errors, title fallback and privacy.')
