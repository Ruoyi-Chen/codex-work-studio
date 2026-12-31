export function sky(){
  // Pixel scenery is drawn on a small grid and enlarged without smoothing.
  const canvas=document.getElementById('sky')
  if(innerWidth<320)return
  const w=canvas.width=Math.round(innerWidth/3.5),h=canvas.height=Math.round(innerHeight/3.5)
  const g=canvas.getContext('2d')
  let seed=3107
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  function rect(x,y,w,h,c){
    g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))
  }
  const grad=g.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,'#7ec8ee');grad.addColorStop(.46,'#bfedff');grad.addColorStop(.72,'#fff2cd');grad.addColorStop(1,'#94d4dd')
  g.fillStyle=grad;g.fillRect(0,0,w,h)
  function cloud(x,y,size){
    const pieces=[[0,1,68,3],[8,-3,48,5],[14,-6,41,5],[18,-9,23,5],[27,-13,19,11],[31,-16,10,3],[46,-8,5,3],[56,-1,7,4],[-9,2,8,2]]
    for(const [xx,yy,ww,hh] of pieces)rect(x+xx*size,y+yy*size,ww*size,hh*size,'#fffcf2')
    rect(x+2*size,y+4*size,63*size,2*size,'#d6f4ff');rect(x+16*size,y+6*size,37*size,2*size,'#d6f4ff')
    rect(x+70*size,y+2*size,6*size,2*size,'#fffdf2')
  }
  g.globalAlpha=.74
  for(const [x,y,s] of [[-.05,.235,.99],[.23,.08,.59],[.83,.217,1.2],[.68,.36,.56],[.043,.41,.58],[-.06,.56,1.1],[.86,.53,1.25]])cloud(w*x,h*y,s)
  g.globalAlpha=.32
  for(let i=0;i<34;i++)rect(rand()*w,.2*h+rand()*h*.4,rand()*17+4,rand()*2+1,'white')
  g.globalAlpha=1
  for(let i=0;i<2;i++){
    const base=h*(.64+i*.08)
    for(let x=-6;x<w;){
      const size=5+Math.floor(14*rand()),y=base-rand()*h*.12
      const color=i?'#9fced8':'#bcdde2',light=i?'#b4dce0':'#d4e8e7'
      rect(x,y,size,h-y,color);rect(x,y,size/3,h-y,light);rect(x+2,y-2,size-5,2,color)
      if(rand()>.75)rect(x+3,y-9,1,9,color)
      for(let line=y+2;line<base+3;line+=4)rect(x+size*.48,line,size*.4,2,light)
      x+=size+Math.round(rand()*6)
    }
  }
  for(let j=0;j<3;j++){
    const colors=['#8cc9c8','#74bcba','#63afaf']
    for(let x=-15;x<w;x+=5){
      const y=h*(.72+j*.09+Math.sin(x*.042+j)*.035+rand()*.035)
      rect(x,y,16,h-y,colors[j])
      rect(x+2,y-2,11,3,colors[j]);rect(x+5,y-4,5,3,colors[j])
      if(rand()>.68)rect(x,y+2,5,1,'#ade0c5')
    }
  }
  g.fillStyle='#b5e8f033';g.fillRect(0,h*.64,w,h*.4)
  for(let i=0;i<4;i++){
    const x=Math.round(w*[.08,.095,.91,.927][i]),y=Math.round(h*[.318,.3,.375,.352][i])
    for(const [xx,yy] of [[-2,-1],[-1,-1],[0,0],[1,-1],[2,-1]])rect(x+xx,y+yy,1,1,'#5797b7')
  }
}
