import {composer} from './composer.js'
import {lampKey} from './station.js'
import MarkdownIt from 'markdown-it'
const $=id=>document.getElementById(id)
const elt=(name,cls='',txt='')=>{
  const e=document.createElement(name)
  e.className=cls;e.textContent=txt;return e
}
const md=new MarkdownIt({html:false,linkify:false,typographer:false,breaks:true,maxNesting:24})
// 只显示附件说明。会话正文不能自动请求远程图片或执行本地内容。
md.renderer.rules.image=(items,n)=>'<span class="attachment">〔图片 · '+md.utils.escapeHtml(items[n].content||'在原会话查看')+'〕</span>'
md.renderer.rules.table_open=()=>'<div class="tableBox" role="region" tabindex="0" aria-label="表格，可左右滚动"><table>'
md.renderer.rules.table_close=()=>'</table></div>'
function formatted(text){
  const box=elt('div','markdown')
  const value=String(text||'').replace(/\n*<oai-mem-citation>[\s\S]*$/,'').replace(/\r\n?/g,'\n')
  try{box.innerHTML=md.render(value)}
  catch{box.textContent=value;box.classList.add('plain')}
  for(const a of box.querySelectorAll('a')){
    const uri=a.getAttribute('href')||''
    if(!/^(?:https?:\/\/|\/(?!\/))/i.test(uri))a.replaceWith(document.createTextNode(a.textContent))
    else {a.title=uri;a.rel='noreferrer noopener';a.draggable=false}
  }
  return box
}
function stamp(ms){
  if(!ms)return ''
  const time=new Date(ms),now=new Date()
  const day=time.toDateString()===now.toDateString()?'':(time.getMonth()+1)+'/'+time.getDate()+' '
  return day+String(time.getHours()).padStart(2,'0')+':'+String(time.getMinutes()).padStart(2,'0')
}
function asMessage(item,nickname){
  const user=item.role==='user'
  const wrap=elt('article',user?'msg mine':'msg bot'+(item.note?' note':''))
  if(item.number!==undefined)wrap.dataset.num=String(item.number)
  const info=elt('div','byline')
  info.append(elt('strong','',user?'我':nickname+(item.note?' · 进度':'')),elt('time','',stamp(item.at)))
  if(item.state)info.append(elt('small','delivery '+item.state,{sending:'发送中',queued:'已排队',unknown:'未确认',failed:'未发送'}[item.state]))
  else if(item.client)info.append(elt('small','delivery','已送达'))
  wrap.append(info)
  const body=user?elt('div','bubble',item.text):formatted(item.text)
  if(item.files?.length)body.append(elt('span','attachment','〔'+item.files.map(f=>f.name).join('、')+'〕'))
  else if(item.media)body.append(elt('span','attachment','〔附件请在原会话查看〕'))
  wrap.append(body)
  return wrap
}
const cursorAtBottom=()=>{const c=$('content');return c.scrollHeight-c.scrollTop-c.clientHeight<42}
const toBottom=()=>{const c=$('content');c.scrollTop=c.scrollHeight;$('latest').hidden=true}
const installText=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value}
const titleFor=(number,t)=>t.nickname+' · '+String(number+1).padStart(2,'0')+' 号工位'
export function createChat({send,demo,statuses,lamp,toast,markSeen}){
  const drafts=new Map(),pending=new Map()
  const field=$('draft'),submit=$('sendChat'),pane=$('panel'),content=$('content')
  let current='',active=null,ime=false
  let before=0,first=true,loadingOld=false,headKey='',tailKey='',progressKey='',newest=-Infinity
  let bubbles=new Map(),task=null
  let seenTimer,paused=false
  function latestVisible(){
    if(first||paused||!current||pane.hidden||document.hidden||document.body.classList.contains('mini')||
       !$('overlay').hidden||!$('boardCover').hidden||!$('profile').hidden||active?.error||lampKey(task)!=='unread'||
       !task.readKey||task.readKey!==active?.readKey||!cursorAtBottom())return false
    const message=bubbles.get(task.replyNumber)?.element
    if(!message?.isConnected||!message.classList.contains('bot'))return false
    const reply=message.getBoundingClientRect(),area=content.getBoundingClientRect()
    return reply.bottom>area.top&&reply.top<area.bottom&&reply.bottom<=area.bottom+3
  }
  function checkSeen(){
    clearTimeout(seenTimer)
    if(!latestVisible())return
    const id=current,key=task.readKey
    seenTimer=setTimeout(()=>{
      if(id===current&&task?.readKey===key&&latestVisible())markSeen(id,key)
    },480)
  }
  const input=composer({send,demo,getID:()=>current,refresh:refreshDraft})
  function refreshDraft(){
    field.style.height='auto'
    field.style.height=Math.min(field.scrollHeight,122)+'px'
    submit.disabled=demo||!current||input.blocked||(!field.value.trim()&&!input.count)||!!pending.get(current)?.some(m=>m.state==='sending')
    if(current){
      if(field.value)drafts.set(current,field.value);else drafts.delete(current)
    }
  }
  function info(message='',error=false){
    const el=$('relayState')
    el.hidden=!message;el.textContent=message;el.classList.toggle('error',error)
  }
  function showPlan(show){
    $('progress').hidden=!show
    $('planButton').setAttribute('aria-expanded',String(show))
    const steps=task?.steps||[]
    $('planButton').textContent='进度'+(steps.length?' '+steps.filter(s=>s.status==='completed').length+'/'+steps.length:'')+(show?' ▴':' ▾')
  }
  function updateTitle(t,index){
    if(!demo)field.placeholder='给 '+t.nickname+' 发消息…'
    field.setAttribute('aria-label','给 '+t.nickname+' 发消息')
    pane.setAttribute('aria-label','与 '+t.nickname+' 对话')
    if(task?.nickname!==t.nickname){
      for(const by of content.querySelectorAll('.bot .byline strong'))by.textContent=t.nickname+(by.closest('.note')?' · 进度':'')
    }
    task=t
    const k=JSON.stringify([t.nickname,t.model,t.effort,t.title,index,lampKey(t),t.steps,t.reason,t.readKey])
    if(k===progressKey)return
    progressKey=k
    input.display(t)
    $('badge').replaceChildren(lamp(lampKey(t)),elt('strong','',titleFor(index,t)+' · '+statuses[t.status].text))
    installText('subject',t.title)
    $('subject').title=t.title
    const p=$('progress')
    p.replaceChildren(elt('p','',t.reason||statuses[t.status].text))
    if(t.steps?.length){
      const list=elt('ol')
      for(const step of t.steps){
        const li=elt('li',step.status)
        li.append(elt('span','',{completed:'✓',in_progress:'▶',pending:'□'}[step.status]||'□'),step.text)
        list.append(li)
      }
      p.append(list)
    }
    showPlan(!p.hidden)
    checkSeen()
  }
  function pendingView(){
    if(!active||!current)return
    // 以客户端消息 ID 对齐本地气泡、Codex 队列项和历史消息。
    const known=new Set(active.pending.map(m=>m.client))
    const entries=[...active.pending.filter(m=>!active.ack.has(m.client))]
    const own=pending.get(current)||[]
    const left=own.filter(m=>!active.ack.has(m.client))
    if(left.length)pending.set(current,left);else pending.delete(current)
    for(const item of left)if(!known.has(item.client))entries.push(item)
    const sig=JSON.stringify(entries)
    if(sig!==tailKey){
      $('outbox').replaceChildren(...entries.map(m=>asMessage(m,task.nickname)))
      tailKey=sig
    }
    const failure=left.find(m=>['failed','unknown'].includes(m.state))
    if(failure){
      info(failure.message,true)
      if(failure.state==='failed'&&!failure.restored){
        failure.restored=true
        if(!field.value)field.value=failure.text
        input.restore(current,failure.files);refreshDraft()
      }
    }else if(entries.some(m=>m.state==='queued')){
      info(task.status==='working'?'已排队，当前任务可能会先执行完。':'已排队，等待 '+task.nickname+' 接收。')
    }else if(active.excerpt&&!active.error)info('仅能读取最近一轮。')
    else info()
    refreshDraft()
  }
  function reconnect(data,area){
    clearTimeout(seenTimer)
    active.readKey=''
    active.error=data.error
    active.failures++
    if(first&&active.failures===1){
      const preview=[]
      if(data.retryable!==false){
        if(task.request)preview.push(asMessage({role:'user',text:task.request},task.nickname))
        if(task.detail)preview.push(asMessage({role:'assistant',text:task.detail},task.nickname))
      }
      // 工位摘要不加入历史分页，也不能用它把蓝灯改成绿灯。
      area.replaceChildren(...preview)
    }
    if(!first&&active.failures===1&&data.retryable!==false)return
    $('retryRead').hidden=demo||data.retryable===false
    $('retryRead').disabled=false
    const notice=data.retryable===false?data.error:
      !first?'同步暂时中断，已保留当前消息。':
      area.childElementCount?'正在重连，暂时显示最近一轮。':'正在重新连接本机 Codex。'
    installText('readNotice',notice)
    $('readState').hidden=false
  }
  $('retryRead').onclick=()=>{
    if(demo||!current||paused||!active?.error)return
    $('retryRead').disabled=true
    send('conversation',current)
  }
  function history(data){
    if(data.id!==current||!current||!active)return
    const appendOld=!!data.before
    if(appendOld&&data.before!==before)return
    const near=cursorAtBottom(),c=content,prevTop=c.scrollTop,prevHeight=c.scrollHeight
    const area=$('messages')
    if(appendOld){
      loadingOld=false
      $('historyBack').disabled=false
      installText('historyBack',data.error?'重试加载更早的对话':'查看更早的对话')
      if(data.error)return
    }else{
      if(data.error){reconnect(data,area);return}
      if(data.excerpt&&!active.excerpt&&bubbles.size){
        reconnect({error:'暂时无法读取完整记录'},area);return
      }
      if(active.excerpt&&!data.excerpt){
        first=true;bubbles.clear();newest=-Infinity
      }
      active.error='';active.failures=0;active.excerpt=!!data.excerpt
      $('readState').hidden=true
    }
    if(first||appendOld){
      $('historyBack').hidden=!data.more
      $('historyBack').disabled=false
      before=data.cursor||0
    }
    if(!appendOld){active.pending=data.pending||[];active.readKey=data.readKey}
    const signature=JSON.stringify(data.messages)
    let changed=false
    if(first||appendOld||signature!==headKey){
      if(!appendOld)headKey=signature
      if(first)area.replaceChildren()
      for(const msg of data.messages){
        if(msg.client)active.ack.add(msg.client)
        const exists=bubbles.get(msg.number),sig=JSON.stringify(msg)
        if(exists?.sig===sig)continue
        const element=asMessage(msg,task.nickname)
        if(exists)exists.element.replaceWith(element)
        else if(msg.number>newest){area.append(element);newest=msg.number}
        else {
          const next=Array.from(area.children).find(n=>Number(n.dataset.num)>msg.number)
          area.insertBefore(element,next||null)
        }
        bubbles.set(msg.number,{element,sig});changed=true
      }
      if(!bubbles.size&&!data.pending?.length)area.replaceChildren(elt('p','chatEmpty','暂时还没有对话。'))
      else area.querySelector('.chatEmpty')?.remove()
    }
    pendingView()
    if(appendOld)c.scrollTop=prevTop+c.scrollHeight-prevHeight
    else if(first||near){
      toBottom()
      if((first||changed)&&area.lastElementChild?.classList.contains('bot')&&area.lastElementChild.offsetHeight>c.clientHeight*.95&&!$('outbox').childElementCount){
        c.scrollTop+=area.lastElementChild.getBoundingClientRect().top-c.getBoundingClientRect().top-14
        $('latest').hidden=cursorAtBottom()
      }
    }else if(changed)$('latest').hidden=false
    first=false
    checkSeen()
  }
  function receive(receipt){
    const own=pending.get(receipt.id)||[],entry=own.find(m=>m.client===receipt.client)
    if(!entry)return
    entry.state=receipt.state;entry.message=receipt.message
    if(receipt.id===current){
      const bottom=cursorAtBottom();pendingView();if(bottom)toBottom()
    }else if(receipt.state!=='queued')toast('有一条消息未确认，请回到原工位查看。')
  }
  function post(){
    if(!current||demo||ime||submit.disabled||input.blocked||(!field.value.trim()&&!input.count))return
    const client=crypto.randomUUID(),id=current,text=field.value
    const files=input.take()
    const item={client,text,files,role:'user',state:'sending',at:Date.now()}
    const previous=(pending.get(id)||[]).filter(m=>m.state!=='failed')
    pending.set(id,[...previous,item])
    field.value='';pendingView();toBottom()
    send('message',{id,client,text,attachments:files.map(f=>f.token)})
    setTimeout(()=>{
      if(item.state==='sending')receive({id,client,state:'unknown',message:'暂时没有回执，请先核对原会话。'})
    },23000)
    field.focus()
  }
  function open(t,index){
    if(current===t.id){updateTitle(t,index);return}
    paused=false;current=t.id;progressKey='';first=true;before=0;loadingOld=false;headKey=tailKey='';newest=-Infinity
    active={pending:[],ack:new Set(),error:'',failures:0,excerpt:false}
    $('readState').hidden=true
    installText('historyBack','查看更早的对话')
    bubbles=new Map()
    pane.hidden=false
    updateTitle(t,index);showPlan(false);info()
    $('historyBack').hidden=true;$('latest').hidden=true
    $('messages').replaceChildren(elt('p','chatEmpty','正在读取对话…'));$('outbox').replaceChildren()
    field.value=drafts.get(current)||''
    field.disabled=demo
    $('jump').disabled=demo
    if(demo){field.placeholder='演示模式，不发送消息';$('draftHint').textContent='示例任务'}
    refreshDraft()
    if(!demo)send('conversation',current)
    else{
      const now=new Date().setHours(10,35,0,0)
      history({id:current,readKey:t.readKey,messages:[
        {role:'user',number:1,at:now-150000,text:t.request},
        {role:'assistant',number:2,at:now-60000,text:t.detail}
      ],pending:[]})
    }
  }
  function enlarge(wide){
    pane.classList.toggle('large',wide)
    $('expandChat').setAttribute('aria-pressed',String(wide))
    $('expandChat').setAttribute('title',wide?'还原对话':'放大对话')
    $('expandChat').setAttribute('aria-label',wide?'还原对话':'放大对话')
  }
  // 自动收起时保留当前对话的 DOM，同步暂停，回来后再读取这个会话的最新消息。
  function pause(){
    if(!current)return null
    paused=true;clearTimeout(seenTimer)
    // 收起后原生端会丢弃尚未返回的翻页结果。保留游标，回来时允许重新加载。
    if(loadingOld){
      loadingOld=false
      $('historyBack').disabled=false
      installText('historyBack','查看更早的对话')
    }
    input.pause()
    const saved={id:current,focus:document.activeElement===field,top:content.scrollTop,bottom:cursorAtBottom(),
      start:field.selectionStart,end:field.selectionEnd,dir:field.selectionDirection,scroll:field.scrollTop}
    if(saved.focus)field.blur()
    ime=false
    refreshDraft()
    if(!demo)send('conversation','')
    return saved
  }
  function resume(saved){
    if(!saved||current!==saved.id)return
    paused=false
    refreshDraft()
    if(saved.focus&&!field.disabled){
      field.focus({preventScroll:true})
      field.setSelectionRange(saved.start,saved.end,saved.dir)
      field.scrollTop=saved.scroll
    }
    if(saved.bottom)toBottom()
    else content.scrollTop=saved.top
    if(!demo){active.readKey='';send('conversation',current)}
    else checkSeen()
  }
  function close(){
    clearTimeout(seenTimer)
    if(current){
      input.pause()
      refreshDraft()
      if(!demo)send('conversation','')
    }
    ime=false;current='';active=null;bubbles.clear();task=null;pane.hidden=true
    $('messages').replaceChildren();$('outbox').replaceChildren()
    field.value='';enlarge(false)
  }
  $('expandChat').onclick=()=>{const b=cursorAtBottom();enlarge(!pane.classList.contains('large'));refreshDraft();if(b)toBottom()}
  $('historyBack').onclick=()=>{
    if(loadingOld||!current||demo)return
    loadingOld=true;$('historyBack').disabled=true;installText('historyBack','正在加载…')
    send('older',{id:current,cursor:before})
  }
  $('planButton').onclick=()=>{const b=cursorAtBottom();showPlan($('progress').hidden);if(b)toBottom()}
  $('latest').onclick=()=>{toBottom();checkSeen()}
  content.onscroll=()=>{if(cursorAtBottom())$('latest').hidden=true;checkSeen()}
  document.addEventListener('visibilitychange',checkSeen)
  window.addEventListener('focus',checkSeen)
  new ResizeObserver(checkSeen).observe(content)
  const cover=new MutationObserver(checkSeen)
  for(const id of ['overlay','boardCover','profile'])cover.observe($(id),{attributes:true,attributeFilter:['hidden']})
  content.addEventListener('click',e=>{
    const link=e.target.closest('a')
    if(!link)return
    e.preventDefault()
    if(e.isTrusted&&!demo)send('link',link.getAttribute('href'))
  })
  submit.onclick=post
  field.oninput=refreshDraft
  field.oncompositionstart=()=>{ime=true}
  field.oncompositionend=()=>{ime=false}
  field.onkeydown=e=>{
    if(e.key==='Enter'&&!e.shiftKey&&!ime&&!e.isComposing&&e.keyCode!==229){
      e.preventDefault();if(!e.repeat)post()
    }
  }
  return {open,close,history,receive,pause,resume,input}
}
