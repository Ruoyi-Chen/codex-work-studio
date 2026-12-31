// 道具跟随手腕，人物在工作室和桌宠模式共用同一套动作。
const navy=0x203751,ivory=0xfff6df,coral=0xf36756,gold=0xffc035,teal=0x40bdad
const props={
  mug(b){
    b(ivory,0,0,0,5.3,5.7,4.8)
    b(teal,0,-1.3,0,5.46,1,4.95)
    b(0x804235,0,2.91,0,4.52,.17,4.02)
    b(ivory,-3.29,0,0,1.67,3.32,1.24)
    b(ivory,-4,0,0,.93,3.4,1.27)
  },
  phone(b){
    b(navy,0,0,0,4.7,7.74,1.03)
    b(0x739ec4,0,0,.47,4.31,7.34,.31)
    b(navy,-1.14,2.27,.7,1.69,1.81,.15);b(ivory,-1.13,2.3,.8,.82,.83,.1)
    b(0x99e8ff,0,.08,-.55,4.1,6.38,.17)
  },
  book(b){
    for(const side of [-1,1]){
      b(coral,side*3.32,0,.4,6.42,7.13,.58)
      b(ivory,side*3.31,.23,-.34,5.96,6.85,.94)
      b(gold,side*3.26,1.42,.71,3.91,.56,.15)
      b(gold,side*3.26,.48,.71,2.4,.29,.15)
    }
    b(0x974053,0,-.12,0,1,7.42,1.64)
  },
  pad(b){
    b(navy,0,0,0,10,4.94,2.32);b(0x374d68,0,0,1.22,7.7,3.8,.29)
    for(const s of [-1,1]){
      b(s===1?coral:0x57cecc,s*4.9,-.22,0,2.39,5.36,2.87)
      b(ivory,s*4.93,.69,1.43,.84,.86,.21)
      b(ivory,s*4.93,-.49,1.43,.61,.52,.21)
    }
  },
  pencil(b){
    b(gold,0,0,0,1.08,8,1.03);b(0x202639,0,-4.41,0,.66,1.14,.65)
    b(coral,0,4.15,0,1.21,1.37,1.18)
  },
  toast(b){
    b(0xa75230,0,-.52,0,5.78,5.8,1.45);b(0xef9b49,0,2.12,0,6.78,2.4,1.48)
    b(0xffdb8a,0,.02,.73,5,5.67,.26);b(coral,0,.29,.91,3.4,1.67,.28)
  },
  can(b){
    b(sage,0,.12,0,6.28,5.2,4.79);b(teal,0,2.78,0,6.49,.54,5)
    b(sage,-3,2.95,.08,1.34,4.5,1.5);b(teal,-1.51,5.26,.08,4.13,.93,1.5)
    b(sage,.65,3.81,.08,1.1,3.6,1.5)
    for(let i=0;i<5;i++)b(teal,.6,0+i*.6,2.75+i*1.14,1.55,1.7,1.63)
    b(navy,.6,2.54,8.44,2.48,2.47,1.27)
  },
  drop(b){b(0x67cdfd,0,0,0,1.25,1.78,1.25);b(0xb7efff,.1,.79,.46,.7,.8,.67)},
  sleep(b){
    for(let i=-2;i<=2;i++){
      b(0x7ec9ff,i,2.2,0,1.2,1.42,1.1)
      b(0x7ec9ff,i,-2.2,0,1.2,1.42,1.1)
      b(0xd5f7ff,i,i,0,1.28,1.28,1.12)
    }
  },
  music(b){
    b(navy,1,1,0,1.15,6.25,1.22);b(coral,-.54,-2.19,0,4.42,2.66,1.29)
    b(gold,2.14,3.72,0,3.33,1.67,1.29)
  },
  idea(b){
    b(gold,0,1,0,5,4,1.57);b(0xffef92,0,1,0,3,6,1.56)
    b(navy,0,-2.18,0,2.7,1.6,1.59)
    for(const s of [-1,1])b(gold,4.6*s,2,0,1.54,1.29,1.57)
  }
}
const sage=0x258a84
export const motionNames={
  typing:'敲键盘',check:'检查屏幕',think:'想一想',notes:'记笔记',mouse:'操作鼠标',idea:'有主意了',look:'看看周围',
  ask:'举手',wave:'打招呼',cheer:'庆祝',stretch:'伸懒腰',nap:'打盹',music:'听音乐',read:'看书',game:'玩掌机',snack:'吃吐司',
  phone:'看手机',sip:'喝水',fill:'接水',water:'浇花',walk:'散步',dance:'跳舞',rest:'休息',sun:'看风景'
}
const work=['check','notes','think','mouse','idea','look']
const free=['stretch','read','game','sip','dance','phone','music','snack','nap','wave','cheer','look']
export function deskAction(t,seed,status){
  // 每位员工的动作周期略有差异，工作时大部分时间仍在打字。
  const busy=status==='working',help=status==='help'
  const interval=(busy?8.4:help?5.7:6.8)+(seed%5)*.23
  const u=t+seed*2.91,cycle=Math.floor(u/interval),at=u-cycle*interval
  const list=busy?work:help?['ask','wave','think','ask']:free
  const index=(cycle+seed*3)%list.length,kind=list[index]
  const duration=busy?2.5:help?3.65:4.85
  if(at<interval-duration)return {kind:busy?'typing':help?'ask':'rest',phase:1}
  return {kind,phase:(at-interval+duration)/duration}
}
export function performanceRig(parent,build){
  const objects=new Map()
  const show=(type,x,y,z,s=1,rx=0,rz=0)=>{
    if(s<.01)return
    if(!objects.has(type))objects.set(type,build(parent,props[type],type))
    const obj=objects.get(type)
    obj.visible=true;obj.position.set(x,y,z);obj.scale.setScalar(s);obj.rotation.set(rx,0,rz)
  }
  function pose(arms,head,eyes,torso,t,kind,phase){
    for(const obj of objects.values())obj.visible=false
    if(!kind||kind==='typing'||kind==='rest'||kind==='walk'||kind==='ask')return
    const w=Math.min(1,phase*6,(1-phase)*6)
    if(w<=0)return
    const beat=Math.sin(t*5.3),slow=Math.sin(t*2.8),lift=Math.sin(Math.PI*phase)
    const reach=(s,x,y,z)=>{
      const {elbow,hand}=arms[s<0?0:1],v=hand.position
      hand.visible=true
      v.x+=(x-v.x)*w;v.y+=(y-v.y)*w;v.z+=(z-v.z)*w
      elbow.x+=((s*(Math.min(11,Math.max(6,Math.abs(x)*.67+3.85))))-elbow.x)*w
      elbow.y+=((y+19)*.5-1.4-elbow.y)*w
      elbow.z+=(z*.52-elbow.z)*w
      hand.rotation.set(-.17*w,0,s*-.25*w)
      return v
    }
    const turn=(x,y,z=0)=>{head.rotation.x+=x*w;head.rotation.y+=y*w;head.rotation.z+=z*w}
    switch(kind){
      case 'check':turn(.081+.06*slow,.26*beat);torso.position.z+=w*1.37;break
      case 'think':turn(-.12,-.36,.108);reach(-1,-5.91,24.2+slow*.59,8.13);break
      case 'idea':turn(-.094,-.28);reach(-1,-11,31+lift,2.02);show('idea',-12,38+slow,3,w);break
      case 'notes':{
        turn(.16,-.36,.08)
        const p=reach(-1,-8+1.56*beat,21.13+.49*Math.cos(t*14),13.52+Math.sin(t*8))
        show('pencil',p.x,p.y+.81,p.z+.71,w*.82,-.41,.21);break
      }
      case 'mouse':turn(.026,.26);reach(1,10.33+1.37*slow,18.63+.39*beat,13.7+beat);break
      case 'look':turn(-.09,.67*slow,.04*beat);break
      case 'wave':case 'cheer':
        turn(-.1,-.25,.08*beat)
        reach(-1,-11.41+Math.sin(t*9)*1.35,31.9+slow,4)
        if(kind==='cheer'){reach(1,11.2,31+2*beat,4);torso.position.y+=w*Math.abs(beat)*1.54}
        break
      case 'stretch':case 'dance':{
        const groove=kind==='dance'
        turn(-.24,0,.14*slow)
        torso.rotation.z=(groove?.137:.054)*beat*w
        torso.position.y+=w*(groove?Math.abs(beat)*2:lift*.98)
        for(const s of [-1,1])reach(s,s*(11.45+Math.abs(beat)),24+lift*7+(groove?s*4.61*beat:0),3.2)
        if(groove)show('music',12,35+slow,4,w,0,.18)
        break
      }
      case 'nap':turn(.41+.036*slow,-.37,.19);eyes.scale.y=.13;torso.position.z+=w*1.4;show('sleep',-11.2-lift,34+3*lift,1,w*.93,0,-.12);break
      case 'music':turn(.07*beat,-.15,.14*slow);reach(-1,-10.12,30,1);show('music',12,35+beat,2,w,0,-.12);break
      case 'phone':case 'snack':case 'sip':{
        const sip=kind==='sip',snack=kind==='snack'
        const p=reach(-1,-7.8+2*lift,20.7+(sip?6:snack?4:1)*lift,10.27+slow*.44)
        turn(sip?-.15*lift:.18,-.41,.084)
        show(sip?'mug':snack?'toast':'phone',p.x+2.23,p.y+(sip?.84:1.4),p.z+1.32,w,sip?-.61*lift:-.22,.12);break
      }
      case 'read':case 'game':{
        turn(.185,-.16+.18*slow,0)
        const read=kind==='read',h=21.6+(read?.23:.68)*beat
        for(const s of [-1,1])reach(s,s*(read?6.2:5.64),h-1,11.87)
        show(read?'book':'pad',0,h,12.93,w,-.4,read?0:beat*.057);break
      }
      case 'fill':{
        const p=reach(-1,-3.03,24.42+beat*.19,10.19)
        show('mug',p.x+2.26,p.y+.58,p.z+1.21,w*.78);reach(1,5,29.5,9.23);turn(.12,0);break
      }
      case 'water':{
        turn(.24,-.08)
        const p=reach(-1,-4.22,21.64,11.03)
        show('can',p.x+1.29,p.y-1.24,p.z+2.16,w,.98*lift)
        if(lift>.7)show('drop',-2.42,14-((t*21)%6),20,.92)
        break
      }
      case 'sun':turn(-.17,.33*slow);break
    }
  }
  return {pose}
}
