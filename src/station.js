import * as T from 'three'
export const statuses = {
  working: {text:'进行中', hue:'#ffc339', lit:'#ffda5a', dim:'#ad6818'},
  done: {text:'已完成', receipt:'已读', hue:'#27cd88', lit:'#66f4aa', dim:'#197963'},
  unread: {text:'已完成', receipt:'未读', hue:'#348aff', lit:'#66bcff', dim:'#1851b4'},
  help: {text:'待协助', hue:'#ff6458',lit:'#ff746b',dim:'#bc4541'},
  idle: {text:'已暂停', hue:'#a6bfd2',lit:'#b8cadb',dim:'#557593'}
}
// 未读只改变已完成工位的颜色，人物动作和进度仍按任务状态计算。
export const lampKey=t=>t?.status==='done'&&t.unread?'unread':t?.status
export function lampLabel(key){
  const c=statuses[key]
  return c.receipt?c.text+' · '+c.receipt:c.text
}
const cube = new T.BoxGeometry(1,1,1)
const matte = new T.MeshLambertMaterial()
export function builders(root) {
  const parts = []
  function b(x,y,z,w,h,d,c) {parts.push([x,y,z,w,h,d,c])}
  function finish(){
    const mesh = new T.InstancedMesh(cube,matte,parts.length), matrix=new T.Matrix4()
    parts.forEach(([x,y,z,w,h,d,c],i)=>{
      mesh.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z))
      mesh.setColorAt(i,new T.Color(c))
    })
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    return mesh
  }
  return [b,finish]
}
function pixelPlant(b,x,y,z,s){
  const box=(a,b1,c,d,e,f,k)=>b(x+a*s,y+b1*s,z+c*s,d*s,e*s,f*s,k)
  box(0,.19,0,.41,.38,.41,0xe68352)
  box(0,.32,0,.48,.12,.48,0xffb16d)
  box(0,.382,0,.36,.03,.36,0x774b46)
  box(0,.57,0,.13,.42,.14,0x278552)
  box(-.14,.55,0,.18,.16,.15,0x56a741)
  box(-.21,.65,0,.14,.19,.15,0x99d847)
  box(.13,.61,.04,.15,.16,.15,0x87c842)
  box(.2,.72,.04,.14,.22,.14,0x5ab639)
  box(0,.82,0,.13,.14,.14,0xb6df46)
}
let softMap
function radial(){
  if (!softMap) {
    const a=document.createElement('canvas'); a.width=a.height=128
    const ctx=a.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,'white');g.addColorStop(.42,'#ffffffa8');g.addColorStop(1,'#ffffff00')
    ctx.fillStyle=g;ctx.fillRect(0,0,128,128);softMap=new T.CanvasTexture(a)
  }
  return softMap
}
export function shadow(root,x,y,z,w,d,alpha=.3){
  const sh=new T.Mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:radial(),color:0x522217,transparent:true,depthWrite:false,opacity:alpha}))
  sh.rotation.x=-Math.PI/2; sh.position.set(x,y,z);root.add(sh);return sh
}
export function indicator(root){
  const m=new T.Mesh(new T.RingGeometry(.59,.66,16),new T.MeshBasicMaterial({color:0xfffa80,transparent:true,side:T.DoubleSide,depthWrite:false}))
  m.rotation.x=-Math.PI/2;m.position.y=.027;root.add(m);return m
}
const deskColors = [0x489b9b,0xe76e4f,0x596fa0,0xf3a33e,0x339882,0xc56878]
export function desk(idx){
  const root=new T.Group()
  // Chair, wheels, and the two drawer runners
  const chair=new T.Group();root.add(chair)
  const [seat,chairDone]=builders(chair),[b,finish]=builders(root), navy=0x273952, edge=0x4c6682,white=0xfffae9,teal=deskColors[idx]
  seat(-.53,.34,0,.17,.52,.18,navy)
  for(let k of [-1,1]){
    seat(-.53,.15,.23*k,.91,.09,.13,edge)
    for(let i of [-1,1])seat(-.53+i*.38,.077,.23*k,.15,.15,.15,navy)
  }
  seat(-.53,.165,0,.14,.11,.59,edge)
  seat(-.53,.535,0,1.22,.21,.92,navy); seat(-.53,.637,0,1.13,.096,.92,teal)
  seat(-.53,1.08,-.42,1.14,1.08,.17,navy);seat(-.53,1.14,-.4,1.04,1.06,.24,teal)
  chairDone()
  for (let k of [-1,1]){
    const x=k*1.83
    for(let z of [.79,1.9]) b(x,.47,z,.225,.9,.22,0x98705d)
    b(x,.13,1.345,.24,.14,1.36,0xa47652)
    b(x,.74,1.345,.21,.26,1.34,0xb9885d)
  }
  b(0,.785,1.915,3.75,.245,.18,0xab6c42)
  b(0,.913,1.34,4.33,.115,1.58,0xaf6844)
  b(0,.978,1.34,4.36,.15,1.61,0xf6b86f)
  b(0,1.046,1.34,4.31,.025,1.58,0xffda91)
  b(0,.999,2.148,4.23,.035,.012,0xffcf89)
  b(1.29,.492,1.48,.73,.83,1.14,0x71534c)
  for(let a=0;a<2;a++){
    b(1.287,.32+a*.37,1.5,.676,.326,1.187,white)
    b(1.287,.37+a*.37,2.1,.29,.061,.037,navy)
  }
  // Keyboard, mouse, mug and tiny desk accessories
  b(-.37,1.066,1.193,2.48,.016,.969,0x44838a)
  b(-.48,1.093,1.01,1.19,.058,.421,navy)
  for(let i=0;i<11;i++)for(let j=0;j<4;j++){
    if(j===0&&i>2&&i<8) continue
    b(-.994+i*.103,1.134,.854+j*.101,.086,.045,.084,i===0||i===10?teal:(j===3?0xffefd9:0xdfebed))
  }
  b(-.48,1.134,.855,.49,.045,.084,white)
  b(.353,1.107,1,.208,.074,.297,navy);b(.353,1.16,.993,.183,.069,.232,white)
  b(.353,1.192,.957,.026,.035,.063,navy)
  b(-1.285,1.087,1.84,.57,.048,.424,teal);b(-1.285,1.126,1.84,.55,.035,.403,white)
  b(-1.285,1.16,1.84,.58,.034,.422,idx%2?0xffae36:0x5b7fb5)
  b(-1.15,1.185,1.84,.109,.02,.256,white)
  b(-.75,1.091,1.68,.244,.062,.247,0xf97746);b(-.75,1.135,1.68,.202,.026,.207,0xffe957)
  const cx=-1.81
  if(idx%3!==1)pixelPlant(b,cx,1.057,1.45,.95)
  else{
    b(cx,1.294,1.44,.35,.45,.33,0xf69855); b(cx,1.52,1.44,.38,.063,.37,white)
    for(let k=0;k<3;k++)b(cx-.1+k*.1,1.61,1.45,.067,.19+.14*k,.068,[teal,0xffbb13,0xf35844][k])
  }
  b(-.21,1.233,1.776,.298,.34,.298,white);b(-.21,1.405,1.776,.24,.01,.24,0x794634)
  b(-.41,1.249,1.776,.147,.185,.069,white);b(-.427,1.249,1.777,.079,.093,.07,0xad693c)
  b(-.21,1.22,1.929,.12,.103,.02,teal)
  const mx=1.04,mz=1.646,my=1.92
  b(mx,1.114,mz,.76,.107,.482,navy);b(mx,1.317,mz,.222,.45,.17,edge)
  b(mx,my,mz,1.764,1.133,.208,navy)
  b(mx,my-.012,mz+.098,1.654,.99,.044,0x102334)
  b(mx+.628,my-.509,mz+.11,.116,.03,.016,0x98ebd8)
  b(mx,my+.59,mz,.225,.108,.129,navy);b(mx,my+.59,mz+.064,.077,.064,.034,0xa1d4d4)
  // Three-part stack light on a metal stem
  const lx=1.945
  b(lx,1.118,1.1,.404,.117,.43,navy);b(lx,1.607,1.1,.112,.944,.117,edge)
  b(lx,2.086,1.1,.445,.121,.446,navy)
  b(lx,2.148,1.1,.371,.036,.379,0x55687a)
  b(lx-.088,2.394,1.303,.081,.126,.014,white)
  finish()
  shadow(root,0,.012,1.28,6,2.83,.34);shadow(root,-.54,.016,0,2.35,1.88,.39)
  const lamp=new T.Group(),mat=new T.MeshBasicMaterial()
  for(const [y,w,h] of [[2.325,.39,.332],[2.527,.28,.077]]){
    const bulb=new T.Mesh(cube,mat);bulb.scale.set(w,h,w);bulb.position.set(lx,y,1.1);lamp.add(bulb)
  }
  const light = new T.Sprite(new T.SpriteMaterial({map:radial(),blending:T.AdditiveBlending,transparent:true,depthWrite:false}))
  light.position.set(lx,2.385,1.33);light.scale.set(1.18,1.18,1)
  lamp.add(light);root.add(lamp)
  const cv=document.createElement('canvas');cv.width=384;cv.height=216
  const ctx=cv.getContext('2d'), tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace
  const display=new T.Mesh(new T.PlaneGeometry(1.59,.928),new T.MeshBasicMaterial({map:tex}))
  display.position.set(mx,my,mz+.125);root.add(display)
  let status, signal, count, n, last=''
  function refresh(k){
    const color=statuses[signal],lit=color?.lit||'#95a7b5'
    ctx.fillStyle='#11273d';ctx.fillRect(0,0,384,216)
    if(!color){tex.needsUpdate=true;return}
    const ratio=n?count/n:status==='done'?1:0,steps=n&&status!=='done'
    ctx.fillStyle=lit;ctx.textBaseline='middle';ctx.textAlign='center'
    ctx.font='900 85px -apple-system, "PingFang SC", sans-serif'
    ctx.fillText(steps?count+' / '+n:color.text,192,85,344)
    for(let i=0;i<10;i++){
      ctx.fillStyle=!n&&status==='working'?(i>=k&&i<k+3?lit:'#355467'):
        (i<Math.round(ratio*10)||status==='help'&&!n?lit:'#375569')
      ctx.fillRect(23+i*34,157,29,31)
    }
    tex.needsUpdate=true
  }
  function set(data){
    status=data?.status;n=data?.steps?.length||0;count=data?.steps?.filter(s=>s.status==='completed').length||0
    signal=lampKey(data)
    const color=statuses[signal]
    mat.color.set(color?.hue||'#607a8b');light.material.color.set(color?.lit||'black')
    light.visible=!!color&&status!=='idle'
    last='';refresh(0)
  }
  function update(t){
    light.material.opacity=status==='help'?.56+.36*Math.sin(t*6):.34+.14*Math.sin(t*3+idx)
    if(status==='working'&&!n){
      const k=Math.abs(7-Math.floor(t*6)%14)
      if(last!==k){last=k;refresh(k)}
    }
  }
  return {root,chair,set,update}
}
export function miniBase(){
  const root=new T.Group(),[b,finish]=builders(root)
  b(0,-.13,.65,4.58,.26,3.34,0x774835)
  b(0,-.045,.65,4.67,.171,3.4,0xf6bc6c)
  b(0,-.23,.65,4.38,.125,3.22,0x404c50)
  for(let i=0;i<7;i++) b(-1.95+i*.65,-.14,2.33,.36,.11,.035,0xa26947)
  finish();return root
}
