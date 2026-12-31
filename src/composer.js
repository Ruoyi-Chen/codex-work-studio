const $=id=>document.getElementById(id)
const el=(type,c='',value='')=>{
  const e=document.createElement(type);e.className=c;e.textContent=value;return e
}
const effortName={minimal:'最低',low:'低',medium:'中',high:'高',xhigh:'极高',ultra:'超高',none:'关闭'}
export function composer({send,demo,refresh,getID}){
  const field=$('draft'),attach=$('addFile'),mic=$('mic'),lang=$('voiceLang'),strip=$('attached')
  const files=new Map()
  let voice=null,clock=0,started=0,loading=0,action=0
  const meter=Array.from({length:22},()=>el('i'))
  $('wave').append(...meter)
  const picked=()=>files.get(getID())||[]
  function notice(text){
    $('inputNotice').hidden=!text
    $('inputNotice').textContent=text
  }
  function showFiles(){
    const data=picked()
    strip.replaceChildren()
    strip.hidden=!data.length
    for(const f of data){
      const chip=el('div','fileChip')
      chip.title=f.kind==='file'?'按本机路径引用 '+f.name:f.name
      if(f.preview?.startsWith('data:image/png;base64,')){
        const img=el('img');img.src=f.preview;img.alt=f.name;chip.append(img)
      }
      const label=el('span','',f.name)
      const del=el('button','','×')
      del.title='移除 '+f.name
      del.setAttribute('aria-label',del.title)
      del.onclick=()=>{
        const id=getID()
        files.set(id,data.filter(item=>item.token!==f.token))
        send('dropFile',{id,token:f.token});showFiles();refresh();notice('');field.focus()
      }
      chip.append(label,del);strip.append(chip)
    }
    attach.disabled=demo||!!voice||data.length>=8
  }
  attach.onclick=()=>{notice('');send('pickFiles',getID())}
  function media(result){
    if(result.id!==getID()||!getID())return
    if(result.paste)loading=Math.max(0,loading-1)
    files.set(result.id,[...picked(),...result.items])
    showFiles();refresh();notice(result.error||'');field.focus()
  }
  function imageFiles(images){
    const id=getID(),version=action
    if(!id||demo||voice)return
    notice('')
    for(const file of images){
      if(!/^image\/(png|jpeg|gif|webp)$/.test(file.type)){
        notice('普通文件请点 ＋ 添加本机引用。');continue
      }
      if(file.size>12*1024*1024){notice('图片超过 12 MB。');continue}
      if(loading+picked().length>=8){notice('每条消息最多添加 8 个附件。');break}
      const reader=new FileReader()
      loading++;refresh()
      reader.onloadend=()=>{
        if(version!==action||id!==getID())return
        if(reader.result)send('pasteImage',{id,data:reader.result,name:file.name})
        else{loading--;notice('读取图片失败。')}
        refresh()
      }
      reader.readAsDataURL(file)
    }
  }
  field.addEventListener('paste',e=>{
    if(e.clipboardData?.files.length){e.preventDefault();imageFiles(e.clipboardData.files)}
  })
  $('typing').ondragover=e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();$('typing').classList.add('over')}}
  $('typing').ondragleave=()=>$('typing').classList.remove('over')
  $('typing').ondrop=e=>{
    $('typing').classList.remove('over')
    if(e.dataTransfer.files.length){e.preventDefault();imageFiles(e.dataTransfer.files)}
  }
  function take(){
    const out=picked()
    files.delete(getID());showFiles();return out
  }
  function restore(id,items){
    if(items?.length&&!files.get(id)?.length)files.set(id,items)
    if(id===getID())showFiles()
  }
  const changeVoice=op=>{
    if(voice)send('voice',{op,id:voice.id,token:voice.token,language:lang.value})
  }
  function tick(){
    const elapsed=Math.max(0,Math.floor((performance.now()-started)/1000))
    $('duration').textContent=Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0')
  }
  function finish(undo,focus=true){
    if(!voice)return
    const {original,start,end,text}=voice
    clearInterval(clock)
    if(undo||!text){
      field.value=original;field.setSelectionRange(start,end)
    }
    voice=null
    $('listening').hidden=true
    $('inputTools').hidden=false
    field.readOnly=false
    showFiles();refresh()
    if(focus)field.focus({preventScroll:true})
  }
  function cancel(restoreText=true,focus=true){
    if(!voice)return false
    changeVoice('cancel')
    finish(restoreText,focus)
    return true
  }
  function start(){
    const id=getID()
    if(demo||!id||voice||loading)return
    notice('')
    voice={id,token:crypto.randomUUID(),original:field.value,start:field.selectionStart,end:field.selectionEnd,text:''}
    field.readOnly=true
    $('inputTools').hidden=true;$('listening').hidden=false
    $('voiceText').textContent='等待授权…';$('confirmVoice').disabled=true
    $('duration').textContent='0:00'
    for(const bar of meter)bar.style.height='3px'
    refresh();changeVoice('start')
  }
  function confirm(){
    if(!voice||$('confirmVoice').disabled)return
    $('confirmVoice').disabled=true
    $('voiceText').textContent='转写中…'
    clearInterval(clock);changeVoice('stop')
  }
  mic.onclick=start
  $('cancelVoice').onclick=()=>cancel()
  $('confirmVoice').onclick=confirm
  function receive(data){
    if(!voice||data.token!==voice.token||data.id!==voice.id||data.id!==getID())return
    const {state,text}=data
    if(state==='meter'){
      const level=Math.max(0,Math.min(data.level||0,1))
      meter.forEach((bar,i)=>{bar.style.height=i===meter.length-1?3+21*level+'px':meter[i+1].style.height})
      return
    }
    if(state==='recording'){
      $('voiceText').textContent='听写中'
      $('confirmVoice').disabled=false
      started=performance.now();clearInterval(clock);clock=setInterval(tick,230)
    }
    if(state==='finishing'){
      $('voiceText').textContent='转写中…'
      $('confirmVoice').disabled=true
    }
    if(text){
      const {original,start,end}=voice
      const max=field.maxLength-original.length+(end-start)
      voice.text=text.slice(0,max)
      if(text.length>max)notice('已达到字数上限，请分段发送。')
      field.value=original.slice(0,start)+voice.text+original.slice(end)
      field.setSelectionRange(start+voice.text.length,start+voice.text.length)
      field.scrollTop=field.scrollHeight
      refresh()
    }
    if(state==='done'||state==='error'){
      finish(false)
      if(data.error)notice(data.error)
    }
  }
  function display(t){
    const model=(t.model||'').replace(/^gpt-/i,'GPT-')
    const parts=[model||'跟随原会话',effortName[t.effort]||t.effort].filter(Boolean)
    $('currentModel').textContent=parts.join(' · ')
    $('currentModel').title='在原会话中调整模型和推理强度'
    $('currentModel').disabled=demo
    mic.disabled=demo;lang.disabled=demo
    showFiles()
  }
  function pause(){
    cancel(false,false);notice('')
    action++;loading=0
  }
  $('currentModel').onclick=()=>$('jump').click()
  return {media,voice:receive,take,restore,display,pause,cancel,
    get blocked(){return !!voice||loading>0},get count(){return picked().length}}
}
