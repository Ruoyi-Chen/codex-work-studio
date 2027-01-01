import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {layout,SUITE,distance} from '../src/path.js'

// 非均分的房间也要保证每个座位可以从办公室到达。
const groups=[1,6,2,4,3,5].map((n,i)=>({n,key:'g'+i,name:'组 '+i}))
const world=layout(21,groups)
assert.deepEqual(world.rooms.map(r=>r.seats.length),[1,6,2,4,3,5])
for(const src of [{x:0,z:15,room:SUITE},...world.seats.map(s=>({...s.visit,room:s.room}))]){
  for(const seat of world.seats){
    if(!distance(src,seat.visit))continue
    const route=world.directions(src,{...seat.visit,room:seat.room})
    assert.ok(distance(route.at(-1),seat.visit)<.001)
    if(src.room!==seat.room)assert.ok(route.includes(world.zone(seat.room).door))
  }
}
assert.equal(layout(0,[]).rooms.length,1)
assert.deepEqual(layout(7).rooms.map(r=>r.n),[4,3])
assert.equal(layout(7,[{n:8}]).seats.length,7)

const {outputFiles}=await build({entryPoints:['src/stage.js'],bundle:true,format:'iife',globalName:'SceneTest',write:false})
const browser=await chromium.launch({headless:true,executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--enable-unsafe-swiftshader','--no-first-run']})
try{
  const page=await browser.newPage({viewport:{width:1270,height:800}})
  await page.setContent('<canvas></canvas><div id="doors"></div><div id="tips"></div><aside id="panel" style="width:390px"></aside>')
  await page.addScriptTag({content:outputFiles[0].text})
  await page.evaluate(groups=>{
    const ok=(condition,description)=>{if(!condition)throw Error(description)}
    window.requestAnimationFrame=()=>0
    const arrivals=[],people=[],desks=[]
    const s=new SceneTest.Stage(document.querySelector('canvas'),[],i=>desks.push(i),()=>{},i=>arrivals.push(i),()=>{},i=>people.push(i))
    const at=()=>s.floor.locate(s.boss.root.position)
    const valid=()=>at().nav.ok(s.boss.root.position)
    const team=Array.from({length:21},(_,i)=>({id:'test'+i,avatar:i%12,status:'working'}))
    const set=(rooms,list=team)=>s.setData(list,list[0],rooms)
    const json=()=>JSON.stringify(s.snapshot())
    set(groups)
    ok(s.entry===0,'intro on first open')
    jsAdvance(4)
    function jsAdvance(seconds){for(let i=0;i<seconds*20;i++)s.move(.05)}
    for(let i=0;i<groups.length;i++){
      s.reset();s.goRoom(i);jsAdvance(12)
      ok(at().key===groups[i].key&&valid(),'walk to '+i)
      ok(s.jumpRoom(i)&&valid(),'jump to '+i)
    }
    s.jumpRoom(2)
    s.scale=1.4;s.panned.set(1,0,-2)
    s.tick(.05)
    const before=json(),camera=s.cam.position.clone(),px=s.px
    s.setMini();s.tick(.05);set(groups);s.resume();s.tick(.05)
    ok(before===json()&&s.cam.position.distanceTo(camera)<1e-8&&Math.abs(px-s.px)<1e-8,'camera after mini')
    s.enter();ok(s.restore(JSON.parse(before)),'restore accepted')
    s.tick(.05)
    ok(s.entry>2.5&&s.cam.position.distanceTo(camera)<1e-8&&s.roomFocus===2&&valid(),'cold camera restore')
    const reordered=[groups[2],groups[0],groups[1],...groups.slice(3)]
    set(reordered)
    ok(s.roomFocus===0&&at().key==='g2'&&valid(),'follow moved room')
    const renamed=reordered.map((g,i)=>i?g:{...g,name:'影片 <b>2</b>'})
    set(renamed)
    const sign=s.rooms[0].doorButton
    ok(sign.textContent==='影片 <b>2</b>'&&!sign.querySelector('b')&&sign.title==='走进影片 <b>2</b>','rename safely')
    ok(s.jumpSeat(2)&&arrivals.length===1&&arrivals[0]===2&&s.focus===2&&valid(),'seat arrival')
    s.scale=1.3;s.panned.set(.2,0,0)
    const saved=s.snapshot()
    s.enter();ok(s.restore(saved,2)&&arrivals.length===1&&s.focus===2&&s.scale===1.3&&valid(),'restore without new arrival')
    const reversed=[...team].reverse()
    set(renamed,reversed)
    ok(s.focus===18&&s.seats[s.focus].data.id==='test2'&&s.scale===1.3&&at().i===s.seats[18].room&&valid(),'track reassigned seat')
    s.reset();s.go(0);jsAdvance(.25)
    const steps=s.walk.length,progress=json()
    s.setMini();s.tick(.05);s.resume()
    ok(steps>0&&s.walk.length===steps&&json()===progress,'pause while walking')
    set(groups)
    jsAdvance(14)
    ok(arrivals.length===2&&arrivals[1]===20&&valid(),'track reassigned target')
    const click=p=>{
      const [clientX,clientY]=s.project(p)
      s.act({clientX,clientY},true)
    }
    const head=seat=>seat.body.head.getWorldPosition(s.boss.root.position.clone())
    for(const room of s.floor.rooms){
      s.jumpRoom(room.i);s.tick(.05)
      for(const {i,x,z} of room.seats){
        click(head(s.seats[i]))
        ok(people.length===i+1&&people[i]===i&&desks.length===i,'person target '+i)
        click(s.boss.root.position.clone().set(x+1.04,1.92,z+1.77))
        ok(desks.length===i+1&&desks[i]===i&&people.length===i+1,'monitor target '+i)
        const visit=s.floor.seats[i].visit
        ok(s.showPerson(i)&&s.roomFocus===room.i&&s.focus===-1&&valid()&&
          s.boss.root.position.x===visit.x&&s.boss.root.position.z===visit.z,'show animation in room '+i)
      }
    }
    s.jumpRoom(0)
    const roamer=s.seats[0]
    roamer.data.status='done';s.tick(.1);s.clock+=8
    for(let i=0;i<40&&roamer.activity!=='water';i++)s.tick(.15)
    ok(roamer.away&&roamer.activity==='water','employee has left the desk')
    click(head(roamer))
    ok(people.length===22&&people.at(-1)===0&&desks.length===21,'roaming employee target')
    s.showPerson(0);s.tick(.15)
    ok(roamer.activity==='water'&&s.focus===-1&&s.roomFocus===0&&arrivals.length===2,'animation continues without opening chat')
    s.jumpRoom(3)
    set([],[])
    ok(s.floor.rooms.length===1&&s.roomFocus===null&&s.focus===-1&&valid(),'missing room falls back safely')
    ok(!s.jumpRoom(72)&&!s.jumpSeat(9)&&!s.showPerson(9)&&!s.restore({...saved,pan:[0,0,null]}),'reject invalid state')
  },groups)
  console.log('Grouped rooms, safe routes, reassignment, restoration, moving employee and monitor targets passed.')
}finally{await browser.close()}
