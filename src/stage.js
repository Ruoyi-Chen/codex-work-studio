import {pip} from './pip.js'
import {PetStage} from './pet.js'
import * as T from 'three'
import {person} from './people.js'
import {makeRoom} from './room.js'
import {makeSuite,corridor} from './suite.js'
import {desk,miniBase,indicator,shadow} from './station.js'
import {dimensions,distance,layout,SUITE,HALL} from './path.js'
import {createLife} from './life.js'
import {icon} from './icons.js'
const clip=(n,l=0,h=1)=>Math.max(l,Math.min(h,n))
const smooth=n=>(n=clip(n),n*n*(3-2*n))
const lerp=(a,b,t)=>a+(b-a)*t
const ease=(d,k)=>1-Math.exp(-d*k)
const {rear,front,entrance}=dimensions
const vec=(x,y,z)=>new T.Vector3(x,y,z)
const hitBox=(x,y,z,w,h,d)=>new T.Box3(vec(x-w/2,y-h/2,z-d/2),vec(x+w/2,y+h/2,z+d/2))
const $=id=>document.getElementById(id)
const roomPoint=r=>r.nav.onFloor(r.i===SUITE?{x:0,z:rear+4.9}:r.i===HALL?{x:0,z:rear-1.07}:{x:r.cx-r.side*5.73,z:r.cz+.67})

