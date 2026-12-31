import * as T from 'three'
import {dimensions} from './path.js'
import {builders,shadow} from './station.js'
import {pipIcon,pipColors} from './icons.js'
const {rear,front,entrance}=dimensions
const ink=0x253e54,dark=0x1a2a40,steel=0x51758c,cream=0xffefcf,pale=0xfff8db
const gold=0xffbe52,maple=0xffcc8a,honey=0xe9a361,walnut=0x965444,sage=0x469895,ice=0xafe6dc
const brick=0x9a334b,berry=0xc94554,rose=0xfa8280,tan=0xf5c594
function plant(b,x,y,z,s,c=cream){
  b(x,y+.27*s,z,.66*s,.54*s,.66*s,c)
  b(x,y+.54*s,z,.78*s,.135*s,.78*s,c)
  b(x,y+.61*s,z,.65*s,.05*s,.65*s,walnut)
  for(let i=0;i<8;i++){
    const a=i*2.3,h=i<4?.6+i*.14:.25+.31*Math.sin(i)
    const dx=.28*Math.cos(a),dz=.28*Math.sin(a)
    b(x+dx*s,y+(.63+h/2)*s,z+dz*s,.33*s,Math.max(.22,h)*s,.32*s,[0x378263,0x58a65b,0x8fc857,0x276d58][i%4])
  }
  b(x,y+1.49*s,z,.3*s,.64*s,.29*s,0x69b96b)
}
function portal(parent,x,z,yaw){
  const group=new T.Group()
  group.position.set(x,0,z);group.rotation.y=yaw;parent.add(group)
  const [b,end]=builders(group)
  for(const side of [-1,1]){
    b(side*1.58,1.99,0,.38,3.98,.61,ink)
    b(side*1.58,2,.32,.22,3.95,.06,steel)
    b(side*1.58,.33,0,.49,.66,.65,ink)
    b(side*1.58,3.55,.33,.32,.16,.08,gold)
  }
  b(0,3.91,0,3.88,.44,.76,ink)
  b(0,4.16,0,4.04,.13,.88,maple)
  b(0,4.25,0,4.08,.09,.85,walnut)
  b(0,.038,0,3.02,.076,.62,steel)
  end()
  const led=new T.Mesh(new T.BoxGeometry(1.55,.14,.89),new T.MeshBasicMaterial({color:gold}))
  led.position.set(0,3.93,0);group.add(led)
  const halves=[-1,1].map(s=>{
    const panel=new T.Group()
    group.add(panel)
    const [p,done]=builders(panel)
    p(0,1.89,0,1.42,3.68,.22,brick)
    for(const f of [-1,1]){
      p(0,1.9,f*.139,1.28,3.51,.076,berry)
      p(0,2.32,f*.197,1.1,1.97,.07,ink)
      p(0,2.34,f*.23,.88,1.71,.078,0x81cad4)
      for(const h of [2.62,2.91])p(0,h,f*.27,.89,.098,.024,0xc8f3ef)
      p(-s*.55,1.21,f*.28,.112,.64,.101,gold)
      p(0,.65,f*.19,.84,.71,.069,brick)
    }
    done()
    return panel
  })
  return t=>{
    halves.forEach((leaf,i)=>leaf.position.x=(i?1:-1)*(.707+t*1.39))
    led.material.color.setHex(t>.08?0x62ffb9:gold)
  }
}
function carpet(b,x,z,w,d,base,inner,trim){
  b(x,.025,z,w,.05,d,base);b(x,.054,z,w-.28,.015,d-.28,trim)
  b(x,.067,z,w-.41,.024,d-.41,inner)
  for(const side of [-1,1])for(let j=0;j<18;j++){
    b(x+side*w*.5,.021,z-(d-.5)*.5+(d-.5)*j/17,.24,.042,.09,trim)
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    for(let i=0;i<4;i++)b(x+sx*(w/2-.37-i*.12),.083,z+sz*(d/2-.37-(3-i)*.12),.16,.012,.16,trim)
  }
}
function brassLamp(b,x,z){
  b(x,.14,z,.81,.24,.81,ink);b(x,1.39,z,.12,2.56,.12,honey)
  b(x,2.58,z,1.23,.12,1.23,gold)
  for(let j=0;j<4;j++)b(x,2.73+.19*j,z,1.18-.135*j,.2,1.18-.135*j,0xffdf90)
  b(x,3.47,z,.16,.22,.16,gold)
}
export function makeSuite(){
  const root=new T.Group()
  root.name='Pip 的办公室'
  const [b,finish]=builders(root)
  const mid=(rear+front)/2
  b(0,-.44,mid,20.24,.74,10.37,ink)
  b(0,-.22,mid,20.41,.17,10.47,walnut)
  b(0,-.12,mid,20.36,.085,10.46,honey)
  for(let i=0;i<20;i++){
    for(let j=0;j<6;j++){
      const edge=i%2?-1.98:0
      const start=Math.max(-10,-10+4*j+edge),end=Math.min(10,-6+4*j+edge)
      if(end>start)b((start+end)/2,-.04,rear+.255+i*.51,end-start-.017,.08,.499,[0xe59b67,0xfbb478,0xf2a96e,0xfab879,0xf7bb81][(i*i+j*3)%5])
    }
  }
  // 门外露台、后墙木饰面和黄铜嵌条。
  b(-11.12,-.34,entrance,2.68,.52,3.94,ink)
  for(let j=0;j<8;j++)b(-11.15,-.039,entrance-1.69+j*.48,2.59,.078,.44,honey)
  for(const s of [-1,1]){
    b(s*5.88,2.04,rear,8.56,4.13,.32,cream)
    b(s*5.88,.62,rear+.1,8.56,1.25,.28,brick)
    for(let j=0;j<18;j++)b(s*(1.96+.46*j),.62,rear+.258,.05,1.2,.04,berry)
    b(s*5.88,1.29,rear+.13,8.56,.115,.4,honey)
    b(s*5.88,.125,rear+.14,8.56,.24,.36,ink)
    b(s*5.88,4.08,rear,8.67,.24,.46,ink)
    b(s*5.88,4.235,rear,8.71,.111,.5,maple)
    b(s*9.994,2.12,rear,.52,4.25,.6,ink)
  }
  for(const [z,d] of [[11.86,4.99],[18.71,2.04]]){
    b(-10,2.03,z,.32,4.11,d,cream);b(-10,4.05,z,.51,.26,d,ink)
    b(-10,4.225,z,.54,.11,d,honey);b(-9.91,.57,z,.4,1.14,d,brick)
    b(-9.83,1.18,z,.29,.11,d,gold)
  }
  carpet(b,-4.66,13.74,7.18,5.93,brick,berry,0xffc581)
  carpet(b,5.53,13.58,6.75,5.7,0x286570,0x52a4a3,ice)
  // 独立办公桌、双屏、笔记本和像素心形台灯。
  const x=-4.66,z=13.44
  for(const s of [-1,1]){
    b(x+s*2.19,.61,z,.79,1.07,1.64,walnut)
    for(let i=0;i<3;i++){
      b(x+s*2.19,.32+i*.315,z+.847,.71,.275,.087,honey)
      b(x+s*2.19,.37+i*.315,z+.91,.28,.074,.079,gold)
    }
  }
  b(x,1.21,z,5.48,.23,1.98,walnut);b(x,1.354,z,5.54,.11,2.01,maple)
  b(x-.02,1.426,z,3.41,.04,1.52,brick)
  b(x,.71,z-1.55,1.55,.4,1.13,ink)
  b(x,1.47,z-2.02,1.67,1.94,.42,brick)
  b(x,1.47,z-1.829,1.51,1.77,.2,berry)
  b(x,2.24,z-1.7,1.13,.22,.18,rose)
  b(x-.54,1.56,z,.83,.22,.54,steel)
  b(x-.54,1.91,z,.19,.57,.19,ink)
  b(x-.54,2.32,z,2.48,1.35,.22,ink)
  b(x-.54,2.32,z+.116,2.31,1.17,.04,dark)
  const heart=['0110110','1111111','1111111','0111110','0011100','0001000']
  heart.forEach((row,i)=>[...row].forEach((c,j)=>{if(c==='1')b(x-.54+(j-3)*.148,2.34+(.367-i*.147),z+.141,.151,.15,.027,i===1&&j===1?pale:i>3?berry:rose)}))
  b(x-.46,1.479,z+.55,1.56,.071,.54,ink)
  for(let j=0;j<3;j++)for(let i=0;i<11;i++)b(x-1.14+i*.135,1.526,z+.38+.155*j,.113,.04,.127,(i+j)%6===0?rose:pale)
  b(x+1.47,1.7,z-.45,.16,.47,.15,steel)
  b(x+1.47,2.18,z-.45,1.33,1.13,.18,ink)
  b(x+1.47,2.18,z-.331,1.15,.96,.08,dark)
  for(let i=0;i<5;i++)b(x+1.08+.189*i,1.87+.067*i,z-.276,.138,.162+.134*i,.05,i>2?gold:ice)
  for(let j=0;j<3;j++)b(x+1.68,1.489+.133*j,z+.34,1.14,.122,.926,[sage,brick,pale][j])
  for(let i=0;i<4;i++)b(x+1.61,1.748,z+.068+i*.136,.68-(i%2)*.18,.017,.034,0x9c9380)
  b(x+.96,1.676,z-.37,.46,.51,.42,pale);b(x+.96,1.94,z-.37,.347,.03,.33,walnut)
  plant(b,x-2.24,1.404,z+.07,.7,cream)
  plant(b,-8.62,0,10.69,1.54)
  brassLamp(b,-8.87,13.08)
  // 背墙相框、一排藏书和奖杯。
  b(-4.72,2.7,rear+.223,2.32,2.24,.22,walnut)
  b(-4.72,2.7,rear+.347,2.11,2.04,.05,0xffffeb)
  pipIcon.forEach((line,j)=>[...line].forEach((c,i)=>{if(pipColors[c])b(-4.72+(i-7.5)*.114,2.69+(7.5-j)*.114,rear+.408,.116,.116,.07,pipColors[c])}))
  for(const [px,py] of [[-7.36,2.19],[-2.74,2.34],[6.1,2.98]]){
    b(px,py,rear+.415,1.74,.13,.76,walnut)
    if(px===-2.74){
      b(px,py+.22,rear+.45,.62,.29,.43,ink)
      b(px,py+.46,rear+.45,.21,.33,.2,gold)
      b(px,py+.77,rear+.45,.57,.49,.49,gold)
      b(px,py+1.033,rear+.45,.78,.098,.6,0xffde6c)
      for(const hand of [-1,1])b(px+hand*.37,py+.8,rear+.45,.24,.16,.18,gold)
    }else for(let k=0;k<6;k++){
      const h=.46+.105*((k+1)%3)
      b(px-.62+k*.235,py+.06+h/2,rear+.47,.211,h,.42,[berry,ink,steel,honey,sage,rose][k])
      b(px-.62+k*.235,py+.26,rear+.698,.189,.046,.046,pale)
    }
  }
  // 窗边阅读角。
  for(const s of [-1,1]){
    b(5.58+s*2.14,.34,11.42,.33,.57,1.3,walnut)
    b(5.58+s*2.25,.87,11.41,.52,.89,1.85,0x347f80)
    b(5.58+s*2.25,1.36,11.41,.54,.14,1.9,0x6cc0aa)
  }
  b(5.58,.59,11.41,4.86,.52,1.91,0x23646b)
  b(5.58,1.31,10.69,4.7,1.44,.58,0x347f80)
  for(let i=0;i<3;i++){
    b(4.27+i*1.32,1.49,10.943,1.271,1.04,.47,0x6abeb0)
    b(4.27+i*1.32,.904,11.77,1.275,.34,1.28,0x91d6b9)
  }
  b(4.05,1.55,11.43,.8,.83,.37,gold);b(4.05,1.55,11.623,.37,.37,.02,pale)
  b(7.05,1.52,11.45,.85,.78,.35,rose)
  b(5.43,.4,14.29,2.89,.61,1.09,walnut)
  b(5.43,.795,14.29,3.63,.21,1.43,maple)
  plant(b,6.58,.902,14.17,.54,berry)
  b(4.82,.963,14.44,1.15,.12,.84,sage)
  b(4.82,1.051,14.44,1.05,.06,.78,cream)
  b(4.63,1.101,14.44,.45,.049,.46,rose)
  brassLamp(b,2.54,10.56)
  plant(b,8.93,10.99,1.56)
  plant(b,8.92,17.77,1.22,berry)
  const mat=finish();mat.castShadow=false
  shadow(root,-4.61,.099,13.48,7,3,.42);shadow(root,5.55,.098,14.24,5.57,2.85,.51)
  const main=portal(root,-10,entrance,Math.PI/2),inner=portal(root,0,rear,0)
  return {root,update:(enter,leave)=>{main(enter);inner(leave)}}
}
export function corridor(low){
  const root=new T.Group(),[b,end]=builders(root)
  const span=rear-low,mid=(low+rear)/2
  b(0,-.41,mid,4.56,.76,span,ink)
  b(0,-.06,mid,4.55,.127,span,honey)
  const n=Math.ceil(span/.51)
  for(let i=0;i<n;i++)b(0,.003,low+(i+.5)*span/n,4.46,.032,span/n-.025,i%3===1?maple:tan)
  b(0,.033,mid,2.45,.035,span-.36,ink)
  b(0,.056,mid,2.31,.02,span-.49,steel)
  for(const s of [-1,1]){
    b(s*.994,.073,mid,.067,.012,span-.6,gold)
    b(s*2.171,.054,mid,.14,.112,span,gold)
  }
  for(let i=0;i<n/4;i++){
    const z=low+.84+2*i
    for(let j=-2;j<=2;j++)b(.12*j,.076,z+.121*Math.abs(j),.145,.013,.125,ice)
  }
  b(0,.45,low,4.58,.94,.34,ink)
  b(0,.96,low,4.63,.16,.45,maple)
  plant(b,0,0,low+1.05,1.25)
  const mesh=end()
  mesh.castShadow=false
  return {root,dispose:()=>{mesh.dispose();root.removeFromParent()}}
}
