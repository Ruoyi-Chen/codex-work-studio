// 每种音效都是一个短促的单音。频率连续变化，波形两端平滑过渡到零。
const cues={
  // 时长（秒）、起止频率（Hz）、振幅、衰减、摩擦噪声比例、起音时间（秒）
  tap:  [.052,  910, 430, .135, 5, .12, .002],
  door: [.230,  235, 125, .145, 2, .65, .025],
  room: [.116,  355, 540, .125, 3, .14, .007],
  sent: [.126,  460,1100, .130, 3, .04, .005],
  done: [.240,  755, 798, .145, 4, .01, .004],
  help: [.224, 1140, 805, .165, 3, .04, .006]
}
function sample(ctx,name){
  const [duration,from,to,level,decay,noise,attack]=cues[name]
  const hz=ctx.sampleRate,buffer=ctx.createBuffer(1,Math.ceil(hz*duration),hz)
  const wave=buffer.getChannelData(0)
  let seed=13,air=0
  for(let i=0;i<wave.length;i++){
    const t=i/hz,p=i/(wave.length-1)
    const angle=2*Math.PI*t*(from+(to-from)*p/2)
    const tone=Math.sin(angle)+.19*Math.sin(angle*(name==='done'?2.64:2))
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    air+=.2*(seed/2147483648-1-air)
    const envelope=Math.min(1,t/attack,(1-p)*12)*Math.exp(-decay*p)
    wave[i]=level*envelope*((1-noise)*tone+noise*air*2)
  }
  return buffer
}

export function createSound(options={}){
  const host=globalThis.window
  let enabled=true,volume=35,ctx,master,pending,closed=false,previous
  const buffers=new Map(),last=new Map()
  const active=()=>enabled&&volume>0&&!closed
  function set(prefs={}){
    const before=active()?volume:0
    if(typeof prefs.enabled==='boolean')enabled=prefs.enabled
    if(Number.isFinite(prefs.volume))volume=Math.round(Math.min(100,Math.max(0,prefs.volume)))
    if(!active())pending=null
    const after=active()?volume:0
    if(master&&before!==after)master.gain.setTargetAtTime(after/100,ctx.currentTime,.004)
  }
  set(options)

  function flush(){
    if(!pending||!active()||ctx.state!=='running')return
    const {name,at}=pending
    pending=null
    // 切换应用后 WKWebView 可能延迟恢复播放，不补播过期的音效。
    if(performance.now()-at>220)return
    try{
      if(!buffers.has(name))buffers.set(name,sample(ctx,name))
      const source=ctx.createBufferSource()
      source.buffer=buffers.get(name)
      source.connect(master)
      source.start()
    }catch{} // 音频设备断开时仍能操作工作室。
  }
  function wake(){
    if(!active()||ctx?.state==='running')return
    try{
      if(!ctx||ctx.state==='closed'){
        const Audio=host?.AudioContext||host?.webkitAudioContext
        if(!Audio)return
        ctx=new Audio()
        buffers.clear()
        master=ctx.createGain()
        master.gain.value=volume/100
        master.connect(ctx.destination)
        ctx.onstatechange=flush
      }
      if(ctx.state!=='running')ctx.resume().then(flush,()=>{})
    }catch{}
  }
  // 桌宠的点击由原生窗口转发，可能没有 pointerdown，播放时也尝试唤醒。
  const gestures=['pointerdown','keydown']
  for(const event of gestures)host?.addEventListener(event,wake,true)
  function play(name,preview=false){
    if(!active()||name!=='preview'&&!Object.hasOwn(cues,name))return
    const now=performance.now()
    const group=preview?'preview':name==='done'||name==='help'?'notice':name
    const delay=group==='notice'?2000:group==='tap'?75:140
    if(now-(last.get(group)??-Infinity)<delay)return
    last.set(group,now)
    wake()
    if(!ctx)return
    pending={name:name==='preview'?'done':name,at:now}
    flush()
  }
  function update(staff,issue){
    // 只比较刷新前后的完整员工名单。翻页、筛选、已读变化均不提示。
    if(issue){previous=null;return}
    const next=new Map()
    let cue
    for(const {id,status,unread,replyNumber} of staff){
      next.set(id,{status,replyNumber})
      const old=previous?.get(id)
      if(!old)continue
      if(status==='help'&&old.status!=='help')cue='help'
      if(status==='done'&&!cue&&(old.status==='working'||old.status==='help'||
        old.status==='done'&&unread&&replyNumber>old.replyNumber))cue='done'
    }
    previous=next
    if(cue)play(cue)
  }
  function destroy(){
    closed=true
    pending=previous=null
    for(const event of gestures)host?.removeEventListener(event,wake,true)
    if(ctx){ctx.onstatechange=null;ctx.close().catch(()=>{})}
    buffers.clear()
  }
  return {play,update,set,destroy,get enabled(){return enabled},get volume(){return volume}}
}