export class Stage{
  constructor(canvas,labels,onSelect,onGround,onArrive,onRoom,onPerson=onSelect) {
    this.labels=labels;this.onArrive=onArrive;this.onRoom=onRoom
    this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
    const r=this.renderer
    r.shadowMap.enabled=true;r.shadowMap.type=T.PCFSoftShadowMap
    const scene=this.scene=new T.Scene()
    this.cam=new T.OrthographicCamera(-10,10,8,-8,.01,600)
    this.right=new T.Vector3();this.up=new T.Vector3()
    const sky=new T.HemisphereLight(0xfffaff,0xffd5c1,1.94);scene.add(sky)
    const sun=new T.DirectionalLight(0xfff2db,2.1)
    sun.position.set(-14,36,20);sun.castShadow=true
    Object.assign(sun.shadow.camera,{left:-29,right:29,top:26,bottom:-26,near:.5,far:100})
    sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.029;sun.shadow.bias=-.00017
    this.sun=sun;scene.add(sun,sun.target)
    const fill=new T.DirectionalLight(0xd5f0ff,.51)
    fill.position.set(7,8,-8);scene.add(fill)
    this.office=new T.Group();scene.add(this.office)
    this.rooms=[];this.seats=[];this.suite=makeSuite();this.office.add(this.suite.root)
    this.boss=pip();this.office.add(this.boss.root)
    this.shadow=shadow(this.office,0,.126,0,1.95,1.47,.4)
    this.marker=indicator(this.office)
    this.suite.doorButton=this.doorButton(SUITE,'Pip 的办公室')
    this.suite.box=hitBox(0,2.01,rear,3.62,4.26,.81)
    this.width=0;this.height=0;this.px=25
    this.paintPlan(0)
    this.miniPip=pip({sitting:true});this.asPip=false
    this.teamScene=new PetStage(scene,pip({sitting:true}))
    const small=this.pet={root:new T.Group(),body:this.miniPip,table:desk(0)}
    small.body.root.position.x=-.53;small.root.add(small.body.root,small.table.root,miniBase());scene.add(small.root)
    this.clock=0;this.mini=false;this.hover=-1
    this.aim=vec(0,1.95,14);this.panned=new T.Vector3()
    this.cast=new T.Raycaster();this.ground=new T.Plane(vec(0,1,0),0)
    this.act=(e,click)=>{
      if(this.mini)return
      const hit=this.hit(e.clientX,e.clientY)
      if(click){
        if(hit.door!=null)this.useDoor(hit.door)
        else if(hit.person)onPerson(hit.idx)
        else if(hit.idx>=0)onSelect(hit.idx)
        else if(hit.floor)onGround(hit.floor)
      }
      this.hover=hit.idx
      this.overDoor=hit.door
      canvas.style.cursor=hit.idx>=0||hit.door!=null?'pointer':hit.floor?'crosshair':'grab'
    }
    let drag
    canvas.onpointerdown=e=>{
      if(e.button!==0||this.mini)return
      drag={x:e.clientX,y:e.clientY,start:this.panned.clone(),moved:false}
      canvas.setPointerCapture(e.pointerId)
    }
    canvas.onpointermove=e=>{
      if(!drag)return this.act(e,false)
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y
      if(Math.hypot(dx,dy)>4)drag.moved=true
      if(drag.moved){
        canvas.style.cursor='grabbing'
        this.panned.copy(drag.start).addScaledVector(this.right,-dx/this.px).addScaledVector(this.up,dy/this.px)
        this.limitPan()
      }
    }
    canvas.onpointerup=e=>{
      if(drag&&!drag.moved)this.act(e,true)
      drag=null
    }
    canvas.onpointerleave=()=>{this.hover=-1;this.overDoor=null};canvas.onpointercancel=()=>{drag=null}
    canvas.addEventListener('wheel',e=>{
      if(this.mini)return
      e.preventDefault()
      this.changeZoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)),e.clientX,e.clientY)
    },{passive:false})
    this.enter()
    this.raf=()=>requestAnimationFrame(ms=>{
      const frame=this.mini?1000/14:1000/36
      if(!document.hidden&&!this.showingPip&&(!this.last||ms-this.last>=frame-2)){
        this.tick(Math.min(.085,this.last?(ms-this.last)/1e3:.016))
        this.last=ms
      }
      this.raf()
    })
    this.raf()
  }
  doorButton(i,name){
    const el=document.createElement('button')
    el.className='doorSign'+(i===SUITE?' suiteSign':i%2?' lilacSign':'')
    el.dataset.room=i;el.title='走进'+name
    const title=document.createElement('span');title.textContent=name
    el.append(icon(i===SUITE?'pip':'door'),title)
    el.onclick=()=>this.useDoor(i)
    $('doors').append(el)
    return el
  }
  useDoor(i){
    const at=this.floor.locate(this.boss.root.position)
    if(at?.i===i&&this.entry>1.3 && this.roomFocus===i){
      this.onRoom(HALL,this.floor.zone(i).outside)
    }else this.onRoom(i)
  }
  paintPlan(n,groups){
    const signature=JSON.stringify([n,groups?.map(({key,name,n})=>[key,name,n])])
    if(this.layoutKey===signature)return false
    this.layoutKey=signature
    const old=this.floor,floor=this.floor=layout(n,groups)
    if(old?.low!==floor.low){
      this.corridor?.dispose()
      this.corridor=corridor(floor.low);this.office.add(this.corridor.root)
    }
    for(const room of floor.rooms){
      const {i,side,cx,cz,door}=room
      if(!this.rooms[i]){
        const model=makeRoom(side)
        model.root.position.set(cx,0,cz)
        this.office.add(model.root)
        model.doorButton=this.doorButton(i,room.name)
        model.box=hitBox(door.x+side*.14,2.09,door.z,1.66,4.18,3.05)
        this.rooms.push(model)
      }
    }
    this.rooms.forEach((room,i)=>{
      room.root.visible=i<floor.rooms.length
      room.doorButton.hidden=!room.root.visible
      if(room.root.visible){
        const {key,name}=floor.rooms[i],button=room.doorButton
        button.dataset.roomKey=key
        button.title='走进'+name
        button.lastElementChild.textContent=name
      }
    })
    floor.seats.forEach(({i,x,z,room})=>{
      let s=this.seats[i]
      if(!s){
        const table=desk(i%6),root=new T.Group()
        root.add(table.root);this.office.add(root)
        s={table,root,i,bodies:new Map()}
        this.seats.push(s)
      }
      Object.assign(s,{x,z,room})
      s.root.position.set(x,0,z)
      // 粗选包含椅子、桌面和整块显示器。第二个包围盒由 life 跟随员工的实际位置更新。
      s.boxes=[hitBox(x,1.33,z+.66,4.56,2.68,3.37),hitBox(x-.53,1.4,z,1.72,2.8,1.38)]
      s.life=null
    })
    return true
  }
  hit(x,y){
    this.cast.setFromCamera({x:x/this.width*2-1,y:1-y/this.height*2},this.cam)
    const ray=this.cast.ray,pt=new T.Vector3()
    let idx=-1,door=null,best=Infinity,person=false
    for(const data of [this.floor.suite,...this.floor.rooms]){
      const m=data.i===SUITE?this.suite:this.rooms[data.i]
      if(ray.intersectBox(m.box,pt)){
        const d=ray.origin.distanceTo(pt)
        if(d<best){best=d;door=data.i}
      }
    }
    // 在候选模型中只取最前方的实体表面，避免点到人物时被桌面包围盒拦截。
    // 阴影、灯晕及动作切换时隐藏的道具不接收点击。
    const bounds=new T.Box3(),hits=[]
    const pick=(root,i,isPerson)=>{
      root.traverseVisible(node=>{
        if(!node.isMesh||node.material.transparent)return
        node.raycast(this.cast,hits)
      })
      for(const h of hits){
        if(h.distance>=best)continue
        best=h.distance;idx=i;person=isPerson;door=null
      }
      hits.length=0
    }
    for(const seat of this.seats){
      if(!seat.data)continue
      if(ray.intersectsBox(seat.boxes[0]))pick(seat.table.root,seat.i,false)
      if(ray.intersectsBox(bounds.copy(seat.boxes[1]).expandByScalar(1.2)))pick(seat.body.root,seat.i,true)
    }
    if(idx>=0)pick(this.boss.root,-1,false)
    const point=ray.intersectPlane(this.ground,new T.Vector3())
    return {idx,person,door,floor:point&&this.floor.target(point)}
  }
  enter(){
    this.mini=false;this.reset()
    this.boss.root.position.set(-11.38,0,entrance);this.boss.root.rotation.y=Math.PI/2
    this.entry=0;this.walk=[];this.arrivedAt=0;this.pending=null;this.angle=Math.PI/2;this.marker.visible=false
    this.hover=-1;this.width=0;this.aim.set(-7,1.68,entrance);this.zoom=1;this.last=0
    this.suite.update(0,0)
  }
  setMini(){this.mini=true;this.width=0;this.renderer.shadowMap.enabled=false}
  resume(){this.mini=false;this.width=0;this.last=0;this.hover=-1;this.overDoor=null}
  // 用门牌的稳定标识和房内坐标记录位置。改名、排序或换到另一侧后仍能找回原房间。
  snapshot(){
    const p=this.boss.root.position,r=this.floor.locate(p)||this.floor.suite
    return {v:1,room:r.key,x:p.x-r.cx,z:p.z-r.cz,angle:this.angle,
      view:this.floor.zone(this.roomFocus)?.key??null,close:this.focus>=0,
      scale:this.scale,pan:this.panned.toArray()}
  }
  place(p,angle=.168){
    this.reset()
    this.entry=Math.max(this.entry,3)
    this.boss.root.position.set(p.x,0,p.z)
    this.boss.root.rotation.y=this.angle=angle
    this.arrivedAt=this.clock
    this.hover=-1;this.overDoor=null
    this.snapCamera=true;this.reframe=true
  }
  restore(saved,focusIndex=-1){
    if(saved?.v!==1||!Array.isArray(saved.pan)||saved.pan.length!==3||
      ![saved.x,saved.z,saved.angle,saved.scale,...saved.pan].every(Number.isFinite))return false
    const seat=this.floor.seats[focusIndex],room=this.floor.byKey(saved.room)
    const view=this.floor.byKey(saved.view)||(saved.close?room:null)
    const p=seat?seat.visit:view&&room!==view?roomPoint(view):
      room?room.nav.onFloor({x:room.cx+saved.x,z:room.cz+saved.z}):roomPoint(this.floor.suite)
    this.place(p,seat?-.46:saved.angle)
    if(seat)this.focus=seat.i
    else if(view){
      this.roomFocus=view.i
      this.finish()
    }
    if((room||seat)&&!!saved.close===!!seat){
      this.scale=clip(saved.scale,seat?.75:.68,seat?1.5:4.5)
      this.panned.fromArray(saved.pan);this.limitPan()
    }
    return true
  }
  jumpRoom(i){
    const r=this.floor.zone(i)
    if(!r)return false
    this.place(roomPoint(r))
    this.roomFocus=i
    this.finish()
    return true
  }
  showPerson(i){
    const seat=this.floor.seats[i]
    if(!seat)return false
    // 保持房间视角。不开聊天面板，也不把正在休息的员工强制召回座位。
    this.place(seat.visit,-.46)
    this.roomFocus=seat.room
    return true
  }
  jumpSeat(i){
    const seat=this.floor.seats[i]
    if(!seat)return false
    this.place(seat.visit,-.46)
    this.focus=this.movingTo=i
    this.finish()
    return true
  }
  setData(list,top,groups){
    const saved=this.snapshot(),dest=this.pending?.idx??this.movingTo
    const follow=i=>i>=0?list.findIndex(t=>t.id===this.seats[i]?.data?.id):-1
    const focused=follow(this.focus),target=follow(dest)
    const changed=this.paintPlan(list.length,groups)
    const staff=list.map(t=>[t.id,t.status,t.unread,t.avatar,t.steps?.length,t.steps?.filter(s=>s.status==='completed').length].join('|'))
    this.seats.forEach((s,i)=>{
      const previous=s.data
      s.data=list[i];s.root.visible=!!s.data
      if(!s.data){s.life=null;s.signature=null;return}
      if(previous?.id!==s.data.id||previous?.avatar!==s.data.avatar||!s.life){
        if(s.body)s.body.root.removeFromParent()
        const k=s.data.avatar
        if(!s.bodies.has(k))s.bodies.set(k,person(k))
        s.body=s.bodies.get(k);s.root.add(s.body.root)
        s.life=createLife(s,this.floor,this.clock)
      }
      if(staff[i]!==s.signature){s.signature=staff[i];s.table.set(s.data)}
    })
    this.pet.data=top;this.pet.table.set(top)
    // 即便人数相同，换房也可能令工位编号改变。跟随原会话，避免误开新房客。
    if(changed&&this.entry>=1.26||focused!==this.focus)this.restore(saved,focused)
    if(dest>=0&&(changed||dest!==target)){
      if(target>=0)this.go(target)
      else this.reset()
    }else if(changed&&this.entry<1.26&&saved.view!=null){
      const r=this.floor.byKey(saved.view)
      if(r)this.goRoom(r.i)
      else this.reset()
    }
  }
  miniature(value){this.asPip=!!value}
  team(staff){this.teamScene.set(staff)}
  reset(){
    this.focus=-1;this.roomFocus=null;this.scale=1;this.panned.setScalar(0)
    this.movingTo=-1;this.pending=null
    if(this.walk){this.walk=[];this.marker.visible=false}
  }
  limitPan(){this.panned.clampLength(0,this.focus>=0?5:Math.max(21,(front-this.floor.low)*.89))}
  changeZoom(factor,x=this.width*.5,y=this.height*.5){
    const old=this.scale
    this.scale=clip(this.scale*factor,this.focus>=0?.75:.68,this.focus>=0?1.5:4.5)
    const diff=(1-old/this.scale)/this.px
    if(this.focus<0){
      this.panned.addScaledVector(this.right,(x-this.width*.5)*diff).addScaledVector(this.up,(this.height*.5-y)*diff)
      this.limitPan()
    }
  }
  go(idx,point){
    const seat=this.floor.seats[idx]
    const p=seat?{...seat.visit,room:seat.room}:point
    if(!p)return
    this.pending={idx,p}
    if(this.entry>=1.26)this.plan()
  }
  goRoom(i,point){
    const r=this.floor.zone(i)
    if(!r)return
    this.roomFocus=i
    const target=point||roomPoint(r)
    this.go(-1,{...target,room:i})
  }
  plan(){
    if(!this.pending)return
    const {p,idx}=this.pending
    this.walk=this.floor.directions(this.boss.root.position,p)
    this.marker.visible=true;this.marker.position.set(p.x,.101,p.z)
    this.movingTo=idx;this.pending=null
    if(!this.walk.length)this.finish()
  }
  finish(){
    this.marker.visible=false
    this.arrivedAt=this.clock
    this.angle=this.movingTo>=0?-.46:.168
    if(this.movingTo>=0)this.onArrive(this.movingTo)
    else if(this.roomFocus!=null)$('tips').textContent=this.floor.zone(this.roomFocus).name+' · 点全景查看所有房间'
    this.movingTo=-1
  }
  move(dt){
    const b=this.boss.root,bp=b.position,prev=this.entry
    const startX=bp.x,startZ=bp.z
    this.entry+=dt
    const t=this.entry
    let walking=false
    if(prev<1.26){
      const f=smooth((t-.44)/.82)
      bp.x=lerp(-11.38,-8.76,f);walking=f>0
      if(t>=1.26){
        if(!this.pending)this.pending={idx:-1,p:{x:-3.09,z:16.15,room:SUITE}}
        this.plan()
      }
    }else if(this.walk.length){
      let left=dt*clip(5.5+distance(bp,this.walk.at(-1))*.76,5.5,13.4)
      while(left>0&&this.walk.length){
        const next=this.walk[0],d=distance(bp,next)
        this.angle=Math.atan2(next.x-bp.x,next.z-bp.z)
        if(d<=left){
          bp.set(next.x,0,next.z);left-=d;this.walk.shift()
        }else{
          bp.x+=(next.x-bp.x)*left/d;bp.z+=(next.z-bp.z)*left/d;left=0
        }
      }
      walking=true
      if(!this.walk.length)this.finish()
    }
    const delta=this.angle-b.rotation.y
    b.rotation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*ease(dt,16)
    const here=this.seats[this.focus]?.data
    const delighted=here?.status==='done'&&((this.clock-this.arrivedAt)%6.4)<2.18
    this.boss.update(this.clock,walking?'walking':delighted?'happy':here?'observing':'idle',Math.hypot(bp.x-startX,bp.z-startZ))
    this.shadow.position.set(bp.x,.109,bp.z)
    this.marker.material.opacity=.76+.23*Math.sin(this.clock*9)
    const gate=door=>smooth((3.22-distance(bp,door))/2.17)
    this.suite.update(smooth((t-.05)/.51)*(1-smooth((t-1.22)/.56)),gate(this.floor.suite.door))
    for(const r of this.floor.rooms){
      // 只提前打开行进路线上的门，经过走廊中线时对面的门保持关闭。
      const d=distance(bp,r.door)
      const approaching=this.walk.includes(r.door)
      const reach=approaching?4.34:Math.abs(r.door.x)
      this.rooms[r.i].update(this.clock,smooth((reach-d)/(reach-1.08)))
    }
  }
  project(v){
    const p=v.clone().project(this.cam)
    return [(p.x+1)*this.width/2,(1-p.y)*this.height/2]
  }
  camera(dt){
    const w=this.width,h=this.height,c=this.cam
    if(this.mini&&!this.asPip){
      this.px=this.teamScene.render(c,w,h,this.clock)
    }else if(this.mini){
      this.px=Math.min(w/5.6,h/5.17)
      c.position.set(6,12.8,26).add(vec(0,.88,.63))
      c.lookAt(0,.88,.63)
    }else{
      const single=this.floor.rooms.length===1
      const intro=1-smooth((this.entry-.74)/1.78)
      const close=this.focus>=0
      const room=this.roomFocus==null?null:this.floor.zone(this.roomFocus)
      const walking=this.walk.length&&this.entry>=1.26
      const follow=walking&&(this.movingTo>=0||room!=null)
      const strength=close?1:room||follow?.54:0
      this.zoom=this.snapCamera?strength:lerp(this.zoom,strength,ease(dt,5.8))
      const tilt=lerp(28.3,14.8,this.zoom)*(1-intro*.41),yaw=lerp(4.4,6,this.zoom)+intro*12
      const view=vec(yaw,tilt,26)
      c.position.copy(view);c.lookAt(0,0,0)
      this.right.set(1,0,0).applyQuaternion(c.quaternion)
      this.up.set(0,1,0).applyQuaternion(c.quaternion)
      const available=Math.max(100,h-150)
      const dx=single?35.4:45.9,dz=front-this.floor.low
      const fit=Math.min((w-42)/(dx*this.right.x+Math.abs(this.right.z)*dz),available/(dz*Math.abs(this.up.z)+dx*Math.abs(this.up.x)+6.55*this.up.y))
      const roomFit=Math.min((w-48)/25,available/15.25)
      const base=vec(single?-6.35:0,2.76,(this.floor.low+front)*.5)
      if(close&&this.seats[this.focus]){
        const {x,z}=this.seats[this.focus]
        base.set(x,1.64,z+.29)
        base.addScaledVector(this.right,($('panel').offsetWidth+24)*.5/(roomFit*2.12))
      }else if(follow)base.copy(this.boss.root.position).add(vec(0,1.55,0))
      else if(room&&room.i!==HALL)base.set(room.cx,2.29,room.cz)
      else if(room)base.set(0,1.64,this.boss.root.position.z)
      else base.addScaledVector(this.up,-8/fit)
      base.add(this.panned)
      this.aim.lerp(base,this.snapCamera?1:ease(dt,close?7.9:6.8))
      this.snapCamera=false
      const looking=this.aim.clone().lerp(vec(-7.38,1.65,entrance),intro)
      const desired=(close?roomFit*2.12:follow?roomFit*.97:room?roomFit:fit)*this.scale
      const target=lerp(desired,roomFit*1.64,intro)
      this.px=this.entry<=dt+.001||this.reframe?target:lerp(this.px,target,ease(dt,7.4))
      this.reframe=false
      c.position.copy(view).normalize().multiplyScalar(Math.max(90,dz+50)).add(looking)
      c.lookAt(looking)
      const l=this.sun
      l.target.position.copy(looking);l.target.position.y=0
      l.position.copy(l.target.position).add(vec(-14,36,20))
    }
    c.right=w/(2*this.px);c.left=-c.right;c.top=h/(2*this.px);c.bottom=-c.top
    c.updateProjectionMatrix();c.updateMatrixWorld()
  }
  paintSigns(){
    const w=this.width,h=this.height,px=this.px,bp=this.boss.root.position
    const far=px<31,small=px<17,crowded=px<12.5,hidden=this.entry<1.76
    document.body.classList.toggle('overlook',far)
    document.body.classList.toggle('distant',small)
    document.body.classList.toggle('crowded',crowded)
    document.body.classList.toggle('closeup',this.entry<2.1||this.focus>=0||this.zoom>.36||this.scale>1.1||this.panned.length()>.55)
    for(const r of [this.floor.suite,...this.floor.rooms]){
      const sign=(r.i===SUITE?this.suite:this.rooms[r.i]).doorButton
      const [x,y]=this.project(vec(r.cx,r.i===SUITE?4.51:6.12,r.i===SUITE?rear:r.cz-6.79))
      const inTransit=this.walk.length>0&&(this.roomFocus!=null||this.movingTo>=0)
      sign.hidden=hidden||inTransit||this.focus>=0||y<73||y>h-50||x<51||x>w-51
      if(!sign.hidden){
        sign.style.maxWidth=Math.min(248,Math.max(88,px*18),2*Math.min(x-4,w-x-4))+'px'
        sign.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0) translate(-50%,-50%)'
        sign.classList.toggle('lit',r.i===this.overDoor||r.i===this.roomFocus)
      }
    }
    for(const s of this.seats){
      const i=s.i,tag=this.labels[i]
      if(!tag||!s.data)continue
      const focused=this.focus>=0
      const [x,y]=this.project(vec(s.x-.22,focused?4.02:3.12,s.z+.047))
      const overlap=Math.abs(bp.x-s.x)<2&&bp.z<s.z&&bp.z>s.z-2.31
      tag.hidden=hidden||focused&&i!==this.focus||x<0||y<78||y>h||px<6.8&&this.hover!==i
      const bubble=tag.activity
      bubble.hidden=!s.away||small||hidden||focused||distance(s.activityPoint,s)<2.15
      if(!bubble.hidden){
        const [ax,ay]=this.project(vec(s.activityPoint.x,3.21,s.activityPoint.z))
        const caption=s.data.nickname+' · '+s.activityText
        if(bubble.textContent!==caption)bubble.textContent=caption
        bubble.hidden=ay<80||ay>h-44||ax<0||ax>w
        bubble.style.transform='translate3d('+Math.round(ax)+'px,'+Math.round(ay)+'px,0) translate(-50%,-100%)'
      }
      if(tag.hidden)continue
      const offset=overlap&&!focused&&!this.walk.length?(s.z-this.floor.rooms[s.room].cz>0?-3.98:1.23)*px:Math.min(0,(px-9.5)*4)
      tag.style.opacity=overlap&&!focused&&this.walk.length?'.16':String(smooth((this.entry-1.76)/.42))
      tag.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y-offset)+'px,0) translate(-50%,-100%)'
      // 工位密集时保留独立的灯号点击区，悬停浮牌不挤占旁边的工牌。
      tag.style.maxWidth=(crowded?184:Math.min(298,px*5.38))+'px'
      tag.classList.toggle('over',this.hover===i)
    }
  }
  tick(dt){
    this.clock+=dt
    const w=innerWidth,h=innerHeight
    if(w<1||h<1)return
    if(this.width!==w||this.height!==h){
      this.width=w;this.height=h
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,this.mini?2:1.75))
      this.renderer.setSize(w,h,false)
      this.renderer.shadowMap.enabled=!this.mini
      this.reframe=true
    }
    this.pet.root.visible=this.mini&&this.asPip
    this.teamScene.root.visible=this.mini&&!this.asPip
    this.office.visible=!this.mini
    if(!this.mini)this.move(dt)
    this.camera(dt)
    if(this.mini&&this.asPip){
      this.pet.body.update(this.clock,this.pet.data?.status||'idle')
      this.pet.table.update(this.clock)
    }
    if(!this.mini){
      for(const s of this.seats){
        if(!s.data)continue
        s.life.tick(this.clock,dt,this.focus===s.i||this.movingTo===s.i)
        s.table.update(this.clock)
      }
      this.paintSigns()
    }
    this.renderer.render(this.scene,this.cam)
  }
}
