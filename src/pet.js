import * as T from 'three'
import {person} from './people.js'
import {deskAction} from './actions.js'
import {builders,shadow,statuses,lampKey,lampLabel} from './station.js'
import {brief} from './brief.js'

const $=id=>document.getElementById(id)
const text=(tag,name,s='')=>{
  const e=document.createElement(tag);e.className=name;e.textContent=s;return e
}

// 尾页也尽量有多位员工，桌宠下沿和翻页按钮始终留在原位。
export function slices(staff){
  const n=staff.length,pages=Math.max(1,Math.ceil(n/4)),size=Math.floor(n/pages),extra=n%pages
  return Array.from({length:pages},(_,i)=>{
    const start=i*size+Math.min(i,extra)
    return staff.slice(start,start+size+Number(i<extra))
  })
}
export function petList({stage,send,launch,visit=launch,openThread,age,lamp}){
  let groups=[[]],index=0,layout='',pinned='',issue='',ready=false
  const rows=$('petRows'),container=$('pet'),pages=$('petPages')
  function paint(){
    const staff=groups[index]
    const solo=stage.asPip
    const n=solo?0:Math.max(1,staff.length)
    const cards=staff.map(t=>({t,...(t.brief||brief(t))}))
    const signature=JSON.stringify([n,index,groups.length,issue,ready,...cards.map(({t,title,now,need})=>[t.id,t.nickname,t.roomName,title,now,need,lampKey(t),t.avatar,t.steps?.length,t.steps?.filter(s=>s.status==='completed').length,age(t.updated),t.id===pinned])])
    if(layout===signature)return
    layout=signature
    if(!solo)stage.team(staff)
    send('petRows',n)
    container.classList.toggle('solo',solo)
    rows.replaceChildren()
    if(!solo && !staff.length){
      const e=text('button','petRow emptyPet')
      e.title='进入工作室'
      const tag=text('span','petTag')
      tag.append(text('strong','petTitle',issue?'正在重连':ready?'暂无任务':'正在同步'),text('small','petStatus','进入工作室'))
      e.append(tag)
      e.onclick=()=>launch('office')
      rows.append(e)
    }
    if(!solo)for(const {t,title,now,need} of cards){
      const key=lampKey(t),status=statuses[key]
      const row=text('div','petRow '+key)
      row.dataset.id=t.id
      row.setAttribute('role','group')
      const meta=[t.nickname,t.roomName,lampLabel(key)].filter(Boolean).join(' · ')
      row.title=[meta,title,need,now!==title&&now].filter(Boolean).join('\n')
      row.setAttribute('aria-label',row.title)
      const avatar=text('button','petAvatar')
      avatar.title='查看 '+t.nickname+' 的工作间动画\n'+title
      avatar.setAttribute('aria-label',avatar.title)
      avatar.onclick=()=>visit(t.id)
      const tag=text('button','petTag')
      tag.title=(openThread?'在 Codex 打开原会话':'查看演示任务')+'\n'+row.title
      tag.setAttribute('aria-label',tag.title)
      tag.onclick=()=>openThread?openThread(t.id):launch(t.id)
      const state=text('span','petStatus')
      const steps=t.steps||[],done=steps.filter(s=>s.status==='completed').length
      const caption=t.id===pinned?(openThread?'原会话 ↗':'继续对话'):steps.length&&t.status==='working'?done+' / '+steps.length:
        t.status==='done'?age(t.updated).replace(/ /g,''):t.status==='help'?'查看':''
      state.append(text('strong','petName',t.nickname))
      if(t.roomName)state.append(text('span','petRoom',t.roomName))
      state.append(lamp(key),text('b','',status.text))
      if(caption)state.append(text('span',t.id===pinned?'continuing':'',caption))
      else if(t.status==='working'){
        const running=text('i','petDots')
        running.append(...[1,2,3].map(()=>text('i','')))
        state.append(running)
      }
      tag.append(state,text('span','petTitle',title))
      const summary=need||now
      if(summary&&summary!==title){
        tag.classList.add('withBrief')
        tag.append(text('span','petBrief',summary))
      }
      row.append(avatar,tag)
      rows.append(row)
    }
    $('petPage').textContent=(index+1)+' / '+groups.length
    pages.hidden=groups.length<2
    $('petHome').title='进入工作室 · 拖动桌宠换位置 · 右键打开菜单'
  }
  function update(staff,paused,error,loaded){
    const prevRoot=groups[0][0],follow=paused&&groups[index]?.some(t=>t.id===paused)
    groups=slices(staff)
    issue=error;ready=loaded
    if(paused&&(paused!==pinned||follow))index=Math.max(0,groups.findIndex(g=>g.some(t=>t.id===paused)))
    else if(!paused&&staff[0]?.status==='help'&&staff[0].id!==prevRoot?.id)index=0
    pinned=paused
    index=Math.min(index,groups.length-1)
    paint()
  }
  function turn(delta){
    if(groups.length<2)return
    index=(index+groups.length+delta)%groups.length
    paint()
  }
  $('petPrev').onclick=()=>turn(-1)
  $('petNext').onclick=()=>turn(1)
  $('petHome').onclick=()=>launch('office')
  container.onclick=e=>{
    if((stage.asPip&&!e.target.closest('button'))||(!openThread&&e.target===container))launch('')
  }
  let scroll=0,last=0
  container.onwheel=e=>{
    e.preventDefault()
    if(performance.now()-last<460)return
    scroll+=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY
    if(Math.abs(scroll)>22){turn(Math.sign(scroll));scroll=0;last=performance.now()}
  }
  // Pin the target on mouse-down. A status refresh can reorder the rows before
  // mouse-up. Dragging never dispatches a tap, and the next press replaces it.
  let pressed
  function target(x,y){
    if(!stage.mini||x<0||y<0||x>=innerWidth||y>=innerHeight)return null
    if(stage.asPip)return ()=>launch('')
    const button=document.elementFromPoint(x,y)?.closest('#pet button')
    return button?()=>button.click():null
  }
  function press(x,y){pressed=target(x,y)}
  function tap(x,y){
    const action=pressed===undefined?target(x,y):pressed
    pressed=undefined
    if(stage.mini)action?.()
  }
  return {update,press,tap,paint,get index(){return index},get count(){return groups.length}}
}

