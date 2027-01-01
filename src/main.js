import {board,audioControls} from './board.js'
import {createSound} from './sound.js'
import {brief} from './brief.js'
import {grouping,assignGroups,arrange,serialize} from './groups.js'
import {portrait} from './portrait.js'
import {petList} from './pet.js'
import {createChat} from './chat.js'
import {SUITE,HALL} from './path.js'
import {Stage} from './stage.js'
import {directory} from './directory.js'
import {members,statusPriority} from './members.js'
import {statuses,lampKey,lampLabel} from './station.js'
import {icon} from './icons.js'
import {sky} from './sky.js'
import {samples} from './demo.js'

const $=id=>document.getElementById(id)
const make=(tag,value='',cls='')=>{
  const el=document.createElement(tag);el.textContent=value;el.className=cls;return el
}
const bridge=window.webkit?.messageHandlers?.studio
const send=(action,value='')=>bridge?.postMessage({action,value})
const demo=!bridge||location.hash==='#preview'
function error(e){
  console.error(e)
  $('fatal').hidden=false
  if(bridge)send('fault')
}
window.addEventListener('error',e=>error(e.message))
$('retry').onclick=()=>location.reload()
for(const el of document.querySelectorAll('[data-sprite]'))el.replaceChildren(icon(el.dataset.sprite))
function lamp(status){
  const color=statuses[status],light=make('i','','lamp'+(status==='help'?' alert':''))
  light.dataset.signal=status
  light.title=lampLabel(status)
  light.setAttribute('role','img')
  light.setAttribute('aria-label',light.title)
  light.style.setProperty('--glow',color.hue);light.style.setProperty('--dim',color.dim);return light
}
let toastTimer,petErrorTimer
function failed(){
  if(!stage.mini){toast('未能打开原会话，请检查 Codex 是否可用');return}
  $('petError').hidden=false
  clearTimeout(petErrorTimer)
  petErrorTimer=setTimeout(()=>$('petError').hidden=true,2800)
}
function openThread(id){
  if(!id||demo)return
  hidePeek()
  sound.play('tap')
  send('open',id)
}
function toast(message,undo){
  $('toast').textContent=message;$('toast').hidden=false
  if(undo){
    const btn=make('button','撤销')
    btn.onclick=()=>{undo();$('toast').hidden=true}
    $('toast').append(btn)
  }
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,undo?6500:2800)
}
const sound=createSound()
let groups=grouping(),savedView=null,lastView='',readyToSave=false
function save(key,value){
  if(!demo)send(key,value)
  else try{localStorage.setItem('demo-'+key,JSON.stringify(value))}catch{}
}
function saveSettings(){
  save('workspace',{...serialize(groups),sound:{enabled:sound.enabled,volume:sound.volume}})
}
const audio=audioControls(sound,saveSettings)
const chat=createChat({send,demo,statuses,lamp,toast,markSeen})
const states=['working','help','done','unread']
let all=[],list=[],seated=[],deskData=[],prefs={},activeTab='in',filter='',selection='',arrived=false,issue='',loaded=false
function markSeen(id,key){
  const t=all.find(t=>t.id===id)
  if(!t||id!==selection||!arrived||t.readKey!==key||lampKey(t)!=='unread')return
  if(!demo){send('seen',{id,key});return}
  t.unread=false
  try{localStorage.setItem('demoRead-'+id,key)}catch{}
  paint()
}
const directoryBook=directory(entries=>{
  if(demo){
    try{localStorage.setItem('demoNames',JSON.stringify({...JSON.parse(localStorage.getItem('demoNames')||'{}'),...entries}))}catch{}
  }else send('employeeNames',entries)
})
const identities=new Map(),labels=[]
let watching=''
function prepareLabels(n){
  while(labels.length<n){
    const i=labels.length,tag=make('button','','tag')
    tag.hidden=true
    tag.onclick=()=>demo?select(i):openThread(deskData[i]?.id)
    tag.onpointerenter=()=>peek(i)
    tag.onpointerleave=hidePeek
    tag.onfocus=()=>peek(i)
    tag.onblur=hidePeek
    const activity=make('button','','activity')
    activity.hidden=true;activity.onclick=()=>watchPerson(deskData[i]?.id)
    activity.onpointerenter=()=>peek(i,activity)
    activity.onpointerleave=hidePeek
    tag.activity=activity
    $('roaming').append(activity)
    $('tags').append(tag);labels.push(tag)
  }
}
const filters={}
for(const id of states){
  let b=filters[id]=make('button')
  b.onclick=()=>{
    reset();filter=filter===id?'':id;paint()
  }
  b.dataset.signal=id
  b.title='筛选「'+lampLabel(id)+'」的员工，再点取消'
  $('filters').append(b)
}
sky()
const stage=new Stage($('scene'),labels,select,ground,arrive,enterRoom,i=>watchPerson(deskData[i]?.id))
const profile=portrait(stage,send,paint)
const small=petList({stage,send,age,lamp,launch,visit,openThread:demo?null:openThread})
const tasks=board({lamp,age,toast,goSeat,goRoom,openThread:demo?null:openThread,change(){saveSettings();paint()}})
function showBoard(){
  profile.close();$('overlay').hidden=true;hidePeek()
  tasks.show()
}
$('boardButton').onclick=showBoard
$('organize').onclick=showBoard
function hidePeek(){$('peek').hidden=true}
function peek(i,anchor=labels[i]){
  const t=deskData[i]
  if(!t||stage.mini||tasks.visible)return
  const box=$('peek'),{title,now,need}=t.brief
  const head=make('div')
  head.append(lamp(lampKey(t)),make('strong',t.nickname+' · '+t.roomName),make('small',lampLabel(lampKey(t))))
  box.replaceChildren(head,make('h3',title))
  if(now&&now!==title)box.append(make('p',now))
  if(need)box.append(make('p','等你处理　'+need,'need'))
  if(!demo)box.append(make('small',anchor===labels[i]?'点击工牌，在 Codex 中打开会话 ↗':'点击查看工作间动画','threadHint'))
  box.hidden=false
  const r=anchor.getBoundingClientRect()
  const x=Math.max(12,Math.min(innerWidth-box.offsetWidth-12,r.left+r.width/2-box.offsetWidth/2))
  const y=r.top>box.offsetHeight+82?r.top-box.offsetHeight-10:r.bottom+13
  box.style.left=x+'px';box.style.top=Math.min(innerHeight-box.offsetHeight-12,y)+'px'
}
function goSeat(id){
  reset()
  if(!seated.some(t=>t.id===id)){filter='';paint()}
  const i=seated.findIndex(t=>t.id===id)
  if(i<0){toast('该员工已离开当前名单');return}
  selection=id;labels[i].classList.add('picked')
  stage.jumpSeat(i);sound.play('room')
}
// A portrait only moves the camera. It never requests chat history or marks a reply read.
function watchPerson(id){
  if(!id||stage.mini)return
  reset()
  if(filter){filter='';paint()}
  const i=seated.findIndex(t=>t.id===id)
  if(i<0||!stage.showPerson(i)){toast('该员工已离开当前名单');return}
  watching=id
  labels[i].classList.add('watching')
  $('tips').textContent=seated[i].nickname+' · '+seated[i].roomName+' · '+(demo?'点击电脑查看对话':'点工牌打开 Codex，点电脑在这里聊')
  sound.play('room');saveView()
}
function goRoom(key){
  reset()
  if(filter){filter='';paint()}
  const r=stage.floor.byKey(key)
  if(r){stage.jumpRoom(r.i);sound.play('room');saveView()}
}
function saveView(){
  if(!readyToSave||stage.mini||stage.entry<1.26||issue)return
  const view={scene:stage.snapshot(),filter,id:arrived?selection:'',watching,
    large:arrived&&$('panel').classList.contains('large'),plan:arrived&&!$('progress').hidden}
  const signature=JSON.stringify(view)
  if(signature===lastView)return
  lastView=signature;save('viewState',view)
}
function restoreView(){
  if(!savedView||issue)return
  const index=seated.findIndex(t=>t.id===savedView.id)
  if(stage.restore(savedView.scene,index)&&index>=0){
    selection=seated[index].id;arrived=true
    labels[index].classList.add('picked')
    $('tips').textContent='点空地或按 Esc 返回'
    renderTask(seated[index])
    if(savedView.large)$('expandChat').click()
    if(savedView.plan)$('planButton').click()
    if(stage.mini)pausedChat=chat.pause()
  }else if(savedView.watching&&index<0){
    const i=seated.findIndex(t=>t.id===savedView.watching)
    if(i>=0&&stage.floor.seats[i]?.room===stage.roomFocus){
      watching=seated[i].id
      labels[i].classList.add('watching')
    }
  }
  savedView=null
}
setInterval(saveView,600)
window.addEventListener('pagehide',saveView)
window.addEventListener('resize',sky)
function age(timestamp){
  const s=Date.now()/1000-timestamp
  if(s<60)return '刚刚'
  if(s<3600)return Math.floor(s/60)+' 分钟前'
  if(s<86400)return Math.floor(s/3600)+' 小时前'
  return Math.floor(s/86400)+' 天前'
}
function reset(){
  hidePeek()
  const refilter=!!filter&&deskData.some(t=>t.id===selection&&lampKey(t)!==filter)
  selection='';arrived=false;watching=''
  stage.reset()
  chat.close();labels.forEach(b=>b.classList.remove('picked','watching'))
  $('tips').textContent='点门串门，点工位查看任务'
  if(refilter)paint()
}
function paint(){
  list=members(all,prefs)
  // 工位打开期间，下一个简短追问或完成状态不应关掉正在读的会话。
  const current=list.find(t=>t.id===selection)
  if(current&&prefs[selection]!=='fired'&&prefs[selection]!=='out') {
    current.included=true
    if(filter&&filter!==lampKey(current)&&!(current.status==='done'&&statuses[filter].receipt))filter=''
  }
  directoryBook.assign(list)
  const staff=list.filter(t=>t.included)
  const additions={}
  for(const t of staff){
    if(!identities.has(t.id)){
      additions[t.id]=identities.size
      identities.set(t.id,identities.size)
    }
    t.avatar=identities.get(t.id)%12
  }
  if(Object.keys(additions).length){
    if(!demo)send('employeeSeats',additions)
    else try{localStorage.setItem('demoSeats',JSON.stringify(Object.fromEntries(identities)))}catch{}
  }
  // 先给全部员工分房。灯色筛选只改变场景中的可见工位，桌宠与看板仍显示完整分类。
  for(const t of staff)t.brief=brief(t)
  assignGroups(staff,groups)
  const stable=staff.slice().sort((a,b)=>identities.get(a.id)-identities.get(b.id))
  const plan=arrange(stable,groups)
  const visible=filter?arrange(stable.filter(t=>filter===lampKey(t)||t.id===selection).map(t=>({...t})),groups):plan
  deskData=seated=visible.seats
  prepareLabels(seated.length)
  stage.setData(seated,staff[0],visible.rooms)
  if(watching){
    const i=seated.findIndex(t=>t.id===watching)
    if(i<0)watching=''
    else if(stage.roomFocus!==stage.floor.seats[i]?.room)stage.showPerson(i)
  }
  if(selection){
    const i=seated.findIndex(t=>t.id===selection)
    if(i<0)reset()
    else if(arrived){stage.focus=i;renderTask(seated[i])}
  }
  for(const k of states){
    const n=staff.filter(t=>lampKey(t)===k).length
    const b=filters[k]
    const label=make('span',statuses[k].receipt||statuses[k].text)
    if(statuses[k].receipt)label.prepend(make('span','已完成 · ','filterPrefix'))
    b.replaceChildren(lamp(k),label,make('b',n))
    b.setAttribute('aria-label',lampLabel(k)+' '+n)
    b.classList.toggle('selected',filter===k)
    b.setAttribute('aria-pressed',String(filter===k))
  }
  $('counts').replaceChildren(...['help','working','done','unread'].map(k=>{
    const b=make('b'),n=staff.filter(t=>lampKey(t)===k).length
    b.append(lamp(k),n)
    b.title=lampLabel(k)+' '+n
    return b
  }))
  if(issue)$('counts').textContent='连接中…'
  else if(!staff.length)$('counts').textContent='暂无任务'
  const hint=issue||(loaded&&!seated.length?(filter?'暂无「'+lampLabel(filter)+'」的员工，再点灯色查看全部':'近 7 天暂无合适的任务，可以在员工名单中添加。'):'')
  $('notice').hidden=!hint;$('notice').textContent=hint
  $('online').classList.toggle('warn',!!issue||demo)
  $('synced').textContent=issue?'读取受限 · 自动重试':(demo?'演示数据':'本机同步')+' · 近 7 天'
  labels.forEach((tag,i)=>{
    const t=deskData[i]
    if(!t){tag.hidden=true;tag.activity.hidden=true;return}
    const inner=make('b')
    inner.append(lamp(lampKey(t)),make('strong',t.nickname,'nickname'),make('span',t.brief.title))
    tag.replaceChildren(inner)
    tag.setAttribute('aria-label',[demo?'查看演示对话':'在 Codex 打开会话',t.nickname,t.roomName,t.brief.title,lampLabel(lampKey(t)),t.brief.need||t.brief.now].join(' · '))
    tag.classList.toggle('watching',watching===t.id)
    tag.classList.toggle('picked',selection===t.id)
  })
  const compact=staff.slice().sort((a,b)=>statusPriority[a.status]-statusPriority[b.status]||
    Number(lampKey(b)==='unread')-Number(lampKey(a)==='unread')||identities.get(a.id)-identities.get(b.id))
  tasks.sync(compact,groups,plan.rooms)
  small.update(compact,pausedChat?.id||'',issue,loaded)
  if(!$('peek').hidden){
    const i=labels.findIndex(b=>!b.hidden&&b.matches(':hover,:focus-visible'))
    if(i>=0)peek(i)
    else hidePeek()
  }
  if(!$('overlay').hidden)roster()
}
function select(i){
  const t=deskData[i];if(!t||stage.mini)return
  if(t.id===selection&&arrived){reset();return}
  sound.play('tap');reset();selection=t.id
  labels[i].classList.add('picked')
  $('tips').textContent='去找 '+t.nickname+'…'
  stage.go(i)
}
function ground(p){
  if(selection&&arrived){reset();return}
  sound.play('tap');reset();stage.go(-1,p)
}
function arrive(i){
  const t=deskData[i]
  if(!t||t.id!==selection)return
  arrived=true;stage.focus=i;stage.scale=1;stage.panned.setScalar(0)
  $('tips').textContent='点空地或按 Esc 返回'
  renderTask(t);saveView()
}
function renderTask(t){
  chat.open(t,deskData.findIndex(x=>x.id===t.id))
}
function enterRoom(i,point){
  if(stage.mini)return
  sound.play('door');reset()
  $('tips').textContent=i===SUITE?'返回 Pip 的办公室':i===HALL?'前往走廊':'去 '+stage.floor.zone(i).name
  stage.goRoom(i,point)
}
function setChoice(id,value){
  prefs[id]=value;send('choose',{id,mode:value})
  if(demo)localStorage.setItem('demoChoices',JSON.stringify(prefs))
  if(selection===id&&value!=='in')reset()
  paint()
}
function showRoster(){
  if(tasks.visible)tasks.hide()
  profile.close();hidePeek()
  cancelRename()
  $('overlay').hidden=false;$('query').value='';activeTab=list.some(t=>t.included)?'in':'out'
  roster();$('query').focus()
}
function roster(){
  const field=$('query').value.trim().toLowerCase(),el=$('list'),y=el.scrollTop
  el.replaceChildren()
  const visible=(t,k)=>k==='fired'?prefs[t.id]==='fired':prefs[t.id]!=='fired'&&(k==='all'||(k==='in'?t.included:!t.included))
  for(const btn of $('tabs').children){
    const key=btn.dataset.tab
    btn.textContent={in:'已入驻',out:'未入驻',fired:'已开除',all:'搜索'}[key]+' '+list.filter(t=>visible(t,key)).length
    btn.classList.toggle('selected',key===activeTab)
    btn.onclick=()=>{activeTab=key;el.scrollTop=0;roster()}
  }
  for(const t of list){
    if(!visible(t,activeTab)||field&&!(t.nickname+' '+t.title+' '+t.request+' '+t.project).toLowerCase().includes(field))continue
    const row=make('div','','row'),description=make('div'),name=make(t.included?'button':'div',t.title,'name')
    if(t.nickname){
      const nick=make('strong',t.nickname,'rosterNick')
      name.prepend(nick)
    }
    name.title=(t.nickname?t.nickname+' · ':'')+t.title
    if(t.included){
      if(!demo)name.title='在 Codex 打开会话 · '+name.title
      name.onclick=()=>{
        if(!demo){openThread(t.id);return}
        $('overlay').hidden=true;goSeat(t.id)
      }
    }
    description.append(name,make('small',lampLabel(lampKey(t))+' · '+(t.roomName||t.why)+' · '+age(t.updated)))
    if(t.included&&(t.brief.need||t.brief.now))description.append(make('small',t.brief.need||t.brief.now,t.brief.need?'need':'summary'))
    const action=make('button',t.included?'移出':prefs[t.id]==='fired'?'重新聘用':'加入',t.included?'toggle':'toggle add')
    action.onclick=()=>{setChoice(t.id,t.included?'out':'in');toast(t.included?'已移出，原会话仍在 Codex 中':'已安排工位')}
    row.append(lamp(lampKey(t)),description)
    if(t.included){
      const edit=make('button','改名','renameBtn')
      edit.title='给 '+t.nickname+' 改名'
      edit.onclick=()=>{
        renameId=t.id
        $('renameBox').hidden=false
        $('renameTask').textContent='给 '+t.nickname+' 改名'
        $('renameInput').value=t.nickname
        $('renameError').textContent=''
        $('renameInput').focus();$('renameInput').select()
      }
      row.append(edit)
    }
    row.append(action);el.append(row)
  }
  if(!el.childElementCount)el.append(make('p',field?'没有匹配的会话':'暂时没有会话','empty'))
  el.scrollTop=y
}
let renameId=''
function cancelRename(){
  renameId=''
  $('renameBox').hidden=true
}
$('cancelRename').onclick=cancelRename
$('renameBox').onsubmit=e=>{
  e.preventDefault()
  if(!renameId||composing)return
  const result=list.some(t=>t.id===renameId&&t.included)?directoryBook.rename(renameId,$('renameInput').value):'该员工已离开工作室。'
  if(result){$('renameError').textContent=result;return}
  cancelRename()
  $('query').value='';activeTab='in';paint()
}
$('roster').onclick=showRoster
$('leave').onclick=()=>$('overlay').hidden=true
$('overlay').onpointerdown=e=>{if(e.target===$('overlay'))$('overlay').hidden=true}
$('query').oninput=()=>{if(activeTab!=='fired')activeTab=$('query').value?'all':'in';roster()}
$('auto').onclick=()=>{
  prefs=Object.fromEntries(Object.entries(prefs).filter(([,v])=>v==='fired'));send('auto');if(demo)localStorage.setItem('demoChoices',JSON.stringify(prefs));paint();toast('已恢复自动安排')
}
$('remove').onclick=()=>{
  if(!selection)return
  const id=selection
  setChoice(id,'fired')
  toast('已开除，原 Codex 会话已保留',()=>setChoice(id,'in'))
}
$('back').onclick=reset
$('jump').onclick=()=>openThread(selection)
$('returnPip').onclick=()=>enterRoom(SUITE)
$('home').onclick=reset
$('in').onclick=()=>stage.changeZoom(1.2)
$('out').onclick=()=>stage.changeZoom(1/1.2)
let pausedChat=null,composing=false,compositionEnded=-Infinity
document.addEventListener('compositionstart',()=>{composing=true})
document.addEventListener('compositionend',()=>{composing=false;compositionEnded=performance.now()})
function mini(small,automatic=false,target='',personOnly=false){
  if(stage.mini===small)return
  audio.close();profile.close();hidePeek()
  if(small){
    saveView()
    pausedChat=arrived&&selection?chat.pause():null
    composing=false
    document.body.classList.add('mini')
    stage.setMini()
    paint()
    return
  }
  $('petError').hidden=true
  document.body.classList.remove('mini')
  const saved=pausedChat
  pausedChat=null
  stage.resume()
  const direct=target&&target!=='office'
  if(direct){
    if(tasks.visible)tasks.hide()
    $('overlay').hidden=true
  }
  if(direct&&personOnly){
    watchPerson(target)
  }else if(direct&&(!saved||target!==saved.id)){
    goSeat(target)
  }else{
    paint()
    if(saved&&selection===saved.id&&arrived)chat.resume(saved)
    sound.play('room')
  }
  sky()
}
function shrink(){if(bridge)send('mini');else mini(true)}
$('shrink').onclick=shrink
function visit(id){if(bridge)send('visit',id);else mini(false,false,id,true)}
function launch(target=''){if(bridge)send('expand',target);else mini(false,false,target)}
window.onkeydown=e=>{
  if(stage.mini||e.isComposing||e.keyCode===229)return
  if(!$('audioPopup').hidden&&e.key==='Escape'){audio.close();return}
  if(tasks.visible){
    if(e.key==='Escape'){e.preventDefault();tasks.escape()}
    return
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='b'){e.preventDefault();showBoard();return}
  if(!$('profile').hidden){if(e.key==='Escape')profile.close();return}
  if(e.target.closest?.('textarea,input')&&e.key!=='Escape')return
  if(e.key==='Escape'){
    if(chat.input.cancel())return
    if(!$('overlay').hidden){if(renameId)cancelRename();else $('overlay').hidden=true;return}
    else if($('panel').classList.contains('large'))$('expandChat').click()
    else if(selection||stage.roomFocus!=null||stage.scale!==1||stage.panned.length())reset()
    else if(filter){filter='';paint()}
    else shrink()
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='f'){e.preventDefault();showRoster()}
  if(!$('overlay').hidden)return
  if(e.key==='0')reset()
  if(/^[1-9]$/.test(e.key))select(Number(e.key)-1)
}
window.studio={
  receive(payload){
    if(!loaded){
      const options=payload.workspace||{}
      groups=grouping(options)
      if(options.sound)sound.set(options.sound)
      audio.refresh()
      savedView=payload.viewState
      if(states.includes(savedView?.filter))filter=savedView.filter
    }
    loaded=true;all=payload.threads;issue=payload.error||''
    if(demo)try{for(const t of all)if(t.readKey&&localStorage.getItem('demoRead-'+t.id)===t.readKey)t.unread=false}catch{}
    if(payload.choices)prefs=payload.choices
    if(payload.names)directoryBook.load(payload.names)
    if(payload.seats&&!identities.size)for(const [id,index] of Object.entries(payload.seats)){
      if(Number.isInteger(index)&&index>=0)identities.set(id,index)
    }
    if(payload.appearance)profile.miniSetting(payload.appearance==='pip')
    if(savedView&&filter&&!issue&&!members(all,prefs).some(t=>t.included&&lampKey(t)===filter))filter=''
    paint()
    restoreView()
    document.body.classList.remove('loading')
    readyToSave=!issue
    sound.update(list.filter(t=>t.included),issue)
  },
  mini,showRoster,pressPet:small.press,tapPet:small.tap,history:chat.history,
  receipt(value){
    chat.receive(value)
    if(value.state==='queued')sound.play('sent')
  },
  media:chat.input.media,voice:chat.input.voice,
  get composing(){return composing||performance.now()-compositionEnded<240},
  linkError:()=>toast('链接无法打开，请在原会话查看'),
  failed,
  get state(){return {count:list.length,staff:list.filter(t=>t.included).length,mini:stage.mini,appearance:stage.asPip?'pip':'team',petPage:small.index,petPages:small.count,portrait:!!stage.showingPip,rooms:stage.floor.rooms.length,roomFocus:stage.roomFocus,focus:stage.focus,watching:!!watching,selected:!!selection,entry:stage.entry,ready:loaded,drawCalls:stage.renderer.info.render.calls}}
}
if(demo){
  try{directoryBook.load(JSON.parse(localStorage.getItem('demoNames')))}catch{}
  try{prefs=JSON.parse(localStorage.getItem('demoChoices'))||{}}catch{}
  let seats={}
  try{seats=JSON.parse(localStorage.getItem('demoSeats'))||{}}catch{}
  const settings={}
  for(const key of ['workspace','viewState'])try{settings[key]=JSON.parse(localStorage.getItem('demo-'+key))}catch{}
  window.studio.receive({threads:samples(),seats,...settings})
  window.previewStage=stage
}
if(bridge)send('ready')
