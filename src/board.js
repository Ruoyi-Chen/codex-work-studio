import {builtin,terms} from './groups.js'
import {lampKey,lampLabel} from './station.js'
import {icon} from './icons.js'
const $=id=>document.getElementById(id)
const el=(name,text='',cls='')=>{
  const node=document.createElement(name)
  node.textContent=text;node.className=cls
  return node
}

export function board({lamp,age,toast,change,goSeat,goRoom,openThread}){
  const cover=$('boardCover'),editor=$('groupEditor'),jobs=$('jobs')
  let groups,staff=[],rooms=[],category='',status='',editing='',last='',pendingDelete=false
  function hide(){
    cover.hidden=true;editor.hidden=true
    $('boardButton').focus({preventScroll:true})
  }
  function show(key='',signal=''){
    category=key;status=signal
    cover.hidden=false;editor.hidden=true
    $('findJob').value=''
    draw(true)
    $('findJob').focus()
  }
  function edit(id=''){
    editing=id
    const c=groups.categories.find(c=>c.id===id)
    $('editTitle').textContent=c?'编辑分类':'新建分类'
    $('groupName').value=c?.name||''
    $('keywords').value=c?.words||''
    $('groupError').textContent=''
    $('deleteGroup').hidden=!id||builtin(id)
    $('deleteGroup').textContent='删除分类'
    pendingDelete=false
    editor.hidden=false
    $('groupName').focus();$('groupName').select()
  }
  $('groupForm').onsubmit=e=>{
    e.preventDefault()
    if(e.isComposing)return
    const name=$('groupName').value.normalize('NFKC').trim().replace(/\s+/g,' ')
    const words=terms($('keywords').value).join('、')
    const error=$('groupError')
    if(!name||[...name].length>12||!/[\p{Letter}\p{Number}]/u.test(name)||/\p{C}/u.test(name)){
      error.textContent='请填写 1 至 12 个字符的名称，包含文字或数字。';return
    }
    if(groups.categories.some(c=>c.id!==editing&&c.name.toLowerCase()===name.toLowerCase())){
      error.textContent='已有同名分类，请换个名字。';return
    }
    if(editing)Object.assign(groups.categories.find(c=>c.id===editing),{name,words})
    else{
      editing=crypto.randomUUID()
      groups.categories.push({id:editing,name,words})
    }
    editor.hidden=true
    category=editing;status='';$('findJob').value=''
    change();draw(true)
    toast('已保存「'+name+'」')
  }
  $('deleteGroup').onclick=()=>{
    if(!editing||builtin(editing))return
    if(!pendingDelete){
      $('groupError').textContent='这个分类下的任务会重新自动分配。原会话保留。'
      $('deleteGroup').textContent='确认删除';pendingDelete=true;return
    }
    groups.categories=groups.categories.filter(c=>c.id!==editing)
    for(const [id,key] of groups.manual)if(key===editing)groups.manual.delete(id)
    category='';editor.hidden=true;change();draw(true)
  }
  $('cancelGroup').onclick=()=>{editor.hidden=true}
  $('addGroup').onclick=()=>edit()
  $('editGroup').onclick=()=>edit(category)
  $('closeBoard').onclick=hide
  cover.onpointerdown=e=>{if(e.target===cover)hide()}
  $('findJob').oninput=()=>draw(true)
  function row(t){
    const item=el('div','','job'),key=lampKey(t)
    item.dataset.signal=key
    const open=el('button','','jobOpen')
    const head=el('span','','jobHead')
    const {title,now,need}=t.brief
    head.append(lamp(key),el('strong',title))
    if(openThread)head.append(icon('jump'))
    const meta=el('span',lampLabel(key)+' · '+t.nickname+' · '+age(t.updated),'jobMeta')
    open.append(head,meta)
    if(now&&now!==title)open.append(el('span',now,'summary'))
    if(need)open.append(el('span','等你处理　'+need,'need'))
    open.title=[title,need,now,openThread?'在 Codex 打开会话':'点击直达工位'].filter(Boolean).join('\n')
    open.onclick=()=>{
      if(openThread){openThread(t.id);return}
      hide();goSeat(t.id)
    }
    const tools=el('div','','jobTools')
    const move=el('select','','changeRoom')
    move.setAttribute('aria-label','分配工作间 · '+title)
    move.add(new Option('自动分配',''))
    for(const c of groups.categories)move.add(new Option(c.name,c.id))
    move.value=groups.manual.get(t.id)||''
    move.title=move.value?'手动指定，切换到自动分配可恢复关键词规则':'按关键词自动分配，选择分类可固定任务'
    move.onchange=()=>{
      const value=move.value
      if(value)groups.manual.set(t.id,value)
      else groups.manual.delete(t.id)
      move.blur();change()
      toast(value?'已移至「'+groups.categories.find(c=>c.id===value).name+'」':'已恢复自动分配')
    }
    const visit=el('button',t.roomName,'visitRoom')
    visit.prepend(icon('door'))
    visit.title='直达「'+t.roomName+'」'
    visit.onclick=()=>{hide();goRoom(t.roomKey)}
    tools.append(visit,move)
    item.append(open,tools)
    return item
  }
  function draw(reset=false){
    const q=$('findJob').value.toLowerCase().trim(),scroll=reset?0:jobs.scrollTop
    const byGroup=staff.filter(t=>!category||t.group===category)
    $('categoryName').textContent=groups.categories.find(c=>c.id===category)?.name||'全部任务'
    $('editGroup').hidden=!category
    $('categories').replaceChildren(...[{id:'',name:'全部工作间'},...groups.categories].map(c=>{
      const b=el('button')
      b.append(el('span',c.name),el('b',c.id?staff.filter(t=>t.group===c.id).length:staff.length))
      b.title=c.name+(c.id==='general'?' · 默认分类':'')
      b.setAttribute('aria-pressed',category===c.id)
      b.onclick=()=>{category=c.id;draw(true)}
      return b
    }))
    $('statusTabs').replaceChildren(...[['','全部'],['help','等我处理'],['working','进行中'],['unread','未读'],['done','已读']].map(([id,name])=>{
      const b=el('button',name)
      b.dataset.signal=id
      if(id)b.prepend(lamp(id))
      b.append(el('b',id?byGroup.filter(t=>lampKey(t)===id).length:byGroup.length))
      b.setAttribute('aria-pressed',status===id)
      b.onclick=()=>{status=id;draw(true)}
      return b
    }))
    const hits=byGroup.filter(t=>(!status||lampKey(t)===status)&&(!q||[t.brief.title,t.brief.need,t.brief.now,t.nickname,t.title,t.project,t.roomName].join(' ').toLowerCase().includes(q)))
    jobs.replaceChildren(...hits.map(row))
    if(!hits.length)jobs.append(el('p',q?'没有匹配的任务':status==='help'?'暂时没有等你处理的任务':category&&!byGroup.length?'暂无任务。可在「全部工作间」里手动分配。':'暂时没有这类任务','empty'))
    jobs.scrollTop=scroll
  }
  let linkSignature=''
  function sync(tasks,model,plan){
    staff=tasks;groups=model;rooms=plan
    const n=staff.filter(t=>t.status==='help').length
    $('helpCount').hidden=!n;$('helpCount').textContent=n
    $('boardButton').title=(n?n+' 个任务等你处理 · ':'')+'查看任务与分配工作间 (⌘ B)'
    const sign=JSON.stringify(rooms)
    if(sign!==linkSignature){
      linkSignature=sign
      $('roomNav').hidden=rooms.length<2
      $('roomLinks').replaceChildren(...rooms.map(r=>{
        const b=el('button')
        b.append(icon('door'),el('span',r.name),el('b',r.n))
        b.dataset.roomKey=r.key
        b.title='直达「'+r.name+'」 · '+r.n+' 个任务'+(r.help?' · '+r.help+' 个待协助':'')
        if(r.help)b.prepend(lamp('help'))
        b.onclick=()=>goRoom(r.key)
        return b
      }))
    }
    if(cover.hidden)return
    const key=JSON.stringify([model.categories,staff.map(t=>[t.id,t.nickname,t.group,t.roomKey,t.brief,t.updated,lampKey(t),model.manual.get(t.id)])])
    if(last!==key&&!document.activeElement?.matches('.changeRoom')){
      last=key;draw()
    }
  }
  function escape(){
    if(editor.hidden)hide()
    else editor.hidden=true
  }
  return {show,hide,sync,escape,get visible(){return !cover.hidden}}
}