// 桌面工位用短桌和侧屏，给敲键盘的双手留出空间。
function littleDesk(i){
  const root=new T.Group(),[b,finish]=builders(root)
  const wood=0xffc273, edge=0xad5333, cream=0xfffae8,navy=0x203549
  const colors=[0x29948a,0xe57945,0x926ebd,0x79a54c,0x3f86ca,0xcf7369]
  b(-.24,1.13,-.32,1.05,1.09,.32,navy)
  b(-.24,1.15,-.31,1,1,.4,colors[i])
  b(0,.702,1.18,2.98,.53,1.32,edge)
  b(0,.702,1.24,2.88,.54,1.31,wood)
  b(0,1.003,1.19,3.22,.15,1.53,0x985434)
  b(0,1.076,1.19,3.24,.12,1.55,0xffd88e)
  b(-.29,1.14,1.1,1.66,.038,.8,colors[i])
  b(-.3,1.162,1.095,1.22,.034,.48,navy)
  for(let row=0;row<3;row++)for(let j=0;j<8;j++){
    b(-.83+.15*j,1.187,.952+row*.14,.122,.048,.115,j===0&&row===0?0xfe8467:cream)
  }
  b(.93,1.173,1.48,.5,.1,.32,navy)
  b(.93,1.411,1.48,.167,.54,.14,navy)
  b(.92,1.745,1.55,1.13,.81,.18,navy)
  b(.92,1.75,1.651,.96,.631,.045,0x123048)
  b(.93,.72,1.906,.76,.41,.062,cream)
  b(.93,.82,1.95,.3,.076,.026,navy)
  b(-1.205,1.28,1.53,.33,.29,.33,0xf48857)
  b(-1.205,1.41,1.53,.39,.08,.39,0xffb072)
  b(-1.205,1.61,1.53,.15,.39,.15,0x4e993e)
  b(-1.34,1.58,1.53,.16,.15,.16,0x90c141)
  b(-1.08,1.72,1.53,.14,.14,.16,0xa0d949)
  finish()
  shadow(root,0,.36,1.14,4.05,2.46,.48)
  const mat=new T.MeshBasicMaterial({color:0xffde48})
  const led=new T.Mesh(new T.BoxGeometry(.21,.21,.13),mat)
  led.position.set(1.37,2.176,1.52);root.add(led)
  for(let j=0;j<3;j++){
    const w=[.65,.39,.54][j]
    const bar=new T.Mesh(new T.BoxGeometry(w,.082,.02),mat)
    bar.position.set(.57+w/2,1.923-j*.164,1.699);root.add(bar)
  }
  return {root,mat,led}
}

export class PetStage {
  constructor(scene,pip){
    this.root=new T.Group()
    scene.add(this.root)
    this.workers=new Map()
    this.getWorker=k=>{
      if(this.workers.has(k))return this.workers.get(k)
      const body=k===12?pip:person(k)
      const {root,mat,led}=littleDesk(k%6)
      body.root.position.set(-.33,0,0)
      body.root.traverse(m=>{if(m.name==='leg')m.visible=false})
      root.add(body.root);this.root.add(root)
      const item={root,body,mat,led}
      this.workers.set(k,item)
      return item
    }
    this.rows=[]
    this.right=new T.Vector3()
    this.up=new T.Vector3()
    this.set([])
  }
  set(staff){
    this.workers.forEach(s=>s.root.visible=false)
    const free=new Set(Array.from({length:12},(_,i)=>i))
    this.rows=(staff.length?staff:[{avatar:12,status:'idle'}]).map(t=>{
      const i=t.avatar===12?12:free.has(t.avatar)?t.avatar:free.values().next().value
      free.delete(i)
      const slot=this.getWorker(i)
      slot.root.visible=true
      slot.mat.color.set(statuses[lampKey(t)]?.lit||0x89a2bc)
      return {slot,state:t.status,seed:i}
    })
  }
  render(camera,w,h,time){
    const size=Math.min(1,w/244,h/(this.rows.length*70+42))
    const px=21.05*size
    camera.position.set(4.3,11.2,27).add(new T.Vector3(0,1.565,.87))
    camera.lookAt(0,1.565,.87)
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    for(let i=0;i<this.rows.length;i++){
      const {slot,state,seed}=this.rows[i]
      const cy=h-(42+(this.rows.length-i-.5)*70)*size,cx=41*size
      slot.root.position.copy(this.right).multiplyScalar((cx-w/2)/px).addScaledVector(this.up,(h/2-cy)/px)
      slot.body.update(time,state,0,deskAction(time,seed,state))
      slot.led.visible=state!=='help'||Math.sin(time*7)>-.25
    }
    return px
  }
}
