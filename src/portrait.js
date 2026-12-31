import * as T from 'three'
import {pip} from './pip.js'
const $=id=>document.getElementById(id)
const poses=[{angle:.04,mode:'idle'},{angle:-.89,mode:'idle'},{angle:.02,mode:'happy'}]
export function portrait(stage,send,changed){
  let pose=0,target=.04,drag,hero,r,scene,cam,frame,last=0,time=0
  const panel=$('profile'),canvas=$('figure')
  function init(){
    r=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})
    scene=new T.Scene()
    cam=new T.OrthographicCamera(-1.7,1.7,3.19,-.21,.1,100)
    cam.position.set(0,2.3,20);cam.lookAt(0,0,0)
    const main=new T.DirectionalLight(0xfff4e9,2.08)
    main.position.set(-6,17,10)
    const fill=new T.DirectionalLight(0xbbe5ff,.9)
    fill.position.set(5,7,-9)
    scene.add(new T.HemisphereLight(0xfffaff,0xffddcf,1.97),main,fill)
    hero=pip();scene.add(hero.root)
  }
  function paint(ms){
    if(panel.hidden)return
    frame=requestAnimationFrame(paint)
    if(last&&ms-last<30)return
    const dt=last?Math.min(.084,(ms-last)/1000):.034
    last=ms;time+=dt
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    if(canvas.width!==Math.floor(w*Math.min(devicePixelRatio,2))||canvas.height!==Math.floor(h*Math.min(devicePixelRatio,2))){
      r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(w,h,false)
      cam.right=1.69*w/h;cam.left=-cam.right;cam.updateProjectionMatrix()
    }
    const y=hero.root.rotation.y
    hero.root.rotation.y+=Math.atan2(Math.sin(target-y),Math.cos(target-y))*(1-Math.exp(-dt*(drag?26:9)))
    hero.update(time,poses[pose].mode)
    r.render(scene,cam)
  }
  function choose(i){
    pose=i;target=poses[i].angle
    for(const b of $('poses').children)b.setAttribute('aria-pressed',String(Number(b.dataset.pose)===i))
  }
  function miniSetting(enabled){
    stage.miniature(enabled)
    $('miniPortrait').setAttribute('aria-pressed',String(enabled))
  }
  function open(){
    if(stage.mini||!panel.hidden)return
    if(!r)init()
    stage.showingPip=true
    panel.hidden=false;last=0;drag=null;choose(0);hero.root.rotation.y=-.34
    $('miniPortrait').setAttribute('aria-pressed',String(stage.asPip))
    $('profileClose').focus()
    paint(performance.now())
  }
  function close(){
    if(panel.hidden)return
    panel.hidden=true;drag=null;stage.showingPip=false
    cancelAnimationFrame(frame);$('me').focus()
  }
  $('miniPortrait').onclick=()=>{
    miniSetting(!stage.asPip)
    send('miniAppearance',stage.asPip?'pip':'team')
    changed()
  }
  for(const b of $('poses').children)b.onclick=()=>choose(Number(b.dataset.pose))
  canvas.onpointerdown=e=>{
    if(e.button!==0)return
    drag={x:e.clientX,a:target};canvas.setPointerCapture(e.pointerId)
  }
  canvas.onpointermove=e=>{
    if(!drag)return
    target=drag.a+(e.clientX-drag.x)*.016
    if(Math.abs(e.clientX-drag.x)>5)for(const b of $('poses').children)b.setAttribute('aria-pressed','false')
  }
  canvas.onpointerup=canvas.onpointercancel=()=>{drag=null}
  canvas.onkeydown=e=>{
    if(e.key==='ArrowRight')choose((pose+1)%3)
    if(e.key==='ArrowLeft')choose((pose+2)%3)
  }
  $('me').onclick=open;$('profileClose').onclick=close
  panel.onpointerdown=e=>{if(e.target===panel)close()}
  return {open,close,miniSetting}
}
