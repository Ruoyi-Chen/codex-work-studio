const {chromium}=require("playwright-core"),fs=require('fs')
const {spawn} = require('node:child_process')
const {once}=require('node:events')
;(async()=>{
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run','--disable-background-timer-throttling']})
try{
const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1})
await page.addInitScript(()=>{window.requestAnimationFrame=cb=>{if(cb.name.startsWith("paint"))window.paintPip=cb;return 0}})
await page.goto('file://'+process.cwd()+'/dist/index.html')
await page.evaluate(()=>{
 const ptr=document.createElement('div')
 ptr.id='cursor';ptr.style='position:fixed;z-index:900;left:0;top:0;pointer-events:none;filter:drop-shadow(1px 2px 0px #12263880);'
 const bitmap=['d','dd','dwd','dwwd','dwwwd','dwwwwd','dwwwwwd','dwwwwwwd','dwwwwwwwd','dwwwwddddd','dwwdwwd','dwd dwd','dd  dwwd','d    dwd','     ddd']
 const icon=document.createElement('canvas');icon.width=22;icon.height=32
 const pen=icon.getContext('2d')
 bitmap.forEach((s,y)=>[...s].forEach((v,x)=>{if(v===' ')return;pen.fillStyle=v==='d'?'#172237':'white';pen.fillRect(x*2,y*2,2,2)}))
 ptr.append(icon);document.body.append(ptr)
 window.place=(x,y,s=1)=>{ptr.style.transform='translate('+x+'px,'+y+'px) scale('+s+')'}
})
const proc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-f','image2pipe','-framerate','24','-i','pipe:0','-c:v','libx264','-preset','medium','-crf','21','-pix_fmt','yuv420p','-movflags','+faststart','-an','-y','tests/new-demo.mp4'],{stdio:['pipe','inherit','inherit']})
const done=once(proc,'exit')
for(let frame=0;frame<888;frame++){
 const status=await page.evaluate(frame=>{
   const s=window.previewStage,t=frame/24,clip=v=>Math.min(1,Math.max(0,v)),ease=n=>(n=clip(n),n*n*(3-2*n))
   const el=id=>document.getElementById(id)
   const cursor=el('cursor')
   if(frame===0){
     const style=document.createElement('style')
     style.textContent='body.mini #world{display:block}body.mini #shade{display:none}body.mini #scene{transform:translate(calc(100vw - 266px),-18px)}body.mini #pet{inset:auto 22px 18px auto;height:auto}'
     document.head.append(style)
     window.trajectory=[[0,1340,707],[2.42,1340,707],[3.47,714,351],[3.76,714,351],[4.35,1040,640],[10.83,1040,640],[11.65,1175,762],[12.11,1175,762],[12.56,897,629],[13.66,474,194],[14.01,474,194],[14.65,797,654],[18.98,797,654],[19.81,1230,109],[20.07,1230,109],[21.05,1201,43],[21.38,1201,43],[22.05,942,670],[23.71,942,670],[24.63,1238,760],[25.1,1238,760],[25.85,1330,750],[27,1330,750]]
   }
   const pts=window.trajectory
   if(frame===0){
     pts.splice(21,2,[25.46,970,736],[26.61,1110,573],[26.95,1110,573],[27.55,901,639],[32.75,901,639],[33.9,1202,43],[34.26,1202,43],[34.96,916,690],[37.1,916,690])
   }
   const target=(j,selector)=>{
     const rect=document.querySelector(selector).getBoundingClientRect()
     pts[j][1]=pts[j+1][1]=rect.x+rect.width/2
     pts[j][2]=pts[j+1][2]=rect.y+rect.height/2
   }
   if(frame===61){
     const gate=s.floor.rooms[1].door,v=s.boss.root.position.clone().set(gate.x+.55,1.74,gate.z)
     const [x,y]=s.project(v)
     pts[2][1]=pts[3][1]=x;pts[2][2]=pts[3][2]=y
     target(6,'#home');target(15,'#shrink')
   }
   if(frame===311)target(9,'.tag:nth-child(2)')
   if(frame===450)target(13,'#back')
   if(frame===556)target(19,'#petNext')
   if(frame===615)target(22,'.petRow.unread .petTag')
   if(frame===785)target(26,'#shrink')
   const j=pts.findIndex(p=>p[0]>t)
   const [a,x1,y1]=pts[j-1],[b,x2,y2]=pts[j],v=ease((t-a)/(b-a))
   const x=x1+(x2-x1)*v,y=y1+(y2-y1)*v-(x1===x2?0:15*Math.sin(v*Math.PI))
   window.place(x,y,1-.26*Math.max(0,1-Math.min(...[86,283,332,478,509,598,643,818].map(n=>Math.abs(n-frame)))/4))
   if(frame===86)s.useDoor(1)
   if(frame===283)el('home').click()
   if(frame===332)document.querySelectorAll('.tag')[1].click()
   if(frame===478)el('back').click()
   if(frame===509)el('shrink').click()
   if(frame===598)el('petNext').click()
   if(frame===643)document.querySelector('.petRow.unread .petTag').click()
   if(frame===818)el('shrink').click()
   if(frame===860&&!document.querySelector('.petRow.done[data-id=test3]'))throw new Error('Unread reply not displayed')
   s.hover=frame>321&&frame<333?1:-1
   s.tick(1/24)
   for(const anim of document.getAnimations()){
     if(anim.startedAt==null){anim.pause();anim.startedAt=t}
     anim.currentTime=(t-anim.startedAt)*1000
   }
   return window.studio.state
 },frame)
 if(frame%48===0)console.log(frame,status.focus,status.roomFocus,status.mini)
 if(status.staff!==7)throw new Error('Expected seven demo staff')
 const data=await page.screenshot({type:'png',timeout:12000})
 if([21,69,117,154,200,241,280,321,375,403,441,468,512,561,612,638,694,748,785,816,860].includes(frame))fs.writeFileSync('tests/preview-'+frame+'.png',data)
 if(!proc.stdin.write(data))await once(proc.stdin,'drain')
}
proc.stdin.end()
const [code,signal]=await done
if(code!==0)throw new Error('FFmpeg exited with '+(signal||code))
console.log('Rendered 888 frames, 1280 × 800, 37 s.')
 }finally{await browser.close()}
})().then(()=>process.exit(0),err=>{console.error(err);process.exit(1)})