export function audioControls(sound,save){
  const menu=$('audioMenu'),popup=$('audioPopup')
  function refresh(){
    const on=sound.enabled&&sound.volume>0
    $('speaker').replaceChildren(icon(on?'volume':'mute'))
    $('audioToggle').setAttribute('aria-checked',on)
    $('audioToggle').textContent=on?'已开启':'已静音'
    $('gain').value=sound.volume;$('level').textContent=sound.volume+'%'
    $('playDone').disabled=$('playHelp').disabled=!on
    menu.title=on?'音效音量 '+sound.volume+'%':'音效已静音'
  }
  function close(){popup.hidden=true;menu.setAttribute('aria-expanded',false)}
  menu.onclick=()=>{
    if(!popup.hidden)return close()
    popup.hidden=false;menu.setAttribute('aria-expanded',true)
  }
  $('audioToggle').onclick=()=>{
    sound.set({enabled:!sound.enabled||!sound.volume,volume:sound.volume||35})
    refresh();save();sound.play('room')
  }
  $('gain').oninput=e=>{sound.set({enabled:true,volume:+e.target.value});refresh()}
  $('gain').onchange=()=>{save();sound.play('room')}
  $('playDone').onclick=()=>sound.play('done',true)
  $('playHelp').onclick=()=>sound.play('help',true)
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#soundBox'))close()},true)
  document.addEventListener('click',e=>{
    if(e.target.closest('button')&&!e.target.closest('#soundBox,.doorSign,#roomLinks,.visitRoom,.jobOpen,.row .name,#jump,.petRow,#petHome,#sendChat,#mic,#listening,#returnPip,.tag,.activity'))sound.play('tap')
  },true)
  refresh()
  return {close,refresh}
}
